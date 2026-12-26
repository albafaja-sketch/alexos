import { dateValide, instantParis, instantValide, plusJours } from "./dates.js";

export const NON_RECU = "non reçu";
export const texte = x => typeof x === "string" && !!x.trim();
export const minutes = x => Number.isSafeInteger(x) && x >= 0;
export const instant = x => instantValide(x) && dateValide(x.slice(0, 10)) && +x.slice(11, 13) < 24;
export function exiger(ok) { if (!ok) throw new Error("Rubrique illisible"); }

export function couvert(r, du, au = du, calendrier) {
  const sources = r?.sources.filter(s => !calendrier || s.calendrier === calendrier);
  if (!calendrier && sources?.some(s => s.calendrier) && sources.length !== 2) return false;
  return !!sources?.length && dateValide(du) && dateValide(au) && du <= au &&
    sources.every(s => instant(s.lu_le) && s.du <= du && au <= s.au &&
      (!s.calendrier || s.etat === "complet" || s.certifications.some(c => c.du <= du && au <= c.au)));
}

// Décalage de Paris à minuit, avant le changement d’heure éventuel.
export function minuit(date) {
  const decalage = instantParis(new Date(date + "T00:00Z")).slice(-6);
  return Date.parse(date + "T00:00" + decalage);
}
export const plage = date => [minuit(date), minuit(plusJours(date, 1))];
