// Progressi salvati sul dispositivo (localStorage), con esportazione/importazione per passare da un dispositivo all'altro.
import { today } from "./util.js";

const KEY = "francese.progressi.v1";
const DEF = () => ({
  v: 1,
  cards: {},        // id carta -> stato SRS
  topics: {},       // id teoria -> {n, ok, ema, last}
  errors: [],       // [{id, ts, dato, atteso, tag}]
  flags: [],        // segnalazioni sui contenuti [{id, ts, testo}]
  read: {},         // schede di teoria lette: id -> ts
  stars: {},        // preferiti: id -> 1
  history: {},      // data -> numero risposte
  streak: { count: 0, last: "", jolly: 1, jollyWeek: "" },
  seenModules: [],
  settings: { nuove: 10, sessione: 25, voce: "", velocita: 0.9, tema: "auto", obiettivo: 20, audio: "registrato" },
});

let data = DEF();
let listeners = [];
let mem = false;

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) data = Object.assign(DEF(), JSON.parse(raw));
    data.settings = Object.assign(DEF().settings, data.settings);
  } catch { mem = true; }
  return data;
}
let t;
export function save() {
  clearTimeout(t);
  t = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { mem = true; }
    listeners.forEach((f) => f());
  }, 150);
}
export const onChange = (f) => listeners.push(f);
export const get = () => data;
export const isMemoryOnly = () => mem;

export function recordAnswer(cardId, tags, grade, detail) {
  const d = today();
  data.history[d] = (data.history[d] || 0) + 1;
  for (const tg of tags || []) {
    const s = data.topics[tg] || { n: 0, ok: 0, ema: 0.5 };
    s.n++; if (grade >= 3) s.ok++;
    s.ema = s.ema * 0.75 + (grade >= 3 ? 1 : grade === 2 ? 0.6 : 0) * 0.25;
    s.last = Date.now();
    data.topics[tg] = s;
  }
  if (grade === 1 && detail) {
    data.errors.unshift({ id: cardId, ts: Date.now(), dato: detail.dato, atteso: detail.atteso, tag: tags });
    data.errors = data.errors.slice(0, 200);
  }
  updateStreak();
  save();
}

function weekKey(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return today(x);
}
function updateStreak() {
  const s = data.streak, d = today();
  if ((data.history[d] || 0) < Math.min(10, data.settings.obiettivo)) return;
  if (s.last === d) return;
  const wk = weekKey();
  if (s.jollyWeek !== wk) { s.jolly = 1; s.jollyWeek = wk; }
  const y = new Date(); y.setDate(y.getDate() - 1);
  const y2 = new Date(); y2.setDate(y2.getDate() - 2);
  if (s.last === today(y)) s.count++;
  else if (s.last === today(y2) && s.jolly > 0) { s.jolly--; s.count++; s.usedJolly = today(y); }
  else s.count = 1;
  s.last = d;
}
export function streakNow() {
  const s = data.streak;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const y2 = new Date(); y2.setDate(y2.getDate() - 2);
  if ([today(), today(y)].includes(s.last)) return s.count;
  if (s.last === today(y2) && s.jolly > 0) return s.count;
  return 0;
}

export function exportJSON() {
  return JSON.stringify({ app: "francese", esportato: new Date().toISOString(), dati: data });
}
export function importJSON(text) {
  const o = JSON.parse(text);
  const d = o.dati || o;
  if (!d || typeof d.cards !== "object") throw new Error("File non riconosciuto");
  data = Object.assign(DEF(), d);
  data.settings = Object.assign(DEF().settings, d.settings);
  save();
}
export function reset() { data = DEF(); save(); }
