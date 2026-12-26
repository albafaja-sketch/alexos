/* Construction de la page. Tout libellé devient un nœud texte : rien n'est jamais interprété comme du HTML. */
export const $ = id => document.getElementById(id);

export function h(nom, attrs, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "checked" || k === "value") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...enfants.flat().filter(x => x != null && x !== false && x !== ""));
  return e;
}
export function ic(nom) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), u = document.createElementNS(ns, "use");
  s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true");
  u.setAttribute("href", "#i-" + nom); s.append(u);
  return s;
}
export const faits = paires => h("dl", { class: "faits" }, paires.flatMap(([a, b]) => [h("dt", {}, a), [].concat(b).map(x => h("dd", {}, x))].flat()));
