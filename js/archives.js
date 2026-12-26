/* Fichiers du dépôt déjà lus, gardés par empreinte. Reconstructible : l'effacer ne coûte que des appels.
   Au-delà de la limite, le texte des plus vieilles journées est retiré, mais leurs ids de décision restent :
   ils disent si l'archive mérite d'être relue. */
export const LIMITE_ARCHIVES = 10000000, RECENTES = 31;

export function ouvrirArchives(base, espace, limite = LIMITE_ARCHIVES) {
  const cle = x => espace + "|" + x, plage = () => IDBKeyRange.bound(cle(""), cle("￿"));
  let fiches = null, arbre = null;
  /* Un échec d'écriture (stockage plein ou refusé) ne bloque pas la lecture : la mémoire suffit pour la session. */
  const sur = p => p.catch(() => {});
  const garder = f => { fiches.set(f.sha, f); return sur(base.ecrire("archives", cle(f.sha), f)); };
  return {
    async charger() {
      if (fiches) return;
      const m = new Map();
      try { for (const f of await base.tout("archives", plage())) f.sha ? m.set(f.sha, f) : arbre = f; } catch { /* repartir de rien */ }
      fiches = m;
    },
    arbre: () => arbre,
    garderArbre(a) { arbre = a; return sur(base.ecrire("archives", cle("arbre"), a)); },
    lire: sha => fiches.get(sha),
    garder,
    /* Retire les versions disparues du dépôt, puis allège si besoin. Rend le volume restant. */
    async ranger(empreintes) {
      for (const sha of [...fiches.keys()]) if (!empreintes.has(sha)) { fiches.delete(sha); await sur(base.effacer("archives", cle(sha))); }
      let volume = 0;
      for (const f of fiches.values()) volume += f.contenu ? f.contenu.length : 0;
      const vieilles = [...fiches.values()].filter(f => f.jour).sort((a, b) => b.jour.localeCompare(a.jour)).slice(RECENTES);
      while (volume > limite && vieilles.length) {
        const f = vieilles.pop();
        if (f.contenu === null) continue;
        volume -= f.contenu.length;
        await garder({ ...f, contenu: null });
      }
      return volume;
    },
    async effacer() { fiches = new Map(); arbre = null; await base.effacer("archives", plage()); }
  };
}
