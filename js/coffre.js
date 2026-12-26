/* Ce qui reste sur l'appareil. Une clé par action : jamais de liste réécrite, donc rien à perdre
   si deux fenêtres écrivent en même temps ou si l'application est mise à jour.
   Le numéro « v3 » suit le format des données, pas la version de l'application : ne pas le changer sans reprise. */
import { lireAction } from "./format.js";

/* Actions de dépôts connectés jamais confirmées, tous coffres confondus. Sert à l’accueil d’un appareil déconnecté. */
export function actionsEnReste(stockage = globalThis.localStorage) {
  try { return Object.keys(stockage).filter(k => /^alexos\.v3\.github-[^.]+\.action\./.test(k) && !(stockage.getItem(k.replace(".action.", ".envoi.")) || "").startsWith("envoyé")).length; } catch { return 0; }
}

export function ouvrirCoffre(espace, stockage = globalThis.localStorage) {
  const base = `alexos.v3.${espace}.`, ACTION = base + "action.", ENVOI = base + "envoi.", COPIE = base + "copie";
  const cles = prefixe => {
    const r = [];
    try { for (let i = 0; i < stockage.length; i++) { const k = stockage.key(i); if (k.startsWith(prefixe)) r.push(k); } } catch { /* stockage indisponible */ }
    return r;
  };
  const lire = k => { try { return stockage.getItem(k); } catch { return null; } };
  return {
    utilisable() { try { stockage.setItem(base + "essai", "1"); stockage.removeItem(base + "essai"); return true; } catch { return false; } },
    /* Rend true seulement si l'action est relue telle quelle : c'est la condition de tout affichage. */
    garder(action) {
      const k = ACTION + action.id, t = JSON.stringify(action);
      const poser = () => { if (stockage.getItem(k) === null) stockage.setItem(k, t); return stockage.getItem(k) === t; };
      try { return poser(); } catch { /* stockage plein : l’action compte plus que la copie, qui se relit */ }
      try { stockage.removeItem(COPIE); return poser(); } catch { return false; }
    },
    actions: () => cles(ACTION).map(k => lireAction(lire(k), k.slice(ACTION.length))).filter(Boolean),
    marquerEnvoi(id, etat, vu) { try { stockage.setItem(ENVOI + id, etat + "|" + (vu || "")); return true; } catch { return false; } },
    envois: () => new Map(cles(ENVOI).map(k => { const [etat, vu] = (lire(k) || "").split("|"); return [k.slice(ENVOI.length), { etat, vu: vu || null }]; })),
    confirmerEnvois(distantes) {
      const envois = this.envois(), depot = new Map(distantes.map(a => [a.id, a]));
      for (const a of this.actions()) {
        const e = envois.get(a.id);
        // lireAction normalise les champs dans le même ordre des deux côtés.
        if (e?.etat !== "envoyé" && depot.has(a.id) && JSON.stringify(a) === JSON.stringify(depot.get(a.id)))
          this.marquerEnvoi(a.id, "envoyé", e?.vu);
      }
    },
    garderCopie(copie) { try { stockage.setItem(COPIE, JSON.stringify(copie)); return true; } catch { return false; } },
    copie() { try { return JSON.parse(lire(COPIE)); } catch { return null; } },
    effacer() { for (const k of cles(base)) try { stockage.removeItem(k); } catch { /* stockage indisponible */ } },
    concerne: cle => cle === null || cle.startsWith(base)
  };
}
