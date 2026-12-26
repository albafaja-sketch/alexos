// Identités entièrement imaginaires, hors des journées et du dépôt simulé.
import { plusJours } from "../dates.js";

export const annuaireDemo = [
  ["Éva-Lune", "Brumelac"], ["Noé", "Pinargent"], ["Noé", "Florazur"], ["Lila", "Rivetoile"],
  ["Azélie", "Ventclair"], ["Elio", "Rocbrun"], ["Zélie", "Bellenuée"], ["Yan", "Valflot"],
  ["Léon", "Prédor"], ["Mila", "Vivebrise"], ["Zoé", "Grandjonc"], ["Nino", "Clairpin"]
].map(([prenom, nom], i) => ({ code: "A" + String(i + 1).padStart(2, "0"), prenom, nom, matricule: "XX" + (8100 + i) }));

export function lotA(j, pro = true) {
  const d = n => plusJours(j.date, n), h = (n, heure) => d(n) + "T" + heure + ":00+02:00";
  const source = (nom, calendrier) => ({ nom, calendrier, etat: calendrier ? "complet" : undefined, lu_le: h(0, "07:30"), du: d(-2), au: d(14) });
  const perso = source("Personnel démo", "perso"), travail = source("Services démo"), notes = source("Révisions démo");
  const bureau = pro ? source("Bureau démo", "pro") : { nom: "Bureau démo", calendrier: "pro", etat: "non reçu", lu_le: "non vérifié" };
  j.sources = [...j.sources, ...[perso, bureau, travail, notes].map(({ nom, lu_le }) => ({ nom, lu_le }))];
  j.mot = pro ? "Vérifie le conflit de ce matin et le départ de midi." : "Seul le calendrier personnel a été reçu.";
  j.elements = j.elements.filter(t => t.id !== "t10" && (pro || !["t2", "t3"].includes(t.id)));
  const rdv = (calendrier, n, a, b, plus) => ({ calendrier, debut: h(n, a), fin: h(n, b), ...plus });
  const evenements = [
    rdv("perso", 0, "10:00", "10:45", { titre: "Atelier" }),
    rdv("perso", 0, "11:00", "12:00", { titre: "Retrait", lieu: "Place bleue", trajet: 35, depart: h(0, "10:40") }),
    rdv("perso", 1, "15:00", "16:00", { titre: "Visite", annule: true }),
    rdv("perso", 3, "10:00", "11:00", { tache: "v2" }),
    rdv("perso", 5, "15:00", "16:30", { tache: "v3" }),
    { calendrier: "perso", debut: d(4), fin: d(6), titre: "Festival" }
  ];
  if (pro) {
    evenements.push(rdv("pro", 0, "09:30", "10:30", { tache: "t3", trajet: 35, depart: h(0, "08:40") }));
    for (let n = -1; n <= 3; n++) evenements.push(rdv("pro", n, "13:00", "16:30", {}));
  }
  const agents = annuaireDemo.map(({ code }, i) => {
    const actions = {};
    for (const type of ["suivi1", "suivi2", "eap", i % 2 ? "permis" : "fco"]) {
      const id = code + "-" + type, n = type === "suivi1" ? i % 4 : type === "suivi2" ? 12 : 5 + i % 5;
      actions[type] = id;
      (n ? j.a_venir : j.elements).push({ id, titre: type + " · " + code, source: travail.nom, domaine: "travail",
        minutes: 20, souplesse: "important", statut: "prévu", actions: ["cocher"], echeance: d(n + 2), ...(n ? { date: d(n) } : {}) });
    }
    return { code, annee: 2030, actions, services: [{ service: "S" + (i + 1), debut: h(i % 4, "07:00"), fin: h(i % 4, "13:00") }] };
  });
  const revision = j.elements.find(t => t.id === "t5"), etape = j.objectifs[0].etapes[0];
  revision.source = etape.source = j.objectifs[0].source = notes.nom;
  etape.date = d(-2);
  etape.reel[0].date = d(-2);
  j.rubriques = {
    agenda: { sources: [perso, bureau], evenements },
    travail: { sources: [travail], agents },
    cnam: { sources: [notes], matieres: [{ nom: "Calcul démo", examen: { id: "exam1", debut: h(3, "09:00"), etat: "provisoire", origine: "oral" }, copie_evaluee: false,
      capacites: { [d(0)]: 10, [d(1)]: 0, [d(2)]: 10 }, themes: [
      { etape: "e2", tache: "t5", niveau: "à revoir", reste: 25, but: "Rédiger un exemple", pourquoi: "Après l’oral et la séance non faite, reprendre sur un cas court.", historique: [
        { date: d(-2), statut: "partiel", faites: 20, mode: "oral", fait: "Méthode expliquée" }, { date: d(-1), statut: "non fait" }, { date: d(0), statut: "prévu" }
      ] }
    ] }] }
  };
  return j;
}

/* ---------- Mois chargé, 60 agents, trois matières ---------- */
const PRENOMS = ["Orane", "Tibald", "Ysée", "Corvin", "Maëline", "Isaure", "Loïk", "Ambrine", "Evann", "Séléna", "Tancrède", "Oriel"];
const FAMILLES = ["Petit", "Brindelune", "Van der Roselle", "Mirandol", "D’Aubépine", "Sablenoir", "Tournevent", "Clairval-Montorge", "Pervenchet", "Quillebois", "Vertelande", "Ondabelle"];
export const annuaireDense = [...annuaireDemo, ...Array.from({ length: 48 }, (_, i) => ({
  code: "A" + String(i + 13).padStart(2, "0"), prenom: PRENOMS[i % 12], nom: FAMILLES[(i + Math.floor(i / 12) * 5) % 12]
}))];

export function lotDense(j) {
  lotA(j);
  const d = n => plusJours(j.date, n), h = (n, heure) => d(n) + "T" + heure + ":00+02:00", rub = j.rubriques;
  j.mot = "Mois chargé. Commence par la fiche courte, puis les deux premiers suivis.";
  const [perso, bureau] = rub.agenda.sources;
  Object.assign(perso, { du: d(-8), au: d(21) });
  Object.assign(bureau, { etat: "partiel", raison: "vue filtrée", du: d(-8), au: d(14), certifications: [{ du: d(0), au: d(1), lu_le: h(0, "07:45") }] });
  const TITRES = ["Courses", "Appel", "Cours de dessin", "Rendez-vous au comptoir des inventions de la rue haute", "Dîner", "Marche"];
  for (let n = -8; n <= 21; n++) {
    if ((n + 8) % 5 < 4) rub.agenda.evenements.push({ calendrier: "perso", debut: h(n, "18:00"), fin: h(n, "19:00"), titre: TITRES[(n + 8) % 6], ...(n % 3 ? {} : { lieu: "Quartier démo", trajet: 15 }) });
    if ((n + 8) % 3 === 0) rub.agenda.evenements.push({ calendrier: "perso", debut: h(n, "20:00"), fin: h(n, "21:30"), titre: "Lecture à deux" });
    if (n > 3 && n <= 14 && ![4, 5, 11, 12].includes(n)) for (const [a, b] of [["09:00", "10:00"], ["10:30", "11:30"], ["14:00", "17:00"]]) rub.agenda.evenements.push({ calendrier: "pro", debut: h(n, a), fin: h(n, b) });
  }
  rub.agenda.evenements.push({ calendrier: "pro", debut: h(1, "22:00"), fin: h(2, "06:00"), titre: "Astreinte démo" });

  /* Codes A13 à A60 : certains renseignements manquent exprès. */
  const source = rub.travail.sources[0].nom;
  for (let i = 12; i < 60; i++) {
    const code = "A" + String(i + 1).padStart(2, "0"), actions = {};
    for (const [k, type] of ["suivi1", "suivi2", "eap", "permis", "fco"].entries()) {
      if ((i + k) % 4 === 0) continue;
      const id = code + "-" + type, n = i % 11 === 0 && !k ? 0 : 1 + (i * 3 + k * 5) % 40;
      actions[type] = id;
      (n ? j.a_venir : j.elements).push({ id, titre: type + " · " + code, source, domaine: "travail", minutes: 20, souplesse: "important",
        statut: k === 0 && i % 5 === 1 ? "fait" : "prévu", actions: ["cocher"], echeance: d(n + 1), ...(n ? { date: d(n) } : {}) });
    }
    rub.travail.agents.push({ code, annee: 2030, actions, ...(i % 7 ? { services: i % 6 ? [{ service: "S" + (i % 9 + 1), debut: h(i % 5, "12:30"), fin: h(i % 5, "20:15") }, { service: "S21", debut: h(6, "22:00"), fin: h(7, "06:00") }] : [] } : {}) });
  }

  const revisions = rub.cnam.sources[0];
  Object.assign(revisions, { du: d(-20), au: d(30) });
  const base = { source: revisions.nom, domaine: "cnam", souplesse: "important" };
  const etape = (id, titre, n, minutes, plus) => ({ id, titre, ...base, date: d(n), minutes, statut: "partiel", ...plus });
  j.objectifs.push({ id: "o9", titre: "Préparer les écrits", ...base, minutes: 300, statut: "partiel", date: d(20), etapes: [
    etape("c1", "Contrats inventés et clauses", -6, 60, { reste: "40 min" }), etape("c2", "Cas pratique court", 6, 60, { statut: "prévu", prochaine_action: { texte: "Rédiger une introduction" } }), etape("c3", "Vocabulaire", -9, 30, { statut: "prévu" })] });
  j.elements.push({ id: "tc1", titre: "Relire la méthode, puis rédiger une seule réponse courte", ...base, minutes: 15, statut: "prévu", heure: "08:30", etape: "c1" },
    { id: "qc", titre: "Le code de la matière diffère entre deux sources. Lequel est le bon ?", ...base, minutes: 0, statut: "prévu", actions: [] });
  j.a_venir.push({ id: "tc2", titre: "Cas pratique court, première version", ...base, minutes: 40, statut: "prévu", date: d(2), etape: "c2" });
  const pleins = Object.fromEntries(Array.from({ length: 18 }, (_, n) => [d(n), n % 3 ? 0 : 30]));
  rub.cnam.matieres.unshift(
    { nom: "Droit imaginaire des échanges", examen: { id: "exam2", debut: h(18, "14:00"), etat: "confirmé", origine: "convocation" }, copie_evaluee: true, question: "qc", capacites: pleins, themes: [
      { etape: "c1", tache: "tc1", niveau: "compris à l’oral, à écrire", reste: 40, but: "Passer de l’explication à une réponse rédigée", pourquoi: "Le raisonnement tient à l’oral, il manque une trace écrite avant le cas pratique.", historique: [
        { date: d(-9), statut: "fait", faites: 30, mode: "oral", fait: "Notion expliquée sans support" }, { date: d(-6), statut: "partiel", faites: 20, mode: "écrit", fait: "Plan d’une réponse rédigé" }, { date: d(-2), statut: "non fait" }, { date: d(0), statut: "prévu" }] },
      { etape: "c2", tache: "tc2", reste: 60 }] },
    { nom: "Lexique démo", themes: [{ etape: "c3" }] });
  return j;
}
