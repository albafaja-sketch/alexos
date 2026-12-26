/* Écrans de connexion : accueil, formulaire, état de l'appareil, déconnexion. */
import { $, h, ic, faits } from "./dom.js";
import { dateValide, ecartJours, jourParis, longue } from "./dates.js";
import { champ, dire, fermer, formulaire, intro, ouvrir, preparerFenetre, second, valider } from "./fenetres.js";
import { refusSaisie } from "./appareil.js";
import { clientGithub, verifierDepot } from "./github.js";
import { actionsEnReste } from "./coffre.js";

/* Un coffre local par dépôt. Le point est réservé au séparateur des clés de stockage. */
export const espaceDepot = c => "github-" + `${c.proprietaire}/${c.depot}`.toLowerCase().replaceAll(".", "%2E");

export function conseillerInstallation(agent, autonome) {
  return !autonome && /iPhone.*Version\/.*Safari\//.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(agent);
}

export function rappelExpiration(date, aujourdhui) {
  if (!date) return null;
  const n = ecartJours(aujourdhui, date);
  return n < 0 ? "La clé de cet appareil a expiré le " + longue(date) + "." : n > 7 ? null
    : "La clé de cet appareil expire " + (n === 0 ? "aujourd’hui" : n === 1 ? "demain" : "dans " + n + " jours") + ". Pense à la remplacer.";
}

const ECHECS = {
  "hors-ligne": "GitHub est injoignable. Vérifie la connexion, puis réessaie.",
  "accès": "GitHub refuse cette clé. Elle est peut-être expirée, révoquée ou mal copiée.",
  "introuvable": "Dépôt introuvable. Vérifie les deux noms, et que la clé a bien été créée pour ce dépôt.",
  "droits": "La clé ne permet pas de lire ce dépôt. Donne-lui le droit « Contents » en lecture et écriture.",
  "écriture": "Ce dépôt est en lecture seule : la page ne pourrait rien envoyer.",
  "public": "Ce dépôt est public. La page n’accepte qu’un dépôt privé.",
  "renommé": "Ce dépôt a changé de nom ou de propriétaire. Saisis ses noms actuels.",
  "limite": "GitHub demande une pause. Réessaie dans quelques minutes.",
  "erreur": "GitHub a répondu de façon inattendue. Rien n’est enregistré."
};
const NON_SUR = "Cette page n’est pas ouverte en HTTPS : aucune clé ne peut être enregistrée ici.";

/* fixe : connexion actuelle quand on ne fait que remplacer la clé. */
export function fenetreConnexion({ appareil, reseau, horloge, recharger }, fixe = null) {
  if (!appareil.permis()) return ouvrir("Connecter cet appareil", intro(NON_SUR));
  const texte = (nom, plus) => h("input", { type: "text", required: true, name: nom, value: fixe ? fixe[nom] : "", autocomplete: "off", autocapitalize: "none", autocorrect: "off", spellcheck: "false", ...plus });
  const proprietaire = texte("proprietaire", { autocomplete: "username", readonly: !!fixe, "data-debut": !fixe });
  const depot = texte("depot", { readonly: !!fixe });
  const prenom = texte("prenom", { autocapitalize: "words", maxlength: 30 });
  const cle = h("input", { type: "password", required: true, name: "cle", autocomplete: fixe ? "new-password" : "current-password", autocapitalize: "none", spellcheck: "false", "data-debut": !!fixe });
  const fin = h("input", { type: "date", min: jourParis(horloge()) });
  const etat = h("p", { class: "intro attente", role: "status" }), pied = valider("Vérifier et connecter"), bouton = pied.firstChild;
  let occupe = false, fermee = false;
  async function envoyer() {
    if (occupe) return;
    const s = { proprietaire: proprietaire.value.trim(), depot: depot.value.trim(), prenom: prenom.value.trim(), cle: cle.value.trim() };
    const refus = refusSaisie(s);
    if (refus) { etat.textContent = refus; cle.value = ""; return; }
    occupe = bouton.disabled = true; etat.textContent = "Vérification auprès de GitHub…";
    try {
      const v = await verifierDepot(clientGithub({ lireCle: async () => s.cle, reseau }), s);
      if (fermee) return;
      await appareil.enregistrer({ ...s, branche: v.branche, expiration: v.expiration || (dateValide(fin.value) ? fin.value : null) });
      cle.value = "";
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      recharger();
    } catch (e) {
      etat.textContent = ECHECS[e.genre] || "La connexion n’a pas pu être enregistrée sur cet appareil.";
      if (e.genre === "accès") cle.value = "";
    } finally { s.cle = ""; occupe = bouton.disabled = false; }
  }
  ouvrir(fixe ? "Remplacer la clé" : "Connecter cet appareil",
    intro("Utilise une clé GitHub à portée fine, limitée à ce seul dépôt privé, avec une date d’expiration. Elle reste chiffrée sur cet appareil."),
    formulaire(envoyer, champ("Propriétaire du dépôt", proprietaire), champ("Nom du dépôt", depot), champ("Ton prénom, pour signer tes actions", prenom),
      champ("Clé", cle), champ("Expiration de la clé, facultatif", fin), etat, pied));
  $("fenetre").addEventListener("close", () => { fermee = true; cle.value = ""; }, { once: true });
}

export function montrerAccueil(outils) {
  preparerFenetre();
  for (const z of [$("barre"), $("lateral"), document.querySelector(".haut-actions")]) z.hidden = true;
  const n = actionsEnReste();
  $("vue").replaceChildren(h("div", { class: "vide" }, ic("aujourdhui"), h("h1", { id: "titre", tabindex: "-1" }, "Aucun dépôt connecté"),
    h("p", {}, outils.souci || "Connecte cet appareil pour recevoir les journées de Lou, ou regarde la démonstration, avec des données fictives."),
    conseillerInstallation(navigator.userAgent, navigator.standalone || matchMedia("(display-mode: standalone)").matches) &&
      h("p", {}, "Sur iPhone, ajoute d’abord cette page à l’écran d’accueil, puis ouvre-la depuis son icône pour te connecter."),
    n > 0 && h("p", { class: "attente" }, (n > 1 ? n + " actions non envoyées sont gardées" : "Une action non envoyée est gardée") + " sur cet appareil. Connecte de nouveau le même dépôt pour les retrouver."),
    h("div", { class: "valider" }, h("button", { type: "button", class: "bouton", onclick: () => fenetreConnexion(outils) }, "Connecter cet appareil"),
      second("Voir la démonstration", outils.demo))));
  document.title = "AlexOS";
}

export function fenetreAppareil(ctx, outils) {
  const { c, demo } = outils;
  ouvrir("Cet appareil", faits([["Dépôt", c.proprietaire + "/" + c.depot], ["Signature", c.prenom],
    ["Clé", "Chiffrée sur cet appareil"], ["Expiration", c.expiration ? longue(c.expiration) + " " + c.expiration.slice(0, 4) : "Non indiquée"]]),
  h("div", { class: "valider" }, second("Remplacer la clé", () => fenetreConnexion(outils, c)), second("Voir la démonstration", demo),
    second("Déconnecter cet appareil", () => fenetreDeconnexion(ctx, outils))));
}

function fenetreDeconnexion(ctx, { appareil, archives, recharger }) {
  const n = ctx.nonEnvoyees(), reste = n > 1 ? n + " actions non envoyées" : "une action non envoyée";
  async function deconnecter(tout) {
    try {
      if (tout) { await ctx.annuaire?.effacer(); await ctx.effacerCopie(); await archives.effacer(); }
      await appareil.oublier();
    }
    catch { dire("La déconnexion n’est pas complète. Réessaie."); return; }
    fermer(); recharger();
  }
  ouvrir("Déconnecter cet appareil",
    intro("La clé sera effacée d’ici. Elle reste valable chez GitHub : révoque-la là-bas si tu as un doute."),
    n > 0 && h("p", { class: "intro attente" }, "Attention, il reste " + reste + ". Lou ne " + (n > 1 ? "les a pas reçues." : "l’a pas reçue.")),
    h("div", { class: "valider" }, second("Déconnecter et garder la copie", () => deconnecter(false)),
      second("Déconnecter et tout effacer" + (n > 0 ? ", même " + reste : ""), () => deconnecter(true))));
}
