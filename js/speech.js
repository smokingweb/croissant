// Sintesi vocale francese con le voci del dispositivo (Web Speech API). Funziona offline se il sistema ha voci locali.
import * as store from "./store.js";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
let voices = [];

function refresh() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => /^fr(-|_|$)/i.test(v.lang));
  voices.sort((a, b) => (b.lang === "fr-FR") - (a.lang === "fr-FR") || b.localService - a.localService);
}
if (synth) { refresh(); synth.addEventListener?.("voiceschanged", refresh); }

export const available = () => !!synth && voices.length > 0;
export const supported = () => !!synth;
export const list = () => voices.map((v) => ({ name: v.name, lang: v.lang }));

function pick(random) {
  if (!voices.length) return null;
  if (random) return voices[Math.floor(Math.random() * voices.length)];
  const name = store.get().settings.voce;
  return voices.find((v) => v.name === name) || voices[0];
}

export function speak(text, { slow = false, random = false } = {}) {
  if (!synth) return Promise.resolve(false);
  if (!voices.length) refresh();
  synth.cancel();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = pick(random);
    if (v) u.voice = v;
    u.lang = v?.lang || "fr-FR";
    u.rate = slow ? 0.6 : store.get().settings.velocita || 0.9;
    u.onend = () => res(true);
    u.onerror = () => res(false);
    synth.speak(u);
  });
}
export const stop = () => synth?.cancel();
