/* Logique du journal : aucune lecture réseau, aucun stockage, aucun affichage.
   États d'une action :
     à envoyer    gardée sur l'appareil, pas encore confirmée par le dépôt
     envoyée      déposée, aucune décision de Lou dans tout l'historique
     à vérifier   historique lu en partie : ni rejouée, ni superposée
     appliqué, annulé, à décider    décision de Lou */
import { NON_VERIFIE, dateValide, instantParis, instantValide, jourDe, plusJours } from "./dates.js";

const EN_COURS = new Set(["à envoyer", "envoyée"]);
export const enCours = c => EN_COURS.has(c.etat);

const COMPLEMENTS = { ajouter: ["titre", "date", "domaine"], cocher: [], reporter: ["date"], retirer: [], noter: ["texte"], annuler: [] };

/* Fabrique une action au format exact. `dernier` est l'instant de la dernière saisie connue :
   deux gestes dans la même seconde, ou une horloge qui recule un peu, gardent ainsi leur ordre. */
export function creerAction({ id, auteur = "Appareil", type, cible, base, datePlan, maintenant, dernier, complements = {} }) {
  if (!(type in COMPLEMENTS)) throw new Error("Type d’action inconnu");
  if (!id || !cible) throw new Error("Action sans identifiant ou sans cible");
  let t = maintenant.getTime();
  const d = dernier ? Date.parse(dernier) : NaN;
  if (d + 1000 > t && d - t < 86400000) t = d + 1000;
  const lu_le = instantParis(new Date(t));
  const a = { id, type, cible, source: auteur, lu_le, base: base || NON_VERIFIE };
  for (const c of COMPLEMENTS[type]) {
    if (typeof complements[c] !== "string" || !complements[c].trim()) throw new Error("Complément manquant : " + c);
    a[c] = complements[c];
  }
  if ("date" in a) {
    if (!dateValide(a.date)) throw new Error("Date invalide");
    const jour = jourDe(lu_le);
    if (type === "reporter" ? a.date <= jour || a.date <= datePlan : a.date < jour) throw new Error("La date doit être à venir");
  }
  return a;
}

const chrono = (a, b) => Date.parse(a.lu_le) - Date.parse(b.lu_le) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/* Un même id n'existe qu'une fois, qu'il vienne de l'appareil ou du dépôt. */
export function fusionner(...listes) {
  const m = new Map();
  for (const a of listes.flat()) if (!m.has(a.id)) m.set(a.id, a);
  return [...m.values()].sort(chrono);
}

/* Décisions de Lou, de la journée la plus récente à la plus ancienne : la première occurrence fait foi. */
export function indexerResultats(journees) {
  const index = new Map();
  for (const j of [...journees].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const [id, r] of j.resultats) if (!index.has(id)) index.set(id, r);
  }
  return index;
}

/* envois : Map id -> { etat: "tenté" | "envoyé" | "conflit", vu: publie_le connu au moment de l'envoi }.
   publie : publie_le de la dernière publication lue, null si une plus récente est illisible.
   Une action jamais tentée n'a pas pu être traitée : elle est en attente même si les archives manquent.
   De même tant qu'aucune publication n'a suivi son envoi. */
export function classer(actions, { index, complet, envois = new Map(), auDepot = new Set(), publie = null }) {
  return actions.map(action => {
    const r = index.get(action.id), envoi = envois.get(action.id), depose = auDepot.has(action.id) || (envoi && envoi.etat === "envoyé");
    let etat;
    if (envoi?.etat === "conflit") etat = "à vérifier";
    else if (envoi?.etat === "bloque") etat = "à envoyer";
    else if (r) etat = r.etat === "illisible" ? "à vérifier" : r.etat;
    else if ((envoi || depose) && !complet && !(envoi && envoi.vu && envoi.vu === publie)) etat = "à vérifier";
    else etat = depose ? "envoyée" : "à envoyer";
    return { action, etat, ...(envoi?.etat === "bloque" ? { bloque: true } : {}), date: r ? r.date : null, question: r && r.question || null };
  });
}

/* Actions à déposer : gardées ici, absentes du dépôt, sans décision. L'ordre chronologique
   place toujours une action avant son annulation. */
export const aDeposer = (classees, locales) => classees.filter(c => !c.bloque && c.etat === "à envoyer" && locales.has(c.action.id)).map(c => c.action);

function neutralisations(classees) {
  const par = new Map();
  for (const c of classees) if (c.action.type === "annuler" && (enCours(c) || c.etat === "appliqué")) {
    par.set(c.action.cible, [...(par.get(c.action.cible) || []), c.action]);
  }
  const chercher = (id, chemin = new Set()) => {
    if (chemin.has(id)) return null;
    const suite = new Set(chemin).add(id);
    return (par.get(id) || []).find(a => !chercher(a.id, suite)) || null;
  };
  return chercher;
}

/* Date qu'avait la tâche avant ce report. */
export function dateAnterieure(report, classees, journees, annulee) {
  const precedents = classees.filter(c => c.action.type === "reporter" && c.action.cible === report.cible && c.action.id !== report.id
    && (enCours(c) || c.etat === "appliqué") && !annulee(c.action.id) && chrono(c.action, report) < 0).map(c => c.action).sort(chrono);
  if (precedents.length) return precedents.pop().date;
  const base = journees.find(j => j.publie_le === report.base && j.publie_le !== NON_VERIFIE);
  if (base) {
    if (base.elements.some(e => e.id === report.cible)) return base.date;
    const v = base.a_venir.find(e => e.id === report.cible);
    if (v) return v.date;
  }
  const ajout = classees.find(c => c.action.type === "ajouter" && c.action.cible === report.cible);
  if (ajout) return ajout.action.date;
  return report.base === NON_VERIFIE ? jourDe(report.lu_le) : jourDe(report.base);
}

/* Seul filtre des tâches 113 déjà faites, partagé par toutes les vues à travers jour et venir.
   Une tâche faite reste visible si son réel est du jour affiché, ou si elle a été cochée dans l’application aujourd’hui,
   avant comme après traitement. Sinon elle ne vit plus que dans la fiche de l’agent. */
export function dejaFaite113(t, { ref, aujourdhui, classees, annulee }) {
  if (t.domaine !== "travail" || t.statut !== "fait" || t.reel.some(s => s.date === ref)) return false;
  return !classees.some(({ action: a, etat }) => a.type === "cocher" && a.cible === t.id && etat !== "annulé" && (!instantValide(a.lu_le) || jourDe(a.lu_le) === aujourdhui) && !annulee(a.id));
}

/* Superpose les seules actions en attente à la publication de Lou.
   journee peut être null. Rien de ce qui est reçu n'est modifié. */
export function superposer({ journee, journees = [], classees, aujourdhui }) {
  const ref = journee ? journee.date : aujourdhui;
  const annulee = neutralisations(classees);
  const parId = new Map(classees.map(c => [c.action.id, c]));
  const taches = new Map(), titres = new Map();

  for (const j of [...journees].sort((a, b) => a.date.localeCompare(b.date)).concat(journee || [])) {
    for (const e of [...j.elements, ...j.a_venir]) titres.set(e.id, e.titre);
  }
  if (journee) {
    for (const e of journee.elements) taches.set(e.id, { ...e, date: ref });
    for (const e of journee.a_venir) taches.set(e.id, { ...e });
  }
  for (const { action: a } of classees) if (a.type === "ajouter" && !titres.has(a.cible)) titres.set(a.cible, a.titre);

  const vives = classees.filter(c => enCours(c) && !annulee(c.action.id)).map(c => c.action).sort(chrono);
  for (const a of vives) if (a.type === "ajouter" && !taches.has(a.cible)) {
    taches.set(a.cible, { id: a.cible, titre: a.titre, date: a.date, domaine: a.domaine, source: a.source, minutes: NON_VERIFIE,
      statut: "prévu", souplesse: "souple", reel: [], a_prendre: [], ajout: a });
  }
  const deplacer = (t, date) => { t.date = date; delete t.heure; if (t.statut === "à replacer") t.statut = "prévu"; };
  for (const a of vives) {
    if (a.type === "annuler") {
      const c = parId.get(a.cible);
      if (!c || c.etat !== "appliqué") continue;
      const t = taches.get(c.action.cible);
      if (!t || (t.garmin && c.action.type !== "cocher")) continue;
      if (c.action.type === "cocher" && t.statut === "fait") { t.statut = "prévu"; t.inverse = a; }
      if (c.action.type === "ajouter") t.retrait = a;
      if (c.action.type === "reporter") {
        const plusRecent = classees.some(x => x.action.type === "reporter" && x.action.cible === t.id && (enCours(x) || x.etat === "appliqué")
          && !annulee(x.action.id) && chrono(x.action, c.action) > 0);
        if (!plusRecent) { deplacer(t, dateAnterieure(c.action, classees, journees, annulee)); t.inverse = a; }
      }
      continue;
    }
    const t = taches.get(a.cible);
    if (!t || (t.garmin && a.type !== "cocher")) continue;
    if (a.type === "cocher") { t.statut = "fait"; t.coche = a; }
    if (a.type === "reporter") { deplacer(t, a.date); t.report = a; }
    if (a.type === "retirer") t.retrait = a;
  }
  /* Une tâche cochée puis traitée par Lou peut encore être décochée si l'action d'origine est connue. */
  for (const { action: a, etat } of classees) {
    const t = taches.get(a.cible);
    if (a.type === "cocher" && etat === "appliqué" && t && t.statut === "fait" && !t.coche && !annulee(a.id)) t.cocheTraitee = a;
  }

  // Annuler une déclaration ne peut effacer une lecture de Garmin.
  for (const s of journee?.rubriques?.sport?.seances ?? []) {
    const t = taches.get(s.tache);
    /* Une tâche Garmin suit la date de la montre ; les autres conservent leur date et leurs reports. */
    if (t.garmin) t.date = s.date;
    if (s.realise) t.statut = "fait";
    else if (s.date < aujourdhui && t.statut !== "fait") t.statut = NON_VERIFIE;
  }
  const jour = [], venir = [], historique = [];
  for (const t of taches.values()) {
    if (t.retrait) continue;
    /* Échue, jamais antidatée : la tâche est montrée « à replacer ». */
    const bouge = t.report || t.inverse || t.ajout;
    if (bouge && t.statut !== "fait" && t.date < (t.date > ref ? aujourdhui : ref)) t.statut = "à replacer";
    (dejaFaite113(t, { ref, aujourdhui, classees, annulee }) ? historique : t.date > ref ? venir : jour).push(t);
  }
  venir.sort((a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99")));

  const notes = new Map();
  for (const a of vives) if (a.type === "noter") notes.set(a.cible, [...(notes.get(a.cible) || []), a]);

  /* Une action et son annulation, toutes deux en attente, ne changent rien : elles partent mais ne s'affichent pas. */
  const visible = c => !annulee(c.action.id) && !(c.action.type === "annuler" && parId.has(c.action.cible) && enCours(parId.get(c.action.cible)));
  return {
    aujourdhui, jour, venir, historique: new Set(historique.map(t => t.id)), taches: new Map([...jour, ...venir, ...historique].map(t => [t.id, t])), notes, titres, parId, ref,
    attente: classees.filter(c => (enCours(c) || c.etat === "à vérifier") && visible(c)),
    decider: classees.filter(c => c.etat === "à décider" && !annulee(c.action.id)),
    traites: classees.filter(c => (c.etat === "appliqué" || c.etat === "annulé") && c.action.type !== "annuler" && c.date && c.date >= plusJours(ref, -7) && !annuleeEnCours(c, classees, annulee))
      .sort((a, b) => b.date.localeCompare(a.date) || chrono(b.action, a.action))
  };
}
const annuleeEnCours = (c, classees, annulee) => { const a = annulee(c.action.id); return !!a && classees.some(x => x.action.id === a.id && enCours(x)); };

/* Évite le doublon d'un double appui : rend l'action équivalente déjà en attente, s'il y en a une. */
export function dejaEnAttente(classees, { type, cible, complements = {} }) {
  const annulee = neutralisations(classees);
  if (type === "ajouter" || type === "noter") return null;
  const derniere = classees.filter(c => (enCours(c) || c.etat === "à vérifier") && c.action.type === type && c.action.cible === cible && !annulee(c.action.id))
    .map(c => c.action).sort(chrono).pop();
  return derniere && (type !== "reporter" || derniere.date === complements.date) ? derniere : null;
}
