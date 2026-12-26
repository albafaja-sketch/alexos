import { validerAnnuaire } from "./identites.js";

const erreur = () => new Error("Annuaire local inaccessible. Vérifie le fichier ou le stockage.");
export function ouvrirAnnuaire(base, espace) {
  const cle = "annuaire:" + espace, additionalData = new TextEncoder().encode(cle);
  const canal = typeof BroadcastChannel === "function" ? new BroadcastChannel(cle) : null;
  let changement = () => {};
  if (canal) canal.onmessage = () => changement(null);
  function notifier(liste) {
    changement(liste);
    canal?.postMessage("modifié");
  }
  async function lire() {
    try {
      const fiche = await base.lire("appareil", cle);
      if (fiche === undefined) return [];
      const { secret, iv, chiffre } = fiche;
      const brut = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData }, secret, chiffre);
      return validerAnnuaire(JSON.parse(new TextDecoder().decode(brut)));
    } catch { throw erreur(); }
  }
  async function enregistrer(liste) {
    try {
      const donnees = validerAnnuaire(liste);
      if (!donnees.length) throw erreur();
      const secret = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, secret,
        new TextEncoder().encode(JSON.stringify(donnees)));
      await base.ecrire("appareil", cle, { secret, iv, chiffre });
      notifier(donnees);
    } catch { throw erreur(); }
  }
  return {
    lire, enregistrer,
    suivre(fn) { changement = fn; },
    async importer(fichier) {
      try {
        if (fichier.size > 200000) throw erreur();
        await enregistrer(JSON.parse(await fichier.text()));
      } catch { throw erreur(); }
    },
    async effacer() {
      try { await base.effacer("appareil", cle); notifier([]); } catch { throw erreur(); }
    }
  };
}
