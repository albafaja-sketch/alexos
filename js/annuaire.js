import { simplifierLibelle, validerAnnuaire } from "./identites.js";
import { dateValide, instantValide, jourDe, jourParis, plusJours } from "./dates.js";
import { instant } from "./periodes.js";

const erreur = () => new Error("Données privées inaccessibles. Vérifie le fichier ou le stockage.");
function verifier(tache, libelle, lecture = false) {
  if (typeof tache !== "string" || !tache.trim() || tache.trim() !== tache ||
      typeof libelle !== "string" || libelle.length > 80 || (!lecture && !simplifierLibelle(libelle)) || /[\x00-\x1f]/.test(libelle)) throw erreur();
}
function fichierPrive(x) {
  const ancien = Array.isArray(x);
  if (ancien) x = { format: 1, annuaire: x };
  if (x.format !== 1 || (!ancien && !instant(x.genere_le)) || !("annuaire" in x || "libelles" in x) ||
      Object.keys(x).some(k => !["format", "genere_le", "annuaire", "libelles"].includes(k))) throw erreur();
  if ("annuaire" in x) {
    if (!Array.isArray(x.annuaire) || x.annuaire.some(p => Object.keys(p).some(k => !["code", "prenom", "nom", "matricule"].includes(k)))) throw erreur();
    x.annuaire = validerAnnuaire(x.annuaire);
    if (!x.annuaire.length) throw erreur();
  }
  const ids = new Set();
  if ("libelles" in x && !Array.isArray(x.libelles)) throw erreur();
  for (const ligne of x.libelles || []) {
    const { tache, libelle } = ligne;
    verifier(tache, libelle);
    if (ids.has(tache) || Object.keys(ligne).length !== 2) throw erreur();
    ids.add(tache);
  }
  return x;
}

export function ouvrirAnnuaire(base, espace, aujourdHui = () => jourParis(new Date())) {
  const cle = "annuaire:" + espace, additionalData = new TextEncoder().encode(cle);
  const canal = typeof BroadcastChannel === "function" ? new BroadcastChannel(cle) : null;
  let changement = () => {};
  if (canal) canal.onmessage = () => changement(null);
  function notifier(liste) {
    changement(liste);
    canal?.postMessage("modifié");
  }
  // Même clé de stockage et même contexte authentifié qu’en v9. Pas de migration à la lecture.
  async function lire() {
    try {
      const fiche = await base.lire("appareil", cle);
      let donnees = [];
      if (fiche !== undefined) {
        const { secret, iv, chiffre } = fiche;
        const brut = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData }, secret, chiffre);
        donnees = JSON.parse(new TextDecoder().decode(brut));
      }
      const ancien = Array.isArray(donnees);
      const liste = validerAnnuaire(ancien ? donnees : donnees.annuaire);
      const libelles = new Map(ancien ? [] : donnees.libelles);
      for (const [id, l] of libelles) verifier(id, l.libelle, true);
      // L’IV identifie la révision relue, sans recopier de contenu privé dans le bilan.
      return Object.defineProperties(liste, {
        libelles: { value: libelles },
        revision: { value: fiche ? fiche.iv.join(".") : "vide" }
      });
    } catch { throw erreur(); }
  }
  // Sans Web Locks, seule la file de cette instance est sérialisée.
  let file = Promise.resolve();
  const verrou = async fn => navigator.locks?.request ? navigator.locks.request(cle, fn) : (file = file.then(fn, fn));
  function modifier(fn) {
    return verrou(async () => {
      try {
        const liste = await lire(), { libelles } = liste;
        if (!await fn(liste, libelles)) return false;
        const secret = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, secret,
          new TextEncoder().encode(JSON.stringify({ annuaire: liste, libelles: [...libelles] })));
        await base.ecrire("appareil", cle, { secret, iv, chiffre });
        notifier(liste);
        return true;
      } catch { throw erreur(); }
    });
  }
  return {
    lire,
    suivre(fn) { changement = fn; },
    enregistrer(personnes, avant) {
      return modifier(liste => {
        if (avant && JSON.stringify(avant) !== JSON.stringify(liste)) throw erreur();
        liste.splice(0, liste.length, ...validerAnnuaire(personnes));
        return true;
      });
    },
    definir(id, texte, avant) {
      return modifier((_, l) => {
        if (avant !== undefined && (l.get(id)?.libelle || "") !== avant) throw erreur();
        if (texte === null) return l.delete(id);
        verifier(id, texte);
        l.set(id, { libelle: texte.trim(), manuel: true, depuis: aujourdHui() });
        return true;
      });
    },
    async importer(fichier, confirmer, revision) {
      try {
        if (fichier.size > 200000) throw erreur();
        const x = fichierPrive(JSON.parse(await fichier.text()));
        return await modifier(async (liste, l) => {
          if (revision !== undefined && revision !== liste.revision) throw erreur();
          const bilan = [], vide = !liste.length;
          if (x.annuaire) {
            const difference = (a, b) => a.filter(p => !b.some(q => q.code === p.code)).length;
            bilan.push("Remplacer l’annuaire ? Ajouts : " + difference(x.annuaire, liste) + ". Retraits : " + difference(liste, x.annuaire) + ".");
            liste.splice(0, liste.length, ...x.annuaire);
          }
          let manuels = 0, autres = 0;
          for (const { tache, libelle } of x.libelles || []) {
            const ancien = l.get(tache);
            if (ancien?.libelle === libelle.trim()) continue;
            if (ancien?.manuel) manuels++;
            else if (ancien) autres++;
            l.set(tache, { libelle: libelle.trim(), depuis: aujourdHui() });
          }
          if (manuels || autres) bilan.push("Libellés à remplacer : " + (manuels + autres) + ". Saisies manuelles : " + manuels + ".");
          if (!bilan.length) return true;
          if (!confirmer) return vide && !manuels && !autres;
          return confirmer(bilan.join(" "), liste.revision);
        });
      } catch { throw erreur(); }
    },
    purger(taches, jour, coches = []) {
      return modifier((_, l) => {
        const protegees = new Set(), dernieres = new Map();
        for (const { action, etat } of coches) {
          const id = action.cible;
          if (etat !== "annulé") protegees.add(id);
          const date = instantValide(action.lu_le) ? jourDe(action.lu_le) : jour;
          if (date > (dernieres.get(id) || "")) dernieres.set(id, date);
        }
        let changement = false;
        for (const [id, entree] of l) {
          const t = taches.get(id);
          const coche = t?.coche || t?.cocheTraitee;
          const protegee = coche || protegees.has(id);
          let depuis = null;
          if (!t || t.statut === "fait") {
            // Le délai d’un id jamais reçu ne prouve pas qu’il était déjà fait.
            const dates = [dateValide(entree.depuis) ? entree.depuis : jour];
            if (t && !entree.fait) dates.push(jour);
            if (dernieres.has(id)) dates.push(dernieres.get(id));
            for (const r of t?.reel || []) dates.push(dateValide(r.date) ? r.date : jour);
            if (coche) dates.push(instantValide(coche.lu_le) ? jourDe(coche.lu_le) : jour);
            depuis = dates.sort().pop();
          }
          if (!protegee && depuis && depuis <= plusJours(jour, -30)) {
            l.delete(id); changement = true;
          } else if (depuis !== entree.depuis || (t && !!entree.fait !== (t.statut === "fait"))) {
            entree.depuis = depuis;
            if (t) entree.fait = t.statut === "fait";
            changement = true;
          }
        }
        return changement;
      });
    },
    effacer() {
      return verrou(async () => { await base.effacer("appareil", cle); notifier([]); });
    }
  };
}
