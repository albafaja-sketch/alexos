/* Ce que partagent les écrans des rubriques. */
import { h, ic } from "./dom.js";
import { dateFr, heureFr, heureParis, jourDe, longue, plusJours } from "./dates.js";
import { soucis } from "./affichage.js";
import { second } from "./fenetres.js";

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
