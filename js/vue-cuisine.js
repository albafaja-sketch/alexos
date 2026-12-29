import { titreLocal } from "./identites.js";
/* Cuisine : ce soir et demain midi, puis la suite et les stocks. Une seule case par plat, aucun calcul de stock. */
import { h, ic } from "./dom.js";
import { courte, dateFr, dateValide, duree, ecartJours, longue, NON_VERIFIE, plusJours } from "./dates.js";
import { gestes } from "./format.js";
import { menuCuisine } from "./cuisine.js";
import { couvert } from "./periodes.js";
import { fenetreDire, fenetreReporter } from "./fenetres.js";
import { depliant, enAttente, etatDe, ligne, notesDe, pied } from "./affichage.js";
import { bouton, entete, etiquette, jourDit, majuscule, manque, plat } from "./vue-commun.js";

const REVOIR = "à revoir avec Lou";
const cle = m => m.date + "-" + m.moment;
const nomPlat = (ctx, m) => m.t?.recette?.nom || (m.t ? titreLocal(ctx, m.t) : ctx.m.vue.titres.get(m.tache ?? m.reserve_de)) || "Plat absent de cette journée";
const portionsFr = n => n === undefined || n === NON_VERIFIE ? "portions non vérifiées" : n + (n > 1 ? " portions" : " portion");
function quand(ctx, m) {
  const n = m.date === ctx.m.aujourdhui ? (m.moment === "soir" ? "ce soir" : "ce midi") : jourDit(ctx, m.date) + (m.date === plusJours(ctx.m.aujourdhui, 1) ? " " : ", ") + m.moment;
  return majuscule(n);
}
/* Un dîner donne sa part du soir, le déjeuner sa part réservée. */
const nombre = m => m.reserve_de ? m.portions : m.moment === "soir" ? m.t?.recette?.portions.ce_soir : undefined;
function faitsPlat(m) {
  const r = m.t?.recette, minutes = r?.duree || (m.t?.minutes !== NON_VERIFIE && m.t?.minutes);
  return [m.moment === "soir" || m.reserve_de ? portionsFr(nombre(m)) : null, !m.reserve_de && minutes && duree(minutes)].filter(Boolean).join(" · ");
}
/* Prévu ne se dit pas. Tout ce qui n’est ni prévu ni fait revient à Lou, sans parler d’échec. */
function etatPlat(ctx, m) {
  if (m.reserve_de) return m.etat;
  if (m.etat === "fait") return "cuisiné";
  return m.etat === "prévu" || m.etat === "partiel" ? (couvert(ctx.m.journee.rubriques.cuisine, m.date) ? null : "à vérifier") : REVOIR;
}

/* ---------- Recette, lisible en cuisinant ---------- */
/* Les quantités valent pour tout le plat, part du lendemain comprise. */
function pourCombien({ ce_soir: soir, demain_midi: midi } = {}) {
  if (!Number.isFinite(soir) || !Number.isFinite(midi)) return "portions non vérifiées";
  return midi ? portionsFr(soir + midi) + " au total" : portionsFr(soir);
}
const quantite = i => typeof i === "string" ? i : i.nom + ", " + i.quantite.toLocaleString("fr-FR") + " " + i.unite;
function recette(t) {
  const r = t.recette, bloc = (nom, l, classe) => l?.length ? h("div", { class: "bloc " + classe }, h("h4", {}, nom), h("ul", {}, l.map(x => h("li", {}, x)))) : null;
  return h("div", { class: "cuisiner" }, h("div", { class: "preparer" }, plat(
    bloc("En stock", r.stock, "stock"), bloc("À acheter", r.acheter, "acheter"),
    bloc("Quantités · " + pourCombien(r.portions), r.ingredients?.map(quantite), "quantites"), bloc("Matériel", r.materiel, "materiel"))),
  r.etapes.length ? h("div", { class: "bloc" }, h("h4", {}, "Étapes"), h("ol", { class: "etapes" }, r.etapes.map(x => h("li", {}, x)))) : h("p", { class: "discret" }, "Étapes non reçues."));
}
/* Sur ordinateur, la recette de ce soir est ouverte au départ. */
const voirRecette = (ctx, m) => m.tache && m.t?.recette ? depliant("recette-" + m.tache, { class: "ouvrable", ouvert: ctx.large && m.date === ctx.m.aujourdhui && m.moment === "soir" && m.etat !== REVOIR },
  h("summary", { "data-fk": "recette-" + m.tache }, h("span", {}, "La recette"), h("span", {}), ic("chevron")), recette(m.t)) : null;

function actions(ctx, m, etat) {
  const { t } = m, k = cle(m), dire = () => fenetreDire(ctx, t ? t.id : "journee");
  if (m.reserve_de || !t || t.statut === "non fait" || (m.deplace && !enAttente(t))) return etat === REVOIR ? h("div", { class: "valider" }, bouton("Dire à Lou", "dire-" + k, dire)) : null;
  const g = gestes(t), attente = enAttente(t), annulable = attente || t.cocheTraitee;
  return h("div", { class: "valider" },
    g.cocher && h("button", { type: "button", class: "bouton", "data-fk": "fait-" + k, onclick: () => ctx.cocher(t) }, "Cuisiné"),
    g.reporter && !attente && bouton("Reporter", "reporter-" + k, () => fenetreReporter(ctx, t)),
    bouton("Dire à Lou", "dire-" + k, dire),
    annulable && bouton("Annuler", "annuler-" + k, () => ctx.annuler(annulable)));
}
function details(ctx, m) {
  const etat = etatPlat(ctx, m), attente = m.tache && m.t && enAttente(m.t);
  return plat(
    m.reserve_de && h("p", { class: "discret" }, etat === "confirmé" ? "Part gardée du dîner. Rien à cuisiner." : etat === "prévu" ? "Part du dîner, à garder au frais. Elle se confirme une fois le plat cuisiné." : "Le dîner n’est pas confirmé. Dis à Lou ce que tu préfères."),
    m.tache && (m.t?.report || m.deplace) && h("p", { class: "discret" }, (m.t.date < m.date ? "Plat avancé au " : "Plat reporté au ") + longue(m.t.date) + "."),
    voirRecette(ctx, m), attente && h("p", { class: "attente" }, (m.t.inverse ? "Annulation : " : "") + etatDe(ctx, attente)), m.tache && m.t && notesDe(ctx, m.t), actions(ctx, m, etat));
}
const marques = (ctx, m) => { const e = etatPlat(ctx, m); return e && etiquette(majuscule(e), e === "confirmé" || e === "cuisiné" ? "d-sport" : "statut"); };

/* ---------- Ce soir et demain midi ---------- */
function carte(ctx, m) {
  return h("div", { class: "carte seance plat" }, h("p", { class: "quand-seance" }, quand(ctx, m)), h("h3", {}, nomPlat(ctx, m)),
    h("p", { class: "marques" }, faitsPlat(m) && h("span", { class: "mesure" }, faitsPlat(m)), marques(ctx, m)), details(ctx, m));
}
function absent(ctx, r, date, moment) {
  return h("div", { class: "carte seance plat" }, h("p", { class: "quand-seance" }, quand(ctx, { date, moment })),
    h("p", { class: "vide-plat" }, couvert(r, date) ? "Aucun plat prévu." : "Menu non reçu."));
}
/* Une ligne qui s’ouvre, pour les autres repas. */
const rang = (ctx, m) => h("li", {}, depliant("repas-" + cle(m), { class: "ouvrable" }, h("summary", { "data-fk": "repas-" + cle(m) },
  h("span", {}, h("small", {}, quand(ctx, m)), h("strong", {}, nomPlat(ctx, m)), faitsPlat(m) && h("small", {}, faitsPlat(m))), h("span", {}, marques(ctx, m)), ic("chevron")),
  h("div", { class: "contenu" }, details(ctx, m))));
const liste = (ctx, nom, l) => l.length ? h("section", {}, h("h2", {}, nom), h("ul", { class: "rangs seances" }, l.map(m => rang(ctx, m)))) : null;

function stocks(ctx, r) {
  const an = d => d.slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? { year: "numeric" } : {};
  return h("section", {}, h("h2", {}, "Stocks confirmés"), r.stocks.length ? h("ul", { class: "rangs stocks" }, r.stocks.map(s =>
    h("li", {}, h("span", {}, s.texte), h("small", {}, "vu le " + dateFr(s.date, { day: "numeric", month: "long", ...an(s.date) })))))
    : h("p", { class: "rien" }, "Aucun stock confirmé reçu."));
}

/* Menus légers : lignes datées reçues dans les cartes hebdomadaires, sans inventer de repas.
   L'année se déduit de l'ancre de la carte, y compris au passage décembre/janvier. */
export function menusLegers(taches) {
  const groupes = [];
  for (const t of taches) {
    const id = /^cuisine-petitdej-gouter-(\d{4}-\d{2}-\d{2})$/.exec(t.id);
    if (t.domaine !== "cuisine" || !id || !dateValide(id[1])) continue;
    const ancre = id[1], annee = Number(ancre.slice(0, 4)), lignes = [];
    for (const texte of t.a_prendre || []) {
      const m = /^(\d{2})\/(\d{2})\s*[—–-]\s*(Petit-déj[^:]*:\s*.+?)\s*;\s*(goûter\s*:\s*.+)$/i.exec(texte);
      if (!m) continue;
      const dates = [annee - 1, annee, annee + 1].map(a => a + "-" + m[2] + "-" + m[1]).filter(dateValide)
        .sort((a, b) => Math.abs(ecartJours(ancre, a)) - Math.abs(ecartJours(ancre, b)));
      if (dates.length) lignes.push({ date: dates[0], matin: m[3], gouter: m[4] });
    }
    if (lignes.length) groupes.push({ t, ancre, lignes: lignes.sort((a, b) => a.date.localeCompare(b.date)) });
  }
  return groupes.sort((a, b) => a.ancre.localeCompare(b.ancre));
}
function petitsRepas(ctx, groupes) {
  const auj = ctx.m.aujourdhui, demain = plusJours(auj, 1), proches = new Set([auj, demain]), vus = new Set();
  const unique = l => { const k = [l.date, l.matin, l.gouter].join("\n"); if (vus.has(k)) return false; vus.add(k); return true; };
  const affiches = groupes.map(g => ({ ...g, lignes: g.lignes.filter(unique) }));
  const jour = d => affiches.flatMap(g => g.lignes.filter(l => l.date === d));
  const contenu = l => [h("p", {}, l.matin), h("p", {}, l.gouter)];
  const carteJour = d => h("div", { class: "carte seance plat" }, h("h3", {}, majuscule(jourDit(ctx, d)) + " · " + courte(d)),
    jour(d).length ? jour(d).map(l => h("div", {}, contenu(l))) : h("p", { class: "vide-plat" }, "Menu non reçu."));
  const groupesUI = affiches.map(g => h("li", {}, depliant("menus-legers-" + g.t.id, { class: "ouvrable" },
    h("summary", { "data-fk": "menus-legers-" + g.t.id }, h("span", {}, h("strong", {}, titreLocal(ctx, g.t))), h("span", {}, courte(g.ancre)), ic("chevron")),
    h("div", { class: "contenu" }, g.lignes.filter(l => !proches.has(l.date)).map(l =>
      h("div", {}, h("h4", {}, majuscule(jourDit(ctx, l.date))), contenu(l))),
      h("ul", { class: "lignes" }, ligne(ctx, g.t, "libres", { chezSoi: true, plus: [["Prévu", courte(g.t.date)]] }))))));
  return h("section", { "aria-labelledby": "petits-repas" }, h("h2", { id: "petits-repas" }, "Petits-déjeuners et goûters"),
    h("div", { class: "tables" }, [carteJour(auj), carteJour(demain)]),
    groupesUI.length ? h("ul", { class: "rangs seances" }, groupesUI) : null);
}

function autres(ctx, r, legers = new Set()) {
  const liees = new Set((r?.repas || []).map(m => m.tache)), l = [...ctx.m.vue.taches.values()].filter(t => t.domaine === "cuisine" && !liees.has(t.id) && !legers.has(t.id));
  return l.length ? h("section", {}, h("h2", {}, r ? "Aussi en cuisine" : "Dans le plan"), h("ul", { class: "lignes" }, l.map(t =>
    ligne(ctx, t, "libres", t.date === ctx.m.vue.ref ? {} : { plus: [["Prévu", courte(t.date)]] })))) : null;
}

export function vueCuisine(ctx) {
  const { m } = ctx, r = m.journee?.rubriques.cuisine, tete = entete(ctx, "Cuisine");
  const groupes = menusLegers(m.vue.taches.values()), legers = new Set(groupes.map(g => g.t.id)), petits = petitsRepas(ctx, groupes);
  if (r?.pause) return h("div", { class: "cuisine" }, plat(tete, h("section", {}, h("div", { class: "carte seance pause" },
    h("h2", { id: "journee", tabindex: "-1" }, "En pause"), h("p", {}, r.pause.motif), r.pause.reprise && h("p", { class: "quand-seance" }, "Reprise prévue le " + longue(r.pause.reprise)))), groupes.length && petits, pied(ctx, r.sources)));
  const avis = manque(ctx, "cuisine", "Les repas du plan restent là.");
  if (!r) return h("div", { class: "cuisine" }, plat(tete, avis, !m.premiere && petits, !m.premiere && autres(ctx, r, legers), pied(ctx)));

  const menu = menuCuisine(r, m.vue).sort((a, b) => cle(a).localeCompare(cle(b))), auj = m.aujourdhui, demain = plusJours(auj, 1);
  const trouver = (date, moment) => menu.find(x => x.date === date && x.moment === moment);
  /* Le déjeuner du jour reste en tête jusqu’à 15 h. */
  const midi = m.heure < "15:00" && trouver(auj, "midi"), tetes = [midi, trouver(auj, "soir"), trouver(demain, "midi")];
  const places = new Set(tetes.filter(Boolean)), reste = menu.filter(x => !places.has(x));
  const passe = x => x.date < auj || (x.date === auj && x.moment === "midi" && !!trouver(auj, "midi") && !midi);
  const haut = h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "À table"), h("div", { class: "tables" }, plat(
    midi && carte(ctx, midi), tetes[1] ? carte(ctx, tetes[1]) : absent(ctx, r, auj, "soir"), tetes[2] ? carte(ctx, tetes[2]) : absent(ctx, r, demain, "midi"))));
  const suite = liste(ctx, "Repas suivants", reste.filter(x => !passe(x))), avant = liste(ctx, "Repas précédents", reste.filter(passe).reverse());
  if (ctx.large) return h("div", { class: "cuisine" }, plat(tete, avis, h("div", { class: "deux" }, h("div", {}, plat(haut, petits, autres(ctx, r, legers))), h("div", { class: "cote" }, plat(suite, stocks(ctx, r), avant))), pied(ctx, r.sources)));
  return h("div", { class: "cuisine" }, plat(tete, avis, haut, petits, suite, stocks(ctx, r), autres(ctx, r, legers), avant, pied(ctx, r.sources)));
}
