/* Appels à l'API REST officielle de GitHub. Seul endroit où la clé est employée : l'en-tête d'autorisation.
   Aucune adresse n'est réglable. Aucun message du serveur n'est relayé, affiché ni journalisé. */
import { ErreurSource } from "./source.js";
import { jourParis } from "./dates.js";

export const API = "https://api.github.com";
const MINUTE = 60000, HEURE = 60 * MINUTE;
export const segment = s => encodeURIComponent(s);

/* « 2030-05-09 12:00:00 UTC » ou « … +0200 ». Cet en-tête peut être invisible au navigateur : rend alors null. */
export function lireExpiration(t) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) (UTC|[+-]\d{4})$/.exec(t || "");
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}${m[3] === "UTC" ? "Z" : m[3].slice(0, 3) + ":" + m[3].slice(3)}`);
  return Number.isNaN(d.getTime()) ? null : jourParis(d);
}

/* Lecture bornée : un corps trop long est abandonné sans être gardé. */
async function lireBorne(r, plafond) {
  if (Number(r.headers.get("content-length")) > plafond) throw new ErreurSource("forme");
  const morceaux = [], lecteur = r.body?.getReader();
  let n = 0;
  if (lecteur) for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    n += value.length;
    if (n > plafond) { lecteur.cancel().catch(() => {}); throw new ErreurSource("forme"); }
    morceaux.push(value);
  }
  const o = new Uint8Array(n);
  let i = 0;
  for (const m of morceaux) { o.set(m, i); i += m.length; }
  return new TextDecoder().decode(o);
}

/* lireCle : () => Promise<clé ou null>. Rend { statut, donnees, etag } pour 200, 201, 304, 409 et 422, sinon lève une ErreurSource. */
export function clientGithub({ lireCle, reseau = (...a) => fetch(...a), maintenant = () => Date.now(), delai = 20000 }) {
  let reprise = 0, secousses = 0, expiration = null;
  async function appeler(methode, chemin, { corps, etag, plafond, signal } = {}) {
    if (reprise > maintenant()) throw new ErreurSource("limite", "Pause demandée par GitHub.", { reprise });
    const cle = await lireCle();
    if (!cle) throw new ErreurSource("accès", "Clé absente.");
    const entetes = { Accept: "application/vnd.github+json", Authorization: "Bearer " + cle, "X-GitHub-Api-Version": "2022-11-28" };
    if (etag) entetes["If-None-Match"] = etag;
    if (corps) entetes["Content-Type"] = "application/json";
    if (signal?.aborted) throw new ErreurSource("hors-ligne", "Lecture abandonnée.");
    const arret = new AbortController(), minuterie = setTimeout(() => arret.abort(), delai);
    let r, donnees = null;
    const couper = () => arret.abort();
    signal?.addEventListener("abort", couper, { once: true });
    try {
      r = await reseau(API + chemin, { method: methode, headers: entetes, body: corps ? JSON.stringify(corps) : undefined, signal: arret.signal,
        cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", mode: "cors", ...(plafond && { redirect: "manual" }) });
      /* plafond : lecture dédiée du coffre. Une redirection n’est jamais suivie : elle signale un dépôt déplacé, pas une panne. */
      if (plafond && (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400 && r.status !== 304))) throw new ErreurSource("renommé", "Redirection refusée.");
      if (plafond && (r.redirected || (r.url && new URL(r.url).origin !== API))) throw new ErreurSource("forme");
      const texte = r.status === 304 ? "" : plafond ? await lireBorne(r, plafond) : await r.text();
      if (texte) donnees = JSON.parse(texte);
    } catch (e) { if (plafond && e instanceof ErreurSource) throw e; if (plafond && r?.ok && e instanceof SyntaxError) throw new ErreurSource("forme", "Réponse refusée."); if (!r || r.ok) throw new ErreurSource("hors-ligne", "GitHub est injoignable."); }
    finally { clearTimeout(minuterie); signal?.removeEventListener("abort", couper); }

    expiration = lireExpiration(r.headers.get("github-authentication-token-expiration")) || expiration;
    const s = r.status;
    if ([200, 201, 304].includes(s)) secousses = 0;
    if ([200, 201, 304, 409, 422].includes(s)) return { statut: s, donnees, etag: r.headers.get("etag") };
    if (s === 401) throw new ErreurSource("accès", "Clé expirée ou refusée.");
    if (s === 403 || s === 429) {
      const attente = Number(r.headers.get("retry-after")), epuise = r.headers.get("x-ratelimit-remaining") === "0";
      if (s === 429 || attente || epuise || /rate limit|abuse/i.test((donnees && donnees.message) || "")) {
        const jusque = attente ? maintenant() + attente * 1000 : epuise ? Number(r.headers.get("x-ratelimit-reset")) * 1000 : maintenant() + MINUTE * 2 ** secousses++;
        /* L'horloge de l'appareil peut être fausse : la pause reste entre une minute et une heure. */
        reprise = Math.min(Math.max(jusque || 0, maintenant() + MINUTE), maintenant() + HEURE);
        throw new ErreurSource("limite", "Pause demandée par GitHub.", { reprise });
      }
      throw new ErreurSource("droits", "Droit manquant.");
    }
    if (s === 404) throw new ErreurSource("introuvable", "Dépôt introuvable.");
    if (s >= 500 || s === 408) throw new ErreurSource("hors-ligne", "GitHub ne répond pas.");
    throw new ErreurSource("erreur", "Réponse inattendue de GitHub (" + s + ").");
  }
  return { appeler, expiration: () => expiration };
}

/* Contrôle avant enregistrement. Lecture seule : le droit d'écrire ne se prouve qu'au premier envoi. */
export async function verifierDepot(client, { proprietaire, depot }) {
  const racine = `/repos/${segment(proprietaire)}/${segment(depot)}`;
  const { donnees: d } = await client.appeler("GET", racine);
  if (!d || typeof d.default_branch !== "string") throw new ErreurSource("erreur", "Réponse inattendue de GitHub.");
  if (d.private !== true || (d.visibility !== undefined && d.visibility !== "private")) throw new ErreurSource("public", "Dépôt public.");
  if (d.full_name && d.full_name.toLowerCase() !== `${proprietaire}/${depot}`.toLowerCase()) throw new ErreurSource("renommé", "Dépôt renommé.");
  if (d.archived || (d.permissions && d.permissions.push === false)) throw new ErreurSource("écriture", "Dépôt en lecture seule.");
  await client.appeler("GET", `${racine}/git/trees/${segment(d.default_branch)}`);
  return { branche: d.default_branch, expiration: client.expiration() };
}
