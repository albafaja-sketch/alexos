/* Détails : chaque tableau publié par le moteur, avec filtre et recherche. Aucune valeur n’est recalculée. */
import { e2, jma, mois } from "./format.js";
import { neutre } from "./lecture.js";

const PAR_PAGE = 60, M = c => c === null ? "—" : `<span class="mt ${c < 0 ? "neg" : ""}">${e2(c)}</span>`;
const simple = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plat = t => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
export const cherche = (q, textes) => { const s = simple(plat(textes.filter(x => typeof x === "string").join(" "))); return simple(q).split(/\s+/).every(m => s.includes(m)); };
/* Les textes reçus sont neutralisés, les choix de la personne ne le sont pas : on compare en clair. */
const eg = (v, c) => plat(String(v)) === String(c);
const cellule = (v, g) => g === "m" ? M(v) : v === null || v === "" ? "—" : g === "d" ? jma(v) : /^\d{4}-\d\d$/.test(v) ? mois(v) : v;
export const select = (k, nom, liste, choisi) => `<label class="sel"><span class="vh">${nom}</span><select data-e="${k}">${liste.map(([v, t]) => `<option value="${v}" ${eg(v, plat(String(choisi))) ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
export const recherche = (k, q, nom = "Rechercher") => `<input type="search" data-e="${k}" value="${neutre(q)}" placeholder="${nom}" aria-label="${nom}" autocomplete="off" autocapitalize="none" spellcheck="false">`;

const lot = (X, ecran) => (X.details || []).filter(t => t.e === ecran);
const choisi = (X, et, ecran) => { const l = lot(X, ecran); return l.find(t => eg(t.t, et.dt)) || l[0]; };

/* Bloc « Détails » placé au bas d’un écran. */
export function bloc(X, et, ecran, titre = "Tous les détails") {
  const l = lot(X, ecran), t = choisi(X, et, ecran);
  if (!l.length) return "";
  return `<section class="c" id="details"><h2>${titre}</h2><div class="outils">${select("dt", "Tableau", l.map(x => [x.t, x.t]), t.t)}<span id="filtre">${filtre(t, et)}</span>${recherche("dq", et.dq)}</div><div id="dz">${zone(X, et, ecran)}</div></section>`;
}
const filtre = (t, et) => t.f === null ? "" : select("df", t.c[t.f][0], valeurs(t).map(v => [v, cellule(v, "t")]), filtreActif(t, et));
const valeurs = t => [...new Set(t.l.map(l => l[t.f]))], filtreActif = (t, et) => valeurs(t).find(v => eg(v, et.df)) ?? valeurs(t)[0];

export function zone(X, et, ecran) {
  const t = choisi(X, et, ecran), cols = t.c.map((c, i) => i).filter(i => i !== t.f), f = t.f === null || et.dq ? null : filtreActif(t, et);
  const l = t.l.filter(x => (f === null || x[t.f] === f) && (!et.dq || cherche(et.dq, x))), vus = l.slice(0, PAR_PAGE * et.dn), garde = cols.filter(i => vus.some(x => x[i] !== null && x[i] !== "" && x[i] !== "—"));
  if (!vus.length) return `<div class="pt mt14">Aucune ligne.</div>`;
  const suite = l.length > vus.length ? `<button class="lien" data-plus="dn">Voir la suite (${l.length - vus.length})</button>` : "";
  if (innerWidth <= 760 || garde.length <= 3) return vus.map(x => rang(t, x, garde)).join("") + suite;
  return `<div class="large"><table><thead><tr>${garde.map(i => `<th class="${t.c[i][1] === "m" ? "dr" : ""}">${t.c[i][0]}</th>`).join("")}</tr></thead><tbody>${vus.map(x => `<tr>${garde.map(i => `<td class="${t.c[i][1] === "m" ? "dr" : t.c[i][1] === "d" ? "nw" : ""}">${cellule(x[i], t.c[i][1])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${suite}`;
}
/* Petit écran : un titre, un montant, le reste dessous. */
function rang(t, x, cols) {
  const titre = cols.find(i => t.c[i][1] === "t" && x[i]) ?? cols[0], montant = cols.find(i => t.c[i][1] === "m" && x[i] !== null);
  const reste = cols.filter(i => i !== titre && i !== montant && x[i] !== null && x[i] !== "" && x[i] !== "—");
  return `<div class="li"><div class="n">${cellule(x[titre], t.c[titre][1])}<span>${reste.map(i => `${cols.length > 3 ? t.c[i][0] + " " : ""}${cellule(x[i], t.c[i][1])}`).join(" · ")}</span></div>${montant === undefined ? "" : `<div class="m">${M(x[montant])}</div>`}</div>`;
}

/* ---------- Opérations ---------- */
export const ops = (X, et) => (X.operations || []).filter(o => (et.om === "*" || o.k === et.om) && (et.oc === "*" || eg(o.cat, et.oc)) && (et.ob === "*" || eg(o.compte, et.ob)) && (et.oe === "*" || eg(o.env || "-", et.oe)) && (!et.oq || cherche(et.oq, [o.l, o.cat, o.sous])));
export const ligneOp = o => `<div class="li"><div class="j"><b>${+o.d.slice(8)}</b>${jma(o.d).split(" ").slice(1).join(" ").replace(/ \d{4}$/, "")}</div><div class="n">${o.l}<span>${o.cat}${o.sous ? " · " + o.sous : ""} · ${o.compte}</span></div><div class="m">${o.m < 0 ? `<span class="vt">+ ${e2(-o.m)}</span>` : M(o.m)}</div></div>`;
export function zoneOps(X, et) {
  const l = ops(X, et), vus = l.slice(0, PAR_PAGE * et.on), somme = l.reduce((s, o) => s + o.m, 0), cats = new Map();
  for (const o of l) cats.set(o.cat, (cats.get(o.cat) || 0) + o.m);
  const tri = [...cats].sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...tri.map(c => c[1]));
  return `<div class="g"><section class="c s5"><h2>Total des opérations affichées</h2><div class="gros"><span class="mt">${e2(somme)}</span></div><div class="pt">${l.length} opération${l.length > 1 ? "s" : ""}, remboursements déduits</div>${et.oc === "*" ? tri.slice(0, 12).map(([c, m]) => `<button class="dette cat" data-k="oc" data-v="${c}"><span class="entre"><span>${c}</span><b class="mt">${e2(m)}</b></span><span class="barre"><i data-l="${Math.max(1, m / mx * 100)}"></i></span></button>`).join("") : `<button class="lien" data-k="oc" data-v="*">Toutes les catégories</button>`}</section>
<section class="c s7"><h2>Opérations</h2>${vus.map(ligneOp).join("") || `<div class="pt">Aucune opération.</div>`}${l.length > vus.length ? `<button class="lien" data-plus="on">Voir la suite (${l.length - vus.length})</button>` : ""}</section></div>`;
}
