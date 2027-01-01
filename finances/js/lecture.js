/* Lecture stricte des documents Finances, reçus du coffre déchiffré ou du Mac. Les montants sont des centimes entiers
   établis par le moteur. Tout texte est neutralisé ici, une fois, avant d’entrer dans une page. */
import { dateValide, instantValide } from "./dates.js";
import { champsExacts, exigerPrive as exiger, RefusPrive } from "./enveloppe.js";

const RACINE = ["schema", "version", "nature", "genere_le", "administratif", "animaux", "finances"];
const DOCUMENT = ["schema", "version", "lu_le", "genere_le", "jour", "moteur", "conforme", "paie", "comptes", "aujourdhui", "enveloppes", "avenir", "impots", "epargne", "simulateur", "patrimoine", "salaire"];
const CACHES = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/u, SIGNES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const neutre = t => String(t).replace(/[&<>"']/g, c => SIGNES[c]);
const MAX_DETAILS = 8 * 1024 * 1024;

function parcourir(x, lieu, long = 200, profondeur = 0) {
  exiger(profondeur < 12, "Contenu trop profond", lieu);
  if (x === null || typeof x === "boolean") return x;
  if (typeof x === "number") { exiger(Number.isSafeInteger(x), "Nombre refusé", lieu); return x; }
  if (typeof x === "string") { exiger(x.length <= long && !CACHES.test(x), "Texte refusé", lieu); return neutre(x); }
  if (Array.isArray(x)) return Object.freeze(x.map(y => parcourir(y, lieu, long, profondeur + 1)));
  const r = {};
  for (const [k, y] of Object.entries(x)) { exiger(/^[\w-]{1,40}$/.test(k) && k !== "__proto__", "Champ refusé", lieu); r[k] = parcourir(y, lieu, long, profondeur + 1); }
  return Object.freeze(r);
}

export function lireFinances(f) {
  exiger(f?.schema === "alexos.finances.application", "Document inconnu", "finances");
  exiger(f.version === 1, "Version plus récente que cette page");
  champsExacts(f, DOCUMENT, "finances");
  exiger(instantValide(f.lu_le) && instantValide(f.genere_le) && dateValide(f.jour) && dateValide(f.paie), "Date illisible", "finances");
  exiger(Array.isArray(f.comptes) && Array.isArray(f.simulateur) && f.simulateur.every(s => Array.isArray(s) && s.length === 10), "Liste attendue", "finances");
  return parcourir(f, "finances");
}
/* Opérations : [jour, mois de budget, compte, libellé, centimes, catégorie, sous-catégorie, enveloppe], noms repris de `noms`. */
export function lireOperations(o) {
  exiger(o?.schema === "alexos.finances.operations" && o.version === 1 && Array.isArray(o.lignes) && Array.isArray(o.noms), "Opérations illisibles");
  const noms = parcourir(o.noms, "operations");
  return Object.freeze(o.lignes.map(l => {
    exiger(Array.isArray(l) && l.length === 8 && dateValide(l[0]) && /^\d{4}-\d\d$/.test(l[1]) && Number.isSafeInteger(l[4]) && [l[2], l[5], l[6]].every(i => typeof noms[i] === "string"), "Opération refusée");
    return Object.freeze({ d: l[0], k: l[1], compte: noms[l[2]], l: parcourir(l[3], "operations"), m: l[4], cat: noms[l[5]], sous: noms[l[6]], env: l[7] === null ? null : noms[l[7]] });
  }));
}
export function lireTableaux(t) {
  exiger(Array.isArray(t) && t.every(x => typeof x.t === "string" && Array.isArray(x.c) && Array.isArray(x.l) && x.l.every(l => Array.isArray(l) && l.length === x.c.length)), "Tableaux illisibles");
  return parcourir(t, "details", 700);
}
function ouvrirRacine(brut) {
  let x;
  try { x = JSON.parse(brut); } catch { throw new RefusPrive("Contenu JSON illisible"); }
  champsExacts(x, RACINE, "coffre");
  exiger(x.schema === "alexos.prive" && x.version === 2 && x.nature === "reel", "Coffre inconnu");
  exiger(x.administratif === null && x.animaux === null && x.finances?.schema?.startsWith("alexos.finances.") && x.finances.schema !== "alexos.finances.prive", "Ce fichier est celui d’AlexOS, pas de Finances");
  return x.finances;
}
export const lireDocument = brut => lireFinances(ouvrirRacine(brut));

/* Second fichier, compressé : toutes les opérations et tous les tableaux. Même instant que le premier, sinon il est laissé de côté. */
export async function lireComplement(brut, genere_le) {
  const f = ouvrirRacine(brut);
  champsExacts(f, ["schema", "version", "genere_le", "gz"], "complément");
  exiger(f.schema === "alexos.finances.complement" && f.version === 1 && typeof f.gz === "string", "Complément inconnu");
  if (f.genere_le !== genere_le) return null;
  const flux = new Blob([Uint8Array.from(atob(f.gz), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip")).getReader(), morceaux = [];
  let n = 0;
  for (;;) { const { done, value } = await flux.read(); if (done) break; n += value.length; exiger(n <= MAX_DETAILS, "Complément trop volumineux"); morceaux.push(value); }
  const x = JSON.parse(await new Blob(morceaux).text());
  return { operations: lireOperations(x.operations), details: lireTableaux(x.details) };
}
