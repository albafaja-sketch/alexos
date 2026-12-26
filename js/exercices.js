/* Dictionnaire local des mouvements, indexé par code Garmin exact, la catégorie en contrôle.
   Codes lus dans les séances par Lou le 26 décembre 2026. Repères courts et prudents, jamais un avis médical.
   cle : dessin de dessins/. hauteur : hauteur du dessin pour 360 de large. confirme:false : mouvement non vérifié, donc ni dessin ni repère. */
const CORPS = "Aucun, au poids du corps", TAPIS = "Un tapis", HALTERES = "Deux haltères";
const mouvement = (code, categorie, cle, hauteur, nom, materiel, reperes, alt) => [code, { categorie, cle, hauteur, nom, materiel, reperes, alt, confirme: true }];

export const EXERCICES = new Map([
  mouvement("ALTERNATING_DUMBBELL_LUNGE", "LUNGE", "fentes-halteres", 183, "Fentes alternées avec haltères", HALTERES,
    ["Un grand pas en avant, buste droit", "Genou avant au-dessus du pied", "Reviens debout, puis change de jambe"],
    "Départ : debout, un haltère dans chaque main. Arrivée : une jambe en avant, les deux genoux pliés, buste droit."),
  mouvement("BICYCLE_CRUNCH", "CRUNCH", "crunch-bicyclette", 327, "Crunch bicyclette", TAPIS,
    ["Bas du dos posé au sol", "Coude vers le genou opposé", "Mains légères, sans tirer sur la nuque"],
    "Départ : sur le dos, mains derrière la tête, un genou plié, l’autre jambe allongée. Arrivée : le buste tourne, un coude va vers le genou opposé et les jambes ont changé."),
  mouvement("CLAMS", "HIP_RAISE", "coquillage", 285, "Coquillage", TAPIS,
    ["Pieds joints du début à la fin", "Ouvre le genou sans basculer le bassin", "Redescends lentement"],
    "Départ : allongée sur le côté, genoux pliés l’un sur l’autre, pieds joints. Arrivée : le genou du dessus s’ouvre vers le haut, les pieds restent joints."),
  mouvement("CRISS_CROSS", "CORE", "criss-cross", 379, "Criss-cross Pilates", TAPIS,
    ["Buste levé, épaules loin des oreilles", "Tourne lentement vers le genou plié", "Expire pendant la rotation"],
    "Départ : sur le dos, buste levé, mains derrière la tête, les deux genoux à angle droit. Arrivée : le buste tourne vers le genou plié, l’autre jambe est tendue en hauteur."),
  mouvement("DUMBBELL_DEADLIFT", "DEADLIFT", "souleve-de-terre", 182, "Soulevé de terre avec haltères", HALTERES,
    ["Recule les hanches, genoux souples", "Dos long, regard devant toi vers le sol", "Haltères près des jambes"],
    "Départ : hanches en arrière, dos long, haltères devant les tibias. Arrivée : debout, haltères devant les cuisses."),
  mouvement("DUMBBELL_OVERHEAD_SQUAT_SINGLE_ARM", "SQUAT", "squat-bras-leve", 207, "Squat, un haltère au-dessus de la tête", "Un haltère léger",
    ["Bras tendu, haltère au-dessus de l’épaule", "Talons au sol", "Descends seulement si le bras reste stable"],
    "Départ : debout, un bras tendu vers le haut avec un haltère. Arrivée : en squat, le bras et l’haltère toujours au-dessus de la tête, l’autre bras devant."),
  mouvement("DUMBBELL_PUSH_PRESS", "SHOULDER_PRESS", "push-press", 210, "Push press avec haltères", HALTERES,
    ["Petite flexion des genoux", "Pousse avec les jambes, puis les bras", "Finis sans creuser le dos"],
    "Départ : haltères aux épaules, genoux un peu pliés. Arrivée : debout, les deux bras tendus au-dessus de la tête."),
  mouvement("GOBLET_SQUAT", "SQUAT", "squat-gobelet", 181, "Squat gobelet", "Un haltère",
    ["Haltère contre la poitrine", "Genoux dans l’axe des pieds", "Talons au sol, dos long"],
    "Départ : debout, un haltère vertical tenu à deux mains contre la poitrine. Arrivée : en squat, l’haltère toujours contre la poitrine."),
  mouvement("KNEE_FOLDS", "CORE", "levees-genou", 322, "Levées de genou Pilates", TAPIS,
    ["Bassin immobile", "Un genou monte à angle droit", "Repose le pied doucement"],
    "Départ : sur le dos, genoux pliés, pieds au sol. Arrivée : un genou est levé à angle droit au-dessus de la hanche, l’autre pied reste au sol."),
  mouvement("PILATES_PUSHUP", "PUSH_UP", "pompe-pilates", 389, "Pompe Pilates", TAPIS,
    ["Enroule le dos, genoux souples si besoin", "Avance avec les mains jusqu’à la planche", "Coudes près du corps, puis retour"],
    "Trois positions, aller puis retour : debout, puis enroulée mains au sol, puis en pompe basse avec les coudes près du corps."),
  mouvement("PLANK_WITH_ARM_RAISE", "PLANK", "planche-bras", 412, "Planche avec lever de bras", TAPIS,
    ["Mains sous les épaules", "Lève un bras devant, sans hâte", "Bassin stable, pieds écartés si besoin"],
    "Départ : en planche, les deux mains au sol. Arrivée : un bras est levé devant, l’autre main reste au sol."),
  mouvement("PLANK_WITH_OBLIQUE_CRUNCH", "PLANK", "planche-genou", 386, "Planche, genou vers le coude", TAPIS,
    ["Mains sous les épaules", "Genou vers le coude du même côté", "Épaules et bassin stables"],
    "Départ : en planche, jambes tendues. Arrivée : un genou est ramené vers le coude du même côté."),
  mouvement("SINGLE_ARM_DUMBBELL_SWING", "HIP_SWING", "swing", 180, "Swing à un bras avec haltère", "Un haltère",
    ["Recule les hanches, dos long", "L’élan vient des hanches, pas du bras", "Stop à hauteur d’épaule"],
    "Départ : hanches en arrière, un haltère tenu d’une main entre les jambes. Arrivée : debout, le bras tendu devant à hauteur d’épaule."),
  mouvement("SQUAT_THRUSTS", "TOTAL_BODY", "squat-thrust", 428, "Squat thrust", TAPIS,
    ["Mains bien à plat au sol", "Pieds en arrière, puis retour accroupi", "Relève-toi sans sauter"],
    "Trois positions, aller puis retour : debout, puis accroupie mains au sol, puis en planche, pieds en arrière."),
  mouvement("SWIMMING", "CORE", "nage", 275, "La nage Pilates", TAPIS,
    ["À plat ventre, nuque longue", "Lève un bras et la jambe opposée", "Alterne calmement, sans forcer le dos"],
    "À plat ventre au sol. D’abord un bras et la jambe opposée levés, puis l’autre bras et l’autre jambe."),
  ["TICK_TOCK_SIDE_ROLL", { categorie: "MOVE", cle: null, nom: "Tick tock side roll", materiel: null, reperes: [], confirme: false }],
  mouvement("WALKING_LUNGE", "LUNGE", "fentes-marchees", 184, "Fentes marchées", CORPS,
    ["Un grand pas, buste droit", "Genou avant au-dessus du pied", "La jambe arrière passe devant au pas suivant"],
    "Trois temps, en avançant, mains sur les hanches : en fente, puis debout sur la jambe avant pendant que la jambe arrière passe devant, puis en fente de l’autre jambe, plus loin."),
  mouvement("WEIGHTED_SEATED_CALF_RAISE", "CALF_RAISE", "mollets-assis", 145, "Mollets assis avec charge", "Un haltère et un siège stable",
    ["Charge posée sur les cuisses, bien tenue", "Monte les talons, avant du pied au sol", "Redescends lentement"],
    "Départ : assise, un haltère sur les cuisses, pieds à plat. Arrivée : les talons sont levés, l’avant des pieds reste au sol.")
]);

export function illustrationPour(code, categorie) {
  const fiche = EXERCICES.get(code);
  return fiche?.categorie === categorie ? fiche : undefined;
}
