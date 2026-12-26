import { jourDe, lecture, dateValide, instantParis, jourSemaine, NON_VERIFIE, plusJours } from "./dates.js";
import { couvert, exiger, instant, minutes, minuit, NON_RECU, plage, texte } from "./periodes.js";

export const calendriers = ["perso", "pro"];
export function lireAgenda(r, taches, etapes, alertes = []) {
  const vus = new Set();
  const evenements = r.evenements.flatMap(e => {
    try {
      const { calendrier, debut, fin, tache, titre, lieu, trajet, depart, annule, informatif } = e;
      exiger(calendriers.includes(calendrier) && r.sources.some(s => s.calendrier === calendrier));
      exiger(informatif === undefined || typeof informatif === "boolean");
      exiger(titre === undefined || texte(titre));
      exiger(calendrier === "pro" || titre || tache);
      exiger(lieu === undefined || texte(lieu));
      exiger(annule === undefined || typeof annule === "boolean");
      const entiere = dateValide(debut);
      exiger(entiere ? dateValide(fin) : instant(debut) && instant(fin));
      const a = entiere ? minuit(debut) : Date.parse(debut), b = entiere ? minuit(fin) : Date.parse(fin);
      exiger(a < b && (trajet === undefined || minutes(trajet)) && (depart === undefined || instant(depart)));
      const sortie = depart ? Date.parse(depart) : a - (trajet || 0) * 60000;
      const lie = taches.has(tache) && !vus.has(tache);
      if (lie) vus.add(tache);
      else if (tache !== undefined) alertes.push("Agenda : tâche introuvable ou déjà liée.");
      return [{ calendrier, debut, fin, entiere, tache: lie ? tache : undefined,
        titre: titre || (tache && !lie ? "Occupé" : undefined), lieu, trajet, depart, annule, informatif, a, b, sortie }];
    } catch {
      alertes.push("Agenda : événement illisible.");
      for (const s of r.sources) if (s.etat !== NON_RECU && (!calendriers.includes(e?.calendrier) || s.calendrier === e.calendrier))
        Object.assign(s, { etat: "partiel", raison: "événement illisible", certifications: [] });
      return [];
    }
  });
  return { evenements: evenements.sort((x, y) => x.a - y.a) };
}

const croise = (a, b, c, d) => a < d && c < b;
const iso = ms => instantParis(new Date(ms));
// Heure murale de Paris vers instant, y compris un jour de changement d’heure.
function instantDe(date, heure) {
  const mur = date + "T" + heure;
  return Date.parse(mur + instantParis(new Date(Date.parse(mur + "Z") - 5400000)).slice(-6));
}
export function etatCalendrier(r, calendrier, date, aujourdhui) {
  const s = r?.sources.find(x => x.calendrier === calendrier);
  if (!s || s.etat === NON_RECU || date < s.du || date > s.au) return { etat: NON_RECU, raison: NON_RECU };
  const certification = s.certifications.filter(c => c.du <= date && date <= c.au)
    .sort((a, b) => Date.parse(b.lu_le) - Date.parse(a.lu_le))[0];
  const lu_le = certification?.lu_le ?? s.lu_le;
  const complet = couvert(r, date, date, calendrier);
  if (aujourdhui && jourDe(lu_le) < aujourdhui) return { etat: "partiel", ancien: complet, lu_le,
    raison: (complet ? "" : s.raison + ", ") + "lu " + lecture(lu_le, aujourdhui) };
  return complet
    ? { etat: "complet", lu_le: certification?.lu_le ?? s.lu_le }
    : { etat: "partiel", raison: s.raison, lu_le: s.lu_le };
}

export function jourAgenda(r, date, vue) {
  const [a, b] = plage(date);
  const etats = Object.fromEntries(calendriers.map(c => [c, etatCalendrier(r, c, date, vue?.aujourdhui)]));
  const manquants = calendriers.filter(c => etats[c].etat !== "complet");
  const incertitude = manquants.some(c => etats[c].etat === NON_RECU) ? NON_RECU : "à vérifier";
  // Le créneau d’une tâche 113 déjà faite reste occupé, avec son titre local.
  const tous = (r?.evenements || []).map(e => vue?.historique?.has(e.tache) ? { ...e, clos: true } : e);
  const actifs = tous.filter(e => !e.annule && !e.informatif);
  const evenements = tous.filter(e => croise(e.a, e.b, a, b));
  // Une tâche échue non replacée se traite le jour de la publication, comme dans Aujourd’hui.
  const jourDeTache = t => t.statut === "à replacer" && t.date < vue.ref ? vue.ref : t.date;
  const plan = vue ? [...vue.jour, ...vue.venir] : [];
  const taches = plan.filter(t => jourDeTache(t) === date && !evenements.some(e => e.tache === t.id));
  const conflits = [], trajets = [], occupations = [];
  // Les tâches fixes participent au même calcul que les rendez-vous.
  // Une tâche souple ne fait que réduire le temps disponible.
  for (const t of plan) {
    if (!t.heure || t.statut === "fait" || t.minutes === 0) continue;
    const jour = jourDeTache(t);
    if (jour > date || (jour < date && t.minutes === NON_VERIFIE)) continue;
    const debut = instantDe(jour, t.heure);
    const fin = t.minutes === NON_VERIFIE ? b : Math.min(b, debut + t.minutes * 60000);
    if (!croise(debut, fin, a, b)) continue;
    if (r?.evenements.some(e => e.tache === t.id && croise(e.a, e.b, ...plage(jour)))) continue;
    if (t.souplesse === "fixe") actifs.push({ a: debut, b: fin, sortie: debut, tache: t.id, departPour: t.depart_pour });
    else occupations.push([debut, fin]);
  }
  actifs.sort((x, y) => x.a - y.a);
  for (const [i, e] of actifs.entries()) {
    const debut = Math.min(e.sortie, e.a);
    if (croise(debut, e.b, a, b)) occupations.push([debut, e.b]);
    if (!croise(e.a, e.b, a, b)) continue;
    for (let k = i + 1; k < actifs.length; k++) {
      const autre = actifs[k];
      if (autre.a >= Math.min(b, e.b)) break;
      // Un événement déjà terminé la veille ne gêne plus ce jour-ci.
      if (autre.b > a) conflits.push([e, autre]);
    }
    if (e.sortie > e.a || e.sortie + (e.trajet || 0) * 60000 > e.a ||
        (e.sortie < e.a && actifs.some(x => x !== e && (!x.departPour || x.departPour !== e.tache) && !x.entiere && croise(Math.min(x.a, x.sortie), x.b, e.sortie, e.a)))) trajets.push(e);
  }
  const libres = [];
  let curseur = a;
  for (const [debut, fin] of occupations.sort((x, y) => x[0] - y[0]).concat([[b, b]])) {
    if (curseur < debut) libres.push({ debut: iso(curseur), fin: iso(debut), minutes: (debut - curseur) / 60000 });
    curseur = Math.max(curseur, fin);
  }
  return { date, etats, manquants, evenements, taches, conflits, trajets, estimations: manquants.length && manquants.every(c => etats[c].ancien) ? libres : null, libres: manquants.length ? incertitude : libres };
}

export function semaineAgenda(r, date, vue) {
  const lundi = plusJours(date, -((jourSemaine(date) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => jourAgenda(r, plusJours(lundi, i), vue));
}
export function moisAgenda(r, date, vue) {
  const jours = [], mois = date.slice(0, 7);
  for (let d = mois + "-01"; d.startsWith(mois); d = plusJours(d, 1)) jours.push(jourAgenda(r, d, vue));
  return jours;
}
