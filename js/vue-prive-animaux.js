/* Animaux privé : une carte par chien. À faire, prochaine échéance, dernier soin. Rien n’est calculé, conseillé ni réparti entre deux chiens. */
import { h } from "./dom.js";
import { dernierSoin, echeanceDe, reservesEcheance, reservesSoin } from "./prive.js";
import { depliant } from "./affichage.js";
import { chevron, etiquette, leJour, majuscule, plat, rangOuvrable } from "./vue-commun.js";
import { absent, ancienne, avis, blocContact, details, enBref, INERTE, jourOu, listeContacts, MANQUE, nonVerifie, origine, plis, rangs, suivi } from "./vue-prive.js";

const CERTITUDE = { "confirmée": ["Date confirmée", "d-sport"], "indicative": ["Date indicative", "confirme"], "à confirmer": ["À confirmer", "statut"] };
const STATUT = { "attesté": ["Attesté", "d-sport"], "déclaré": ["Déclaré", "confirme"], "à confirmer": ["À confirmer", "statut"] };
const NATURE = { rappel: "Rappel", achat: "Achat à prévoir", administration: "Administration à prévoir", visite: "Visite" };
/* Chez la personne, acheter vaut administrer. La page ne l’écrit que si la ligne le déclare, pour ce chien. */
const natureSoin = s => s.nature === "achat" ? (s.statut === "déclaré" ? "Achat, administration déclarée" : "Achat, administration à confirmer") : majuscule(s.nature);
const attribue = x => x.chien === null ? "À confirmer" : majuscule(x.attribution) + ", " + x.attribution_selon;
/* Une ligne contredite perd sa couleur et reste à vérifier. */
const tagSur = ([nom, classe], raisons) => raisons.length ? [etiquette(nom, "statut"), etiquette("À vérifier", "confirme")] : etiquette(nom, classe);
const date = (ctx, d) => d ? majuscule(jourOu(ctx, d)) : "Date non reçue, à vérifier";

function ligneEcheance(ctx, nom, { etat, echeance: e, raisons }, douteux, vus) {
  if (!e) return h("div", { class: "ligne-soin" }, plat(h("h4", {}, nom), absent(etat), avis(raisons)));
  return h("div", { class: "ligne-soin" }, plat(h("h4", {}, nom), h("p", { class: "moyen" }, e.titre), h("p", {}, NATURE[e.nature] + ". " + date(ctx, e.date)), avis(raisons),
    h("p", { class: "marques" }, tagSur(CERTITUDE[e.certitude], raisons), (douteux || ancienne(ctx, e)) && nonVerifie()), vus && suivi(ctx, "animaux", e.tache, vus)));
}
function ligneSoin(ctx, { etat, soin: s, raisons }, douteux) {
  if (!s) return h("div", { class: "ligne-soin" }, plat(h("h4", {}, "Dernier soin"), absent(etat), avis(raisons)));
  return h("div", { class: "ligne-soin" }, plat(h("h4", {}, "Dernier soin"), h("p", { class: "moyen" }, s.titre), h("p", {}, (s.date ? majuscule(leJour(ctx, s.date)) : "Date non reçue") + ". " + natureSoin(s)), avis(raisons),
    h("p", { class: "discret" }, "Preuve : " + (s.preuve || MANQUE.toLowerCase()) + ". Attribution " + s.attribution + "."), h("p", { class: "marques" }, tagSur(STATUT[s.statut], raisons), (douteux || ancienne(ctx, s)) && nonVerifie())));
}
const corpsSoin = (ctx, s) => details([["Type", natureSoin(s)], ["Produit", s.produit], ["Dose", s.dose], ["Preuve", s.preuve && majuscule(s.preuve)], ["Acte lu", s.acte_lu || "Aucun acte attesté"], ["Document", s.document], ["Attribution", attribue(s)], origine(ctx, s)]);
const corpsEcheance = (ctx, e, vus) => [details([["Type", NATURE[e.nature]], ["Produit", e.produit], ["Dose", e.dose], ["Motif", e.motif], ["Attribution", attribue(e)], origine(ctx, e)]), suivi(ctx, "animaux", e.tache, vus)];
const quandSoin = (ctx, s) => s.date ? majuscule(leJour(ctx, s.date)) : "Date non reçue";
/* Dans les détails aussi : une date douteuse perd sa couleur, une lecture ancienne ou partielle se dit. */
const marques = (ctx, x, tag, raisons, douteux) => [tagSur(tag, raisons), (douteux || ancienne(ctx, x)) && nonVerifie()];
const marquesSoin = (ctx, s, douteux) => marques(ctx, s, STATUT[s.statut], reservesSoin(s, ctx.m.aujourdhui), douteux), marquesEcheance = (ctx, e, douteux) => marques(ctx, e, CERTITUDE[e.certitude], reservesEcheance(e, ctx.m.aujourdhui), douteux);
const rangSoin = (ctx, s, douteux) => h("li", {}, plat(h("small", {}, quandSoin(ctx, s)), h("strong", {}, s.titre), h("p", { class: "marques" }, plat(marquesSoin(ctx, s, douteux))), avis(reservesSoin(s, ctx.m.aujourdhui)), corpsSoin(ctx, s)));
const rangEcheance = (ctx, e, vus, douteux) => h("li", {}, plat(h("small", {}, date(ctx, e.date)), h("strong", {}, e.titre), h("p", { class: "marques" }, plat(marquesEcheance(ctx, e, douteux))), avis(reservesEcheance(e, ctx.m.aujourdhui)), corpsEcheance(ctx, e, vus)));
const rangSansChien = (id, quand, titre, nature, tags, corps) => rangOuvrable(id, [h("span", {}, h("small", {}, quand), h("strong", {}, titre), h("small", {}, nature), h("span", { class: "marques" }, plat(tags))), h("span")], plat(corps));

function carte(ctx, r, c, douteux, vus) {
  const jour = ctx.m.aujourdhui, faire = echeanceDe(r, c, "priorite", jour), suite = echeanceDe(r, c, "prochaine", jour), meme = faire.echeance && faire.echeance === suite.echeance;
  const montrees = new Set([faire.echeance, suite.echeance]), echeances = r.echeances.filter(e => e.chien === c.id).sort((a, b) => (a.date || "9").localeCompare(b.date || "9")), soins = r.soins.filter(s => s.chien === c.id).sort((a, b) => (b.date || "0").localeCompare(a.date || "0"));
  return h("li", { class: "priorite carte chien" }, plat(h("h3", { class: "nom" }, c.nom),
    ligneEcheance(ctx, meme ? "À faire, prochaine échéance" : "À faire d’abord", meme ? { ...faire, raisons: [...new Set([...faire.raisons, ...suite.raisons])] } : faire, douteux, vus),
    !meme && ligneEcheance(ctx, "Prochaine échéance", suite, douteux, vus), ligneSoin(ctx, dernierSoin(r, c, jour), douteux),
    (soins.length > 0 || echeances.length > 0) && depliant(c.id, { class: "ouvrable" }, chevron(c.id, "Détails et historique", [...echeances].filter(e => !montrees.has(e)).length ? "Autres dates" : ""), h("div", {}, plat(
      echeances.length > 0 && [h("h4", {}, "Échéances"), h("ul", { class: "histoire" }, echeances.map(e => rangEcheance(ctx, e, vus, douteux)))], soins.length > 0 && [h("h4", {}, "Soins"), h("ul", { class: "histoire" }, soins.map(s => rangSoin(ctx, s, douteux)))], h("p", { class: "discret" }, INERTE))))));
}
/* Un achat ou un rappel sans chien reste ici tant que personne n’a dit pour qui. */
function aAttribuer(ctx, r, douteux, vus) {
  const soins = r.soins.filter(s => s.chien === null), echeances = r.echeances.filter(e => e.chien === null);
  return soins.length + echeances.length > 0 && h("section", {}, h("h2", {}, "Pour quel chien ?"), h("p", { class: "discret" }, "La source ne le dit pas. Même un achat déclaré administré n’est attribué à personne."),
    rangs([...echeances.map(e => rangSansChien(e.id, date(ctx, e.date), e.titre, NATURE[e.nature], marquesEcheance(ctx, e, douteux), [avis(reservesEcheance(e, ctx.m.aujourdhui)), corpsEcheance(ctx, e, vus)])), ...soins.map(s => rangSansChien(s.id, quandSoin(ctx, s), s.titre, natureSoin(s), marquesSoin(ctx, s, douteux), [avis(reservesSoin(s, ctx.m.aujourdhui)), corpsSoin(ctx, s)]))]));
}

export function vuePriveeAnimaux(ctx, r, douteux, vus) {
  const veto = r.contacts.find(c => c.id === r.veterinaire.ref), autres = r.contacts.filter(c => c !== veto);
  return {
    essentiel: enBref("Leurs soins", r.chiens.length ? h("ul", { class: "priorites chiens" }, r.chiens.map(c => carte(ctx, r, c, douteux, vus))) : h("p", { class: "rien message" }, "Aucune fiche de chien reçue. À vérifier."), aAttribuer(ctx, r, douteux, vus),
      h("ul", { class: "priorites" }, blocContact(ctx, "Vétérinaire", veto, r.veterinaire.etat, douteux))),
    gauche: [autres.length > 0 && plis("prive-contacts-animaux", "Autres contacts", autres.length, false, [listeContacts(ctx, autres, douteux)])],
    droite: []
  };
}
