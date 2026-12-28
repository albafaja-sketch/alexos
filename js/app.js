/* Assemblage : source de données + coffre local + journal -> modèle -> affichage. */
import { verifierAction } from "./identites.js";
import { $, h, ic } from "./dom.js";
import { NON_VERIFIE, dateValide, heureParis, instantParis, jourParis, longue, plusJours } from "./dates.js";
import { lireAction, lireJournee } from "./format.js";
import { ressembleACle } from "./appareil.js";
import { aDeposer, classer, creerAction, dejaEnAttente, enCours, fusionner, indexerResultats, superposer } from "./journal.js";
import { ouvrirCoffre } from "./coffre.js";
import { GROUPES, LATERAL, RUBRIQUES } from "./rubriques.js";
import { dire, fenetreAjouter, fenetreDire, fermer, ouvrir, preparerFenetre, rafraichirFenetre } from "./fenetres.js";
import { vueAujourdhui, vueVide } from "./affichage.js";
import { vueAgenda } from "./vue-agenda.js";
import { vueCnam } from "./vue-cnam.js";
import { vueTravail } from "./vue-travail.js";
import { vueCuisine } from "./vue-cuisine.js";
import { vueAnimaux } from "./vue-animaux.js";
import { vueMaison } from "./vue-maison.js";
import { vuePhoto } from "./vue-photo.js";
import { vueAdministratif } from "./vue-administratif.js";
import { vueFinances } from "./vue-finances.js";
import { contientDevise, contientMontant, contientSomme } from "./finances.js";
import { ouvrirPrive } from "./prive.js";
import { avecPrive } from "./vue-prive.js";
import { vuePriveeAdministratif } from "./vue-prive-administratif.js";
import { vuePriveeAnimaux } from "./vue-prive-animaux.js";

const VUES = { aujourdhui: vueAujourdhui, agenda: vueAgenda, cnam: vueCnam, travail: vueTravail, cuisine: vueCuisine,
  animaux: avecPrive("animaux", vueAnimaux, vuePriveeAnimaux), maison: vueMaison, photo: vuePhoto, administratif: avecPrive("administratif", vueAdministratif, vuePriveeAdministratif), finances: vueFinances };

/* Décisions finales déjà connues : inutile de les rechercher. */
const FINALES = new Set(["appliqué", "annulé"]), GENRES = new Set(["hors-ligne", "accès", "introuvable", "écriture", "limite", "occupé"]);
const nouvelId = () => crypto.randomUUID ? crypto.randomUUID()
  : [...crypto.getRandomValues(new Uint8Array(16))].map(o => o.toString(16).padStart(2, "0")).join("");

/* source : contrat de source.js. espace : nom du coffre local, distinct pour chaque dépôt.
   horloge : () => Date. etiquette : mention affichée près du titre, ou null. auteur : signature des actions.
   appareil : { rappel(jour), ouvrir(ctx) } quand un dépôt est connecté, sinon null.
   prive : coffre privé commun à Finances, Administratif et Animaux, vide au départ. indice : phrase montrée sous le verrou, ou null.
   transport : lecture du coffre chiffré dans le dépôt connecté, ou null. */
export function demarrer({ source, espace, horloge = () => new Date(), etiquette = null, auteur = "Appareil", annuaire = null, identites = [], appareil = null, prive = ouvrirPrive(), indice = null, transport = null }) {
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
      journee: j, aujourdhui, maintenant: maintenant.getTime(), heure: heureParis(maintenant), etiquette, premiere: etat.premiere,
      ecart: !j || j.date === aujourdhui ? null : j.date < aujourdhui ? "passée" : "future",
      connexion: etat.connexion, reprise: etat.reprise && heureParis(new Date(etat.reprise)), ignores: etat.ignores,
      appareil: !!appareil, rappel: appareil && appareil.rappel(aujourdhui), lue_le: etat.lue_le, stockage: etat.stockage, illisible: etat.illisible,
      alertes: [...etat.alertes, ...(etat.alertesActions || [])], conflit: [...envois.values()].some(e => e.etat === "conflit"),
      vue: superposer({ journee: j, journees: etat.journees, classees, aujourdhui })
    };
    /* Les activités réalisées attestées dans les journées antérieures restent consultables ;
       une séance actuelle, même sans mesure, prime sur une ancienne version de son id. */
    const connusSport = new Set((j?.rubriques.sport?.seances ?? []).map(s => s.tache));
    m.sportArchives = [];
    for (const ancienne of etat.journees) for (const s of ancienne.rubriques.sport?.seances ?? []) {
      if (s.realise && !connusSport.has(s.tache)) { connusSport.add(s.tache); m.sportArchives.push({ ...s, archive_lue_le: ancienne.rubriques.sport.sources.find(x => x.nom === "Garmin")?.lu_le }); }
    }
  }

  /* ---------- Échanges ---------- */
  let encours = null, encore = false, force = false, annoncer = false, coffreLu = null;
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
    } finally { etat.premiere = false; calculer(); rendre(true); }
    if (etat.derniere && etat.journees[0] === etat.derniere && !etat.illisible && !m.alertes.length &&
        etat.derniere.date >= plusJours(m.aujourdhui, -7) && etat.derniere.date <= m.aujourdhui &&
        annuaire && identites?.libelles?.size) {
      try {
        // Une coche peut aussi viser une tâche absente du plan reçu.
        const coches = classees.filter(c => c.action.type === "cocher");
        await annuaire.purger(m.vue.taches, m.aujourdhui, coches);
      } catch { dire("Nettoyage des libellés impossible."); }
    }
    /* On dépose toujours après une lecture réussie : rien de déjà traité ne repart. */
    const vu = etat.derniere && etat.derniere.publie_le;
    // Un ajout et les gestes qui en dépendent doivent arriver dans cet ordre.
    const bloques = new Set(classees.filter(c => c.bloque && c.action.type === "ajouter").map(c => c.action.cible));
    const file = aDeposer(classees, new Set(coffre.actions().map(x => x.id)));
    // Une correction d’ajout a un nouvel id et conserve la cible des gestes déjà saisis.
    for (const ajout of file.filter(a => a.type === "ajouter")) {
      const i = file.findIndex(a => a.cible === ajout.cible);
      if (file[i] !== ajout) file.splice(i, 0, ...file.splice(file.indexOf(ajout), 1));
    }
    for (const a of file) {
      if (bloques.has(a.cible)) continue;
      try { coffre.marquerEnvoi(a.id, "tenté", vu); await source.deposerAction(a, coffre.accord(a.id)); coffre.marquerEnvoi(a.id, "envoyé", vu); }
      catch (e) {
        if (["conflit", "bloque"].includes(e.genre)) {
          coffre.marquerEnvoi(a.id, e.genre, vu);
          if (a.type === "ajouter") bloques.add(a.cible);
          continue;
        }
        echec(e);
        break;
      }
    }
    calculer(); rendre(true);
  }
  function actualiser(demande) {
    /* Un geste fait pendant une lecture de fond est annoncé à la fin de celle-ci, coffre compris. */
    if (demande === true) { annoncer = true; coffreLu = transport ? transport.actualiser(true) : null; }
    force = force || demande === true;
    if (encours) { encore = true; return encours; }
    encours = (async () => {
      do { const f = force; encore = force = false; await cycle(f); } while (encore);
      encours = null;
      if (!annoncer) return;
      const lu = coffreLu;
      annoncer = false; coffreLu = null;
      await lu;
      dire({ ok: !lu || transport.etat.statut === "présent" ? "À jour." : transport.etat.statut === "absent" ? "Journal à jour. Aucun coffre privé dans le dépôt." : "Journal à jour, mais le coffre privé n’a pas été lu.", "hors-ligne": "Toujours hors ligne.", "accès": "Accès refusé.", introuvable: "Dépôt introuvable.", "écriture": "Lu, mais l’envoi est refusé.", limite: "GitHub demande une pause.", "occupé": "Lu, mais l’envoi doit attendre.", erreur: "La lecture a échoué." }[etat.connexion]);
    })();
    return encours;
  }

  /* ---------- Gestes ---------- */
  function garder(type, cible, complements = {}, accord) {
    const dernier = classees.reduce((d, c) => !d || Date.parse(c.action.lu_le) > Date.parse(d) ? c.action.lu_le : d, null);
    const a = creerAction({ id: nouvelId(), auteur, type, cible, complements, dernier, datePlan: etat.derniere?.date, base: etat.derniere && etat.derniere.publie_le, maintenant: horloge() });
    if (identites && type !== "annuler") verifierAction(a, identites, accord);
    if (!coffre.garder(a, accord)) { etat.stockage = false; calculer(); rendre(); dire("Rien n’a été gardé : cet appareil refuse l’enregistrement."); return null; }
    etat.stockage = true;
    calculer();
    return a;
  }
  /* Domaine visé par un geste. Une réponse à Lou porte sur une action : on remonte jusqu’à sa tâche.
     Tâche disparue du plan : cherchée dans les journées connues, sinon « inconnu », traité comme Finances. */
  function domaineVise(cible, vus = new Set()) {
    if (!cible || cible === "journee") return null;
    const t = m.vue.taches.get(cible) || etat.journees.flatMap(j => [...j.elements, ...j.a_venir]).find(x => x.id === cible), a = m.vue.parId.get(cible)?.action;
    if (t || !a || vus.has(cible)) return t?.domaine || "inconnu";
    return a.domaine || domaineVise(a.cible, vus.add(cible));
  }
  /* Une devise écrite ne part jamais, quel que soit l’écran. Finances refuse aussi deux décimales seules, comme une note générale si un coffre privé est présent.
     Une autre rubrique garde ses nombres sans devise. */
  function sommeInterdite(cible, complements) {
    const d = complements.domaine || domaineVise(cible), general = !d || d === "à classer", strict = d === "finances" || d === "inconnu" || (general && chemin()[0] === "finances");
    const trouver = strict ? contientMontant : general && prive.etat !== "absent" ? contientSomme : contientDevise;
    return [complements.titre, complements.texte].some(t => t && trouver(t));
  }
  function agir(type, cible, complements, texte, accord, ancienne) {
    let a;
    if ((type === "reporter" || type === "retirer") && m.vue.taches.get(cible)?.garmin) return;
    if (Object.values(complements).some(ressembleACle)) { dire("Ce texte contient une clé GitHub : rien n’a été gardé."); return; }
    if ((type === "noter" || type === "ajouter") && !identites) { dire("Annuaire illisible. Saisie bloquée."); return; }
    if (sommeInterdite(cible, complements)) { dire("Aucune somme dans le journal. Rien n’a été gardé, reformule sans montant."); return; }
    if ([complements.titre, complements.texte].some(t => t && prive.reprend(t))) { dire("Ce texte reprend une donnée de l’espace privé. Rien n’a été gardé, reformule sans elle."); return; }
    if (dejaEnAttente(classees, { type, cible, complements })) { dire("C’est déjà gardé pour Lou."); return; }
    try { a = garder(type, cible || nouvelId(), complements, accord); } catch (e) { dire(e.message.replace(/\.$/, "") + "."); return; }
    if (!a) return;
    if (ancienne && !coffre.annulerBlocage(ancienne.id)) {
      dire("Correction gardée. L’ancienne action reste à annuler.");
      calculer(); rendre(); return true;
    }
    if (ancienne) calculer();
    rendre(); dire(texte + " En attente de Lou.", () => annuler(a));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    actualiser();
    return true;
  }
  function annuler(a) {
    /* Annuler un ajout encore en attente annule d'abord ce qui portait sur lui. */
    const c = classees.find(x => x.action.id === a.id);
    const liees = a.type === "ajouter" && c && enCours(c)
      ? classees.filter(x => enCours(x) && x.action.cible === a.cible && x.action.id !== a.id && x.action.type !== "annuler").map(x => x.action) : [];
    if (c?.bloque) {
      if (!coffre.annulerBlocage(a.id)) { dire("Annulation impossible. Action conservée."); return; }
      calculer(); rendre(); dire("Annulé sur cet appareil."); return;
    }
    for (const x of [...liees, a]) if (!dejaEnAttente(classees, { type: "annuler", cible: x.id }) && !garder("annuler", x.id)) return;
    rendre(); dire(c && c.etat === "appliqué" ? "Annulation gardée. En attente de Lou." : "Annulé."); actualiser();
  }

  /* ---------- Rendu ---------- */
  const ctx = { auteur, annuaire, prive, indice, transport, get identites() { return identites; }, get m() { return m; }, get large() { return matchMedia(LARGE).matches; }, agir, annuler, actualiser,
    appareil: () => appareil.ouvrir(ctx), effacerCopie: () => coffre.effacer(),
    nonEnvoyees: () => coffre.nonEnvoyees(etat.index),
    cocher: t => agir("cocher", t.id, {}, t.recette ? "Fait. Lou ajustera les stocks." : "Fait."),
    /* Change de période ou de mode sans empiler l’historique : le retour ramène à l’écran d’avant. */
    aller: adresse => { history.replaceState(history.state, "", "#" + adresse); rendre(); $("annonce").textContent = $("titre").textContent; },
    redessiner: () => rendre() };
  /* #rubrique/détails : jamais de nom ni de code d’agent ici. */
  const chemin = () => { const [v, ...reste] = location.hash.slice(1).split("/"); if (v === "sport") { history.replaceState(history.state, "", "#agenda"); return ["agenda", []]; } return Object.hasOwn(RUBRIQUES, v) ? [v, reste] : ["aujourdhui", []]; };
  const lien = (v, courant, plus) => h("a", { href: "#" + v, "aria-current": v === courant ? "page" : null, "data-fk": "nav-" + v, ...plus }, ic(v), RUBRIQUES[v].nom);
  function navigation(v) {
    $("lateral").replaceChildren(h("a", { class: "marque", href: "#aujourdhui" }, "AlexOS"),
      ...LATERAL.flatMap((g, i) => [i ? h("div", { class: "sep" }) : null, h("ul", {}, g.map(k => h("li", {}, lien(k, v))))]).filter(Boolean));
    $("barre").replaceChildren(lien("aujourdhui", v), lien("agenda", v), ...GROUPES.map(g =>
      h("button", { type: "button", "aria-haspopup": "dialog", "aria-current": g.vues.includes(v) ? "true" : null, "data-fk": "groupe-" + g.nom,
        onclick: () => ouvrir(g.nom, h("ul", { class: "menu" }, g.vues.map(k => h("li", {}, lien(k, v, { onclick: fermer }))))) }, ic(g.ic), g.nom)));
  }

  /* Position et focus de chaque écran traversé, retrouvés au retour. En mémoire seulement. */
  const passages = new Map();
  let ici = null, adresse = null, differe = false;
  const marques = () => [...$("vue").querySelectorAll("[data-fk]")];
  function arriver() {
    const connu = history.state && passages.get(history.state.ecran);
    if (!history.state?.ecran) history.replaceState({ ecran: nouvelId() }, "");
    ici = history.state.ecran;
    return connu;
  }
  function changerEcran() {
    passages.set(ici, { y: scrollY, fk: document.activeElement?.dataset?.fk });
    fermer();
    const connu = arriver();
    adresse = null;
    rendre();
    scrollTo(0, connu ? connu.y : 0);
    const cible = connu?.fk && marques().find(e => e.dataset.fk === connu.fk);
    (cible || $("titre")).focus({ preventScroll: true });
  }

  /* fond : mise à jour venue d’une lecture, pas d’un geste. Elle attend la fin d’une recherche en cours de frappe. */
  function rendre(fond) {
    const actif = document.activeElement, fk = actif && actif.dataset.fk, [v, reste] = chemin();
    if (fond && fk && actif.matches("#vue input[type=search]")) { differe = true; return; }
    differe = false;
    /* Repère : l’élément employé, sinon le premier visible. Il garde sa place à l’écran après le rendu. */
    const visible = e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    const repere = adresse !== location.hash || scrollY === 0 ? null : fk && $("vue").contains(actif) && visible(actif) ? actif : marques().find(visible);
    const haut = repere && repere.getBoundingClientRect().top, y = scrollY, curseur = actif?.type === "search" ? actif.selectionStart : null;
    adresse = location.hash;
    navigation(v);
    $("vue").replaceChildren(VUES[v] ? VUES[v](ctx, reste) : vueVide(v));
    if (repere) {
      const suite = marques().find(e => e.dataset.fk === repere.dataset.fk);
      if (suite) scrollBy(0, suite.getBoundingClientRect().top - haut); else scrollTo(0, y);
    }
    rafraichirFenetre();
    document.title = (v !== "aujourdhui" ? RUBRIQUES[v].nom : m.ecart === "passée" ? "Dernière journée connue" : "Aujourd’hui") + " · AlexOS" + (etiquette ? " (" + etiquette.toLowerCase() + ")" : "");
    if (!actif || document.contains(actif)) return;
    const cible = fk && [...document.querySelectorAll("[data-fk]")].find(e => e.dataset.fk === fk && e.getClientRects().length);
    (cible || $("journee") || $("titre")).focus({ preventScroll: true });
    if (cible && curseur !== null) cible.setSelectionRange(curseur, curseur);
  }
  const rafraichir = fond => { calculer(); rendre(fond === true); };

  let revision = 0;
  async function actualiserAnnuaire(liste) {
    const demande = ++revision;
    identites = liste;
    if (!liste) {
      const lue = await annuaire.lire().catch(() => null);
      if (demande !== revision) return;
      identites = lue;
    }
    rafraichir();
  }
  annuaire?.suivre(actualiserAnnuaire);
  preparerFenetre();
  history.scrollRestoration = "manual";
  arriver();
  addEventListener("scroll", () => { passages.set(ici, { y: scrollY }); }, { passive: true });
  addEventListener("hashchange", changerEcran);
  addEventListener("focusout", ev => { if (differe && ev.target.type === "search") setTimeout(() => { if (differe) rendre(); }, 150); });
  $("saut").addEventListener("click", ev => { ev.preventDefault(); $("contenu").focus(); });
  $("b-ajouter").addEventListener("click", () => fenetreAjouter(ctx));
  $("b-dire").addEventListener("click", () => fenetreDire(ctx));
  ecran.addEventListener("change", rendre);
  addEventListener("online", () => { transport?.actualiser(); actualiser(); });
  addEventListener("storage", ev => { if (coffre.concerne(ev.key)) rafraichir(); });
  document.addEventListener("visibilitychange", async () => {
    /* Écran quitté : le coffre se verrouille, Finances comprise. */
    if (document.visibilityState !== "visible") { transport?.interrompre(); prive.verrouiller(); return; }
    transport?.actualiser();
    if (annuaire) await actualiserAnnuaire(null);
    else rafraichir();
    actualiser();
  });
  /* Page quittée : le coffre disparaît de la mémoire. */
  addEventListener("pagehide", () => { transport?.oublier(); prive.effacer(); });
  /* Cinq minutes sans geste : l’espace privé se verrouille. */
  for (const g of ["pointerdown", "keydown"]) addEventListener(g, () => prive.toucher(), { passive: true });
  /* Minuit et l'heure du départ passent aussi quand la page reste ouverte. */
  setInterval(() => { if (document.visibilityState === "visible" && jourParis(horloge()) !== m.aujourdhui) rafraichir(); }, 20000);
  setInterval(() => { if (document.visibilityState === "visible" && !$("fenetre").open) { transport?.actualiser(); actualiser(); } }, 300000);

  reprendreCopie(); calculer();
  /* L’heure est relue : un relevé tout juste produit n’est pas « dans le futur ». */
  prive.suivre(rafraichir);
  transport?.suivre(() => rafraichir(true));
  transport?.actualiser();
  rendre();
  return { actualiser, rafraichir, pret: actualiser() };
}
