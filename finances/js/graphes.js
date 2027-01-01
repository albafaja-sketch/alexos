/* Deux dessins : courbe de solde et barres. Ni bibliothèque, ni style en ligne. */
import { e0, e2, jm } from "./format.js";
const bulle = document.getElementById("bulle");
function montrer(ev, t) {
  bulle.textContent = t; bulle.style.opacity = 1;
  bulle.style.left = Math.min(innerWidth - 90, Math.max(90, ev.clientX)) + "px"; bulle.style.top = ev.clientY + "px";
}
const cacher = () => { bulle.style.opacity = 0; };
const poser = (el, W, H, s) => { el.setAttribute("viewBox", `0 0 ${W} ${H}`); el.style.height = H + "px"; el.innerHTML = s; };

export function courbe(id, pts, { h: H = 190, marques = [] } = {}) {
  const el = document.getElementById(id);
  if (!el || pts.length < 2) return;
  const W = el.clientWidth || 600, g = 6, ha = 24, ba = 24, v = pts.map(p => p[1]), mx = Math.max(...v, 0), mn = Math.min(...v, 0);
  const x = i => g + i * (W - 2 * g) / (pts.length - 1), y = c => ha + (mx - c) * (H - ha - ba) / (mx - mn || 1), z = y(0), bas = v.indexOf(Math.min(...v));
  let d = `M${x(0)} ${y(v[0])}`;
  for (let i = 1; i < v.length; i++) d += `H${x(i).toFixed(1)}V${y(v[i]).toFixed(1)}`;
  let s = `<defs><clipPath id="h-${id}"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="b-${id}"><rect x="0" y="${z}" width="${W}" height="${H}"/></clipPath></defs>`
    + [["--voile", "h"], ["--rvoile", "b"]].map(([c, k]) => `<path d="${d}V${z}H${x(0)}Z" fill="var(${c})" clip-path="url(#${k}-${id})"/>`).join("")
    + `<line x1="0" x2="${W}" y1="${z}" y2="${z}" stroke="var(--doux)" stroke-width="1" opacity=".45"/>`
    + [["--prune", "h"], ["--rouge", "b"]].map(([c, k]) => `<path d="${d}" fill="none" stroke="var(${c})" stroke-width="2" clip-path="url(#${k}-${id})"/>`).join("");
  for (const [jour, texte] of marques) {
    const i = pts.findIndex(p => p[0] === jour);
    if (i >= 0) s += `<text x="${x(i)}" y="${H - 5}" text-anchor="${i < 3 ? "start" : i > pts.length - 4 ? "end" : "middle"}">${texte}</text>`;
  }
  if (v[bas] < 0) { const fin = x(bas) < 80; s += `<circle cx="${x(bas)}" cy="${y(v[bas])}" r="5" fill="var(--rouge)" stroke="var(--carte)" stroke-width="2"/><text class="f mt" x="${x(bas) + (fin ? 9 : -9)}" y="${z - 9}" text-anchor="${fin ? "start" : "end"}">${e0(v[bas])}</text>`; }
  poser(el, W, H, s + `<line class="cu" y1="${ha - 8}" y2="${H - ba}" stroke="var(--doux)" opacity="0"/>`);
  const trait = el.querySelector(".cu");
  el.onpointermove = ev => {
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((ev.clientX - el.getBoundingClientRect().left - g) / (W - 2 * g) * (pts.length - 1))));
    trait.setAttribute("x1", x(i)); trait.setAttribute("x2", x(i)); trait.setAttribute("opacity", .5);
    montrer(ev, jm(pts[i][0]) + " · " + e2(v[i]));
  };
  el.onpointerleave = () => { cacher(); trait.setAttribute("opacity", 0); };
}

/* pts : { m, bas: texte sous la barre, fort, valeur: montant affiché, nom: infobulle } */
export function barres(id, pts, { h: H = 190, budget = null, depuis = 0 } = {}) {
  const el = document.getElementById(id);
  if (!el || !pts.length) return;
  const W = el.clientWidth || 600, ha = 22, ba = 24, mx = Math.max(...pts.map(p => p.m), budget || 0, 1), pas = W / pts.length, l = Math.min(24, pas - 4);
  const y = c => ha + (mx - c) * (H - ha - ba) / mx;
  let s = "";
  pts.forEach((p, i) => {
    const cx = pas * i + pas / 2, h = Math.max(0, y(0) - y(p.m)), r = Math.min(4, h), voisin = i && pas < 56 ? pts[i - 1].m : 0;
    if (h) s += `<path d="M${cx - l / 2} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${l - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="var(${p.rouge ? "--rouge" : p.fort ? "--prune" : "--prune2"})"/>`;
    if (p.bas) s += `<text x="${cx}" y="${H - 5}" text-anchor="middle">${p.bas}</text>`;
    if (p.valeur) s += `<text class="f mt" x="${Math.min(W - 30, Math.max(30, cx))}" y="${y(Math.max(p.m, voisin)) - 7}" text-anchor="middle">${e0(p.m)}</text>`;
    s += `<rect data-i="${i}" x="${pas * i}" y="0" width="${pas}" height="${H}" fill="transparent"/>`;
  });
  s += `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--doux)" opacity=".45"/>`;
  if (budget) s += `<line x1="${pas * depuis}" x2="${W}" y1="${y(budget)}" y2="${y(budget)}" stroke="var(--encre)" stroke-width="2"/>`;
  poser(el, W, H, s);
  el.onpointermove = ev => { const p = pts[ev.target.dataset.i]; if (p) montrer(ev, p.nom + " · " + e2(p.m)); };
  el.onpointerleave = cacher;
}
