// Sintesi vocale francese con le voci del dispositivo (Web Speech API). Funziona offline se il sistema ha voci locali.
// Sceglie automaticamente la voce migliore disponibile e aggira alcuni difetti noti di Chrome.
import * as store from "./store.js";
import { audioHash } from "./testi.js";

// ---- audio registrato (MP3 generati con Piper, vedi tools/audio) ----
const AUDIO_CACHE = "audio-v1";
let manifest = null;                 // { principale, voci, byte, file: {voce: [impronte]} }
const clips = new Map();             // impronta -> [voci]
let player = null;
export async function initAudio() {
  try {
    const r = await fetch("audio/indice.json", { cache: "no-cache" });
    if (!r.ok) return;
    manifest = await r.json();
    clips.clear();
    for (const [v, list] of Object.entries(manifest.file || {})) for (const h of list) { if (!clips.has(h)) clips.set(h, []); clips.get(h).push(v); }
  } catch {}
}
export const recorded = () => !!manifest && clips.size > 0;
export const audioInfo = () => manifest ? { voci: manifest.voci, principale: manifest.principale, file: [...clips.values()].reduce((s, v) => s + v.length, 0), byte: manifest.byte || 0, motore: manifest.motore } : null;
const useRecorded = () => recorded() && (store.get().settings.audio || "registrato") === "registrato";
function clipFor(text, { random = false, voice = null } = {}) {
  if (!useRecorded()) return null;
  const h = audioHash(text), vs = clips.get(h);
  if (!vs) return null;
  const v = voice && vs.includes(voice) ? voice : random ? vs[Math.floor(Math.random() * vs.length)] : vs.includes(manifest.principale) ? manifest.principale : vs[0];
  return { url: `audio/${v}/${h}.mp3`, voice: v };
}
// Voce scelta a caso tra quelle registrate per un testo (per tenere la stessa voce tra «Ascolta» e «Lento»).
export function randomVoice(text) {
  const vs = useRecorded() ? clips.get(audioHash(text)) : null;
  return vs ? vs[Math.floor(Math.random() * vs.length)] : null;
}
// Esito: "ok" (finito), "errore" (file non riproducibile → si può usare la voce del dispositivo),
// "interrotto" (è partito un altro audio: nessun ripiego, altrimenti si sovrapporrebbero due voci).
let playSeq = 0;
function playClip(c, slow) {
  if (!player) player = new Audio();
  const my = ++playSeq;
  const base = store.get().settings.velocita || 0.9;
  player.pause();
  player.src = c.url;
  player.preservesPitch = true; player.mozPreservesPitch = true; player.webkitPreservesPitch = true;
  // 0.9 è la velocità «normale» della sintesi: per i file registrati corrisponde a 1.
  player.playbackRate = slow ? 0.6 : Math.min(1.25, Math.max(0.7, base / 0.9));
  return new Promise((res) => {
    let settled = false;
    const done = (esito) => {
      if (settled) return; settled = true;
      if (my === playSeq) { player.onended = player.onerror = null; }
      res(my === playSeq ? esito : "interrotto");
    };
    player.onended = () => done("ok");
    player.onerror = () => done("errore");
    player.play().catch((e) => done(e?.name === "AbortError" || my !== playSeq ? "interrotto" : "errore"));
  });
}
// Scarica tutti i file audio per l'uso offline. onProgress(fatti, totale).
export async function downloadAll(onProgress = () => {}) {
  if (!recorded() || !("caches" in self)) throw new Error("Funzione non disponibile su questo browser");
  const cache = await caches.open(AUDIO_CACHE);
  const urls = [];
  for (const [v, list] of Object.entries(manifest.file)) for (const h of list) urls.push(`audio/${v}/${h}.mp3`);
  let done = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      const u = queue.shift();
      try { if (!(await cache.match(u))) { const r = await fetch(u); if (r.ok) await cache.put(u, r); } } catch {}
      onProgress(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return urls.length;
}
export async function offlineCount() {
  if (!recorded() || !("caches" in self)) return 0;
  try { return (await (await caches.open(AUDIO_CACHE)).keys()).length; } catch { return 0; }
}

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

export const available = () => useRecorded() || (!!synth && voices.length > 0);
export const supported = () => !!synth || recorded();
export const list = () => voices.map((v) => ({ name: v.name, lang: v.lang, q: qualityLabel(v) }));
export const bestIsLow = () => voices.length > 0 && quality(voices[0]) < 2;
export const deviceVoices = () => !!synth && voices.length > 0;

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

let speakSeqN = 0;
export async function speak(text, { slow = false, random = false, voice = null } = {}) {
  const my = ++speakSeqN;
  const c = clipFor(text, { random, voice });
  if (c) {
    synth?.cancel();
    const esito = await playClip(c, slow);
    if (esito === "ok") return true;
    if (esito === "interrotto" || my !== speakSeqN) return false;
  }
  if (!synth || my !== speakSeqN) return false;
  if (c) playSeq++; // il file è fallito: nessun altro audio registrato deve considerarsi «in corso»
  player?.pause();
  await ready();
  if (my !== speakSeqN) return false;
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
export const stop = () => { speakSeqN++; playSeq++; clearInterval(keepAlive); synth?.cancel(); player?.pause(); };

let lastNotice = 0;
function notify() {
  if (!voices.length || Date.now() - lastNotice < 15000) return;
  lastNotice = Date.now();
  window.dispatchEvent(new CustomEvent("voce-muta"));
}
