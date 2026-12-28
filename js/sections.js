import { dateValide, NON_VERIFIE } from "./dates.js";
import { calendriers, lireAgenda } from "./agenda.js";
import { lireCnam } from "./cnam.js";
import { lireTravail } from "./travail.js";
import { exiger, instant, texte } from "./periodes.js";
import { lireCuisine } from "./cuisine.js";
import { lireSport } from "./sport.js";
import { lecteursC } from "./lot-c.js";
import { lireFinancesNeutres } from "./finances.js";

const lecteurs = { ...lecteursC, finances: lireFinancesNeutres, cuisine: lireCuisine, sport: lireSport, agenda: lireAgenda, cnam: lireCnam, travail: lireTravail };

// Une rubrique douteuse ne peut jamais servir de preuve de disponibilité.
export function lireRubriques(brut, elements, objectifs, alertes, generales) {
  const resultat = {};
  if (brut === undefined) return resultat;
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) {
    alertes.push("Rubriques illisibles.");
    return resultat;
  }
  const taches = new Map(elements.map(t => [t.id, t]));
  const etapes = new Map(objectifs.flatMap(o => o.etapes.map(e => [e.id, e])));
  for (const [cle, lire] of Object.entries(lecteurs)) {
    if (!Object.hasOwn(brut, cle)) continue;
    try {
      const r = brut[cle], vus = new Set();
      const sources = r.sources.map(({ nom, lu_le, du, au, calendrier, etat, raison, certifications }) => {
        exiger(texte(nom) && (lu_le === NON_VERIFIE || instant(lu_le)));
        exiger((du === undefined && au === undefined) || (dateValide(du) && dateValide(au) && du <= au));
        if (cle === "agenda") {
          exiger(calendriers.includes(calendrier) && !vus.has(calendrier));
          vus.add(calendrier);
          exiger(["complet", "partiel", "non reçu"].includes(etat));
          exiger(etat === "non reçu" || (instant(lu_le) && du && au));
          exiger(etat !== "partiel" || texte(raison));
          const details = (certifications ?? []).map(c => {
            exiger(etat === "partiel" && instant(c.lu_le) && dateValide(c.du) && dateValide(c.au) &&
              du <= c.du && c.du <= c.au && c.au <= au);
            return { du: c.du, au: c.au, lu_le: c.lu_le };
          });
          return { nom, lu_le, du, au, calendrier, etat, raison: texte(raison) ? raison : undefined, certifications: details };
        }
        // Une lecture contradictoire ne peut confirmer ni stock, ni activité, ni échéance.
        if (generales && (cle === "cuisine" || cle === "sport" || cle === "finances" || Object.hasOwn(lecteursC, cle)) &&
            !generales.some(s => s.nom === nom && s.lu_le === lu_le)) {
          return { nom, lu_le: NON_VERIFIE };
        }
        return { nom, lu_le, du, au };
      });
      exiger(sources.length);
      const avis = [];
      resultat[cle] = { sources, ...lire({ ...r, sources }, taches, etapes, avis), alertes: [...new Set(avis)] };
      alertes.push(...avis);
    } catch { alertes.push("Rubrique illisible : " + cle + "."); }
  }
  return resultat;
}
