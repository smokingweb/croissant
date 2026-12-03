// Sintesi vocale francese con le voci del dispositivo (Web Speech API). Funziona offline se il sistema ha voci locali.
// Sceglie automaticamente la voce migliore disponibile e aggira alcuni difetti noti di Chrome.
import * as store from "./store.js";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
const isChrome = typeof navigator !== "undefined" && /Chrome\//.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent);
let voices = [];

// Voci «di fantasia» di Apple: divertenti ma poco adatte allo studio.
const NOVELTY = /\b(eddy|flo|grandma|grandpa|grand-mère|grand-père|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|bubbles)\b/i;

// Punteggio di qualità: più alto = migliore.
export function quality(v) {
  const n = v.name.toLowerCase();
  let q = 0;
  if (/premium/.test(n)) q += 6;
  if (/enhanced|améliorée|amelioree|avanzata|migliorata/.test(n)) q += 4;
  if (/siri/.test(n)) q += 4;
  if (/neural|natural|naturelle/.test(n)) q += 4;
  if (/google/.test(n)) q += 2;          // voce di rete di Chrome, discreta
  if (NOVELTY.test(n)) q -= 8;
  if (v.lang === "fr-FR") q += 1;
  return q;
}
export const qualityLabel = (v) => { const q = quality(v); return q >= 5 ? "alta qualità" : q >= 2 ? "buona" : q < 0 ? "di fantasia" : "base"; };

function refresh() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => /^fr([-_]|$)/i.test(v.lang));
  voices.sort((a, b) => quality(b) - quality(a) || a.name.localeCompare(b.name));
}
if (synth) { refresh(); synth.addEventListener?.("voiceschanged", refresh); }

// Chrome carica le voci in ritardo: alla prima lettura aspetta al massimo un secondo.
function ready() {
  if (voices.length || !synth) return Promise.resolve();
  return new Promise((res) => {
    let n = 0;
    const t = setInterval(() => { refresh(); if (voices.length || ++n > 10) { clearInterval(t); res(); } }, 100);
  });
}

export const available = () => !!synth && voices.length > 0;
export const supported = () => !!synth;
export const list = () => voices.map((v) => ({ name: v.name, lang: v.lang, q: qualityLabel(v) }));
export const bestIsLow = () => voices.length > 0 && quality(voices[0]) < 2;

function chosen() {
  const name = store.get().settings.voce;
  return voices.find((v) => v.name === name) || voices[0] || null;
}
export const currentName = () => chosen()?.name || "";

function pick(random) {
  if (!voices.length) return null;
  if (random) {
    // variabilità di voci (utile per l'ascolto), ma solo tra quelle decenti
    const top = quality(voices[0]);
    const good = voices.filter((v) => quality(v) >= Math.min(top, 1) && !NOVELTY.test(v.name));
    const pool = good.length ? good : voices;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return chosen();
}

let keepAlive = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function speak(text, { slow = false, random = false } = {}) {
  if (!synth) return false;
  await ready();
  // Interrompere e ripartire subito fa tacere Chrome: interrompi solo se serve e lascia una breve pausa.
  if (synth.speaking || synth.pending) { synth.cancel(); await sleep(80); }
  if (synth.paused) synth.resume();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = pick(random);
    if (v) u.voice = v;
    u.lang = v?.lang || "fr-FR";
    const base = store.get().settings.velocita || 0.9;
    // «Lento» è circa la metà della velocità scelta (prima era solo il 25% più lento).
    u.rate = slow ? Math.max(0.35, +(base * 0.5).toFixed(2)) : base;
    let started = false;
    const done = (ok) => { clearInterval(keepAlive); keepAlive = null; clearTimeout(guard); res(ok); };
    u.onstart = () => {
      started = true;
      // Chrome interrompe le letture lunghe dopo circa 15 secondi: un piccolo «risveglio» periodico lo evita.
      if (isChrome) { clearInterval(keepAlive); keepAlive = setInterval(() => { if (synth.speaking && !synth.paused) { synth.pause(); synth.resume(); } }, 10000); }
    };
    u.onend = () => done(true);
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") notify(); done(false); };
    const guard = setTimeout(() => { if (!started && !synth.speaking) { notify(); done(false); } }, 2500);
    synth.speak(u);
  });
}
// Legge più testi uno dopo l'altro, con una pausa tra l'uno e l'altro.
export async function speakSeq(texts, { gap = 450, random = false } = {}) {
  for (const t of texts) { const ok = await speak(t, { random }); if (!ok) return; await sleep(gap); }
}
export const stop = () => { clearInterval(keepAlive); synth?.cancel(); };

let lastNotice = 0;
function notify() {
  if (!voices.length || Date.now() - lastNotice < 15000) return;
  lastNotice = Date.now();
  window.dispatchEvent(new CustomEvent("voce-muta"));
}
