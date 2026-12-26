export const RUBRIQUES = {
  aujourdhui: { nom: "Aujourd’hui" },
  agenda: { nom: "Agenda" },
  travail: { nom: "113" },
  cnam: { nom: "CNAM" },
  sport: { nom: "Sport" },
  cuisine: { nom: "Cuisine" },
  maison: { nom: "Maison" },
  animaux: { nom: "Animaux" },
  photo: { nom: "Photo" },
  administratif: { nom: "Administratif" },
  finances: { nom: "Finances", mot: "Il y aura ici les actions à faire, sans aucun montant." }
};
export const LATERAL = [["aujourdhui", "agenda"], ["travail", "cnam"], ["sport", "cuisine", "maison", "animaux", "photo"], ["administratif", "finances"]];
export const GROUPES = [
  { nom: "113 et CNAM", ic: "travail", vues: ["travail", "cnam"] },
  { nom: "Quotidien", ic: "maison", vues: ["sport", "cuisine", "maison", "animaux", "photo"] },
  { nom: "Gestion", ic: "administratif", vues: ["administratif", "finances"] }
];
export const nomDomaine = d => d === "à classer" ? "À classer" : RUBRIQUES[d].nom;
