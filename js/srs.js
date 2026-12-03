// Ripasso programmato ispirato a FSRS (Free Spaced Repetition Scheduler), formule della versione 4.5
// con i parametri predefiniti pubblicati. Voti: 1 = sbagliato, 2 = difficile, 3 = giusto, 4 = facile.
import { DAY } from "./util.js";

const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5, FACTOR = 19 / 81;
const RETENTION = 0.9;
const clampD = (d) => Math.min(10, Math.max(1, d));
const d0 = (g) => clampD(W[4] - (g - 3) * W[5]);

export const retrievability = (elapsedDays, s) => Math.pow(1 + FACTOR * elapsedDays / s, DECAY);
const intervalDays = (s) => Math.max(1, Math.round((s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1)));

// Restituisce il nuovo stato della carta. card = {s, d, due, last, reps, lapses} oppure undefined se nuova.
export function review(card, grade, now = Date.now()) {
  let { s, d, reps = 0, lapses = 0, last } = card || {};
  if (!card || !s) {
    s = W[grade - 1];
    d = d0(grade);
  } else {
    const elapsed = Math.max(0, (now - last) / DAY);
    const r = retrievability(elapsed, s);
    if (grade === 1) {
      lapses++;
      s = Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    } else {
      const hard = grade === 2 ? W[15] : 1, easy = grade === 4 ? W[16] : 1;
      s = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
    }
    const dn = d - W[6] * (grade - 3);
    d = clampD(W[7] * d0(3) + (1 - W[7]) * dn);
  }
  s = Math.max(0.1, s);
  const due = grade === 1 ? now + 10 * 60000 : now + intervalDays(s) * DAY;
  return { s: +s.toFixed(3), d: +d.toFixed(3), due, last: now, reps: reps + 1, lapses };
}

export function stato(card) {
  if (!card) return "nuova";
  if (card.s >= 21) return "matura";
  return "in apprendimento";
}
