export const RUBRIQUES = {
  aujourdhui: { nom: "Aujourd’hui" },
  agenda: { nom: "Agenda", mot: "Les rendez-vous du jour et les prochains sont déjà dans Aujourd’hui." },
  travail: { nom: "113", mot: "Il y aura ici un lien vers l’outil de suivi et des actions sans aucun nom." },
  cnam: { nom: "CNAM", mot: "Il y aura ici les révisions faites, les examens et les prochaines reprises." },
  sport: { nom: "Sport", mot: "Il y aura ici les séances prévues par Garmin et celles réalisées." },
  cuisine: { nom: "Cuisine", mot: "Il y aura ici les menus et les courses." },
  maison: { nom: "Maison", mot: "Il y aura ici l’entretien et le rangement, pièce par pièce." },
  animaux: { nom: "Animaux", mot: "Il y aura ici les rappels datés." },
  photo: { nom: "Photo", mot: "Il y aura ici les projets et les sorties." },
  administratif: { nom: "Administratif", mot: "Il y aura ici les démarches et les échéances vérifiées." },
  finances: { nom: "Finances", mot: "Il y aura ici les actions à faire, sans aucun montant." }
};
export const LATERAL = [["aujourdhui", "agenda"], ["travail", "cnam"], ["sport", "cuisine", "maison", "animaux", "photo"], ["administratif", "finances"]];
export const GROUPES = [
  { nom: "113 et CNAM", ic: "travail", vues: ["travail", "cnam"] },
  { nom: "Quotidien", ic: "maison", vues: ["sport", "cuisine", "maison", "animaux", "photo"] },
  { nom: "Gestion", ic: "administratif", vues: ["administratif", "finances"] }
];
export const nomDomaine = d => d === "à classer" ? "À classer" : RUBRIQUES[d].nom;
