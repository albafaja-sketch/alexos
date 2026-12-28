import { courte, dateValide, duree, jourDe, NON_VERIFIE } from "./dates.js";
import { couvert, exiger, texte } from "./periodes.js";
import { illustrationPour } from "./exercices.js";

const positif = n => Number.isFinite(n) && n > 0;
const compte = n => Number.isSafeInteger(n) && n > 0;
const mesures = { duree: positif, distance: positif };
const fins = { repetitions: compte, duree: positif, distance: positif, lap: x => x === true };
const genres = ["échauffement", "exercice", "course", "récupération", "retour au calme", "autre"];

// Un seul passage dans l’ordre source, quelle que soit la valeur de tours.
function lireDeroule(liste, etat) {
  if (!Array.isArray(liste)) {
    etat.avis.push("Déroulé Sport illisible.");
    return [];
  }
  const lus = [];
  for (const e of liste) {
    const lu = lireEntree(e, etat);
    if (lu) lus.push(lu);
    else etat.avis.push("Étape ou groupe Sport illisible.");
  }
  return lus;
}

function lireEntree(e, etat) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return;
  const cles = Object.keys(fins).filter(k => Object.hasOwn(e, k));
  if ("tours" in e || "etapes" in e) {
    if (!compte(e.tours) || ("genre" in e && !genres.includes(e.genre)) || cles.length) return;
    const etapes = lireDeroule(e.etapes, etat);
    if (e.genre && !etat.garmin) etat.avis.push("Genre de groupe sans lecture Garmin datée.");
    if (etapes.length) return { tours: e.tours, etapes, ...(e.genre && etat.garmin && { genre: e.genre }) };
    return;
  }
  const fin = cles[0];
  if (!genres.includes(e.genre) || cles.length !== 1 || !fins[fin](e[fin])) return;
  const lu = { genre: e.genre };
  if (e.genre === "exercice") {
    if (!texte(e.code) || !texte(e.categorie)) return;
    lu.code = e.code;
    lu.categorie = e.categorie;
    if (!illustrationPour(e.code, e.categorie)) etat.inconnus.add(e.code);
    if (texte(e.charge)) lu.charge = e.charge;
    else etat.chargeAbsente = true;
    if (fin === "repetitions" && e.par_cote === true) lu.par_cote = true;
  }
  lu[fin] = e[fin];
  return lu;
}

export function detailEtape(e) {
  if (e.genre === "exercice") {
    const fiche = illustrationPour(e.code, e.categorie);
    return fiche ? { libelle: fiche.nom, fiche } : { libelle: "Mouvement non répertorié", code: e.code };
  }
  return { libelle: e.genre === "récupération" && e.lap ? "Récupération libre, bouton Lap" : e.genre };
}

function extraire(x, regles, avis) {
  const lu = {};
  for (const [cle, valide] of Object.entries(regles)) {
    if (!(cle in x)) continue;
    if (valide(x[cle])) lu[cle] = x[cle];
    else avis.push("Valeur Garmin illisible.");
  }
  return lu;
}

export function lireSport(r, taches, etapes, avis) {
  const seances = [], vus = new Set(), inconnus = new Set();
  exiger(Array.isArray(r.seances));
  for (const s of r.seances) {
    const t = taches.get(s?.tache);
    if (t?.domaine !== "sport" || t.actions?.length === 0 || t.total !== undefined || t.minutes === 0 || vus.has(t.id) || !texte(s.nom) ||
        !["course", "musculation", "autre"].includes(s.genre) || !dateValide(s.date)) {
      avis.push("Séance ou lien Sport illisible."); continue;
    }
    vus.add(t.id);
    const lu = { tache: t.id, nom: s.nom, genre: s.genre, date: s.date, ...extraire(s, mesures, avis) };
    if (s.heure_indicative === true) lu.heure_indicative = true;
    if (Array.isArray(s.consignes)) lu.consignes = s.consignes.filter(texte);
    const source = r.sources.find(x => x.nom === t.source && x.nom === "Garmin");
    const etat = { avis, inconnus, chargeAbsente: false, garmin: source && couvert({ sources: [source] }, s.date) };
    lu.deroule = lireDeroule(s.deroule, etat);
    if (etat.chargeAbsente) lu.avisCharge = "Charge non précisée par Garmin";
    const a = s.realise;
    if (a !== undefined) {
      if (source && dateValide(a?.date) && couvert({ sources: [source] }, a.date) &&
          a.date <= jourDe(source.lu_le) && (positif(a.duree) || positif(a.distance))) {
        lu.realise = { date: a.date, ...extraire(a, mesures, avis) };
      } else avis.push("Réalisé sans lecture Garmin datée.");
    }
    seances.push(lu);
  }
  if (inconnus.size) avis.push("Codes Garmin non répertoriés : " + [...inconnus].join(", "));
  return { seances };
}

export function seancesSport(r, vue) {
  return (r?.seances ?? []).map(s => {
    const t = vue.taches.get(s.tache);
    const etat = s.realise ? "lu dans Garmin" : t?.statut === "fait" ? "déclaré" :
      s.date < vue.aujourdhui ? NON_VERIFIE : t?.statut ?? NON_VERIFIE;
    return { ...s, t, etat };
  });
}

/* Résumé Garmin sans déroulé ni démonstration. La lecture source reste intacte. */
const GENRES_AFFICHES = { course: "Course", musculation: "Musculation", autre: "Autre séance" };
const mesureTexte = s => [
  s.duree && (Number.isInteger(s.duree) ? duree(s.duree) : s.duree.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " min"),
  s.distance && s.distance.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km"
].filter(Boolean).join(" · ");
export function sportAffiche(m) {
  return [...seancesSport(m.journee?.rubriques.sport, m.vue), ...(m.sportArchives || []).map(s => ({ ...s, etat: "lu dans Garmin" }))];
}
export const sportDe = (m, id) => sportAffiche(m).find(s => s.tache === id);
export function infosGarmin(s, aujourdhui) {
  if (!s) return [];
  const plan = [GENRES_AFFICHES[s.genre], mesureTexte(s), courte(s.date)].filter(Boolean).join(" · ");
  const reel = s.realise ? [mesureTexte(s.realise), courte(s.realise.date), s.archive_lue_le && "archive lue " + courte(jourDe(s.archive_lue_le))].filter(Boolean).join(" · ")
    : s.etat === "déclaré" ? "Déclaré fait, mesure Garmin non reçue"
    : s.date < aujourdhui ? "Non vérifié" : null;
  return [["Garmin prévu", plan], ...(reel ? [[s.realise ? "Garmin réalisé" : "Réalisation", reel]] : [])];
}
export const texteGarmin = infos => infos.map(([nom, v]) => nom + " : " + v);
export const sportSansLigne = (m, date, ids) => sportAffiche(m).filter(s =>
  !ids.has(s.tache) && (s.date === date || s.realise?.date === date));
