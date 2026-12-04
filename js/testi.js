// Testi che l'app pronuncia: una sola definizione, usata sia dall'app sia dallo script che genera l'audio
// (tools/audio/elenca.mjs). Nessuna dipendenza dal browser.

export const cleanFr = (s) => String(s).replace(/\s*\((m|f)\.\)/g, "").replace(" / ", ", ");
export const subjForm = (s, f) => (s.endsWith("'") ? s : s + " ") + f;
export const completaFrase = (testo, a) => testo.replace("___", a).replace(/\s*\([^)]*\)\s*$/, "").replace(/\s*\([^)]*\)/, "");
export const FRASI_FISSE = ["Bonjour ! Je suis votre voix française.", "Bonjour ! Aujourd'hui, il fait beau."];

// Chiave di un testo: maiuscole, spazi e apostrofi tipografici non cambiano la pronuncia.
export const audioKey = (t) => String(t).normalize("NFC").replace(/[’‘ʼ]/g, "'").replace(/[  \s]+/g, " ").trim().toLowerCase();

// Impronta di 16 cifre esadecimali (due FNV-1a a 32 bit): nome del file MP3.
function fnv(bytes, h) {
  for (const b of bytes) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export function audioHash(t) {
  const bytes = new TextEncoder().encode(audioKey(t));
  const a = fnv(bytes, 0x811c9dc5), b = fnv(bytes, 0x050c5d1f);
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

// Tutti i testi da registrare. multi = true: anche con le voci alternative (dettati, coppie di suoni).
// aree: file di content/teoria (schede + esercizi); voci: content/lessico.json → voci.
export function testiDaLeggere(aree, voci, verbi) {
  const out = new Map();
  const add = (t, multi = false) => {
    if (!t || !String(t).trim()) return;
    const k = audioKey(t);
    const prev = out.get(k);
    out.set(k, { t: prev?.t || String(t).trim(), multi: multi || !!prev?.multi });
  };
  for (const v of voci || []) add(cleanFr(v.fr));
  for (const m of aree) {
    for (const th of m.schede || []) for (const b of th.blocchi || []) if (b.t === "esempi") for (const x of b.voci) add(x.fr);
    for (const e of m.esercizi || []) {
      if (e.tipo === "completa") for (const a of e.risposte) add(completaFrase(e.testo, a));
      if (e.tipo === "trasforma") { add(e.testo); for (const a of e.risposte) add(a); }
      if (e.tipo === "traduci") for (const a of e.risposte) add(a);
      if (e.tipo === "ordina") add(e.risposte[0]);
      if (e.tipo === "abbina") for (const c of e.coppie) add(c[0]);
      if (e.tipo === "ascolta") add(e.testo, true);
      if (e.tipo === "suoni") for (const o of e.opzioni) add(o, true);
    }
  }
  for (const [inf, v] of Object.entries(verbi || {})) {
    add(inf);
    for (const row of Object.values(v.t)) for (const r of row) { add(subjForm(r.s, r.f)); for (const a of r.alt || []) add(subjForm(r.s, a)); }
  }
  for (const f of FRASI_FISSE) add(f);
  return [...out.values()].map((x) => ({ ...x, h: audioHash(x.t) }));
}
