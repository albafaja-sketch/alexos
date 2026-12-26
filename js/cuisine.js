import { dateValide, jourDe, plusJours } from "./dates.js";
import { couvert, exiger, instant, texte } from "./periodes.js";

export function lireCuisine(r, taches, etapes, avis) {
  if (r.pause !== undefined) {
    const p = r.pause;
    exiger(texte(p?.motif));
    return { pause: { motif: p.motif, ...(dateValide(p.reprise) && { reprise: p.reprise }) }, repas: [], stocks: [] };
  }
  const stocks = [], repas = [], plats = new Map();
  exiger(Array.isArray(r.repas) && Array.isArray(r.stocks ?? []));
  for (const s of r.stocks ?? []) {
    if (s?.confirme === true && texte(s.texte) && dateValide(s.date) && r.sources.some(x => instant(x.lu_le) && s.date <= jourDe(x.lu_le)))
      stocks.push({ texte: s.texte, date: s.date });
    else avis.push("Stock sans confirmation datée ignoré.");
  }
  // La tâche identifie aussi le plat. Résoudre les réservations indépendamment de l’ordre reçu.
  for (const m of r.repas) {
    if (!dateValide(m?.date) || !["midi", "soir"].includes(m.moment) ||
        ("tache" in m) === ("reserve_de" in m)) {
      avis.push("Repas illisible."); continue;
    }
    const { date, moment, tache, reserve_de } = m;
    if ("reserve_de" in m) {
      if (texte(reserve_de) && moment === "midi") repas.push({ date, moment, reserve_de });
      else avis.push("Réservation illisible.");
    } else {
      const t = taches.get(tache);
      if (t?.domaine !== "cuisine" || !t.recette || plats.has(tache)) {
        avis.push("Plat sans tâche unique avec recette."); continue;
      }
      const plat = { date, moment, tache };
      if (dateValide(m.prepare_le)) plat.prepare_le = m.prepare_le;
      plats.set(tache, plat);
      repas.push(plat);
    }
  }
  const reserves = new Set();
  return { stocks, repas: repas.filter(m => {
    if (m.tache) return true;
    const plat = plats.get(m.reserve_de);
    if (plat?.moment !== "soir" || plusJours(plat.date, 1) !== m.date || reserves.has(m.reserve_de)) {
      avis.push("Déjeuner sans dîner lié unique."); return false;
    }
    reserves.add(m.reserve_de);
    return true;
  }) };
}

export function menuCuisine(r, vue) {
  if (!r || r.pause) return [];
  const plats = new Map(r.repas.filter(m => m.tache).map(m => [m.tache, m]));
  return r.repas.map(m => {
    const t = vue.taches.get(m.tache ?? m.reserve_de);
    if (!m.reserve_de) {
      // Publié ailleurs : le plat n’est plus prévu à ce repas. Un repas passé sans coche ne l’est plus non plus.
      const deplace = !!t && t.date !== (m.date < vue.ref ? vue.ref : m.date);
      const repris = m.date < vue.aujourdhui && ["prévu", "partiel"].includes(t?.statut);
      return { ...m, t, deplace, etat: !t || t.report || deplace || repris ? "à revoir avec Lou" : t.statut };
    }
    const portions = t?.recette?.portions.demain_midi;
    const soir = plusJours(m.date, -1);
    // Une tâche reprise dans elements a perdu sa date d’origine.
    const prepare = plats.get(m.reserve_de).prepare_le;
    const bonneDate = (prepare === undefined ? t?.date : prepare) === soir &&
      t?.date === (soir < vue.ref ? vue.ref : soir);
    const confirme = t?.statut === "fait" && !t.report && bonneDate;
    // Prévu seulement tant que le dîner est à venir : après minuit sans coche, Lou doit revoir.
    const attendu = soir >= vue.aujourdhui && t && !t.report && t.date === soir && ["prévu", "partiel"].includes(t.statut);
    const ok = portions > 0 && couvert(r, soir, m.date);
    return { ...m, t, portions, etat: ok && confirme ? "confirmé" : ok && attendu ? "prévu" : "à revoir avec Lou" };
  });
}
