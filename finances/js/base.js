/* Accès court à IndexedDB. Deux magasins : « appareil » (connexion et clé chiffrée) et « archives » (fichiers lus). */
export function ouvrirBase(nom = "alexos", fabrique = globalThis.indexedDB) {
  let promesse = null;
  const ouvrir = () => promesse || (promesse = new Promise((ok, non) => {
    const r = fabrique.open(nom, 1);
    r.onupgradeneeded = () => { for (const m of ["appareil", "archives"]) r.result.createObjectStore(m); };
    r.onsuccess = () => {
      const lacher = () => { promesse = null; };
      r.result.onclose = lacher;
      r.result.onversionchange = () => { r.result.close(); lacher(); };
      ok(r.result);
    };
    r.onerror = () => { promesse = null; non(r.error); };
  }));
  async function faire(magasin, mode, geste) {
    let t;
    try { t = (await ouvrir()).transaction(magasin, mode); }
    catch { promesse = null; t = (await ouvrir()).transaction(magasin, mode); /* connexion perdue en arrière-plan */ }
    return new Promise((ok, non) => {
      const r = geste(t.objectStore(magasin));
      t.oncomplete = () => ok(r ? r.result : undefined);
      t.onerror = t.onabort = () => non(t.error);
    });
  }
  return {
    lire: (m, cle) => faire(m, "readonly", s => s.get(cle)),
    tout: (m, plage) => faire(m, "readonly", s => s.getAll(plage)),
    ecrire: (m, cle, valeur) => faire(m, "readwrite", s => { s.put(valeur, cle); }),
    effacer: (m, cle) => faire(m, "readwrite", s => { s.delete(cle); })
  };
}
