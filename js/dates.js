/* Dates et heures. Le jour civil est toujours celui de Paris, quel que soit le fuseau de l'appareil. */
const NB = " ";
export const NON_VERIFIE = "non vérifié";

const midi = d => new Date(d + "T12:00:00Z");
const PARIS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
});
function champs(date) {
  const p = {};
  for (const { type, value } of PARIS.formatToParts(date)) p[type] = value;
  return p;
}

export function dateValide(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const x = midi(d);
  return !Number.isNaN(x.getTime()) && x.toISOString().slice(0, 10) === d;
}
export const heureValide = t => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
/* Un instant sans décalage est ambigu : il est refusé. */
export const instantValide = i => typeof i === "string"
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(i)
  && !Number.isNaN(Date.parse(i));

export function jourParis(date) { const p = champs(date); return `${p.year}-${p.month}-${p.day}`; }
export function heureParis(date) { const p = champs(date); return `${p.hour}:${p.minute}`; }
/* Instant ISO 8601 avec le décalage de Paris à ce moment-là. */
export function instantParis(date) {
  const p = champs(date), murale = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  const ecart = Math.round((Date.parse(murale + "Z") - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  const a = Math.abs(ecart), deux = n => String(n).padStart(2, "0");
  return `${murale}${ecart < 0 ? "-" : "+"}${deux(Math.floor(a / 60))}:${deux(a % 60)}`;
}
export const jourDe = instant => jourParis(new Date(instant));

export function plusJours(d, n) { const x = midi(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
export const jourSemaine = d => midi(d).getUTCDay();
export const ecartJours = (a, b) => Math.round((midi(b) - midi(a)) / 86400000);

export const dateFr = (d, o) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...o }).format(midi(d)).replace(/(^|\s)1(?=\s)/, "$11er");
export const longue = d => dateFr(d, { weekday: "long", day: "numeric", month: "long" });
export const courte = d => dateFr(d, { weekday: "short", day: "numeric", month: "short" });
export function heureFr(t) { const [a, b] = t.split(":"); return +a + NB + "h" + (b === "00" ? "" : NB + b); }
export function plusMinutes(t, n) {
  const [a, b] = t.split(":").map(Number), m = (a * 60 + b + n) % 1440;
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
}
export const duree = m => m === NON_VERIFIE ? "durée non vérifiée" : m < 60 ? m + NB + "min" : heureFr(Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0"));
export function lecture(instant, aujourdhui) {
  if (instant === NON_VERIFIE) return NON_VERIFIE;
  const d = jourDe(instant);
  const jour = d === aujourdhui ? "aujourd’hui" : d === plusJours(aujourdhui, -1) ? "hier" : "le " + dateFr(d, { day: "numeric", month: "long" });
  return jour + " à " + heureFr(heureParis(new Date(instant)));
}
