/* Ce qui reste sur l'appareil. Une clé par action : jamais de liste réécrite, donc rien à perdre
   si deux fenêtres écrivent en même temps ou si l'application est mise à jour.
   Le numéro « v3 » suit le format des données, pas la version de l'application : ne pas le changer sans reprise. */
import { lireAction } from "./format.js";

/* Actions de dépôts connectés jamais confirmées, tous coffres confondus. Sert à l’accueil d’un appareil déconnecté. */
export function actionsEnReste(stockage = globalThis.localStorage) {
  try { return Object.keys(stockage).filter(k => /^alexos\.v3\.github-[^.]+\.action\./.test(k) && !/^(envoyé|annulé-local)\|/.test(stockage.getItem(k.replace(".action.", ".envoi.")) || "")).length; } catch { return 0; }
}

export function ouvrirCoffre(espace, stockage = globalThis.localStorage) {
  const base = `alexos.v3.${espace}.`, ACTION = base + "action.", ENVOI = base + "envoi.", COPIE = base + "copie";
  const cles = (prefixe, strict = false) => {
    const r = [];
    try { for (let i = 0; i < stockage.length; i++) { const k = stockage.key(i); if (k.startsWith(prefixe)) r.push(k); } } catch (e) { if (strict) throw e; }
    return r;
  };
  const lire = k => { try { return stockage.getItem(k); } catch { return null; } };
  function nettoyerAnnulation(id) {
    if (lire(ENVOI + id) !== "annulé-local|") return;
    const action = lireAction(lire(ACTION + id), id);
    if (!["ajouter", "noter"].includes(action?.type)) return;
    stockage.removeItem(base + "accord." + id);
    stockage.removeItem(ACTION + id);
  }
  for (const k of cles(ENVOI)) {
    try { nettoyerAnnulation(k.slice(ENVOI.length)); } catch { /* Réessayer à la prochaine ouverture. */ }
  }
  return {
    annulerBlocage(id) {
      if (!lire(ENVOI + id)?.startsWith("bloque|") || !this.marquerEnvoi(id, "annulé-local")) return false;
      try { nettoyerAnnulation(id); } catch { /* Le marqueur empêche tout nouvel envoi. */ }
      return true;
    },
    utilisable() { try { stockage.setItem(base + "essai", "1"); stockage.removeItem(base + "essai"); return true; } catch { return false; } },
    /* Rend true seulement si l'action est relue telle quelle : c'est la condition de tout affichage. */
    accord(id) { try { return JSON.parse(lire(base + "accord." + id)); } catch { return null; } },
    garder(action, accord) {
      if (accord) {
        try { stockage.setItem(base + "accord." + action.id, JSON.stringify(accord)); } catch { return false; }
      }
      const k = ACTION + action.id, t = JSON.stringify(action);
      const poser = () => { if (stockage.getItem(k) === null) stockage.setItem(k, t); return stockage.getItem(k) === t; };
      try { return poser(); } catch { /* stockage plein : l’action compte plus que la copie, qui se relit */ }
      try { stockage.removeItem(COPIE); return poser(); } catch { return false; }
    },
    actions: () => cles(ACTION).filter(k => !lire(ENVOI + k.slice(ACTION.length))?.startsWith("annulé-local|")).map(k => lireAction(lire(k), k.slice(ACTION.length))).filter(Boolean),
    marquerEnvoi(id, etat, vu) { try { stockage.setItem(ENVOI + id, etat + "|" + (vu || "")); return true; } catch { return false; } },
    envois: () => new Map(cles(ENVOI).map(k => { const [etat, vu] = (lire(k) || "").split("|"); return [k.slice(ENVOI.length), { etat, vu: vu || null }]; })),
    confirmerEnvois(distantes) {
      const envois = this.envois(), depot = new Map(distantes.map(a => [a.id, a]));
      for (const a of this.actions()) {
        const e = envois.get(a.id);
        // lireAction normalise les champs dans le même ordre des deux côtés.
        if (depot.has(a.id)) {
          const etat = JSON.stringify(a) === JSON.stringify(depot.get(a.id)) ? "envoyé" : "conflit";
          if (e?.etat !== etat) this.marquerEnvoi(a.id, etat, e?.vu);
        }
      }
    },
    nonEnvoyees(index) {
      const envois = this.envois();
      return this.actions().filter(a => {
        const etat = envois.get(a.id)?.etat;
        return etat === "conflit" || (etat !== "envoyé" && !index.has(a.id));
      }).length;
    },
    garderCopie(copie) { try { stockage.setItem(COPIE, JSON.stringify(copie)); return true; } catch { return false; } },
    copie() { try { return JSON.parse(lire(COPIE)); } catch { return null; } },
    effacer() { for (const k of cles(base, true)) stockage.removeItem(k); },
    concerne: cle => cle === null || cle.startsWith(base)
  };
}
