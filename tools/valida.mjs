#!/usr/bin/env node
// Validatore dei contenuti. Uso: node tools/valida.mjs  (dalla cartella dell'app)
// Controlla struttura, id univoci, tag che puntano a schede di teoria esistenti e campi richiesti per ogni tipo di esercizio.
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

const indice = load("indice.json");
if (!indice) { console.error(errors.join("\n")); process.exit(1); }
const modIds = new Set(), thIds = new Map(), exIds = new Set(), vocIds = new Set();
const mods = [];
for (const m of indice.moduli) {
  if (modIds.has(m.id)) err(`indice: modulo duplicato ${m.id}`);
  modIds.add(m.id);
  if (!existsSync(join(root, m.file))) { err(`indice: file mancante ${m.file}`); continue; }
  const d = load(m.file); if (!d) continue;
  if (d.id !== m.id) err(`${m.file}: id "${d.id}" diverso dall'indice "${m.id}"`);
  for (const k of ["id", "titolo", "tipo", "livello", "teoria", "lessico", "esercizi"]) if (d[k] === undefined) err(`${m.file}: manca il campo ${k}`);
  if (!["lezione", "integrazione"].includes(d.tipo)) err(`${m.file}: tipo deve essere "lezione" o "integrazione"`);
  if (d.livello && !LIVELLI.test(d.livello)) err(`${m.file}: livello non valido ${d.livello}`);
  mods.push([m.file, d]);
  for (const t of d.teoria || []) {
    if (thIds.has(t.id)) err(`${m.file}: scheda di teoria duplicata "${t.id}" (già in ${thIds.get(t.id)})`);
    thIds.set(t.id, m.file);
    for (const k of ["id", "titolo", "sommario", "blocchi"]) if (!t[k]) err(`${m.file} teoria ${t.id}: manca ${k}`);
    for (const b of t.blocchi || []) {
      const req = BLOCCHI[b.t];
      if (!req) { err(`${m.file} teoria ${t.id}: blocco sconosciuto "${b.t}"`); continue; }
      for (const k of req) if (!b[k]) err(`${m.file} teoria ${t.id}: blocco ${b.t} senza ${k}`);
      if (b.t === "tabella") for (const r of b.righe) if (r.length !== b.intestazioni.length) err(`${m.file} teoria ${t.id}: riga di tabella con ${r.length} celle invece di ${b.intestazioni.length}`);
    }
    if (!(t.blocchi || []).some((b) => b.t === "italiano")) warn(`${m.file} teoria ${t.id}: nessun blocco "italiano" (confronto con l'italiano consigliato)`);
  }
  for (const v of d.lessico || []) {
    if (vocIds.has(v.id)) err(`${m.file}: voce di lessico duplicata ${v.id}`);
    vocIds.add(v.id);
    if (!v.fr || !v.it) err(`${m.file} lessico ${v.id}: servono fr e it`);
  }
}
for (const [file, d] of mods) {
  for (const t of d.teoria || []) for (const v of t.vedi || []) if (!thIds.has(v)) err(`${file} teoria ${t.id}: "vedi" punta a scheda inesistente "${v}"`);
  for (const e of d.esercizi || []) {
    const w = `${file} esercizio ${e.id}`;
    if (!e.id) { err(`${file}: esercizio senza id`); continue; }
    if (exIds.has(e.id)) err(`${w}: id duplicato`);
    exIds.add(e.id);
    if (!e.id.startsWith(d.id + "-")) err(`${w}: l'id deve iniziare con "${d.id}-"`);
    const req = TIPI[e.tipo];
    if (!req) { err(`${w}: tipo sconosciuto "${e.tipo}"`); continue; }
    for (const k of req) if (e[k] === undefined || (Array.isArray(e[k]) && !e[k].length)) err(`${w}: manca ${k}`);
    if (!Array.isArray(e.tag) || !e.tag.length) err(`${w}: serve almeno un tag`);
    for (const t of e.tag || []) if (!thIds.has(t)) err(`${w}: tag "${t}" non corrisponde a nessuna scheda di teoria`);
    if (e.tipo === "completa" && (e.testo.match(/___/g) || []).length !== 1) err(`${w}: il testo deve contenere esattamente un "___"`);
    if (["scelta", "errore"].includes(e.tipo) && !e.opzioni.includes(e.risposte[0])) err(`${w}: la risposta non è tra le opzioni`);
    if (e.opzioni && e.tipo === "completa" && !e.opzioni.includes(e.risposte[0])) err(`${w}: la risposta non è tra le opzioni`);
    if (e.tipo === "abbina" && e.coppie.length < 3) err(`${w}: servono almeno 3 coppie`);
    if (e.tipo === "suoni" && e.opzioni.length < 2) err(`${w}: servono almeno 2 opzioni`);
    if (e.tipo === "suoni" && e.significati && e.significati.length !== e.opzioni.length) err(`${w}: «significati» deve avere un elemento per ogni opzione`);
    if (e.tipo === "suoni" && !e.significati) warn(`${w}: aggiungi «significati» (uno per opzione) per mostrare cosa vuol dire ogni parola`);
    if (e.tipo === "ordina" && e.risposte[0].split(" ").length < 3) warn(`${w}: frase molto corta`);
  }
}
const verbi = load(indice.verbi);
if (verbi) for (const [k, t] of Object.entries(verbi.tempi)) if (!thIds.has(t.teoria)) err(`verbi.json: il tempo ${k} punta a scheda inesistente ${t.teoria}`);

for (const w of warns) console.log("avviso:", w);
if (errors.length) { console.error(errors.map((e) => "ERRORE: " + e).join("\n")); console.error(`\n${errors.length} errori.`); process.exit(1); }
console.log(`OK — ${mods.length} moduli, ${thIds.size} schede di teoria, ${exIds.size} esercizi, ${vocIds.size} voci di lessico.`);
