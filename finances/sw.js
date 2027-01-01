"use strict";
/* Copie hors ligne de la page seule. Changer VERSION à chaque modification d’un fichier listé. */
const VERSION = "finances-app-1.3";
const FICHIERS = ["./", "style.css", "manifest.webmanifest", "icones/icone.svg", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png",
  ...["entree", "app", "vues", "tableaux", "graphes", "format", "coffre", "lecture", "connexion", "hors-ligne", "transport", "enveloppe", "profil", "dates", "source", "github", "appareil", "base"].map(n => `js/${n}.js`)];
const ADRESSES = new Set(FICHIERS.map(f => new URL(f, self.registration.scope).href)), ACCUEIL = new URL("./", self.registration.scope).href;
self.addEventListener("install", ev => ev.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" }))))));
self.addEventListener("activate", ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("finances-app-") && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", ev => { if (ev.data === "activer") self.skipWaiting(); });
self.addEventListener("fetch", ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  u.search = ""; u.hash = "";
  const adresse = u.href === ACCUEIL + "index.html" ? ACCUEIL : u.href;
  if (ADRESSES.has(adresse)) ev.respondWith(caches.open(VERSION).then(c => c.match(adresse)).then(x => x || fetch(r)));
});
