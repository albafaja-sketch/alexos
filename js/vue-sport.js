import { titreLocal } from "./identites.js";
/* Sport : prochaine séance, suivantes, passées. Ce que Garmin prévoit et ce qui a été fait restent séparés. */
import { h, ic, faits } from "./dom.js";
import { courte, duree, heureFr, longue } from "./dates.js";
import { gestes } from "./format.js";
import { couvert } from "./periodes.js";
import { detailEtape, seancesSport } from "./sport.js";
import { fenetreDire } from "./fenetres.js";
import { boutonAnnuler, depliant, etatDe, ligne, notesDe, pied } from "./affichage.js";
import { bouton, entete, etiquette, jourDit, majuscule, manque, plat } from "./vue-commun.js";

const NB = " ", nombre = x => x.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const GENRES = { course: "Course", musculation: "Musculation", autre: "Autre séance" };
const minutesFr = m => Number.isInteger(m) ? duree(m) : m < 60 ? nombre(m) + NB + "min" : duree(Math.round(m));
/* Les minutes du plan v3 ne remplacent jamais une mesure absente. */
const mesures = x => [x.duree && minutesFr(x.duree), x.distance && nombre(x.distance) + NB + "km"].filter(Boolean).join(" · ");
const quand = (ctx, s) => majuscule(jourDit(ctx, s.date)) + (s.t?.heure ? " à " + heureFr(s.t.heure) + (s.heure_indicative ? ", heure indicative" : "") : "");
const parDate = (a, b) => (a.date + (a.t?.heure || "99")).localeCompare(b.date + (b.t?.heure || "99"));

/* ---------- Déroulé ---------- */
export function secondesFr(s) {
  if (s < 60) return nombre(s) + NB + "s";
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m >= 60 ? duree(m) + (r ? NB + r + NB + "s" : "") : m + NB + "min" + (r ? NB + r : "");
}
function fin(e) {
  if (e.repetitions) return e.repetitions + (e.repetitions > 1 ? " répétitions" : " répétition") + (e.par_cote === true ? " par côté" : "");
  if (e.duree) return secondesFr(e.duree);
  if (e.distance) return nombre(e.distance) + NB + "km";
  return e.genre === "récupération" ? "" : "bouton Lap";
}
export const nomGarmin = code => majuscule(code.toLowerCase().replaceAll("_", " "));

function exercice(e, k) {
  const { libelle, fiche, code } = detailEtape(e), combien = e.repetitions ? "Répétitions" : e.duree ? "Durée" : e.distance ? "Distance" : "Fin";
  const valeur = e.repetitions ? e.repetitions + (e.par_cote === true ? " par côté" : "") : majuscule(fin(e));
  const garmin = code || nomGarmin(e.code);
  return h("li", { class: "exercice" }, depliant("exo-" + k, {}, h("summary", { "data-fk": "exo-" + k },
    h("span", {}, h("strong", {}, libelle), garmin.toLowerCase() !== libelle.toLowerCase() && h("small", { translate: "no", class: code ? "code" : "" }, garmin)),
    h("span", { class: "fin" }, fin(e), e.charge && h("small", {}, e.charge)), ic("chevron")),
  h("div", { class: "fiche-exo" }, plat(
    fiche?.cle ? h("img", { class: "dessin", src: "dessins/" + fiche.cle + ".svg", width: 360, height: fiche.hauteur, alt: fiche.alt, decoding: "async" })
      : fiche && h("p", { class: "a-venir" }, "Dessin à venir"),
    faits([[combien, valeur], e.charge && ["Charge", e.charge], fiche?.materiel && ["Matériel", fiche.materiel]].filter(Boolean)),
    fiche?.reperes.length > 0 && h("ul", { class: "reperes-exo" }, fiche.reperes.map(x => h("li", {}, x))),
    !fiche && h("p", { class: "discret" }, "Lou complétera ce mouvement. Son code Garmin est gardé tel quel.")))));
}
/* La position dans la séance identifie chaque occurrence : deux étapes égales restent deux étapes. */
function etapes(liste, k) {
  return h("ol", { class: "deroule" }, liste.map((e, i) => {
    const ici = k + "." + i;
    if (e.tours) return h("li", { class: "tours" }, h("p", { class: "nom-tours" }, (e.genre ? majuscule(e.genre) + " · " : "") + e.tours + (e.tours > 1 ? " tours" : " tour")), etapes(e.etapes, ici));
    if (e.genre === "exercice") return exercice(e, ici);
    return h("li", { class: "etape" }, h("span", {}, majuscule(detailEtape(e).libelle)), h("span", { class: "fin" }, fin(e)));
  }));
}
function deroule(s) {
  return plat(
    s.consignes?.length > 0 && h("ul", { class: "consignes" }, s.consignes.map(x => h("li", {}, x))),
    s.deroule.length ? etapes(s.deroule, s.tache) : h("p", { class: "discret" }, "Déroulé non reçu."),
    s.avisCharge && h("p", { class: "discret" }, s.avisCharge + "."));
}

/* ---------- Gestes : la coche et la note, rien d’autre ---------- */
function actions(ctx, s) {
  const { t } = s;
  if (!t) return null;
  const g = gestes(t), annulable = !s.realise && (t.coche || t.inverse || t.cocheTraitee), attente = t.coche || t.inverse;
  return plat(attente && h("p", { class: "attente" }, (t.inverse ? "Annulation : " : "") + etatDe(ctx, attente)), notesDe(ctx, t), h("div", { class: "valider" },
    g.cocher && h("button", { type: "button", class: "bouton", "data-fk": "fait-" + t.id, onclick: () => ctx.cocher(t) }, "Fait"),
    bouton("Dire à Lou", "dire-" + t.id, () => fenetreDire(ctx, t.id)),
    annulable && bouton("Annuler", "annuler-" + t.id, () => ctx.annuler(annulable))));
}
const verifier = (ctx, s) => !couvert(ctx.m.journee.rubriques.sport, s.date) && etiquette("À vérifier", "statut");

function carte(ctx, s) {
  return h("div", { class: "carte seance" }, h("p", { class: "quand-seance" }, quand(ctx, s)), h("h3", {}, s.nom),
    h("p", { class: "marques" }, h("span", { class: "mesure" }, mesures(s) || "Durée non précisée"), etiquette(GENRES[s.genre], "d-sport"), verifier(ctx, s)),
    depliant("deroule-" + s.tache, { class: "ouvrable", ouvert: ctx.large }, h("summary", { "data-fk": "deroule-" + s.tache }, h("span", {}, "Le déroulé"), h("span", {}), ic("chevron")), deroule(s)),
    actions(ctx, s));
}
function prochaine(ctx, r, l, cochees) {
  const s = l[0], fait = cochees.length > 0 && h("ul", { class: "rangs file cochees" }, cochees.map(x => h("li", {},
    h("span", {}, x.nom, h("small", { class: "attente" }, "Déclarée faite par " + ctx.auteur + ". " + etatDe(ctx, x.t.coche))), boutonAnnuler(ctx, x.t.coche, "Annuler : " + x.nom))));
  return h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "Prochaine séance"), fait, s ? carte(ctx, s)
    : h("p", { class: "rien" }, couvert(r, ctx.m.aujourdhui) ? "Aucune autre séance prévue par Garmin." : "Séances non reçues pour aujourd’hui."));
}

/* ---------- Suivantes et passées ---------- */
function rangSuivant(ctx, s) {
  return h("li", {}, depliant("seance-" + s.tache, { class: "ouvrable" }, h("summary", { "data-fk": "seance-" + s.tache },
    h("span", {}, h("small", {}, quand(ctx, s)), h("strong", {}, s.nom), h("small", {}, mesures(s) || "Durée non précisée")), h("span", {}, verifier(ctx, s)), ic("chevron")),
  h("div", { class: "contenu" }, deroule(s), actions(ctx, s))));
}
function realise(ctx, s) {
  if (s.realise) return [mesures(s.realise), "lu dans Garmin" + (s.realise.date !== s.date ? ", " + longue(s.realise.date) : "")];
  return [s.etat === "déclaré" ? "Déclaré par " + ctx.auteur : "Non vérifié", null];
}
function rangPasse(ctx, s) {
  const [quoi, origine] = realise(ctx, s);
  return h("li", {}, depliant("seance-" + s.tache, { class: "ouvrable" }, h("summary", { "data-fk": "seance-" + s.tache },
    h("span", {}, h("small", {}, majuscule(s.date === ctx.m.aujourdhui ? "aujourd’hui" : courte(s.date))), h("strong", {}, s.nom)), h("span", {}), ic("chevron")),
  h("div", { class: "contenu" }, deroule(s), actions(ctx, s))),
  h("dl", { class: "bilan" }, h("div", {}, h("dt", {}, "Prévu"), h("dd", {}, mesures(s) || "Non précisé")),
    h("div", { class: s.realise ? "lu" : "" }, h("dt", {}, "Réalisé"), h("dd", {}, quoi, origine && h("small", {}, origine)))));
}
const liste = (nom, l, rang) => l.length ? h("section", {}, h("h2", {}, nom), h("ul", { class: "rangs seances" }, l.map(rang))) : null;
function autres(ctx, r) {
  const liees = new Set((r?.seances || []).map(s => s.tache)), l = [...ctx.m.vue.taches.values()].filter(t => t.domaine === "sport" && !liees.has(t.id));
  return l.length ? h("section", {}, h("h2", {}, r ? "Aussi en sport" : "Dans le plan"), h("ul", { class: "lignes" }, l.map(t =>
    ligne(ctx, t, "libres", { titre: titreLocal(ctx, t), plus: t.date === ctx.m.vue.ref ? [] : [["Prévu", courte(t.date)]] })))) : null;
}

export function vueSport(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.sport, tete = entete(ctx, "Sport"), avis = manque(ctx, "sport", "Les séances du plan restent là.");
  if (!r) return h("div", { class: "sport" }, plat(tete, avis, !m.premiere && autres(ctx), pied(ctx)));
  const toutes = seancesSport(r, m.vue).sort(parDate), auj = m.aujourdhui, finie = s => s.realise || s.t?.statut === "fait";
  const cochees = toutes.filter(s => s.date >= auj && !s.realise && s.t?.coche), avenir = toutes.filter(s => s.date >= auj && !finie(s));
  const passees = toutes.filter(s => !cochees.includes(s) && !avenir.includes(s)).reverse();
  const haut = prochaine(ctx, r, avenir, cochees), suite = liste("Séances suivantes", avenir.slice(1), s => rangSuivant(ctx, s)), avant = liste("Séances passées", passees, s => rangPasse(ctx, s));
  if (ctx.large) return h("div", { class: "sport" }, plat(tete, avis, h("div", { class: "deux" }, h("div", {}, plat(haut, autres(ctx, r))), h("div", { class: "cote" }, plat(suite, avant))), pied(ctx, r.sources)));
  return h("div", { class: "sport" }, plat(tete, avis, haut, suite, avant, autres(ctx, r), pied(ctx, r.sources)));
}
