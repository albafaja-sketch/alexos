/* Fenêtres, avis court et formulaires. */
import { $, h, ic, faits } from "./dom.js";
import { NON_VERIFIE, courte, duree, heureFr, jourSemaine, lecture, longue, plusJours } from "./dates.js";
import { DOMAINES, gestes } from "./format.js";
import { nomDomaine } from "./rubriques.js";
import { nonFait } from "./mots.js";
import { titreLocal, libelleAgent, remplacerIdentites } from "./identites.js";

/* ---------- Avis ---------- */
let minuteur;
export function dire(texte, annuler) {
  clearTimeout(minuteur);
  $("annonce").textContent = texte;
  /* Sous une fenêtre ouverte, l’avis serait caché : elle le reprend si elle a prévu une place. */
  const place = fenetre().open && fenetre().querySelector("[data-avis]");
  if (place) place.textContent = texte;
  const z = $("avis");
  z.replaceChildren(h("span", {}, texte));
  if (annuler) z.append(h("button", { type: "button", class: "lien", onclick: () => { z.hidden = true; annuler(); if (document.activeElement === document.body) ($("journee") || $("titre")).focus({ preventScroll: true }); } }, "Annuler"));
  z.hidden = false;
  const cacher = () => { if (z.matches(":hover, :focus-within")) minuteur = setTimeout(cacher, 2000); else z.hidden = true; };
  minuteur = setTimeout(cacher, annuler ? 8000 : 5000);
}

/* ---------- Fenêtre ---------- */
const fenetre = () => $("fenetre");
export const fermer = () => { if (fenetre().open) fenetre().close(); };
/* Une fenêtre vivante se redessine après une action, sans perdre le focus ni la position. */
let vivante = null;
export function garderVivante(dessiner) { vivante = dessiner; }
export function rafraichirFenetre() {
  const f = fenetre();
  if (!f.open || !vivante) return;
  const haut = f.scrollTop, fk = document.activeElement?.dataset?.fk, avis = f.querySelector("[data-avis]")?.textContent;
  vivante();
  const cible = fk && [...f.querySelectorAll("[data-fk]")].find(e => e.dataset.fk === fk);
  if (cible) cible.focus({ preventScroll: true });
  if (avis) f.querySelector("[data-avis]").textContent = avis;
  f.scrollTop = haut;
}
export function ouvrir(titre, ...contenu) {
  const f = fenetre();
  vivante = null;
  f.replaceChildren(
    h("div", { class: "dlg-tete" }, h("h2", { id: "fenetre-titre", tabindex: "-1" }, titre),
      h("button", { type: "button", class: "doux", "aria-label": "Fermer", onclick: fermer }, ic("fermer"))),
    ...contenu.flat().filter(Boolean));
  if (!f.open) f.showModal();
  f.scrollTop = 0;
  (f.querySelector("[data-debut]") || $("fenetre-titre")).focus();
}
export function preparerFenetre() {
  fenetre().addEventListener("click", ev => {
    if (ev.target !== fenetre()) return;
    const r = fenetre().getBoundingClientRect();
    if (ev.clientY < r.top || ev.clientY > r.bottom || ev.clientX < r.left || ev.clientX > r.right) fermer();
  });
}

export const intro = (...t) => h("p", { class: "intro" }, ...t);
export const champ = (nom, controle) => h("label", { class: "champ" }, h("span", {}, nom), controle);
export const formulaire = (envoi, ...enfants) => h("form", { onsubmit: ev => { ev.preventDefault(); envoi(); } }, ...enfants);
export const valider = nom => h("div", { class: "valider" }, h("button", { type: "submit", class: "bouton" }, nom));
export const second = (nom, onclick) => h("button", { type: "button", class: "bouton second", onclick }, nom);
function texteOk(c) {
  if (c.value.trim()) return true;
  c.setCustomValidity("Écris au moins un mot."); c.reportValidity();
  c.addEventListener("input", () => c.setCustomValidity(""), { once: true });
  return false;
}

/* ---------- Noms des agents ---------- */
/* Rien ne part sans que le texte exact ait été montré, dès qu’un nom y est remplacé.
   place : paragraphe d’état du formulaire. reprendre : rouvre la saisie telle quelle. */
function transmettre(ctx, demande, place, reprendre, choix = [], modifie = false) {
  const { type, cible, complements, message, ancienne } = demande;
  const cle = type === "noter" ? "texte" : "titre", liste = ctx.identites;
  if (!liste) { place.textContent = "Annuaire illisible. Rien ne peut partir avant sa remise en état dans 113."; return; }
  const texte = complements[cle], r = remplacerIdentites(texte, liste, choix);
  if (r.confirmation) {
    const choisir = code => {
      if (!place.isConnected) return;
      const suite = code ? texte.slice(0, r.debut) + code + texte.slice(r.fin) : texte;
      transmettre(ctx, { ...demande, complements: { ...complements, [cle]: suite } }, place, reprendre,
        code ? choix : [...choix, r.cle], modifie || !!code);
    };
    const form = place.closest("form");
    form.oninput = () => place.replaceChildren();
    if (!r.cle) {
      place.textContent = "Plusieurs personnes correspondent. Écris le bon code à la place du nom. " +
        r.confirmation.map(c => c + " pour " + libelleAgent(liste, c)).join(", ");
      return;
    }
    place.replaceChildren("« " + texte.slice(r.debut, r.fin) + " » — Est-ce un agent ? ",
      ...r.confirmation.map(c => second(libelleAgent(liste, c) + " (" + c + ")", () => choisir(c))),
      second("Ce n'est pas un agent", () => choisir(null)));
    return;
  }
  const envoyer = () => {
    const accord = choix.length ? { texte: r.texte, choix } : undefined;
    if (ctx.agir(type, cible, { ...complements, [cle]: r.texte }, message, accord, ancienne)) {
      fermer();
      fenetre().replaceChildren();
    }
  };
  if (!modifie && r.texte === texte) return envoyer();
  const codes = [...new Set(r.texte.match(/\bA\d{2,4}/g))].filter(c => liste.some(x => x.code === c));
  ouvrir("Voici ce qui partira", intro("Un mot de ton texte est aussi un nom de l’annuaire. Son code le remplace, le nom reste sur cet appareil."),
    h("p", { class: "apercu" }, r.texte), h("p", { role: "status", "data-avis": true }),
    faits(codes.map(c => [c, libelleAgent(liste, c)])),
    intro("Ce n’est pas la bonne personne, ou pas une personne ? Reformule."),
    h("div", { class: "valider" },
      h("button", { type: "button", class: "bouton", "data-debut": true, onclick: envoyer }, "Envoyer ce texte"), second("Reformuler", reprendre)));
}
/* Avant toute saisie sur un agent, un annuaire vide se dit : aucun nom ne serait reconnu. */
function alerteAnnuaire(ctx) {
  return ctx.annuaire && ctx.identites?.length === 0 &&
    h("p", { class: "intro alerte" }, "L’annuaire de cet appareil est vide. Aucun nom d’agent ne serait reconnu ni remplacé. Écris seulement son code, comme A07.");
}

/* ---------- Formulaires ---------- */
/* Ces textes partent dans le journal, jamais dans l’espace privé. */
const rappelPrive = ctx => ctx.prive && ctx.prive.etat !== "absent" && intro("Ce texte part dans le journal. N’y écris ni nom, ni numéro, ni tarif, ni soin de l’espace privé.");
export function fenetreReporter(ctx, t) {
  const { aujourdhui, journee } = ctx.m, avance = journee?.date > aujourdhui;
  const demain = plusJours(avance ? journee.date : aujourdhui, 1), alerte = h("p", { class: "intro", role: "status" });
  const c = h("input", { type: "date", required: true, min: demain, value: demain });
  const lundi = plusJours(demain, (8 - jourSemaine(demain)) % 7 || 7);
  const choix = [...new Set([demain, plusJours(demain, 1), plusJours(demain, 2), lundi])];
  const rapides = choix.map(d => h("button", { type: "button", "data-date": d, onclick: () => { c.value = d; maj(); } }, !avance && d === demain ? "Demain" : courte(d)));
  function maj() {
    rapides.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.date === c.value)));
    const apres = t.echeance && c.value > t.echeance;
    alerte.textContent = !t.echeance ? "" : (apres ? "C’est après l’échéance du " : "L’échéance reste le ") + longue(t.echeance) + (apres ? ", qui ne change pas." : ".");
  }
  c.addEventListener("input", maj);
  ouvrir("Reporter à quelle date ?", intro(titreLocal(ctx, t)),
    formulaire(() => { const date = c.value; fermer(); ctx.agir("reporter", t.id, { date }, "Reporté au " + longue(date) + "."); },
      h("div", { class: "rapides" }, rapides), champ("Autre date", c), alerte, valider("Reporter")));
  maj(); rapides[0].focus();
}

export function fenetreAjouter(ctx, saisi = null, ancienne) {
  const auj = ctx.m.aujourdhui;
  const titre = h("input", { type: "text", required: true, maxlength: 90, autocomplete: "off", "data-debut": true, value: saisi?.titre });
  const date = h("input", { type: "date", required: true, min: auj, value: saisi?.date || auj }), place = h("p", { class: "intro attente", role: "status", "data-avis": true });
  const dom = h("select", {}, h("option", { value: "à classer" }, "Lou choisira"),
    DOMAINES.filter(d => d !== "à classer").map(d => h("option", { value: d }, nomDomaine(d))));
  if (saisi) dom.value = saisi.domaine;
  ouvrir("Ajouter", alerteAnnuaire(ctx), rappelPrive(ctx), formulaire(() => {
    if (!texteOk(titre)) return;
    const d = date.value, complements = { titre: titre.value.trim(), date: d, domaine: dom.value };
    transmettre(ctx, { type: "ajouter", ancienne, cible: ancienne?.cible, complements, message: d === auj ? "Ajouté pour aujourd’hui." : "Ajouté au " + longue(d) + "." }, place,
      () => fenetreAjouter(ctx, complements, ancienne));
    if (!titre.isConnected || !fenetre().open) titre.value = "";
  }, champ("Quoi", titre), champ("Quel jour", date), champ("Rubrique", dom), place, valider("Ajouter")));
}

export const SANS_QUESTION = "Lou n’a pas écrit sa question.";
export function fenetreDire(ctx, id, saisi = "", ancienne) {
  const litige = ctx.m.vue.decider.find(c => c.action.id === id);
  const taches = [...ctx.m.vue.jour, ...ctx.m.vue.venir];
  const texte = h("textarea", { required: true, maxlength: 280, rows: 3, autocomplete: "off", placeholder: litige ? null : "Ex. J’ai fait 15 minutes de plus.", "data-debut": true, value: saisi });
  const place = h("p", { class: "intro attente", role: "status", "data-avis": true });
  const apropos = h("select", {}, h("option", { value: "journee" }, "Ma journée en général"), taches.map(t => h("option", { value: t.id }, titreLocal(ctx, t))));
  if (id && id !== "journee") {
    if (!taches.some(t => t.id === id)) apropos.append(h("option", { value: id }, litige ? "La question de Lou" : titreLocal(ctx, id) || "Tâche absente de cette journée"));
    apropos.value = id;
  }
  ouvrir(litige ? "Répondre à Lou" : "Dire à Lou", alerteAnnuaire(ctx), intro(litige ? litige.question || SANS_QUESTION : "Une phrase suffit. Lou la lira à sa prochaine mise à jour."), rappelPrive(ctx), formulaire(() => {
    if (!texteOk(texte)) return;
    const saisie = texte.value.trim(), cible = apropos.value;
    transmettre(ctx, { type: "noter", ancienne, cible, complements: { texte: saisie }, message: "Noté." }, place, () => fenetreDire(ctx, cible, saisie, ancienne));
    if (!texte.isConnected || !fenetre().open) texte.value = "";
  }, champ("Ta note", texte), champ("À propos de", apropos), place, valider("Dire à Lou")));
  texte.setSelectionRange(saisi.length, saisi.length);
}

/* ---------- Détails ---------- */
const STATUTS = { "prévu": "Prévu", "partiel": "En partie", "fait": "Fait", "non vérifié": "Non vérifié", "à replacer": "À replacer" };
export const nomStatut = t => t.statut === "non fait" ? majuscule(nonFait(t)) : STATUTS[t.statut];
const majuscule = s => s[0].toUpperCase() + s.slice(1);
export const seances = e => e.reel.map(s => s.texte + ", " + longue(s.date));
export function bilan(ctx, e) {
  return [
    ["Prévu", (e.date ? longue(e.date) + ", " : "") + duree(e.minutes)],
    ["Réel", e.reel.length ? seances(e) : e.statut === "non fait" ? nomStatut(e) : e.date > ctx.m.aujourdhui ? "À venir" : "Non vérifié"],
    ["Reste", e.reste || "Non vérifié"],
    ["Prochaine action", e.prochaine_action ? e.prochaine_action.texte : "Non vérifié"]
  ];
}
function sourceTexte(ctx, t) {
  const s = ctx.m.journee && ctx.m.journee.sources.find(x => x.nom === t.source), i = t.lu_le || (s && s.lu_le);
  return t.source + (i && i !== NON_VERIFIE ? ", lu " + lecture(i, ctx.m.aujourdhui) : t.source === NON_VERIFIE || t.ajout ? "" : ", non vérifié");
}
function blocRecette(t) {
  const r = t.recette, p = r.portions;
  const bloc = (nom, l, liste = "ul") => l.length ? [h("h3", {}, nom), h(liste, {}, l.map(x => h("li", {}, x)))] : [];
  const parts = [["Ce soir", p.ce_soir], ["Demain midi", p.demain_midi]].map(([n, v]) => [n, v === NON_VERIFIE ? "portions non vérifiées" : v + (v > 1 ? " portions" : " portion")]);
  return h("div", { class: "recette" }, faits(parts),
    bloc("Déjà chez toi", r.stock), bloc("À acheter", r.acheter), bloc("Matériel", r.materiel), bloc("Recette", r.etapes, "ol"));
}

/* plus : faits propres à la rubrique d’origine, montrés en premier. */
export function fenetreDetail(ctx, t, plus = []) {
  const j = ctx.m.journee, g = gestes(t), p = [...plus];
  const etapes = j ? j.objectifs.flatMap(o => o.etapes) : [], tous = j ? [...j.elements, ...j.a_venir] : [];
  const e = etapes.find(x => x.id === t.etape) || etapes.find(x => x.prochaine_action && x.prochaine_action.tache === t.id);
  const rdv = t.depart_pour && tous.find(x => x.id === t.depart_pour), dep = tous.find(x => x.depart_pour === t.id);
  if (t.date !== ctx.m.vue.ref) p.push(["Jour", longue(t.date)]);
  if (t.heure) p.push(["Heure", heureFr(t.heure) + (t.minutes ? ", " + duree(t.minutes) : "")]);
  else if (t.minutes) p.push(["Durée", duree(t.minutes)]);
  if (t.statut !== "prévu") p.push(["État", nomStatut(t)]);
  if (t.echeance) p.push(["Échéance", longue(t.echeance)]);
  if (t.total !== undefined) p.push(["Total", String(t.total)]);
  if (rdv) p.push(["Pour", titreLocal(ctx, rdv)]);
  const lieu = t.lieu || (rdv && rdv.lieu), prendre = t.a_prendre.length ? t.a_prendre : (rdv || dep || t).a_prendre;
  if (lieu) p.push(["Lieu", lieu]);
  if (prendre.length) p.push(["À prendre", prendre.join(", ")]);
  if (t.reel.length) p.push(["Réel", seances(t)]);
  if (t.reste) p.push(["Reste", t.reste]);
  if (t.prochaine_action) p.push(["Prochaine action", t.prochaine_action.texte]);
  if (e && !t.recette) p.push(["Étape", e.titre], ...bilan(ctx, e));
  p.push(["Source", sourceTexte(ctx, t)]);
  const annulable = t.coche || t.inverse || t.report || t.ajout;
  ouvrir(titreLocal(ctx, t),
    g.question && intro("Lou attend ta réponse."),
    t.souplesse === "fixe" && !g.reporter && intro("Horaire fixe. Pour le changer, dis-le à Lou."),
    t.recette && g.cocher && intro("Cocher confirme cette préparation : Lou ajustera les stocks. Dis-lui si tu as changé un ingrédient."),
    t.recette && blocRecette(t), faits(p),
    h("div", { class: "valider" },
      t.domaine === "travail" && ctx.annuaire && ctx.identites && second("Libellé privé", () => fenetreLibelle(ctx, t)),
      g.cocher && second("Fait", () => { fermer(); ctx.cocher(t); }),
      g.reporter && second("Reporter", () => fenetreReporter(ctx, t)),
      second("Dire à Lou", () => fenetreDire(ctx, t.id)),
      g.retirer && !t.ajout && second("Retirer", () => { fermer(); ctx.agir("retirer", t.id, {}, "Retiré."); }),
      annulable && second("Annuler", () => { fermer(); ctx.annuler(annulable); })));
}
export const fenetreBilan = (ctx, e) => ouvrir(e.titre, ["partiel", "non fait"].includes(e.statut) && intro("Lou a adapté la suite."),
  faits([...bilan(ctx, e), ["Source", sourceTexte(ctx, e)]]));

function fenetreLibelle(ctx, t) {
  const avant = ctx.identites.libelles?.get(t.id)?.libelle || "";
  const saisie = h("input", { type: "text", required: true, maxlength: 80, autocomplete: "off", spellcheck: "false", autocorrect: "off", "data-debut": true, value: avant });
  const place = h("p", { class: "intro attente", role: "status" });
  async function garder(texte) {
    try {
      await ctx.annuaire.definir(t.id, texte, avant);
      fermer();
      dire(texte ? "Libellé enregistré sur cet appareil." : "Libellé effacé.");
    } catch { place.textContent = "Rien d’enregistré. Vérifie le texte ou rouvre la tâche."; }
  }
  ouvrir("Libellé privé", intro("Écris l'action, pas le motif."), formulaire(() => garder(saisie.value),
    champ("Sur cet appareil, 80 caractères maximum", saisie), place,
    h("div", { class: "valider" }, valider("Enregistrer").firstChild, avant && second("Effacer le libellé", () => garder(null)))));
}
