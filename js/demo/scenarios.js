/* TOUT EST FICTIF. Journées et actions au format de docs/FORMAT-v3.md. */
import { scenariosC } from "./lot-c.js";
import { scenariosB } from "./lot-b.js";
import { annuaireDense, lotA, lotDense } from "./lot-a.js";
const J = "2030-04-09", MATIN = "T07:50:00+02:00";
const fichier = j => ({ nom: j.date, contenu: JSON.stringify(j) });
const action = a => ({ nom: a.id, contenu: JSON.stringify({ source: "Démo", base: J + MATIN, ...a }) });
const el = (id, titre, domaine, source, minutes, souplesse, plus = {}) => ({ id, titre, domaine, source, minutes, statut: "prévu", souplesse, ...plus });
const etape = (id, titre, date, minutes, statut, plus = {}) => ({ ...el(id, titre, "maison", "Journal démo", minutes, "souple", plus), date, statut });

const SOURCES = [
  { nom: "Journal démo", lu_le: J + "T07:45:00+02:00" }, { nom: "Agenda démo", lu_le: J + "T07:40:00+02:00" },
  { nom: "Cuisine démo", lu_le: J + "T07:42:00+02:00" }, { nom: "Notes démo", lu_le: J + "T07:41:00+02:00" },
  { nom: "Garmin démo", lu_le: "2030-04-08T21:10:00+02:00" }, { nom: "Relevé 113 démo", lu_le: "2030-04-08T17:30:00+02:00" },
  { nom: "Finances démo", lu_le: "non vérifié" }
];
const RECETTE = { portions: { ce_soir: 2, demain_midi: 2 },
  stock: ["Poulet, farine, œufs, oignon, moutarde"], acheter: ["Champignons, 250 g", "Crème, 20 cl"], materiel: ["Machine à pâtes, poêle inox, casserole"],
  etapes: ["Préparer les tagliatelles.", "Faire dorer le poulet et l’oignon.", "Ajouter champignons, crème et moutarde. Mijoter jusqu’à cuisson complète.", "Cuire les pâtes et mettre au frais les deux portions de demain."] };

function normale() {
  return {
    date: J, publie_le: J + MATIN, mot: "Un seul rendez-vous ce matin, puis une soirée légère.", sources: SOURCES,
    elements: [
      el("t1", "Préparer le sac", "travail", "Journal démo", 10, "important", { heure: "08:20" }),
      el("t2", "Partir pour le Site Démo", "agenda", "Agenda démo", 35, "fixe", { heure: "08:40", depart_pour: "t3", a_prendre: ["badge", "carnet", "gourde"] }),
      el("t3", "Point d’équipe", "agenda", "Agenda démo", 60, "fixe", { heure: "09:30", lieu: "Site Démo, salle B" }),
      el("t4", "Déjeuner : salade de riz", "cuisine", "Cuisine démo", 45, "souple", { heure: "12:30" }),
      el("t5", "Terminer la fiche 3", "cnam", "Notes démo", 25, "important", { heure: "17:30", etape: "e2" }),
      el("t6", "Footing facile", "sport", "Garmin démo", 40, "fixe", { heure: "18:15" }),
      el("t7", "Cuisiner : poulet crémeux, tagliatelles", "cuisine", "Cuisine démo", 30, "souple", { heure: "19:15", actions: ["cocher"], recette: RECETTE }),
      el("t8", "Envoyer l’attestation d’assurance", "administratif", "Journal démo", 10, "important", { echeance: J }),
      el("t9", "Faire le virement vers l’épargne", "finances", "Finances démo", 5, "important", { echeance: "2030-04-11" }),
      el("t10", "Suivis restants", "travail", "Relevé 113 démo", 0, "important", { echeance: "2030-04-12", total: 4 }),
      el("t11", "Ranger le salon", "maison", "Journal démo", 20, "souple", { etape: "e13" }),
      el("t12", "Trier les photos de dimanche", "photo", "Journal démo", 30, "souple"),
      el("t13", "Racheter des croquettes", "animaux", "Journal démo", 5, "souple")
    ],
    a_venir: [
      el("v1", "Déposer le colis au relais", "administratif", "Journal démo", 10, "souple", { date: "2030-04-10" }),
      el("v2", "Révision de la voiture", "administratif", "Agenda démo", 60, "fixe", { date: "2030-04-12", heure: "10:00", lieu: "Garage Démo" }),
      el("v3", "Sortie photo", "photo", "Agenda démo", 90, "fixe", { date: "2030-04-14", heure: "15:00", lieu: "Jardin Démo" }),
      el("v4", "Examen blanc", "cnam", "Agenda démo", 120, "fixe", { date: "2030-04-22", heure: "09:00", lieu: "en ligne" })
    ],
    objectif_affiche: "o3",
    objectifs: [
      { ...el("o2", "Maîtriser la fiche 3", "cnam", "Notes démo", 45, "important"), statut: "partiel", date: "2030-04-12", etapes: [
        { ...el("e2", "Réviser la fiche 3", "cnam", "Notes démo", 45, "important"), statut: "partiel", date: "2030-04-08",
          reel: [{ date: "2030-04-08", texte: "20 min révisées" }], reste: "25 min", prochaine_action: { texte: "La suite à 17 h 30", tache: "t5" } }
      ] },
      { ...el("o3", "Ranger l’appartement", "maison", "Journal démo", 170, "souple"), statut: "partiel", date: "2030-04-20", etapes: [
        etape("e11", "Entrée", "2030-04-05", 20, "fait", { reel: [{ date: "2030-04-05", texte: "Entrée rangée en 25 min" }], reste: "Rien" }),
        etape("e12", "Cuisine", "2030-04-06", 30, "partiel", { reel: [{ date: "2030-04-06", texte: "Plan de travail" }, { date: "2030-04-07", texte: "Tiroirs, 10 min" }], reste: "Le placard du haut, 15 min", prochaine_action: { texte: "Vider le placard du haut samedi" } }),
        etape("e13", "Salon", J, 20, "prévu", { reste: "Toute la pièce", prochaine_action: { texte: "Débarrasser la table basse", tache: "t11" } }),
        etape("e14", "Chambre", "2030-04-13", 30, "prévu", { reste: "Toute la pièce", prochaine_action: { texte: "Trier la commode" } }),
        etape("e15", "Salle de bain", "2030-04-16", 20, "prévu"),
        etape("e16", "Bureau", "2030-04-20", 50, "prévu")
      ] }
    ],
    resultats: {}
  };
}

function adaptee() {
  const j = normale();
  j.mot = "La soupe d’hier n’a pas été faite. J’ai gardé le poulet pour ce soir et raccourci la révision.";
  j.elements.push(
    el("q1", "Qu’as-tu mangé hier soir à la place de la soupe ?", "cuisine", "Cuisine démo", 0, "souple", { actions: [] }),
    { ...el("t14", "Porter le carton au local", "maison", "Journal démo", 15, "souple", { echeance: "2030-04-15" }), statut: "à replacer" });
  const fiche = j.objectifs[0].etapes[0];
  fiche.date = "2030-04-07";
  fiche.reel = [{ date: "2030-04-07", texte: "10 min révisées" }, { date: "2030-04-08", texte: "20 min révisées" }];
  fiche.reste = "15 min"; j.elements.find(t => t.id === "t5").minutes = 15;
  j.objectifs.unshift({ ...el("o1", "Organiser les dîners", "cuisine", "Cuisine démo", 60, "souple"), date: J, etapes: [
    { ...el("e1", "Soupe de légumes", "cuisine", "Cuisine démo", 30, "souple"), statut: "non fait", date: "2030-04-08",
      reste: "Rien à rattraper, stock inchangé", prochaine_action: { texte: "Poulet ce soir", tache: "t7" } }] });
  j.objectifs[2].etapes[1].statut = "non fait";
  return j;
}

function aDecider() {
  const j = normale();
  j.elements.find(t => t.id === "t1").statut = "fait";
  j.a_venir.unshift(el("t20", "Rapporter les livres", "maison", "Journal démo", 15, "souple", { date: "2030-04-11" }));
  j.resultats = {
    d1: { etat: "à décider", date: "2030-02-20", question: "Le virement est dû le 11. Je le déplace quand même au 12 ?" }, d2: { etat: "à décider", date: J, question: "L’attestation est-elle partie, ou seulement prête ?" },
    d3: { etat: "appliqué", date: J }, d4: { etat: "annulé", date: "2030-04-08" }, d5: { etat: "appliqué", date: "2030-04-08" }, d6: { etat: "appliqué", date: J }
  };
  return j;
}
/* Une journée ancienne porte seule la décision de « d0 » : elle ne doit jamais réapparaître en attente. */
const archive = () => ({ ...normale(), date: "2030-02-20", publie_le: "2030-02-20T08:00:00+01:00", elements: [], a_venir: [], objectifs: [], objectif_affiche: null,
  resultats: { d0: { etat: "appliqué", date: "2030-02-20" }, d1: { etat: "à décider", date: "2030-02-20", question: "Je déplace le virement ?" } } });

const vide = () => ({ date: J, publie_le: J + MATIN, mot: "Rien aujourd’hui. Repose-toi.", sources: [], elements: [], a_venir: [], objectifs: [], objectif_affiche: null, resultats: {} });

function abimee() {
  const j = normale(), long = "Un intitulé volontairement très long qui doit revenir à la ligne sans jamais élargir la page du téléphone";
  j.mot = "<b>Ceci n’est pas du gras</b> <img src=x onerror=alert(1)>";
  j.elements = [
    el("t2", "Partir", "agenda", "Agenda démo", 35, "fixe", { heure: "08:40", depart_pour: "inconnu" }),
    el("t1", "<script>alert(1)</script>", "domaine inventé", "Journal démo", "dix", "molle", { heure: "25:99" }),
    { id: "sans-titre" }, null, "texte",
    el("t3", long, "maison", "Journal démo", 20, "important", { heure: "10:00", lieu: "Anticonstitutionnellement".repeat(4) }),
    el("t3", "Identifiant en double", "maison", "Journal démo", 20, "souple"),
    { ...el("t4", "Statut inconnu", "maison", "Journal démo", 20, "souple"), statut: "peut-être" }
  ];
  j.a_venir = "absent";
  j.objectifs = [{ ...j.objectifs[0], etapes: [{ ...j.objectifs[0].etapes[0], reel: [{ date: "2030-04-08", texte: long }], prochaine_action: { texte: long } }] }];
  j.resultats = { x1: "oui" };
  return j;
}

/* Une rubrique cassée, une absente : le plan et la troisième doivent rester utilisables. */
function rubriquesAbimees() {
  const j = lotA(normale());
  j.rubriques.agenda.evenements.push({ calendrier: "inconnu", debut: "?" });
  delete j.rubriques.travail;
  return j;
}

const NOW = J + "T08:05:00+02:00";
export const SCENARIOS = {
  chargee: { nom: "Semaine chargée, conflit et séance replacée", maintenant: NOW, journees: () => [fichier(lotA(normale()))] },
  sanspro: { nom: "Agenda pro non reçu", maintenant: NOW, journees: () => [fichier(lotA(normale(), false))] },
  dense: { nom: "Mois chargé, 60 agents, agenda pro partiel", maintenant: NOW, journees: () => [fichier(lotDense(normale()))], annuaire: annuaireDense },
  sansnoms: { nom: "Annuaire vide", maintenant: NOW, journees: () => [fichier(lotA(normale()))], annuaire: [] },
  rubriques: { nom: "Agenda abîmé, 113 non reçu", maintenant: NOW, abime: true, journees: () => [fichier(rubriquesAbimees())] },
  perime: { nom: "Rubriques d’un plan trop ancien", maintenant: "2030-04-27T18:20:00+02:00", journees: () => [fichier(lotA(normale()))] },
  normale: { nom: "Journée normale", maintenant: NOW, journees: () => [fichier(normale())] },
  hier: { nom: "Dernier plan d’hier", maintenant: "2030-04-10T08:05:00+02:00", journees: () => [fichier(normale())] },
  aucune: { nom: "Aucune journée reçue", maintenant: NOW, journees: () => [] },
  adaptee: { nom: "Repas non fait, révision partielle", maintenant: NOW, journees: () => [fichier(adaptee())] },
  decider: { nom: "À décider", maintenant: NOW, journees: () => [fichier(aDecider()), fichier(archive())], actions: () => [
    action({ id: "d0", type: "cocher", cible: "t12", lu_le: "2030-02-19T19:00:00+01:00", base: "2030-02-19T08:00:00+01:00" }),
    action({ id: "d1", type: "reporter", cible: "t9", lu_le: "2030-02-19T20:00:00+01:00", base: "2030-02-19T08:00:00+01:00", date: "2030-04-12" }),
    action({ id: "d2", type: "cocher", cible: "t8", lu_le: J + "T07:00:00+02:00", base: "2030-04-08T08:00:00+02:00" }),
    action({ id: "d3", type: "cocher", cible: "t1", lu_le: J + "T07:10:00+02:00", base: "2030-04-08T08:00:00+02:00" }),
    action({ id: "d4", type: "ajouter", cible: "t19", lu_le: "2030-04-07T18:00:00+02:00", base: "2030-04-07T08:00:00+02:00", titre: "Appeler le magasin", date: "2030-04-08", domaine: "maison" }),
    action({ id: "d5", type: "annuler", cible: "d4", lu_le: "2030-04-07T18:05:00+02:00", base: "2030-04-07T08:00:00+02:00" }),
    action({ id: "d6", type: "reporter", cible: "t20", lu_le: J + "T07:20:00+02:00", base: "2030-04-08T08:00:00+02:00", date: "2030-04-11" })
  ] },
  horsligne: { nom: "Hors ligne", maintenant: NOW, journees: () => [fichier(normale())], coupe: true },
  vide: { nom: "Journée vide, sans départ ni objectif", maintenant: NOW, journees: () => [fichier(vide())] },
  abimee: { nom: "Données mal formées et textes longs", maintenant: NOW, abime: true, journees: () => [fichier(abimee())], actions: () => [{ nom: "z1", contenu: "{" }] },
  ...scenariosB,
  ...scenariosC,
  illisible: { nom: "Publication du jour illisible", maintenant: NOW, abime: true, journees: () => [{ nom: J, contenu: "{\"date\":" }, fichier({ ...vide(), date: "2030-04-08", publie_le: "2030-04-08" + MATIN })] }
};
