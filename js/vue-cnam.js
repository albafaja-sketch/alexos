import { titreLocal } from "./identites.js";
/* CNAM : prochaine séance, examens, puis matières. Des faits et des dates, jamais de note ni de niveau chiffré. */
import { h, ic, faits } from "./dom.js";
import { courte, duree, heureFr, jourDe, longue, NON_VERIFIE } from "./dates.js";
import { gestes } from "./format.js";
import { bilanCnam, chargeCnam, compteARebours } from "./cnam.js";
import { NON_RECU } from "./periodes.js";
import { fenetreDire, fenetreReporter, nomStatut, second } from "./fenetres.js";
import { boutonAnnuler, depliant, enAttente, etatDe, ligne, notesDe, pied } from "./affichage.js";
import { entete, etiquette, heureDe, manque, plat } from "./vue-commun.js";

const majuscule = s => s[0].toUpperCase() + s.slice(1);
const etapesDe = ctx => new Map((ctx.m.journee?.objectifs || []).flatMap(o => o.etapes.map(e => [e.id, e])));
const parDate = (a, b) => (a.t.date + (a.t.heure || "99")).localeCompare(b.t.date + (b.t.heure || "99"));
const quandTache = (ctx, t) => majuscule(t.date === ctx.m.aujourdhui ? "aujourd’hui" : longue(t.date)) + (t.heure ? " à " + heureFr(t.heure) : "");
const quandExamen = n => n === 0 ? "Aujourd’hui" : n === 1 ? "Demain" : n > 0 ? "Dans " + n + " jours" : "Passé";

/* ---------- Prochaine séance ---------- */
function seances(ctx, r) {
  const { vue } = ctx.m;
  const liees = (r?.matieres || []).flatMap(m => m.themes.filter(x => x.tache).map(x => ({ m, theme: x, t: vue.taches.get(x.tache) }))).filter(x => x.t);
  const connues = new Set(liees.map(x => x.t.id));
  const autres = [...vue.taches.values()].filter(t => t.domaine === "cnam" && !connues.has(t.id) && (gestes(t).cocher || t.coche)).map(t => ({ t }));
  const toutes = [...liees, ...autres].filter(x => !gestes(x.t).question);
  return { suivante: toutes.filter(x => x.t.statut !== "fait").sort(parDate)[0], faites: toutes.filter(x => x.t.coche) };
}
function prochaine(ctx, r) {
  const { suivante, faites } = seances(ctx, r);
  const cochees = faites.map(({ t }) => h("li", {}, h("span", {}, titreLocal(ctx, t), h("small", { class: "attente" }, "Faite. " + etatDe(ctx, t.coche))), boutonAnnuler(ctx, t.coche, "Annuler : " + titreLocal(ctx, t))));
  const fait = cochees.length > 0 && h("ul", { class: "rangs file cochees" }, cochees);
  if (!suivante) return h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "Prochaine séance"), fait, h("p", { class: "rien" }, "Aucune séance proposée. Lou adaptera la suite à sa prochaine mise à jour."));
  const { t, theme, m } = suivante, g = gestes(t), attente = enAttente(t);
  return h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "Prochaine séance"), fait,
    h("div", { class: "carte seance" },
      h("p", { class: "quand-seance" }, quandTache(ctx, t) + (t.minutes ? " · " + duree(t.minutes) : "")),
      h("h3", {}, titreLocal(ctx, t)),
      h("p", { class: "marques" }, m && etiquette(m.nom, "d-cnam"), t.statut === "à replacer" && etiquette(nomStatut(t), "statut")),
      faits([["But", theme?.but || majuscule(NON_VERIFIE)], ["Pourquoi maintenant", theme?.pourquoi || majuscule(NON_VERIFIE)], ...(t.lieu ? [["Lieu", t.lieu]] : [])]),
      attente && h("p", { class: "attente" }, etatDe(ctx, attente)), notesDe(ctx, t),
      h("div", { class: "valider" },
        g.cocher && h("button", { type: "button", class: "bouton", "data-fk": "seance-fait", onclick: () => ctx.cocher(t) }, "Fait"),
        g.reporter && bouton("Reporter", "seance-reporter", () => fenetreReporter(ctx, t)),
        bouton("Noter", "seance-noter", () => fenetreDire(ctx, t.id)),
        attente && !t.coche && bouton("Annuler", "seance-annuler", () => ctx.annuler(attente)))));
}
function bouton(nom, fk, action) { const b = second(nom, action); b.dataset.fk = fk; return b; }

/* ---------- Examens ---------- */
function examens(ctx, r) {
  const l = r.matieres.map(m => ({ m, c: compteARebours(m, ctx.m.aujourdhui) })), dates = l.filter(x => x.c !== NON_VERIFIE).sort((a, b) => Date.parse(a.c.debut) - Date.parse(b.c.debut));
  const sans = l.filter(x => x.c === NON_VERIFIE);
  return h("section", {}, h("h2", {}, "Examens"), l.length ? h("ul", { class: "rangs examens" },
    dates.map(({ m, c }) => h("li", { class: c.jours < 0 ? "passe" : "" },
      h("span", { class: "date" }, courte(jourDe(c.debut)), h("small", {}, heureDe(c.debut))),
      h("span", {}, h("strong", {}, m.nom), h("small", {}, etiquette(majuscule(c.etat), c.etat === "provisoire" ? "statut" : ""), h("span", {}, "selon : " + c.origine))),
      h("span", { class: "rebours" }, quandExamen(c.jours), c.etat === "provisoire" && c.jours >= 0 && h("small", {}, "si la date tient")))),
    sans.map(({ m }) => h("li", {}, h("span", { class: "date" }, "—"), h("span", {}, h("strong", {}, m.nom), h("small", {}, "Date non vérifiée")), h("span", {}))))
    : h("p", { class: "rien" }, "Aucun examen connu."));
}

/* ---------- Matières ---------- */
function charge(ctx, r, m) {
  const c = compteARebours(m, ctx.m.aujourdhui), { faites, reste } = bilanCnam(m), estime = chargeCnam(r, m, ctx.m.aujourdhui);
  const l = [["Temps fait", faites === NON_VERIFIE ? "Non vérifié" : duree(faites)], ["Reste, estimé par Lou", reste === NON_VERIFIE ? "Non vérifié" : duree(reste)]];
  let signal = null;
  if (c === NON_VERIFIE || c.jours >= 0) {
    if (typeof estime === "string") l.push(["Temps disponible", estime === NON_RECU ? "Non reçu jusqu’à l’examen" : "Non vérifié"]);
    else {
      l.push(["Temps disponible", duree(estime.capacite) + (estime.disponibles ? ", sur " + estime.disponibles + (estime.disponibles > 1 ? " jours" : " jour") : "")]);
      if (estime.surcharge) signal = h("p", { class: "signal" }, "Selon cette estimation, la charge ne tient pas avant l’examen : il manque " + duree(reste - estime.capacite) + ". Lou peut alléger ou replacer.");
      else if (estime.parJour) l.push(["Rythme indicatif", "environ " + duree(estime.parJour) + " par jour disponible"]);
    }
  }
  return [faits(l), signal];
}
const STATUT = { "fait": "Fait", "partiel": "En partie", "non fait": "Non fait, suite adaptée", "prévu": "Prévu" };
function theme(ctx, x, etapes) {
  const { vue } = ctx.m, e = etapes.get(x.etape), t = x.tache && vue.taches.get(x.tache), journal = x.historique;
  const dernier = mode => { const s = (journal || []).filter(s => s.mode === mode && s.fait).pop(); return s ? s.fait + ", " + courte(s.date) : "Aucun fait noté"; };
  const suite = t ? (t.statut === "fait" ? "Séance faite, Lou proposera la suite" : titreLocal(ctx, t) + ", " + (t.date === ctx.m.aujourdhui ? "aujourd’hui" : courte(t.date)) + (t.minutes ? ", " + duree(t.minutes) : "")) : e?.prochaine_action?.texte || "Non vérifié";
  return h("li", {}, h("h4", {}, e?.titre || "Thème sans titre"),
    faits([x.niveau && ["Repère de Lou", x.niveau], ...(journal ? [["À l’oral", dernier("oral")], ["À l’écrit", dernier("écrit")]] : [["Oral et écrit", "Non vérifié"]]),
      ["Reste estimé", x.reste === undefined ? "Non vérifié" : duree(x.reste)], ["Suite indicative", suite]].filter(Boolean)),
    journal?.length ? depliant("histo-" + x.etape, { class: "histo" }, h("summary", { "data-fk": "histo-" + x.etape }, h("span", {}, "Historique"), h("span", { class: "etat" }), ic("chevron")),
      h("ol", {}, [...journal].reverse().map(s => h("li", {}, h("span", { class: "date" }, courte(s.date)),
        h("span", {}, STATUT[s.statut] + (s.faites !== undefined ? ", " + duree(s.faites) : "") + (s.mode ? ", " + (s.mode === "oral" ? "à l’oral" : "à l’écrit") : ""), s.fait && h("small", {}, s.fait))))))
      : journal && h("p", { class: "discret" }, "Aucune séance notée."));
}
function matiere(ctx, r, m, etapes) {
  const q = m.question && ctx.m.vue.taches.get(m.question);
  return h("section", { class: "matiere" }, h("h2", {}, m.nom), h("div", { class: "carte" },
    q && h("ul", { class: "lignes" }, ligne(ctx, q, "libres")),
    h("p", { class: "copie" }, m.copie_evaluee === false ? "Aucune copie évaluée pour l’instant." : m.copie_evaluee ? "Au moins une copie évaluée." : "Copie évaluée : non vérifié."),
    charge(ctx, r, m),
    m.themes.length ? h("ul", { class: "themes" }, m.themes.map(x => theme(ctx, x, etapes))) : h("p", { class: "discret" }, "Aucun thème reçu.")));
}

export function vueCnam(ctx) {
  const r = ctx.m.journee?.rubriques.cnam, absent = manque(ctx, "cnam", "Les tâches CNAM du plan restent là."), etapes = etapesDe(ctx);
  const tete = entete(ctx, "CNAM"), seance = !ctx.m.premiere && prochaine(ctx, r), matieres = r && r.matieres.map(m => matiere(ctx, r, m, etapes));
  if (ctx.large && r) return h("div", { class: "cnam" }, plat(tete, absent, h("div", { class: "deux" }, h("div", {}, plat(seance, matieres)), h("div", { class: "cote" }, examens(ctx, r))), pied(ctx, r.sources)));
  return h("div", { class: "cnam" }, plat(tete, absent, seance, r && examens(ctx, r), matieres, pied(ctx, r?.sources)));
}
