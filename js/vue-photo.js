/* Photo : la semaine en cours du défi, l’atelier qui la prépare, puis la suite. Ni retard, ni avance, ni série. */
import { h } from "./dom.js";
import { dateFr } from "./dates.js";
import { fenetreDire } from "./fenetres.js";
import { depliant, pied } from "./affichage.js";
import { autresTaches, bouton, chevron, ecranDeux, entete, etiquette, jourCourt, jourDit, leJour, lignesLiees, majuscule, manque, nombreDe, plat, rangOuvrable, releve, tacheDe } from "./vue-commun.js";

const ETAPES = [["prise", "Prise"], ["finalisée", "Finalisée"], ["publiée", "Publiée"]];
const SUITE = { "à faire": "Prochaine étape : prendre la photo.", prise: "Prochaine étape : la finaliser.", "finalisée": "Prochaine étape : la publier.", "publiée": "Photo publiée. Tout est fait pour cette semaine.", "passée": "Semaine passée." };
const SUITES = 3;
const semaineDe = s => dateFr(s.du, { day: "numeric", ...(s.du.slice(0, 7) !== s.au.slice(0, 7) && { month: "long" }) }) + " – " + dateFr(s.au, { day: "numeric", month: "long" });

/* La semaine en cours, sinon la première à venir. Le calendrier choisit la semaine montrée, jamais son état. */
export function semaineEnTete(r, aujourdhui) {
  const l = [...r.semaines].sort((a, b) => a.du.localeCompare(b.du));
  const encours = l.find(s => s.du <= aujourdhui && aujourdhui <= s.au), s = encours || l.find(s => s.du > aujourdhui);
  return s && { s, encours: !!encours, debut: !encours && !l.some(x => x.au < aujourdhui) && s.numero === 1 };
}

/* Un état atteint entraîne les précédents. Une semaine passée ne montre que ses dates connues. */
function parcours(ctx, s) {
  const rang = ETAPES.findIndex(([k]) => k === s.etat);
  return h("ol", { class: "parcours", "aria-label": "Étapes de la photo" }, ETAPES.map(([k, nom], i) => {
    const atteinte = i <= rang || !!s.dates[k];
    return h("li", { class: atteinte ? "atteinte" : "" }, h("i", { "aria-hidden": "true" }), h("span", {}, nom, h("span", { class: "vh" }, atteinte ? ", étape atteinte" : ", pas encore")),
      s.dates[k] && h("small", {}, jourCourt(ctx, s.dates[k])));
  }));
}
const ateliersDe = (ctx, r, s) => r.ateliers.filter(a => a.semaines.includes(s.numero)).map(a => ({ a, t: tacheDe(ctx, a.tache) })).filter(x => x.t).sort((x, y) => x.a.date.localeCompare(y.a.date));
function enMots(l) { const x = [...l].sort((a, b) => a - b); return x.length > 1 ? "les semaines " + x.slice(0, -1).join(", ") + " et " + x[x.length - 1] : "la semaine " + x[0]; }
/* La date de l’atelier fait foi. Celle de la tâche s’ajoute seulement si elle a bougé. */
function atelier(ctx, { a, t }, vus) {
  const jour = t.report || t.inverse ? null : majuscule(jourDit(ctx, a.date));
  return h("div", { class: "bloc-c" }, h("h4", {}, "Atelier" + (jour ? " · " + jour : "")), lignesLiees(ctx, [t], vus, { dater: !jour }), h("p", { class: "discret" }, "Il prépare " + enMots(a.semaines) + "."));
}
const dire = (ctx, s, cle) => bouton("Ajouter une note", cle, () => fenetreDire(ctx, tacheDe(ctx, s.tache) ? s.tache : "journee", "Photo, semaine " + s.numero + " : "));

function carte(ctx, r, { s, encours, debut }, vus) {
  const ateliers = ateliersDe(ctx, r, s), t = tacheDe(ctx, s.tache);
  return h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, encours ? "Cette semaine" : debut ? "Le défi commence " + jourDit(ctx, s.du) : "Prochaine semaine du défi"),
    h("div", { class: "carte seance defi" }, plat(
      h("div", { class: "viseur" }, h("p", { class: "bord" }, h("span", {}, "Semaine " + s.numero), h("span", {}, semaineDe(s))),
        h("h3", { class: s.theme ? "" : "absente" }, s.theme || "Thème non reçu"), h("p", { class: "consigne" }, s.consigne || "Consigne non reçue.")),
      s.idee && h("p", { class: "idee" }, h("span", {}, "Une idée"), " " + s.idee),
      parcours(ctx, s), h("p", { class: "suite-photo" }, SUITE[s.etat] + (s.rattrapable ? " Tu peux encore la reprendre." : "")),
      t && !ateliers.some(x => x.t === t) && h("div", { class: "bloc-c" }, h("h4", {}, "Pour avancer"), lignesLiees(ctx, [t], vus)),
      ateliers.map(x => atelier(ctx, x, vus)), h("div", { class: "valider" }, dire(ctx, s, "dire-photo")))));
}

/* ---------- Suite et liste entière ---------- */
function marque(ctx, s) {
  if (s.etat === "passée") return h("span", { class: "discret" }, "Passée");
  if (s.etat !== "à faire") return etiquette(majuscule(s.etat), "d-photo");
  return s.du <= ctx.m.aujourdhui && ctx.m.aujourdhui <= s.au ? etiquette("En cours") : null;
}
/* Une tâche déjà montrée plus haut n’est pas répétée : une seule case par geste. */
function detail(ctx, r, s, cle, vus) {
  const neuves = [tacheDe(ctx, s.tache)].filter(t => t && !vus.has(t.id)), connus = ETAPES.filter(([k]) => s.dates[k]);
  return plat(h("p", {}, s.consigne || "Consigne non reçue."), s.idee && h("p", { class: "discret" }, "Une idée : " + s.idee),
    connus.length > 0 && h("p", { class: "discret" }, majuscule(connus.map(([k]) => k + " " + leJour(ctx, s.dates[k])).join(", ")) + "."),
    s.rattrapable && h("p", {}, "Tu peux encore la reprendre."), lignesLiees(ctx, neuves, vus),
    ateliersDe(ctx, r, s).map(x => vus.has(x.t.id) ? h("p", { class: "discret" }, "Atelier " + (x.t.report ? "reporté" : jourDit(ctx, x.a.date)) + ", déjà montré plus haut.") : atelier(ctx, x, vus)),
    h("div", { class: "valider" }, dire(ctx, s, "dire-" + cle)));
}
const rang = (ctx, r, s, prefixe, vus) => rangOuvrable(prefixe + s.numero, [h("span", { class: "semaine-photo" }, h("span", { class: "numero" }, h("span", { class: "vh" }, "Semaine "), String(s.numero)),
  h("span", {}, h("strong", {}, s.theme || "Thème non reçu"), h("small", {}, semaineDe(s)))), h("span", {}, marque(ctx, s))], detail(ctx, r, s, prefixe + s.numero, vus));

export function vuePhoto(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.photo, vus = new Map();
  const tete = [entete(ctx, "Photo"), manque(ctx, "photo", "Les tâches du plan restent là.")];
  if (!r) return ecranDeux(ctx, "photo", pied(ctx), tete, [!m.premiere && autresTaches(ctx, "photo", new Set(), "Dans le plan", vus)], []);
  const x = semaineEnTete(r, m.aujourdhui), liees = new Set([...r.semaines, ...r.ateliers].map(s => s.tache)), toutes = [...r.semaines].sort((a, b) => a.numero - b.numero);
  const haut = x ? carte(ctx, r, x, vus) : h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "Cette semaine"), h("p", { class: "rien" }, "Semaine en cours non reçue."));
  const suivantes = x ? r.semaines.filter(s => s.du > x.s.du).sort((a, b) => a.du.localeCompare(b.du)).slice(0, SUITES) : [];
  const suite = suivantes.length > 0 && h("section", {}, h("h2", {}, "Semaines suivantes"), h("ul", { class: "rangs seances" }, suivantes.map(s => rang(ctx, r, s, "semaine-", vus))));
  const complet = toutes.length === 52, defi = toutes.length > 0 && depliant("defi", { class: "attendre" }, chevron("defi", h("span", { class: "gros" }, complet ? "Les 52 semaines" : "Toutes les semaines"), complet ? "" : nombreDe(toutes.length, "reçue")),
    h("ul", { class: "rangs seances" }, toutes.map(s => rang(ctx, r, s, "defi-", vus))));
  return ecranDeux(ctx, "photo", pied(ctx, r.sources), [tete, releve(ctx, r)], [haut, ctx.large && autresTaches(ctx, "photo", liees, "Aussi en photo", vus)], [suite, defi, !ctx.large && autresTaches(ctx, "photo", liees, "Aussi en photo", vus)]);
}
