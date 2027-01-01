/* Page seule gardée hors ligne. Les données, même chiffrées, ne passent jamais par ce cache. */
export async function installerHorsLigne() {
  if (!("serviceWorker" in navigator)) return;
  let reg;
  try { reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); } catch { return; }
  const zone = document.getElementById("version");
  const proposer = sw => {
    const b = document.createElement("button");
    b.textContent = "Mettre à jour";
    b.onclick = () => { navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); sw.postMessage("activer"); };
    zone.replaceChildren("Nouvelle version prête.", b); zone.hidden = false;
  };
  if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
  reg.addEventListener("updatefound", () => { const sw = reg.installing; sw.addEventListener("statechange", () => { if (sw.state === "installed" && navigator.serviceWorker.controller) proposer(sw); }); });
}
