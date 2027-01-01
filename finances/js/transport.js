/* Coffre chiffré déposé dans le dépôt privé déjà connecté. Lecture seule, deux fichiers, une seule branche, mémoire seule.
   Ce module ne voit que du chiffré : ni phrase, ni clé de déchiffrement, ni clair. Rien n’est écrit, archivé ni journalisé.
   Tout doute ferme : le contenu ouvert est effacé avant que l’état change.. */
import { instantParis } from "./dates.js";
import { lireEnveloppe, MAX_FICHIER, RefusPrive } from "./enveloppe.js";
import { segment } from "./github.js";
import { ErreurSource } from "./source.js";

export const CHEMIN_COFFRE = "coffre-prive/finances.json", CHEMIN_COMPLEMENT = "coffre-prive/finances-details.json";
/* Base64 du plus gros fichier permis, retours à la ligne et champs autour compris. */
export const PLAFOND_COFFRE = 400000, PLAFOND_DEPOT = 100000;
/* Une panne passagère garde le chiffré déjà reçu. Tout autre échec l’oublie aussi. */
const PASSAGERS = new Set(["hors-ligne", "limite"]);
/* Après un refus, seul un geste de la personne relance un appel. */
const REFUS = new Set(["accès", "droits", "introuvable", "public", "renommé", "branche"]);

const nomSur = ({ proprietaire, depot, branche }) => [proprietaire, depot, branche].every(x => typeof x === "string")
  && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(proprietaire) && /^[A-Za-z0-9._-]{1,100}$/.test(depot) && !/^\.+$/.test(depot)
  && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/.test(branche) && !branche.includes("..");

/* Le dépôt doit être, à cet instant, le même, privé, avec la même branche principale. « interne » n’est pas privé. */
export function verifierPrive(d, { proprietaire, depot, branche }) {
  if (!d || typeof d !== "object" || typeof d.full_name !== "string") throw new ErreurSource("forme");
  if (d.private !== true || (d.visibility !== undefined && d.visibility !== "private")) throw new ErreurSource("public");
  if (d.full_name.toLowerCase() !== `${proprietaire}/${depot}`.toLowerCase()) throw new ErreurSource("renommé");
  if (d.default_branch !== branche) throw new ErreurSource("branche");
}
/* Réponse « contents » : le contenu est pris ici même. Aucune adresse reçue, dont download_url, n’est suivie. */
export function lireReponse(d, chemin = CHEMIN_COFFRE) {
  const refuser = () => { throw new ErreurSource("forme"); };
  if (!d || typeof d !== "object" || d.type !== "file" || d.path !== chemin || d.encoding !== "base64" || typeof d.content !== "string") refuser();
  if (!Number.isInteger(d.size) || d.size < 1 || d.size > MAX_FICHIER) refuser();
  let texte;
  try {
    const o = Uint8Array.from(atob(d.content.replace(/[\r\n]/g, "")), c => c.charCodeAt(0));
    if (o.length !== d.size) refuser();
    texte = new TextDecoder("utf-8", { fatal: true }).decode(o);
  } catch { refuser(); }
  try { return lireEnveloppe(texte); } catch (e) { if (e instanceof RefusPrive) refuser(); throw e; }
}

/* lire(chemin, { plafond, signal }) : un GET vers l’API, rien d’autre. prive : le coffre en mémoire. */
export function ouvrirTransport({ lire, prive, horloge = () => new Date(), ...depot }) {
  const permis = nomSur(depot), racine = `/repos/${segment(depot.proprietaire)}/${segment(depot.depot)}`;
  let etat = Object.freeze({ statut: permis ? "jamais" : "branche", verifie_le: null, recu_le: null }), encours = null, tour = 0, arret = null, refus = !permis, changer = () => {};
  const poser = plus => { etat = Object.freeze({ ...etat, ...plus }); };

  async function cycle(ici, signal) {
    const encore = () => ici === tour;
    try {
      verifierPrive((await lire(racine, { plafond: PLAFOND_DEPOT, signal })).donnees, depot);
      if (!encore()) return;
      const chercher = chemin => lire(`${racine}/contents/${chemin}?ref=${segment(depot.branche)}`, { plafond: PLAFOND_COFFRE, signal });
      /* Le complément est facultatif : sans lui, les écrans principaux restent entiers. */
      const [r, c] = await Promise.all([chercher(CHEMIN_COFFRE).catch(e => { throw e.genre === "introuvable" ? new ErreurSource("absent") : e; }),
        chercher(CHEMIN_COMPLEMENT).then(x => x.statut === 200 ? lireReponse(x.donnees, CHEMIN_COMPLEMENT) : null).catch(() => null)]);
      if (!encore()) return;
      if (r.statut !== 200) throw new ErreurSource("forme");
      const e = lireReponse(r.donnees), le = instantParis(horloge());
      refus = false;
      poser({ statut: "présent", verifie_le: le, recu_le: le });
      prive.proposer(e, c);
    } catch (e) {
      if (!encore()) return;
      const genre = e instanceof ErreurSource ? e.genre : "erreur", garder = PASSAGERS.has(genre);
      refus = REFUS.has(genre);
      poser({ statut: genre, verifie_le: instantParis(horloge()), ...(!garder && { recu_le: null }) });
      prive.perdre(garder);
    }
  }
  return {
    suivre(f) { changer = f; },
    get etat() { return etat; },
    get occupe() { return encours !== null; },
    /* Des demandes simultanées partagent la même lecture. */
    actualiser(demande = false) {
      if (encours) return encours;
      if (!permis || (refus && !demande)) return Promise.resolve();
      const ici = ++tour;
      arret = new AbortController();
      encours = cycle(ici, arret.signal).finally(() => { if (ici === tour) { encours = arret = null; changer(); } });
      return encours;
    },
    /* Page cachée ou quittée : la réponse en route est abandonnée, même si elle arrive. */
    interrompre() { tour++; arret?.abort(); encours = arret = null; },
    /* Page quittée : la date de réception disparaît avec le chiffré. */
    oublier() { this.interrompre(); refus = !permis; poser({ statut: permis ? "jamais" : "branche", verifie_le: null, recu_le: null }); }
  };
}
