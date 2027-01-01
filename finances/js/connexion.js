/* Écrans fermés : connexion au dépôt privé, mot de passe, fichier de secours. Construits en DOM, sans texte injecté. */
import { refusSaisie } from "./appareil.js";
import { ecartJours, jourParis } from "./dates.js";
import { jma } from "./format.js";
import { clientGithub, verifierDepot } from "./github.js";
import { lireFichierEnveloppe, RefusPrive } from "./enveloppe.js";

export const MESSAGES = {
  "hors-ligne": "GitHub est injoignable. Réessaie quand tu as du réseau.", "limite": "GitHub demande une pause. Réessaie dans quelques minutes.",
  "accès": "GitHub refuse cette clé. Elle est peut-être expirée ou révoquée.", "introuvable": "Dépôt introuvable avec cette clé.",
  "droits": "La clé ne permet pas de lire ce dépôt. Donne-lui le droit « Contents » en lecture.", "public": "Ce dépôt est public. Seul un dépôt privé est accepté.",
  "renommé": "Ce dépôt a changé de nom ou de propriétaire.", "branche": "La branche principale du dépôt a changé. Reconnecte cet appareil.",
  "absent": "Le fichier de Finances n’a pas encore été déposé.", "forme": "Le fichier déposé n’est pas un coffre valide.", "écriture": "Ce dépôt est archivé ou fermé.", "erreur": "GitHub a répondu de façon inattendue."
};
const h = (nom, attributs = {}, ...enfants) => {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attributs)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, "") : v !== false && v != null && e.setAttribute(k, v);
  e.append(...enfants.filter(x => x || x === 0));
  return e;
};
const champ = (nom, plus) => [h("label", { for: "f-" + nom }, plus.titre), h("input", { id: "f-" + nom, name: nom, required: true, autocapitalize: "none", autocorrect: "off", spellcheck: "false", ...plus.a })];
const porte = (titre, texte, ...reste) => h("div", { class: "porte" }, h("img", { src: "icones/icone.svg", alt: "" }), h("h1", { id: "titre", tabindex: "-1" }, titre), texte && h("div", { class: "pt mt8" }, texte), ...reste);
const dit = e => e.message.replace(/\.*$/, ".");
const lien = (t, f) => h("button", { type: "button", class: "lien", onclick: f }, t);

function choisirFichier(coffre, etat) {
  const i = h("input", { type: "file", accept: ".json,application/json", hidden: true });
  i.onchange = async () => { try { coffre.choisir(await lireFichierEnveloppe(i.files[0])); } catch (e) { etat.textContent = e instanceof RefusPrive ? dit(e) : "Fichier illisible."; } };
  return [i, lien("Ouvrir un fichier chiffré", () => i.click())];
}
export const rappel = (date, auj) => { const n = date ? ecartJours(auj, date) : 99; return n < 0 ? "La clé de cet appareil a expiré." : n <= 7 ? `La clé de cet appareil expire le ${jma(date)}.` : ""; };

export function ecranConnexion({ appareil, reseau, coffre, recharger, souci }) {
  const etat = h("div", { class: "etat", role: "status" }, souci || ""), bouton = h("button", { class: "bouton" }, "Connecter cet appareil");
  const f = h("form", { autocomplete: "off" }, ...champ("proprietaire", { titre: "Propriétaire du dépôt" }), ...champ("depot", { titre: "Nom du dépôt privé" }),
    ...champ("cle", { titre: "Clé GitHub en lecture seule, limitée à ce dépôt", a: { type: "password", autocomplete: "off" } }), bouton, etat);
  f.addEventListener("submit", async ev => {
    ev.preventDefault();
    const s = { proprietaire: f.proprietaire.value.trim(), depot: f.depot.value.trim(), prenom: "Finances", cle: f.cle.value.trim() }, refus = refusSaisie(s);
    if (refus) { etat.textContent = refus; f.cle.value = ""; return; }
    bouton.disabled = true; etat.textContent = "Vérification…";
    try {
      const v = await verifierDepot(clientGithub({ lireCle: async () => s.cle, reseau }), s);
      await appareil.enregistrer({ ...s, branche: v.branche, expiration: v.expiration || null });
      f.cle.value = ""; recharger();
    } catch (e) { etat.textContent = MESSAGES[e.genre] || "La connexion n’a pas pu être enregistrée."; } finally { s.cle = ""; bouton.disabled = false; }
  });
  return porte("Finances", "Connecte cet appareil au dépôt privé où sont déposées tes données chiffrées.", appareil.permis() ? f : h("div", { class: "etat" }, "Page non protégée : aucune clé ne peut être enregistrée ici."), ...choisirFichier(coffre, etat));
}

export function ecranVerrou({ coffre, transport, connexion, auj, actualiser, deconnecter }) {
  const etat = h("div", { class: "etat", role: "status" }), statut = transport?.etat.statut, autres = [...choisirFichier(coffre, etat), connexion && lien("Déconnecter cet appareil", deconnecter)];
  etat.textContent = statut && !["présent", "jamais"].includes(statut) ? MESSAGES[statut] || MESSAGES.erreur : rappel(connexion?.expiration, auj);
  if (!coffre.present) return porte("Finances", transport?.occupe ? "Lecture du dépôt privé…" : "Aucune donnée reçue.", connexion && h("button", { class: "bouton", onclick: actualiser, disabled: !!transport?.occupe }, "Actualiser"), etat, ...autres);
  const bouton = h("button", { class: "bouton" }, "Ouvrir"), f = h("form", {}, h("input", { type: "text", name: "username", value: "Finances", autocomplete: "username", hidden: true, readonly: true }), ...champ("phrase", { titre: "Mot de passe du coffre", a: { type: "password", autocomplete: "current-password" } }), bouton, etat);
  f.addEventListener("submit", async ev => {
    ev.preventDefault();
    const phrase = f.phrase.value;
    f.phrase.value = ""; bouton.disabled = true; etat.textContent = "Ouverture…";
    try { await coffre.deverrouiller(phrase); } catch (e) { etat.textContent = e instanceof RefusPrive ? dit(e) : "Ouverture impossible."; f.phrase.focus(); } finally { bouton.disabled = false; }
  });
  return porte("Finances", "Tes données sont chiffrées. Elles se ferment après 5 minutes sans geste.", f, ...autres);
}
