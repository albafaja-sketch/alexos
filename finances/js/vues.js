/* Les écrans communs au Mac et à l’iPhone. Chaque valeur vient du document du moteur ; seules les proportions des barres sont établies ici.
   data-l : largeur en %, data-g : position en %, appliquées par app.js (la page interdit les styles en ligne). */
import { G, M, e0, e2, entier, initiale, jm, jma, maj, mois, moisCourt, num } from "./format.js";
import { barres, courbe } from "./graphes.js";
import { ecartJours } from "./dates.js";
import { bloc, ligneOp, recherche, select, zoneOps } from "./tableaux.js";

export const IC = { jour: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', env: '<path d="M3 7h18v12H3zM3 7l9 7 9-7"/>', avenir: '<path d="M3 18l6-6 4 4 8-9M15 7h6v6"/>', impots: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9.5 16.5l5-5"/><circle cx="9.8" cy="12" r=".9"/><circle cx="14.2" cy="16" r=".9"/>', placer: '<path d="M12 21V10M12 14c-5 0-7-3-7-7 5 0 7 3 7 7zM12 11c0-4 2-6 7-6 0 4-2 7-7 7"/>', sim: '<path d="M5 7h14M5 17h14"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>', patri: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H2"/>', paie: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>', ops: '<path d="M5 6h14M5 12h14M5 18h9"/>', suivi: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', releves: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>', reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>', plus: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>' };
export const NOM = { jour: "Aujourd’hui", env: "Enveloppes", ops: "Opérations", avenir: "Avenir", impots: "Impôts", placer: "Épargne", sim: "Simuler", patri: "Patrimoine", paie: "Paie", suivi: "À vérifier" };
export const MAC = { releves: "Relevés", reglages: "Réglages" };
export const PLUS = ["ops", "impots", "placer", "patri", "paie", "suivi"];
export const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const part = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
export const graphe = (id, nom) => `<svg class="gr" id="${id}" role="img" aria-label="${nom}"></svg>`;
export const boutons = (k, liste, choisi, plus = "") => `<div class="seg ${plus}">${liste.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${v === choisi}">${t}</button>`).join("")}</div>`;
const ligne = x => `<div class="li"><div class="j"><b>${num(x.d)}</b>${moisCourt(x.d)}</div><div class="n">${x.l}<span>${x.s}</span></div><div class="m">${x.e ? "+ " : ""}${M(x.m)}</div></div>`;
/* Financé : payé sans découvert, quel que soit le compte. */
const etatF = x => `<span class="puce ${x.ok ? "v" : "a"}">${x.ok ? "✓ financée" : "découvert prévu"}</span>`;
const detailF = x => (x.ce ? (x.lep ? `${M(x.lep)} du LEP, ${M(x.ce)} du compte courant` : "payée par le compte courant") : "payée par le LEP") + (x.creux ? `, qui descend à ${M(x.creux.m)} le ${jm(x.creux.d)}` : "");
export const rien = t => `<section class="c"><div class="pt">${t}</div></section>`;
export const tete = (t, s) => `<header><div><h1 id="titre" tabindex="-1">${t}</h1><div class="sous">${s}</div></div><div class="actions"><button class="oeil" data-a="cache" aria-label="Masquer ou afficher les montants">${svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')}</button><button class="oeil" data-a="verrou" aria-label="Verrouiller">${svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')}</button></div></header>`;

/* et : choix de la personne. D : document. auj : jour réel de l’appareil. */
export const V = {
  jour(D, et, auj, pied, X) {
    const a = D.aujourdhui, r = a.reste, b = a.bas, age = ecartJours(D.jour, auj), conseils = a.virements.filter(v => !v.auto);
    const ce = conseils.filter(v => v.d <= auj), liste = et.tout ? a.depenses : a.depenses.slice(0, 5), libres = a.libre;
    const puce = age < 0 || age > 1 ? `<span class="puce a">à actualiser</span>` : ce.length ? `<span class="puce a">${ce.some(v => v.d < auj) ? "à faire ou à vérifier" : "à faire aujourd’hui"}</span>` : `<span class="puce v">✓ rien aujourd’hui</span>`;
    return tete(NOM.jour, `${jma(auj)} · prochaine paie le ${jm(D.paie)}`) + `<div class="g">
${age > 1 ? `<section class="c alerte"><b>Données du ${jma(D.jour)}</b><div class="pt">${X.mac ? `<button class="lien" data-k="vue" data-v="releves">Importer mes relevés et actualiser</button>` : "Actualise sur le Mac pour les remettre à jour."}</div></section>` : ""}
<section class="c s5"><h2>Reste à vivre</h2><div class="gros">${G(r.m)}</div><div class="pt">jusqu’au ${jm(r.fin)}</div><div class="barre" role="img" aria-label="Part du budget dépensée"><i data-l="${part(r.depense, r.total)}"></i><i class="r" data-l="${part(r.estime, r.total)}"></i></div><div class="pt">${M(r.depense)} dépensés sur ${M(r.total)}</div></section>
<section class="c s7"><div class="entre"><div><h2>Point bas avant la paie</h2><div class="moy">${G(b.m)}</div></div><span class="puce ${b.m < 0 ? "a" : "v"}">le ${jm(b.d)}</span></div>${graphe("ce", `Solde prévu du compte courant jusqu’à la paie, point bas ${e2(b.m)} le ${jm(b.d)}`)}<div class="pt">${b.du ? `${b.autorise ? "Dans le découvert autorisé" : "Au-delà du découvert autorisé"} du ${jm(b.du)} au ${jma(b.au)}.` : "Aucun découvert prévu."}</div></section>
<section class="c s7"><div class="entre mil"><h2 class="h2n">Virements conseillés</h2>${puce}</div><div class="mt8">${a.virements.map(ligne).join("") || `<div class="pt">Aucun d’ici la prochaine paie.</div>`}</div></section>
<section class="c s5"><h2>À décider</h2>${a.decider.map(x => `<div class="li"><div class="n">${x.de} vers ${x.vers}<span>achats payés par l’autre compte${X.mac ? " · à décider dans Réglages" : ""}</span></div><div class="m">${M(x.m)}</div></div>`).join("") || `<div class="pt">Rien en attente.</div>`}${a.anomalies ? `<div class="sep"><span class="puce a">${a.anomalies} point${a.anomalies > 1 ? "s" : ""} à traiter</span><button class="lien bl" data-k="vue" data-v="suivi">Voir lesquels</button></div>` : ""}</section>
${D.comptes.map(c => `<section class="c s3"><h2>${c.n}</h2><div class="moy">${G(c.m)}</div><div class="pt">${c.carte ? `carte de ${M(c.carte.m)} le ${jm(c.carte.d)}` : "relevé du " + jm(c.d)}</div></section>`).join("")}
<section class="c s7"><h2>Prochaines dépenses</h2>${liste.map(ligne).join("")}${a.depenses.length > 5 ? `<button class="lien" data-a="tout">${et.tout ? "Réduire" : "Voir tout jusqu’à la paie"}</button>` : ""}</section>
<section class="c s5"><h2>Épargne libre</h2><div class="gros">${G(libres[0].m)}</div><div class="pt">d’ici ${libres[0].n} mois, une fois tes échéances réservées</div>${libres.slice(1).map(x => `<div class="li"><div class="n">D’ici ${x.n} mois</div><div class="m">${M(x.m)}</div></div>`).join("")}</section></div>`;
  },
  env(D, et, auj, pied, X) {
    const E = D.enveloppes, s = E.liste.find(x => x.id === et.env) || E.liste[0], R = E.recalibrage, courant = E.cycles.at(-1);
    if (!s) return tete(NOM.env, "") + rien("Aucune enveloppe reçue.");
    const k = E.cycles.find(c => c.k === et.cyc) || courant, suivis = s.h.filter(p => s.c[p[0]]?.dispo != null), depasses = suivis.filter(p => s.c[p[0]].reste < 0).length;
    const passes = E.cycles.slice(0, -1).reverse().map(c => [c, E.liste.filter(x => x.c[c.k]?.dispo != null)]).filter(x => x[1].length);
    return tete(NOM.env, `Cycle du ${k.d ? jm(k.d) : "…"} au ${jm(k.f)}`) + `<div class="g">
<section class="c s7">${E.cycles.length > 3 ? select("cyc", "Cycle", E.cycles.map(c => [c.k, maj(mois(c.k))]).reverse(), k.k) : boutons("cyc", E.cycles.map(c => [c.k, mois(c.k)]), k.k)}
${E.liste.map(x => {
      const q = x.c[k.k], libre = q?.dispo == null, dep = q && part(q.dep, q.dispo), en = q && Math.min(100 - dep, part(q.eng, q.dispo));
      return `<button class="env" data-k="env" data-v="${x.id}" aria-pressed="${x === s}"><div class="h"><b>${x.n}</b><span class="moy">${q ? G(libre ? q.dep : q.reste) : "—"}</span></div>${libre ? `<div class="p"><span>Sans budget</span><span>${q ? "dépensé" : ""}</span></div>`
        : `<div class="barre"><i class="${q.reste < 0 ? "x" : ""}" data-l="${dep}"></i>${q.eng ? `<i class="r" data-l="${en}"></i>` : ""}</div><div class="p"><span>${M(q.dep)} sur ${M(q.dispo)}${q.eng ? ` · ${M(q.eng)} réservés` : ""}</span><span>${q.reste < 0 ? "dépassé" : q.etat === "dépassement probable" ? "à surveiller" : "reste"}</span></div>`}</button>`;
    }).join("")}</section>
<section class="c s5"><h2>${s.n}, mois par mois</h2>${s.moy == null ? "" : `<div class="moy">${G(s.moy)}</div><div class="pt mb8">dépensés par mois en moyenne sur 12 mois</div>`}${graphe("hist", "Dépenses mensuelles, " + s.n)}${s.budget && s.depuis ? `<div class="pt mt8"><span class="trait"></span>Budget ${M(s.budget)} depuis ${mois(s.depuis)}${suivis.length ? ` · ${depasses ? `dépassé ${depasses} fois sur ${suivis.length}` : "jamais dépassé"}` : ""}</div>` : ""}
</section>
<section class="c s5"><h2>Historique</h2>${[...s.h].reverse().slice(0, et.hm ? 99 : 6).map(p => { const q = s.c[p[0]], b = q?.dispo != null; return `<button class="li" data-k="mv" data-v="${p[0]}" aria-pressed="${et.mv === p[0]}"><span class="n">${maj(mois(p[0]))}<span>${b ? `budget ${M(q.dispo)}` : s.budget ? "avant la mise en place du budget" : "sans budget"}</span></span><span class="m dr">${M(p[1])}${b ? `<br><span class="puce ${q.reste < 0 ? "a" : "v"}">${q.reste < 0 ? `dépassé de ${M(-q.reste)}` : `reste ${M(q.reste)}`}</span>` : ""}</span></button>`; }).join("")}${s.h.length > 6 ? `<button class="lien" data-a="hm">${et.hm ? "Réduire" : "Voir tous les mois"}</button>` : ""}</section>
${X.operations ? achats(X, et, s, k) : ""}
${passes.length ? `<section class="c"><h2>Budgets des cycles passés</h2>${passes.map(([c, l]) => `<div class="li"><div class="n"><b>${maj(mois(c.k))}</b><div class="puces">${l.map(x => `<span class="puce ${x.c[c.k].reste < 0 ? "a" : "v"}">${x.n} ${x.c[c.k].reste < 0 ? `dépassé de ${M(-x.c[c.k].reste)}` : `tenu, reste ${M(x.c[c.k].reste)}`}</span>`).join("")}</div></div></div>`).join("")}</section>` : ""}
<section class="c ${E.reserves.length ? "s5" : ""}"><h2>Recalibrage trimestriel</h2><div class="pts">${Array.from({ length: R.sur }, (_, i) => `<i class="${i < R.faits ? "o" : ""}"></i>`).join("")}</div>${R.propositions.map(p => `<div class="li"><div class="n">${p.n}<span>budget actuel ${M(p.budget)}</span></div><div class="m">${M(p.propose)}</div></div>`).join("")}<div class="pt">${R.propositions.length ? `Propositions à valider ${X.mac ? "dans Réglages, Mes enveloppes" : "sur le Mac"}.` : R.faits < R.sur ? `${R.faits} cycle${R.faits > 1 ? "s" : ""} complet${R.faits > 1 ? "s" : ""} sur ${R.sur}.${R.des ? ` Première proposition possible à partir du ${jm(R.des)}, toujours soumise à ta validation.` : ""}` : "Aucun budget à revoir."}</div></section>
${E.reserves.length ? `<section class="c s7"><h2>Réservé sur le LEP</h2>${E.reserves.map(p => `<div class="li"><div class="n">${p.n}<span>le ${jma(p.d)} · ${detailF(p)}</span></div><div class="m dr">${M(p.m)}<br>${etatF(p)}</div></div>`).join("")}</section>` : ""}${bloc(X, et, "env")}</div>`;
  },
  ops(D, et, auj, pied, X) {
    if (!X.operations) return tete(NOM.ops, "") + rien("Le détail des opérations n’a pas été reçu avec cette lecture.");
    const u = f => [...new Set(X.operations.map(f))].filter(Boolean).sort((a, b) => a.localeCompare(b, "fr")), ms = u(o => o.k).reverse();
    if (et.om === "" || (et.om !== "*" && !ms.includes(et.om))) et.om = ms[0];
    return tete(NOM.ops, "Toutes les dépenses lues dans tes relevés") + `<div class="outils mb14">${select("om", "Mois", [...ms.map(m => [m, maj(mois(m))]), ["*", "Tous les mois"]], et.om)}${select("oc", "Catégorie", [["*", "Toutes les catégories"], ...u(o => o.cat).map(c => [c, c])], et.oc)}${select("oe", "Enveloppe", [["*", "Toutes les enveloppes"], ...D.enveloppes.liste.map(e => [e.id, e.n]), ["-", "Hors enveloppe"]], et.oe)}${select("ob", "Compte", [["*", "Tous les comptes"], ...u(o => o.compte).map(c => [c, c])], et.ob)}${recherche("oq", et.oq)}</div><div id="oz">${zoneOps(X, et)}</div><div class="g mt20">${bloc(X, et, "depenses", "Carte, paiements fractionnés, catégories, marchands")}</div>`;
  },
  suivi(D, et, auj, pied, X) {
    return tete(NOM.suivi, "Ce que le moteur signale") + `<div class="g">${bloc(X, et, "suivi", "Points signalés et contrôles") || rien("Le détail n’a pas été reçu avec cette lecture.")}</div>`;
  },
  avenir(D, et, auj, pied, X) {
    const A = D.avenir, h = et.hz, bout = A.dettes.at(-1)[0], T = { court: ["Compte courant", `jour par jour jusqu’au ${jm(A.ce.at(-1)[0])}`], moyen: ["Épargne LEP", "à la fin de chaque cycle de paie"], long: ["Dettes restantes", `en fin de semestre, jusqu’à fin ${bout.slice(0, 4)}`] }[h];
    return tete(NOM.avenir, "Projection de référence") + `<div class="g"><section class="c">${boutons("hz", [["court", "3 mois"], ["moyen", "2 ans"], ["long", bout.slice(0, 4)]], h)}<h2 class="encre h2n mt20">${T[0]}</h2><div class="pt">${T[1]}</div>${graphe("av", T.join(", "))}</section>
<section class="c"><div class="trois">${A.reperes[h].map(r => `<div><div class="pt">${r[0]}</div><div class="moy">${G(r[1])}</div><div class="pt">${r[2] ? (h === "long" && r[2].endsWith("-28") && r[0].startsWith("Patrimoine") ? "fin " + r[2].slice(0, 4) : "le " + jma(r[2])) : ""}</div></div>`).join("")}</div></section>
<section class="c"><h2>Grandes échéances à venir</h2>${(et.gr ? A.grandes : A.grandes.slice(0, 5)).map(x => `<div class="li"><div class="j"><b>${num(x.d)}</b>${moisCourt(x.d)}</div><div class="n">${x.l}<span>${x.d.slice(0, 4)}, ${x.c} · ${detailF(x)}</span></div><div class="m dr">${M(x.m)}<br>${etatF(x)}</div></div>`).join("")}${A.grandes.length > 5 ? `<button class="lien" data-a="gr">${et.gr ? "Réduire" : "Voir toute l’année"}</button>` : ""}</section>${bloc(X, et, "avenir")}</div>`;
  },
  sim(D, et) {
    const P = paliers(D);
    return tete("Simuler un achat", "Réponses calculées par le moteur, rien n’est enregistré") + `<div class="g"><section class="c s5"><h2>Montant</h2><div class="gros" id="montant">${P[et.mt].toLocaleString("fr-FR")} €</div><input type="range" min="0" max="${P.length - 1}" value="${et.mt}" id="mt" aria-label="Montant de l’achat">
<div class="champ"><div class="pt">Payé en</div>${boutons("n", [1, 3, 4, 10].map(n => [n, n + " fois"]), et.n)}</div>
<div class="champ"><div class="pt">Avec</div>${boutons("src", [["vie", "Budget de vie"], ["carte", "Carte " + D.comptes[0].n]], et.src)}</div></section>
<section class="c s7" id="reponse">${reponse(D, et)}</section></div>`;
  },
  impots(D, et, auj, pied, X) {
    const I = D.impots, a = I.annees[et.an] || I.annees[0], av = I.avance;
    return tete(NOM.impots, "Estimation du moteur, à confirmer avec l’avis") + `<div class="g">
${I.an ? `<section class="c s7"><div class="entre"><h2>${I.total < 0 ? "À payer" : "À recevoir"} en ${I.an}</h2><span class="puce">estimé</span></div><div class="gros">${entierG(I.total)}</div>${I.versements[0].revenus ? `<div class="pt">solde de l’impôt sur tes revenus ${I.versements[0].revenus}</div>` : ""}<div class="ver mt20">${I.versements.map(x => `<div><i></i><b class="mt">${e2(Math.abs(x.m))}</b>${jm(x.d)}</div>`).join("")}</div></section>` : ""}
${av ? `<section class="c s5"><h2>À recevoir le ${jma(av.d)}</h2><div class="gros">${G(av.m)}</div><div class="pt">Avance sur tes crédits d’impôt. Ce n’est pas un gain : elle est reprise dans le solde suivant.</div></section>` : ""}
<section class="c s7">${boutons("an", I.annees.slice(0, 3).map((x, i) => [i, "Revenus " + x.revenus]), I.annees.indexOf(a))}<div class="mt8">${a.lignes.map(x => `<div class="li ${x[2] === "total" ? "fort" : ""}"><div class="n">${x[0]}</div><div class="m">${x[1] < 0 || x[2] ? "" : "+ "}<span class="mt">${e0(x[1])}</span></div></div>`).join("")}</div><div class="pt mt8">${a.deduit ? `${a.deduit[0]} : ${M(a.deduit[1])}. ` : ""}Solde à régler en ${a.revenus + 1}.</div></section>
<section class="c s5"><h2>Impôt de l’année</h2>${graphe("imp", "Impôt annuel par année de revenus")}<div class="pt mt8">par année de revenus</div></section>${bloc(X, et, "impots")}</div>`;
  },
  placer(D, et, auj, pied, X) {
    const P = D.epargne;
    if (!P) return tete(NOM.placer, "Combien placer, et où") + rien("Les saisies d’épargne salariale n’ont pas été reçues. Actualise sur le Mac.");
    const mx = Math.max(1, ...P.options.map(o => Math.abs(o.g || 0))), sources = [["Intéressement", "Intéressement"], ["RTT", "RTT"], ["PPV", "PPV"]].filter(s => P.pee.some(x => x.src === s[0])), conseils = P.options.filter(o => o.conseil);
    return tete(NOM.placer, "Combien placer, et où") + `<div class="g">
<section class="c s5"><h2>À placer ce cycle</h2><div class="gros">${G(P.placer)}</div>${P.lignes.map(x => `<div class="li"><div class="n">${x.vers}</div><div class="m">${M(x.m)}</div></div>`).join("")}<div class="barre"><i data-l="${part(P.libre, P.filet)}"></i></div><div class="pt">${P.manque ? `Il manque ${M(P.manque)} d’épargne libre pour remplir ton filet de sécurité, avant tout placement.` : "Ton filet de sécurité est rempli."}</div></section>
<section class="c s7"><div class="entre"><div><h2>Mon PEE</h2><div class="moy">${G(P.avoirs)}</div></div><span class="puce">${P.dispo ? "disponible " + M(P.dispo) : "bloqué"}</span></div>${graphe("lots", "Montants débloqués chaque année")}<div class="pt">débloqués chaque année${P.registre_du ? ` · valeurs du ${jma(P.registre_du)}` : ""}</div></section>
${sources.length ? `<section class="c s7"><h2>Et si je versais sur le PEE en ${P.annee} ?</h2><div id="pee">${versement(D, et)}</div><input type="range" min="0" max="${choixPee(D, et).length - 1}" value="${et.pm}" id="pm" aria-label="Montant versé sur le PEE">${boutons("ps", sources, et.ps, "plein")}<div id="peeR">${effet(D, et)}</div></section>` : ""}
<section class="c s5">${P.utile == null ? "" : `<h2>Versement volontaire utile en ${P.annee}</h2><div class="moy">${G(P.utile)}</div><div class="pt">C’est un maximum, pas un conseil : au-delà, ton employeur n’ajoute plus rien.${P.affecte ? ` Calcul avec ${M(P.affecte)} de prime déjà affectés au PEE.` : ""}</div>`}${P.perco ? `<div class="sep"><h2>PERCO</h2><div class="pt">Barème d’abondement manquant : le moteur ne peut rien conseiller tant qu’il n’est pas renseigné.</div></div>` : ""}</section>
<section class="c"><h2>${M(P.compare)} placés, ce que ça rapporte</h2>${P.options.map(o => `<div class="li"><div class="n">${o.n}<span>${o.b}</span></div><div class="cmp">${o.g == null ? "" : `<i class="${o.g < 0 ? "x" : o.conseil ? "f" : ""}" data-l="${part(Math.abs(o.g), mx)}"></i>`}</div><div class="m fixe">${o.g == null ? "à vérifier" : M(o.g)}</div></div>`).join("")}<div class="pt mt8">Gain net estimé par le moteur, à durée de blocage propre à chaque placement.${conseils.length ? ` Retenus par le moteur : ${conseils.map(o => o.n).join(", ")}.` : ""}</div></section>${bloc(X, et, "placer")}</div>`;
  },
  patri(D, et, auj, pied, X) {
    const P = D.patrimoine, mx = Math.max(1, ...P.dettes.map(x => x.m));
    return tete(NOM.patri, `Situation au ${jma(D.jour)}`) + `<div class="g">
<section class="c s5"><h2>Ce que je possède</h2>${P.avoirs.map(x => `<div class="li"><div class="n">${x.n}<span>${x.s}</span></div><div class="m">${M(x.m)}</div></div>`).join("")}<div class="pt mt8">La valeur du logement n’est pas renseignée : elle n’est pas comptée.</div></section>
<section class="c s7"><h2>Ce que je dois</h2><div class="gros">${G(P.du)}</div>${P.dettes.map(x => `<div class="dette"><div class="entre"><span>${x.n}</span><b class="mt">${e0(x.m)}</b></div><div class="barre"><i data-l="${Math.max(1, part(x.m, mx))}"></i></div><div class="pt">${x.v == null ? "" : M(x.v) + " par mois"}${x.fin ? " · jusqu’au " + x.fin : x.reprise ? " · reprise le " + x.reprise : ""}</div></div>`).join("")}</section>
<section class="c"><h2>Patrimoine financier net</h2><div class="trois">${P.net.map(x => `<div><div class="pt">fin ${mois(x[0])}</div><div class="moy"><span class="mt">${e0(x[1])}</span></div></div>`).join("")}</div><div class="pt mt14">Comptes et épargne, moins les dettes. Hors logement et hors PEE.</div></section>${bloc(X, et, "patri")}</div>`;
  },
  paie(D, et, auj, pied, X) {
    const P = D.salaire, p = P.previsions[et.pv] || P.previsions[0];
    return tete(NOM.paie, "Prévue avec ton planning, puis comparée au bulletin") + `<div class="g">
${p ? `<section class="c s5">${boutons("pv", P.previsions.map((x, i) => [i, mois(x.k)]), P.previsions.indexOf(p))}<h2 class="mt14">Net prévu le ${jm(p.d)}</h2><div class="gros">${G(p.net)}</div>
<div class="four" role="img" aria-label="Fourchette de la paie prévue"><i data-g="${part(p.net - p.bas, p.haut - p.bas)}"></i></div><div class="pt entre"><span>${M(p.bas)}</span><span>${M(p.haut)}</span></div>
<div class="puces"><span class="puce">confiance ${p.confiance}</span>${P.planning.d ? `<span class="puce ${P.planning.verifie ? "v" : "a"}">${P.planning.verifie ? "✓ planning vérifié le" : "planning du"} ${jm(P.planning.d)}</span>` : ""}</div><div class="pt mt8">${p.retenue ? "Ce montant alimente tes soldes." : `Planning incomplet ou non vérifié : tes soldes utilisent ton salaire de référence, ${M(p.reference)}.`}</div></section>
<section class="c s7"><h2>Du brut au net</h2>${p.l.map(x => `<div class="li"><div class="n">${x[0]}</div><div class="m">${M(x[1])}</div></div>`).join("")}<div class="li fort"><div class="n">Net prévu</div><div class="m">${M(p.net)}</div></div></section>` : rien("Aucune paie prévue avec le planning.")}
<section class="c s7"><h2>Paies reçues, hors primes</h2>${graphe("pay", "Net reçu chaque mois hors primes, puis net prévu")}<div class="pt mt8"><span class="leg"></span>reçu<span class="leg c2"></span>prévu</div></section>
<section class="c s5"><h2>Justesse des prévisions</h2><div class="moy">${P.justes} paies sur ${P.total}</div><div class="pt">dans la fourchette, calcul refait après coup sur tes bulletins</div>${P.ecarts.map(x => `<div class="li"><div class="n">${maj(mois(x.k))}<span>${x.t}</span></div><div class="m">${x.m > 0 ? "+ " : ""}${M(x.m)}</div></div>`).join("")}</section>
${P.primes.length ? `<section class="c"><h2>Compléments attendus</h2>${P.primes.map(x => ligne({ d: x.d, l: x.l, s: x.c + " · " + x.d.slice(0, 4), m: x.m, e: 1 })).join("")}</section>` : ""}${bloc(X, et, "paie")}</div>`;
  },
  plus(D, et, auj, pied, X) {
    return tete("Plus", "") + `<section class="c">${[...(X.mac ? Object.keys(MAC) : []), ...PLUS].map(k => `<button class="li" data-k="vue" data-v="${k}">${svg(IC[k])}<span class="n fort">${NOM[k] || MAC[k]}</span><span class="pt">›</span></button>`).join("")}</section><div class="pt pied mt20">${pied}</div>`;
  }
};
/* Achats d’une enveloppe pour le mois choisi dans son historique, sinon pour le cycle affiché. */
function achats(X, et, s, k) {
  const m = s.h.some(p => p[0] === et.mv) ? et.mv : k.k, l = X.operations.filter(o => o.env === s.id && o.k === m);
  return `<section class="c s7" id="achats"><h2>${s.n}, achats ${/^[ao]/.test(mois(m)) ? "d’" : "de "}${mois(m)}</h2>${l.slice(0, et.ha ? 999 : 6).map(ligneOp).join("") || `<div class="pt">Aucun achat.</div>`}${l.length > 6 ? `<button class="lien" data-a="ha">${et.ha ? "Réduire" : `Voir les ${l.length} achats`}</button>` : ""}</section>`;
}
const entierG = c => G(Math.abs(c));
export const paliers = D => [...new Set(D.simulateur.map(s => s[2]))].sort((a, b) => a - b);

/* Ligne du simulateur : [court, source, montant €, fois, accepté, jour limite, manque, effet épargne, restants, prélèvements] */
export function reponse(D, et) {
  const mt = paliers(D)[et.mt], f = c => D.simulateur.find(s => s[0] === c && s[1] === et.src && s[2] === mt && s[3] === et.n), s = f(1), l = f(0);
  if (!s) return `<div class="pt">Cas non calculé par le moteur.</div>`;
  const [, , , , ok, limite, manque, delta, restant, ech] = s, vie = et.src === "vie";
  const t = ok ? (vie ? "Oui, dans ton budget" : "Oui, sur 12 mois") : vie ? "Non, au-delà de ton budget" : `Non, il manquera ${e2(Math.abs(manque || 0))}`;
  const d = ok ? (vie ? (restant?.length ? `Il te restera ${M(restant[0][1])} avant la paie du ${jm(D.paie)}.` : "") : delta ? `Ton épargne baisse de ${M(Math.abs(delta))}.` : "Ton épargne ne change pas.")
    : vie ? `Il manque ${M(Math.abs(manque || 0))} dans ce cycle.` : limite ? `Le ${jma(limite)}, même en mobilisant le LEP.` : "";
  return `<div class="verdict ${ok ? "" : "non"}" aria-live="polite"><div class="t">${ok ? "✓ " : "✕ "}${t}</div><div class="mt4">${d}</div></div>
<div class="champ"><h2>Prélèvement${ech.length > 1 ? "s" : ""}</h2><div class="ver ${ech.length > 5 ? "l" : ""}">${ech.map(x => `<div><i></i><b class="mt">${e0(x[1])}</b>${ech.length > 5 ? moisCourt(x[0]) : jm(x[0])}</div>`).join("")}</div></div>
${!vie && ok && l && !l[4] && l[5] ? `<div class="sep"><h2>À long terme</h2><div class="pt">Tension prévue en ${mois(l[5])} : il manquerait ${M(Math.abs(l[6] || 0))}.</div></div>` : ""}`;
}
export const choixPee = (D, et) => { const t = D.epargne?.pee || [], x = t.filter(y => y.src === et.ps); return x.length ? x : t.filter(y => y.src === t[0]?.src); };
const pee = (D, et) => { const t = choixPee(D, et); return t[Math.min(et.pm, t.length - 1)]; };
export const versement = (D, et) => `<div class="gros">${entier(pee(D, et).m)}</div>`;
export function effet(D, et) {
  const x = pee(D, et);
  return `<div class="verdict"><div class="t">+ ${M(x.net)} de ton employeur</div>${x.impot > 0 ? `<div class="mt4">et ${M(x.impot)} d’impôt en moins</div>` : ""}</div>${x.tension ? `<div class="verdict non petit"><b>Le ${jma(x.tension.d)}, il manquerait ${M(Math.abs(x.tension.m))}</b><div class="pt">${x.tension.l}</div></div>` : ""}`;
}

export function dessiner(D, et) {
  if (et.vue === "jour") {
    const p = D.avenir.ce.filter(x => x[0] < D.paie), m = p[Math.floor(p.length / 2)];
    courbe("ce", p, { h: 150, marques: [p[0], m, p.at(-1)].filter(Boolean).map(x => [x[0], jm(x[0])]) });
  }
  if (et.vue === "env") {
    const E = D.enveloppes, s = E.liste.find(x => x.id === et.env) || E.liste[0], k = (E.cycles.find(c => c.k === et.cyc) || E.cycles.at(-1)).k, h = s?.h.slice(-13), i = h?.findIndex(p => p[0] === s.depuis);
    if (s) barres("hist", h.map(p => ({ m: p[1], bas: initiale(p[0]), fort: p[0] === (et.mv || k), rouge: s.c[p[0]]?.dispo != null && s.c[p[0]].reste < 0, nom: mois(p[0]) })), { h: 180, budget: i >= 0 ? s.budget : null, depuis: i });
  }
  if (et.vue === "avenir") {
    const A = D.avenir;
    if (et.hz === "court") courbe("av", A.ce, { h: 240, marques: A.ce.filter((p, i) => !i || num(p[0]) === 1).slice(0, 4).map(p => [p[0], moisCourt(p[0])]) });
    if (et.hz === "moyen") { const mx = Math.max(...A.lep.map(p => p[1])); barres("av", A.lep.map((p, i) => ({ m: p[1], bas: i % 4 ? "" : moisCourt(p[0]) + " " + p[0].slice(2, 4), fort: true, valeur: p[1] === mx, nom: "fin " + mois(p[0]) })), { h: 240 }); }
    if (et.hz === "long") barres("av", A.dettes.map((p, i, t) => ({ m: p[1], bas: p[0].endsWith("-12") ? "fin " + p[0].slice(0, 4) : "", fort: true, valeur: i === 0 || i === t.length - 1, nom: "fin " + mois(p[0]) })), { h: 240 });
  }
  if (et.vue === "impots") barres("imp", D.impots.annees.map((a, i) => ({ m: a.impot, bas: a.revenus, fort: i === et.an, valeur: true, nom: "revenus " + a.revenus })), { h: 200 });
  if (et.vue === "placer" && D.epargne) barres("lots", D.epargne.lots.map(l => ({ m: l[1], bas: l[0].slice(0, 4), fort: true, valeur: true, nom: jma(l[0]) })), { h: 120 });
  if (et.vue === "paie") barres("pay", [...D.salaire.recues.map(x => ({ m: x[1], bas: initiale(x[0]), fort: true, nom: mois(x[0]) + ", reçu" })), ...D.salaire.previsions.map(x => ({ m: x.net, bas: initiale(x.k), nom: mois(x.k) + ", prévu" }))], { h: 190 });
}
