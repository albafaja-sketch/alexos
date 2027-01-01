/* Le coffre en mémoire. Fermé, seules les enveloppes chiffrées restent. Le mot de passe et le clair ne sont écrits nulle part.
   Contenu ouvert : { finances, operations, details }, les deux derniers null si le complément manque ou date d’un autre instant. */
import { dechiffrer, RefusPrive } from "./enveloppe.js";
import { lireComplement, lireDocument } from "./lecture.js";

export const DELAI = 5 * 60000;
export function ouvrirCoffre({ temps = () => Date.now(), lire = lireDocument, ouvrir = dechiffrer } = {}) {
  let enveloppe = null, second = null, contenu = null, geste = 0, tour = 0, minuterie, borne = null, manuel = false, changer = () => {};
  const fermer = () => { clearTimeout(minuterie); contenu = null; tour++; };
  const armer = () => { clearTimeout(minuterie); geste = temps(); minuterie = setTimeout(() => { if (contenu) { fermer(); changer(); } }, DELAI); };
  const memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return {
    suivre(f) { changer = f; },
    get present() { return enveloppe !== null; },
    get contenu() { if (contenu && temps() - geste >= DELAI) { fermer(); queueMicrotask(changer); } return contenu; },
    /* Fichier choisi à la main : il passe avant celui du dépôt jusqu’à la fermeture de la page. */
    choisir(e) { fermer(); enveloppe = e; second = null; borne = null; manuel = true; changer(); },
    /* Interface attendue par transport.js : proposer et perdre. */
    proposer(e, c = null) { if (manuel || (enveloppe && memes(e, enveloppe) && memes(c, second))) return; fermer(); enveloppe = e; second = c; changer(); },
    perdre(garder) { if (manuel) return; if (!garder) { fermer(); enveloppe = second = null; } changer(); },
    async deverrouiller(phrase) {
      if (!enveloppe) throw new RefusPrive("Aucun fichier reçu");
      const ici = ++tour, [clair, plus] = await Promise.all([ouvrir(enveloppe, phrase), second ? ouvrir(second, phrase).catch(() => null) : null]), finances = lire(clair);
      const c = plus ? await lireComplement(plus, finances.genere_le).catch(() => null) : null;
      if (ici !== tour) throw new RefusPrive("Ouverture interrompue");
      if (borne && Date.parse(finances.genere_le) < borne) throw new RefusPrive("Ce fichier est plus ancien que le précédent");
      contenu = { finances, operations: c?.operations || null, details: c?.details || null };
      borne = Date.parse(finances.genere_le); armer(); changer();
    },
    toucher() { if (this.contenu) armer(); },
    verrouiller() { fermer(); changer(); }
  };
}
