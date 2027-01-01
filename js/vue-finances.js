/* Finances dans l’agenda : le solde et les virements à effectuer, donnés par le moteur, et les tâches du journal.
   Tout le reste est dans l’application Finances. La page montre et n’exécute rien ; rien n’est calculé ici. */
import { h } from "./dom.js";
import { jourDe, lecture } from "./dates.js";
import { pied } from "./affichage.js";
import { montantFr } from "./finances.js";
import { ecranDeux, entete, etiquette, jourDit, lignesLiees, majuscule, ouverte, plat, tacheDe } from "./vue-commun.js";
import { bandeauFerme, etatDepot, gestesOuvert } from "./vue-prive.js";
import { PROFIL } from "./profil.js";

const QUALITE = { "vérifié": "Vérifié", "à vérifier": "À vérifier", "non vérifié": "Non vérifié", "non reçu": "Non reçu" };
const tagQualite = q => etiquette(QUALITE[q], q === "vérifié" ? "d-sport" : "statut");
/* Seule une tâche du domaine Finances peut entrer ici, même si le relevé en cite une autre. */
const tacheFinances = (ctx, id) => { const t = tacheDe(ctx, id); return t?.domaine === "finances" ? t : null; };
const lu = (ctx, i) => lecture(i, ctx.m.aujourdhui) + (jourDe(i).slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? ", en " + jourDe(i).slice(0, 4) : "");
/* Une absence se lit avec des mots, jamais zéro ni un tiret. */
const somme = (m, absence) => m === null ? h("span", { class: "montant absent" }, absence) : h("span", { class: "montant" }, montantFr(m));

/* ---------- Le relevé et sa fraîcheur ---------- */
export function fraicheur(m, r) {
  const jour = jourDe(r.lu_le);
  return [Date.parse(r.lu_le) > m.maintenant + 300000 && "Date de lecture future · montants à vérifier.",
    jour < m.aujourdhui && "Dernier état connu · montants à vérifier.",
    (m.aujourdhui < r.periode.du || m.aujourdhui > r.periode.au) && "La période lue ne couvre pas aujourd’hui.",
    r.etat === "partiel" && "Relevé partiel : " + r.raison].filter(Boolean);
}
const verrouille = ctx => ctx.prive.etat === "verrouillé";
function bandeau(ctx, r) {
  if (!r) return bandeauFerme(ctx, "finances");
  const avis = fraicheur(ctx.m, r);
  return h("section", { class: "releve verre" }, h("h2", {}, "Lu " + lu(ctx, r.lu_le)), avis.map(a => h("p", { class: "avis-releve" }, a)), ...plat(etatDepot(ctx)), gestesOuvert(ctx));
}

/* ---------- Le solde ---------- */
function solde(ctx, r) {
  const v = r?.synthese.solde_disponible, sur = r && !fraicheur(ctx.m, r).length && v.qualite === "vérifié";
  return h("section", { class: "essentiel" }, h("h2", { id: "journee", tabindex: "-1" }, "Solde"), h("ul", { class: "priorites" }, h("li", { class: "priorite carte" }, plat(
    somme(v ? v.montant : null, verrouille(ctx) ? "Verrouillé" : "Non reçu"), v?.motif && h("p", {}, v.motif), v && !sur && h("p", { class: "marques" }, tagQualite("à vérifier"))))));
}

/* ---------- Les virements ---------- */
const SUIVI = "Cocher met seulement ton suivi à jour. Aucun paiement ni virement ne part d’ici.";
function suivi(ctx, t, vus) {
  if (!t) return null;
  return [lignesLiees(ctx, [t], vus), h("p", { class: "discret" }, ouverte(t) ? SUIVI : "Coché dans ton suivi. Le virement reste non exécuté dans ce relevé.")];
}
function virements(ctx, r, vus) {
  const titre = h("h2", {}, "Virements à effectuer");
  if (!r) return h("section", {}, titre, h("p", { class: "rien" }, verrouille(ctx) ? "Verrouillé" : "Non reçu"));
  const sur = r.etat === "complet" && !fraicheur(ctx.m, r).length, jour = ctx.m.aujourdhui;
  return h("section", {}, titre, r.propositions.length ? h("ul", { class: "propositions" }, r.propositions.map(p => h("li", { class: "carte" }, plat(
    h("div", { class: "trajet" }, h("h3", {}, p.de + " vers " + p.vers), somme(p.montant, "Montant non reçu")),
    h("p", {}, p.date ? (p.date === jour ? "À faire aujourd’hui" : majuscule(jourDit(ctx, p.date))) : "Sans date"), h("p", { class: "discret" }, p.motif),
    (p.qualite !== "vérifié" || !sur || (p.date && p.date < jour)) && h("p", { class: "marques" }, p.date && p.date < jour && etiquette("Date passée", "statut"), tagQualite("à vérifier")),
    suivi(ctx, tacheFinances(ctx, p.tache), vus))))) : h("p", { class: "rien" }, sur ? "✓ Aucun virement à faire." : "Aucun virement dans ce relevé, à vérifier."));
}

/* ---------- Les tâches du journal ---------- */
const taches = (ctx, nom, l, vus) => l.length > 0 && h("section", {}, h("h2", {}, nom), h("div", { class: "carte tas" }, lignesLiees(ctx, l, vus), h("p", { class: "discret" }, SUIVI)));

export function vueFinances(ctx) {
  const { m } = ctx, r = ctx.prive.rubrique("finances"), neutre = m.journee?.rubriques.finances, vus = new Map();
  const liees = new Set((r?.propositions || []).map(x => x.tache).filter(Boolean)), libres = l => l.filter(t => t.domaine === "finances" && !liees.has(t.id));
  const abimee = m.alertes.some(a => a === "Rubrique illisible : finances." || a === "Rubriques illisibles."), alertes = [abimee && "Suivi illisible, à corriger.", ...(neutre?.alertes || [])].filter(Boolean);
  const tete = [entete(ctx, "Finances"), alertes.length > 0 && h("div", { class: "avertir" }, [...new Set(alertes)].map(a => h("p", {}, a))), bandeau(ctx, r)];
  return ecranDeux(ctx, "finances", pied(ctx, neutre?.sources), tete, [solde(ctx, r), virements(ctx, r, vus)],
    [taches(ctx, "À faire aujourd’hui", libres(m.vue.jour), vus), taches(ctx, "À venir", libres(m.vue.venir), vus)]);
}
