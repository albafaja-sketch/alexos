/* Finances : lecture stricte du relevé contenu dans le coffre chiffré, et des échéances neutres du journal. Voir CONTRAT-PRIVE.md.
   Aucun fichier en clair n’entre ici : seul prive.js appelle lireReleve, après déchiffrement.
   Aucun calcul ici : un montant est un texte, vérifié puis montré tel quel. Le moteur reste seul juge des chiffres. */
import { dateValide, jourDe, NON_VERIFIE } from "./dates.js";
import { instant } from "./periodes.js";
import { champsExacts as objet, exigerPrive as exiger } from "./enveloppe.js";
import { PROFIL } from "./profil.js";

export const SCHEMA = "alexos.finances.prive", VERSION_SCHEMA = 2;
export const LIMITES = { echeances: 100, propositions: 20, texte: 160, titre: 80, id: 64 };
export const STATUTS = ["prévu", "confirmé", "réglé", "à vérifier"];
export const QUALITES = ["vérifié", "à vérifier", "non vérifié", "non reçu"];

/* Caractères de contrôle, invisibles ou de sens d’écriture : ils peuvent déguiser un texte. */
export const CACHES = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u;
/* Coordonnées et accès, exclus même d’un relevé privé. Espaces insécables, tirets, points, barres et parenthèses ne les cachent pas. */
const COORDONNEES = [/\b[A-Z]{2}\d{2}(?:[\s._/()\p{Pd}]{0,3}[A-Z0-9]{4}){3,}/iu, /(?:\p{Nd}[\s._/()\p{Pd}]{0,3}){9,}/u, /\S@\S+\.\S/, /\b(?:https?|ftp|file|javascript|data):/i, /\bwww\./i];
export function texteSur(x, max) {
  return typeof x === "string" && x.trim() !== "" && x === x.trim() && [...x].length <= max && !CACHES.test(x) && !COORDONNEES.some(r => r.test(x));
}
const texte = (x, max, lieu) => { exiger(texteSur(x, max), "Texte refusé", lieu); return x; };
const texteOuNul = (x, max, lieu) => x === null ? null : texte(x, max, lieu);
const parmi = (x, valeurs, lieu) => { exiger(valeurs.includes(x), "Valeur non prévue", lieu); return x; };
export const identifiant = x => typeof x === "string" && x.length <= LIMITES.id && /^[a-z][a-z0-9-]*$/i.test(x) && !COORDONNEES.some(r => r.test(x));
const reference = (x, lieu) => { exiger(identifiant(x), "Identifiant refusé", lieu); return x; };

const jour = (x, lieu) => { exiger(dateValide(x), "Date illisible", lieu); exiger(PROFIL.date(x), PROFIL.mots.date, lieu); return x; };
const jourOuNul = (x, lieu) => x === null ? null : jour(x, lieu);
/* Le jour affiché est celui de Paris : il doit être admis lui aussi. */
const moment = (x, lieu) => { exiger(instant(x), "Instant illisible", lieu); exiger(PROFIL.date(x.slice(0, 10)) && PROFIL.date(jourDe(x)), PROFIL.mots.date, lieu); return x; };

/* « 1234.56 » : deux décimales, sans zéro inutile, sans moins zéro. Jamais un nombre JSON, qui pourrait être arrondi. */
const MONTANT = /^-?(?:0|[1-9]\d{0,8})\.\d{2}$/;
export const montantValide = (x, { negatif = false } = {}) => typeof x === "string" && MONTANT.test(x) && x !== "-0.00" && (negatif || x[0] !== "-");
function montant(x, lieu, options) { exiger(montantValide(x, options), "Montant illisible", lieu); return x; }
/* Mise en forme par le texte seul : retirer les séparateurs redonne la valeur reçue. */
export function montantFr(x) {
  const [entier, decimales] = x.replace("-", "").split(".");
  return (x[0] === "-" ? "\u2212" : "") + entier.replace(/\B(?=(\d{3})+$)/g, "\u202F") + "," + decimales + "\u00A0€";
}

const MESURE = ["montant", "qualite", "provenance", "observe_le", "motif"];
function mesure(x, lieu, { negatif = false, date = false } = {}, borne) {
  objet(x, date ? [...MESURE, "date"] : MESURE, lieu);
  const r = { montant: x.montant === null ? null : montant(x.montant, lieu, { negatif }), qualite: parmi(x.qualite, QUALITES, lieu),
    provenance: texteOuNul(x.provenance, LIMITES.titre, lieu), observe_le: x.observe_le === null ? null : moment(x.observe_le, lieu), motif: texteOuNul(x.motif, LIMITES.texte, lieu) };
  if (r.montant === null) exiger(r.qualite !== "vérifié", "Valeur vérifiée mais absente", lieu);
  else exiger(r.qualite !== "non reçu" && r.provenance !== null, "Provenance ou qualité contradictoire", lieu);
  if (r.qualite === "vérifié") exiger(r.observe_le !== null, "Valeur vérifiée sans date d’observation", lieu);
  if (r.observe_le) exiger(Date.parse(r.observe_le) <= Date.parse(borne), "Observation postérieure à la lecture", lieu);
  if (date) r.date = jourOuNul(x.date, lieu);
  return r;
}
/* Les quatre blocs du haut, choisis et chiffrés par le moteur. « aucun » est une réponse, « non reçu » une absence :
   l’un comme l’autre ne porte aucune valeur. Rien n’est déduit de la synthèse, des propositions ou des échéances. */
export const PRESENCES = ["présent", "à vérifier", "aucun", "non reçu"];
function priorite(x, lieu, champs) {
  objet(x, ["etat", ...Object.keys(champs)], lieu);
  const r = { etat: parmi(x.etat, PRESENCES, lieu) }, porteur = r.etat === "présent" || r.etat === "à vérifier";
  for (const [k, lire] of Object.entries(champs)) { exiger(porteur || x[k] === null, "Valeur sans bloc présent", lieu); r[k] = x[k] === null ? null : lire(x[k], lieu); }
  return r;
}
function lirePriorites(x) {
  objet(x, ["provenance", "virement", "decouvert", "echeance", "disponible"], "priorites");
  const titre = (v, l) => texte(v, LIMITES.titre, l), positif = (v, l) => montant(v, l), signe = (v, l) => montant(v, l, { negatif: true });
  const r = { provenance: texteOuNul(x.provenance, LIMITES.titre, "priorites"),
    virement: priorite(x.virement, "priorité virement", { montant: positif, de: titre, vers: titre, date: jour, execution: (v, l) => { exiger(v === "non exécuté", "Un virement proposé doit être « non exécuté »", l); return v; } }),
    decouvert: priorite(x.decouvert, "priorité découvert", { montant: signe, du: jour, au: jour }),
    echeance: priorite(x.echeance, "priorité échéance", { montant: positif, titre, date: jour, statut: (v, l) => parmi(v, ["prévu", "confirmé", "à vérifier"], l) }),
    disponible: priorite(x.disponible, "priorité disponible", { montant: signe, paie_le: jour }) };
  const { virement: v, decouvert: d } = r;
  exiger(v.execution !== null || v.etat === "aucun" || v.etat === "non reçu", "Un virement proposé doit être « non exécuté »", "priorité virement");
  exiger(!d.du || !d.au || d.du <= d.au, "Période inversée", "priorité découvert");
  exiger(r.provenance !== null || [v, d, r.echeance, r.disponible].every(b => b.etat === "non reçu"), "Provenance ou qualité contradictoire", "priorites");
  return r;
}
function liste(x, max, lieu, lire) {
  exiger(Array.isArray(x), "Liste attendue", lieu);
  exiger(x.length <= max, "Liste trop longue", lieu);
  const vus = new Set();
  return x.map((e, i) => {
    const r = lire(e, lieu + " " + (i + 1));
    exiger(!vus.has(r.id), "Identifiant en double", lieu);
    vus.add(r.id);
    return r;
  });
}

/* Rend le relevé réduit aux champs prévus, figé, ou lève un RefusPrive. Rien n’est accepté à moitié. */
export function lireReleve(x) {
  /* L’en-tête passe avant le reste. */
  exiger(x !== null && typeof x === "object" && x.schema === SCHEMA, "Relevé Finances inconnu", "finances");
  exiger(x.version === VERSION_SCHEMA, "Version de relevé inconnue", "finances");
  exiger(x.nature === PROFIL.nature, PROFIL.mots.nature, "finances");
  objet(x, ["schema", "version", "nature", "lu_le", "genere_le", "periode", "etat", "raison", "devise", "priorites", "synthese", "propositions", "echeances"], "racine");

  const lu_le = moment(x.lu_le, "lu_le"), genere_le = moment(x.genere_le, "genere_le");
  exiger(Date.parse(lu_le) <= Date.parse(genere_le), "Lecture postérieure à l’export", "lu_le");
  objet(x.periode, ["du", "au"], "periode");
  const periode = { du: jour(x.periode.du, "periode"), au: jour(x.periode.au, "periode") };
  exiger(periode.du <= periode.au, "Période inversée", "periode");
  const etat = parmi(x.etat, ["complet", "partiel"], "etat"), raison = texteOuNul(x.raison, LIMITES.texte, "raison");
  exiger((etat === "partiel") === (raison !== null), "Raison obligatoire si partiel, nulle sinon", "raison");
  parmi(x.devise, ["EUR"], "devise");

  const priorites = lirePriorites(x.priorites);
  const s = objet(x.synthese, ["solde_disponible", "a_payer", "a_virer", "point_bas"], "synthese");
  objet(s.a_payer, ["confirme", "prevu"], "a_payer");
  const synthese = {
    solde_disponible: mesure(s.solde_disponible, "solde_disponible", { negatif: true }, lu_le),
    a_payer: { confirme: mesure(s.a_payer.confirme, "a_payer confirme", {}, lu_le), prevu: mesure(s.a_payer.prevu, "a_payer prevu", {}, lu_le) },
    a_virer: mesure(s.a_virer, "a_virer", {}, lu_le),
    point_bas: mesure(s.point_bas, "point_bas", { negatif: true, date: true }, lu_le)
  };
  const bas = synthese.point_bas.date;
  exiger(bas === null || (periode.du <= bas && bas <= periode.au), "Point bas hors de la période", "point_bas");

  const propositions = liste(x.propositions, LIMITES.propositions, "proposition", (p, lieu) => {
    objet(p, ["id", "de", "vers", "montant", "date", "motif", "provenance", "qualite", "execution", "tache"], lieu);
    /* Une proposition exécutée n’est plus une proposition : le relevé entier est refusé. */
    exiger(p.execution === "non exécuté", "Une proposition doit être « non exécuté »", lieu);
    const m = p.montant === null ? null : montant(p.montant, lieu);
    exiger(m !== "0.00", "Montant illisible", lieu);
    const qualite = parmi(p.qualite, QUALITES, lieu);
    exiger(m === null ? qualite !== "vérifié" : qualite !== "non reçu", "Provenance ou qualité contradictoire", lieu);
    return { id: reference(p.id, lieu), de: texte(p.de, LIMITES.titre, lieu), vers: texte(p.vers, LIMITES.titre, lieu), montant: m, date: jourOuNul(p.date, lieu),
      motif: texte(p.motif, LIMITES.texte, lieu), provenance: texte(p.provenance, LIMITES.titre, lieu), qualite, execution: p.execution, tache: p.tache === null ? null : reference(p.tache, lieu) };
  });
  const echeances = liste(x.echeances, LIMITES.echeances, "échéance", (e, lieu) => {
    objet(e, ["id", "titre", "date", "statut", "montant", "action", "motif", "provenance", "tache"], lieu);
    /* Un état que la page ne connaît pas reste visible, « à vérifier ». */
    const connu = STATUTS.includes(texte(e.statut, 40, lieu));
    return { id: reference(e.id, lieu), titre: texte(e.titre, LIMITES.titre, lieu), date: jourOuNul(e.date, lieu), statut: connu ? e.statut : "à vérifier", statutInconnu: !connu,
      montant: e.montant === null ? null : montant(e.montant, lieu), action: texteOuNul(e.action, LIMITES.titre, lieu), motif: texteOuNul(e.motif, LIMITES.texte, lieu),
      provenance: texte(e.provenance, LIMITES.titre, lieu), tache: e.tache === null ? null : reference(e.tache, lieu) };
  });
  return figer({ nature: x.nature, lu_le, genere_le, periode, etat, raison, priorites, synthese, propositions, echeances });
}
function figer(x) { if (x && typeof x === "object") { Object.values(x).forEach(figer); Object.freeze(x); } return x; }

/* ---------- Échéances neutres du journal ---------- */
/* Une somme n’a rien à faire dans le journal. Une devise écrite est refusée partout. */
export const contientDevise = s => /\d\s*(?:k?[€$£]|euros?\b|eur\b|centimes?\b)|(?:[€$£]|\beur(?:os?)?\b)\s*\d/i.test(String(s));
/* Dans Finances, deux décimales suffisent, quelle que soit la suite. */
export const contientMontant = s => contientDevise(s) || /\d\s?[.,]\d{2}(?!\d)/.test(String(s));
/* Note générale, relevé présent : « 10,25 km » reste une mesure. */
export const contientSomme = s => contientDevise(s) || /\d\s?[.,]\d{2}(?!\d)(?!\s*(?:km|kg|cm|mm|ml|cl|min)(?!\p{L}))/iu.test(String(s));

/* Rubrique v3 facultative « finances » : { sources, etat, raison?, lignes: [{ id, titre, date, etat, lu_le, tache? }] }. */
export function lireFinancesNeutres(r, taches, etapes, avis) {
  const signaler = quoi => avis.push("Finances : " + quoi + ".");
  if (!["complet", "partiel"].includes(r.etat) || !Array.isArray(r.lignes)) throw new Error("Rubrique illisible");
  const vus = new Set(), lignes = [], lues = r.sources.map(s => s.lu_le), douteuse = lues.includes(NON_VERIFIE);
  if (douteuse) signaler("source non vérifiée, états à vérifier");
  for (const x of r.lignes) {
    if (!x || !identifiant(x.id) || vus.has(x.id) || !texteSur(x.titre, LIMITES.titre) || (x.date !== null && !dateValide(x.date)) || !instant(x.lu_le)) { signaler("entrée illisible"); continue; }
    if (contientMontant(x.titre)) { signaler("montant interdit dans le journal, ligne écartée"); continue; }
    if (Object.keys(x).some(k => !["id", "titre", "date", "etat", "lu_le", "tache"].includes(k))) signaler("champ non prévu ignoré");
    vus.add(x.id);
    const l = { id: x.id, titre: x.titre, date: x.date, statut: STATUTS.includes(x.etat) ? x.etat : "à vérifier", lu_le: x.lu_le };
    /* Une source contredite, ou plus ancienne que la ligne, ne confirme ni un état ni un règlement. */
    if (douteuse || !lues.some(i => Date.parse(i) >= Date.parse(x.lu_le))) {
      l.statut = "à vérifier"; l.lu_le = NON_VERIFIE;
      if (!douteuse) signaler("ligne plus récente que sa source, à vérifier");
    }
    if (x.tache !== undefined) { if (taches.get(x.tache)?.domaine === "finances") l.tache = x.tache; else signaler("lien de tâche invalide"); }
    lignes.push(l);
  }
  return { etat: r.etat, ...(r.etat === "partiel" && texteSur(r.raison, LIMITES.texte) && !contientMontant(r.raison) && { raison: r.raison }), lignes };
}

/* ---------- Réunion pour l’écran ---------- */
/* Une même échéance se reconnaît à son id, jamais à son titre, sa date ou son montant.
   Le relevé privé prime. Une date ou un état différent dans le journal est signalé, sans choisir à la place de personne. */
export function reunirEcheances(releve, neutre) {
  const parId = new Map((neutre?.lignes || []).map(l => [l.id, l])), lignes = [];
  for (const e of releve?.echeances || []) {
    const n = parId.get(e.id);
    parId.delete(e.id);
    lignes.push({ ...e, prive: true, lu_le: releve.lu_le, tache: e.tache || n?.tache || null, ecart: n && (n.date !== e.date || n.statut !== e.statut) ? n : null });
  }
  for (const n of parId.values()) lignes.push({ ...n, prive: false, montant: null, action: null, motif: null, provenance: null, tache: n.tache || null, ecart: null });
  return lignes;
}
/* Réglé seulement si aucune lecture ne dit autre chose. */
export const estRegle = l => l.statut === "réglé" && (!l.ecart || l.ecart.statut === "réglé");
/* Classement par date et par état lu. Une date passée n’est jamais comprise comme un règlement. */
export function classerEcheances(lignes, aujourdhui) {
  const triees = [...lignes].sort((a, b) => (a.date || "9").localeCompare(b.date || "9")), ouvertes = triees.filter(l => !estRegle(l));
  return { maintenant: ouvertes.filter(l => l.date && l.date <= aujourdhui), venir: ouvertes.filter(l => l.date > aujourdhui), sansDate: ouvertes.filter(l => !l.date), reglees: triees.filter(estRegle) };
}
