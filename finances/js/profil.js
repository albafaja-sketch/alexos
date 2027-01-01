/* Profil publié. N’accepte que des coffres marqués « reel ». Sans coffre validé, chaque rubrique privée reste « non reçue ». */
export const PROFIL = Object.freeze({
  nature: "reel",
  date: d => d >= "2000-01-01" && d <= "2099-12-31",
  source: () => true,
  numero: s => /^[\p{L}\p{N}](?:[\p{L}\p{N} ._\/-]{0,38}[\p{L}\p{N}])?$/u.test(s),
  coordonnees: Object.freeze({
    "téléphone": s => /^\+?\d(?:[ .]?\d){1,14}$/.test(s), "courriel": s => /^[^\s@<>"]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}$/i.test(s),
    "en ligne": s => /^[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}$/i.test(s), "sur place": () => true
  }),
  mots: Object.freeze({
    marque: "Coffre privé", ouvrir: "Ouvrir un fichier de secours", ouvert: "Coffre ouvert en mémoire.",
    choisir: "Choisis le coffre chiffré dans Fichiers. Il reste dans la mémoire de cette page, sans copie ni envoi.",
    inerte: "Référence seule, sans lien. Rien ne s’ouvre et rien n’est appelé d’ici.",
    nature: "Ce coffre n’est pas destiné à cette version", date: "Date hors limites", source: "Source refusée", numero: "Numéro refusé", coordonnee: "Coordonnée refusée"
  })
});
