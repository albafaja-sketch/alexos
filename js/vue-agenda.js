import { titreLocal } from "./identites.js";
/* Agenda : jour, semaine, mois. Les états, conflits, trajets et créneaux viennent tous de agenda.js. */
import { h, ic, faits } from "./dom.js";
import { courte, dateFr, dateValide, duree, heureFr, instantParis, jourDe, jourParis, longue, plusJours } from "./dates.js";
import { gestes } from "./format.js";
import { calendriers, jourAgenda, moisAgenda, semaineAgenda } from "./agenda.js";
import { NON_RECU } from "./periodes.js";
import { infosGarmin, sportDe, sportSansLigne, texteGarmin } from "./sport.js";
import { fenetreDetail, fenetreDire, nomStatut, ouvrir, second } from "./fenetres.js";
import { depliant, enAttente, etatDe, ligne, marque, notesDe, pied, repli } from "./affichage.js";
import { entete, etiquette, heureDe, manque, plageFr, plat, segment } from "./vue-commun.js";

const NOMS = { perso: "Perso", pro: "Pro" }, MODES = [["jour", "Jour"], ["semaine", "Semaine"], ["mois", "Mois"]];
/* Bornes d’affichage des créneaux : la nuit n’est pas un temps à proposer. */
const MATIN = "07:00", SOIR = "22:00", UTILE = 30;
let filtre = "tous";

/* ---------- Libellés ---------- */
const nomDe = (ctx, e) => e.tache ? titreLocal(ctx, e.tache) : e.titre;
const nomPhrase = (ctx, e) => { const n = nomDe(ctx, e); return n ? "« " + n + " »" : "un créneau pro occupé"; };
const majuscule = s => s[0].toUpperCase() + s.slice(1);
const lieuDe = (ctx, e) => e.lieu || ctx.m.vue.taches.get(e.tache)?.lieu;
const part = e => !!(e.depart || e.trajet);
const visible = e => filtre === "tous" || e.calendrier === filtre;
/* Une tâche 113 relève du pro, les autres du perso. */
const visibleTache = t => filtre === "tous" || (t.domaine === "travail" ? "pro" : "perso") === filtre;
const jourDuMois = d => dateFr(d, { day: "numeric" });

function finDe(e, date) {
  const dernier = jourParis(new Date(e.b - 1));
  if (e.entiere) return dernier > date ? "jusqu’au " + courte(dernier) : "Toute la journée";
  return "jusqu’à " + (dernier !== date ? courte(dernier) + ", " : "") + heureDe(e.b);
}
const departTexte = e => "Départ " + heureDe(e.sortie) + (e.trajet ? ", " + duree(e.trajet) + " de trajet" : "");

/* ---------- Contenu d’un jour ---------- */
function contenu(ctx, j) {
  const evenements = j.evenements.filter(visible);
  /* Le départ est déjà écrit sur l’événement : la tâche « Partir… » ne le répète pas. */
  const double = t => t.depart_pour && j.evenements.some(e => e.tache === t.depart_pour && part(e));
  const taches = j.taches.filter(t => visibleTache(t) && !double(t));
  const debut = e => jourParis(new Date(e.a)) < j.date ? "00:00" : instantParis(new Date(e.a)).slice(11, 16);
  const fil = [...evenements.filter(e => !e.entiere).map(e => ({ e, quand: debut(e) })), ...taches.filter(t => t.heure).map(t => ({ t, quand: t.heure }))]
    .sort((x, y) => x.quand.localeCompare(y.quand));
  const ids = new Set([...evenements.map(e => e.tache), ...taches.map(t => t.id)]);
  const garmin = filtre === "pro" ? [] : sportSansLigne(ctx.m, j.date, ids);
  return { entieres: evenements.filter(e => e.entiere), fil, libres: taches.filter(t => !t.heure), garmin };
}

function detail(ctx, j, e) {
  const t = ctx.m.vue.taches.get(e.tache), n = nomDe(ctx, e);
  const infos = [["Agenda", NOMS[e.calendrier] + (e.annule ? ", annulé" : "")],
    ["Quand", e.entiere ? longue(e.debut) + (finDe(e, e.debut) === "Toute la journée" ? ", toute la journée" : " " + finDe(e, e.debut)) : majuscule(longue(jourDe(e.debut))) + ", " + plageFr(e.debut, e.fin, jourDe(e.debut))],
    part(e) && ["Départ", heureDe(e.sortie) + (e.trajet ? ", " + duree(e.trajet) + " de trajet" : "")]].filter(Boolean);
  if (t) return fenetreDetail(ctx, t, [...infos, ...infosGarmin(t.domaine === "sport" && sportDe(ctx.m, t.id), ctx.m.aujourdhui)]);
  if (e.lieu) infos.push(["Lieu", e.lieu]);
  ouvrir(n || "Occupé", h("div", { class: "recette" }, faits(infos)), h("div", { class: "valider" },
    second("Ajouter une note", () => fenetreDire(ctx, "journee", (n || "Créneau pro") + ", " + longue(j.date) + " : "))));
}

function ligneEvenement(ctx, j, e, semaine) {
  const t = ctx.m.vue.taches.get(e.tache), g = t && gestes(t), n = nomDe(ctx, e), attente = t && enAttente(t);
  const veille = jourParis(new Date(e.a)) < j.date, conflit = j.conflits.some(c => c.includes(e)), trajet = j.trajets.includes(e);
  const lieu = lieuDe(ctx, e), coche = t && !e.annule && (g.cocher || t.statut === "fait");
  const garmin = infosGarmin(t?.domaine === "sport" && sportDe(ctx.m, t.id), ctx.m.aujourdhui);
  return h("li", { class: "ligne evt " + e.calendrier + (e.annule ? " annule" : "") + (t?.statut === "fait" ? " fait" : "") },
    h("span", { class: "quand" }, e.entiere ? "Jour" : veille ? "Suite" : heureDe(e.a)),
    coche ? marque(ctx, t, g) : h("span", { class: "forme", "aria-hidden": "true" }),
    h("button", { type: "button", class: "sujet", "aria-haspopup": "dialog", "data-fk": "evt-" + j.date + "-" + (e.tache || e.calendrier + e.a), onclick: () => detail(ctx, j, e) },
      h("strong", {}, n || "Occupé"),
      h("small", {}, etiquette(NOMS[e.calendrier], "cal"), e.annule && etiquette("Annulé", "statut"),
        conflit && etiquette(semaine ? "Conflit" : "Chevauchement", "statut"), trajet && etiquette(semaine ? "Trajet" : "Trajet à revoir", "statut"),
        t && !["prévu", "fait"].includes(t.statut) && etiquette(nomStatut(t), "statut"),
        h("span", {}, finDe(e, j.date) + (lieu ? " · " + lieu : ""))),
      ...texteGarmin(garmin).map(v => h("small", {}, v)),
      part(e) && !e.annule && !veille && h("small", { class: "attente" }, departTexte(e)),
      e.tache && !t && h("small", { class: "attente" }, "Tâche retirée du plan"),
      t && t.date !== jourDe(e.debut) && t.report && h("small", { class: "attente" }, "Reporté au " + courte(t.report.date)),
      attente && h("small", { class: "attente" }, etatDe(ctx, attente))),
    t && notesDe(ctx, t));
}
function filDuJour(ctx, j, c, semaine = false) {
  const evenement = e => ligneEvenement(ctx, j, e, semaine);
  const tache = t => ligne(ctx, t, "fil", { conflit: j.conflits.some(p => p.some(e => e.tache === t.id)) });
  const lignes = [...c.entieres.map(evenement), ...c.fil.map(x => x.e ? evenement(x.e) : tache(x.t))];
  return lignes.length > 0 && h("ul", { class: "lignes fil" }, lignes);
}

/* Les activités sans tâche ou rendez-vous visible à cette date, par exemple un réalisé le lendemain.
   Une simple ligne informative, aucune deuxième action et aucun horaire inventé. */
function garminDuJour(ctx, c) {
  if (!c.garmin.length) return null;
  return h("ul", { class: "rangs constats", "aria-label": "Garmin" }, c.garmin.map(s =>
    h("li", {}, h("span", {}, h("strong", {}, s.nom), texteGarmin(infosGarmin(s, ctx.m.aujourdhui)).map(v => h("small", {}, v))))));
}

/* ---------- État du jour ---------- */
function plagesUtiles(ctx, j) {
  const maintenant = instantParis(new Date(ctx.m.maintenant)).slice(11, 16);
  const debut = j.date === ctx.m.aujourdhui && maintenant > MATIN ? maintenant : MATIN;
  const borne = (instant, defaut) => instant.slice(0, 10) === j.date ? instant.slice(11, 16) : defaut;
  const enMinutes = t => +t.slice(0, 2) * 60 + +t.slice(3);
  return (j.estimations || j.libres).map(l => { const a = borne(l.debut, "00:00"), b = borne(l.fin, "24:00"); return [a > debut ? a : debut, b < SOIR ? b : SOIR]; })
    .filter(([a, b]) => enMinutes(b) - enMinutes(a) >= UTILE);
}
/* Un mot pour la semaine, une phrase pour le jour. */
const motEtat = j => j.muet || Array.isArray(j.libres) ? null : j.libres === NON_RECU ? "Non reçu" : "À vérifier";
function raisons(j) {
  return j.manquants.map(c => NOMS[c] + (j.etats[c].etat === NON_RECU ? " non reçu" : " partiel" + (j.etats[c].raison ? ", " + j.etats[c].raison : ""))).join(". ");
}
function etatJour(ctx, j) {
  if (j.muet) return null;
  if (!j.estimations && !Array.isArray(j.libres)) return h("p", { class: "etat-jour" }, etiquette(motEtat(j), "statut"), h("span", {}, raisons(j) + ". Un créneau vide n’est pas forcément libre."));
  if (j.date < ctx.m.aujourdhui && !motEtat(j)) return null;
  const l = plagesUtiles(ctx, j);
  return h("p", { class: "etat-jour" }, etiquette(motEtat(j) || "Libre"),
    motEtat(j) && h("span", {}, raisons(j) + "."),
    h("span", {}, l.length ? l.map(([a, b]) => heureFr(a) + " – " + heureFr(b)).join(", ") : "Aucun créneau d’une demi-heure avant " + heureFr(SOIR)));
}
/* Sur une période, la raison est dite une fois, le jour ne porte que son état. */
function etatPeriode(jours) {
  if (jours[0].muet) return null;
  const phrases = calendriers.map(c => {
    const l = jours.filter(j => j.manquants.includes(c));
    if (!l.length) return null;
    const partiels = l.filter(j => j.etats[c].etat !== NON_RECU);
    const raison = [...new Set(partiels.map(j => j.etats[c].raison).filter(Boolean))].join(", "), nb = l.length - partiels.length;
    const sur = n => n === jours.length ? "" : n > 1 ? " sur " + n + " jours" : " sur un jour";
    return [nb && NOMS[c] + " non reçu" + sur(nb), partiels.length && NOMS[c] + " partiel" + sur(partiels.length) + (raison ? ", " + raison : "")].filter(Boolean).join(". ");
  }).filter(Boolean);
  return phrases.length > 0 && h("p", { class: "etat-jour" }, h("span", {}, phrases.join(". ") + "."));
}

function alertes(ctx, j) {
  const l = [
    ...j.conflits.map(([a, b]) => {
      const entier = [a, b].find(e => e.entiere), autre = entier === a ? b : a;
      return entier ? majuscule(nomPhrase(ctx, autre)) + " tombe pendant " + nomPhrase(ctx, entier) + ", prévu toute la journée."
        : majuscule(nomPhrase(ctx, a)) + " et " + nomPhrase(ctx, b) + " se chevauchent de " + heureDe(Math.max(a.a, b.a)) + " à " + heureDe(Math.min(a.b, b.b)) + ".";
    }),
    ...j.trajets.map(e => {
      const arrivee = e.sortie + (e.trajet || 0) * 60000;
      return "Trajet pour " + nomPhrase(ctx, e) + (arrivee > e.a ? " : départ " + heureDe(e.sortie) + ", arrivée " + heureDe(arrivee) + ", après le début à " + heureDe(e.a) + "."
        : " : départ " + heureDe(e.sortie) + ", pendant un autre événement.");
    })
  ];
  if (!l.length) return null;
  const liste = x => h("ul", { class: "rangs regarder" }, x.map(t => h("li", {}, t)));
  return h("section", {}, h("h2", {}, "À regarder"), liste(l.slice(0, 3)), l.length > 3 && repli("regarder-" + j.date, "Autres points", l.length - 3, liste(l.slice(3))));
}

/* Prochain départ, ou prochain rendez-vous, d’après l’heure qu’il est. */
function ensuite(ctx, j) {
  const { maintenant } = ctx.m, l = j.evenements.filter(e => !e.annule && !e.informatif && !e.clos && !e.entiere && e.a > maintenant && ctx.m.vue.taches.get(e.tache)?.statut !== "fait")
    .sort((x, y) => Math.min(x.a, x.sortie) - Math.min(y.a, y.sortie));
  const e = l[0];
  if (!e) return null;
  const partir = part(e), lieu = lieuDe(ctx, e), retard = partir && e.sortie <= maintenant;
  return h("div", { class: "depart verre" },
    h("div", {}, h("h2", {}, partir ? (retard ? "Départ prévu à" : "Partir à") : "Ensuite à", " ", h("span", { class: "heure" + (partir ? "" : " neutre") }, heureDe(partir ? e.sortie : e.a)))),
    h("div", {}, h("p", { class: "lieu" }, (nomDe(ctx, e) || "Occupé, agenda pro") + (partir ? " à " + heureDe(e.a) : "")), lieu && h("p", {}, lieu),
      e.trajet > 0 && h("p", {}, duree(e.trajet) + " de trajet")));
}

/* ---------- Jour ---------- */
function vueJour(ctx, j) {
  const c = contenu(ctx, j), auj = j.date === ctx.m.aujourdhui, fil = filDuJour(ctx, j, c);
  const suite = auj && ensuite(ctx, j), points = alertes(ctx, j), liste = [h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "À l’heure dite"),
    fil || h("p", { class: "rien" }, j.manquants.length ? "Rien de connu à heure fixe." : "Rien à heure fixe.")),
  c.libres.length > 0 && h("section", {}, h("h2", {}, "Tâches du jour"), h("ul", { class: "lignes libres" }, c.libres.map(t => ligne(ctx, t, "libres")))),
  c.garmin.length > 0 && h("section", {}, h("h2", {}, "Garmin"), garminDuJour(ctx, c))];
  return ctx.large && points ? h("div", { class: "deux" }, h("div", {}, plat(etatJour(ctx, j), suite, liste)), h("div", { class: "cote" }, points)) : h("div", {}, plat(etatJour(ctx, j), suite, points, liste));
}

/* ---------- Semaine ---------- */
function taches(ctx, j, c) {
  if (!c.libres.length) return null;
  const liste = h("ul", { class: "lignes libres" }, c.libres.map(t => ligne(ctx, t, "libres")));
  return c.libres.length > 3 ? depliant("taches-" + j.date, { class: "taches" }, h("summary", { "data-fk": "taches-" + j.date }, h("span", {}, "Tâches"), h("span", { class: "etat" }, String(c.libres.length)), ic("chevron")), liste) : liste;
}
const nomJour = (ctx, d) => d === ctx.m.aujourdhui ? "Aujourd’hui, " + dateFr(d, { weekday: "long", day: "numeric" }) : majuscule(dateFr(d, { weekday: "long", day: "numeric" }));
function teteJour(ctx, j) {
  const mot = motEtat(j), souci = j.conflits.length + j.trajets.length;
  return h("div", { class: "tete-jour" },
    h("h2", {}, h("a", { href: "#agenda/jour/" + j.date, "data-fk": "jour-" + j.date, "aria-current": j.date === ctx.m.aujourdhui ? "date" : null }, nomJour(ctx, j.date))),
    h("span", { class: "etats" }, souci > 0 && etiquette("À regarder", "statut"), mot && h("span", { class: "discret" }, mot)));
}
function vueSemaine(ctx, jours) {
  const auj = jours.find(j => j.date === ctx.m.aujourdhui);
  const bloc = j => {
    const c = contenu(ctx, j), fil = filDuJour(ctx, j, c, true), t = taches(ctx, j, c);
    const garmin = garminDuJour(ctx, c);
    const corps = [fil, t, garmin, !fil && !t && !garmin && h("p", { class: "vide-jour" }, j.manquants.length ? "Rien de connu" : "Rien de prévu")];
    /* En liste, les jours passés se replient pour ouvrir sur aujourd’hui. */
    if (!ctx.large && auj && j.date < ctx.m.aujourdhui) {
      const n = c.entieres.length + c.fil.length + c.libres.length + c.garmin.length;
      return depliant("passe-" + j.date, { class: "jour-bloc passe" }, h("summary", { "data-fk": "passe-" + j.date }, h("span", {}, nomJour(ctx, j.date)), h("span", { class: "etat" }, n ? String(n) : "Rien"), ic("chevron")), corps);
    }
    return h("section", { class: "jour-bloc" + (j.date === ctx.m.aujourdhui ? " auj" : "") }, teteJour(ctx, j), corps);
  };
  return h("div", {}, plat(etatPeriode(jours), auj && ensuite(ctx, auj), h("div", { class: ctx.large ? "colonnes" : "semaine" }, jours.map(bloc))));
}

/* ---------- Mois ---------- */
function caseMois(ctx, j) {
  const c = contenu(ctx, j), vifs = [...c.entieres, ...c.fil.filter(x => x.e).map(x => x.e)].filter(e => !e.annule);
  const nb = k => vifs.filter(e => e.calendrier === k).length, perso = nb("perso"), pro = nb("pro");
  const aFaire = [...c.fil.filter(x => x.t).map(x => x.t), ...c.libres].filter(t => t.statut !== "fait").length;
  const souci = j.conflits.length + j.trajets.length > 0, mot = motEtat(j), garmin = new Set([...c.garmin.map(s => s.tache), ...vifs.map(e => e.tache), ...c.fil.filter(x => x.t).map(x => x.t.id), ...c.libres.map(t => t.id)].filter(id => id && sportDe(ctx.m, id))).size;
  const dit = [longue(j.date), perso && perso + " perso", pro && pro + " pro", garmin && garmin + " Garmin", aFaire && aFaire + (aFaire > 1 ? " tâches" : " tâche"), souci && "à regarder", mot && mot.toLowerCase()].filter(Boolean).join(", ");
  const titres = ctx.large ? [...c.entieres, ...c.fil.filter(x => x.e).map(x => x.e)] : [];
  return h("li", {}, h("a", { href: "#agenda/jour/" + j.date, class: "case" + (mot === "Non reçu" ? " absent" : mot ? " partiel" : ""), "data-fk": "case-" + j.date, "aria-current": j.date === ctx.m.aujourdhui ? "date" : null },
    h("span", { class: "vh" }, dit), h("span", { class: "num", "aria-hidden": "true" }, jourDuMois(j.date), souci && h("b", {}, "!")),
    ctx.large && h("span", { class: "titres" }, titres.slice(0, 3).map(e =>
      h("span", { class: "evt " + e.calendrier + (e.annule ? " annule" : "") }, (e.entiere ? "" : jourParis(new Date(e.a)) < j.date ? "" : heureDe(e.a) + " ") + (nomDe(ctx, e) || "Occupé"))),
    titres.length > 3 && h("span", {}, "et " + (titres.length - 3) + (titres.length > 4 ? " autres" : " autre"))),
    h("span", { class: "reperes", "aria-hidden": "true" }, !ctx.large && (perso > 0 || garmin > 0) && h("i", { class: "perso" }), !ctx.large && pro > 0 && h("i", { class: "pro" }),
      aFaire > 0 && (ctx.large ? h("span", {}, aFaire + (aFaire > 1 ? " tâches" : " tâche")) : h("i", { class: "tache" })),
      ctx.large && garmin > 0 && h("span", {}, garmin + " Garmin"))));
}
function vueMois(ctx, jours) {
  const decalage = (new Date(jours[0].date + "T12:00:00Z").getUTCDay() + 6) % 7;
  const legende = [["perso", "Perso"], ["pro", "Pro"], ["tache", "Tâche"]];
  return h("div", {}, plat(etatPeriode(jours), h("div", { class: "mois" },
    h("div", { class: "semaine-noms", "aria-hidden": "true" }, ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map(x => h("span", {}, x))),
    h("ol", {}, Array.from({ length: decalage }, () => h("li", { "aria-hidden": "true" })), jours.map(j => caseMois(ctx, j)))),
  h("p", { class: "legende" }, !ctx.large && legende.map(([k, n]) => h("span", {}, h("i", { class: k, "aria-hidden": "true" }), n)), h("span", {}, h("b", {}, "!"), "À regarder"),
    jours.some(j => motEtat(j) === "À vérifier") && h("span", {}, h("i", { class: "l-partiel", "aria-hidden": "true" }), "À vérifier"),
    jours.some(j => motEtat(j) === "Non reçu") && h("span", {}, h("i", { class: "l-absent", "aria-hidden": "true" }), "Non reçu"))));
}

/* ---------- Écran ---------- */
function titrePeriode(ctx, mode, date, jours) {
  const annee = date.slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? " " + date.slice(0, 4) : "";
  if (mode === "jour") return longue(date) + annee;
  if (mode === "mois") return dateFr(date, { month: "long", year: "numeric" });
  const a = jours[0].date, b = jours[6].date;
  return (a.slice(5, 7) === b.slice(5, 7) ? jourDuMois(a) : dateFr(a, { day: "numeric", month: "long" })) + " – " + dateFr(b, { day: "numeric", month: "long" }) + annee;
}
function decaler(mode, date, sens) {
  if (mode !== "mois") return plusJours(date, sens * (mode === "jour" ? 1 : 7));
  return sens < 0 ? plusJours(date.slice(0, 7) + "-01", -1).slice(0, 7) + "-01" : plusJours(date.slice(0, 7) + "-28", 4).slice(0, 7) + "-01";
}
export function vueAgenda(ctx, [mode, jour] = []) {
  const { m } = ctx, r = m.journee?.rubriques.agenda, auj = m.aujourdhui;
  if (!MODES.some(([k]) => k === mode)) mode = matchMedia("(min-width: 900px)").matches ? "semaine" : "jour";
  const date = dateValide(jour) ? jour : auj;
  const jours = mode === "jour" ? [jourAgenda(r, date, m.vue)] : mode === "semaine" ? semaineAgenda(r, date, m.vue) : moisAgenda(r, date, m.vue);
  const contientAuj = jours.some(j => j.date === auj), nomPeriode = { jour: "jour", semaine: "semaine", mois: "mois" }[mode];
  const fleche = (sens, nom) => h("button", { type: "button", class: "doux" + (sens < 0 ? " avant" : ""), "aria-label": nom, "data-fk": "aller" + sens, onclick: () => ctx.aller("agenda/" + mode + "/" + decaler(mode, date, sens)) }, ic("chevron"));
  const feminin = mode === "semaine";
  const barre = h("div", { class: "outils" },
    segment("Affichage", "mode", MODES, mode, k => ctx.aller("agenda/" + k + "/" + (mode === "mois" && contientAuj ? auj : date))),
    h("div", { class: "naviguer" }, fleche(-1, (feminin ? "Semaine précédente" : majuscule(nomPeriode) + " précédent")),
      h("button", { type: "button", class: "doux", "data-fk": "aller0", "aria-current": contientAuj ? "date" : null, onclick: () => ctx.aller("agenda/" + mode + "/" + auj) }, "Aujourd’hui"),
      fleche(1, (feminin ? "Semaine suivante" : majuscule(nomPeriode) + " suivant"))),
    segment("Agendas montrés", "filtre", [["tous", "Tous"], ["perso", "Perso"], ["pro", "Pro"]], filtre, k => { filtre = k; ctx.redessiner(); }));
  const absent = manque(ctx, "agenda", "Seules les tâches datées du plan sont montrées.");
  /* Rubrique absente : un seul message, les jours ne le répètent pas. */
  if (!r) for (const j of jours) j.muet = true;
  const corps = mode === "jour" ? vueJour(ctx, jours[0]) : mode === "semaine" ? vueSemaine(ctx, jours) : vueMois(ctx, jours);
  return h("div", { class: "agenda " + mode }, plat(entete(ctx, titrePeriode(ctx, mode, date, jours)), barre, absent, corps, pied(ctx, r && [...r.sources, ...(m.journee?.rubriques.sport?.sources || [])])));
}
