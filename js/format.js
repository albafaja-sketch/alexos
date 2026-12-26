/* Lecture tolérante du format v3 (docs/FORMAT-v3.md).
   Rien d'illisible n'arrive à l'écran, rien n'est inventé, et chaque mise à l'écart produit une alerte. */
import { NON_VERIFIE, dateValide, heureValide, instantValide } from "./dates.js";

import { codeAgent } from "./travail.js";
import { lireRubriques } from "./sections.js";

export const DOMAINES = ["agenda", "travail", "cnam", "sport", "cuisine", "maison", "animaux", "administratif", "finances", "photo", "à classer"];
const STATUTS = ["prévu", "partiel", "fait", "non fait", NON_VERIFIE, "à replacer"];
const SOUPLESSES = ["fixe", "important", "souple"];
export const ETATS = ["appliqué", "annulé", "à décider"];
export const TYPES = ["ajouter", "cocher", "reporter", "retirer", "noter", "annuler"];

const objet = x => x !== null && typeof x === "object" && !Array.isArray(x);
const texte = x => typeof x === "string" && x.trim() !== "" ? x : null;
const entier = x => Number.isInteger(x) && x >= 0;
const textes = x => Array.isArray(x) ? x.filter(texte) : [];
const instantOu = x => instantValide(x) ? x : NON_VERIFIE;

function commun(x) {
  if (!objet(x) || !texte(x.id) || !texte(x.titre)) return null;
  const r = {
    id: x.id, titre: x.titre, source: texte(x.source) || NON_VERIFIE,
    domaine: DOMAINES.includes(x.domaine) ? x.domaine : "à classer",
    minutes: entier(x.minutes) ? x.minutes : NON_VERIFIE,
    souplesse: SOUPLESSES.includes(x.souplesse) ? x.souplesse : "important",
    statut: STATUTS.includes(x.statut) ? x.statut : NON_VERIFIE,
    reel: Array.isArray(x.reel) ? x.reel.filter(s => objet(s) && dateValide(s.date) && texte(s.texte)).map(s => ({ date: s.date, texte: s.texte })) : []
  };
  if ("lu_le" in x) r.lu_le = instantOu(x.lu_le);
  if (texte(x.reste)) r.reste = x.reste;
  if (objet(x.prochaine_action) && texte(x.prochaine_action.texte)) {
    r.prochaine_action = { texte: x.prochaine_action.texte, tache: texte(x.prochaine_action.tache) };
  }
  return r;
}

function lireRecette(x) {
  if (!objet(x)) return null;
  const p = objet(x.portions) ? x.portions : {};
  return {
    ...(texte(x.nom) && { nom: x.nom }),
    ...(entier(x.duree) && { duree: x.duree }),
    ...(Array.isArray(x.ingredients) && { ingredients: x.ingredients.flatMap(i =>
      texte(i) ? [i] : objet(i) && texte(i.nom) && Number.isFinite(i.quantite) && i.quantite > 0 && texte(i.unite)
        ? [{ nom: i.nom, quantite: i.quantite, unite: i.unite }] : []) }),
    portions: { ce_soir: entier(p.ce_soir) ? p.ce_soir : NON_VERIFIE, demain_midi: entier(p.demain_midi) ? p.demain_midi : NON_VERIFIE },
    stock: textes(x.stock), acheter: textes(x.acheter), materiel: textes(x.materiel), etapes: textes(x.etapes)
  };
}

function lireElement(x) {
  const r = commun(x);
  if (!r) return null;
  if (r.domaine === "travail" && "agent" in x) r.agent = typeof x.agent === "string" && x.agent.trim() ? x.agent : typeof x.agent === "number" ? String(x.agent) : "Code illisible";
  if (heureValide(x.heure)) r.heure = x.heure;
  if (dateValide(x.echeance)) r.echeance = x.echeance;
  if (entier(x.total) || x.total === NON_VERIFIE) r.total = x.total;
  for (const c of ["lieu", "depart_pour", "etape"]) if (texte(x[c])) r[c] = x[c];
  r.a_prendre = textes(x.a_prendre);
  if (Array.isArray(x.actions)) r.actions = x.actions.filter(a => a === "cocher" || a === "reporter");
  const recette = lireRecette(x.recette);
  if (recette) r.recette = recette;
  return r;
}

/* Gestes permis sur un élément. À 0 minute, une simple information : aucun par défaut. Une question se reconnaît à "actions":[] explicite. */
export function gestes(t) {
  if (t.garmin) return { question: false, cocher: t.statut !== "fait", reporter: false, retirer: false };
  const question = Array.isArray(t.actions) && t.actions.length === 0;
  const defaut = t.souplesse === "fixe" || t.total !== undefined || t.minutes === 0 ? [] : ["cocher", "reporter"];
  const permis = t.actions || defaut, ouvert = t.statut !== "fait";
  return {
    question: question && t.souplesse !== "fixe" && t.total === undefined,
    cocher: ouvert && permis.includes("cocher"),
    reporter: ouvert && (permis.includes("reporter") || (t.domaine === "travail" && permis.includes("cocher"))),
    retirer: t.domaine !== "travail" && ouvert && !question && t.souplesse !== "fixe" && t.total === undefined && (t.minutes !== 0 || permis.length > 0)
  };
}

/* Lit un fichier journees/<nom>.json. Rend { ok, journee, alertes }. */
export function lireJournee(brut, nom) {
  let x;
  try { x = typeof brut === "string" ? JSON.parse(brut) : brut; } catch { x = null; }
  if (!objet(x) || !dateValide(x.date) || (nom && x.date !== nom)) return { ok: false, journee: null, alertes: [] };

  const alertes = [], vus = new Set();
  const liste = (cle, lire, quoi) => {
    if (!Array.isArray(x[cle])) { alertes.push(`La liste « ${quoi} » est absente ou illisible.`); return []; }
    const lus = x[cle].map(lire).filter(Boolean), perdus = x[cle].length - lus.length;
    if (perdus) alertes.push(perdus > 1 ? `${perdus} lignes illisibles dans « ${quoi} ».` : `Une ligne illisible dans « ${quoi} ».`);
    return lus;
  };
  const unique = r => { if (!r || vus.has(r.id)) return null; vus.add(r.id); return r; };

  const elements = liste("elements", e => unique(lireElement(e)), "Ma journée");
  const a_venir = liste("a_venir", e => dateValide(e && e.date) ? unique(((r) => r && { ...r, date: e.date })(lireElement(e))) : null, "À venir");
  const objectifs = liste("objectifs", o => {
    const r = commun(o);
    if (!r) return null;
    r.date = dateValide(o.date) ? o.date : null;
    const brutes = Array.isArray(o.etapes) ? o.etapes : [];
    r.etapes = brutes.map(e => { const s = commun(e); return s && { ...s, date: dateValide(e.date) ? e.date : null }; }).filter(Boolean);
    if (r.etapes.length !== brutes.length) alertes.push("Une étape d’objectif est illisible.");
    return r;
  }, "Objectifs");
  const sources = liste("sources", s => objet(s) && texte(s.nom) ? { nom: s.nom, lu_le: instantOu(s.lu_le) } : null, "Sources");

  const resultats = new Map();
  const resultatsLisibles = objet(x.resultats);
  if (!resultatsLisibles) alertes.push("Les réponses de Lou sont illisibles.");
  else for (const [id, r] of Object.entries(x.resultats)) {
    const bon = objet(r) && ETATS.includes(r.etat);
    if (!bon) alertes.push("Une réponse de Lou est illisible.");
    const lu = bon ? { etat: r.etat, date: dateValide(r.date) ? r.date : null } : { etat: "illisible", date: null };
    if (lu.etat === "à décider") {
      lu.question = texte(r.question);
      if (!lu.question) alertes.push("Une décision t’attend, mais Lou n’a pas écrit sa question.");
    }
    resultats.set(id, lu);
  }
  if (!instantValide(x.publie_le)) alertes.push("L’heure de publication est illisible.");

  const rubriques = lireRubriques(x.rubriques, [...elements, ...a_venir], objectifs, alertes, sources);
  const fiches = rubriques.travail?.agents || [];
  const liens = new Map(fiches.flatMap(a => Object.values(a.actions).map(id => [id, a.code])));
  for (const t of [...elements, ...a_venir]) {
    const code = liens.get(t.id);
    if (t.agent !== undefined) {
      if (!codeAgent(t.agent)) alertes.push("113 : code d’agent illisible.");
      else if (!fiches.some(a => a.code === t.agent)) alertes.push("113 : agent sans fiche.");
      if (code && code !== t.agent) alertes.push("113 : codes différents, celui de la fiche est conservé.");
    }
    if (code) t.agent = code;
  }
  const garmin = new Map((rubriques.sport?.seances ?? []).map(s => [s.tache, s]));
  for (const t of [...elements, ...a_venir]) {
    const s = garmin.get(t.id);
    if (!s) continue;
    t.garmin = true;
    if (s.realise) t.statut = "fait";
    else if (s.date < x.date && t.statut !== "fait") t.statut = NON_VERIFIE;
  }
  return { ok: true, alertes: [...new Set(alertes)], journee: {
    date: x.date, publie_le: instantOu(x.publie_le), rubriques, mot: texte(x.mot) || "", sources, elements, a_venir, objectifs,
    objectif_affiche: texte(x.objectif_affiche), resultats, resultatsLisibles
  } };
}

/* Une action de l’ancien format porte un statut, une durée ou une souplesse, absents du v3. */
export function estActionV2(brut) {
  let x;
  try { x = JSON.parse(brut); } catch { return false; }
  return objet(x) && ["statut", "minutes", "souplesse"].some(c => c in x);
}

/* Lit un fichier actions/<nom>.json. Rend l'action, réduite aux champs du format, ou null. */
export function lireAction(brut, nom) {
  let x;
  try { x = typeof brut === "string" ? JSON.parse(brut) : brut; } catch { return null; }
  if (!objet(x) || !texte(x.id) || (nom && x.id !== nom) || !TYPES.includes(x.type) || !texte(x.cible) || !instantValide(x.lu_le)) return null;
  const a = { id: x.id, type: x.type, cible: x.cible, source: texte(x.source) || NON_VERIFIE, lu_le: x.lu_le, base: instantOu(x.base) };
  if (a.type === "ajouter" || a.type === "reporter") { if (!dateValide(x.date)) return null; }
  if (a.type === "ajouter") {
    if (!texte(x.titre)) return null;
    a.titre = x.titre; a.date = x.date; a.domaine = DOMAINES.includes(x.domaine) ? x.domaine : "à classer";
  }
  if (a.type === "reporter") a.date = x.date;
  if (a.type === "noter") { if (!texte(x.texte)) return null; a.texte = x.texte; }
  return a;
}
