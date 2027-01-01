/* CONTRAT D'UNE SOURCE DE DONNÉES : deux opérations, rien d'autre.

   lireEtat({ aChercher, connus, demande }) -> Promise<{
     journees : [{ nom: "AAAA-MM-JJ", contenu: texte JSON brut }], de la plus récente à la plus ancienne,
     complet  : true si tout id de `aChercher` et des actions du dépôt a été cherché dans TOUT l'historique,
     actions  : [{ nom: id, contenu: texte JSON brut }], toutes les actions v3 du dépôt,
     actionsCompletes : true si cet inventaire est entier,
     ignores  : nombre de fichiers de l'ancien format laissés de côté (facultatif)
   }>
   `connus` : ids dont la décision finale est déjà gardée ici, inutiles à rechercher.
   `demande` : true si le geste vient de la personne. Sinon, une source déjà refusée ne rappelle pas le réseau.
   La source s'arrête de remonter les archives dès que chaque id a une décision. Si l'inventaire est tronqué ou
   trop long pour une seule lecture, elle rend ce qu'elle a avec complet: false. Si le réseau tombe en route,
   elle lève une erreur : la copie précédente reste affichée.

   deposerAction(action, accordLocal) -> Promise<void>
   Crée actions/<id>.json. Rejouable sans risque : si le fichier existe déjà à l'identique, c'est une réussite.
   Ne remplace et ne supprime jamais un fichier.

   Échec : lever une ErreurSource avec un genre parmi
     "hors-ligne"   réseau absent ou dépôt injoignable : réessayer plus tard,
     "accès"        clé absente, expirée ou refusée : garder la copie et les actions, demander une nouvelle clé,
     "introuvable"  dépôt ou branche absents, ou invisibles pour cette clé,
     "écriture"     la clé lit mais ne peut pas écrire,
     "limite"       trop d'appels : `reprise` donne l'instant (ms) avant lequel rien ne repart,
     "occupé"       conflit de branche répété : réessayer à la prochaine actualisation,
     "bloque"       contrôle local des identités, corriger ou annuler sur l’appareil,
     "conflit"      un fichier différent porte déjà cet id : ne pas réessayer, le signaler.
   Un message d'erreur ne contient jamais la clé ni la réponse du serveur. */

export class ErreurSource extends Error {
  constructor(genre, message = genre, plus = {}) { super(message); this.name = "ErreurSource"; this.genre = genre; Object.assign(this, plus); }
}
