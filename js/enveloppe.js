import { PROFIL } from "./profil.js";

/* Enveloppe chiffrée du coffre privé. Cette page ouvre une enveloppe, elle n’en fabrique pas. Voir CONTRAT-PRIVE.md.
   Le mot de passe et la clé ne sont gardés nulle part : redemandés à chaque ouverture. */
export const FORMAT = "alexos.enveloppe", VERSION_ENVELOPPE = 1, ITERATIONS = 600000;
/* Le clair est complété par blocs : la taille du fichier renseigne moins sur son contenu. */
export const BLOC = 4096, MAX_CLAIR = 131072, MAX_FICHIER = 262144;
const KDF = "PBKDF2-SHA-256", CHIFFRE = "AES-256-GCM", ETIQUETTE = 16;

/* Un refus dit où, jamais quoi : aucune valeur reçue ne passe dans le message. */
export class RefusPrive extends Error {
  constructor(raison, lieu = "") { super(raison + (lieu ? " (" + lieu + ")" : "") + "."); this.name = "RefusPrive"; }
}
export const exigerPrive = (ok, raison, lieu) => { if (!ok) throw new RefusPrive(raison, lieu); };
/* Toutes les clés prévues, aucune autre. Une information absente s’écrit null. */
export function champsExacts(x, cles, lieu) {
  exigerPrive(x !== null && typeof x === "object" && !Array.isArray(x), "Objet attendu", lieu);
  const recues = Object.keys(x);
  exigerPrive(recues.every(k => cles.includes(k)), "Champ non prévu", lieu);
  exigerPrive(cles.every(k => recues.includes(k)), "Champ manquant", lieu);
  return x;
}

function octets(x, lieu, longueur) {
  exigerPrive(typeof x === "string" && /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(x), "Codage illisible", lieu);
  const o = Uint8Array.from(atob(x), c => c.charCodeAt(0));
  exigerPrive(!longueur || o.length === longueur, "Longueur inattendue", lieu);
  return o;
}
/* Tout l’en-tête est authentifié avec le contenu : le modifier fait échouer l’ouverture. */
export const enTete = e => new TextEncoder().encode(JSON.stringify([e.format, e.version, e.nature, e.derivation.nom, e.derivation.iterations, e.derivation.sel, e.chiffrement.nom, e.chiffrement.iv]));

/* Contrôle la forme sans rien déchiffrer. Un seul jeu d’algorithmes : rien à négocier, donc rien à affaiblir. */
export function lireEnveloppe(brut) {
  exigerPrive(typeof brut === "string" && brut.length <= MAX_FICHIER, "Fichier illisible ou trop volumineux");
  let x;
  try { x = JSON.parse(brut); } catch { throw new RefusPrive("Fichier JSON illisible"); }
  exigerPrive(x === null || typeof x !== "object" || typeof x.schema !== "string", "Ce fichier n’est pas chiffré. Il est refusé");
  exigerPrive(x !== null && typeof x === "object" && x.format === FORMAT, "Ce fichier n’est pas une enveloppe AlexOS");
  exigerPrive(x.version === VERSION_ENVELOPPE, "Version d’enveloppe inconnue");
  exigerPrive(x.nature === PROFIL.nature, PROFIL.mots.nature);
  champsExacts(x, ["format", "version", "nature", "derivation", "chiffrement", "donnees"], "enveloppe");
  champsExacts(x.derivation, ["nom", "iterations", "sel"], "derivation");
  champsExacts(x.chiffrement, ["nom", "iv"], "chiffrement");
  exigerPrive(x.derivation.nom === KDF && x.derivation.iterations === ITERATIONS && x.chiffrement.nom === CHIFFRE, "Algorithme non prévu");
  octets(x.derivation.sel, "sel", 16); octets(x.chiffrement.iv, "iv", 12);
  const n = octets(x.donnees, "donnees").length - ETIQUETTE;
  exigerPrive(n >= BLOC && n <= MAX_CLAIR && n % BLOC === 0, "Longueur inattendue", "donnees");
  return Object.freeze({ format: x.format, version: x.version, nature: x.nature, derivation: Object.freeze({ ...x.derivation }), chiffrement: Object.freeze({ ...x.chiffrement }), donnees: x.donnees });
}

export async function cleDe(phrase, sel, usage) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(phrase.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: ITERATIONS }, base, { name: "AES-GCM", length: 256 }, false, [usage]);
}
/* Rend le texte clair, ou refuse. Un mauvais mot de passe et un fichier modifié sont impossibles à distinguer. */
export async function dechiffrer(e, phrase) {
  exigerPrive(typeof phrase === "string" && phrase !== "", "Mot de passe vide");
  let clair;
  try {
    clair = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: octets(e.chiffrement.iv, "iv", 12), additionalData: enTete(e), tagLength: ETIQUETTE * 8 },
      await cleDe(phrase, octets(e.derivation.sel, "sel", 16), "decrypt"), octets(e.donnees, "donnees")));
  } catch { throw new RefusPrive("Mot de passe incorrect ou fichier modifié"); }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(clair); } catch { throw new RefusPrive("Contenu illisible"); } finally { clair.fill(0); }
}

/* Un fichier choisi par la personne. Nom, type et taille sont contrôlés avant la lecture. */
export async function lireFichierEnveloppe(fichier) {
  exigerPrive(fichier && /\.json$/i.test(fichier.name) && ["", "application/json", "text/json", "text/plain"].includes(fichier.type), "Choisis un fichier .json");
  exigerPrive(fichier.size > 0 && fichier.size <= MAX_FICHIER, "Fichier vide ou trop volumineux");
  let t;
  try { t = new TextDecoder("utf-8", { fatal: true }).decode(await fichier.arrayBuffer()); } catch { throw new RefusPrive("Fichier illisible, UTF-8 attendu"); }
  return lireEnveloppe(t);
}
