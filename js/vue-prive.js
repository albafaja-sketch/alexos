/* Cadre commun des rubriques privées : verrou, lecture et ouverture d’une enveloppe. Puis le suivi neutre du journal, inchangé.
   Aucun geste d’ici ne porte de donnée privée : seule une tâche v3, retrouvée par son id, garde sa coche. */
import { $, faits, h } from "./dom.js";
import { jourDe, lecture } from "./dates.js";
import { depliant } from "./affichage.js";
import { champ, dire, fermer, formulaire, intro, ouvrir, valider } from "./fenetres.js";
import { lireFichierEnveloppe, RefusPrive } from "./enveloppe.js";
import { doutes } from "./prive.js";
import { PROFIL } from "./profil.js";
import { bouton, chevron, etiquette, jourDit, leJour, lignesLiees, majuscule, plat, tacheDe } from "./vue-commun.js";

export const MANQUE = "Non reçu, à vérifier";
export const INERTE = PROFIL.mots.inerte;
export const nonVerifie = () => etiquette("Non vérifié", "statut");
/* « aujourd’hui à 7 h 10 », avec l’année si elle diffère. */
export const lu = (ctx, i) => lecture(i, ctx.m.aujourdhui) + (jourDe(i).slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) ? ", en " + jourDe(i).slice(0, 4) : "");
export const doutesDe = (ctx, r) => doutes(r, ctx.m.aujourdhui, ctx.m.maintenant);
/* Une ligne lue un autre jour que l’écran n’est plus vérifiée, même dans un relevé du jour. */
export const ancienne = (ctx, x) => jourDe(x.lu_le) !== ctx.m.aujourdhui;
export const jourOu = (ctx, d) => d ? jourDit(ctx, d) : null;
export const leJourOu = (ctx, d) => d ? leJour(ctx, d).slice(3) : MANQUE;
export const avis = l => l.map(t => h("p", { class: "avis-prive" }, t));
export const origine = (ctx, x) => ["Source", x.source + ", lu " + lu(ctx, x.lu_le)];
export const absent = etat => h("p", { class: "moyen" }, etat === "aucun" ? "Aucun, selon la source" : MANQUE);

/* Bloc du haut : un nom, puis ce que la source en dit. */
export const bloc = (nom, ...corps) => h("li", { class: "priorite carte" }, plat(h("h3", {}, nom), corps));
export const plis = (cle, nom, etat, ouvert, contenu) => contenu.some(Boolean) && depliant(cle, { class: "plis", ouvert }, chevron(cle, nom, String(etat ?? "")), h("div", {}, plat(contenu)));
export const rangs = l => h("ul", { class: "rangs seances" }, l);

/* La tâche v3 liée, si elle existe et si elle est bien de cette rubrique. */
export function suivi(ctx, domaine, id, vus) {
  const t = tacheDe(ctx, id);
  return t?.domaine === domaine ? [lignesLiees(ctx, [t], vus), h("p", { class: "discret" }, "Cocher met seulement ton suivi à jour. Rien n’est envoyé, commandé ni confirmé.")] : null;
}

/* ---------- Contacts ---------- */
const STATUTS = { "vérifié": "Vérifié à la lecture", "à vérifier": "À vérifier", "non reçu": "Non reçu" };
/* Un contact sans numéro ni adresse n’est pas vérifié, quoi qu’en dise la source. */
const verifie = c => c.statut === "vérifié" && !c.canal?.valeur ? "à vérifier" : c.statut;
export const etatContact = (ctx, c, douteux) => h("p", { class: "marques" }, etiquette(STATUTS[verifie(c)], verifie(c) === "vérifié" ? "d-sport" : "statut"), (douteux || ancienne(ctx, c)) && nonVerifie());
export const canalDit = c => !c.canal || c.canal.valeur === null ? (c.canal ? majuscule(c.canal.type) + " : non reçu, à vérifier" : "Canal " + MANQUE.toLowerCase()) : majuscule(c.canal.type) + " : " + c.canal.valeur;
export const blocContact = (ctx, nom, c, etat, douteux) => bloc(nom, c ? [h("p", { class: "moyen" }, c.nom), h("p", { class: "canal" }, canalDit(c)), h("p", { class: "discret" }, c.categorie + ", lu " + lu(ctx, c.lu_le) + ". Aucun appel ne part d’ici."), etatContact(ctx, c, douteux)] : absent(etat));
export const listeContacts = (ctx, l, douteux) => l.length ? h("ul", { class: "rangs constats contacts" }, l.map(c => h("li", {}, h("span", {}, h("small", {}, c.categorie), h("strong", {}, c.nom), h("span", {}, canalDit(c)), h("small", {}, "Lu " + lu(ctx, c.lu_le) + ", " + c.source)), etatContact(ctx, c, douteux)))) : h("p", { class: "rien" }, "Aucun contact reçu.");
export const nomContact = (l, id) => l.find(c => c.id === id)?.nom || MANQUE;

/* ---------- Verrou et import ---------- */
/* Le mot de passe quitte la fenêtre dès l’envoi, un refus ou la fermeture. La page ne le garde pas. */
function saisie(ctx, titre, texte, avecFichier) {
  const fichier = avecFichier && h("input", { type: "file", accept: ".json,application/json", required: true, "data-debut": true });
  /* Un vrai couple identifiant/mot de passe permet à Mots de passe (iOS) de proposer la fiche « coffre ».
     Cet identifiant public est un repère de remplissage, pas un compte GitHub ni une clé de chiffrement. */
  const compte = h("input", { type: "text", id: "coffre-identifiant", name: "coffre-username", value: "coffre", required: true, autocomplete: "username", autocapitalize: "none", autocorrect: "off", spellcheck: "false" });
  const secret = h("input", { type: "password", id: "coffre-mot-de-passe", name: "coffre-password", required: true, autocomplete: "current-password", autocapitalize: "none", autocorrect: "off", spellcheck: "false", maxlength: 200, "data-debut": !avecFichier }), place = h("p", { class: "intro attente", role: "status", "data-avis": true });
  const oublier = () => { secret.value = ""; compte.value = "coffre"; if (fichier) fichier.value = ""; };
  let encours = false;
  /* « close » arrive en retard : celui de la fenêtre précédente ne doit pas vider cette saisie. */
  const w = $("fenetre"), ici = () => w.open && place.isConnected;
  const quitter = () => { if (ici()) return; w.removeEventListener("close", quitter); document.removeEventListener("visibilitychange", cacher); removeEventListener("pagehide", oublier); oublier(); if (encours) ctx.prive.interrompre(); };
  /* Page cachée : la phrase s’efface. Le fichier choisi reste, il est chiffré et l’iPhone peut cacher la page pour le choisir. */
  const cacher = () => { if (document.visibilityState !== "visible") secret.value = ""; };
  w.addEventListener("close", quitter); document.addEventListener("visibilitychange", cacher); addEventListener("pagehide", oublier);
  ouvrir(titre, intro(texte), formulaire(async () => {
    if (encours) return;
    /* Évite de traiter une autre fiche Mots de passe, notamment la connexion GitHub. */
    if (compte.value !== "coffre") { oublier(); place.textContent = "Choisis la fiche « coffre » dans Mots de passe, ou saisis la phrase manuellement."; secret.focus(); return; }
    encours = true;
    const phrase = secret.value, avant = ctx.prive.etat, f = fichier && fichier.files[0];
    secret.value = ""; place.textContent = "Ouverture…";
    try {
      if (avecFichier) await ctx.prive.recevoir(lireFichierEnveloppe(f), phrase); else await ctx.prive.deverrouiller(phrase);
      encours = false;
      if (!ici()) { ctx.prive.verrouiller(); return; }
      fermer(); w.replaceChildren(); dire(PROFIL.mots.ouvert);
    } catch (e) { oublier(); place.textContent = (e instanceof RefusPrive ? e.message : "Ouverture impossible.") + (ctx.prive.etat !== avant || ["Recommence", "confirmé"].some(x => e.message.includes(x)) ? "" : " Rien n’a changé."); }
    encours = false;
  }, fichier && champ("Fichier .json chiffré", fichier), champ("Identifiant Mots de passe", compte), champ("Mot de passe", secret), place, valider("Ouvrir")));
}
export const fenetreImportPrive = ctx => saisie(ctx, PROFIL.mots.ouvrir, PROFIL.mots.choisir, true);
export const fenetreDeverrouiller = ctx => saisie(ctx, "Déverrouiller", "Choisis la fiche « coffre » dans Mots de passe, puis Ouvrir. La phrase déchiffre l’instantané en mémoire ; AlexOS ne la garde pas.", false);

const NOMS = { finances: "Virement, découvert, échéance et disponible", administratif: "Contacts, contrats et garanties", animaux: "Soins et rappels des chiens" };
/* Ce que la dernière lecture du dépôt permet de dire, sans rien promettre de plus. */
const DEPOT = {
  "absent": "Aucun coffre dans le dépôt privé. L’ordinateur ne l’a peut-être pas encore déposé.",
  "hors-ligne": "Dépôt injoignable.", "limite": "GitHub demande une pause.",
  "accès": "GitHub refuse la clé de cet appareil. Rien n’a été lu.", "droits": "La clé de cet appareil ne permet pas de lire le coffre.", "introuvable": "Dépôt introuvable avec cette clé. Rien n’a été lu.",
  "public": "Le dépôt n’est plus privé. Le coffre n’a pas été lu. À vérifier tout de suite.", "renommé": "Le dépôt a changé de nom ou de propriétaire. Le coffre n’a pas été lu.", "branche": "La branche principale du dépôt a changé. Le coffre n’a pas été lu.",
  "forme": "Le fichier du dépôt n’est pas un coffre valable. Il a été refusé.", "erreur": "Réponse inattendue du dépôt. Rien n’a été gardé."
};
export function etatDepot(ctx) {
  const t = ctx.transport, p = ctx.prive;
  if (!t) return null;
  const { statut, verifie_le, recu_le } = t.etat, a = i => i ? lu(ctx, i) : "";
  const efface = statut === "présent" && p.etat === "absent", duFichier = p.origine === "fichier";
  const dit = efface ? "Coffre effacé de la mémoire. Actualiser le relit dans le dépôt privé." : statut === "jamais" ? (t.occupe ? "Lecture du dépôt privé…" : "Dépôt privé pas encore lu.")
    : statut === "présent" ? "Coffre chiffré reçu du dépôt privé, lu " + a(verifie_le) + "."
    : DEPOT[statut] + (verifie_le ? " Vérifié " + a(verifie_le) + "." : "") + (recu_le && p.origine === "depot" ? " Dernier coffre reçu " + a(recu_le) + ", peut-être dépassé." : "");
  const suite = p.etat === "ouvert" ? "Contenu produit " + a(p.genere_le) + (p.origine === "fichier" ? ", ouvert depuis un fichier." : ".") : p.etat === "verrouillé" ? (duFichier ? "Le fichier choisi est verrouillé. Sa date" : "Sa date") + " se lit après déverrouillage." : null;
  return [h("p", { class: "discret", "data-depot": statut }, dit + (suite ? " " + suite : "")),
    p.attente && duFichier && h("p", { class: "avis-prive" }, "Un autre coffre est arrivé du dépôt. Le fichier choisi reste en place."),
    p.attente && duFichier && h("div", { class: "valider" }, bouton("Prendre celui du dépôt", "prive-depot", () => p.prendreDepot()))];
}
const importer = ctx => bouton(PROFIL.mots.ouvrir, "prive-importer", () => fenetreImportPrive(ctx));
export function bandeauFerme(ctx, cle) {
  const p = ctx.prive, etat = p.etat, indice = ctx.indice;
  return h("section", { class: "releve verre" }, plat(
    h("h2", {}, etat === "verrouillé" ? "Espace privé verrouillé" : etat === "ouvert" ? NOMS[cle] + " : non reçus" : "Espace privé non reçu"),
    h("p", {}, etat === "verrouillé" ? "Le contenu est chiffré. Il s’ouvre avec le mot de passe."
      : etat === "ouvert" ? "L’instantané ouvert ne contient pas cette rubrique. À vérifier avec Lou." : NOMS[cle] + " : non reçus, à vérifier. Seul le suivi neutre du journal est affiché."),
    etatDepot(ctx),
    etat === "verrouillé" && indice && h("p", { class: "avis-prive" }, indice),
    h("div", { class: "valider" }, plat(etat === "verrouillé" && bouton("Déverrouiller", "prive-ouvrir", () => fenetreDeverrouiller(ctx)), etat === "ouvert" && bouton("Verrouiller", "prive-verrouiller", () => p.verrouiller()), importer(ctx), etat === "verrouillé" && bouton("Effacer", "prive-effacer", () => p.effacer())))));
}
export const gestesOuvert = ctx => h("div", { class: "valider" }, bouton("Verrouiller", "prive-verrouiller", () => ctx.prive.verrouiller()), importer(ctx));
function bandeauOuvert(ctx, r, d) {
  return h("section", { class: "releve verre" }, plat(
    h("p", { class: "marques" }, etiquette(PROFIL.mots.marque, "statut"), etiquette(r.etat === "complet" ? "Lecture complète" : "Lecture partielle", r.etat === "complet" ? "d-sport" : "statut"), d.length > 0 && nonVerifie()),
    h("h2", {}, "Lu " + lu(ctx, r.lu_le)), h("p", {}, "Source : " + r.source + "."), avis(d), etatDepot(ctx),
    gestesOuvert(ctx)));
}

/* Le lecteur v3 d’origine dit « Soin fait » sur une simple facture vétérinaire. Ici, le journal ne confirme aucun soin :
   ses mots et sa couleur sont remplacés à l’affichage, sans toucher aux données ni à la vue d’origine. */
export const PRUDENCE = "Journal, à vérifier. Ne vaut pas soin attesté.";
function temperer(neutre) {
  const fiches = neutre.querySelector(".fiches-animaux");
  if (!fiches) return;
  fiches.before(h("p", { class: "avis-prive" }, PRUDENCE));
  for (const t of fiches.querySelectorAll(".histoire .tag.d-sport")) t.replaceWith(etiquette("Journal, à vérifier", "statut"));
  for (const l of fiches.querySelectorAll(".ligne-cle > span")) l.textContent = "Dernier soin noté au journal, à vérifier";
}

/* Compose l’écran : l’essentiel privé, la lecture, les détails repliés, puis le suivi du journal tel que sa vue le dessine. */
export function avecPrive(cle, vueNeutre, vuePrivee) {
  return (ctx, reste) => {
    const neutre = vueNeutre(ctx, reste);
    if (!ctx.prive) return neutre;
    neutre.classList.add("prive");
    if (cle === "animaux") temperer(neutre);
    const haut = [...neutre.querySelectorAll(":scope > .ouverture, :scope > .avertir")], r = ctx.prive.rubrique(cle);
    /* Une rubrique absente du journal est normale ici : l’espace privé la remplace. Une rubrique abîmée reste signalée. */
    const recue = ctx.m.journee?.rubriques[cle], abimee = ctx.m.alertes.some(a => a === "Rubrique illisible : " + cle + "." || a === "Rubriques illisibles.");
    if (ctx.m.journee && !recue && !abimee) for (const e of neutre.querySelectorAll(":scope > .message")) e.remove();
    if (!r) { haut.at(-1).after(bandeauFerme(ctx, cle)); return neutre; }
    const pied = neutre.querySelector(":scope > .pied"), journal = [...neutre.children].filter(e => !haut.includes(e) && e !== pied);
    const d = doutesDe(ctx, r), vus = new Map(), v = vuePrivee(ctx, r, d.length > 0, vus);
    const details = ctx.large && v.droite.some(Boolean) ? h("div", { class: "deux" }, h("div", {}, plat(v.gauche)), h("div", { class: "cote" }, plat(v.droite))) : [v.gauche, v.droite];
    const devant = plat(haut, v.essentiel, bandeauOuvert(ctx, r, d), details);
    /* Un titre et une clé de focus ne servent qu’une fois par écran. */
    const cles = new Set(devant.flatMap(e => [e, ...e.querySelectorAll("[data-fk]")].map(x => x.dataset.fk)));
    for (const e of journal) for (const x of [e, ...e.querySelectorAll("*")]) { if (x.id === "journee") x.removeAttribute("id"); if (x.dataset.fk && cles.has(x.dataset.fk)) x.dataset.fk += "@journal"; }
    const ouvertes = [...ctx.m.vue.taches.values()].filter(t => t.domaine === cle && t.statut !== "fait").length;
    neutre.replaceChildren(...plat(devant, journal.length > 0 && plis("prive-journal-" + cle, "Suivi du journal", ouvertes ? ouvertes + " à faire" : "", abimee, [h("div", { class: "journal" }, journal)]), pied));
    return neutre;
  };
}
export const enBref = (nom, ...corps) => h("section", { class: "essentiel" }, h("h2", { id: "journee", tabindex: "-1", class: "vh" }, nom), corps);
export const details = lignes => faits(lignes.map(([nom, v]) => [nom, v ?? MANQUE]));
