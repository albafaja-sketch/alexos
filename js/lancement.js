/* Choix du mode au démarrage. Démonstration et dépôt connecté ont chacun leur source et leur coffre local :
   un changement de mode recharge la page, rien ne passe de l'un à l'autre. */
import { ouvrirAnnuaire } from "./annuaire.js";
import { demarrer } from "./app.js";
import { ouvrirBase } from "./base.js";
import { ouvrirAppareil } from "./appareil.js";
import { ouvrirArchives } from "./archives.js";
import { clientGithub } from "./github.js";
import { sourceGithub } from "./source-github.js";
import { espaceDepot, fenetreAppareil, montrerAccueil, rappelExpiration } from "./connexion.js";
import { ouvrirDemo } from "./mode.js";
import { ouvrirPrive } from "./prive.js";
import { ouvrirTransport } from "./transport.js";

const MODE = "alexos.mode";
/* Sans démonstration dans cette version, un ancien choix gardé sur l’appareil est ignoré. */
const enDemo = () => { if (!ouvrirDemo) return false; try { return new URLSearchParams(location.search).has("scenario") || localStorage.getItem(MODE) === "demo"; } catch { return false; } };
const choisir = mode => { try { mode ? localStorage.setItem(MODE, mode) : localStorage.removeItem(MODE); } catch { /* choix non mémorisé */ } };

/* env sert aux tests : faux réseau, autre base, horloge figée. La page réelle appelle lancer() sans rien. */
export async function lancer({ reseau, nomBase, attendre, horloge = () => new Date(), recharger = () => location.replace(location.pathname) } = {}) {
  if (enDemo()) {
    const d = ouvrirDemo({ quitter: () => { choisir(null); recharger(); } });
    return d.brancher(demarrer(d.options));
  }
  const base = ouvrirBase(nomBase), appareil = ouvrirAppareil(base);
  let c = null, souci = null;
  try { c = await appareil.lire(); } catch { souci = "La connexion gardée sur cet appareil est illisible. Recharge la page, ou connecte-le de nouveau."; }
  /* Sans stockage, l'adresse porte le choix de la démonstration. */
  const demo = ouvrirDemo && (() => { choisir("demo"); enDemo() ? recharger() : location.assign("?scenario=normale"); });
  const outils = { appareil, reseau, horloge, recharger, demo };
  if (!c) return montrerAccueil({ ...outils, souci });

  const espace = espaceDepot(c), archives = ouvrirArchives(base, espace), client = clientGithub({ lireCle: () => appareil.cle(), reseau });
  const annuaire = ouvrirAnnuaire(base, espace);
  const identites = await annuaire.lire().catch(() => null);
  const source = sourceGithub({ client, annuaire, ...c, archives, attendre });
  /* Le coffre chiffré suit la connexion existante, en lecture seule : ce module ne reçoit qu’un GET. */
  const prive = ouvrirPrive(), transport = ouvrirTransport({ lire: (chemin, { plafond, signal }) => client.appeler("GET", chemin, { plafond, signal }), prive, horloge, proprietaire: c.proprietaire, depot: c.depot, branche: c.branche });
  const lireEtat = async options => {
    const e = await source.lireEtat(options), lue = client.expiration();
    if (lue && lue !== c.expiration) { c.expiration = lue; appareil.dater(lue).catch(() => {}); }
    return e;
  };
  return demarrer({
    annuaire, identites, source: { lireEtat, deposerAction: source.deposerAction }, espace, horloge, auteur: c.prenom, prive, transport,
    appareil: { rappel: jour => rappelExpiration(c.expiration, jour), ouvrir: ctx => fenetreAppareil(ctx, { ...outils, archives, c }) }
  });
}
