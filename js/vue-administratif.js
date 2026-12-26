import { titreLocal } from "./identites.js";
/* Administratif : ce qui demande une action, ce qui attend, ce qui reste à recenser, puis le terminé. Aucun envoi, aucun montant. */
import { h } from "./dom.js";
import { couvert } from "./periodes.js";
import { depliant, pied, repli } from "./affichage.js";
import { autresTaches, chevron, ecranDeux, entete, etiquette, gestesDe, jourCourt, jourDit, leJour, lignesLiees, majuscule, manque, ouverte, plat, quandTache, rangOuvrable, releve, statutTache, tacheDe } from "./vue-commun.js";

const parEcheance = (a, b) => (a.d.echeance?.date || "9").localeCompare(b.d.echeance?.date || "9") || a.i - b.i;
/* Répartition par l’état de Lou. Une coche fait passer la démarche après les autres, sans changer cet état.
   Une attente qui garde une tâche ouverte se montre uniquement avec cette tâche. */
export function classerDemarches(ctx, r) {
  const l = r.demarches.map((d, i) => ({ d, i, t: tacheDe(ctx, d.tache) })), fait = x => x.t?.statut === "fait";
  const recenser = x => x.d.type === "à recenser" && x.d.etat !== "terminé";
  return {
    action: l.filter(x => !recenser(x) && (x.d.etat === "à faire" || (x.d.etat === "en attente" && ouverte(x.t)))).sort((a, b) => fait(a) - fait(b) || parEcheance(a, b)),
    attente: l.filter(x => !recenser(x) && x.d.etat === "en attente" && !ouverte(x.t)).sort((a, b) => (a.d.depuis || "9").localeCompare(b.d.depuis || "9") || a.i - b.i),
    recenser: l.filter(recenser), termine: l.filter(x => x.d.etat === "terminé")
  };
}

function echeance(ctx, { echeance: e }) {
  if (!e) return "";
  if (!e.date) return "Échéance à vérifier";
  return e.date < ctx.m.aujourdhui ? "Échéance passée, " + leJour(ctx, e.date) : "Échéance : " + jourDit(ctx, e.date);
}
const attente = (ctx, d) => (d.attente || "Objet de l’attente non précisé") + ", depuis " + (d.depuis ? leJour(ctx, d.depuis) : "une date non précisée");

const detailAttente = (ctx, d) => d.etat === "en attente" && h("p", { class: "discret" }, "En attente de " + attente(ctx, d));

function pieces(d, cle) {
  if (!d.pieces?.length) return null;
  const n = d.pieces.filter(p => p.etat === "à réunir").length, liste = h("ul", { class: "constats" }, d.pieces.map(p => h("li", {}, h("span", {}, p.nom), etiquette(majuscule(p.etat), p.etat === "réunie" ? "d-sport" : "statut"))));
  return cle ? depliant(cle, { class: "ouvrable" }, chevron(cle, "Les pièces", n ? n + " à réunir" : "Toutes réunies"), liste) : h("div", { class: "bloc-c" }, h("h4", {}, "Pièces"), liste);
}
const preuve = d => d.echeance?.source && h("p", { class: "discret" }, "Date vérifiée dans : " + d.echeance.source);

/* La première action, en grand. */
function premiere(ctx, { d, t, i }) {
  return h("div", { class: "carte seance" }, plat(
    echeance(ctx, d) && h("p", { class: d.echeance.date ? "cle-date" : "quand-seance" }, echeance(ctx, d)), h("h3", {}, d.titre),
    h("p", { class: "marques" }, etiquette(majuscule(d.type)), d.etat === "en attente" && etiquette("En attente", "statut")), preuve(d), detailAttente(ctx, d),
    t ? h("div", { class: "etape-cle" }, h("p", { class: "quand-seance" }, quandTache(ctx, t)), h("p", { class: "action-cle" }, titreLocal(ctx, t)), statutTache(t) && h("p", { class: "marques" }, statutTache(t)))
      : h("p", { class: "discret" }, "Prochaine action non précisée. Lou peut la choisir avec toi."),
    gestesDe(ctx, t, t ? "" : d.titre + " : "), pieces(d, "pieces-" + i)));
}
function rang(ctx, { d, t, i }, sous, vus, prefixe) {
  const etat = d.echeance?.date ? etiquette(majuscule(jourCourt(ctx, d.echeance.date)), "statut") : null;
  return rangOuvrable(prefixe + i, [h("span", {}, d.type !== "à recenser" && h("small", {}, majuscule(d.type)), h("strong", {}, d.titre), sous && h("small", {}, sous)), h("span", {}, etat)], plat(
    echeance(ctx, d) && h("p", {}, echeance(ctx, d) + "."), preuve(d), prefixe === "agir-demarche-" && detailAttente(ctx, d),
    t && (vus.has(t.id) ? h("p", { class: "discret" }, "Son action est déjà en haut de l’écran.") : lignesLiees(ctx, [t], vus)), pieces(d),
    !t && !d.pieces?.length && !d.echeance && h("p", { class: "discret" }, "Aucun autre détail reçu.")));
}
const liste = (nom, l) => l.length > 0 && h("section", {}, h("h2", {}, nom), h("ul", { class: "rangs seances" }, l));

export function vueAdministratif(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.administratif, vus = new Map();
  const tete = [entete(ctx, "Administratif"), manque(ctx, "administratif", "Les tâches du plan restent là.")];
  if (!r) return ecranDeux(ctx, "administratif", pied(ctx), tete, [!m.premiere && autresTaches(ctx, "administratif", new Set(), "Dans le plan", vus)], []);
  const g = classerDemarches(ctx, r), [une, ...suite] = g.action, liees = new Set(r.demarches.map(d => d.tache));
  if (une?.t) vus.set(une.t.id, 1);
  const haut = h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "À faire"), une ? premiere(ctx, une)
    : h("p", { class: "rien" }, couvert(r, m.aujourdhui) ? "Rien à faire de ton côté pour l’instant." : "Démarches non reçues pour aujourd’hui."),
  suite.length > 0 && h("ul", { class: "rangs seances suite-actions" }, suite.map(x => rang(ctx, x, x.t ? titreLocal(ctx, x.t) + (x.t.statut === "fait" ? ", fait" : "") : "Prochaine action non précisée", vus, "agir-demarche-"))));
  const cote = [liste("En attente", g.attente.map(x => rang(ctx, x, attente(ctx, x.d), vus, "attente-"))),
    liste("À recenser", g.recenser.map(x => rang(ctx, x, x.t ? titreLocal(ctx, x.t) : "Documents pas encore lus", vus, "recenser-"))),
    g.termine.length > 0 && repli("termine", "Terminé", g.termine.length, h("ul", { class: "rangs seances" }, g.termine.map(x => rang(ctx, x, "", vus, "termine-"))))];
  return ecranDeux(ctx, "administratif", pied(ctx, r.sources), [tete, releve(ctx, r)], [haut, ctx.large && autresTaches(ctx, "administratif", liees, "Aussi en administratif", vus)], [...cote, !ctx.large && autresTaches(ctx, "administratif", liees, "Aussi en administratif", vus)]);
}
