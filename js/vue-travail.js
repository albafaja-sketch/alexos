/* 113 : ce qui est à faire, puis les agents. Les noms restent locaux. */
import { h, ic } from "./dom.js";
import { courte, dateFr, jourDe, NON_VERIFIE } from "./dates.js";
import { gestes } from "./format.js";
import { agent113, codeAgent, servicesAVenir } from "./travail.js";
import { couvert, NON_RECU } from "./periodes.js";
import { ACTIONS, titreLocal, libelleAgent, validerAnnuaire } from "./identites.js";
import { champ, dire, fenetreDetail, fenetreDire, fermer, formulaire, garderVivante, intro, ouvrir, second, valider } from "./fenetres.js";
import { depliant, repli, enAttente, etatDe, ligne, marque, notesDe, pied } from "./affichage.js";
import { entete, lienSuite, manque, plageFr, plat, segment } from "./vue-commun.js";

const TYPES = Object.keys(ACTIONS);
const TETE = 5;
let filtre = "tous", recherche = "";
const simple = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-‐‑’']/g, " ");
const nom = (ctx, code) => libelleAgent(ctx.identites, code);
const majuscule = s => s[0].toUpperCase() + s.slice(1);

/* Période non couverte aujourd’hui : l’état des actions reste celui du dernier relevé, annoncé comme tel. */
const dateReleve = (ctx, r) => couvert(r, ctx.m.aujourdhui) ? ctx.m.aujourdhui : ctx.m.vue.ref;
const liensDe = r => new Map((r?.agents || []).flatMap(a => Object.entries(a.actions).map(([type, id]) => [id, { code: a.code, type }])));

/* ---------- Services ---------- */
function serviceTexte(ctx, s) {
  const jour = jourDe(s.debut), encours = Date.parse(s.debut) <= ctx.m.maintenant;
  return s.service + ", " + (encours ? "en cours, " : jour === ctx.m.aujourdhui ? "aujourd’hui, " : courte(jour) + ", ") + plageFr(s.debut, s.fin, jour);
}
function prochainService(ctx, r, services) {
  if (services === NON_RECU) return "Service non reçu";
  if (services === NON_VERIFIE) return "Service non vérifié";
  if (services.length) return serviceTexte(ctx, services[0]);
  return "Aucun service connu jusqu’au " + dateFr(r.sources.map(s => s.au).sort()[0], { day: "numeric", month: "long" });
}

/* ---------- À faire ---------- */
function aFaire(ctx, r) {
  const { vue } = ctx.m, liens = liensDe(r);
  const l = vue.jour.filter(t => t.domaine === "travail").sort((a, b) => (a.statut === "fait") - (b.statut === "fait") || (a.echeance || "9").localeCompare(b.echeance || "9") || a.id.localeCompare(b.id));
  const rang = t => {
    const a = liens.get(t.id);
    /* Un plan ancien ne rajeunit pas l’échéance : elle se lit depuis aujourd’hui. */
    const ref = vue.ref > ctx.m.aujourdhui ? vue.ref : ctx.m.aujourdhui;
    return ligne(ctx, t, t.echeance ? "echeances" : "libres", a ? { ref, plus: [["Agent", nom(ctx, a.code)]] } : { ref });
  };
  const reste = l.slice(TETE);
  return h("section", {}, h("h2", { id: "journee", tabindex: "-1" }, "À faire maintenant"),
    l.some(t => t.statut !== "fait") ? null : h("p", { class: "rien" }, l.length ? "Tout est coché pour aujourd’hui." : "Rien à faire aujourd’hui dans ce qui a été reçu."),
    l.length > 0 && h("div", { class: "carte" }, h("ul", { class: "lignes echeances" }, l.slice(0, TETE).map(rang)),
      reste.length > 0 && depliant("travail-reste", {}, h("summary", { "data-fk": "travail-reste" }, h("span", {}, reste.length > 1 ? "Voir les " + reste.length + " autres" : "Voir l’autre"), h("span", {}), ic("chevron")), h("ul", { class: "lignes echeances" }, reste.map(rang)))));
}

/* ---------- Agents ---------- */
const court = d => dateFr(d, { day: "numeric", month: "short" });
function etatAction(ctx, t, avecDate) {
  const attente = enAttente(t), reel = avecDate && t.reel.map(s => s.date).sort().pop();
  const texte = t.statut === "fait" ? "Fait" + (reel ? " le " + dateFr(reel, { day: "numeric", month: "long", ...(reel.slice(0, 4) !== ctx.m.aujourdhui.slice(0, 4) && { year: "numeric" }) }) : "") : t.statut === "non fait" ? "Pas fait" : t.statut === "partiel" ? "En partie"
    : t.statut === "à replacer" ? "À replacer" : t.statut === NON_VERIFIE ? "Non vérifié"
      : t.report ? "Le " + court(t.date) : t.echeance ? (t.echeance < ctx.m.aujourdhui ? "Échu le " : "Avant le ") + court(t.echeance) : "Prévu";
  return [h("span", {}, texte), attente && h("span", { class: "attente" }, t.report ? "Reporté" : "En attente")];
}
/* La case s’annonce par le nom affiché, relié par identifiant : aucun nom dans un attribut. */
function caseAction(ctx, t, ids, fk) {
  const g = gestes(t), c = marque(ctx, t, g);
  if (c.matches("input")) { c.removeAttribute("aria-label"); c.setAttribute("aria-labelledby", ids); c.dataset.fk = fk; }
  return c;
}
function cellule(ctx, code, type, t) {
  const id = "a-" + code + "-" + type;
  return h("li", { class: t === NON_VERIFIE ? "inconnu" : t.statut === "fait" ? "fait" : "" }, h("span", { class: "nom-action", id }, ACTIONS[type]),
    t === NON_VERIFIE ? h("span", { class: "point info", "aria-hidden": "true" }) : caseAction(ctx, t, id + " a-" + code, "liste-" + t.id),
    h("small", {}, t === NON_VERIFIE ? "Non vérifié" : etatAction(ctx, t)));
}
const resteAFaire = a => typeof a.etat === "object" && TYPES.some(k => a.etat.actions[k] !== NON_VERIFIE && a.etat.actions[k].statut !== "fait");
function carteAgent(ctx, r, a) {
  const { code, etat } = a, n = nom(ctx, code);
  return h("li", { class: "agent", "data-code": code },
    h("button", { type: "button", class: "qui", "aria-haspopup": "dialog", "data-fk": "agent-" + code, onclick: () => fenetreAgent(ctx, code) },
      h("strong", { id: "a-" + code }, n), n !== code && h("span", { class: "code" }, code), h("small", {}, prochainService(ctx, r, a.services))),
    typeof etat === "string" ? h("p", { class: "discret" }, "Suivi " + etat + " pour cette année.")
      : h("ul", { class: "actions-agent" }, TYPES.map(k => cellule(ctx, code, k, etat.actions[k]))));
}
function codesAgents(ctx, r) {
  const codes = new Set(r?.agents.map(a => a.code));
  for (const t of ctx.m.vue.taches.values()) if (codeAgent(t.agent)) codes.add(t.agent);
  return codes;
}
function agents(ctx, r) {
  const date = dateReleve(ctx, r), codes = [...codesAgents(ctx, r)];
  const tous = codes.map(code => ({ code, etat: agent113(r, code, date, ctx.m.vue), services: servicesAVenir(r, code, ctx.m.maintenant), nom: nom(ctx, code) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
  const ouverts = new Set([...ctx.m.vue.taches.values()].filter(t => t.statut !== "fait").map(t => t.agent));
  const retenus = filtre === "reste" ? tous.filter(a => resteAFaire(a) || ouverts.has(a.code)) : tous;
  const cles = new Map(retenus.map(a => [a.code, " " + simple(a.nom + " " + a.code)]));
  const liste = h("ul", { class: "agents" }, retenus.map(a => carteAgent(ctx, r, a))), compte = h("p", { class: "discret compte", role: "status" });
  const rien = h("p", { class: "rien" });
  /* La recherche masque des lignes sans redessiner : la frappe reste fluide. */
  function chercher() {
    const mots = simple(recherche).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const li of liste.children) { const ok = mots.every(x => cles.get(li.dataset.code).includes(" " + x)); li.hidden = !ok; n += ok; }
    compte.textContent = n + (n > 1 ? " agents" : " agent") + (n < tous.length ? " sur " + tous.length : "");
    rien.hidden = n > 0; liste.hidden = !n;
    rien.textContent = n ? "" : mots.length ? "Personne ne correspond à cette recherche." : filtre === "reste" ? "Rien ne reste à faire parmi ce qui est vérifié." : "Aucun agent reçu.";
  }
  const saisie = h("input", { type: "search", "aria-label": "Chercher un agent", placeholder: "Chercher un agent", autocomplete: "off", autocapitalize: "none", autocorrect: "off", spellcheck: "false", "data-fk": "recherche-agent", value: recherche,
    oninput: ev => { recherche = ev.target.value; chercher(); } });
  chercher();
  return h("section", {}, h("h2", {}, "Agents"),
    date !== ctx.m.aujourdhui && h("p", { class: "etat-jour" }, h("span", {}, "Relevé du " + dateFr(date, { day: "numeric", month: "long" }) + ". Rien de reçu pour aujourd’hui.")),
    h("div", { class: "outils" }, h("div", { class: "chercher" }, saisie), segment("Agents montrés", "agents", [["tous", "Tous"], ["reste", "Reste à faire"]], filtre, k => { filtre = k; ctx.redessiner(); })),
    compte, liste, rien);
}

/* ---------- Fiche ---------- */
function fenetreAgent(ctx, code) {
  const dessiner = () => {
    const r = ctx.m.journee?.rubriques.travail || { agents: [], sources: [] };
    const etat = agent113(r, code, dateReleve(ctx, r), ctx.m.vue), services = servicesAVenir(r, code, ctx.m.maintenant), n = nom(ctx, code);
    const connues = typeof etat === "object" ? TYPES.map(k => [k, etat.actions[k]]) : [], premiere = connues.find(([, t]) => t !== NON_VERIFIE);
    const dates = r.agents.filter(a => a.code === code).flatMap(a => Object.entries(a.echeances || {}));
    const supplement = [...ctx.m.vue.taches.values()].filter(t => t.agent === code && !connues.some(([, x]) => x.id === t.id));
    const sansDate = [...supplement.map(t => ["tache-" + t.id, t]), ...connues.filter(([k, t]) => t !== NON_VERIFIE || !dates.some(([type]) => type === k))];
    ouvrir(n, n !== code && intro("Code " + code),
      h("p", { class: "intro attente", role: "status", "data-avis": true }),
      typeof etat === "string" && intro("Suivi " + etat + " pour cette année."),
      sansDate.length > 0 && h("ul", { class: "fiche" }, sansDate.map(([k, t]) => t === NON_VERIFIE
        ? h("li", {}, h("span", { class: "point info", "aria-hidden": "true" }), h("span", { class: "texte" }, h("strong", {}, ACTIONS[k]), h("small", {}, "Non vérifié")))
        : h("li", { class: t.statut === "fait" ? "fait" : "" }, caseAction(ctx, t, "f-" + k + " fenetre-titre", "case-" + k),
          h("button", { type: "button", class: "texte", "data-fk": "fiche-" + k, "aria-haspopup": "dialog", onclick: () => fenetreDetail(ctx, t, [["Agent", nom(ctx, code)]]) },
            h("strong", { id: "f-" + k }, titreLocal(ctx, t)), h("small", {}, etatAction(ctx, t, true).flatMap((x, i) => i && x ? [" · ", x] : [x]))),
          h("span", { class: "vers", "aria-hidden": "true" }, ic("chevron")), notesDe(ctx, t)))),
      dates.length > 0 && h("h3", { class: "sous-titre" }, "Échéances sans tâche"),
      dates.length > 0 && h("ul", { class: "services" }, dates.sort((a, b) => a[1].localeCompare(b[1])).map(([k, d]) =>
        h("li", {}, ACTIONS[k] + " · " + courte(d) + " " + d.slice(0, 4)))),
      h("h3", { class: "sous-titre" }, "Prochains services"),
      Array.isArray(services) && services.length ? h("ul", { class: "services" }, services.slice(0, 5).map(s => h("li", {}, majuscule(serviceTexte(ctx, s))))) : intro(prochainService(ctx, r, services) + "."),
      h("div", { class: "valider" }, second("Noter", () => fenetreDire(ctx, premiere ? premiere[1].id : "journee", code + " : "))));
    garderVivante(dessiner);
  };
  dessiner();
}

/* ---------- Annuaire ---------- */
const PROMESSE = "Ces noms restent sur cet appareil. Ils ne sont jamais envoyés : dans tes notes et tes ajouts, un code les remplace.";
const ECHEC = "Rien n’a été enregistré. Vérifie le fichier, ou l’espace libre de cet appareil.";
async function garder(ctx, liste, place, message, avant) {
  try { await ctx.annuaire.enregistrer(liste, avant); fermer(); dire(message); }
  catch { place.textContent = ECHEC; }
}
function fenetrePersonne(ctx, code, existe) {
  const liste = ctx.identites || [], x = existe && liste.find(a => a.code === code);
  const texte = (valeur, plus) => h("input", { type: "text", required: true, maxlength: 80, autocomplete: "off", autocorrect: "off", autocapitalize: "words", spellcheck: "false", value: valeur || "", ...plus });
  const c = texte(code, { autocapitalize: "characters", maxlength: 5, readonly: !!x, "data-debut": !code }), prenom = texte(x?.prenom, { "data-debut": !!code }), nomFamille = texte(x?.nom), matricule = texte(x?.matricule, { required: false, maxlength: 40 });
  const place = h("p", { class: "intro attente", role: "status" }), autres = liste.filter(a => a !== x);
  ouvrir(x ? "Modifier" : "Ajouter à l’annuaire", intro(PROMESSE), formulaire(() => {
    const p = { code: c.value.trim().toUpperCase(), prenom: prenom.value.trim(), nom: nomFamille.value.trim(), matricule: matricule.value.trim() || undefined };
    if (!codeAgent(p.code)) { place.textContent = "Le code commence par A, suivi de 2 à 4 chiffres, comme A07."; c.focus(); return; }
    if (autres.some(a => a.code === p.code)) { place.textContent = "Le code " + p.code + " est déjà dans l’annuaire."; c.focus(); return; }
    try { validerAnnuaire([p]); } catch { place.textContent = "Prénom et nom : lettres, espaces, traits d’union et apostrophes seulement. Matricule : lettres, chiffres, espaces et tirets."; return; }
    garder(ctx, [...autres, p].sort((a, b) => a.code.localeCompare(b.code, "fr", { numeric: true })), place, x ? "Annuaire modifié." : "Ajouté à l’annuaire.", liste);
  }, champ("Code", c), champ("Prénom", prenom), champ("Nom", nomFamille), champ("Matricule, facultatif", matricule), place,
  h("div", { class: "valider" }, valider("Enregistrer").firstChild, x && second("Effacer cette personne", () => garder(ctx, autres, place, "Personne effacée de l’annuaire.", liste)))));
}
function fenetreEffacer(ctx) {
  const avant = ctx.identites;
  const place = h("p", { class: "intro attente", role: "status" });
  ouvrir("Effacer tout l’annuaire ?", intro("Les noms disparaîtront de cet appareil, sans copie. Les agents s’afficheront par leur code."), place,
    h("div", { class: "valider" }, h("button", { type: "button", class: "bouton", onclick: () => garder(ctx, [], place, "Annuaire effacé.", avant) }, "Effacer l’annuaire"), second("Garder", fermer)));
}
function fenetreImporter(ctx) {
  const place = h("p", { class: "intro attente", role: "status" }), fichier = h("input", { type: "file", accept: ".json,application/json", required: true, "data-debut": true });
  async function importer(documentPrive, revision) {
    try {
      const accepter = (bilan, version) => {
        if (revision !== undefined) return true;
        // La confirmation se fait hors verrou. Une modification entre-temps invalide le bilan.
        if (place.closest("dialog")?.open) ouvrir("Confirmer l’import", intro(bilan), place,
          h("div", { class: "valider" }, h("button", { type: "button", class: "bouton", onclick: () => importer(documentPrive, version) }, "Confirmer"),
            second("Annuler", fermer)));
        return false;
      };
      if (await ctx.annuaire.importer(documentPrive, accepter, revision)) { fermer(); dire("Import terminé."); }
    } catch { place.textContent = ECHEC; }
  }
  ouvrir("Importer un fichier", intro("Choisis prive-113.json ou un ancien annuaire. Les libellés absents du fichier restent sur cet appareil."),
    formulaire(() => fichier.files[0] && importer(fichier.files[0]), champ("Fichier JSON", fichier), place, valider("Importer")),
    h("details", { class: "aide" }, h("summary", {}, h("span", {}, "Format attendu"), h("span", {}), ic("chevron")),
      intro("Format 1 avec genere_le, annuaire ou libelles, ou les deux. Ancien tableau accepté, exemple inventé :"), h("pre", {}, "[\n  {\n    \"code\": \"A07\",\n    \"prenom\": \"Zélie\",\n    \"nom\": \"Bellenuée\",\n    \"matricule\": \"XX8106\"\n  }\n]")));
}
function vueAnnuaire(ctx) {
  const l = ctx.identites, connus = new Set((l || []).map(a => a.code));
  const sans = [...codesAgents(ctx, ctx.m.journee?.rubriques.travail)].filter(c => !connus.has(c)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  const bouton = (texte, fk, action, classe = "bouton second") => h("button", { type: "button", class: classe, "aria-haspopup": "dialog", "data-fk": fk, onclick: action }, texte);
  const rang = (code, contenu, existe) => h("li", {}, h("button", { type: "button", "aria-haspopup": "dialog", "data-fk": "personne-" + code, onclick: () => fenetrePersonne(ctx, code, existe) }, h("span", { class: "code" }, code), h("span", {}, contenu), ic("chevron")));
  return h("div", { class: "annuaire" }, plat(h("p", { class: "retour" }, h("a", { href: "#travail", "data-fk": "retour-113" }, ic("chevron"), "113")),
    entete(ctx, "Annuaire de cet appareil", PROMESSE),
    !l && h("p", { class: "rien message" }, "Données privées illisibles. Aucune note ne peut partir. Pour repartir sans copie, utilise « Déconnecter et tout effacer »."),
    l?.length === 0 && h("p", { class: "rien message" }, "L’annuaire est vide : les agents s’affichent par leur code, et aucun nom ne serait reconnu dans une note. Écris seulement les codes."),
    h("div", { class: "valider" }, bouton("Importer un fichier", "annuaire-importer", () => fenetreImporter(ctx), l?.length ? "bouton second" : "bouton"), l && bouton("Ajouter", "annuaire-ajouter", () => fenetrePersonne(ctx, "", false)), !!l?.length && bouton("Effacer l’annuaire", "annuaire-effacer", () => fenetreEffacer(ctx))),
    l && sans.length > 0 && h("section", {}, h("h2", {}, "Codes sans nom"), h("ul", { class: "rangs personnes" }, sans.map(c => rang(c, "Donner un nom", false)))),
    l?.length > 0 && h("section", {}, h("h2", {}, l.length > 1 ? l.length + " personnes" : "Une personne"), h("ul", { class: "rangs personnes" }, l.map(a => rang(a.code, a.prenom + " " + a.nom, true))))));
}

/* ---------- Écran ---------- */
export function vueTravail(ctx, [page] = []) {
  if (page === "annuaire" && ctx.annuaire) return vueAnnuaire(ctx);
  const r = ctx.m.journee?.rubriques.travail, absent = manque(ctx, "travail", "Les tâches 113 du plan restent là."), l = ctx.identites;
  const codes = codesAgents(ctx, r);
  const faits = [...(ctx.m.vue.historique || [])].map(id => ctx.m.vue.taches.get(id)).filter(t => !codes.has(t.agent));
  return h("div", { class: "travail" }, plat(entete(ctx, "113"), absent,
    ctx.annuaire && l?.length === 0 && h("p", { class: "rien message" }, "L’annuaire de cet appareil est vide. Dans une note, écris seulement le code d’un agent : un nom ne serait pas reconnu."),
    ctx.annuaire && !l && h("p", { class: "rien message" }, "L’annuaire de cet appareil est illisible. Aucune note ne peut partir avant sa remise en état."),
    !ctx.m.premiere && aFaire(ctx, r), (r || codes.size) && agents(ctx, r || { agents: [], sources: [] }),
    faits.length > 0 && repli("deja-fait", "Déjà fait", faits.length, h("ul", { class: "rangs" }, faits.map(t =>
      h("li", {}, h("button", { type: "button", class: "ouvrir", "data-fk": "historique-" + t.id, onclick: () => fenetreDetail(ctx, t) },
        h("strong", {}, titreLocal(ctx, t)), " · ", h("small", {}, etatAction(ctx, t, true))))))),
    ctx.annuaire && h("div", { class: "carte lien-annuaire" }, lienSuite("#travail/annuaire", "Annuaire de cet appareil", "annuaire")), pied(ctx, r?.sources)));
}
