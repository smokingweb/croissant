// Componenti di interfaccia in stile Apple HIG: icone, fogli modali, avvisi, toast, tastiera degli accenti.
import { h, esc } from "./util.js";

const P = (d) => `<path d="${d}"/>`;
const ICONS = {
  oggi: '<circle cx="12" cy="12" r="4"/>' + P("M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"),
  teoria: P("M12 6.5C10.3 5 7.8 4.3 4 4.5v13c3.8-.2 6.3.5 8 2 1.7-1.5 4.2-2.2 8-2v-13c-3.8-.2-6.3.5-8 2zM12 6.5v13"),
  esercizi: P("M9 6h11M9 12h11M9 18h11") + P("M3.5 6l1.2 1.2L7 4.8M3.5 12l1.2 1.2L7 10.8M3.5 18l1.2 1.2L7 16.8"),
  lessico: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/>' + P("M7.5 16l3-8 3 8M8.6 13.4h3.8M15.2 12.6c.4-.6 1-.9 1.7-.9 1 0 1.6.6 1.6 1.6V16M18.5 14.1c-2.6 0-3.6.5-3.6 1.3 0 .6.5 1 1.2 1 1.4 0 2.4-1 2.4-2.3"),
  progressi: P("M5 20V13M10 20V8M15 20v-5M20 20V4"),
  cerca: '<circle cx="10.5" cy="10.5" r="6.5"/>' + P("M15.5 15.5L21 21"),
  audio: P("M4 9.5h3.5L12 5.5v13l-4.5-4H4z") + P("M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"),
  stella: P("M12 3.5l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 17l-5.3 2.8 1.1-5.9L3.4 9.8l6-.8z"),
  bandiera: P("M5 21V4M5 4c3-1.5 5 1.5 8 0s4-1 6 0v9c-2-1-3-1.5-6 0s-5-1.5-8 0"),
  chevron: P("M9 5l7 7-7 7"),
  chiudi: P("M6 6l12 12M18 6L6 18"),
  ok: P("M5 12.5l4.5 4.5L19 7.5"),
  impostazioni: '<circle cx="12" cy="12" r="3"/>' + P("M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5"),
  copia: '<rect x="8" y="8" width="12" height="12" rx="2.5"/>' + P("M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"),
  fiamma: P("M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.5 2.6-5.3 3.6-8.3.6 1.6 1.5 2.5 2.4 3 0-2.6 1.3-5.3 3.5-7 0 4.4 3.5 6.3 3.5 11.6 0 3.9-2.6 6.9-6.5 6.9z"),
  lampadina: P("M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"),
  play: P("M7 4.5v15l12.5-7.5z"),
  ricomincia: P("M4 12a8 8 0 108-8H8M8 1.5L5 4l3 2.5"),
  orecchio: P("M7 9a5 5 0 1110 0c0 3-3 3.6-3 6.5a2.5 2.5 0 01-5 .5M10 9.5a2 2 0 114 0"),
  matita: P("M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z") + P("M14.5 6.5l3 3"),
  lampo: P("M13 2.5L5 13.5h6l-1 8 8-11h-6z"),
  libri: P("M5 4h3v16H5zM10 4h3v16h-3zM15.2 4.6l2.9-.7 3.4 15.6-2.9.6z"),
  info: '<circle cx="12" cy="12" r="9"/>' + P("M12 11v6M12 7.5v.5"),
};
export const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ""}</svg>`;

// --- fogli modali (sheet) ---
const stack = [];
export function sheet({ title = "", body, onClose, large = false, action } = {}) {
  const wrap = h(`<div class="sheet-wrap">
    <div class="sheet-backdrop"></div>
    <section class="sheet ${large ? "large" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="grabber" aria-hidden="true"></div>
      <header class="sheet-head">
        <span class="sheet-side">${action ? `<button class="link-btn sheet-action">${esc(action.label)}</button>` : ""}</span>
        <h2 class="sheet-title">${esc(title)}</h2>
        <span class="sheet-side end"><button class="link-btn strong sheet-done">Fine</button></span>
      </header>
      <div class="sheet-body"></div>
    </section></div>`);
  const bodyEl = wrap.querySelector(".sheet-body");
  if (typeof body === "string") bodyEl.innerHTML = body; else if (body) bodyEl.append(body);
  document.body.append(wrap);
  document.body.classList.add("has-sheet");
  const prevFocus = document.activeElement;
  requestAnimationFrame(() => wrap.classList.add("open"));
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    wrap.classList.remove("open");
    stack.splice(stack.indexOf(close), 1);
    setTimeout(() => { wrap.remove(); if (!stack.length) document.body.classList.remove("has-sheet"); prevFocus?.focus?.(); onClose?.(); }, 280);
  };
  stack.push(close);
  wrap.querySelector(".sheet-backdrop").onclick = close;
  wrap.querySelector(".sheet-done").onclick = close;
  if (action) wrap.querySelector(".sheet-action").onclick = () => action.run(close);
  // trascinamento verso il basso per chiudere
  const sh = wrap.querySelector(".sheet"), head = wrap.querySelector(".sheet-head"), grab = wrap.querySelector(".grabber");
  let y0 = null, dy = 0;
  const down = (e) => { y0 = e.clientY; dy = 0; sh.style.transition = "none"; e.target.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; };
  const up = () => { if (y0 === null) return; y0 = null; sh.style.transition = ""; sh.style.transform = ""; if (dy > 110) close(); };
  for (const el of [grab, head]) { el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; down(e); }); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); }
  setTimeout(() => wrap.querySelector(".sheet-done").focus({ preventScroll: true }), 60);
  return { el: wrap, body: bodyEl, close };
}
export const closeTopSheet = () => { if (stack.length) { stack[stack.length - 1](); return true; } return false; };
export const sheetsOpen = () => stack.length;

// --- avviso (alert) in stile iOS ---
export function alertBox(title, message, buttons) {
  return new Promise((res) => {
    const el = h(`<div class="alert-wrap" role="alertdialog" aria-modal="true"><div class="alert">
      <div class="alert-text"><strong>${esc(title)}</strong>${message ? `<p>${esc(message)}</p>` : ""}</div>
      <div class="alert-btns ${buttons.length > 2 ? "stack" : ""}">${buttons.map((b, i) => `<button data-i="${i}" class="${b.style || ""}">${esc(b.label)}</button>`).join("")}</div>
    </div></div>`);
    document.body.append(el);
    requestAnimationFrame(() => el.classList.add("open"));
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-i]"); if (!b) return;
      el.classList.remove("open"); setTimeout(() => el.remove(), 200);
      res(buttons[+b.dataset.i].value);
    });
    el.querySelector("button")?.focus();
  });
}

// --- toast ---
let toastT;
export function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) { el = h('<div class="toast" role="status" aria-live="polite"></div>'); document.body.append(el); }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("show"), 2200);
}

// --- copia negli appunti con ripiego ---
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast("Copiato negli appunti"); return true; }
  catch {
    const s = sheet({ title: "Copia il testo", body: `<p class="footnote pad">Seleziona tutto e copia.</p><textarea class="copy-area" readonly></textarea>` });
    const ta = s.body.querySelector("textarea"); ta.value = text; ta.focus(); ta.select();
    return false;
  }
}

// --- tastiera degli accenti ---
const KEYS = ["é", "è", "ê", "à", "â", "ç", "ù", "û", "î", "ï", "ô", "ë", "œ", "É", "À", "Ç"];
export function accentBar(input) {
  const bar = h(`<div class="accents" role="toolbar" aria-label="Lettere accentate">${KEYS.map((k) => `<button type="button" tabindex="-1">${k}</button>`).join("")}</div>`);
  bar.addEventListener("pointerdown", (e) => e.preventDefault());
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const s = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? s;
    input.value = input.value.slice(0, s) + b.textContent + input.value.slice(en);
    input.setSelectionRange(s + 1, s + 1);
    input.focus();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return bar;
}

// controllo segmentato
export function segmented(options, value, onChange) {
  const el = h(`<div class="segmented" role="tablist">${options.map(([v, l]) => `<button role="tab" data-v="${esc(v)}" aria-selected="${v === value}">${esc(l)}</button>`).join("")}</div>`);
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-selected", x === b));
    onChange(b.dataset.v);
  });
  return el;
}

export function ring(pct, size = 64, stroke = 7, cls = "") {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.min(1, Math.max(0, pct)));
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" class="ring-fg" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
