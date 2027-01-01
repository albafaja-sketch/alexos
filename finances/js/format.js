/* Mise en forme. Montants reçus en centimes entiers ; aucune règle financière. */
const MO = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const ML = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const nb = (c, d) => (Math.abs(c) / 100).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const num = s => +s.slice(8, 10), moisCourt = s => MO[+s.slice(5, 7) - 1], initiale = s => ML[+s.slice(5, 7) - 1][0].toUpperCase();
export const jm = s => (num(s) === 1 ? "1er" : num(s)) + " " + moisCourt(s), jma = s => jm(s) + " " + s.slice(0, 4), mois = s => ML[+s.slice(5, 7) - 1] + " " + s.slice(0, 4);
export const e2 = c => (c < 0 ? "−" : "") + nb(c, 2) + " €", e0 = c => (c < 0 ? "−" : "") + nb(c, 0) + " €", entier = c => nb(c, 0) + " €";
export const M = c => `<span class="mt">${e2(c)}</span>`;
export const G = c => { const [a, b] = nb(c, 2).split(","); return `<span class="mt ${c < 0 ? "neg" : ""}">${c < 0 ? "−" : ""}${a}<span class="ct">,${b} €</span></span>`; };
export const maj = t => t[0].toUpperCase() + t.slice(1);
