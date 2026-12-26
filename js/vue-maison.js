import { titreLocal } from "./identites.js";
/* Maison : une seule prochaine étape, choisie par Lou. L’entretien, les appareils et les pièces restent au second plan. */
import { h } from "./dom.js";
import { couvert } from "./periodes.js";
import { depliant, pied } from "./affichage.js";
import { autresTaches, chevron, ecranDeux, entete, gestesDe, jourDit, leJour, lignesLiees, majuscule, manque, plat, quandTache, releve, statutTache, tacheDe } from "./vue-commun.js";

/* L’étape d’objectif vient de la tâche, jamais de la pièce. */
function objectifDe(ctx, t) {
  for (const o of ctx.m.journee.objectifs) for (const e of o.etapes) if (e.id === t.etape) return o.titre + (e.titre !== o.titre ? ", " + e.titre : "");
}
function prochaine(ctx, r) {
  const t = tacheDe(ctx, r.prochaine), titre = h("h2", { id: "journee", tabindex: "-1" }, "Prochaine étape");
  if (!t) return h("section", {}, titre, h("p", { class: "rien" }, r.planning ? r.planning + "." : couvert(r, ctx.m.aujourdhui) ? "Rien de choisi pour l’instant. Lou proposera la suite." : "Étape non reçue pour aujourd’hui."));
  const ou = r.pieces.concat(r.entretien, r.appareils).filter(x => x.taches.includes(t.id)).map(x => x.nom).join(", "), but = objectifDe(ctx, t);
  return h("section", {}, titre, h("div", { class: "carte seance" }, plat(
    h("p", { class: "quand-seance" }, quandTache(ctx, t)), h("h3", {}, titreLocal(ctx, t)),
    h("p", { class: "marques" }, ou && h("span", { class: "tag d-maison" }, ou), statutTache(t)),
    but && h("p", { class: "discret" }, "Objectif : " + but),
    t.statut === "fait" && h("p", { class: "discret" }, "C’est fait. Lou choisira l’étape suivante."), gestesDe(ctx, t))));
}

function element(ctx, r, e, vus) {
  const taches = e.taches.filter(id => id !== r.prochaine).map(id => tacheDe(ctx, id));
  const dates = [e.dernier && "Dernier passage " + leJour(ctx, e.dernier), e.prochain && "prochain " + (e.prochain < ctx.m.aujourdhui ? "prévu " + leJour(ctx, e.prochain) : jourDit(ctx, e.prochain))].filter(Boolean).join(" · ");
  return h("li", {}, plat(h("strong", {}, e.nom), e.etat && h("p", {}, e.etat), dates && h("small", {}, majuscule(dates)),
    /* Dit une seule fois quand toute la rubrique attend un planning. */
    e.planning && !r.planning && h("small", {}, e.planning),
    e.taches.includes(r.prochaine) && tacheDe(ctx, r.prochaine) && h("small", {}, "Sa prochaine étape est en haut de l’écran."), lignesLiees(ctx, taches, vus)));
}
const famille = (ctx, r, cle, nom, vus) => r[cle].length ? depliant("maison-" + cle, { class: "attendre", ouvert: ctx.large },
  chevron("maison-" + cle, h("span", { class: "gros" }, nom), String(r[cle].length)), h("ul", { class: "rangs elements" }, r[cle].map(e => element(ctx, r, e, vus)))) : null;

export function vueMaison(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.maison, vus = new Map();
  const tete = [entete(ctx, "Maison"), manque(ctx, "maison", "Les tâches du plan restent là.")];
  if (!r) return ecranDeux(ctx, "maison", pied(ctx), tete, [!m.premiere && autresTaches(ctx, "maison", new Set(), "Dans le plan", vus)], []);
  const liees = new Set([...r.pieces, ...r.entretien, ...r.appareils].flatMap(e => e.taches)), rien = !r.pieces.length && !r.entretien.length && !r.appareils.length;
  const haut = prochaine(ctx, r), familles = [famille(ctx, r, "entretien", "Entretien courant", vus), famille(ctx, r, "appareils", "Appareils", vus), famille(ctx, r, "pieces", "Pièces", vus)];
  return ecranDeux(ctx, "maison", pied(ctx, r.sources), [tete, releve(ctx, r)], [haut, !ctx.large && familles, autresTaches(ctx, "maison", liees, "Aussi à la maison", vus),
    rien && h("p", { class: "rien message" }, couvert(r, m.aujourdhui) ? "Aucune pièce ni aucun appareil noté." : "Entretien, appareils et pièces non reçus pour aujourd’hui.")], ctx.large ? familles : []);
}
