import { dateValide, plusJours } from "./dates.js";
import { couvert, exiger, texte } from "./periodes.js";

// Les seules références conservées sont des ids. Les vues consultent vue.taches après superposition.
function lecteur(domaine, collection, lire) {
  return (r, taches, etapes, avis) => {
    const signaler = quoi => avis.push(domaine[0].toUpperCase() + domaine.slice(1) + " : " + quoi + ".");
    function liste(valeurs, convertir) {
      if (!Array.isArray(valeurs)) { signaler("liste illisible"); return []; }
      const resultat = [];
      for (const valeur of valeurs) {
        const lu = convertir(valeur);
        if (lu) resultat.push(lu);
        else signaler("entrée illisible");
      }
      return resultat;
    }
    function lien(id) {
      const t = taches.get(id);
      if (t?.domaine !== domaine) { signaler("lien de tâche invalide"); return; }
      return id;
    }
    function lier(lu, id) {
      const tache = lien(id);
      if (tache) lu.tache = tache;
    }
    function echeance(e) {
      const sources = r.sources.filter(s => s.nom === e?.source);
      if (e?.etat === "vérifiée" && sources.length === 1 && couvert({ sources }, e.date)) {
        return { etat: e.etat, date: e.date, source: e.source };
      }
      if (e?.etat !== "à vérifier" || e.date !== undefined || e.source !== undefined)
        signaler("échéance à vérifier");
      return { etat: "à vérifier" };
    }
    exiger(Array.isArray(r[collection]));
    return lire(r, { liste, lien, lier, echeance, signaler, etapes, taches });
  };
}


const preuves = ["facture vétérinaire", "carnet", "déclaré"];
const origines = [...preuves, "facture d'achat", "ordonnance"];
const aVerifier = "à vérifier dans le carnet ou l'ordonnance";

const animaux = lecteur("animaux", "fiches", (r, { liste, lien, lier, echeance }) => ({
  fiches: liste(r.fiches, f => {
    if (!texte(f?.animal) || !texte(f.espece)) return;
    const soins = liste(f.soins, s => {
      if (!dateValide(s?.date) || !texte(s.nature) || !Array.isArray(s.origines) ||
          !s.origines.length || !s.origines.every(o => origines.includes(o))) return;
      const fait = s.origines.some(o => preuves.includes(o));
      return { date: s.date, nature: s.nature, origines: [...new Set(s.origines)],
        etat: fait ? "fait" : (s.origines.includes("facture d'achat") ? "acheté" : "prescrit") + ", administration à confirmer" };
    });
    const echeances = liste(f.echeances, e => {
      if (!texte(e?.nature)) return;
      const rappel = { nature: e.nature, ...echeance(e) };
      if (e.tache !== undefined) lier(rappel, e.tache);
      return rappel;
    });
    return { animal: f.animal, espece: f.espece, soins, echeances, taches: liste(f.taches, lien),
      ...((!echeances.length || echeances.some(e => !e.date)) && { avisDate: aVerifier }) };
  })
}));

const maison = lecteur("maison", "pieces", (r, { liste, lien, signaler, taches, etapes }) => {
  const ids = new Set();
  function lireElement(e, piece) {
    if (!texte(e?.nom) || (piece && !texte(e.etat))) return;
    const lu = { nom: e.nom };
    if (piece) lu.etat = e.etat;
    lu.taches = liste(e.taches === undefined ? [] : e.taches, lien);
    for (const id of lu.taches) {
      ids.add(id);
      const ref = taches.get(id).etape;
      if (ref !== undefined && etapes.get(ref)?.domaine !== "maison") signaler("étape v3 introuvable");
    }
    if (!piece) for (const cle of ["dernier", "prochain"]) {
      if (dateValide(e[cle])) lu[cle] = e[cle];
      else if (e[cle] !== undefined) signaler("date d’entretien illisible");
    }
    if (!lu.taches.length && !lu.prochain) lu.planning = "Pas encore planifié";
    return lu;
  }
  const lu = { pieces: liste(r.pieces, p => lireElement(p, true)),
    entretien: liste(r.entretien, e => lireElement(e, false)),
    appareils: liste(r.appareils, e => lireElement(e, false)) };
  if (r.prochaine !== undefined) {
    if (ids.has(r.prochaine)) lu.prochaine = r.prochaine;
    else signaler("prochaine étape inconnue");
  }
  if (!ids.size && ![...lu.entretien, ...lu.appareils].some(e => e.prochain)) lu.planning = "Pas encore planifié";
  return lu;
});

const etatsPhoto = ["à faire", "prise", "finalisée", "publiée", "passée"];
const photo = lecteur("photo", "semaines", (r, { liste, lier, signaler }) => {
  const vus = new Set();
  const semaines = liste(r.semaines, s => {
    if (!Number.isInteger(s?.numero) || s.numero < 1 || s.numero > 52 || vus.has(s.numero) ||
        !dateValide(s.du) || !dateValide(s.au) || plusJours(s.du, 6) !== s.au ||
        !etatsPhoto.includes(s.etat)) return;
    vus.add(s.numero);
    const lu = { numero: s.numero, du: s.du, au: s.au, etat: s.etat, dates: {} };
    for (const cle of ["theme", "consigne", "idee"]) {
      if (texte(s[cle])) lu[cle] = s[cle];
      else if (cle !== "idee") signaler("thème ou consigne manquant");
    }
    // Aucune comparaison avec la semaine du défi, y compris pour une prise anticipée.
    for (const etat of etatsPhoto) {
      const date = s.dates?.[etat];
      if (dateValide(date)) lu.dates[etat] = date;
      else if (date !== undefined || (etat === s.etat && etat !== "à faire")) signaler("date d’état manquante ou illisible");
    }
    if (s.etat === "passée" && s.rattrapable === true) lu.rattrapable = true;
    if (s.tache !== undefined) lier(lu, s.tache);
    return lu;
  });
  const ateliers = liste(r.ateliers === undefined ? [] : r.ateliers, a => {
    if (!dateValide(a?.date)) return;
    const numeros = liste(a.semaines, n => vus.has(n) ? n : undefined);
    const lu = { date: a.date, semaines: [...new Set(numeros)] };
    lier(lu, a.tache);
    if (lu.tache && numeros.length) return lu;
  });
  return { semaines, ateliers };
});

const types = ["démarche", "remboursement attendu", "renouvellement", "contrat", "échéance", "à recenser"];
const administratif = lecteur("administratif", "demarches", (r, { liste, lier, echeance, signaler }) => ({
  demarches: liste(r.demarches, d => {
    if (!types.includes(d?.type) || !texte(d.titre) || !["à faire", "en attente", "terminé"].includes(d.etat)) return;
    const lu = { type: d.type, titre: d.titre, etat: d.etat };
    if (d.tache !== undefined) lier(lu, d.tache);
    if (d.type === "à recenser") return lu;
    if (d.etat === "en attente") {
      if (texte(d.attente)) lu.attente = d.attente;
      if (dateValide(d.depuis)) lu.depuis = d.depuis;
      if (!lu.attente || !lu.depuis) signaler("attente incomplète");
    }
    lu.pieces = liste(d.pieces === undefined ? [] : d.pieces, p => {
      if (texte(p?.nom) && ["à réunir", "réunie"].includes(p.etat)) return { nom: p.nom, etat: p.etat };
    });
    if (d.echeance !== undefined) lu.echeance = echeance(d.echeance);
    return lu;
  })
}));

export const lecteursC = { animaux, maison, photo, administratif };
