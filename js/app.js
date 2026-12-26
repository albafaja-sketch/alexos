/* Assemblage : source de données + coffre local + journal -> modèle -> affichage. */
import { $, h, ic } from "./dom.js";
import { NON_VERIFIE, dateValide, heureParis, instantParis, jourParis, longue, plusJours } from "./dates.js";
import { lireAction, lireJournee } from "./format.js";
import { ressembleACle } from "./appareil.js";
import { aDeposer, classer, creerAction, dejaEnAttente, enCours, fusionner, indexerResultats, superposer } from "./journal.js";
import { ouvrirCoffre } from "./coffre.js";
import { GROUPES, LATERAL, RUBRIQUES } from "./rubriques.js";
import { dire, fenetreAjouter, fenetreDire, fermer, ouvrir, preparerFenetre } from "./fenetres.js";
import { vueAujourdhui, vueVide } from "./affichage.js";

/* Décisions finales déjà connues : inutile de les rechercher. */
const FINALES = new Set(["appliqué", "annulé"]), GENRES = new Set(["hors-ligne", "accès", "introuvable", "écriture", "limite", "occupé"]);
const nouvelId = () => crypto.randomUUID ? crypto.randomUUID()
  : [...crypto.getRandomValues(new Uint8Array(16))].map(o => o.toString(16).padStart(2, "0")).join("");

/* source : contrat de source.js. espace : nom du coffre local, distinct pour chaque dépôt.
   horloge : () => Date. etiquette : mention affichée près du titre, ou null. auteur : signature des actions.
   appareil : { rappel(jour), ouvrir(ctx) } quand un dépôt est connecté, sinon null. */
export function demarrer({ source, espace, horloge = () => new Date(), etiquette = null, auteur = "Démo", appareil = null }) {
  const coffre = ouvrirCoffre(espace), LARGE = "(min-width: 1180px)", ecran = matchMedia(LARGE);
  const etat = { derniere: null, brut: null, journees: [], alertes: [], illisible: null, index: new Map(), complet: false, distantes: [], lue_le: null,
    connexion: "ok", reprise: null, ignores: 0, premiere: true, stockage: coffre.utilisable() };
  let m, classees = [];

  /* ---------- État reçu ---------- */
  const plusRecente = (a, b) => !b || a.date > b.date || (a.date === b.date && (b.publie_le === NON_VERIFIE || Date.parse(a.publie_le) >= Date.parse(b.publie_le)));
  function recevoir(e) {
    const lues = [...e.journees].sort((a, b) => b.nom.localeCompare(a.nom)).map(f => ({ nom: f.nom, contenu: f.contenu, ...lireJournee(f.contenu, f.nom) }));
    const bonnes = lues.filter(x => x.ok), tete = bonnes[0];
    etat.illisible = lues.length && !lues[0].ok ? (dateValide(lues[0].nom) ? longue(lues[0].nom) : lues[0].nom) : null;
    etat.journees = bonnes.map(x => x.journee);
    /* Une lecture en retard ne remplace pas une copie plus récente. */
    if (tete && plusRecente(tete.journee, etat.derniere)) { etat.derniere = tete.journee; etat.alertes = tete.alertes; etat.brut = { nom: tete.nom, contenu: tete.contenu }; }
    const index = indexerResultats(etat.derniere ? [etat.derniere, ...etat.journees.filter(j => j.date !== etat.derniere.date)] : etat.journees);
    for (const [id, r] of etat.index) if (!index.has(id) || (r.date && r.date > (index.get(id).date || ""))) index.set(id, r);
    etat.index = index;
    etat.complet = e.complet === true && lues.every(x => x.ok && x.journee.resultatsLisibles);
    etat.distantes = e.actions.map(f => lireAction(f.contenu, f.nom)).filter(Boolean);
    coffre.confirmerEnvois(etat.distantes);
    const perdues = e.actions.length - etat.distantes.length;
    etat.alertesActions = [perdues && (perdues > 1 ? perdues + " actions illisibles dans le dépôt." : "Une action illisible dans le dépôt."), !e.actionsCompletes && "L’inventaire des actions est incomplet."].filter(Boolean);
    etat.ignores = e.ignores || 0;
    etat.lue_le = instantParis(horloge());
    /* La copie sert à l’affichage : les actions décidées depuis plus de 30 jours n’y sont pas utiles. */
    const limite = plusJours(jourParis(horloge()), -30), utile = f => { const r = index.get(f.nom); return !r || !FINALES.has(r.etat) || !r.date || r.date >= limite; };
    coffre.garderCopie({ brut: etat.brut, index: [...index], complet: etat.complet, actions: e.actions.filter(utile), lue_le: etat.lue_le });
  }
  function reprendreCopie() {
    const c = coffre.copie();
    if (!c) return;
    try {
      if (c.brut) {
        const l = lireJournee(c.brut.contenu, c.brut.nom);
        if (l.ok) { etat.derniere = l.journee; etat.brut = c.brut; etat.alertes = l.alertes; etat.journees = [l.journee]; }
      }
      etat.index = new Map(c.index); etat.complet = c.complet; etat.lue_le = c.lue_le;
      etat.distantes = c.actions.map(f => lireAction(f.contenu, f.nom)).filter(Boolean);
      etat.premiere = false;
    } catch { /* copie abîmée : la prochaine lecture la remplace, les actions sont gardées à part */ }
  }

  /* ---------- Modèle ---------- */
  function calculer() {
    const maintenant = horloge(), aujourdhui = jourParis(maintenant), envois = coffre.envois(), j = etat.derniere;
    classees = classer(fusionner(coffre.actions(), etat.distantes), {
      index: etat.index, complet: etat.complet, envois, auDepot: new Set(etat.distantes.map(a => a.id)),
      publie: j && !etat.illisible && j.publie_le !== NON_VERIFIE ? j.publie_le : null
    });
    m = {
      journee: j, aujourdhui, heure: heureParis(maintenant), etiquette, premiere: etat.premiere,
      ecart: !j || j.date === aujourdhui ? null : j.date < aujourdhui ? "passée" : "future",
      connexion: etat.connexion, reprise: etat.reprise && heureParis(new Date(etat.reprise)), ignores: etat.ignores,
      appareil: !!appareil, rappel: appareil && appareil.rappel(aujourdhui), lue_le: etat.lue_le, stockage: etat.stockage, illisible: etat.illisible,
      alertes: [...etat.alertes, ...(etat.alertesActions || [])], conflit: [...envois.values()].some(e => e.etat === "conflit"),
      vue: superposer({ journee: j, journees: etat.journees, classees, aujourdhui })
    };
  }

  /* ---------- Échanges ---------- */
  let encours = null, encore = false, force = false;
  const echec = e => { etat.connexion = GENRES.has(e.genre) ? e.genre : "erreur"; etat.reprise = e.reprise || null; };
  async function cycle(demande) {
    try {
      /* Une action jamais tentée n’a pas pu être traitée : seules les autres sont recherchées. */
      const envois = coffre.envois();
      recevoir(await source.lireEtat({ aChercher: coffre.actions().map(a => a.id).filter(id => envois.has(id)),
        connus: [...etat.index].filter(([, r]) => FINALES.has(r.etat)).map(([id]) => id), demande }));
      etat.connexion = "ok";
    } catch (e) {
      echec(e);
      if (etat.connexion === "erreur") console.warn("Lecture impossible :", e.message);
      return;
    } finally { etat.premiere = false; calculer(); rendre(); }
    /* On dépose toujours après une lecture réussie : rien de déjà traité ne repart. */
    const vu = etat.derniere && etat.derniere.publie_le;
    for (const a of aDeposer(classees, new Set(coffre.actions().map(x => x.id)))) {
      try { coffre.marquerEnvoi(a.id, "tenté", vu); await source.deposerAction(a); coffre.marquerEnvoi(a.id, "envoyé", vu); }
      catch (e) {
        if (e.genre === "conflit") { coffre.marquerEnvoi(a.id, "conflit", vu); continue; }
        echec(e);
        break;
      }
    }
    calculer(); rendre();
  }
  function actualiser(demande) {
    force = force || demande === true;
    if (encours) { encore = true; return encours; }
    encours = (async () => {
      do { const f = force; encore = force = false; await cycle(f); } while (encore);
      encours = null;
      if (demande) dire({ ok: "À jour.", "hors-ligne": "Toujours hors ligne.", "accès": "Accès refusé.", introuvable: "Dépôt introuvable.", "écriture": "Lu, mais l’envoi est refusé.", limite: "GitHub demande une pause.", "occupé": "Lu, mais l’envoi doit attendre.", erreur: "La lecture a échoué." }[etat.connexion]);
    })();
    return encours;
  }

  /* ---------- Gestes ---------- */
  function garder(type, cible, complements = {}) {
    const dernier = classees.reduce((d, c) => !d || Date.parse(c.action.lu_le) > Date.parse(d) ? c.action.lu_le : d, null);
    const a = creerAction({ id: nouvelId(), auteur, type, cible, complements, dernier, datePlan: etat.derniere?.date, base: etat.derniere && etat.derniere.publie_le, maintenant: horloge() });
    if (!coffre.garder(a)) { etat.stockage = false; calculer(); rendre(); dire("Rien n’a été gardé : cet appareil refuse l’enregistrement."); return null; }
    etat.stockage = true;
    calculer();
    return a;
  }
  function agir(type, cible, complements, texte) {
    let a;
    if (Object.values(complements).some(ressembleACle)) { dire("Ce texte contient une clé GitHub : rien n’a été gardé."); return; }
    if (dejaEnAttente(classees, { type, cible, complements })) { dire("C’est déjà gardé pour Lou."); return; }
    try { a = garder(type, cible || nouvelId(), complements); } catch (e) { dire(e.message + "."); return; }
    if (!a) return;
    rendre(); dire(texte + " En attente de Lou.", () => annuler(a));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    actualiser();
  }
  function annuler(a) {
    /* Annuler un ajout encore en attente annule d'abord ce qui portait sur lui. */
    const c = classees.find(x => x.action.id === a.id);
    const liees = a.type === "ajouter" && c && enCours(c)
      ? classees.filter(x => enCours(x) && x.action.cible === a.cible && x.action.id !== a.id && x.action.type !== "annuler").map(x => x.action) : [];
    for (const x of [...liees, a]) if (!dejaEnAttente(classees, { type: "annuler", cible: x.id }) && !garder("annuler", x.id)) return;
    rendre(); dire(c && c.etat === "appliqué" ? "Annulation gardée. En attente de Lou." : "Annulé."); actualiser();
  }

  /* ---------- Rendu ---------- */
  const ctx = { get m() { return m; }, get large() { return matchMedia(LARGE).matches; }, agir, annuler, actualiser,
    appareil: () => appareil.ouvrir(ctx), effacerCopie: () => coffre.effacer(),
    nonEnvoyees: () => { const la = new Set(etat.distantes.map(a => a.id)), e = coffre.envois(); return coffre.actions().filter(a => !la.has(a.id) && !etat.index.has(a.id) && (e.get(a.id) || {}).etat !== "envoyé").length; },
    cocher: t => agir("cocher", t.id, {}, t.recette ? "Fait. Lou ajustera les stocks." : "Fait.") };
  const vue = () => { const v = location.hash.slice(1); return Object.hasOwn(RUBRIQUES, v) ? v : "aujourdhui"; };
  const lien = (v, courant, plus) => h("a", { href: "#" + v, "aria-current": v === courant ? "page" : null, "data-fk": "nav-" + v, ...plus }, ic(v), RUBRIQUES[v].nom);
  function navigation(v) {
    $("lateral").replaceChildren(h("a", { class: "marque", href: "#aujourdhui" }, "AlexOS"),
      ...LATERAL.flatMap((g, i) => [i ? h("div", { class: "sep" }) : null, h("ul", {}, g.map(k => h("li", {}, lien(k, v))))]).filter(Boolean));
    $("barre").replaceChildren(lien("aujourdhui", v), lien("agenda", v), ...GROUPES.map(g =>
      h("button", { type: "button", "aria-haspopup": "dialog", "aria-current": g.vues.includes(v) ? "true" : null, "data-fk": "groupe-" + g.nom,
        onclick: () => ouvrir(g.nom, h("ul", { class: "menu" }, g.vues.map(k => h("li", {}, lien(k, v, { onclick: fermer }))))) }, ic(g.ic), g.nom)));
  }
  function rendre() {
    const actif = document.activeElement, fk = actif && actif.dataset.fk, v = vue();
    navigation(v);
    $("vue").replaceChildren(v === "aujourdhui" ? vueAujourdhui(ctx) : vueVide(v));
    document.title = (v !== "aujourdhui" ? RUBRIQUES[v].nom : m.ecart === "passée" ? "Dernière journée connue" : "Aujourd’hui") + " · AlexOS" + (etiquette ? " (" + etiquette.toLowerCase() + ")" : "");
    if (!actif || document.contains(actif)) return;
    const cible = fk && [...document.querySelectorAll("[data-fk]")].find(e => e.dataset.fk === fk && e.getClientRects().length);
    (cible || $("journee") || $("titre")).focus({ preventScroll: true });
  }
  const rafraichir = () => { calculer(); rendre(); };

  preparerFenetre();
  addEventListener("hashchange", () => { fermer(); rendre(); scrollTo(0, 0); $("titre").focus({ preventScroll: true }); });
  $("saut").addEventListener("click", ev => { ev.preventDefault(); $("contenu").focus(); });
  $("b-ajouter").addEventListener("click", () => fenetreAjouter(ctx));
  $("b-dire").addEventListener("click", () => fenetreDire(ctx));
  ecran.addEventListener("change", rendre);
  addEventListener("online", () => actualiser());
  addEventListener("storage", ev => { if (coffre.concerne(ev.key)) rafraichir(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { rafraichir(); actualiser(); } });
  /* Minuit et l'heure du départ passent aussi quand la page reste ouverte. */
  setInterval(() => { if (document.visibilityState === "visible" && jourParis(horloge()) !== m.aujourdhui) rafraichir(); }, 20000);
  setInterval(() => { if (document.visibilityState === "visible" && !$("fenetre").open) actualiser(); }, 300000);

  reprendreCopie(); calculer(); rendre();
  return { actualiser, rafraichir, pret: actualiser() };
}
