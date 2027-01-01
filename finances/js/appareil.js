/* Connexion de cet appareil. La clé GitHub est chiffrée par une clé WebCrypto non exportable, propre au navigateur.
   Cela évite de la garder en clair, mais n'arrête pas un script malveillant exécuté dans la page : voir la documentation.
   La clé n'est rendue que par cle(), et seul js/github.js l'emploie, dans l'en-tête d'autorisation. */
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
export const lieuSur = (lieu = globalThis) => lieu.isSecureContext === true
  && (lieu.location.protocol === "https:" || (lieu.location.protocol === "http:" && LOCAL.has(lieu.location.hostname)));

export const ressembleACle = t => /(github_pat_|gh[a-z]_)[A-Za-z0-9_]{10,}/.test(t);

/* Contrôles avant tout appel. Rend un message, ou null si la saisie convient. */
export function refusSaisie({ proprietaire, depot, prenom, cle }) {
  if ([proprietaire, depot, prenom].some(ressembleACle)) return "Une clé se trouve dans un autre champ que « Clé ». Efface-la et recommence.";
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(proprietaire)) return "Le propriétaire est le nom du compte GitHub, sans espace ni barre.";
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(depot) || /^\.+$/.test(depot)) return "Le dépôt s’écrit sans espace, sans barre et sans le nom du propriétaire.";
  if (!prenom || prenom.length > 30) return "Écris ton prénom, en 30 lettres au plus.";
  if (/^(lou|claude)$/i.test(prenom)) return "Ce prénom est réservé aux actions de Lou et de Claude.";
  if (/^ghp_/.test(cle)) return "C’est une clé classique : elle ouvrirait tous tes dépôts, et pas seulement celui-ci. Crée une clé à portée fine, limitée à ce dépôt.";
  if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(cle)) return "Cette clé n’a pas la forme attendue. Une clé à portée fine commence par github_pat_.";
  return null;
}

export function ouvrirAppareil(base, lieu = globalThis) {
  const lie = c => new TextEncoder().encode(`${c.proprietaire}/${c.depot}`.toLowerCase());
  const fiche = () => base.lire("appareil", "connexion");
  return {
    permis: () => lieuSur(lieu),
    async lire() {
      const c = await fiche();
      return c ? { proprietaire: c.proprietaire, depot: c.depot, branche: c.branche, prenom: c.prenom, expiration: c.expiration } : null;
    },
    async enregistrer({ proprietaire, depot, branche, prenom, expiration = null, cle }) {
      if (!lieuSur(lieu)) throw new Error("Page non protégée : la clé n’est pas enregistrée.");
      const secret = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const c = { proprietaire, depot, branche, prenom, expiration, secret, iv: crypto.getRandomValues(new Uint8Array(12)) };
      c.chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv: c.iv, additionalData: lie(c) }, secret, new TextEncoder().encode(cle));
      await base.ecrire("appareil", "connexion", c);
    },
    /* null si la clé est absente ou ne se déchiffre plus : il faut alors la saisir de nouveau. */
    async cle() {
      try {
        const c = await fiche();
        return c ? new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: c.iv, additionalData: lie(c) }, c.secret, c.chiffre)) : null;
      } catch { return null; }
    },
    async dater(expiration) { const c = await fiche(); if (c && c.expiration !== expiration) await base.ecrire("appareil", "connexion", { ...c, expiration }); },
    oublier: () => base.effacer("appareil", "connexion")
  };
}
