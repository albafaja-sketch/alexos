/* Administratif privé : quoi faire, qui appeler, prochaine échéance. Le reste est replié. */
import { h } from "./dom.js";
import { etatContrat } from "./prive.js";
import { montantFr } from "./finances.js";
import { etiquette, leJour, majuscule, plat, rangOuvrable } from "./vue-commun.js";
import { absent, ancienne, avis, bloc, blocContact, details, enBref, INERTE, jourOu, leJourOu, listeContacts, MANQUE, nomContact, nonVerifie, origine, plis, rangs, suivi } from "./vue-prive.js";

const CLASSES = { actif: "d-sport", "à confirmer": "confirme", "expiré": "statut" };
const tagContrat = g => etiquette(majuscule(g), CLASSES[g]);
const nomGenre = g => g === "SAV" ? g : majuscule(g);
const par = cle => (a, b) => (a[cle] || "9").localeCompare(b[cle] || "9");
function quand(ctx, d) { return !d ? "Date non reçue, à vérifier" : (d < ctx.m.aujourdhui ? "Date passée, " + leJour(ctx, d) : majuscule(jourOu(ctx, d))); }
const tarifDit = t => t && montantFr(t.montant) + ", " + (t.rythme || "rythme non reçu");

function blocFaire(ctx, r, douteux, vus) {
  const { etat, ref } = r.priorites.faire, d = r.demarches.find(x => x.id === ref);
  if (!d) return bloc("À faire d’abord", absent(etat));
  return bloc("À faire d’abord", h("p", { class: "cle-prive" }, d.titre), h("p", {}, quand(ctx, d.date)), d.motif && h("p", { class: "discret" }, d.motif), avis(d.statut === "terminé" ? ["Source incohérente : cette démarche est dite terminée."] : []),
    h("p", { class: "marques" }, etiquette(majuscule(d.statut), d.statut === "terminé" ? "statut" : "confirme"), (douteux || ancienne(ctx, d)) && nonVerifie()), suivi(ctx, "administratif", d.tache, vus));
}
function blocEcheance(ctx, r, douteux) {
  const { etat, ref } = r.priorites.echeance, c = r.contrats.find(x => x.id === ref);
  if (!c) return bloc("Prochaine échéance", absent(etat));
  const e = etatContrat(c, ctx.m.aujourdhui);
  return bloc(c.echeance && c.echeance >= ctx.m.aujourdhui ? "Prochaine échéance" : "Échéance à vérifier", h("p", { class: "moyen" }, c.titre), h("p", {}, nomGenre(c.genre) + ". " + quand(ctx, c.echeance)), avis(e.raisons),
    h("p", { class: "marques" }, tagContrat(e.groupe), (douteux || ancienne(ctx, c)) && nonVerifie()));
}
function rangContrat(ctx, r, { c, e }, douteux, vus) {
  return rangOuvrable(c.id, [h("span", {}, h("small", {}, nomGenre(c.genre)), h("strong", {}, c.titre), h("small", {}, c.echeance ? "Échéance : " + quand(ctx, c.echeance).replace(/^./, x => x.toLowerCase()) : "Échéance non reçue"), h("span", { class: "marques" }, tagContrat(e.groupe), (douteux || ancienne(ctx, c)) && nonVerifie())), h("span")], plat(
    avis(e.raisons),
    details([["État lu", majuscule(c.statut)], ["Renouvellement", c.renouvellement === "non reçu" ? null : majuscule(c.renouvellement)], ["Numéro", c.numero], ["Fournisseur", c.fournisseur], ["Début", leJourOu(ctx, c.debut)], ["Échéance", leJourOu(ctx, c.echeance)],
      ["Tarif", tarifDit(c.tarif)], ["Contact", nomContact(r.contacts, c.contact)], ["Document", c.document], origine(ctx, c)]),
    h("p", { class: "discret" }, INERTE), suivi(ctx, "administratif", c.tache, vus)));
}
function rangDemarche(ctx, r, d, douteux, vus) {
  return rangOuvrable(d.id, [h("span", {}, h("strong", {}, d.titre), h("small", {}, quand(ctx, d.date)), h("span", { class: "marques" }, etiquette(majuscule(d.statut), d.statut === "terminé" ? "d-sport" : "statut"), (douteux || ancienne(ctx, d)) && nonVerifie())), h("span")], plat(
    details([["Motif", d.motif], ["Contact", nomContact(r.contacts, d.contact)], origine(ctx, d)]), suivi(ctx, "administratif", d.tache, vus)));
}

export function vuePriveeAdministratif(ctx, r, douteux, vus) {
  const { priorites: p } = r, appeler = r.contacts.find(c => c.id === p.appeler.ref);
  const contrats = r.contrats.map(c => ({ c, e: etatContrat(c, ctx.m.aujourdhui) })).sort((a, b) => par("echeance")(a.c, b.c));
  const groupe = (g, nom) => { const l = contrats.filter(x => x.e.groupe === g); return l.length > 0 && h("section", {}, h("h2", {}, nom), rangs(l.map(x => rangContrat(ctx, r, x, douteux, vus)))); };
  const confirmer = contrats.filter(x => x.e.groupe === "à confirmer").length, autres = r.demarches.filter(d => d.id !== p.faire.ref).sort(par("date"));
  return {
    essentiel: enBref("L’essentiel", h("ul", { class: "priorites" }, blocFaire(ctx, r, douteux, vus), blocContact(ctx, "Urgence, qui appeler", appeler, p.appeler.etat, douteux), blocEcheance(ctx, r, douteux))),
    gauche: [plis("prive-contrats", "Contrats et garanties", confirmer ? confirmer + " à confirmer" : contrats.length || MANQUE, ctx.large, [
      groupe("actif", douteux ? "Actifs à la dernière lecture" : "Actifs"), groupe("à confirmer", "À confirmer"), groupe("expiré", "Expirés"), !contrats.length && h("p", { class: "rien" }, "Aucun contrat reçu. À vérifier.")])],
    droite: [plis("prive-contacts", "Contacts utiles", r.contacts.length || MANQUE, ctx.large, [listeContacts(ctx, r.contacts, douteux)]),
      plis("prive-demarches", "Autres démarches", autres.length, false, [autres.length > 0 && rangs(autres.map(d => rangDemarche(ctx, r, d, douteux, vus)))]),
      plis("prive-historique", "Historique", r.historique.length, false, [r.historique.length > 0 && h("ul", { class: "carte histoire" }, [...r.historique].sort((a, b) => b.date.localeCompare(a.date)).map(x => h("li", {}, h("small", {}, majuscule(leJour(ctx, x.date))), h("strong", {}, x.texte), h("small", {}, origine(ctx, x)[1]))))])]
  };
}
