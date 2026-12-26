import { dateValide, jourParis, NON_VERIFIE } from "./dates.js";
import { couvert, exiger, instant, NON_RECU, plage } from "./periodes.js";

export const codeAgent = s => typeof s === "string" && /^A\d{2,4}$/.test(s);
const annuels = ["suivi1", "suivi2", "eap"];
export function lireTravail(r, taches, etapes, alertes = []) {
  const vus = new Set(), ids = new Set();
  return { agents: r.agents.flatMap(ligne => {
    const { code, annee, actions = {}, echeances = {}, services } = ligne || {};
    if (!codeAgent(code) || !Number.isInteger(annee) || annee < 1000 || annee > 9999 || vus.has(code + annee)) {
      alertes.push("113 : fiche illisible ou répétée.");
      return [];
    }
    vus.add(code + annee);
    const liens = {};
    const objet = x => x && typeof x === "object" && !Array.isArray(x);
    if (!objet(actions) || !objet(echeances)) alertes.push("113 : liens ou échéances illisibles.");
    for (const [type, id] of Object.entries(objet(actions) ? actions : {})) {
      if (![...annuels, "permis", "fco"].includes(type) || taches.get(id)?.domaine !== "travail" || ids.has(id)) {
        alertes.push("113 : lien de tâche invalide pour " + code + ".");
        continue;
      }
      ids.add(id);
      liens[type] = id;
    }
    const dates = {};
    for (const [type, date] of Object.entries(objet(echeances) ? echeances : {})) {
      if (![...annuels, "permis", "fco"].includes(type) || !dateValide(date)) alertes.push("113 : échéance invalide.");
      else if (!liens[type]) dates[type] = date;
    }
    let plages;
    if (services !== undefined) {
      try {
        plages = services.map(({ service, debut, fin }) => {
          exiger(typeof service === "string" && /^S\d{1,4}$/.test(service) && instant(debut) && instant(fin) && Date.parse(debut) < Date.parse(fin));
          return { service, debut, fin };
        });
      } catch { alertes.push("113 : services illisibles pour " + code + "."); }
    }
    return { code, annee, echeances: dates, actions: liens, services: plages };
  }) };
}

// Services en cours ou à venir, dans la seule période lue. Une liste vide vaut « aucun d’ici la fin de la période ».
export function servicesAVenir(r, code, maintenant) {
  if (!couvert(r, jourParis(new Date(maintenant)))) return NON_RECU;
  const lignes = r.agents.filter(a => a.code === code && a.services);
  if (!lignes.length) return NON_VERIFIE;
  const fin = Math.min(...r.sources.map(s => plage(s.au)[1]));
  return lignes.flatMap(a => a.services).filter(s => Date.parse(s.fin) > maintenant && Date.parse(s.debut) < fin)
    .sort((x, y) => Date.parse(x.debut) - Date.parse(y.debut));
}

export function agent113(r, code, date, vue) {
  if (!couvert(r, date)) return NON_RECU;
  const agent = r.agents.find(a => a.code === code && a.annee === +date.slice(0, 4));
  if (!agent) return NON_VERIFIE;
  const actions = {};
  for (const k of [...annuels, "permis", "fco"]) actions[k] = vue.taches.get(agent.actions[k]) || NON_VERIFIE;
  const [a, b] = plage(date);
  const services = agent.services?.filter(s => Date.parse(s.debut) < b && Date.parse(s.fin) > a) ?? NON_VERIFIE;
  return { code, actions, services };
}
