"use strict";
/* Copie hors ligne de l'application seule. Les journées et les actions vivent ailleurs (js/coffre.js) :
   ce fichier n'y touche jamais. Changer VERSION à chaque modification d'un fichier listé. */
const VERSION = "alexos-app-13.1";
const FICHIERS = [
  "./", "style.css", "manifest.webmanifest",
  "icones/icone.svg", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-masque-512.png", "icones/coche.svg", "icones/coche-faite.svg",
  "js/entree.js", "js/app.js", "js/affichage.js", "js/fenetres.js", "js/dom.js", "js/mots.js", "js/rubriques.js", "js/dates.js", "js/format.js", "js/journal.js", "js/coffre.js", "js/source.js", "js/lancement.js", "js/connexion.js", "js/appareil.js", "js/base.js", "js/archives.js", "js/github.js", "js/source-github.js", "js/hors-ligne.js",
  "js/cuisine.js", "js/sport.js", "js/exercices.js",
  "js/lot-c.js", "js/sections.js", "js/periodes.js", "js/agenda.js", "js/cnam.js", "js/travail.js", "js/annuaire.js", "js/identites.js",
  "js/vue-commun.js", "js/vue-agenda.js", "js/vue-cnam.js", "js/vue-travail.js", "js/vue-cuisine.js", "js/vue-sport.js",
  "js/vue-animaux.js", "js/vue-maison.js", "js/vue-photo.js", "js/vue-administratif.js", "js/finances.js", "js/vue-finances.js",
  "js/enveloppe.js", "js/profil.js", "js/mode.js", "js/prive.js", "js/transport.js", "js/vue-prive.js", "js/vue-prive-administratif.js", "js/vue-prive-animaux.js",
  "dessins/coquillage.svg", "dessins/criss-cross.svg", "dessins/crunch-bicyclette.svg", "dessins/fentes-halteres.svg", "dessins/fentes-marchees.svg", "dessins/levees-genou.svg", "dessins/mollets-assis.svg", "dessins/nage.svg", "dessins/planche-bras.svg", "dessins/planche-genou.svg", "dessins/pompe-pilates.svg", "dessins/push-press.svg", "dessins/souleve-de-terre.svg", "dessins/squat-bras-leve.svg", "dessins/squat-gobelet.svg", "dessins/squat-thrust.svg", "dessins/swing.svg"
];
const ADRESSES = new Set(FICHIERS.map(f => new URL(f, self.registration.scope).href));
const ACCUEIL = new URL("./", self.registration.scope).href;

self.addEventListener("install", ev => ev.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" }))))));
self.addEventListener("activate", ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("alexos-app-") && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", ev => { if (ev.data === "activer") self.skipWaiting(); });
self.addEventListener("fetch", ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  u.search = ""; u.hash = "";
  const adresse = u.href === ACCUEIL + "index.html" ? ACCUEIL : u.href;
  if (!ADRESSES.has(adresse)) return;
  ev.respondWith(caches.open(VERSION).then(c => c.match(adresse)).then(x => x || fetch(r)));
});
