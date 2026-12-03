// Caricamento dei contenuti JSON e costruzione degli indici (teoria, esercizi per tag, lessico, verbi, ricerca).
import { searchKey } from "./util.js";
import * as store from "./store.js";

export const C = {
  versione: "", modules: [], theory: new Map(), exercises: new Map(), byTag: new Map(),
  vocab: [], vocabById: new Map(), verbs: {}, tenses: {}, persone: [], resources: [], search: [], cards: [], cardById: new Map(),
};

async function getJSON(path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

export async function loadAll(onProgress = () => {}) {
  const idx = await getJSON("content/indice.json");
  C.versione = idx.versione;
  let done = 0;
  const mods = await Promise.all(idx.moduli.map(async (m) => {
    const d = await getJSON("content/" + m.file);
    onProgress(++done, idx.moduli.length);
    return d;
  }));
  const [verbi, ris] = await Promise.all([
    getJSON("content/" + idx.verbi).catch(() => ({ verbi: {}, tempi: {}, persone: [] })),
    getJSON("content/" + idx.risorse).catch(() => ({ risorse: [] })),
  ]);
  build(mods, verbi, ris);
}

function build(mods, verbi, ris) {
  C.modules = mods.map((m, i) => ({ ...m, ordine: i }));
  const modOrder = new Map(C.modules.map((m) => [m.id, m.ordine]));
  for (const m of C.modules) {
    for (const t of m.teoria) C.theory.set(t.id, { ...t, modulo: m.id, moduloTitolo: m.titolo, moduloTipo: m.tipo });
    for (const e of m.esercizi) {
      C.exercises.set(e.id, { ...e, modulo: m.id });
      for (const tg of e.tag) { if (!C.byTag.has(tg)) C.byTag.set(tg, []); C.byTag.get(tg).push(e.id); }
    }
    for (const v of m.lessico) { const x = { ...v, modulo: m.id }; C.vocab.push(x); C.vocabById.set(v.id, x); }
  }
  C.verbs = verbi.verbi || {};
  C.tenses = verbi.tempi || {};
  C.persone = verbi.persone || [];
  C.resources = ris.risorse || [];

  // carte per il ripasso
  const cards = [];
  C.modules.forEach((m) => {
    m.lessico.forEach((v, i) => cards.push({ id: "lx:" + v.id, kind: "lx", ref: v.id, tags: [], modulo: m.id, ord: m.ordine * 10000 + i }));
    m.esercizi.forEach((e, i) => { if (e.tipo !== "scrivi") cards.push({ id: "ex:" + e.id, kind: "ex", ref: e.id, tags: e.tag, modulo: m.id, ord: m.ordine * 10000 + 2000 + i }); });
  });
  const tOrder = Object.keys(C.tenses);
  Object.entries(C.verbs).forEach(([inf, v], i) => {
    const mo = modOrder.get(v.lesson) ?? 0;
    tOrder.forEach((t, ti) => {
      const th = C.tenses[t].teoria;
      const tmo = modOrder.get(C.theory.get(th)?.modulo) ?? 0;
      cards.push({ id: `cj:${inf}:${t}`, kind: "cj", ref: inf, tense: t, tags: [th], modulo: v.lesson, ord: Math.max(mo, tmo) * 10000 + 5000 + ti * 100 + i });
    });
  });
  cards.sort((a, b) => a.ord - b.ord);
  C.cards = cards;
  C.cardById = new Map(cards.map((c) => [c.id, c]));

  // indice di ricerca
  const S = [];
  for (const t of C.theory.values()) {
    const body = t.blocchi.map((b) => b.md || (b.righe || []).flat().join(" ") || (b.voci || []).map((v) => v.fr + " " + v.it).join(" ")).join(" ");
    S.push({ tipo: "teoria", id: t.id, titolo: t.titolo, sotto: t.sommario, k1: searchKey(t.titolo), k2: searchKey(t.sommario + " " + body) });
  }
  for (const v of C.vocab) S.push({ tipo: "lessico", id: v.id, titolo: v.fr, sotto: v.it, k1: searchKey(v.fr + " " + v.it), k2: searchKey(v.nota || "") });
  for (const [inf, v] of Object.entries(C.verbs)) {
    const forms = Object.values(v.t).flat().map((x) => x.f).join(" ");
    S.push({ tipo: "verbo", id: inf, titolo: inf, sotto: v.it, k1: searchKey(inf + " " + v.it), k2: searchKey(forms) });
  }
  for (const e of C.exercises.values()) S.push({ tipo: "esercizio", id: e.id, titolo: e.testo || e.consegna || "Abbina", sotto: e.modulo, k1: "", k2: searchKey([e.testo, e.consegna, ...(e.risposte || []), e.it].filter(Boolean).join(" ")) });
  C.search = S;
}

export function search(q, limit = 40) {
  const k = searchKey(q.trim());
  if (k.length < 2) return [];
  const words = k.split(/\s+/);
  const res = [];
  for (const it of C.search) {
    let score = 0;
    if (it.k1.startsWith(k)) score = 100;
    else if (it.k1.includes(k)) score = 60;
    else if (words.every((w) => it.k1.includes(w) || it.k2.includes(w))) score = it.k1 && words.some((w) => it.k1.includes(w)) ? 40 : 20;
    if (score) res.push({ ...it, score: score + (it.tipo === "teoria" ? 5 : it.tipo === "lessico" ? 3 : 0) });
  }
  return res.sort((a, b) => b.score - a.score || a.titolo.length - b.titolo.length).slice(0, limit);
}

// Una scheda di teoria è "disponibile" se viene da una lezione o se è stata letta.
export function theoryOpen(id) {
  const t = C.theory.get(id);
  if (!t) return true;
  return t.moduloTipo === "lezione" || !!store.get().read[id];
}
export function cardAvailable(c) {
  return c.tags.every(theoryOpen);
}

export function mastery(tag) {
  const s = store.get().topics[tag];
  if (!s || s.n < 3) return null;
  return Math.round(s.ema * 100);
}
