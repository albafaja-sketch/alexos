/* Source fictive, conforme à js/source.js. Le « dépôt » est une clé du stockage local de cet appareil. */
import { ErreurSource } from "../source.js";
import { instantParis, jourParis } from "../dates.js";

const copie = x => JSON.parse(JSON.stringify(x));

export function sourceDemo(cle, scenario, horloge) {
  const lire = () => {
    try { const x = JSON.parse(localStorage.getItem(cle)); if (x) return x; } catch { /* dépôt fictif neuf */ }
    return { journees: scenario.journees(), actions: scenario.actions ? scenario.actions() : [], coupe: false };
  };
  const ecrire = d => localStorage.setItem(cle, JSON.stringify(d));
  const joindre = () => { const d = lire(); if (d.coupe) throw new ErreurSource("hors-ligne"); return d; };
  return {
    async lireEtat() {
      const d = joindre();
      return { complet: scenario.complet !== false, actionsCompletes: true,
        journees: d.journees.map(f => ({ ...f })), actions: d.actions.map(f => ({ ...f })) };
    },
    async deposerAction(action) {
      const d = joindre(), contenu = JSON.stringify(action), deja = d.actions.find(f => f.nom === action.id);
      if (deja) { if (deja.contenu === contenu) return; throw new ErreurSource("conflit"); }
      d.actions.push({ nom: action.id, contenu });
      ecrire(d);
    },

    /* ---- Hors contrat : commandes du panneau ---- */
    coupee: () => lire().coupe,
    couper(oui) { const d = lire(); d.coupe = oui; ecrire(d); },
    peutRepondre() { const d = lire(); return !d.coupe && d.journees[0] && d.journees[0].nom === jourParis(horloge()) && !scenario.abime; },
    /* Imite une publication de Lou qui accepte tout ce qui attend. Elle ne raisonne pas. */
    repondre() {
      const d = lire(), j = JSON.parse(d.journees[0].contenu), connus = new Set(d.journees.flatMap(f => Object.keys(JSON.parse(f.contenu).resultats)));
      const actions = d.actions.map(f => JSON.parse(f.contenu)), avant = copie(j);
      const ou = id => [j.elements, j.a_venir].find(l => l.some(t => t.id === id));
      const sortir = id => { const l = ou(id); return l ? l.splice(l.findIndex(t => t.id === id), 1)[0] : null; };
      /* Retirer aussi les liens devenus inutiles. */
      const delier = id => {
        const r = j.rubriques || {};
        for (const x of r.travail?.agents || []) for (const [k, v] of Object.entries(x.actions)) if (v === id) delete x.actions[k];
        for (const x of (r.cnam?.matieres || []).flatMap(m => m.themes)) if (x.tache === id) delete x.tache;
        for (const x of [...(r.maison ? [...r.maison.entretien, ...r.maison.appareils, ...r.maison.pieces] : []), ...(r.animaux?.fiches || [])]) if (x.taches) x.taches = x.taches.filter(k => k !== id);
        for (const x of [...(r.animaux?.fiches || []).flatMap(f => f.echeances), ...(r.photo?.semaines || []), ...(r.administratif?.demarches || [])]) if (x.tache === id) delete x.tache;
        if (r.maison?.prochaine === id) delete r.maison.prochaine;
        if (r.photo?.ateliers) r.photo.ateliers = r.photo.ateliers.filter(a => a.tache !== id);
        if (r.agenda) r.agenda.evenements = r.agenda.evenements.filter(e => e.tache !== id);
      };
      const appliquer = a => {
        const cible = a.type === "annuler" ? actions.find(x => x.id === a.cible) : a, l = ou(cible && cible.cible), t = l && l.find(x => x.id === cible.cible);
        j.resultats[a.id] = { etat: "appliqué", date: j.date };
        /* Une réponse fait appliquer l’action qui attendait. */
        if (a.type === "noter" && (j.resultats[a.cible] || {}).etat === "à décider") appliquer(actions.find(x => x.id === a.cible));
        if (a.type === "ajouter") {
          const n = { id: a.cible, titre: a.titre, domaine: a.domaine === "à classer" ? "administratif" : a.domaine, source: "Journal démo", minutes: 10, statut: "prévu", souplesse: "important" };
          a.date > j.date ? j.a_venir.push({ ...n, date: a.date }) : j.elements.push(n);
        }
        if (a.type === "cocher" && t) t.statut = "fait";
        if (a.type === "reporter" && t) { sortir(t.id); delete t.heure; j.a_venir.push({ ...t, date: a.date, statut: "prévu" }); }
        if (a.type === "retirer") { sortir(a.cible); delier(a.cible); }
        if (a.type === "annuler" && cible) {
          j.resultats[cible.id] = { etat: "annulé", date: j.date };
          if (cible.type === "cocher" && t) t.statut = "prévu";
          if (cible.type === "ajouter") sortir(cible.cible);
          if (cible.type === "retirer") { const o = avant.elements.find(x => x.id === cible.cible); if (o && !t) j.elements.push(o); }
          if (cible.type === "reporter" && t) { sortir(t.id); delete t.date; j.elements.push({ ...t, statut: "prévu" }); }
        }
      };
      actions.filter(x => !connus.has(x.id)).sort((x, y) => Date.parse(x.lu_le) - Date.parse(y.lu_le)).forEach(appliquer);
      j.publie_le = instantParis(new Date(Math.max(horloge().getTime(), Date.parse(j.publie_le) + 1000)));
      d.journees[0].contenu = JSON.stringify(j);
      ecrire(d);
    }
  };
}
