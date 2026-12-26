// Journées entièrement fictives.
import { plusJours } from "../dates.js";
import { EXERCICES } from "../exercices.js";
const jour = "2030-04-09", demain = "2030-04-10", hier = "2030-04-08";
const scenarios = {
  cuisine: "Cuisine et portions réservées", noncuisine: "Plat non cuisiné", pause: "Cuisine en pause",
  stockancien: "Stock ancien", course: "Course", musculation: "Musculation complète",
  sansseries: "Musculation sans séries", inconnu: "Exercice inconnu", passee: "Séance passée non vérifiée",
  semaine: "Semaine de repas et de séances"
};

function exemple(cle) {
  const cuisine = ["cuisine", "noncuisine", "pause", "stockancien"].includes(cle);
  const source = { nom: cuisine ? "Cuisine démo" : "Garmin", lu_le: jour + "T07:00+02:00" };
  const sources = [{ ...source, du: hier, au: demain }];
  const j = { date: jour, publie_le: jour + "T07:30+02:00", mot: scenarios[cle], sources: [source],
    elements: [], a_venir: [], objectifs: [], objectif_affiche: null, resultats: {}, rubriques: {} };
  const t = { id: "b1", source: source.nom, minutes: 25, souplesse: "souple", statut: "prévu" };
  if (cle === "pause") {
    j.rubriques.cuisine = { sources, pause: { motif: "Voyage", reprise: demain } };
    return j;
  }
  j.elements.push(t);
  if (cuisine) {
    Object.assign(t, { domaine: "cuisine", titre: "Cuisiner le riz aux pois", recette: {
      nom: "Riz aux pois", duree: 25, portions: { ce_soir: 2, demain_midi: 1 },
      ingredients: [{ nom: "Riz", quantite: 180, unite: "g" }, { nom: "Petits pois", quantite: 150, unite: "g" }],
      stock: ["Riz"], acheter: ["150 g de petits pois"], materiel: ["Casserole"],
      etapes: ["Cuire le riz et les pois.", "Mélanger.", "Réserver une portion au frais."] } });
    if (cle === "noncuisine") t.statut = "non fait";
    j.rubriques.cuisine = { sources, repas: [{ date: jour, moment: "soir", tache: t.id },
      { date: demain, moment: "midi", reserve_de: t.id }],
      stocks: [{ texte: "Riz, 300 g", date: cle === "stockancien" ? "2030-02-01" : hier, confirme: true }] };
  } else {
    const course = cle === "course" || cle === "passee";
    const s = { tache: t.id, date: cle === "passee" ? hier : jour, nom: course ? "Course facile" : "Circuit A",
      genre: course ? "course" : "musculation", duree: 25,
      deroule: [{ genre: "échauffement", duree: 180 }], consignes: ["À allure confortable."] };
    Object.assign(t, { domaine: "sport", titre: s.nom, actions: ["cocher"] });
    if (cle === "passee") t.statut = "non vérifié";
    else { t.heure = "18:00"; s.heure_indicative = true; }
    if (course) {
      s.distance = 4;
      s.deroule.push({ genre: "course", distance: 4 });
    } else {
      const ex = { genre: "exercice", code: cle === "inconnu" ? "DEMO_INCONNU" : "GOBLET_SQUAT",
        categorie: "SQUAT", repetitions: 8 };
      if (cle === "sansseries") s.deroule.push(ex);
      else s.deroule.push({ tours: 3, etapes: [
        ex, { genre: "récupération", duree: 45 }, { ...ex },
        { tours: 2, etapes: [
          { genre: "exercice", code: "PLANK_WITH_ARM_RAISE", categorie: "PLANK", duree: 20 },
          { genre: "récupération", lap: true }
        ] }
      ] });
    }
    s.deroule.push({ genre: "retour au calme", duree: 120 });
    j.rubriques.sport = { sources, seances: [s] };
  }
  return j;
}

/* ---------- Une semaine de repas et de séances ---------- */
const recette = (nom, duree, ce_soir, demain_midi, stock, acheter, materiel, etapes, ingredients) => ({ nom, duree, portions: { ce_soir, demain_midi }, stock, acheter, materiel, etapes, ...(ingredients && { ingredients }) });
function semaine() {
  const d = n => plusJours(jour, n), lu = nom => ({ nom, lu_le: jour + "T07:00+02:00" }), bornes = { du: d(-4), au: d(5) };
  const j = { date: jour, publie_le: jour + "T07:30+02:00", mot: "Curry ce soir, circuit à 18 h.", sources: [lu("Cuisine démo"), lu("Garmin")], elements: [], a_venir: [],
    objectifs: [], objectif_affiche: null, resultats: {}, rubriques: { cuisine: { sources: [{ ...lu("Cuisine démo"), ...bornes }], repas: [], stocks: [] }, sport: { sources: [{ ...lu("Garmin"), ...bornes }], seances: [] } } };
  const { cuisine, sport } = j.rubriques, poser = (n, t) => (n > 0 ? j.a_venir.push({ ...t, date: d(n) }) : j.elements.push(t));
  const repas = (id, n, r, plus = {}) => {
    poser(n, { id, titre: "Cuisiner : " + r.nom, domaine: "cuisine", source: "Cuisine démo", minutes: r.duree, souplesse: "souple", statut: "prévu", recette: r, ...plus });
    cuisine.repas.push({ date: d(n), moment: "soir", tache: id, ...(plus.statut === "fait" && { prepare_le: d(n) }) });
    if (r.portions.demain_midi) cuisine.repas.push({ date: d(n + 1), moment: "midi", reserve_de: id });
  };
  repas("m0", -1, recette("Soupe de lentilles corail", 30, 2, 1, ["Lentilles corail"], [], ["Casserole"], ["Cuire les lentilles.", "Mixer."]), { statut: "fait" });
  repas("m1", 0, recette("Curry de pois chiches aux épinards", 30, 2, 2, ["Pois chiches, 2 bocaux", "Riz", "Curry"], ["Épinards, 400 g", "Lait de coco, 40 cl"], ["Sauteuse", "Casserole"],
    ["Rincer le riz et le cuire à couvert.", "Faire revenir le curry une minute à feu doux dans un peu d’huile.", "Ajouter les pois chiches et le lait de coco. Laisser mijoter dix minutes.", "Ajouter les épinards et remuer jusqu’à ce qu’ils tombent.", "Mettre deux portions au frais pour demain midi."],
    [{ nom: "Pois chiches", quantite: 500, unite: "g" }, { nom: "Riz", quantite: 240, unite: "g" }, "Sel"]));
  repas("m2", 1, recette("Omelette aux courgettes", 15, 2, 0, ["Œufs"], ["Courgettes, 2"], ["Poêle"], ["Faire dorer les courgettes.", "Verser les œufs battus."]));
  repas("m3", 2, recette("Gratin de potimarron", 55, 2, 2, [], ["Potimarron", "Crème, 20 cl"], ["Plat à gratin"], ["Cuire le potimarron.", "Gratiner."]));
  cuisine.stocks.push({ texte: "Riz, 1 kg", date: d(-1), confirme: true }, { texte: "Pois chiches, 2 bocaux", date: d(-1), confirme: true }, { texte: "Farine, 500 g", date: d(-40), confirme: true });

  const ex = (code, fin) => ({ genre: "exercice", code, categorie: EXERCICES.get(code).categorie, ...fin }), r = n => ({ repetitions: n }), pause = { genre: "récupération", duree: 45 }, lap = { genre: "récupération", lap: true };
  const seance = (id, n, nom, genre, plus, t = {}) => {
    poser(n, { id, titre: nom, domaine: "sport", source: "Garmin", minutes: 30, souplesse: "fixe", statut: "prévu", actions: ["cocher"], ...t });
    sport.seances.push({ tache: id, date: d(n), nom, genre, ...plus });
  };
  const chaud = { genre: "échauffement", duree: 300 }, calme = { genre: "retour au calme", duree: 180 };
  seance("g1", 0, "Renforcement jambes et gainage", "musculation", { duree: 32, heure_indicative: true, consignes: ["Garde une allure confortable."], deroule: [chaud,
    { tours: 3, etapes: [ex("GOBLET_SQUAT", r(12)), ex("ALTERNATING_DUMBBELL_LUNGE", r(16)), pause, ex("DUMBBELL_DEADLIFT", r(12)), ex("GOBLET_SQUAT", r(8)), lap] },
    { tours: 2, etapes: [ex("PLANK_WITH_ARM_RAISE", { duree: 40 }), ex("TICK_TOCK_SIDE_ROLL", { duree: 30 }), pause] }, calme] }, { heure: "18:00" });
  seance("g2", 1, "Course facile", "course", { duree: 35, distance: 5, deroule: [chaud, { genre: "course", distance: 4 }, calme] });
  seance("g3", 3, "Pilates, tous les mouvements", "autre", { duree: 40, deroule: [...EXERCICES.keys()].map(c => ex(c, r(10))) });
  seance("g4", -1, "Fractionné court", "course", { duree: 30, distance: 4.5, deroule: [chaud, { tours: 6, etapes: [{ genre: "course", duree: 60 }, { genre: "récupération", duree: 90 }] }, calme],
    realise: { date: d(-1), duree: 31, distance: 4.62 } }, { statut: "fait" });
  seance("g5", -2, "Gainage doux", "musculation", { duree: 15, deroule: [{ tours: 2, etapes: [ex("KNEE_FOLDS", r(12)), ex("SWIMMING", { duree: 30 })] }] }, { statut: "fait" });
  seance("g6", -3, "Course longue", "course", { distance: 8, deroule: [{ genre: "course", distance: 8 }] }, { statut: "non vérifié" });
  return j;
}

export const scenariosB = Object.fromEntries(Object.entries(scenarios).map(([cle, nom]) =>
  [cle, { nom, maintenant: jour + "T08:00+02:00", journees: () => [{ nom: jour, contenu: JSON.stringify(cle === "semaine" ? semaine() : exemple(cle)) }] }]));
