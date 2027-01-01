/* Assemblage : connexion, coffre en mémoire, navigation. Base locale propre à Finances, distincte de celle d’AlexOS. */
import { ouvrirAppareil } from "./appareil.js";
import { ouvrirBase } from "./base.js";
import { ouvrirCoffre } from "./coffre.js";
import { ecranConnexion, ecranVerrou, MESSAGES } from "./connexion.js";
import { heureParis, jourDe, jourParis } from "./dates.js";
import { jm } from "./format.js";
import { clientGithub } from "./github.js";
import { ouvrirTransport } from "./transport.js";
import { zone, zoneOps } from "./tableaux.js";
import { choixPee, dessiner, effet, IC, MAC, NOM, paliers, PLUS, reponse, V, versement } from "./vues.js";

const $ = id => document.getElementById(id);
/* Écran et tableaux de détail qu’il montre. */
const DETAILS = { ops: "depenses", releves: "suivi" };

/* mac : présent seulement sur le Mac, voir mac.js. Il remplace coffre, transport et connexion. */
export async function demarrer({ mac = null, reseau, nomBase = "alexos-finances", horloge = () => new Date(), recharger = () => location.replace(location.pathname) } = {}) {
  const appareil = ouvrirAppareil(ouvrirBase(nomBase)), coffre = mac || ouvrirCoffre(), et = { vue: "jour", tout: false, gr: false, hm: false, ha: false, cyc: "", mv: "", dt: "", df: "", dq: "", dn: 1, om: "", oc: "*", oe: "*", ob: "*", oq: "", on: 1, env: "courses", hz: "court", mt: 5, n: 1, src: "vie", an: 0, pm: 3, ps: "RTT", pv: 0 };
  let connexion = null, souci = "", transport = null, ferme = null, secret = false;
  if (!mac) try { connexion = await appareil.lire(); } catch { souci = "La connexion gardée ici est illisible. Connecte de nouveau cet appareil."; }
  if (connexion) {
    const client = clientGithub({ lireCle: () => appareil.cle(), reseau });
    transport = ouvrirTransport({ lire: (chemin, { plafond, signal }) => client.appeler("GET", chemin, { plafond, signal }), prive: coffre, horloge, ...connexion });
    transport.suivre(() => { const e = client.expiration(); if (e && e !== connexion.expiration) { connexion.expiration = e; appareil.dater(e).catch(() => {}); } rendre(); });
  }
  const actualiser = () => { if (transport) { transport.actualiser(true); rendre(); } };
  const deconnecter = async () => { await appareil.oublier(); recharger(); };

  function pied(D) {
    const s = transport?.etat.statut;
    return `Calculé par le moteur<br>le ${jm(jourDe(D.lu_le))} à ${heureParis(new Date(D.lu_le))}${D.conforme ? "" : "<br>Recalcul à vérifier"}${mac ? `<button data-k="vue" data-v="releves">${mac.tache.occupe ? "En cours…" : "Actualiser"}</button>` : ""}${transport ? `<button data-a="maj">${transport.occupe ? "Lecture…" : "Actualiser"}</button>${s !== "présent" && MESSAGES[s] ? MESSAGES[s] : ""}` : ""}`;
  }
  const mesurer = () => { for (const e of document.querySelectorAll("[data-l]")) e.style.width = e.dataset.l + "%"; for (const e of document.querySelectorAll("[data-g]")) e.style.left = e.dataset.g + "%"; };
  const vues = { ...V, ...(mac?.vues || {}) }, menus = { ...NOM, ...(mac ? MAC : {}) };
  const extra = () => ({ operations: coffre.contenu?.operations || null, details: coffre.contenu?.details || null, mac });
  function rendre(haut = false) {
    const D = coffre.contenu?.finances, auj = jourParis(horloge());
    document.body.classList.toggle("ferme", !D); document.body.classList.toggle("cache", secret && !!D); $("nav").hidden = !D; $("bulle").style.opacity = 0;
    if (!D && mac) { $("nav").replaceChildren(); $("vue").innerHTML = mac.attente(); document.title = "Finances"; return; }
    if (!D) {
      const saisie = $("f-phrase") || $("f-cle"), cle = [coffre.present, !!connexion, transport?.etat.statut, transport?.occupe].join();
      if (ferme === cle && saisie) return;                       // ne pas effacer une saisie en cours
      ferme = cle; $("nav").replaceChildren();
      const ecran = !connexion && !coffre.present ? ecranConnexion({ appareil, reseau, coffre, recharger, souci }) : ecranVerrou({ coffre, transport, connexion, auj, actualiser, deconnecter });
      $("vue").replaceChildren(ecran); document.title = "Finances";
      return;
    }
    ferme = null; et.mt = Math.min(et.mt, paliers(D).length - 1); et.pm = Math.max(0, Math.min(et.pm, choixPee(D, et).length - 1));
    $("nav").innerHTML = `<div class="marque">Finances</div>` + [...Object.keys(menus), "plus"].map(k => `<button class="o ${PLUS.includes(k) || k in MAC ? "gd" : k === "plus" ? "pq" : ""}" data-k="vue" data-v="${k}" ${et.vue === k || (k === "plus" && (PLUS.includes(et.vue) || et.vue in MAC)) ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${menus[k] || "Plus"}${k === "reglages" && mac?.nombre ? `<span class="nb">${mac.nombre}</span>` : ""}</button>`).join("") + `<div class="maj">${pied(D)}</div>`;
    $("vue").innerHTML = vues[et.vue](D, et, auj, pied(D), extra());
    mesurer(); dessiner(D, et);
    document.title = (menus[et.vue] || "Plus") + " · Finances";
    if (haut) { scrollTo(0, 0); $("titre")?.focus({ preventScroll: true }); }
  }
  let ouvert = false;
  coffre.suivre(() => { const haut = !mac || !ouvert; ouvert = !!coffre.contenu; rendre(haut); });
  /* Recherche et listes : seule la zone de résultats change, la saisie garde le curseur. */
  function zones(k) {
    const X = extra();
    if (k[0] === "d" && $("dz")) $("dz").innerHTML = zone(X, et, DETAILS[et.vue] || et.vue);
    if (k[0] === "o" && $("oz")) $("oz").innerHTML = zoneOps(X, et);
    mesurer();
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-k],[data-a],[data-plus]"), D = coffre.contenu?.finances;
    if (!b || !D) return;
    const { a, k, v, plus } = b.dataset;
    if (plus) { et[plus]++; return zones(plus); }
    if (a === "cache") secret = !secret;
    else if (a === "verrou") return coffre.verrouiller();
    else if (a === "maj") return actualiser();
    else if (a) et[a] = !et[a];
    else et[k] = /^\d+$/.test(v) ? +v : v;
    if (k === "vue") Object.assign(et, { dt: "", df: "", dq: "", dn: 1, on: 1 });
    if (k === "env") et.mv = "";
    if (k === "cyc") et.mv = "";
    rendre(k === "vue");
    if (k !== "vue") document.querySelector(a ? `[data-a="${a}"]` : `[data-k="${k}"][data-v="${CSS.escape(v)}"]`)?.focus({ preventScroll: true });
  });
  /* Le curseur reste en place pendant le geste : seule la réponse change. */
  document.addEventListener("input", ev => {
    const D = coffre.contenu?.finances, e = ev.target.dataset.e;
    if (!D) return;
    if (e && ev.target.type === "search") { et[e] = ev.target.value; et.dn = et.on = 1; return zones(e); }
    if (!["mt", "pm"].includes(ev.target.id)) return;
    et[ev.target.id] = +ev.target.value;
    if (ev.target.id === "mt") { $("montant").textContent = paliers(D)[et.mt].toLocaleString("fr-FR") + " €"; $("reponse").innerHTML = reponse(D, et); }
    else { $("pee").innerHTML = versement(D, et); $("peeR").innerHTML = effet(D, et); }
  });
  document.addEventListener("change", ev => {
    const e = ev.target.dataset.e;
    if (!e || ev.target.tagName !== "SELECT" || !coffre.contenu) return;
    et[e] = ev.target.value; et.dn = et.on = 1;
    if (e === "dt") { et.df = ""; et.dq = ""; }
    rendre(); document.querySelector(`select[data-e="${e}"]`)?.focus({ preventScroll: true });
  });
  for (const t of ["pointerdown", "keydown", "wheel", "touchmove"]) document.addEventListener(t, () => coffre.toucher(), { passive: true });
  document.addEventListener("visibilitychange", () => { if (mac) return; if (document.hidden) transport?.interrompre(); else { rendre(); transport?.actualiser(); } });
  addEventListener("pagehide", () => { transport?.oublier(); if (!mac) coffre.verrouiller(); });
  addEventListener("resize", () => { const D = coffre.contenu?.finances; if (D) dessiner(D, et); });
  transport?.actualiser();
  rendre();
  mac?.brancher({ et, rendre });
  return { coffre, transport };
}
