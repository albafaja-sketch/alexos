import { codeAgent } from "./travail.js";

/* Les caractères invisibles d’un texte copié ne doivent pas couper un nom. */
const INVISIBLES = "\\u00AD\\u200B-\\u200D\\u2060\\uFEFF", invisibles = new RegExp("[" + INVISIBLES + "]", "gu");
const motif = new RegExp("[\\p{L}\\p{M}\\p{N}" + INVISIBLES + "]+", "gu");
const mots = s => [...s.matchAll(motif)];
/* « NoePinargent » et « Brumelac1 » se découpent à la majuscule ou au chiffre. « panne » reste entier. */
const collage = s => s.replace(invisibles, "").match(/\p{Lu}?[\p{Ll}\p{M}]+|\p{Lu}+(?!\p{Ll})|\p{Lu}|\d+/gu) || [];
const normal = s => s.normalize("NFKD").replace(invisibles, "").toLowerCase().replace(/\p{M}/gu, "").replaceAll("œ", "oe").replaceAll("æ", "ae");
export const simplifierLibelle = s => normal(s).replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
const morceaux = s => mots(s).map(m => normal(m[0])).filter(Boolean);
const nomValide = s => typeof s === "string" && s.length <= 80 && /^[\p{L}\p{M} ’'‐‑-]+$/u.test(s) && /\p{L}/u.test(s);
const invalide = () => new Error("Annuaire invalide. Vérifie le format et les codes.");

export function validerAnnuaire(liste) {
  if (!Array.isArray(liste) || liste.length > 500) throw invalide();
  const codes = new Set();
  return liste.map(x => {
    if (!x || !codeAgent(x.code) || codes.has(x.code) || !nomValide(x.nom) || !nomValide(x.prenom)) throw invalide();
    codes.add(x.code);
    const { code, prenom, nom, matricule } = x;
    if (matricule !== undefined && (typeof matricule !== "string" || !/^[\p{L}\d ._-]{1,40}$/u.test(matricule) ||
        !mots(matricule).length || codeAgent(matricule.toUpperCase()))) throw invalide();
    return { code, prenom, nom, matricule };
  });
}
export function libelleAgent(liste, code) {
  const x = liste?.find(a => a.code === code);
  return x ? x.prenom + " " + x.nom : code;
}

export const ACTIONS = { suivi1: "Suivi 1", suivi2: "Suivi 2", eap: "EAP", permis: "Permis", fco: "FCO" };
export function titreLocal(ctx, t) {
  const id = typeof t === "string" ? t : t.id;
  const ligne = ctx.m.vue?.taches?.get(id) || (typeof t === "object" ? t : null);
  const titre = ligne?.titre ?? ctx.m.vue.titres.get(id);
  if (ligne?.domaine !== "travail") return titre;
  const local = ctx.identites?.libelles?.get(id)?.libelle || titre;
  return ligne.agent ? local + ", " + libelleAgent(ctx.identites, ligne.agent) : local;
}

const particules = new Set("de du des la le les van der den da di el al ben saint sainte".split(" "));
const courants = new Set(("petit petite grand grande tour rose lune soleil pierre clair claire fort forêt bois blanc blanche noir rouge vert brun brune " +
  "bleu bon bonne beau belle joli jeune vieux long court doux haut bas droit juste leger gros fin franc libre rapide " +
  "marchand boulanger berger meunier bonnet renard loup chat coq lion moulin pont porte maison jardin fleur marie " +
  "place champ chemin route train service travail bureau note plan matin midi soir jour nuit temps rendez vous " +
  "vendredi lundi mardi mercredi jeudi samedi dimanche avril mai juin mars noel ete hiver printemps automne " +
  "mer montagne val lac fontaine riviere merle orange olive pascal constant clement aime laure feuille aubepine").split(" ").map(normal));

function uneLettre(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) return uneLettre(b, a);
  let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + Number(a.length === b.length));
}

// Les positions d’origine restent exactes même avec des accents décomposés.
function preparerIndex(liste) {
  const index = new Map(), stricts = new Set(), fragments = new Set(), noms = new Set(), familles = new Set();
  let longueur = 0;
  for (const { code, prenom, nom, matricule } of validerAnnuaire(liste)) {
    const ajouter = parts => {
      const cle = parts.join(" ");
      if (!index.has(cle)) index.set(cle, new Set());
      index.get(cle).add(code);
      longueur = Math.max(longueur, parts.length);
    };
    const p = morceaux(prenom), n = morceaux(nom);
    for (const parts of [p, n]) {
      if (parts.length === 1 && particules.has(parts[0])) continue;
      ajouter(parts);
      ajouter([parts.join("")]);
      for (const mot of parts) if (mot.length > 1 && !particules.has(mot)) {
        ajouter([mot]);
        noms.add(mot);
        if (parts === n && mot.length >= 4) familles.add(mot);
      }
      if (parts.length > 1) {
        noms.add(parts.join(""));
        if (parts === n) familles.add(parts.join(""));
      }
    }
    for (const a of [p, [p.join("")], [p[0]], [p[0][0]], p.map(s => s[0]), [p.map(s => s[0]).join("")]]) {
      for (const b of [n, [n.join("")], [n[0][0]], n.map(s => s[0])]) {
        if (a.join("").length === 1 && b.join("").length === 1) continue;
        ajouter([...a, ...b]); ajouter([...b, ...a]);
      }
    }
    if (matricule) {
      const m = morceaux(matricule);
      const numero = matricule.replace(/\D/g, "");
      ajouter(m);
      for (const cle of [m.join(""), ...(numero.length >= 4 ? [numero] : [])]) {
        ajouter([cle]);
        stricts.add(cle);
        fragments.add(cle);
      }
    }
  }
  return { index, longueur, stricts, fragments, noms, familles };
}

export function remplacerIdentites(texte, liste, choix = []) {
  return remplacer(texte, preparerIndex(liste), choix);
}

function remplacer(texte, { index, longueur, stricts, fragments, noms, familles }, choix = []) {
  if (!index.size) return { texte };
  const tokens = mots(texte), cles = tokens.map(m => normal(m[0]));
  let sortie = "", position = 0;
  for (let i = 0; i < tokens.length; i++) {
    const mot = cles[i], debut = tokens[i].index;
    let j = Math.min(tokens.length, i + longueur);
    while (j > i + 1 && !index.has(cles.slice(i, j).join(" "))) j--;
    let codes = index.get(cles.slice(i, j).join(" "));
    if (j === i + 1) {
      const bouts = collage(tokens[i][0]).map(normal);
      const colle = [...new Set([...[...fragments].filter(x => mot !== x && mot.includes(x)),
        ...(bouts.length > 1 ? bouts.filter(x => x.length > 1 && noms.has(x)) : [])])];
      if (!codes && colle.length) codes = new Set(colle.flatMap(x => [...index.get(x)]));
      const courant = codes && courants.has(mot) && !stricts.has(mot) && !colle.length;
      if (!codes || courant) {
        if (!codes) codes = new Set([...noms].filter(x => x.length >= 5 && uneLettre(x, mot) || familles.has(x) && mot.includes(x)).flatMap(x => [...index.get(x)]));
        if (!codes.size) continue;
        const cle = [sortie.length + debut - position, courant ? "mot" : "faute", ...codes].join("-");
        if (choix.includes(cle)) continue;
        return { confirmation: [...codes], cle, debut, fin: debut + tokens[i][0].length };
      }
    }
    if (codes.size !== 1) return { confirmation: [...codes] };
    sortie += texte.slice(position, debut) + [...codes][0];
    position = tokens[j - 1].index + tokens[j - 1][0].length;
    i = j - 1;
  }
  return { texte: sortie + texte.slice(position) };
}

export function protegerSaisie(complements, liste) {
  const resultat = { ...complements };
  for (const champ of ["texte", "titre"]) if (typeof resultat[champ] === "string") {
    const r = remplacerIdentites(resultat[champ], liste);
    if (r.confirmation) throw new Error("Confirme la personne en remplaçant le nom par son code (" + r.confirmation.join(", ") + ")");
    resultat[champ] = r.texte;
  }
  return resultat;
}

// Une action immuable déjà en attente ne peut pas être réécrite en silence.
// Seuls les textes saisis sont contrôlés : la signature est le prénom de la personne connectée, les ids viennent
// du dépôt. Les refuser bloquait toute coche dès qu’un agent portait ce prénom ou un nom présent dans un id.
export function verifierAction(action, liste, accord) {
  if (!action.texte && !action.titre) return;
  const index = preparerIndex(liste);
  for (const champ of ["texte", "titre"]) {
    const valeur = action[champ];
    if (valeur && liste.libelles) {
      const texte = simplifierLibelle(valeur);
      for (const { libelle } of liste.libelles.values()) {
        const original = simplifierLibelle(libelle);
        if (!original) continue;
        const code = remplacer(libelle, index).texte;
        for (const cible of [original, code && simplifierLibelle(code)]) {
          if (!cible) continue;
          const court = cible.length < 12 || !cible.includes(" ");
          if (court ? texte === cible : texte.includes(cible)) throw new Error("Un libellé privé figure dans ce texte. Reformule-le.");
        }
      }
    }
    if (valeur && remplacer(valeur, index, accord?.texte === valeur ? accord.choix : []).texte !== valeur) throw new Error("Envoi bloqué. Vérifie les codes de l’action.");
  }
}
