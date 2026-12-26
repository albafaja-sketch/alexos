/* Ce que partagent les écrans Agenda, CNAM et 113. */
import { h, ic } from "./dom.js";
import { dateFr, heureFr, heureParis, jourDe, longue } from "./dates.js";
import { soucis } from "./affichage.js";

export const heureDe = instant => heureFr(heureParis(new Date(instant)));
export const plat = (...x) => x.flat(3).filter(Boolean);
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
