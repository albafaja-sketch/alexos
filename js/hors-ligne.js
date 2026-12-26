/* Installation du service hors ligne. Une nouvelle version attend un accord et ne touche jamais au stockage local. */
import { $, h } from "./dom.js";
export async function installerHorsLigne() {
  if (!("serviceWorker" in navigator)) return;
  let reg;
  try { reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); } catch { return; /* la page marche sans */ }
  const proposer = sw => {
    $("version").replaceChildren(h("span", {}, "Une nouvelle version est prête."), h("button", { type: "button", class: "lien", onclick: () => {
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
      sw.postMessage("activer");
    } }, "Mettre à jour"));
    $("version").hidden = false;
  };
  if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const sw = reg.installing;
    sw.addEventListener("statechange", () => { if (sw.state === "installed" && navigator.serviceWorker.controller) proposer(sw); });
  });
}
