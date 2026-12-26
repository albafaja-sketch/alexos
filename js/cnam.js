import { dateValide, ecartJours, jourDe, NON_VERIFIE, plusJours } from "./dates.js";
import { couvert, exiger, instant, minutes, NON_RECU, texte } from "./periodes.js";

export function lireCnam(r, taches, etapes, alertes = []) {
  const vues = new Set(), examens = new Set();
  return { matieres: r.matieres.map(m => {
    exiger(texte(m.nom));
    let examen;
    if (m.examen !== undefined) {
      const { id, debut, etat, origine } = m.examen;
      exiger(texte(id) && !examens.has(id) && instant(debut) && ["provisoire", "confirmé"].includes(etat) && texte(origine));
      examens.add(id);
      examen = { id, debut, etat, origine };
    }
    exiger(m.copie_evaluee === undefined || typeof m.copie_evaluee === "boolean");
    let question = m.question;
    if (question !== undefined && taches.get(question)?.actions?.length !== 0) {
      alertes.push("CNAM : question introuvable.");
      question = undefined;
    }
    const themes = m.themes.map(({ etape, niveau, tache, historique, reste, but, pourquoi }) => {
      if (etapes.get(etape)?.domaine !== "cnam" || vues.has(etape)) {
        alertes.push("CNAM : étape introuvable ou répétée.");
        return null;
      }
      vues.add(etape);
      if (tache !== undefined && taches.get(tache)?.etape !== etape) {
        alertes.push("CNAM : tâche introuvable pour cette étape.");
        tache = undefined;
      }
      exiger([but, pourquoi].every(x => x === undefined || texte(x)));
      exiger(niveau === undefined || (texte(niveau) && !/[%％]|^\s*\d+(?:[.,/]\d+)?\s*$/.test(niveau)));
      exiger(reste === undefined || minutes(reste));
      const journal = historique?.map(({ date, statut, faites, mode, fait }) => {
        exiger(dateValide(date) && ["fait", "partiel", "non fait", "prévu"].includes(statut));
        exiger(faites === undefined || (minutes(faites) && (statut === "fait" || statut === "partiel")));
        exiger(mode === undefined || ["oral", "écrit"].includes(mode));
        exiger(fait === undefined || texte(fait));
        return { date, statut, faites, mode, fait };
      });
      return { etape, tache, niveau, reste, but, pourquoi, historique: journal?.sort((a, b) => a.date.localeCompare(b.date)) };
    }).filter(Boolean);
    const capacites = {};
    if (m.capacites !== undefined) {
      exiger(m.capacites && typeof m.capacites === "object" && !Array.isArray(m.capacites));
      for (const [date, valeur] of Object.entries(m.capacites)) {
        exiger(dateValide(date) && minutes(valeur) && valeur <= 1500);
        capacites[date] = valeur;
      }
    }
    return { nom: m.nom, examen, copie_evaluee: m.copie_evaluee, question, themes, capacites };
  }) };
}
export const joursAvantExamen = (m, date) => m?.examen && dateValide(date) ? ecartJours(date, jourDe(m.examen.debut)) : NON_VERIFIE;

export function compteARebours(m, date) {
  const jours = joursAvantExamen(m, date);
  return jours === NON_VERIFIE ? NON_VERIFIE : { ...m.examen, jours };
}

export function bilanCnam(m) {
  const themes = m.themes;
  const reste = themes.length && themes.every(t => minutes(t.reste)) ? themes.reduce((s, t) => s + t.reste, 0) : NON_VERIFIE;
  const seances = themes.flatMap(t => t.historique || []).filter(s => ["fait", "partiel"].includes(s.statut));
  const faites = themes.length && themes.every(t => t.historique?.some(s => s.statut !== "prévu")) && seances.every(s => minutes(s.faites))
    ? seances.reduce((s, x) => s + x.faites, 0) : NON_VERIFIE;
  return { faites, reste };
}

// Une capacité explicite par date avant l’examen, y compris les jours à zéro.
export function chargeCnam(r, m, date, capacites = m?.capacites) {
  if (!couvert(r, date)) return NON_RECU;
  const jours = joursAvantExamen(m, date);
  if (jours === NON_VERIFIE) return NON_VERIFIE;
  if (!couvert(r, date, plusJours(date, Math.max(0, jours - 1)))) return NON_RECU;
  const { reste } = bilanCnam(m);
  if (!minutes(reste)) return NON_VERIFIE;
  let disponibles = 0, capacite = 0;
  for (let i = 0; i < jours; i++) {
    const n = capacites?.[plusJours(date, i)];
    if (n === NON_RECU) return NON_RECU;
    if (!minutes(n) || n > 1500) return NON_VERIFIE;
    if (n) disponibles++;
    capacite += n;
  }
  return { disponibles, capacite, parJour: disponibles ? Math.ceil(reste / disponibles) : null, surcharge: reste > capacite };
}
