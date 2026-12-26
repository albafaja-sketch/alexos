/* Ce que partagent les écrans des rubriques. */
import { h, ic } from "./dom.js";
import { courte, dateFr, duree, heureFr, heureParis, jourDe, longue, NON_VERIFIE, plusJours } from "./dates.js";
import { gestes } from "./format.js";
import { depliant, enAttente, etatDe, ligne, notesDe, soucis } from "./affichage.js";
import { fenetreDire, fenetreReporter, nomStatut, second } from "./fenetres.js";

export const heureDe = instant => heureFr(heureParis(new Date(instant)));
export const plat = (...x) => x.flat(3).filter(Boolean);
export const majuscule = s => s[0].toUpperCase() + s.slice(1);
export function bouton(nom, fk, action) { const b = second(nom, action); b.dataset.fk = fk; return b; }
export const jourDit = (ctx, d) => d === ctx.m.aujourdhui ? "aujourd’hui" : d === plusJours(ctx.m.aujourdhui, 1) ? "demain" : longue(d) + (d.slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? " " + d.slice(0, 4) : "");
export const etiquette = (texte, classe = "") => h("span", { class: "tag " + classe }, texte);

export function entete(ctx, titre, ...sous) {
  const { m } = ctx, j = m.journee, notes = soucis(m);
  if (m.illisible) notes.push("La publication « " + m.illisible + " » est illisible." + (j ? " Voici la dernière lisible." : ""));
  const vieux = m.ecart && "Dernier plan reçu : " + longue(j.date) + " " + j.date.slice(0, 4) + ".";
  return [h("div", { class: "ouverture" }, m.etiquette && h("span", { class: "etiquette" }, m.etiquette),
    h("h1", { id: "titre", tabindex: "-1" }, titre), [vieux, ...sous].filter(Boolean).map(s => h("p", { class: "sous" }, s))),
  notes.length > 0 && h("div", { class: "avertir" }, notes.map(n => h("p", {}, n)))];
}

/* Une alerte locale laisse les données lisibles à l’écran. */
export function manque(ctx, cle, suite) {
  const { m } = ctx, j = m.journee;
  if (m.premiere) return h("p", { class: "rien message" }, "Lecture en cours…");
  if (j?.rubriques[cle]) {
    const avis = j.rubriques[cle].alertes;
    return avis?.length ? h("p", { class: "avertir" }, avis.join(" ")) : null;
  }
  const abimee = m.alertes.some(a => a === "Rubrique illisible : " + cle + "." || a === "Rubriques illisibles.");
  return h("p", { class: "rien message" }, (!j ? "Aucune journée reçue." : abimee ? "Cette rubrique est arrivée abîmée. Lou doit la refaire." : "Cette rubrique n’a pas été reçue.") + " " + suite);
}

export function segment(nom, fk, options, courant, choisir) {
  return h("div", { class: "segment", role: "group", "aria-label": nom }, options.map(([valeur, texte]) =>
    h("button", { type: "button", "aria-pressed": String(valeur === courant), "data-fk": fk + "-" + valeur, onclick: () => choisir(valeur) }, texte)));
}
export const lienSuite = (adresse, texte, fk) => h("a", { class: "ligne-lien", href: adresse, "data-fk": fk }, h("span", {}, texte), ic("chevron"));

/* « de 7 h à 13 h », avec le jour quand la plage déborde. */
export function plageFr(debut, fin, jour) {
  const court = d => dateFr(d, { weekday: "short", day: "numeric" });
  const a = jourDe(debut), b = jourDe(fin);
  return (a !== jour ? court(a) + " " : "") + heureDe(debut) + " – " + (b !== a ? court(b) + " " : "") + heureDe(fin);
}

/* ---------- Animaux, Maison, Photo, Administratif ---------- */
const autreAnnee = (ctx, d) => d.slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? " " + d.slice(0, 4) : "";
/* « demain », « jeudi 18 avril », « jeu. 18 avr. », avec l’année si elle diffère. */
export const jourCourt = (ctx, d) => d === ctx.m.aujourdhui ? "aujourd’hui" : d === plusJours(ctx.m.aujourdhui, 1) ? "demain" : courte(d) + autreAnnee(ctx, d);
export const leJour = (ctx, d) => "le " + dateFr(d, { day: "numeric", month: "long" }) + autreAnnee(ctx, d);
export const nombreDe = (n, un, plusieurs = un + "s") => n + " " + (n > 1 ? plusieurs : un);
export const chevron = (cle, nom, etat) => h("summary", { "data-fk": cle }, h("span", {}, nom), h("span", { class: "etat" }, etat), ic("chevron"));

/* Tâche visible après superposition, ou rien si elle a été retirée. */
export const tacheDe = (ctx, id) => id && ctx.m.vue.taches.get(id);
export const ouverte = t => !!t && t.statut !== "fait";

/* Lignes de tâches dans une carte. vus : ids déjà montrés sur cet écran. Une tâche liée deux fois garde
   ses gestes partout, avec une clé de focus propre à chaque ligne. */
export function lignesLiees(ctx, taches, vus, { dater = true } = {}) {
  const l = taches.filter(Boolean);
  if (!l.length) return null;
  return h("ul", { class: "lignes dedans" }, l.map(t => {
    const jour = dater && (t.date !== ctx.m.vue.ref || ctx.m.ecart) ? majuscule(jourCourt(ctx, t.date)) : "";
    const quand = [jour, t.heure && heureFr(t.heure)].filter(Boolean).join(" à ");
    const li = ligne(ctx, t, "libres", { chezSoi: true, precisions: quand ? [quand] : [] }), n = vus.get(t.id) || 0;
    if (n) for (const e of li.querySelectorAll("[data-fk]")) e.dataset.fk += "@" + n;
    vus.set(t.id, n + 1);
    return li;
  }));
}
/* Une tâche mise en avant : même geste principal que Cuisine, Sport et CNAM. */
export function gestesDe(ctx, t, note = "") {
  const dire = t ? "dire-" + t.id : "dire-ecran", parler = bouton("Dire à Lou", dire, () => fenetreDire(ctx, t ? t.id : "journee", note));
  if (!t) return [h("div", { class: "valider" }, parler)];
  const g = gestes(t), attente = enAttente(t), annulable = attente || t.cocheTraitee;
  return plat(attente && h("p", { class: "attente" }, (t.inverse ? "Annulation : " : "") + etatDe(ctx, attente)), notesDe(ctx, t), h("div", { class: "valider" },
    g.cocher && h("button", { type: "button", class: "bouton", "data-fk": "fait-" + t.id, onclick: () => ctx.cocher(t) }, "Fait"),
    g.reporter && !attente && bouton("Reporter", "reporter-" + t.id, () => fenetreReporter(ctx, t)), parler,
    annulable && bouton("Annuler", "annuler-" + t.id, () => ctx.annuler(annulable))));
}
export const quandTache = (ctx, t) => majuscule(jourDit(ctx, t.date)) + (t.heure ? " à " + heureFr(t.heure) : "") + (t.minutes && t.minutes !== NON_VERIFIE ? " · " + duree(t.minutes) : "");
export const statutTache = t => t.statut !== "prévu" && etiquette(nomStatut(t), t.statut === "fait" ? "d-sport" : "statut");

/* Une ligne qui s’ouvre, comme les repas et les séances. */
export const rangOuvrable = (cle, titre, corps) => h("li", {}, depliant(cle, { class: "ouvrable" }, h("summary", { "data-fk": cle }, ...titre, ic("chevron")), h("div", { class: "contenu" }, corps)));
export function autresTaches(ctx, domaine, liees, nom, vus = new Map()) {
  const l = [...ctx.m.vue.taches.values()].filter(t => t.domaine === domaine && !liees.has(t.id));
  return l.length ? h("section", {}, h("h2", {}, nom), h("div", { class: "carte tas" }, lignesLiees(ctx, l, vus))) : null;
}
/* Un relevé qui s’arrête avant aujourd’hui se dit une fois, sans alerte. */
export function releve(ctx, r) {
  const fin = r.sources.map(s => s.au).filter(Boolean).sort()[0];
  return fin && fin < ctx.m.aujourdhui ? h("p", { class: "etat-jour" }, h("span", {}, "Dernier relevé jusqu’au " + leJour(ctx, fin).slice(3) + ". La suite n’a pas été reçue.")) : null;
}
/* Une suite sur écran étroit, deux colonnes sur grand écran, puis les sources. */
export function ecranDeux(ctx, classe, pied, tete, gauche, droite) {
  const corps = ctx.large && droite.some(Boolean) ? h("div", { class: "deux" }, h("div", {}, plat(gauche)), h("div", { class: "cote" }, plat(droite))) : [gauche, droite];
  return h("div", { class: "lot-c " + classe }, plat(tete, corps, pied));
}
