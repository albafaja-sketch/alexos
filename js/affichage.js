import { titreLocal } from "./identites.js";
/* Rendu de la page à partir du modèle préparé par app.js. Aucune décision du journal n'est prise ici. */
import { h, ic, faits } from "./dom.js";
import { NON_VERIFIE, courte, dateFr, duree, ecartJours, heureFr, jourDe, lecture, longue, plusJours, plusMinutes } from "./dates.js";
import { gestes } from "./format.js";
import { RUBRIQUES, nomDomaine } from "./rubriques.js";
import { nonFait } from "./mots.js";
import { infosGarmin, sportDe, sportSansLigne, texteGarmin } from "./sport.js";
import { fenetreAjouter, bilan, fenetreBilan, fenetreDetail, fenetreDire, fenetreReporter, nomStatut, SANS_QUESTION, seances } from "./fenetres.js";

/* Seuls les gestes sont retenus : ouvert donne l’état de départ, sans jamais défaire un choix. */
const choix = new Map();
export const depliant = (cle, { ouvert = false, ...attrs }, ...enfants) => {
  const etat = () => choix.get(cle) ?? ouvert;
  return h("details", { ...attrs, open: etat(), ontoggle: ev => { if (ev.target.open !== etat()) choix.set(cle, ev.target.open); } }, ...enfants);
};
export const repli = (cle, nom, nombre, liste) => depliant(cle, { class: "attendre" },
  h("summary", { "data-fk": cle }, h("span", { class: "gros" }, nom), h("span", { class: "etat" }, String(nombre)), ic("chevron")), liste);

const ETATS = { "à envoyer": "En attente d’envoi", "envoyée": "Envoyé, en attente de Lou", "à vérifier": "À vérifier dans l’historique" };
export const etatDe = (ctx, a) => ETATS[ctx.m.vue.parId.get(a.id).etat];
export const boutonAnnuler = (ctx, a, nom) => h("button", { type: "button", class: "lien", "aria-label": nom, "data-fk": "annuler-" + a.id, onclick: () => ctx.annuler(a) }, "Annuler");
export const enAttente = t => t.coche || t.inverse || t.report || t.ajout;
const parDate = (a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99"));

/* ---------- Lignes de la journée ---------- */
export function limite(t, ref) {
  const n = ecartJours(ref, t.echeance);
  return n < 0 ? "Échéance dépassée" : n === 0 ? "À finir ce jour" : n < 7 ? "Avant " + dateFr(t.echeance, { weekday: "long" }) + " soir" : "Avant le " + dateFr(t.echeance, { day: "numeric", month: "long" });
}
export function marque(ctx, t, g) {
  const annulable = t.coche || t.cocheTraitee, fait = t.statut === "fait";
  if (g.cocher || (fait && annulable)) {
    /* La case ne bouge qu'une fois l'action gardée : le geste est bloqué, puis la page est redessinée. */
    return h("input", { type: "checkbox", class: "coche", checked: fait, "aria-label": "Fait : " + titreLocal(ctx, t), "data-fk": "coche-" + t.id,
      onclick: ev => { ev.preventDefault(); setTimeout(() => fait ? ctx.annuler(annulable) : ctx.cocher(t)); } });
  }
  if (fait) return h("span", { class: "coche faite", role: "img", "aria-label": "Fait" });
  return h("span", { class: "point" + (g.question || t.minutes === 0 || t.total !== undefined ? " info" : ""), "aria-hidden": "true" });
}
export const notesDe = (ctx, t) => (ctx.m.vue.notes.get(t.id) || []).map(a => h("div", { class: "note" },
  h("span", {}, "« " + a.texte + " » ", h("span", { class: "attente" }, etatDe(ctx, a))), boutonAnnuler(ctx, a, "Annuler la note")));
/* titre, plus et precisions : libellé, faits et repères locaux d’une rubrique, toujours en nœuds texte. chezSoi : le nom de la rubrique est déjà celui de l’écran. */
export function ligne(ctx, t, genre, { titre = titreLocal(ctx, t), conflit = false, plus = [], precisions = [], chezSoi = false, ref = ctx.m.vue.ref } = {}) {
  const g = gestes(t), attente = enAttente(t), garmin = infosGarmin(t.domaine === "sport" && sportDe(ctx.m, t.id), ctx.m.aujourdhui), infos = [...precisions, ...texteGarmin(garmin)];
  plus = [...plus, ...garmin];
  if (genre === "fil" && t.minutes) infos.push(duree(t.minutes));
  if (genre === "echeances") infos.push(t.total !== undefined ? "Total seul" : limite(t, ref));
  if (t.lieu) infos.push(t.lieu);
  if (t.recette) {
    const p = t.recette.portions, pour = [p.ce_soir > 0 && "ce soir", p.demain_midi > 0 && "demain midi"].filter(Boolean).join(" et ");
    if (pour) infos.push(pour);
  }
  if (genre !== "echeances" && t.echeance) infos.push(limite(t, ref));
  const quand = genre === "fil" ? heureFr(t.heure)
    : genre === "echeances" ? dateFr(t.echeance, Math.abs(ecartJours(ref, t.echeance)) < 7 ? { weekday: "short", day: "numeric" } : { day: "numeric", month: "short" })
    : t.minutes === NON_VERIFIE || !t.minutes ? "" : duree(t.minutes);
  const statut = !["prévu", "fait"].includes(t.statut) && nomStatut(t);
  const outil = (classe, icone, nom, fenetre, onclick) => h("button", { type: "button", class: classe, "data-fk": "agir-" + t.id, "aria-label": nom + " : " + titreLocal(ctx, t), "aria-haspopup": fenetre && "dialog", onclick }, ic(icone), h("span", {}, nom));
  return h("li", { class: "ligne" + (t.statut === "fait" ? " fait" : "") + (t.souplesse === "fixe" ? " fixe" : "") },
    h("span", { class: "quand" }, quand),
    marque(ctx, t, g),
    h("button", { type: "button", class: "sujet", "data-fk": "sujet-" + t.id, "aria-haspopup": "dialog", onclick: () => fenetreDetail(ctx, t, plus) },
      h("strong", {}, t.total !== undefined ? titre + " : " + t.total : titre),
      h("small", {}, !chezSoi && h("span", { class: "tag d-" + (t.domaine === "à classer" ? "autre" : t.domaine) }, nomDomaine(t.domaine)),
        conflit && h("span", { class: "tag statut" }, "Conflit"),
        statut && h("span", { class: "tag statut" }, statut), infos.length > 0 && h("span", {}, infos.join(" · "))),
      attente && h("small", { class: "attente" }, (t.inverse ? "Annulation : " : "") + etatDe(ctx, attente))),
    attente ? outil("doux", "annuler", "Annuler", false, () => ctx.annuler(attente))
      : g.question ? outil("doux", "dire", "Dire à Lou", true, () => fenetreDire(ctx, t.id))
      : g.reporter && outil("doux secondaire", "reporter", "Reporter", true, () => fenetreReporter(ctx, t)),
    notesDe(ctx, t));
}

/* ---------- Ouverture ---------- */
/* Ce qui empêche la lecture ou l’envoi, dit de la même façon dans toutes les rubriques. */
export function soucis(m) {
  const notes = [];
  if (m.connexion === "hors-ligne") notes.push((m.lue_le ? "Hors ligne. Copie récupérée " + lecture(m.lue_le, m.aujourdhui) + "." : "Hors ligne, et aucune copie sur cet appareil.") + " Tes actions restent ici et partiront au retour de la connexion.");
  if (m.connexion === "accès") notes.push("Accès refusé par le dépôt. " + (m.appareil ? "La clé est absente, expirée ou refusée. " : "") + "Ta copie et tes actions sont gardées sur cet appareil.");
  if (m.connexion === "introuvable") notes.push("Dépôt introuvable, ou invisible pour cette clé. Ta copie et tes actions sont gardées sur cet appareil.");
  if (m.connexion === "écriture") notes.push("La clé lit le dépôt mais ne peut pas y écrire. Tes actions restent ici. Donne-lui le droit « Contents » en lecture et écriture.");
  if (m.connexion === "limite") notes.push("GitHub demande une pause" + (m.reprise ? ", jusque vers " + heureFr(m.reprise) : "") + ". Tes actions restent ici.");
  if (m.connexion === "occupé") notes.push("Le dépôt était occupé. Tes actions partiront à la prochaine actualisation.");
  if (m.connexion === "erreur") notes.push("La lecture a échoué. Ta copie et tes actions sont gardées sur cet appareil.");
  if (!m.stockage) notes.push("Cet appareil refuse l’enregistrement : aucune action ne peut être gardée pour l’instant.");
  if (m.vue?.attente.some(c => c.bloque)) notes.push("Envoi bloqué sur cet appareil. Dans Aujourd’hui, ouvre « En attente de Lou » pour corriger ou annuler.");
  return notes;
}
function ouverture(ctx) {
  const { m } = ctx, j = m.journee, notes = soucis(m);
  let titre, sous = null;
  if (m.premiere) { titre = longue(m.aujourdhui); sous = "Lecture de la journée…"; }
  else if (!j) { titre = "Aucune journée reçue"; sous = "Nous sommes le " + longue(m.aujourdhui) + ". Tu peux déjà ajouter une tâche ou laisser une note, elles attendront Lou."; }
  else if (m.ecart === "passée") { titre = "Dernière journée connue"; sous = longue(j.date) + " " + j.date.slice(0, 4) + (j.publie_le !== NON_VERIFIE ? ", publiée " + lecture(j.publie_le, m.aujourdhui) : "") + ". Rien de plus récent n’a été reçu."; }
  else if (m.ecart === "future") { titre = "Journée d’un autre jour"; sous = "Lou a publié le " + longue(j.date) + " " + j.date.slice(0, 4) + ", mais nous sommes le " + longue(m.aujourdhui) + "."; }
  else titre = longue(j.date);

  if (m.rappel) notes.push(m.rappel);
  const cle = m.appareil && (m.rappel || ["accès", "introuvable", "écriture"].includes(m.connexion));
  if (m.illisible) notes.push("La publication « " + m.illisible + " » est illisible. Lou doit la refaire." + (j ? " Voici la dernière journée lisible." : ""));
  if (m.alertes.length) notes.push(m.alertes.join(" ") + " Le reste est affiché.");
  if (m.conflit) notes.push("Une action porte un identifiant déjà pris dans le dépôt. Elle reste ici et n’est pas renvoyée.");

  return [h("div", { class: "ouverture" }, m.etiquette && h("span", { class: "etiquette" }, m.etiquette),
    h("h1", { id: "titre", tabindex: "-1" }, titre), sous && h("p", { class: "sous" }, sous),
    j && !m.ecart && j.mot && h("p", { class: "mot" }, h("span", {}, "Lou"), " " + j.mot)),
  notes.length > 0 && h("div", { class: "avertir" }, notes.map(n => h("p", {}, n)),
    cle && h("p", {}, h("button", { type: "button", class: "bouton second", "data-fk": "cle", "aria-haspopup": "dialog", onclick: ctx.appareil }, "Voir cet appareil")))];
}

function depart(ctx) {
  const { m } = ctx, v = m.vue;
  const tous = v.jour.filter(d => d.depart_pour && d.heure).sort((a, b) => a.heure.localeCompare(b.heure))
    .map(d => ({ d, r: v.jour.find(x => x.id === d.depart_pour) })).filter(x => x.r);
  /* Le jour même, un départ s'efface une fois le rendez-vous commencé. */
  const suivant = tous.find(({ d, r }) => m.ecart || (r.heure || d.heure) >= m.heure);
  if (!suivant) return null;
  const { d, r } = suivant, lieu = r.lieu || d.lieu, prendre = d.a_prendre.length ? d.a_prendre : r.a_prendre;
  return h("div", { class: "depart verre" },
    h("div", {}, h("h2", {}, m.ecart ? "Départ prévu" : "Partir à", " ", h("span", { class: "heure" }, heureFr(d.heure)))),
    h("div", {}, h("p", { class: "lieu" }, titreLocal(ctx, r) + (r.heure ? " à " + heureFr(r.heure) : "")), lieu && h("p", {}, lieu),
      d.minutes > 0 && h("p", {}, duree(d.minutes) + " de trajet, arrivée " + heureFr(plusMinutes(d.heure, d.minutes)))),
    prendre.length > 0 && h("p", { class: "prendre" }, "À prendre : " + prendre.join(", ")));
}

/* ---------- Journal ---------- */
const QUOI = {
  cocher: () => "Fait", reporter: a => "Reporté au " + courte(a.date), ajouter: a => "Ajouté au " + courte(a.date),
  retirer: () => "Retiré", noter: a => "« " + a.texte + " »"
};
function decrire(ctx, a) {
  const v = ctx.m.vue;
  if (a.type === "annuler") {
    const c = v.parId.get(a.cible), d = c && c.action.type !== "annuler" && decrire(ctx, c.action);
    return { nom: d ? d.nom : "Une action précédente", quoi: "Annulation" + (d ? " de : " + d.quoi : "") };
  }
  const litige = a.type === "noter" && v.parId.get(a.cible);
  if (litige) return { nom: decrire(ctx, litige.action).nom, quoi: "Ta réponse : " + QUOI.noter(a) };
  return { nom: a.type === "ajouter" ? a.titre : a.cible === "journee" ? "Ma journée" : titreLocal(ctx, a.cible) || "Tâche absente de cette journée", quoi: QUOI[a.type](a) };
}
function rang(ctx, c, etat, bouton) {
  const d = decrire(ctx, c.action);
  return h("li", {}, h("span", {}, d.nom, h("small", {}, d.quoi), etat && h("small", { class: "attente" }, etat)), bouton && bouton(d.nom));
}
const rangAnnulable = (ctx, c, etat, permis) => rang(ctx, c, etat, permis && (nom => boutonAnnuler(ctx, c.action, "Annuler : " + nom)));

function decider(ctx) {
  const l = ctx.m.vue.decider;
  return l.length ? h("section", {}, h("h2", {}, "À décider"), h("ul", { class: "rangs file" }, l.map(c =>
    rang(ctx, c, (c.question || SANS_QUESTION) + (ctx.m.vue.notes.has(c.action.id) ? " Ta réponse attend Lou." : ""), nom => h("span", { class: "paire" },
      h("button", { type: "button", class: "lien", "data-fk": "repondre-" + c.action.id, "aria-label": "Répondre : " + nom, "aria-haspopup": "dialog",
        onclick: () => fenetreDire(ctx, c.action.id) }, "Répondre"),
      c.action.type !== "annuler" && boutonAnnuler(ctx, c.action, "Annuler : " + nom)))))) : null;
}
function attente(ctx) {
  const l = ctx.m.vue.attente;
  if (!l.length) return null;
  const liste = h("ul", { class: "rangs file" }, l.map(c => c.bloque
    ? rang(ctx, c, "Envoi bloqué sur cet appareil. Vérifie les noms et les codes.", nom => h("span", { class: "paire" },
      h("button", { type: "button", class: "lien", onclick: () => c.action.type === "ajouter"
        ? fenetreAjouter(ctx, c.action, c.action) : fenetreDire(ctx, c.action.cible, c.action.texte, c.action) }, "Corriger"),
      boutonAnnuler(ctx, c.action, "Annuler : " + nom)))
    : rangAnnulable(ctx, c, ETATS[c.etat], c.etat !== "à vérifier")));
  /* Sur écran étroit, au-delà de deux, la liste se replie pour laisser la place à la journée. */
  return !ctx.large && l.length > 2 ? repli("attente", "En attente de Lou", l.length, liste)
    : h("section", {}, h("h2", {}, "En attente de Lou"), liste);
}
function traites(ctx) {
  const l = ctx.m.vue.traites.slice(0, 10);
  return l.length ? repli("traites", "Traité par Lou", l.length, h("ul", { class: "rangs file" }, l.map(c =>
    rangAnnulable(ctx, c, (c.etat === "annulé" ? "Annulé le " : "Appliqué le ") + dateFr(c.date, { day: "numeric", month: "long" }), c.etat === "appliqué" && c.action.type !== "noter")))) : null;
}
function reorganise(ctx) {
  const j = ctx.m.journee;
  if (!j) return null;
  const veille = plusJours(j.date, -1), dernier = e => e.reel[e.reel.length - 1];
  const l = j.objectifs.flatMap(o => o.etapes).filter(e => {
    const quand = e.reel.length ? dernier(e).date : e.date;
    return ["partiel", "non fait"].includes(e.statut) && e.prochaine_action && quand && quand >= veille && quand <= j.date;
  });
  return l.length ? h("section", {}, h("h2", {}, "Lou a réorganisé"), h("ul", { class: "rangs reorg" }, l.map(e =>
    h("li", {}, h("button", { type: "button", "data-fk": "reorg-" + e.id, "aria-haspopup": "dialog", onclick: () => fenetreBilan(ctx, e) },
      h("span", { class: "passage" },
        h("span", { class: "avant" }, e.statut === "non fait" ? e.titre + ", " + nonFait(e) : e.reel.length ? dernier(e).texte : e.titre + ", " + nomStatut(e).toLowerCase()),
        h("span", { class: "apres" }, ic("suite"), h("span", {}, e.prochaine_action.texte))), ic("chevron")))))) : null;
}

/* ---------- Journée ---------- */
function groupe(ctx, nom, genre, liste, cache) {
  return liste.length ? h("div", { class: "groupe" }, h("h3", { class: cache ? "vh" : "temps" }, nom), h("ul", { class: "lignes " + genre }, liste.map(t => ligne(ctx, t, genre)))) : null;
}
function repartir(jour) {
  const g = { fil: [], questions: [], libres: [], echeances: [], replacer: [], souples: [] };
  for (const t of jour) {
    const ou = t.statut === "à replacer" ? "replacer" : gestes(t).question ? "questions" : t.heure ? "fil" : t.echeance ? "echeances"
      : t.souplesse === "souple" && !t.ajout ? "souples" : "libres";
    g[ou].push(t);
  }
  g.fil.sort((a, b) => a.heure.localeCompare(b.heure));
  g.echeances.sort((a, b) => a.echeance.localeCompare(b.echeance));
  return g;
}
function journee(ctx) {
  const { m } = ctx, date = m.vue.ref;
  const taches = m.vue.jour.filter(t => !t.garmin || t.date === date || sportDe(m, t.id)?.realise?.date === date);
  const g = repartir(taches), libres = [...g.questions, ...g.libres];
  const n = taches.length, visibles = n - g.souples.length;
  if (m.premiere || (!n && !m.journee)) return null;
  return [h("section", { class: "journee" }, h("h2", { id: "journee", tabindex: "-1" }, m.ecart ? "Cette journée-là" : "Ma journée"),
    !visibles && h("p", { class: "rien" }, n ? "Rien d’urgent ni à heure fixe." : "Rien de prévu."),
    groupe(ctx, "À l’heure dite", "fil", g.fil, true), groupe(ctx, "Dans la journée", "libres", libres, !g.fil.length),
    groupe(ctx, "Avant une date", "echeances", g.echeances), groupe(ctx, "À replacer", "replacer", g.replacer)),
  g.souples.length > 0 && repli("souples", "Peut attendre", g.souples.length, h("ul", { class: "lignes souples" }, g.souples.map(t => ligne(ctx, t, "souples"))))];
}

/* ---------- Suite ---------- */
function venir(ctx) {
  const { m } = ctx, j = m.journee, connues = new Set(m.vue.venir.map(t => t.etape));
  const suivantes = !j ? [] : j.objectifs.map(o => {
    const e = o.etapes.find(x => x.date > j.date && x.statut !== "fait");
    return e && !connues.has(e.id) && { ...e, sous: o.titre };
  }).filter(Boolean);
  const horizon = plusJours(m.aujourdhui, 7);
  const l = [...m.vue.venir, ...suivantes].filter(t => t.domaine !== "travail" || (t.date <= horizon && (!t.echeance || t.echeance <= horizon))).sort(parDate);
  if (!l.length) return j ? h("section", {}, h("h2", {}, "À venir"), h("p", { class: "rien" }, "Rien de prévu.")) : null;
  const rangVenir = v => {
    const a = enAttente(v), garmin = infosGarmin(v.domaine === "sport" && sportDe(m, v.id), m.aujourdhui);
    const sous = [v.heure && heureFr(v.heure), v.lieu, v.sous, ...texteGarmin(garmin), v.echeance && "échéance " + courte(v.echeance), !["prévu", "partiel"].includes(v.statut) && nomStatut(v).toLowerCase()].filter(Boolean).join(" · ");
    const annee = v.date.slice(0, 4) !== m.aujourdhui.slice(0, 4) ? " " + v.date.slice(0, 4) : "";
    return h("li", {}, h("time", { datetime: v.date }, v.date === m.aujourdhui ? "Aujourd’hui" : courte(v.date) + annee),
      h("button", { type: "button", class: "ouvrir", "aria-haspopup": "dialog", "data-fk": "venir-" + v.id, onclick: () => v.sous ? fenetreBilan(ctx, v) : fenetreDetail(ctx, v, garmin) },
        titreLocal(ctx, v), sous && h("small", {}, sous), a && h("small", { class: "attente" }, (v.inverse ? "Annulation : " : "") + etatDe(ctx, a))),
      a && boutonAnnuler(ctx, a, "Annuler : " + titreLocal(ctx, v)));
  };
  const max = ctx.large ? 6 : 5, tete = l.length > max + 1 ? l.slice(0, max) : l, reste = l.slice(tete.length);
  return h("section", {}, h("h2", {}, "À venir"), h("div", { class: "carte" }, h("ul", { class: "rangs venir" }, tete.map(rangVenir)),
    reste.length > 0 && depliant("venir", {}, h("summary", { "data-fk": "venir" }, h("span", {}, "Voir les " + reste.length + " autres"), h("span", {}), ic("chevron")), h("ul", { class: "rangs venir" }, reste.map(rangVenir)))));
}

const JALON = { "fait": "fait", "partiel": "partiel", "non fait": "manque" };
const minuscule = t => /^.[a-zà-ÿ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
function objectif(ctx) {
  const { m } = ctx, j = m.journee, o = j && j.objectifs.find(x => x.id === j.objectif_affiche);
  if (!o) return null;
  const tacheDe = e => [...m.vue.taches.values()].find(t => t.etape === e.id);
  const etapes = o.etapes.map(e => {
    const t = tacheDe(e);
    return t?.inverse && t.statut !== "fait" ? { ...e, statut: "prévu" } : e;
  });
  const finies = etapes.filter(e => e.statut === "fait").length, suite = etapes.find(e => e.date >= m.aujourdhui && e.statut !== "fait");
  const resume = [o.etapes.length ? finies + (finies > 1 ? " étapes sur " : " étape sur ") + o.etapes.length : nomStatut(o), suite && "ensuite : " + minuscule(suite.titre)].filter(Boolean).join(", ");
  const general = [o.date && ["Pour le", longue(o.date)], ["Durée prévue", duree(o.minutes)], o.reel.length && ["Réel", seances(o)], o.reste && ["Reste", o.reste], o.prochaine_action && ["Prochaine action", o.prochaine_action.texte]].filter(Boolean);
  return h("section", {}, h("h2", {}, "Objectif"), depliant("but", { class: "but" },
    h("summary", { "data-fk": "but" }, h("span", {}, h("strong", {}, o.titre), h("small", {}, resume),
      o.etapes.length > 0 && h("span", { class: "jauge", "aria-hidden": "true" }, etapes.map(e => h("i", { class: JALON[e.statut] })))), ic("chevron")),
    h("ul", { class: "rangs" }, h("li", { class: "general" }, faits(general)), etapes.map(e => {
      const t = tacheDe(e), infos = bilan(ctx, e);
      const etat = t?.inverse ? "Annulation en attente" : t && t.coche ? "Fait, en attente" : t && t.report ? courte(t.report.date) + ", en attente"
        : e.statut !== "prévu" ? nomStatut(e) : e.date === m.aujourdhui ? "Aujourd’hui" : e.date ? courte(e.date) : "";
      if (t && t.coche) infos.splice(1, 0, ["Déclaré", "Tâche faite, en attente de Lou"]);
      if (t && t.report) infos.splice(1, 0, ["Reporté", longue(t.report.date) + ", en attente de Lou"]);
      return h("li", {}, depliant("etape-" + e.id, {}, h("summary", { "data-fk": "etape-" + e.id },
        h("span", { class: "jalon " + (JALON[e.statut] || ""), "aria-hidden": "true" }), h("span", {}, e.titre), h("span", { class: "etat" }, etat), ic("chevron")), faits(infos)));
    }))));
}

/* propres : sources d’une rubrique, avec leur période. Sans elles, toutes les sources du plan. */
export function pied(ctx, propres) {
  const { m } = ctx, j = m.journee, sources = propres || j?.sources;
  const periode = s => s.du ? ", du " + dateFr(s.du, { day: "numeric", month: "long" }) + " au " + dateFr(s.au, { day: "numeric", month: "long" }) : "";
  const vieux = j ? sources.filter(s => s.lu_le === NON_VERIFIE || jourDe(s.lu_le) < m.aujourdhui).length : 0;
  return h("footer", { class: "pied" }, j && depliant("src", {}, h("summary", { "data-fk": "src" },
    h("span", {}, "Mis à jour par Lou " + lecture(j.publie_le, m.aujourdhui) + (vieux ? " · " + vieux + (vieux > 1 ? " sources plus anciennes" : " source plus ancienne") : "")), ic("chevron")),
  h("ul", { class: "sources" }, h("li", {}, "Plan de Lou : publié " + lecture(j.publie_le, m.aujourdhui)),
    m.lue_le && h("li", {}, "Récupéré sur cet appareil : " + lecture(m.lue_le, m.aujourdhui)),
    sources.map(s => h("li", {}, s.nom + " : " + (s.lu_le === NON_VERIFIE ? s.lu_le : "dernière lecture " + lecture(s.lu_le, m.aujourdhui)) + periode(s))),
    m.ignores > 0 && h("li", {}, "Ancien format : " + m.ignores + (m.ignores > 1 ? " fichiers laissés de côté" : " fichier laissé de côté")))),
  h("button", { type: "button", class: "doux", "data-fk": "actualiser", onclick: () => ctx.actualiser(true) }, "Actualiser"),
  m.appareil && h("button", { type: "button", class: "doux", "data-fk": "appareil", "aria-haspopup": "dialog", onclick: ctx.appareil }, "Cet appareil"));
}

/* Une activité réalisée sur un autre jour que le prévu reste visible le jour réel,
   sans ajouter une deuxième tâche ou modifier le journal. */
function garminDuJour(ctx) {
  const { m } = ctx, date = m.aujourdhui;
  const ids = new Set(m.vue.jour.filter(t => !t.garmin || t.date === m.vue.ref || sportDe(m, t.id)?.realise?.date === m.vue.ref).map(t => t.id));
  const l = sportSansLigne(m, date, ids).filter(s => s.realise?.date === date);
  return l.length ? h("section", {}, h("h2", {}, "Garmin aujourd’hui"), h("ul", { class: "rangs constats" },
    l.map(s => h("li", {}, h("span", {}, h("strong", {}, s.nom), texteGarmin(infosGarmin(s, date)).map(t => h("small", {}, t))))))) : null;
}

/* L'ordre du document suit l'ordre visuel : une seule suite sur écran étroit, colonne puis colonne sur grand écran. */
export function vueAujourdhui(ctx) {
  const plat = (...x) => x.flat(2).filter(Boolean);
  if (ctx.large) return h("div", {}, h("div", { class: "deux" },
    h("div", {}, plat(ouverture(ctx), depart(ctx), journee(ctx), garminDuJour(ctx))),
    h("div", { class: "cote" }, plat(decider(ctx), attente(ctx), reorganise(ctx), venir(ctx), objectif(ctx), traites(ctx)))), pied(ctx));
  return h("div", { class: "une" }, plat(ouverture(ctx), depart(ctx), decider(ctx), attente(ctx), reorganise(ctx), journee(ctx), garminDuJour(ctx), venir(ctx), objectif(ctx), traites(ctx), pied(ctx)));
}
export function vueVide(v) {
  const r = RUBRIQUES[v];
  return h("div", { class: "vide" }, ic(v), h("h1", { id: "titre", tabindex: "-1" }, r.nom), h("p", {}, "Rubrique pas encore construite. " + r.mot), h("a", { class: "bouton", href: "#aujourdhui" }, "Revenir à Aujourd’hui"));
}
