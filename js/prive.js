/* Coffre privé commun à Finances, Administratif et Animaux : lecture stricte, mémoire, jugements d’affichage. Voir CONTRAT-PRIVE.md.
   Rien n’est calculé, complété ni déduit : une date, un tarif, un produit ou une dose absents restent absents. */
import { dateValide, jourDe } from "./dates.js";
import { instant } from "./periodes.js";
import { CACHES, identifiant, lireReleve, montantValide, texteSur } from "./finances.js";
import { PROFIL } from "./profil.js";
import { champsExacts, dechiffrer, exigerPrive as exiger, RefusPrive } from "./enveloppe.js";

export const SCHEMA = "alexos.prive", VERSION_SCHEMA = 2;
export const LIMITES = { contacts: 30, demarches: 40, contrats: 60, historique: 60, chiens: 6, soins: 120, echeances: 60, titre: 80, texte: 160 };

/* ---------- Lecteurs ---------- */
const objet = (x, champs, lieu) => { champsExacts(x, Object.keys(champs), lieu); return Object.fromEntries(Object.entries(champs).map(([k, lire]) => [k, lire(x[k], lieu)])); };
const nul = lire => (v, lieu) => v === null ? null : lire(v, lieu);
const parmi = (...valeurs) => (v, lieu) => { exiger(valeurs.includes(v), "Valeur non prévue", lieu); return v; };
const mots = max => (v, lieu) => { exiger(texteSur(v, max), "Texte refusé", lieu); return v; };
const titre = mots(LIMITES.titre), phrase = mots(LIMITES.texte);
const jour = (v, lieu) => { exiger(dateValide(v), "Date illisible", lieu); exiger(PROFIL.date(v), PROFIL.mots.date, lieu); return v; };
const moment = (v, lieu) => { exiger(instant(v), "Instant illisible", lieu); exiger(PROFIL.date(v.slice(0, 10)) && PROFIL.date(jourDe(v)), PROFIL.mots.date, lieu); return v; };
const source = (v, lieu) => { titre(v, lieu); exiger(PROFIL.source(v), PROFIL.mots.source, lieu); return v; };
const numero = (v, lieu) => { exiger(typeof v === "string" && !CACHES.test(v) && PROFIL.numero(v), PROFIL.mots.numero, lieu); return v; };
/* Opaque : douze chiffres hexadécimaux au hasard. Un nom ou un numéro ne peut pas s’y glisser par mégarde. */
export const idPrive = v => typeof v === "string" && /^p-[0-9a-f]{12}$/.test(v);
const id = (v, lieu) => { exiger(idPrive(v), "Identifiant non opaque", lieu); return v; };
/* Id d’une tâche v3 du journal, seul lien entre les deux flux. */
const tache = nul((v, lieu) => { exiger(identifiant(v), "Identifiant refusé", lieu); return v; });
function canal(v, lieu) {
  const c = objet(v, { type: parmi(...Object.keys(PROFIL.coordonnees)), valeur: nul((x, l) => x) }, lieu);
  if (c.valeur !== null) { if (c.type === "sur place") titre(c.valeur, lieu); exiger(typeof c.valeur === "string" && !CACHES.test(c.valeur) && PROFIL.coordonnees[c.type](c.valeur), PROFIL.mots.coordonnee, lieu); }
  return c;
}
const tarif = (v, lieu) => objet(v, { montant: (x, l) => { exiger(montantValide(x), "Montant illisible", l); return x; }, rythme: nul(parmi("par mois", "par an", "une fois")) }, lieu);
/* « aucun » est une réponse de la source, « non reçu » une absence. */
function choix(v, lieu) {
  const c = objet(v, { etat: parmi("présent", "aucun", "non reçu"), ref: nul(id) }, lieu);
  exiger((c.etat === "présent") === (c.ref !== null), "Choix contradictoire", lieu);
  return c;
}
const liste = (max, nom, lire) => v => {
  exiger(Array.isArray(v), "Liste attendue", nom); exiger(v.length <= max, "Liste trop longue", nom);
  return v.map((x, i) => lire(x, nom + " " + (i + 1)));
};
const entree = champs => (x, lieu) => objet(x, { id, ...champs, source, lu_le: moment }, lieu);

/* ---------- Les deux rubriques ---------- */
const CONTACTS = liste(LIMITES.contacts, "contact", entree({ categorie: titre, nom: titre, statut: parmi("vérifié", "à vérifier", "non reçu"), canal: nul(canal) }));
const COMMUN = { lu_le: moment, source, etat: parmi("complet", "partiel"), raison: nul(phrase) };
const ADMINISTRATIF = { ...COMMUN,
  priorites: (v, l) => objet(v, { faire: choix, appeler: choix, echeance: choix }, l),
  contacts: CONTACTS,
  demarches: liste(LIMITES.demarches, "démarche", entree({ titre, date: nul(jour), statut: parmi("à faire", "en attente", "terminé", "à vérifier"), motif: nul(phrase), contact: nul(id), tache })),
  contrats: liste(LIMITES.contrats, "contrat", entree({ genre: parmi("contrat", "assurance", "SAV", "garantie"), titre, fournisseur: nul(titre), numero: nul(numero), debut: nul(jour), echeance: nul(jour), tarif: nul(tarif),
    statut: parmi("actif", "à confirmer", "expiré"), renouvellement: parmi("confirmé", "non confirmé", "sans objet", "non reçu"), contact: nul(id), document: nul(numero), tache })),
  historique: liste(LIMITES.historique, "historique", entree({ date: jour, texte: phrase }))
};
/* Une facture vétérinaire peut n’être que la vente d’un produit : elle n’atteste un acte que si la source détaille cet acte. */
const PREUVES = ["carnet", "facture vétérinaire, acte détaillé", "facture vétérinaire, vente de produit", "facture vétérinaire, contenu non précisé", "facture d’achat", "ordonnance", "déclaration"], ATTESTENT = PREUVES.slice(0, 2);
const NATURES = ["achat", "administration", "visite"], ATTRIBUTIONS = ["attestée", "déclarée", "à confirmer"];
/* Un chien n’est nommé que sur une preuve ou une déclaration écrite pour lui. Déclarer qu’acheter vaut administrer ne dit pas à qui. */
function attribution(x, lieu) {
  exiger((x.chien === null) === (x.attribution === "à confirmer"), "Attribution contradictoire", lieu);
  exiger((x.chien === null) === (x.attribution_selon === null), "Attribution sans origine", lieu);
  return x;
}
const lireSoin = entree({ nature: parmi(...NATURES), titre, produit: nul(titre), dose: nul(titre), date: nul(jour), chien: nul(id), attribution: parmi(...ATTRIBUTIONS), attribution_selon: nul(titre), statut: parmi("attesté", "déclaré", "à confirmer"),
  preuve: nul(parmi(...PREUVES)), acte_lu: nul(phrase), document: nul(numero) });
const lireEcheance = entree({ nature: parmi("rappel", "achat", "administration", "visite"), titre, produit: nul(titre), dose: nul(titre), date: nul(jour), chien: nul(id), attribution: parmi(...ATTRIBUTIONS), attribution_selon: nul(titre), certitude: parmi("confirmée", "indicative", "à confirmer"), motif: nul(phrase), tache });
const ANIMAUX = { ...COMMUN,
  contacts: CONTACTS, veterinaire: choix,
  chiens: liste(LIMITES.chiens, "chien", (x, l) => objet(x, { id, nom: titre, priorite: choix, prochaine: choix, dernier_soin: choix }, l)),
  soins: liste(LIMITES.soins, "soin", (x, l) => {
    const s = attribution(lireSoin(x, l), l);
    /* Attesté : un acte, cité tel que la source l’écrit, dans une preuve qui peut l’attester. Un achat, une vente ou une ordonnance se déclare, ligne par ligne. */
    exiger(s.statut !== "attesté" || (s.nature !== "achat" && ATTESTENT.includes(s.preuve) && s.acte_lu !== null), "Soin attesté sans preuve", l);
    exiger(s.acte_lu === null || (s.nature !== "achat" && ATTESTENT.includes(s.preuve)), "Acte cité sans preuve qui l’atteste", l);
    exiger(s.statut !== "déclaré" || s.preuve !== null, "Soin déclaré sans origine", l);
    return s;
  }),
  echeances: liste(LIMITES.echeances, "échéance", (x, l) => { const e = attribution(lireEcheance(x, l), l); exiger(e.certitude !== "confirmée" || e.date !== null, "Échéance confirmée sans date", l); return e; })
};

const parId = l => new Map(l.map(x => [x.id, x]));
function commun(r, nom, genere_le) {
  exiger((r.etat === "partiel") === (r.raison !== null), "Raison obligatoire si partiel, nulle sinon", nom);
  exiger(Date.parse(r.lu_le) <= Date.parse(genere_le), "Lecture postérieure à l’export", nom);
  for (const l of Object.values(r)) if (Array.isArray(l)) for (const x of l) exiger(!x.lu_le || Date.parse(x.lu_le) <= Date.parse(r.lu_le), "Ligne lue après son relevé", nom);
}
const viser = (c, l, lieu) => exiger(c === null || l.has(c), "Référence inconnue", lieu);

/* Rend l’instantané réduit aux champs prévus, figé, ou lève un RefusPrive. Rien n’est accepté à moitié. */
export function lirePrive(brut) {
  exiger(typeof brut === "string", "Contenu illisible");
  let x;
  try { x = JSON.parse(brut); } catch { throw new RefusPrive("Contenu JSON illisible"); }
  exiger(x !== null && typeof x === "object" && x.schema === SCHEMA, "Ce contenu n’est pas un instantané privé AlexOS");
  exiger(x.version === VERSION_SCHEMA, "Version d’instantané inconnue");
  exiger(x.nature === PROFIL.nature, PROFIL.mots.nature);
  const r = objet(x, { schema: parmi(SCHEMA), version: parmi(VERSION_SCHEMA), nature: parmi(PROFIL.nature), genere_le: moment,
    administratif: nul((v, l) => objet(v, ADMINISTRATIF, l + " administratif")), animaux: nul((v, l) => objet(v, ANIMAUX, l + " animaux")), finances: nul(lireReleve) }, "racine");
  const { administratif: a, animaux: n, finances: f } = r, vus = new Set();
  for (const l of [...Object.values(a || {}), ...Object.values(n || {})]) if (Array.isArray(l)) for (const e of l) { exiger(!vus.has(e.id), "Identifiant en double", "racine"); vus.add(e.id); }
  /* Le relevé ne peut pas être plus récent que le coffre qui le porte. */
  if (f) exiger(Date.parse(f.genere_le) <= Date.parse(r.genere_le), "Lecture postérieure à l’export", "finances");
  if (a) {
    commun(a, "administratif", r.genere_le);
    const contacts = parId(a.contacts), demarches = parId(a.demarches), contrats = parId(a.contrats);
    viser(a.priorites.faire.ref, demarches, "priorité à faire"); viser(a.priorites.appeler.ref, contacts, "priorité à appeler"); viser(a.priorites.echeance.ref, contrats, "priorité échéance");
    for (const d of [...a.demarches, ...a.contrats]) viser(d.contact, contacts, "contact lié");
  }
  if (n) {
    commun(n, "animaux", r.genere_le);
    const chiens = parId(n.chiens), soins = parId(n.soins), echeances = parId(n.echeances);
    viser(n.veterinaire.ref, parId(n.contacts), "vétérinaire");
    for (const s of [...n.soins, ...n.echeances]) viser(s.chien, chiens, "chien");
    /* Le soin d’un chien ne peut jamais paraître sur la carte d’un autre. */
    for (const c of n.chiens) for (const [cle, l] of [["dernier_soin", soins], ["priorite", echeances], ["prochaine", echeances]]) {
      viser(c[cle].ref, l, "chien"); exiger(c[cle].ref === null || l.get(c[cle].ref).chien === c.id, "Référence d’un autre animal", "chien");
    }
  }
  return figer(r);
}
function figer(x) { if (x && typeof x === "object") { Object.values(x).forEach(figer); Object.freeze(x); } return x; }

/* ---------- Jugements d’affichage ---------- */
/* L’état de la source et ses dates sont comparés, jamais corrigés. Au moindre désaccord : « à confirmer », avec la raison. */
export function etatContrat(c, aujourdhui) {
  const passe = c.echeance !== null && c.echeance < aujourdhui, r = [];
  if (c.statut === "actif") {
    if (c.echeance === null) r.push("Échéance non reçue.");
    if (passe) r.push(c.renouvellement === "confirmé" ? "La source dit renouvelé, mais donne encore l’ancienne échéance." : c.renouvellement === "sans objet" ? "Échéance passée." : "Échéance passée, renouvellement non confirmé.");
    if (c.debut !== null && c.debut > aujourdhui) r.push("La date de début n’est pas encore arrivée.");
  }
  if (c.statut === "expiré") {
    if (c.echeance === null) r.push("La source dit expiré, sans date.");
    else if (!passe) r.push("La source dit expiré, mais l’échéance n’est pas passée.");
    if (c.renouvellement === "confirmé") r.push("La source dit expiré, mais aussi renouvelé.");
  }
  if (c.debut !== null && c.echeance !== null && c.debut > c.echeance) r.push("Dates inversées dans la source.");
  return { groupe: c.statut === "à confirmer" || r.length ? "à confirmer" : c.statut, raisons: r };
}
const compte = (s, aujourdhui) => s.statut !== "à confirmer" && s.date !== null && s.date <= aujourdhui;
/* Ce que la date d’une ligne empêche d’affirmer, en haut de carte comme dans les détails. */
export const reservesSoin = (s, aujourdhui) => s.date === null ? ["Date du soin non reçue."] : s.date > aujourdhui ? ["Date dans le futur : ce soin n’est pas tenu pour fait."] : [];
export const reservesEcheance = (e, aujourdhui) => e.date !== null && e.date < aujourdhui ? ["Date passée, réalisation non confirmée."] : [];
/* Rend le soin choisi par la source et ce qui empêche de le tenir pour sûr. Aucun autre soin n’est choisi à sa place. */
export function dernierSoin(n, chien, aujourdhui) {
  const { etat, ref } = chien.dernier_soin, soin = n.soins.find(s => s.id === ref) || null, siens = n.soins.filter(s => s.chien === chien.id && compte(s, aujourdhui)), raisons = [];
  if (soin) {
    if (soin.statut === "à confirmer") raisons.push("Soin à confirmer.");
    raisons.push(...reservesSoin(soin, aujourdhui));
    if (soin.date !== null && siens.some(s => s.date > soin.date)) raisons.push("Source incohérente : un soin plus récent figure dans l’historique.");
  } else if (siens.length) raisons.push("Source incohérente : l’historique contient pourtant un soin daté.");
  return { etat, soin, raisons };
}
export function echeanceDe(n, chien, cle, aujourdhui) {
  const { etat, ref } = chien[cle], e = n.echeances.find(x => x.id === ref) || null, raisons = e ? reservesEcheance(e, aujourdhui) : [];
  if (cle === "prochaine" && n.echeances.some(x => x !== e && (!e || x.id !== chien.priorite.ref) && x.chien === chien.id && x.date && x.date >= aujourdhui && (!e?.date || x.date < e.date))) raisons.push(e?.date ? "Source incohérente : une échéance plus proche figure dans les détails." : "Source incohérente : une échéance datée figure dans les détails.");
  return { etat, echeance: e, raisons };
}
/* Raisons de ne pas présenter une rubrique comme à jour. */
export function doutes(r, aujourdhui, maintenant) {
  const lu = jourDe(r.lu_le);
  return [Date.parse(r.lu_le) > maintenant + 5 * 60000 && "La lecture est dans le futur.",
    lu < aujourdhui && "Dernier état connu. Rien n’a été relu depuis.",
    r.etat === "partiel" && "Lecture partielle : " + r.raison].filter(Boolean);
}

/* ---------- Mémoire seule ---------- */
/* absent, verrouillé ou ouvert. Verrouillé, seule l’enveloppe chiffrée reste : le contenu est oublié et le mot de passe redemandé.
   Quitter, recharger ou effacer oublie tout. */
export const RUBRIQUES_PRIVEES = ["finances", "administratif", "animaux"];
export const DELAI_VERROU = 5 * 60000;
const SENSIBLES = new Set(["nom", "valeur", "numero", "document", "fournisseur", "titre", "motif", "texte", "acte_lu", "attribution_selon", "produit", "dose", "montant", "raison", "de", "vers", "action"]);
const aplatir = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const sensibles = x => !x || typeof x !== "object" ? [] : Object.entries(x).flatMap(([k, v]) => typeof v === "string" ? (SENSIBLES.has(k) ? [v] : []) : sensibles(v));
export function ouvrirPrive({ temps = () => Date.now(), attendre = setTimeout, annuler = clearTimeout, visible = () => document.visibilityState === "visible" } = {}) {
  let enveloppe = null, contenu = null, borne = null, geste = 0, minuteur, tour = 0, changer = () => {};
  /* origine : « depot » ou « fichier ». attente : coffre du dépôt arrivé pendant qu’un fichier choisi à la main est en place. */
  let origine = null, attente = null, imports = 0, motif = "";
  const memes = (a, b) => a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b);
  const fermer = () => { annuler(minuteur); contenu = null; tour++; };
  /* Pendant l’ouverture d’un fichier, le dépôt efface le clair sans interrompre ce geste. */
  const purger = () => { if (imports) { annuler(minuteur); contenu = null; } else fermer(); };
  const verrouiller = () => { const utile = contenu !== null; fermer(); if (utile) changer(); };
  const armer = () => { annuler(minuteur); geste = temps(); minuteur = attendre(verrouiller, DELAI_VERROU); };
  /* Au retour d’une veille, la minuterie peut être en retard : l’heure est relue à chaque lecture, et l’écran redessiné sans le contenu. */
  const lu = () => { if (contenu && temps() - geste >= DELAI_VERROU) { fermer(); queueMicrotask(() => changer()); } return contenu; };
  async function ouvrir(e, phrase, venue) {
    motif = "Ouverture interrompue";
    /* Page quittée, cachée ou verrouillée, fenêtre fermée : le résultat est jeté, dès la lecture du fichier. */
    const ici = ++tour, encore = () => { if (ici !== tour || !visible()) throw new RefusPrive(motif); };
    e = await e; encore();
    const x = lirePrive(await dechiffrer(e, phrase)); encore();
    if (borne !== null && Date.parse(x.genere_le) < Date.parse(borne)) throw new RefusPrive("Cet instantané est plus ancien que le précédent");
    enveloppe = e; origine = venue; if (memes(attente, e)) attente = null;
    contenu = x; borne = x.genere_le; armer(); changer();
  }
  /* Le choix de la personne passe avant le dépôt, quel que soit l’ordre d’arrivée. */
  async function importer(e, phrase) {
    imports++;
    try { await ouvrir(e, phrase, "fichier"); }
    finally { imports--; if (!imports && attente && origine !== "fichier") prendre(); }
  }
  /* Un coffre différent remplace le chiffré, jamais le clair : tout se referme et la phrase est redemandée. */
  function prendre() { if (!attente) return; motif = "Le coffre du dépôt vient de changer. Recommence"; fermer(); enveloppe = attente; attente = null; origine = "depot"; changer(true); }
  return {
    suivre(f) { changer = f; },
    get etat() { return lu() ? "ouvert" : enveloppe ? "verrouillé" : "absent"; },
    /* Une rubrique à la fois : un écran ne reçoit jamais les données de l’autre. */
    rubrique(nom) { return RUBRIQUES_PRIVEES.includes(nom) && lu() ? contenu[nom] : null; },
    get genere_le() { return lu() ? contenu.genere_le : null; },
    /* Garde l’enveloppe chiffrée, sans l’ouvrir. */
    deposer(e) { fermer(); enveloppe = e; origine = "fichier"; attente = null; borne = null; changer(); },
    /* Coffre lu dans le dépôt : gardé chiffré. Identique au précédent, il ne change rien. */
    proposer(e) { if (memes(e, enveloppe)) { attente = null; return; } attente = e; if (!imports && origine !== "fichier") { prendre(); return; } if (origine === "depot") purger(); changer(true); },
    /* Lecture du dépôt en échec : son contenu ouvert disparaît. garder : le chiffré reste, à rouvrir avec la phrase. Un fichier choisi à la main n’est pas concerné. */
    perdre(garder) {
      if (!garder) attente = null;
      if (origine === "depot") { if (!imports) motif = "Le dépôt n’a pas confirmé ce coffre"; purger(); if (!garder) { enveloppe = null; origine = null; } }
      changer(true);
    },
    prendreDepot: prendre,
    get origine() { return origine; },
    get attente() { return attente !== null; },
    /* e : une enveloppe, ou la promesse d’une enveloppe encore en lecture. */
    recevoir: importer,
    interrompre() { tour++; },
    async deverrouiller(phrase) { exiger(enveloppe !== null, "Aucun instantané reçu"); return ouvrir(enveloppe, phrase, origine); },
    toucher() { if (lu()) armer(); },
    verrouiller,
    effacer() { fermer(); enveloppe = attente = origine = null; borne = null; changer(); },
    /* Garde-fou en plus, tant que le contenu est ouvert : un texte libre recopie-t-il une valeur privée ? Une reformulation passe. */
    reprend(texte) {
      if (!lu()) return false;
      const t = " " + aplatir(String(texte)) + " ", colle = t.replaceAll(" ", "");
      return sensibles(contenu).some(v => { const a = aplatir(v), c = a.replaceAll(" ", ""); return a.length >= 3 && (t.includes(" " + a + " ") || (/\d/.test(c) && c.length >= 4 && colle.includes(c))); });
    }
  };
}
