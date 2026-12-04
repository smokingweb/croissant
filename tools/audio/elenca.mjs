#!/usr/bin/env node
// Elenca tutti i testi che l'app pronuncia, con la loro impronta (nome del file MP3).
// Uso: node tools/audio/elenca.mjs > testi.json
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { testiDaLeggere } from "../../js/testi.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "content");
const J = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const idx = J("indice.json");
const aree = idx.aree.map((a) => J(a.file));
const voci = J(idx.lessico).voci;
const verbi = J(idx.verbi).verbi;
const testi = testiDaLeggere(aree, voci, verbi);
const hashes = new Set(testi.map((x) => x.h));
if (hashes.size !== testi.length) { console.error("Impronte duplicate: serve un'impronta più lunga"); process.exit(1); }
process.stdout.write(JSON.stringify(testi));
console.error(`${testi.length} testi (${testi.filter((x) => x.multi).length} con più voci), ${testi.reduce((s, x) => s + x.t.length, 0)} caratteri`);
