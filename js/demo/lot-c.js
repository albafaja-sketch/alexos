/* Fictions du 9 avril 2030. Chaque appel recrée toutes les listes. */
const date = "2030-04-09", lu_le = date + "T07:35+02:00";
function semaine() {
  const sources = nom => [{ nom, lu_le, du: "2030-04-01", au: "2030-04-30" }];
  const t = (id, titre, domaine, source) => ({ id, titre, domaine, source, minutes: 10, souplesse: "souple", statut: "prévu" });
  const rubriques = {
    animaux: { sources: sources("Carnet"), fiches: [{ animal: "Mousse", espece: "chat", taches: [],
      soins: [{ date: "2030-04-03", nature: "Consultation", origines: ["facture vétérinaire", "carnet"] }],
      echeances: [{ nature: "Contrôle", etat: "vérifiée", date: "2030-04-18", source: "Carnet", tache: "ca" }] }] },
    maison: { sources: sources("Logis"), pieces: [{ nom: "Entrée", etat: "Table encombrée", taches: ["cm"] }], prochaine: "cm",
      appareils: [{ nom: "Grille-pain" }],
      entretien: [{ nom: "Sols", dernier: "2030-04-05", prochain: "2030-04-12" }] },
    photo: { sources: sources("Défi"), semaines: [{ numero: 15, du: "2030-04-08", au: "2030-04-14",
      theme: "Reflets", consigne: "Cadrer en hauteur", idee: "Une flaque", etat: "à faire", dates: {}, tache: "cp" }] },
    administratif: { sources: sources("Suivi"), demarches: [{ type: "renouvellement", titre: "Carte de loisirs", etat: "à faire",
      pieces: [{ nom: "Attestation", etat: "à réunir" }], echeance: { etat: "vérifiée", date: "2030-04-17", source: "Suivi" }, tache: "cd" }] },
    sport: { sources: sources("Garmin"), seances: [{ nom: "Marche", genre: "autre", date, duree: 10, tache: "cg",
      consignes: [], deroule: [{ genre: "échauffement", tours: 2, etapes: [{ genre: "autre", duree: 60 }] },
        { genre: "autre", duree: 480 }] }] }
  };
  return { date, publie_le: date + "T08:00+02:00", mot: "Une semaine au calme.",
    sources: Object.values(rubriques).map(r => ({ nom: r.sources[0].nom, lu_le })),
    elements: [t("ca", "Préparer le carnet", "animaux", "Carnet"),
      { ...t("cm", "Dégager la table", "maison", "Logis"), etape: "ce" },
      t("cp", "Chercher un cadrage", "photo", "Défi"), t("cd", "Retrouver l’attestation", "administratif", "Suivi"),
      { ...t("cg", "Marche", "sport", "Garmin"), actions: ["cocher"] }],
    objectifs: [{ ...t("co", "Ranger l’appartement", "maison", "Logis"), date: "2030-04-14",
      etapes: [{ ...t("ce", "Entrée", "maison", "Logis"), date }] }],
    objectif_affiche: "co", a_venir: [], resultats: {}, rubriques };
}

function scenario(nom, modifier, abime = false) {
  return { nom, abime, maintenant: date + "T08:05+02:00", journees() {
    const j = semaine();
    modifier?.(j.rubriques, j);
    return [{ nom: date, contenu: JSON.stringify(j) }];
  } };
}

/* ---------- Les quatre rubriques remplies, 52 semaines inventées ---------- */
const MOTS = "Reflets Rythme Brume Lignes Transparence Papier Escalier Silhouettes Lanterne Horizon Rouille Feuillage Passage Verre Ombrelle Marée Fenêtre Damier Plumes Sillage Ardoise Kiosque Rosée Envers Grille Pénombre Ruban Sable Cascade Miroirs Verger Façade Écorce Ricochet Nacre Couloir Tempête Bobine Lisière Givre Marelle Phare Drapé Sentier Bulles Clocher Dentelle Remous Volets Braise Étoffe Balcon".split(" ");
const CONSIGNES = ["Cadrer en hauteur", "Chercher des répétitions", "Garder deux plans", "Isoler une diagonale", "Laisser beaucoup de vide", "S’approcher jusqu’au détail", "N’utiliser que deux couleurs", "Attendre la lumière du soir"];
const jours = (d, n) => new Date(Date.parse(d + "T12:00Z") + n * 86400000).toISOString().slice(0, 10);
export function defiInvente(premier) {
  return MOTS.map((theme, i) => ({ numero: i + 1, du: jours(premier, i * 7), au: jours(premier, i * 7 + 6), theme, consigne: CONSIGNES[i % 8], etat: "à faire", dates: {} }));
}
function quatre(r, j) {
  const t = (id, titre, domaine, source, plus) => ({ id, titre, domaine, source, minutes: 15, souplesse: "souple", statut: "prévu", ...plus });
  j.mot = "Une échéance le 17, le reste au calme.";
  Object.assign(r.animaux, { fiches: [
    { animal: "Mousse", espece: "chat", taches: [], soins: [{ date: "2030-04-03", nature: "Consultation", origines: ["facture vétérinaire", "carnet"] },
      { date: "2030-04-04", nature: "Entretien", origines: ["facture d'achat", "déclaré"] }, { date: "2030-04-06", nature: "Produit de soin", origines: ["facture d'achat"] }],
    echeances: [{ nature: "Contrôle", etat: "vérifiée", date: "2030-04-18", source: "Carnet", tache: "ca" }, { nature: "Rappel", etat: "à vérifier" }] },
    { animal: "Pollen", espece: "lapin", taches: ["ca2"], soins: [{ date: "2030-04-05", nature: "Produit de soin", origines: ["ordonnance"] }], echeances: [] }] });
  Object.assign(r.maison, { pieces: [{ nom: "Entrée", etat: "Table encombrée", taches: ["cm"] }, { nom: "Atelier", etat: "Vide" }, { nom: "Bureau", etat: "Étagère à trier", taches: ["cm2"] }],
    entretien: [{ nom: "Sols", dernier: "2030-04-05", prochain: "2030-04-12" }, { nom: "Vitres" }], appareils: [{ nom: "Grille-pain" }, { nom: "Aspirateur", dernier: "2030-04-02", prochain: "2030-04-20" }] });
  const semaines = defiInvente("2030-03-25");
  Object.assign(semaines[0], { etat: "passée", dates: { passée: "2030-04-01" }, rattrapable: true });
  Object.assign(semaines[1], { etat: "publiée", dates: { prise: "2030-03-29", finalisée: "2030-04-02", publiée: "2030-04-05" } });
  Object.assign(semaines[2], { etat: "prise", dates: { prise: "2030-04-07" }, idee: "Un pont vu d’en bas", tache: "cp" });
  r.photo.sources[0].du = "2030-03-25";
  Object.assign(r.photo, { semaines, ateliers: [{ date: "2030-04-11", tache: "cw", semaines: [3, 4] }] });
  r.administratif.demarches.push(
    { type: "démarche", titre: "Inscription au club de lecture", etat: "à faire", pieces: [{ nom: "Formulaire", etat: "réunie" }, { nom: "Photo d’identité", etat: "à réunir" }], tache: "cd2" },
    { type: "remboursement attendu", titre: "Retour d’un colis", etat: "en attente", attente: "Confirmation du magasin", depuis: "2030-04-04" },
    { type: "contrat", titre: "Abonnement au journal du quartier", etat: "en attente", attente: "Réponse écrite", depuis: "2030-03-28", tache: "cd3", echeance: { etat: "à vérifier" } },
    { type: "à recenser", titre: "Pochette bleue à trier", etat: "à faire" }, { type: "échéance", titre: "Carte de bibliothèque", etat: "terminé" });
  j.elements.push(t("ca2", "Brosser Pollen", "animaux", "Carnet"), t("cm2", "Trier la première étagère", "maison", "Logis"), t("cd2", "Imprimer une photo d’identité", "administratif", "Suivi"));
  j.a_venir.push(t("cw", "Atelier de cadrage", "photo", "Défi", { minutes: 45, date: "2030-04-11", heure: "18:00" }), t("cd3", "Relire la réponse", "administratif", "Suivi", { date: "2030-04-12" }), t("cp2", "Nettoyer l’objectif", "photo", "Défi", { date: "2030-04-13" }));
}
/* Textes très longs partout, pour vérifier la largeur. */
function allonger(r, j) {
  quatre(r, j);
  const long = s => s + ", avec un libellé volontairement très long qui doit revenir à la ligne sans jamais élargir la page du téléphone", bloc = "Anticonstitutionnellement".repeat(3);
  for (const t of [...j.elements, ...j.a_venir]) t.titre = long(t.titre);
  for (const f of r.animaux.fiches) { f.animal = bloc; f.espece = long(f.espece); for (const x of [...f.soins, ...f.echeances]) x.nature = long(x.nature); }
  for (const x of [...r.maison.pieces, ...r.maison.entretien, ...r.maison.appareils]) { x.nom = long(x.nom) + bloc; if (x.etat) x.etat = long(x.etat); }
  for (const s of r.photo.semaines) { s.theme = s.numero % 2 ? bloc : long(s.theme); s.consigne = long(s.consigne); if (s.idee) s.idee = long(bloc); }
  for (const d of r.administratif.demarches) { d.titre = long(d.titre) + bloc; if (d.attente) d.attente = long(bloc); for (const p of d.pieces || []) p.nom = long(bloc); }
}
/* Suivis inventés : faits il y a longtemps, sans date, à faire. Seul le dernier doit rester dans la journée. */
function historique(r, j) {
  const lu = { nom: "Services démo", lu_le }, t = (id, titre, statut, plus) => ({ id, titre, domaine: "travail", source: lu.nom, minutes: 20, souplesse: "important", statut, actions: ["cocher", "reporter"], ...plus });
  j.sources.push(lu);
  j.elements.push(t("h1", "Suivi A01", "fait", { reel: [{ date: "2030-02-12", texte: "Suivi tenu" }] }), t("h2", "Suivi A02", "fait"), t("h3", "Suivi A03", "prévu", { echeance: "2030-04-11" }),
    t("h4", "EAP A02", "fait", { reel: [{ date, texte: "Tenu ce matin" }] }));
  j.a_venir.push(t("h5", "EAP A01", "fait", { date: "2030-04-12" }));
  r.travail = { sources: [{ ...lu, du: "2030-04-01", au: "2030-04-30" }], agents: [{ code: "A01", annee: 2030, actions: { suivi1: "h1", eap: "h5" } }, { code: "A02", annee: 2030, actions: { suivi1: "h2", eap: "h4" } }, { code: "A03", annee: 2030, actions: { suivi1: "h3" } }] };
}

export const scenariosC = {
  quatre: scenario("Animaux, Maison, Photo et Administratif réunis", quatre),
  avantdefi: scenario("Photo avant le début du défi", (r, j) => {
    quatre(r, j);
    r.photo.semaines = defiInvente("2030-04-15");
    Object.assign(r.photo.semaines[0], { tache: "cp", idee: "Une flaque" });
    r.photo.ateliers[0].semaines = [1, 2];
  }),
  textes: scenario("Quatre rubriques, textes très longs", allonger),
  historique113: scenario("113, suivis déjà faits gardés dans les fiches", historique),
  lotc: scenario("Quatre rubriques et échauffement Garmin"),
  averifier: scenario("Échéance à vérifier et animal sans historique", r => {
    r.animaux.fiches.push({ animal: "Pollen", espece: "lapin", taches: [], soins: [], echeances: [{ nature: "Visite", etat: "à vérifier" }] });
  }),
  sansetape: scenario("Pièce sans étape", r => r.maison.pieces.push({ nom: "Atelier", etat: "Vide" })),
  achats: scenario("Achat à confirmer et soin commun", r => {
    const soin = { date: "2030-04-04", nature: "Entretien", origines: ["facture d'achat", "déclaré"] };
    r.animaux.fiches[0].soins.push(soin);
    r.animaux.fiches.push({ animal: "Nuage", espece: "chat", taches: [], echeances: [], soins: [
      soin, { date: "2030-04-06", nature: "Produit de soin", origines: ["facture d'achat", "ordonnance"] }
    ] });
  }),
  sansplanning: scenario("Maison sans planning validé", (r, j) => {
    j.elements = j.elements.filter(t => t.domaine !== "maison");
    j.objectifs = [];
    j.objectif_affiche = null;
    delete r.maison.prochaine;
    delete r.maison.pieces[0].taches;
    delete r.maison.entretien[0].prochain;
  }),
  defi: scenario("Prise anticipée, atelier commun et semaine rattrapable", (r, j) => {
    r.photo.semaines.unshift(
      { numero: 13, du: "2030-03-25", au: "2030-03-31", theme: "Lignes", consigne: "Isoler une diagonale",
        etat: "passée", dates: { passée: "2030-04-01" }, rattrapable: true },
      { numero: 14, du: "2030-04-01", au: "2030-04-07", theme: "Brume", consigne: "Garder deux plans",
        etat: "publiée", dates: { prise: "2030-03-29", finalisée: "2030-04-02", publiée: "2030-04-05" } });
    r.photo.semaines.push({ numero: 16, du: "2030-04-15", au: "2030-04-21", theme: "Rythme",
      consigne: "Chercher des répétitions", etat: "à faire", dates: {} });
    r.photo.sources[0].du = "2030-03-25";
    j.elements.push({ id: "cw", titre: "Atelier de cadrage", domaine: "photo", source: "Défi",
      minutes: 25, souplesse: "souple", statut: "prévu" });
    r.photo.ateliers = [{ date, tache: "cw", semaines: [15, 16] }];
  }),
  recenser: scenario("Documents à recenser", r => r.administratif.demarches.push(
    { type: "à recenser", titre: "Pochette à trier", etat: "à faire" })),
  attente: scenario("Démarche en attente", r => Object.assign(r.administratif.demarches[0],
    { type: "remboursement attendu", titre: "Retour en cours", etat: "en attente", attente: "Confirmation", depuis: "2030-04-04", echeance: { etat: "à vérifier" } })),
  lotcabime: scenario("Maison illisible et lien Photo absent", r => {
    r.maison.pieces = null;
    r.photo.semaines[0].tache = "absente";
    delete r.photo.semaines[0].theme;
  }, true)
};
