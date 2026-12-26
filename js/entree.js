/* Point d'entrée. */
import { lancer } from "./lancement.js";
import { installerHorsLigne } from "./hors-ligne.js";

/* Un hébergement statique ne peut pas toujours interdire l'affichage dans un cadre : la page refuse alors de démarrer. */
if (window.top === window.self) { lancer(); installerHorsLigne(); }
else document.body.textContent = "Ouvre cette page directement, pas dans un cadre.";
