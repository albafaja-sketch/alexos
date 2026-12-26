/* Animaux : une carte par animal. Prochaine échéance vérifiée, dernier soin fait, puis l’historique et ses preuves. */
import { h } from "./dom.js";
import { couvert } from "./periodes.js";
import { depliant, pied } from "./affichage.js";
import { autresTaches, chevron, ecranDeux, entete, etiquette, jourDit, leJour, lignesLiees, majuscule, manque, ouverte, plat, releve, tacheDe } from "./vue-commun.js";

const INCONNUE = "À vérifier dans le carnet ou l’ordonnance";
const recent = (a, b) => b.date.localeCompare(a.date);

/* La plus proche échéance vérifiée dont la tâche reste ouverte. Une date passée reste en tête tant qu’elle n’est pas réglée. */
export function prochaineEcheance(ctx, f) {
  const reste = e => !e.tache || !tacheDe(ctx, e.tache) || ouverte(tacheDe(ctx, e.tache));
  return f.echeances.filter(e => e.date && reste(e)).sort((a, b) => a.date.localeCompare(b.date))[0];
}
/* Seul un soin attesté et déjà daté compte. Un achat ou une ordonnance n’en est jamais un. */
export const dernierSoin = (ctx, f) => f.soins.filter(s => s.etat === "fait" && s.date <= ctx.m.aujourdhui).sort(recent)[0];

function echeance(ctx, e) {
  const passee = e.date < ctx.m.aujourdhui;
  return h("div", { class: "cle" }, h("p", { class: "quand-seance" }, passee ? "Échéance passée" : "Prochaine échéance"),
    h("p", { class: "grand" }, majuscule(jourDit(ctx, e.date))),
    h("p", {}, e.nature), h("p", { class: "discret" }, "Vérifiée dans : " + e.source));
}
function inconnue(f) {
  const quoi = f.echeances.filter(e => !e.date).map(e => e.nature);
  return h("div", { class: "cle" }, h("p", { class: "quand-seance" }, "Prochaine échéance"), h("p", { class: "moyen" }, INCONNUE), quoi.length > 0 && h("p", {}, quoi.join(", ")));
}
/* Les autres échéances restent lisibles, celles sans date regroupées en une phrase. */
function autres(ctx, f, tete) {
  const datees = f.echeances.filter(e => e.date && e !== tete).sort((a, b) => a.date.localeCompare(b.date)), sans = tete ? f.echeances.filter(e => !e.date).map(e => e.nature) : [];
  const l = [...datees.map(e => h("li", {}, h("span", {}, e.nature), h("small", {}, majuscule(jourDit(ctx, e.date)) + ", vérifiée dans : " + e.source))),
    sans.length && h("li", {}, h("span", {}, sans.join(", ")), h("small", {}, INCONNUE))].filter(Boolean);
  return l.length > 0 && h("div", { class: "bloc-c" }, h("h4", {}, "Aussi"), h("ul", { class: "constats" }, l));
}
const ETATS = { fait: ["Soin fait", "d-sport"], "acheté, administration à confirmer": ["Acheté, administration à confirmer", "statut"], "prescrit, administration à confirmer": ["Prescrit, administration à confirmer", "statut"] };
const PREUVES = { "facture vétérinaire": "facture vétérinaire", "facture d'achat": "facture d’achat", carnet: "carnet", ordonnance: "ordonnance", "déclaré": "déclaré" };
function soin(ctx, s) {
  const [etat, classe] = ETATS[s.etat], n = s.origines.length;
  return h("li", {}, h("small", {}, majuscule(leJour(ctx, s.date))), h("strong", {}, s.nature), h("p", { class: "marques" }, etiquette(etat, classe)),
    h("small", {}, (n > 1 ? "Preuves : " : "Preuve : ") + s.origines.map(o => PREUVES[o]).join(", ")));
}

function carte(ctx, f, i, vus) {
  const tete = prochaineEcheance(ctx, f), dernier = dernierSoin(ctx, f), cle = "soins-" + i, taches = [...new Set([tete?.tache, ...f.echeances.map(e => e.tache), ...f.taches])].map(id => tacheDe(ctx, id));
  const confirmer = f.soins.filter(s => s.etat !== "fait").length;
  return h("li", { class: "carte seance" }, plat(
    h("div", { class: "nom-animal" }, h("h3", {}, f.animal), etiquette(f.espece, "d-animaux")),
    tete ? echeance(ctx, tete) : inconnue(f), lignesLiees(ctx, taches, vus),
    h("p", { class: "ligne-cle" }, h("span", {}, "Dernier soin fait"), h("strong", {}, dernier ? dernier.nature + ", " + leJour(ctx, dernier.date) : "Aucun soin attesté reçu")),
    autres(ctx, f, tete),
    f.soins.length > 0 && depliant(cle, { class: "ouvrable" }, chevron(cle, "L’historique", confirmer ? confirmer + " à confirmer" : ""),
      h("ul", { class: "histoire" }, [...f.soins].sort(recent).map(s => soin(ctx, s))))));
}

export function vueAnimaux(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.animaux, vus = new Map();
  const tete = [entete(ctx, "Animaux"), manque(ctx, "animaux", "Les tâches du plan restent là.")];
  if (!r) return ecranDeux(ctx, "animaux", pied(ctx), tete, [!m.premiere && autresTaches(ctx, "animaux", new Set(), "Dans le plan", vus)], []);
  const liees = new Set(r.fiches.flatMap(f => [...f.taches, ...f.echeances.map(e => e.tache)]));
  /* L’échéance vérifiée la plus proche d’abord, l’ordre de Lou ensuite. */
  const quand = f => prochaineEcheance(ctx, f)?.date || "9", fiches = r.fiches.map((f, i) => ({ f, i })).sort((a, b) => quand(a.f).localeCompare(quand(b.f)) || a.i - b.i);
  return ecranDeux(ctx, "animaux", pied(ctx, r.sources), [tete, releve(ctx, r)], [
    h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "Leurs soins"), fiches.length ? h("ul", { class: "fiches-animaux" }, fiches.map(({ f, i }) => carte(ctx, f, i, vus)))
      : h("p", { class: "rien" }, couvert(r, m.aujourdhui) ? "Aucune fiche pour l’instant." : "Fiches non reçues pour aujourd’hui.")),
    autresTaches(ctx, "animaux", liees, "Aussi pour les animaux", vus)], []);
}
