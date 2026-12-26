/* Source GitHub, conforme à js/source.js. Lit journees/ et actions/ (format v3), crée seulement dans actions/.
   Quand rien n'a changé, une actualisation coûte un seul appel, conditionnel. */
import { verifierAction } from "./identites.js";
import { ErreurSource } from "./source.js";
import { segment } from "./github.js";
import { estActionV2, lireAction, lireJournee } from "./format.js";
import { RECENTES } from "./archives.js";

const FICHIER = /^(journees|actions)\/([^/]+)\.json$/, JOUR = /^\d{4}-\d{2}-\d{2}$/;
const RACINE_V2 = new Set(["journee.json", "objectifs.json"]);
const TAILLE = { journees: 2000000, actions: 100000 };
const EN_PARALLELE = 6, RESERVE = 100;

export function decoder64(t) { return new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, "")), c => c.charCodeAt(0))); }
export function encoder64(t) { let s = ""; for (const o of new TextEncoder().encode(t)) s += String.fromCharCode(o); return btoa(s); }

const analyser = t => { try { return JSON.parse(t); } catch { return undefined; } };
const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === "object" ? Object.keys(x).sort().map(k => [k, canon(x[k])]) : x;
const memeContenu = (a, b) => a === b || (analyser(a) !== undefined && JSON.stringify(canon(analyser(a))) === JSON.stringify(canon(analyser(b))));
const idsDecides = t => { const x = analyser(t), r = x && x.resultats; return r && typeof r === "object" && !Array.isArray(r) ? Object.keys(r) : []; };

/* budget : nombre maximal de fichiers lus en une fois. Le reste suit à l'actualisation suivante, sans relire les premiers. */
export function sourceGithub({ client, proprietaire, depot, branche, archives, annuaire, budget = 500, attendre = ms => new Promise(ok => setTimeout(ok, ms)) }) {
  const racine = `/repos/${segment(proprietaire)}/${segment(depot)}`;
  let refus = null, refusEcriture = null, dernierDepot = -Infinity;

  async function inventaire() {
    const garde = archives.arbre();
    const r = await client.appeler("GET", `${racine}/git/trees/${segment(branche)}?recursive=1`, { etag: garde && garde.etag });
    if (r.statut === 304 && garde) return garde;
    const a = { etag: r.etag, tronque: false, fichiers: [], racineV2: 0 };
    if (r.statut !== 409) { /* 409 : dépôt encore vide */
      if (!r.donnees || !Array.isArray(r.donnees.tree)) throw new ErreurSource("erreur", "Inventaire illisible.");
      a.tronque = r.donnees.truncated === true;
      for (const e of r.donnees.tree) {
        if (e.type !== "blob") continue;
        const m = FICHIER.exec(e.path);
        if (m && (m[1] === "actions" || JOUR.test(m[2]))) a.fichiers.push({ dossier: m[1], nom: m[2], sha: e.sha, taille: e.size || 0 });
        else if (RACINE_V2.has(e.path)) a.racineV2++;
      }
    }
    await archives.garderArbre(a);
    return a;
  }

  async function lire({ aChercher = [], connus = [] }) {
    await archives.charger();
    const arbre = await inventaire(), connu = new Set(connus);
    let reste = budget, partiel = false;
    /* Rend le texte du fichier, ou null si cette lecture a déjà fait assez d'appels. */
    async function contenu(f, reserve = 0) {
      const garde = archives.lire(f.sha);
      if (garde && garde.contenu !== null) return garde.contenu;
      if (f.taille > TAILLE[f.dossier]) return "";
      if (reste <= reserve) { partiel = true; return null; }
      reste--;
      const { statut, donnees } = await client.appeler("GET", `${racine}/git/blobs/${segment(f.sha)}`);
      if (statut !== 200 || !donnees || donnees.encoding !== "base64") throw new ErreurSource("erreur", "Fichier illisible.");
      const texte = decoder64(donnees.content);
      await archives.garder(f.dossier === "journees" ? { sha: f.sha, jour: f.nom, contenu: texte, ids: idsDecides(texte) } : { sha: f.sha, contenu: texte });
      return texte;
    }

    const jours = arbre.fichiers.filter(f => f.dossier === "journees").sort((a, b) => b.nom.localeCompare(a.nom));
    if (jours.length) await contenu(jours[0]);

    const fichiers = arbre.fichiers.filter(f => f.dossier === "actions"), textes = new Array(fichiers.length).fill(null);
    let i = 0, echec = null;
    await Promise.all(Array.from({ length: EN_PARALLELE }, async () => {
      while (i < fichiers.length && !echec) { const k = i++; try { textes[k] = await contenu(fichiers[k], Math.min(RESERVE, budget / 2)); } catch (e) { echec = echec || e; } }
    }));
    if (echec) throw echec; /* au premier échec, plus aucun appel ne part */
    const lues = fichiers.map((f, k) => ({ nom: f.nom, contenu: textes[k] })).filter(f => f.contenu !== null);
    const actions = lues.filter(f => !estActionV2(f.contenu)), actionsCompletes = !arbre.tronque && !partiel;

    /* Remonter les journées jusqu'à la décision de chaque id. Au-delà, ne rendre que ce qui est déjà ici, sans trou. */
    const cherches = new Set([...aChercher, ...actions.filter(f => lireAction(f.contenu, f.nom)).map(f => f.nom)].filter(id => !connu.has(id)));
    const journees = [];
    let lisible = false, suite = true;
    for (const f of jours) {
      const garde = archives.lire(f.sha);
      if (lisible && !cherches.size && !(suite && garde && garde.contenu !== null && journees.length < RECENTES)) break;
      if (lisible && garde && garde.contenu === null && !garde.ids.some(id => cherches.has(id))) { suite = false; continue; }
      const texte = await contenu(f);
      if (texte === null) break;
      journees.push({ nom: f.nom, contenu: texte });
      for (const id of idsDecides(texte)) cherches.delete(id);
      lisible = lisible || lireJournee(texte, f.nom).ok;
    }
    if (!arbre.tronque) await archives.ranger(new Set(arbre.fichiers.map(f => f.sha)));
    return { journees, actions, actionsCompletes, complet: !arbre.tronque && !partiel, ignores: arbre.racineV2 + lues.length - actions.length };
  }

  async function existant(id) {
    const { statut, donnees } = await client.appeler("GET", `${racine}/contents/actions/${segment(id)}.json?ref=${segment(branche)}`);
    return statut === 200 && donnees && donnees.encoding === "base64" ? decoder64(donnees.content) : null;
  }

  return {
    async lireEtat(options = {}) {
      if (options.demande) refus = refusEcriture = null;
      if (refus) throw refus;
      try { return await lire(options); }
      catch (e) {
        const x = e.genre === "droits" ? new ErreurSource("accès", "La clé ne permet pas de lire le contenu.") : e;
        /* Un refus ne se répète pas tout seul : il faut une nouvelle clé ou un geste. */
        if (["accès", "introuvable"].includes(x.genre)) refus = x;
        throw x;
      }
    },
    async deposerAction(action, accord) {
      if (refusEcriture) throw refusEcriture;
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(action.id)) throw new ErreurSource("conflit", "Identifiant impossible à déposer.");
      const texte = JSON.stringify(action);
      for (let essai = 0; essai < 3; essai++) {
        /* GitHub demande au moins une seconde entre deux écritures. */
        const pause = Math.min(2000, Math.max(dernierDepot + 1000 - performance.now(), 1000 * essai));
        if (pause > 0) await attendre(pause);
        if (annuaire && (action.texte || action.titre)) {
          try { verifierAction(action, await annuaire.lire(), accord); }
          catch { throw new ErreurSource("bloque", "Envoi bloqué par le contrôle local."); }
        }
        dernierDepot = performance.now();
        let r;
        /* Aucune empreinte n'est jointe : GitHub ne peut alors que créer, jamais remplacer. */
        try { r = await client.appeler("PUT", `${racine}/contents/actions/${segment(action.id)}.json`, { corps: { message: "Action " + action.id, content: encoder64(texte), branch: branche } }); }
        catch (e) {
          if (e.genre !== "droits") throw e;
          throw refusEcriture = new ErreurSource("écriture", "La clé ne permet pas d’écrire.");
        }
        if (r.statut === 201) {
          await archives.charger();
          if (r.donnees && r.donnees.content && r.donnees.content.sha) await archives.garder({ sha: r.donnees.content.sha, contenu: texte });
          return;
        }
        if (r.statut === 422) {
          const deja = await existant(action.id);
          if (deja !== null && memeContenu(deja, texte)) return;
          throw new ErreurSource("conflit", "Un autre fichier porte déjà cet identifiant.");
        }
        if (r.statut !== 409) throw new ErreurSource("erreur", "Réponse inattendue de GitHub.");
      }
      throw new ErreurSource("occupé", "La branche change en même temps.");
    }
  };
}
