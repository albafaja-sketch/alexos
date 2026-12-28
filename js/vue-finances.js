/* Finances : quatre priorités données par le moteur, puis les détails repliés.
   La page montre et n’exécute rien. Aucun total, écart ou solde n’est calculé ici. */
import { h, faits } from "./dom.js";
import { dateFr, jourDe, lecture, NON_VERIFIE } from "./dates.js";
import { depliant, pied, repli } from "./affichage.js";
import { classerEcheances, estRegle, montantFr, reunirEcheances } from "./finances.js";
import { bouton, chevron, ecranDeux, entete, etiquette, jourDit, leJour, lignesLiees, majuscule, ouverte, plat, tacheDe } from "./vue-commun.js";
import { bandeauFerme, etatDepot, gestesOuvert } from "./vue-prive.js";
import { PROFIL } from "./profil.js";

const CLASSES = { "confirmé": "confirme", "réglé": "d-sport", "à vérifier": "statut", "prévu": "" };
const QUALITE = { "vérifié": "Vérifié à la lecture", "à vérifier": "À vérifier", "non vérifié": "Non vérifié", "non reçu": "Non reçu" };
const tagStatut = s => etiquette(majuscule(s), CLASSES[s]);
const tagQualite = q => etiquette(QUALITE[q], q === "vérifié" ? "d-sport" : "statut");
/* Seule une tâche du domaine Finances peut entrer ici, même si le relevé en cite une autre. */
const tacheFinances = (ctx, id) => { const t = tacheDe(ctx, id); return t?.domaine === "finances" ? t : null; };
const lu = (ctx, i) => lecture(i, ctx.m.aujourdhui) + (jourDe(i).slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? ", en " + jourDe(i).slice(0, 4) : "");
const periodeDite = p => "du " + dateFr(p.du, { day: "numeric", month: "long", year: "numeric" }) + " au " + dateFr(p.au, { day: "numeric", month: "long", year: "numeric" });
/* Une absence se lit avec des mots, jamais zéro ni un tiret. */
const somme = (m, absence) => m === null ? h("span", { class: "montant absent" }, absence) : h("span", { class: "montant" }, montantFr(m));

/* ---------- Le relevé et sa fraîcheur ---------- */
export function fraicheur(m, r) {
  const jour = jourDe(r.lu_le);
  return [Date.parse(r.lu_le) > m.maintenant + 300000 && "La date de lecture est dans le futur. Les montants sont à vérifier.",
    jour < m.aujourdhui && "Dernier état connu. Rien n’a été actualisé depuis cette lecture, les montants sont à vérifier.",
    (m.aujourdhui < r.periode.du || m.aujourdhui > r.periode.au) && "La période lue ne couvre pas aujourd’hui.",
    r.etat === "partiel" && "Relevé partiel : " + r.raison].filter(Boolean);
}
const verrouille = ctx => ctx.prive.etat === "verrouillé";
function bandeau(ctx, r) {
  if (!r) return bandeauFerme(ctx, "finances");
  const avis = fraicheur(ctx.m, r);
  return h("section", { class: "releve verre" },
    h("p", { class: "marques" }, etiquette(PROFIL.mots.marque, "statut"), etiquette(r.etat === "complet" ? "Relevé complet" : "Relevé partiel", r.etat === "complet" ? "d-sport" : "statut"), avis.length > 0 && etiquette("À vérifier", "confirme")),
    h("h2", {}, "Lu " + lu(ctx, r.lu_le)), h("p", {}, "Source : " + (r.priorites.provenance || "non reçue") + ". Période " + periodeDite(r.periode) + "."), avis.map(a => h("p", { class: "avis-releve" }, a)),
    ...plat(etatDepot(ctx)), gestesOuvert(ctx));
}

/* ---------- L’essentiel ---------- */
/* Quatre blocs lus tels quels. Un relevé ancien ou partiel, une date passée ou un champ non reçu les rend « à vérifier ». */
function bloc(ctx, r, nom, b, vide, corps, { dates = [], marque } = {}) {
  const absent = !b || b.etat === "non reçu";
  if (absent || b.etat === "aucun") return h("li", { class: "priorite carte" }, h("h3", {}, nom), h("p", { class: "montant absent" }, absent ? (verrouille(ctx) ? "Verrouillé" : "Non reçu") : vide));
  const passe = dates.some(d => d && d < ctx.m.aujourdhui), douteux = b.etat === "à vérifier" || passe || Object.values(b).includes(null) || fraicheur(ctx.m, r).length > 0;
  return h("li", { class: "priorite carte" }, plat(h("h3", {}, nom), somme(b.montant, "Montant non reçu"), corps.map(t => h("p", {}, t)),
    (marque || passe || douteux) && h("p", { class: "marques" }, marque, passe && etiquette("Date passée", "statut"), douteux && etiquette("À vérifier", "statut"))));
}
function essentiel(ctx, r) {
  const { virement: v, decouvert: d, echeance: e, disponible: p } = r?.priorites || {}, jour = (x, nom) => x ? jourDit(ctx, x) : nom + " non reçue";
  /* « Aujourd’hui » et « prochaine » exigent une date reçue. */
  const duJour = !!v?.date && v.date === ctx.m.aujourdhui, sansJour = (e?.etat === "présent" || e?.etat === "à vérifier") && !e.date;
  return h("section", { class: "essentiel" }, h("h2", { id: "journee", tabindex: "-1", class: "vh" }, "L’essentiel"), h("ul", { class: "priorites" },
    bloc(ctx, r, duJour ? "Virement à faire aujourd’hui" : v?.date || v?.etat === "présent" || v?.etat === "à vérifier" ? "Virement proposé" : "Virement du jour", v, "Aucun signalé par le moteur", v ? [(v.de || "Compte source non reçu") + " vers " + (v.vers || "compte destination non reçu"), v.date ? !duJour && "Pour " + jour(v.date) : "Date non reçue"].filter(Boolean) : [], { dates: [v?.date], marque: etiquette("Proposé, non exécuté", "non-execute") }),
    bloc(ctx, r, "Découvert prévu", d, "Aucun signalé par le moteur", d ? [d.du && d.au ? "Du " + jourDit(ctx, d.du) + " au " + jourDit(ctx, d.au) : "Début : " + (d.du ? jourDit(ctx, d.du) : "non reçu") + ". Fin : " + (d.au ? jourDit(ctx, d.au) : "non reçue"), "Point bas de la période"] : [], { dates: [d?.au] }),
    bloc(ctx, r, sansJour ? "Grosse échéance, date à vérifier" : "Prochaine grosse échéance", e, "Aucune signalée par le moteur", e ? [e.titre || "Libellé non reçu", majuscule(jour(e.date, "date"))] : [], { dates: [e?.date], marque: e?.statut && e.statut !== "à vérifier" && tagStatut(e.statut) }),
    bloc(ctx, r, "Disponible jusqu’à la paie", p, "Non signalé par le moteur", p ? ["Prochaine paie : " + jour(p.paie_le, "date")] : [], { dates: [p?.paie_le] })));
}
/* Les détails restent à un geste. Ils s’ouvrent seuls quand rien d’autre n’est lisible ou quand deux lectures se contredisent. */
const plis = (cle, nom, ouvert, alerte, contenu) => contenu.some(Boolean) && depliant(cle, { class: "plis", ouvert }, chevron(cle, nom, alerte ? "À vérifier" : ""), h("div", {}, plat(contenu)));

/* ---------- Échéances ---------- */
const SUIVI = "Cocher met seulement ton suivi à jour. Aucun paiement ni virement ne part d’ici.";
function suivi(ctx, t, vus, statut) {
  if (!t) return null;
  if (vus.has(t.id)) return h("p", { class: "discret" }, "Sa tâche est déjà affichée plus haut.");
  return [lignesLiees(ctx, [t], vus), h("p", { class: "discret" }, !ouverte(t) && statut !== "réglé" ? (statut === "proposition" ? "Coché dans ton suivi. Le virement reste non exécuté dans ce relevé." : "Coché dans ton suivi. Le moteur n’a pas confirmé le règlement.") : SUIVI)];
}
function quand(ctx, e) {
  if (!e.date) return "Date à vérifier";
  if (e.date < ctx.m.aujourdhui && !estRegle(e)) return "Date passée, " + leJour(ctx, e.date) + ", règlement non confirmé";
  return majuscule(jourDit(ctx, e.date));
}
function rang(ctx, e, vus, ouvert) {
  const cle = "echeance-" + e.id, t = tacheFinances(ctx, e.tache), conflit = e.ecart && e.ecart.statut !== e.statut, absence = verrouille(ctx) ? "Montant verrouillé" : "Montant non reçu";
  return h("li", {}, depliant(cle, { class: "ouvrable", ouvert }, chevron(cle, h("span", {}, h("small", {}, quand(ctx, e)), h("strong", {}, e.titre), h("span", { class: "marques" }, conflit ? [etiquette("Relevé : " + e.statut, "statut"), etiquette("Journal : " + e.ecart.statut, "statut")] : tagStatut(e.statut), e.ecart && etiquette("Écart avec le journal", "statut"))), somme(e.montant, absence)),
    h("div", { class: "contenu" }, plat(
      h("p", {}, e.action ? "À faire : " + e.action : e.prive ? "Aucune action précisée." : "Suivi neutre du journal, sans montant."),
      e.statutInconnu && h("p", { class: "discret" }, "Le moteur a donné un état que cette page ne connaît pas."),
      e.ecart && h("p", { class: "discret" }, "Le journal indique « " + e.ecart.statut + " »" + (e.ecart.date ? ", " + leJour(ctx, e.ecart.date) : ", sans date") + ". À vérifier."),
      e.motif && h("p", { class: "discret" }, "Motif : " + e.motif),
      h("p", { class: "discret" }, e.lu_le === NON_VERIFIE ? "Lecture non vérifiée." : (e.provenance ? "Provenance : " + e.provenance + ", lue " : "Lu ") + lu(ctx, e.lu_le)),
      suivi(ctx, t, vus, e.statut)))));
}
const liste = (ctx, l, vus, ouvert) => l.length > 0 && h("ul", { class: "rangs seances echeances" }, l.map(e => rang(ctx, e, vus, ouvert)));
const autres = (ctx, l, vus) => l.length > 0 && h("div", { class: "carte tas suite-actions" }, lignesLiees(ctx, l, vus), h("p", { class: "discret" }, SUIVI));

/* ---------- Synthèse ---------- */
const VALEURS = r => [["Solde disponible observé", r.solde_disponible, "large"], ["Point bas prévisionnel", r.point_bas, "large"], ["À payer, confirmé", r.a_payer.confirme], ["À payer, prévu", r.a_payer.prevu], ["À virer", r.a_virer, "large"]];
const NOMS = ["Solde disponible observé", "Point bas prévisionnel", "À payer, confirmé", "À payer, prévu", "À virer"];
function synthese(ctx, r) {
  if (!r) return h("section", {}, h("h2", {}, "Synthèse"), h("ul", { class: "rangs constats absents" }, NOMS.map(n => h("li", {}, h("span", {}, n), etiquette(verrouille(ctx) ? "Verrouillé" : "Non reçu", "statut")))));
  return h("section", {}, h("h2", {}, "Synthèse"), h("div", { class: "chiffres" }, VALEURS(r.synthese).map(([nom, v, taille]) => h("div", { class: "chiffre carte " + (taille || "") }, plat(
    h("h3", {}, nom), somme(v.montant, QUALITE[v.qualite]),
    "date" in v && h("p", { class: "date-basse" }, v.date ? majuscule(jourDit(ctx, v.date)) : "Date non reçue"),
    v.montant !== null && h("p", { class: "marques" }, "date" in v && etiquette("Prévision", "confirme"), tagQualite(v.qualite)),
    v.observe_le && h("p", { class: "discret" }, (nom === "Solde disponible observé" ? "Observé " : "Établi par le moteur ") + lu(ctx, v.observe_le)), v.motif && h("p", { class: "discret" }, v.motif))))));
}
function propositions(ctx, r, vus) {
  if (!r) return null;
  return h("section", {}, h("h2", {}, "Virements proposés"), r.propositions.length ? [h("p", { class: "discret avant-liste" }, "Rien n’est exécuté. La décision et l’opération t’appartiennent, hors de cette page."),
    h("ul", { class: "propositions" }, r.propositions.map(p => h("li", { class: "carte" }, plat(
      h("p", { class: "marques" }, etiquette("Non exécuté", "non-execute"), tagQualite(p.qualite)),
      h("div", { class: "trajet" }, h("h3", {}, p.de + " vers " + p.vers), somme(p.montant, "Montant non reçu")),
      h("p", {}, p.date ? "Date proposée : " + jourDit(ctx, p.date) : "Date proposée non reçue"), h("p", { class: "discret" }, "Motif : " + p.motif), h("p", { class: "discret" }, "Provenance : " + p.provenance),
      suivi(ctx, tacheFinances(ctx, p.tache), vus, "proposition")))))] : h("p", { class: "rien" }, "Aucune proposition dans ce relevé."));
}
function provenance(ctx, r) {
  if (!r) return null;
  return depliant("releve-provenance", { class: "attendre" }, chevron("releve-provenance", "Provenance du relevé", ""),
    faits([["Lecture", majuscule(lu(ctx, r.lu_le))], ["Export", majuscule(lu(ctx, r.genere_le))], ["Période", majuscule(periodeDite(r.periode))], ["Étendue", majuscule(r.etat)],
      ...VALEURS(r.synthese).map(([nom, v]) => [nom, v.provenance || "Provenance non reçue"])]),
    h("div", { class: "valider" }, bouton("Effacer de la mémoire", "releve-effacer", () => ctx.prive.effacer())));
}

export function vueFinances(ctx) {
  const { m } = ctx, r = ctx.prive.rubrique("finances"), neutre = m.journee?.rubriques.finances, vus = new Map();
  const toutes = reunirEcheances(r, neutre), g = classerEcheances(toutes, m.aujourdhui);
  const liees = new Set([...toutes, ...(r?.propositions || [])].map(x => x.tache).filter(Boolean)), libres = l => l.filter(t => t.domaine === "finances" && !liees.has(t.id));
  const jour = libres(m.vue.jour), venir = libres(m.vue.venir), sur = r && r.etat === "complet" && !fraicheur(m, r).length;
  const abimee = m.alertes.some(a => a === "Rubrique illisible : finances." || a === "Rubriques illisibles."), alertes = [abimee && "Le suivi neutre est arrivé abîmé. Lou doit le refaire.", ...(neutre?.alertes || []),
    neutre?.etat === "partiel" && "Suivi neutre partiel" + (neutre.raison ? " : " + neutre.raison : "") + "."].filter(Boolean);
  const tete = [entete(ctx, "Finances"), alertes.length > 0 && h("div", { class: "avertir" }, [...new Set(alertes)].map(a => h("p", {}, a))),
    ...(r && !fraicheur(m, r).length ? [essentiel(ctx, r), bandeau(ctx, r)] : [bandeau(ctx, r), essentiel(ctx, r)])];
  const conflit = toutes.some(e => e.ecart && e.ecart.statut !== e.statut), ouvert = ctx.large || (!r && !verrouille(ctx));
  const gauche = [h("section", {}, h("h2", {}, "À faire aujourd’hui"),
    liste(ctx, g.maintenant, vus, true), autres(ctx, jour, vus),
    !g.maintenant.length && !jour.length && h("p", { class: "rien" }, sur ? "Rien à faire aujourd’hui dans ce relevé." : "Rien de connu pour aujourd’hui. À vérifier, faute de relevé complet et à jour.")),
  h("section", {}, h("h2", {}, "Prochaines échéances"), liste(ctx, g.venir, vus, false), autres(ctx, venir, vus),
    !g.venir.length && !venir.length && h("p", { class: "rien" }, sur ? "Aucune échéance à venir dans ce relevé." : "Échéances non reçues."),
    h("p", { class: "discret apres-liste" }, "« Confirmé » veut dire certain, pas réglé. Une échéance absente n’est pas réglée pour autant.")),
  g.sansDate.length > 0 && h("section", {}, h("h2", {}, "Date à vérifier"), liste(ctx, g.sansDate, vus, false)),
  g.reglees.length > 0 && repli("finances-reglees", "Réglé selon le moteur", g.reglees.length, liste(ctx, g.reglees, vus, false))];
  return ecranDeux(ctx, "finances", pied(ctx, neutre?.sources), tete, [plis("finances-suivi", "Tâches et échéances", ouvert || conflit, conflit, gauche)],
    [plis("finances-detail", "Synthèse et virements proposés", ouvert, false, [synthese(ctx, r), propositions(ctx, r, vus), provenance(ctx, r)])]);
}
