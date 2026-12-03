// Utilità condivise: escape, markdown minimo, normalizzazione delle risposte, DOM.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// Markdown minimo: **grassetto**, *corsivo francese*, ~~barrato~~, elenchi "- ", paragrafi.
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/\*(.+?)\*/g, '<em lang="fr">$1</em>');
}
export function md(text) {
  const out = [];
  for (const para of String(text || "").split(/\n{2,}/)) {
    const lines = para.split("\n");
    if (lines.every((l) => l.startsWith("- "))) {
      out.push("<ul>" + lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("") + "</ul>");
    } else if (lines.some((l) => l.startsWith("- "))) {
      let buf = [], list = [];
      const flush = () => { if (buf.length) out.push(`<p>${buf.map(inline).join("<br>")}</p>`); if (list.length) out.push("<ul>" + list.map((l) => `<li>${inline(l)}</li>`).join("") + "</ul>"); buf = []; list = []; };
      for (const l of lines) { if (l.startsWith("- ")) { if (buf.length) { out.push(`<p>${buf.map(inline).join("<br>")}</p>`); buf = []; } list.push(l.slice(2)); } else { if (list.length) flush(); buf.push(l); } }
      flush();
    } else out.push(`<p>${lines.map(inline).join("<br>")}</p>`);
  }
  return out.join("");
}
export const mdInline = inline;

// --- normalizzazione testo ---
export const stripAccents = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
export function norm(s) {
  return String(s ?? "")
    .normalize("NFC")
    .replace(/[  ]/g, " ")
    .toLowerCase()
    .replace(/[’‘`´ʼ]/g, "'")
    .replace(/[«»"“”]/g, "")
    .replace(/\s*'\s*/g, "'")
    .replace(/\s+([?!:;.,])/g, "$1")
    .replace(/[.!?…]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
const loose = (s) => stripAccents(norm(s).replace(/œ/g, "oe").replace(/æ/g, "ae")).replace(/[,;:]/g, "");
export const searchKey = (s) => stripAccents(String(s ?? "").toLowerCase().replace(/œ/g, "oe")).replace(/[’']/g, "'");

// Esito: "ok" | "accenti" | "no". "accenti" = giusto a meno di accenti/maiuscole/punteggiatura.
export function check(given, answers) {
  const g = norm(given);
  if (!g) return { esito: "no", atteso: answers[0] };
  for (const a of answers) if (norm(a) === g || norm(a).replace(/[,;:]/g, "") === g.replace(/[,;:]/g, "")) return { esito: "ok", atteso: a };
  const gl = loose(given);
  for (const a of answers) if (loose(a) === gl) {
    // œ scritto "oe" non è un errore di accento
    if (norm(a).replace(/œ/g, "oe") === g.replace(/œ/g, "oe")) return { esito: "ok", atteso: a };
    return { esito: "accenti", atteso: a };
  }
  // risposta più vicina per il confronto
  let best = answers[0], bd = Infinity;
  for (const a of answers) { const d = lev(loose(a), gl); if (d < bd) { bd = d; best = a; } }
  return { esito: "no", atteso: best, distanza: bd };
}

export function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

// Confronto parola per parola (per mostrare dove si è sbagliato).
export function diffWords(given, expected) {
  const A = norm(given).split(" ").filter(Boolean), B = String(expected).split(/\s+/);
  const Bn = B.map((w) => norm(w));
  const m = A.length, n = B.length;
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    L[i][j] = stripAccents(A[i]) === stripAccents(Bn[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (stripAccents(A[i]) === stripAccents(Bn[j])) { out.push({ w: B[j], s: A[i] === Bn[j] ? "ok" : "acc" }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { out.push({ w: A[i], s: "extra" }); i++; }
    else { out.push({ w: B[j], s: "miss" }); j++; }
  }
  while (i < m) out.push({ w: A[i++], s: "extra" });
  while (j < n) out.push({ w: B[j++], s: "miss" });
  return out;
}

export function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Data locale YYYY-MM-DD (mai toISOString, che è UTC).
export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const DAY = 86400000;

export function relDays(ms) {
  const diff = Math.round((new Date(today(new Date(ms))) - new Date(today())) / DAY);
  if (diff <= 0) return "oggi";
  if (diff === 1) return "domani";
  if (diff < 30) return `tra ${diff} giorni`;
  if (diff < 365) return `tra ${Math.round(diff / 30)} mesi`;
  return `tra ${Math.round(diff / 365)} anni`;
}

export const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
