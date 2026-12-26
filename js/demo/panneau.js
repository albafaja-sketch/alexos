/* Panneau de démonstration. Chaque scénario a son propre coffre local et son propre dépôt fictif. */
import { annuaireDemo } from "./lot-a.js";
import { $, h } from "../dom.js";
import { SCENARIOS } from "./scenarios.js";
import { sourceDemo } from "./source-demo.js";
import { ouvrirAnnuaire } from "../annuaire.js";

/* Le vrai annuaire, sur une base en mémoire : les noms inventés reviennent à chaque ouverture. */
export function annuaireDeDemo(liste, espace) {
  const fiches = new Map();
  const annuaire = ouvrirAnnuaire({ lire: async (_, k) => fiches.get(k), ecrire: async (_, k, v) => { fiches.set(k, v); }, effacer: async (_, k) => { fiches.delete(k); } }, espace);
  if (liste.length) annuaire.enregistrer(liste).catch(() => {});
  return annuaire;
}

const CHOIX = "alexos.demo.choix";
export function ouvrirDemo({ quitter }) {
  let nom = new URLSearchParams(location.search).get("scenario");
  try { nom = nom || localStorage.getItem(CHOIX); } catch { /* choix non mémorisé */ }
  if (!Object.hasOwn(SCENARIOS, nom || "")) nom = "normale";
  try { localStorage.setItem(CHOIX, nom); } catch { /* idem */ }
  const s = SCENARIOS[nom], cle = "alexos.demo.depot." + nom, espace = "demo-" + nom;
  /* L'horloge part de l'heure du scénario à chaque ouverture. */
  const debut = Date.now(), horloge = () => new Date(Date.parse(s.maintenant) + Date.now() - debut);
  const source = sourceDemo(cle, s, horloge), liste = s.annuaire || annuaireDemo;

  function brancher(app) {
    const z = $("demo");
    const bouton = (texte, action, permis = true) => h("button", { type: "button", class: "lien", disabled: !permis, onclick: async ev => { const i = [...z.querySelectorAll("button")].indexOf(ev.currentTarget); action(); await app.actualiser(true); dessiner(); z.querySelectorAll("button")[i].focus(); } }, texte);
    function dessiner() {
      const liste = h("select", { onchange: ev => { const u = new URL(location.href); u.searchParams.set("scenario", ev.target.value); u.hash = ""; location.assign(u); } },
        Object.entries(SCENARIOS).map(([k, x]) => h("option", { value: k }, x.nom)));
      liste.value = nom;
      z.replaceChildren(h("h2", {}, "Démonstration, données fictives"), h("label", { class: "champ" }, h("span", {}, "Scénario"), liste),
        h("div", { class: "commandes" },
          bouton(source.coupee() ? "Rétablir la connexion" : "Couper la connexion", () => source.couper(!source.coupee())),
          bouton("Faire répondre Lou", () => { if (source.peutRepondre()) source.repondre(); }, source.peutRepondre()),
          h("button", { type: "button", class: "lien", onclick: () => {
            for (const k of Object.keys(localStorage)) if (k === cle || k.startsWith(`alexos.v3.${espace}.`)) localStorage.removeItem(k);
            location.reload();
          } }, "Remettre à zéro"),
          h("button", { type: "button", class: "lien", onclick: quitter }, "Quitter la démonstration")));
      z.hidden = false;
    }
    app.pret.then(async () => {
      let neuf = false;
      try { neuf = s.coupe && localStorage.getItem(cle) === null; if (neuf) source.couper(true); } catch { /* stockage refusé */ }
      if (neuf) await app.actualiser();
      dessiner();
    });
  }
  return { options: { annuaire: annuaireDeDemo(liste, espace), identites: liste, source, espace, horloge, etiquette: "Démonstration" }, brancher };
}
