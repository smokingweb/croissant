// Caricamento dei contenuti JSON e costruzione degli indici.
// Struttura: la teoria è un catalogo per argomento (aree con schede ed esercizi), il lessico è unico,
// le lezioni sono percorsi che rimandano a grammatica, esercizi e parole (campo "lezione").
import { searchKey } from "./util.js";
import * as store from "./store.js";

export const C = {
  versione: "", areas: [], lessons: [], lessonById: new Map(), temi: [], theory: new Map(), exercises: new Map(), byTag: new Map(),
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
  const files = [...idx.aree.map((a) => a.file), ...idx.lezioni.map((l) => l.file), idx.lessico];
  let done = 0;
  const data = await Promise.all(files.map(async (f) => { const d = await getJSON("content/" + f); onProgress(++done, files.length); return d; }));
  const aree = data.slice(0, idx.aree.length);
  const lezioni = data.slice(idx.aree.length, idx.aree.length + idx.lezioni.length);
  const lessico = data[data.length - 1];
  const [verbi, ris] = await Promise.all([
    getJSON("content/" + idx.verbi).catch(() => ({ verbi: {}, tempi: {}, persone: [] })),
    getJSON("content/" + idx.risorse).catch(() => ({ risorse: [] })),
  ]);
  build(aree, lezioni, lessico, verbi, ris);
}

export function lessonLabel(id) {
  if (!id) return "";
  if (id === "SP") return "Parole sparse";
  const m = /^([A-C]\d)L(\d+)$/.exec(id);
  if (m) return `${m[1]} · Lezione ${m[2]}`;
  return "Lezione " + id.replace(/^L/, "");
}

function build(aree, lezioni, lessico, verbi, ris) {
  C.lessons = lezioni.map((l, i) => ({ ...l, grammatica: l.grammatica || { spiegata: [], usata: [] }, ordine: i }));
  C.lessonById = new Map(C.lessons.map((l) => [l.id, l]));
  const lo = (id) => C.lessonById.get(id)?.ordine ?? C.lessons.length; // senza lezione: dopo tutte le lezioni
  const spiegataIn = new Map(), usataIn = new Map();
  for (const l of C.lessons) {
    for (const t of l.grammatica.spiegata) { if (!spiegataIn.has(t)) spiegataIn.set(t, []); spiegataIn.get(t).push(l.id); }
    for (const t of l.grammatica.usata || []) { if (!usataIn.has(t)) usataIn.set(t, []); usataIn.get(t).push(l.id); }
  }
  C.areas = aree.map((a, i) => ({ ...a, ordine: i }));
  for (const a of C.areas) {
    for (const t of a.schede) C.theory.set(t.id, { ...t, area: a.id, areaTitolo: a.titolo, spiegataIn: spiegataIn.get(t.id) || [], usataIn: usataIn.get(t.id) || [] });
    for (const e of a.esercizi) {
      C.exercises.set(e.id, { ...e, area: a.id });
      for (const tg of e.tag) { if (!C.byTag.has(tg)) C.byTag.set(tg, []); C.byTag.get(tg).push(e.id); }
    }
  }
  // Schede collegate, calcolate in automatico: rimandi scritti («vedi»), rimandi inversi
  // (chi rimanda a questa scheda) e schede che compaiono insieme negli stessi esercizi.
  const back = new Map(), co = new Map();
  for (const t of C.theory.values()) for (const v of t.vedi || []) { if (!back.has(v)) back.set(v, []); back.get(v).push(t.id); }
  for (const e of C.exercises.values()) for (const a of e.tag) for (const b of e.tag) if (a !== b) {
    if (!co.has(a)) co.set(a, new Map());
    co.get(a).set(b, (co.get(a).get(b) || 0) + 1);
  }
  for (const t of C.theory.values()) {
    const ids = [...(t.vedi || []), ...(back.get(t.id) || []), ...[...(co.get(t.id) || new Map())].sort((x, y) => y[1] - x[1]).map(([k]) => k)];
    t.collegate = [...new Set(ids)].filter((x) => x !== t.id && C.theory.has(x)).slice(0, 8);
  }
  C.temi = lessico.temi || [];
  for (const v of lessico.voci) { C.vocab.push(v); C.vocabById.set(v.id, v); }
  C.verbs = verbi.verbi || {};
  C.tenses = verbi.tempi || {};
  C.persone = verbi.persone || [];
  C.resources = ris.risorse || [];

  // Ordine di introduzione nel ripasso: prima ciò che viene dalle lezioni (in ordine), poi il resto.
  const theoryOrder = (id) => { const s = spiegataIn.get(id); return s ? Math.min(...s.map(lo)) : C.lessons.length; };
  const cards = [];
  C.vocab.forEach((v, i) => cards.push({ id: "lx:" + v.id, kind: "lx", ref: v.id, tags: [], lezione: v.lezione, ord: lo(v.lezione) * 10000 + i }));
  [...C.exercises.values()].forEach((e, i) => {
    if (e.tipo === "scrivi") return;
    const o = e.lezione ? lo(e.lezione) : Math.max(...e.tag.map(theoryOrder));
    cards.push({ id: "ex:" + e.id, kind: "ex", ref: e.id, tags: e.tag, lezione: e.lezione, ord: o * 10000 + 2000 + i });
  });
  const tOrder = Object.keys(C.tenses);
  Object.entries(C.verbs).forEach(([inf, v], i) => {
    tOrder.forEach((t, ti) => {
      const th = C.tenses[t].teoria;
      cards.push({ id: `cj:${inf}:${t}`, kind: "cj", ref: inf, tense: t, tags: [th], lezione: v.lesson, ord: Math.max(lo(v.lesson), theoryOrder(th)) * 10000 + 5000 + ti * 100 + i });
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
  for (const l of C.lessons) S.push({ tipo: "lezione", id: l.id, titolo: l.titolo, sotto: lessonLabel(l.id), k1: searchKey(l.titolo), k2: searchKey((l.temi || []).join(" ") + " " + (l.descrizione || "")) });
  for (const v of C.vocab) S.push({ tipo: "lessico", id: v.id, titolo: v.fr, sotto: v.it, k1: searchKey(v.fr + " " + v.it), k2: searchKey(v.nota || "") });
  for (const [inf, v] of Object.entries(C.verbs)) {
    const forms = Object.values(v.t).flat().map((x) => x.f).join(" ");
    S.push({ tipo: "verbo", id: inf, titolo: inf, sotto: v.it, k1: searchKey(inf + " " + v.it), k2: searchKey(forms) });
  }
  for (const e of C.exercises.values()) S.push({ tipo: "esercizio", id: e.id, titolo: e.testo || e.consegna || "Abbina", sotto: C.theory.get(e.tag[0])?.titolo || "", k1: "", k2: searchKey([e.testo, e.consegna, ...(e.risposte || []), e.it].filter(Boolean).join(" ")) });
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

// Una scheda è "aperta" (i suoi esercizi entrano nel ripasso) se è stata spiegata in una lezione,
// se lo studente l'ha segnata come letta, o se ha già iniziato a ripassarne gli esercizi.
const startedCache = { n: -1, set: new Set() };
function started() {
  const cards = store.get().cards, n = Object.keys(cards).length;
  if (n !== startedCache.n) {
    const s = new Set();
    for (const id of Object.keys(cards)) if (id.startsWith("ex:")) for (const t of C.exercises.get(id.slice(3))?.tag || []) s.add(t);
    startedCache.n = n; startedCache.set = s;
  }
  return startedCache.set;
}
export function theoryOpen(id) {
  const t = C.theory.get(id);
  if (!t) return true;
  return t.spiegataIn.length > 0 || !!store.get().read[id] || started().has(id);
}
export function needsReading(id) { return !theoryOpen(id); }
export function cardAvailable(c) {
  return c.tags.every(theoryOpen);
}

export function mastery(tag) {
  const s = store.get().topics[tag];
  if (!s || s.n < 3) return null;
  return Math.round(s.ema * 100);
}

// Parola da cercare nei dizionari: campo "cerca" oppure la voce senza articolo, note e femminile.
export function headword(v) {
  if (v.cerca) return v.cerca;
  let w = v.fr.replace(/\s*\(.*?\)/g, "").split(" / ")[0].trim();
  w = w.replace(/^(le|la|les|un|une|des)\s+/i, "").replace(/^l'/i, "");
  w = w.replace(/^(se|s')\s*/i, "");
  return w;
}
export const dizionari = (v) => {
  const w = encodeURIComponent(headword(v));
  return { traduzione: `https://www.larousse.fr/dictionnaires/francais-italien/${w}`, definizione: `https://www.larousse.fr/dictionnaires/francais/${w}` };
};

// Frasi dell'app che contengono la parola (esempi della teoria e testi degli esercizi).
export function occorrenze(v, max = 6) {
  const base = headword(v).toLowerCase();
  if (base.length < 3) return [];
  const forms = new Set([base]);
  const fr = v.fr.replace(/\s*\(.*?\)/g, "");
  for (const p of fr.split(" / ")) forms.add(p.replace(/^(le|la|les|un|une|des)\s+/i, "").replace(/^l'/i, "").toLowerCase().trim());
  // verbi: anche le forme coniugate (da verbi.json, o regolari per i verbi in -er/-ir)
  if (v.cat === "verbo") {
    const inf = base.replace(/^(se |s')/, "");
    const cj = C.verbs[v.fr] || C.verbs[inf];
    if (cj) for (const row of Object.values(cj.t)) for (const r of row) for (const f of [r.f, ...(r.alt || [])]) forms.add(f.split(" ").pop().toLowerCase());
    else if (/(er|ir)$/.test(inf) && inf.length > 4) { const st = inf.slice(0, -2); for (const e of ["e", "es", "ent", "ons", "ez", "é", "ée", "és", "ées", "ais", "ait", "aient", "is", "it", "i", "issent", "issons"]) forms.add(st + e); }
  }
  const words = [...forms].filter((f) => f.length >= 3);
  const re = new RegExp(`(^|[^\\p{L}])(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=$|[^\\p{L}])`, "iu");
  const out = [], seen = new Set();
  const add = (fr, it, src) => { const k = fr.toLowerCase(); if (fr && re.test(fr) && !seen.has(k)) { seen.add(k); out.push({ fr, it, src }); } };
  for (const t of C.theory.values()) for (const b of t.blocchi) if (b.t === "esempi") for (const x of b.voci) add(x.fr, x.it, { tipo: "teoria", id: t.id });
  for (const e of C.exercises.values()) {
    if (out.length >= max * 3) break;
    let fr = null;
    if (e.tipo === "completa") fr = e.testo.replace("___", e.risposte[0]).replace(/\s*\([^)]*\)/, "");
    else if (["traduci", "ordina", "ascolta"].includes(e.tipo)) fr = e.risposte[0];
    else if (e.tipo === "trasforma") fr = e.risposte[0];
    if (fr) add(fr, e.it || (e.tipo === "traduci" ? e.testo : ""), { tipo: "esercizio", id: e.id });
  }
  return out.slice(0, max);
}
