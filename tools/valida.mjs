#!/usr/bin/env node
// Validatore dei contenuti. Uso: node tools/valida.mjs  (dalla cartella dell'app)
// Struttura: content/teoria/<area>.json (schede + esercizi), content/lessico.json, content/lezioni/<id>.json.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "content");
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
const load = (p) => { try { return JSON.parse(readFileSync(join(root, p), "utf8")); } catch (e) { err(`${p}: JSON non valido (${e.message})`); return null; } };

const TIPI = {
  completa: ["testo", "risposte"], scelta: ["testo", "opzioni", "risposte"], errore: ["testo", "opzioni", "risposte"],
  trasforma: ["consegna", "testo", "risposte"], traduci: ["testo", "risposte"], ordina: ["risposte"],
  abbina: ["coppie"], ascolta: ["testo", "risposte"], suoni: ["opzioni"], scrivi: ["consegna"],
};
const BLOCCHI = { testo: ["md"], italiano: ["md"], attenzione: ["md"], tabella: ["intestazioni", "righe"], esempi: ["voci"] };
const LIVELLI = /^(A1|A2|B1|B2|C1|C2)(-(A1|A2|B1|B2|C1|C2))?$/;
const CAT = ["nome", "verbo", "parola", "espressione"];

const indice = load("indice.json");
if (!indice) { console.error(errors.join("\n")); process.exit(1); }
for (const k of ["versione", "aree", "lezioni", "lessico", "verbi", "risorse"]) if (!indice[k]) err(`indice: manca ${k}`);

// --- teoria ---
const thIds = new Map(), exIds = new Set(), aree = [];
for (const a of indice.aree) {
  if (!existsSync(join(root, a.file))) { err(`indice: file mancante ${a.file}`); continue; }
  const d = load(a.file); if (!d) continue;
  if (d.id !== a.id) err(`${a.file}: id "${d.id}" diverso dall'indice "${a.id}"`);
  for (const k of ["id", "titolo", "schede", "esercizi"]) if (d[k] === undefined) err(`${a.file}: manca il campo ${k}`);
  aree.push([a.file, d]);
  for (const t of d.schede || []) {
    if (thIds.has(t.id)) err(`${a.file}: scheda duplicata "${t.id}" (già in ${thIds.get(t.id)})`);
    thIds.set(t.id, a.file);
    for (const k of ["id", "titolo", "sommario", "blocchi"]) if (!t[k]) err(`${a.file} scheda ${t.id}: manca ${k}`);
    if (t.livello && !LIVELLI.test(t.livello)) err(`${a.file} scheda ${t.id}: livello non valido ${t.livello}`);
    for (const b of t.blocchi || []) {
      const req = BLOCCHI[b.t];
      if (!req) { err(`${a.file} scheda ${t.id}: blocco sconosciuto "${b.t}"`); continue; }
      for (const k of req) if (!b[k]) err(`${a.file} scheda ${t.id}: blocco ${b.t} senza ${k}`);
      if (b.t === "tabella") for (const r of b.righe) if (r.length !== b.intestazioni.length) err(`${a.file} scheda ${t.id}: riga di tabella con ${r.length} celle invece di ${b.intestazioni.length}`);
    }
    if (!(t.blocchi || []).some((b) => b.t === "italiano")) warn(`${a.file} scheda ${t.id}: nessun blocco "italiano"`);
  }
}

// --- collegamenti tra schede: ogni scheda deve avere almeno un collegamento (scritto o inverso) ---
{
  const links = new Map([...thIds.keys()].map((k) => [k, 0]));
  for (const [, d] of aree) for (const t of d.schede || []) for (const v of t.vedi || []) { links.set(t.id, links.get(t.id) + 1); if (links.has(v)) links.set(v, links.get(v) + 1); }
  for (const [k, n] of links) if (!n) warn(`scheda ${k}: nessun «vedi» e nessuna scheda rimanda qui (aggiungi almeno un collegamento)`);
}

// --- lezioni ---
const lezIds = new Set();
for (const l of indice.lezioni) {
  if (lezIds.has(l.id)) err(`indice: lezione duplicata ${l.id}`);
  lezIds.add(l.id);
  if (!existsSync(join(root, l.file))) { err(`indice: file mancante ${l.file}`); continue; }
  const d = load(l.file); if (!d) continue;
  if (d.id !== l.id) err(`${l.file}: id "${d.id}" diverso dall'indice "${l.id}"`);
  for (const k of ["id", "titolo", "grammatica"]) if (!d[k]) err(`${l.file}: manca ${k}`);
  if (d.livello && !LIVELLI.test(d.livello)) err(`${l.file}: livello non valido ${d.livello}`);
  const g = d.grammatica || {};
  for (const t of g.spiegata || []) if (!thIds.has(t)) err(`${l.file}: «spiegata» punta a scheda inesistente "${t}"`);
  for (const u of g.usata || []) { const id = typeof u === "string" ? u : u.id; if (!thIds.has(id)) err(`${l.file}: «usata» punta a scheda inesistente "${id}"`); if ((g.spiegata || []).includes(id)) warn(`${l.file}: "${id}" è sia spiegata sia usata`); }
}

// --- esercizi ---
for (const [file, d] of aree) {
  for (const t of d.schede || []) for (const v of t.vedi || []) if (!thIds.has(v)) err(`${file} scheda ${t.id}: «vedi» punta a scheda inesistente "${v}"`);
  for (const e of d.esercizi || []) {
    const w = `${file} esercizio ${e.id}`;
    if (!e.id) { err(`${file}: esercizio senza id`); continue; }
    if (exIds.has(e.id)) err(`${w}: id duplicato`);
    exIds.add(e.id);
    if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*-\d{2,}$/.test(e.id)) err(`${w}: id non valido (es. L10-03 o G-gerondif-01)`);
    if (e.lezione && !lezIds.has(e.lezione)) err(`${w}: lezione "${e.lezione}" inesistente`);
    const req = TIPI[e.tipo];
    if (!req) { err(`${w}: tipo sconosciuto "${e.tipo}"`); continue; }
    for (const k of req) if (e[k] === undefined || (Array.isArray(e[k]) && !e[k].length)) err(`${w}: manca ${k}`);
    if (!Array.isArray(e.tag) || !e.tag.length) err(`${w}: serve almeno un tag`);
    for (const t of e.tag || []) if (!thIds.has(t)) err(`${w}: tag "${t}" non corrisponde a nessuna scheda`);
    if (e.tag?.length && thIds.get(e.tag[0]) !== file) err(`${w}: il primo tag "${e.tag[0]}" è in ${thIds.get(e.tag[0])}: l'esercizio va in quel file`);
    if (e.tipo === "completa" && (e.testo.match(/___/g) || []).length !== 1) err(`${w}: il testo deve contenere esattamente un "___"`);
    if (["scelta", "errore"].includes(e.tipo) && !e.opzioni.includes(e.risposte[0])) err(`${w}: la risposta non è tra le opzioni`);
    if (e.opzioni && e.tipo === "completa" && !e.opzioni.includes(e.risposte[0])) err(`${w}: la risposta non è tra le opzioni`);
    if (e.tipo === "abbina" && e.coppie.length < 3) err(`${w}: servono almeno 3 coppie`);
    if (e.tipo === "suoni" && e.opzioni.length < 2) err(`${w}: servono almeno 2 opzioni`);
    if (e.tipo === "suoni" && e.significati && e.significati.length !== e.opzioni.length) err(`${w}: «significati» deve avere un elemento per ogni opzione`);
    if (e.tipo === "suoni" && !e.significati) warn(`${w}: aggiungi «significati»`);
    if (e.tipo === "ordina" && e.risposte[0].split(" ").length < 3) warn(`${w}: frase molto corta`);
  }
}

// --- lessico ---
const lessico = load(indice.lessico);
const vocIds = new Set();
if (lessico) {
  const temi = new Set((lessico.temi || []).map((t) => t.id));
  for (const v of lessico.voci || []) {
    const w = `lessico ${v.id}`;
    if (vocIds.has(v.id)) err(`${w}: id duplicato`);
    vocIds.add(v.id);
    if (!v.fr || !v.it) err(`${w}: servono fr e it`);
    if (!CAT.includes(v.cat)) err(`${w}: categoria "${v.cat}" non valida (${CAT.join(", ")})`);
    if (!temi.has(v.tema)) err(`${w}: tema "${v.tema}" inesistente`);
    if (v.lezione && !lezIds.has(v.lezione)) err(`${w}: lezione "${v.lezione}" inesistente`);
    const hw = (v.cerca || v.fr.replace(/\s*\(.*?\)/g, "").split(" / ")[0].replace(/^(le|la|les|un|une|des)\s+/i, "").replace(/^l'/i, "").replace(/^(se|s')\s*/i, "")).trim();
    if (/\s/.test(hw) && !v.cerca) warn(`${w}: espressione senza «cerca» (parola da cercare nel dizionario)`);
  }
}

// --- confronto con la banca lessicale (dati/, generata da tools/lessico/costruisci.py): solo avvisi ---
const avvisiLessico = [];
try {
  const base = JSON.parse(readFileSync(join(root, "..", "dati", "lessico-base.json"), "utf8"));
  const nomi = new Map(), conosciute = new Set(base.forme_tutte || []);
  for (const v of base.voci) {
    if (v.c === "nome" && v.g) nomi.set(v.l, v.g);
    conosciute.add(v.l.toLowerCase().replace(/œ/g, "oe"));
    for (const f of Object.values(v.forme || {})) conosciute.add(String(f).toLowerCase());
  }
  for (const v of lessico?.voci || []) {
    const fr = v.fr.replace(/\s*\(.*?\)/g, "").split(" / ")[0].trim();
    const m = /^(le|la|un|une)\s+(\S+)$/i.exec(fr) || /^l'(\S+)$/i.exec(fr);
    const parola = m ? (m[2] || m[1]).toLowerCase() : null;
    const genere = v.genere || (m && /^(le|un)$/i.test(m[1]) ? "m" : m && /^(la|une)$/i.test(m[1]) ? "f" : null);
    if (v.cat === "nome" && parola && genere && nomi.has(parola)) {
      const g = nomi.get(parola);
      if (g.length === 1 && g !== genere) avvisiLessico.push(`lessico ${v.id}: genere «${genere}», ma Lexique dà «${g}» per ${parola}`);
    }
    // ortografia: ogni parola francese della voce deve esistere in Lexique (lemma o forma flessa)
    if (conosciute.size > 50000) for (const w of fr.toLowerCase().replace(/’/g, "'").replace(/œ/g, "oe").replace(/æ/g, "ae").split(/[\s,.;:!?()«»]+/)) {
      if (!w || conosciute.has(w)) continue;
      const t = w.replace(/^(l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu)'/, "").replace(/'$/, "");
      if (t.length > 2 && !/\d/.test(t) && !conosciute.has(t)) avvisiLessico.push(`lessico ${v.id}: «${t}» non è in Lexique (refuso o parola rara?)`);
    }
  }
} catch (e) { if (e.code !== "ENOENT") warn("banca lessicale non leggibile: " + e.message); }
for (const a of avvisiLessico) warn(a);

const verbi = load(indice.verbi);
if (verbi) {
  for (const [k, t] of Object.entries(verbi.tempi)) if (!thIds.has(t.teoria)) err(`verbi.json: il tempo ${k} punta a scheda inesistente ${t.teoria}`);
  for (const [inf, v] of Object.entries(verbi.verbi)) if (v.lesson && !lezIds.has(v.lesson)) warn(`verbi.json: ${inf} ha lesson "${v.lesson}" che non è una lezione`);
}

for (const w of warns) console.log("avviso:", w);
if (errors.length) { console.error(errors.map((e) => "ERRORE: " + e).join("\n")); console.error(`\n${errors.length} errori.`); process.exit(1); }
console.log(`OK — ${aree.length} aree, ${thIds.size} schede, ${lezIds.size} lezioni, ${exIds.size} esercizi, ${vocIds.size} voci di lessico.`);
