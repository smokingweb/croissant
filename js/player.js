// Il «player»: esegue una sessione di esercizi di qualsiasi tipo, con correzione, suggerimento e secondo tentativo.
import { h, esc, md, mdInline, check, shuffle, plural, today, analyze, verdict, charMarks, stripAccents } from "./util.js";
import { icon, accentBar, toast, sheet, alertBox, copyText } from "./ui.js";
import { C } from "./content.js";
import * as store from "./store.js";
import * as srs from "./srs.js";
import * as speech from "./speech.js";
import { cleanFr, completaFrase, subjForm } from "./testi.js";

let hooks = { openTheory: () => {}, onEnd: () => {} };
let active = null;
export const closeActive = () => { if (active) { active.close(true); return true; } return false; };
export const setHooks = (o) => Object.assign(hooks, o);

const TIPO_LABEL = { completa: "Completa", scelta: "Scegli", errore: "Trova la frase corretta", trasforma: "Trasforma", traduci: "Traduci in francese", ordina: "Riordina", abbina: "Abbina", ascolta: "Dettato", suoni: "Ascolta e scegli", scrivi: "Scrittura", lx: "Lessico", cj: "Coniugazione" };
const PERS = ["je", "tu", "il / elle", "nous", "vous", "ils / elles"];

// ---- confusioni tipiche: nota breve, confronto con l'italiano e scheda di teoria ----
const CONFUSIONI = [
  [["du", "le"], "*du café* = **del** caffè (partitivo, una quantità qualsiasi); *le café* = **il** caffè (quello preciso).", "partitivi"],
  [["du", "de"], "*du* = de + le (partitivo); dopo una negazione o una quantità resta solo *de*: *pas de café*.", "partitivi"],
  [["de", "des"], "*des* = dei/delle (plurale); *de* dopo negazione o quantità: *pas de pommes*.", "partitivi"],
  [["de la", "de"], "Dopo una negazione *de la* diventa *de*: *pas de viande*.", "partitivi"],
  [["le", "les"], "*le* = il (suono «e» muta), *les* = i/le (suono «é» chiuso): ascolta la vocale.", "pronuncia"],
  [["le", "la"], "Il genere spesso non coincide con l'italiano: impara ogni nome con il suo articolo.", "partitivi"],
  [["et", "est"], "*et* = **e**, *est* = **è** (verbo être): si pronunciano uguali, decide il senso.", "presente-irregolari"],
  [["a", "à"], "*a* = **ha** (avoir); *à* = **a** (preposizione). Prova a sostituire con *avait*: se funziona, è *a*.", "presente-irregolari"],
  [["ou", "où"], "*ou* = **o/oppure**; *où* = **dove**.", "relativi"],
  [["ce", "se"], "*ce* = questo/ciò; *se* = **si** riflessivo (*il se lève*).", "pronominali"],
  [["son", "sont"], "*son* = **suo**; *sont* = **sono** (ils sont).", "possessivi"],
  [["ces", "ses"], "*ces* = **questi**; *ses* = **suoi/sue**.", "possessivi"],
  [["sa", "ça"], "*sa* = **sua**; *ça* = **ciò, questo**.", "possessivi"],
  [["on", "ont"], "*on* = si/noi; *ont* = **hanno** (ils ont).", "presente-irregolari"],
  [["la", "là"], "*la* = la (articolo o pronome); *là* = **lì**.", "pronuncia"],
  [["qui", "que"], "*qui* = che soggetto (segue il verbo); *que* = che oggetto (segue un soggetto).", "relativi"],
];
const ENDINGS = /(é|ée|és|ées|er|ez|ais|ait|aient|ai)$/;
function confusionNotes(A) {
  const notes = [], seen = new Set();
  for (const t of A.tokens) {
    if (!["parola", "orto"].includes(t.t)) continue;
    const a = stripAccents(t.g.w.toLowerCase()), b = stripAccents(t.e.w.toLowerCase()), ga = t.g.w.toLowerCase(), eb = t.e.w.toLowerCase();
    for (const [pair, txt, tag] of CONFUSIONI) {
      const ok = (pair.includes(ga) && pair.includes(eb) && ga !== eb) || (pair.includes(a) && pair.includes(b) && a !== b);
      if (ok && !seen.has(txt)) { seen.add(txt); notes.push([txt, tag]); }
    }
    const ma = ga.match(ENDINGS), mb = eb.match(ENDINGS);
    if (ma && mb && ga.slice(0, -ma[0].length) === eb.slice(0, -mb[0].length) && !seen.has("end")) {
      seen.add("end");
      notes.push(["Le desinenze *-é, -er, -ez* (e spesso *-ais, -ait*) si pronunciano quasi uguali: non decide l'orecchio ma la grammatica (participio, infinito, persona, tempo).", "passe-compose"]);
    }
  }
  return notes;
}
const marked = (got, exp) => charMarks(got, exp).map((x) => (x.mark ? `<mark>${esc(x.c)}</mark>` : esc(x.c))).join("");
function accMarks(got, exp) {
  const g = [...got.normalize("NFC")], e = [...exp.normalize("NFC")];
  if (g.length !== e.length) return marked(got, exp);
  return e.map((c, i) => (c.toLowerCase() !== (g[i] || "").toLowerCase() ? `<mark class="m-acc">${esc(c)}</mark>` : esc(c))).join("");
}
function analysisHTML(A) {
  const P = (t) => esc(t.e?.pre || ""), Q = (t) => esc(t.e?.post || "");
  const parts = A.tokens.map((t) => {
    if (t.t === "punct") return `<span class="d-punct">${esc(t.e.raw)}</span>`;
    if (t.t === "ok") return `${P(t)}${esc(t.e.w)}${Q(t)}`;
    if (t.t === "acc") return `${P(t)}<span class="d-acc" title="accento">${accMarks(t.g.w, t.e.w)}</span>${Q(t)}`;
    if (t.t === "orto") return `${P(t)}<span class="d-sub" title="ortografia"><s>${esc(t.g.w)}</s><span class="d-arrow">→</span><span class="d-fix">${marked(t.g.w, t.e.w)}</span></span>${Q(t)}`;
    if (t.t === "parola") return `${P(t)}<span class="d-sub word" title="parola diversa"><s>${esc(t.g.w)}</s><span class="d-arrow">→</span><span class="d-fix">${esc(t.e.w)}</span></span>${Q(t)}`;
    if (t.t === "miss") return `${P(t)}<span class="d-miss" title="parola mancante">${esc(t.e.w)}</span>${Q(t)}`;
    return `<span class="d-extra" title="parola in più"><s>${esc(t.g.w)}</s></span>`;
  });
  const c = A.counts, bits = [];
  if (c.orto) bits.push(plural(c.orto, "di ortografia", "di ortografia"));
  if (c.parola) bits.push(plural(c.parola, "parola diversa", "parole diverse"));
  if (c.miss) bits.push(plural(c.miss, "parola mancante", "parole mancanti"));
  if (c.extra) bits.push(plural(c.extra, "parola in più", "parole in più"));
  const sum = A.errors ? `${plural(A.errors, "errore", "errori")} su ${plural(A.words, "parola", "parole")}: ${bits.join(", ")}` : "";
  const accTxt = c.acc ? `${plural(c.acc, "accento da sistemare", "accenti da sistemare")}` : "";
  const notes = confusionNotes(A).map(([txt, tag]) => `<div class="fb-tip">${md(txt)}${C.theory.has(tag) ? `<button class="chip tag" data-tag="${esc(tag)}">${icon("teoria")}<span>${esc(C.theory.get(tag).titolo)}</span></button>` : ""}</div>`).join("");
  return `<p class="analysis" lang="fr">${parts.join(" ")}</p>${sum || accTxt ? `<p class="fb-sum">${esc([sum, accTxt].filter(Boolean).join(" · "))}</p>` : ""}${notes}`;
}

// ---- costruzione dell'«item» da una carta ----
function vocabAnswers(v) {
  const base = v.fr.replace(/\s*\((m|f)\.\)/g, "").trim();
  const full = [base];
  if (base.includes(" / ")) full.push(...base.split(" / ").map((s) => s.trim()));
  const noArt = full.map((s) => s.replace(/^(le |la |l'|les |un |une |des )/, "")).filter((s, i) => s !== full[i]);
  return { full, noArt };
}
export function itemFor(card, opts = {}) {
  if (card.kind === "ex") {
    const e = C.exercises.get(card.ref);
    return { card, tipo: e.tipo, e, tags: e.tag };
  }
  if (card.kind === "lx") {
    const v = C.vocabById.get(card.ref);
    return { card, tipo: "lx", v, tags: [], answers: vocabAnswers(v) };
  }
  const v = C.verbs[card.ref];
  const row = v.t[card.tense];
  const i = opts.person ?? Math.floor(Math.random() * 6);
  return { card, tipo: "cj", verb: card.ref, vv: v, tense: card.tense, i, form: row[i], tags: card.tags };
}

// ---- sessione ----
export function startSession(cards, { title = "Sessione", mode = "srs", newIds = new Set() } = {}) {
  if (!cards.length) { toast("Nessun esercizio disponibile qui"); return; }
  const queue = [];
  for (const c of cards) {
    if (c.kind === "lx" && newIds.has(c.id)) queue.push({ c, phase: "presenta" });
    queue.push({ c, phase: "test", nuova: newIds.has(c.id) });
  }
  // la presentazione delle parole nuove precede il test di qualche posizione
  for (let i = 0; i < queue.length; i++) {
    const q = queue[i];
    if (q.phase === "test" && q.c.kind === "lx" && q.nuova) {
      const pIdx = queue.findIndex((x) => x.phase === "presenta" && x.c === q.c);
      if (pIdx >= 0 && i - pIdx < 3 && queue.length > 4) { queue.splice(i, 1); queue.splice(Math.min(queue.length, pIdx + 4), 0, q); }
    }
  }
  const S = { queue, pos: 0, done: 0, results: [], requeued: new Map(), mode, title, start: Date.now() };
  const el = h(`<div class="player" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header class="player-bar">
      <button class="icon-btn p-close" aria-label="Chiudi la sessione">${icon("chiudi")}</button>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      <span class="p-count"></span>
    </header>
    <main class="player-main"></main>
  </div>`);
  document.body.append(el);
  document.body.classList.add("in-player");
  requestAnimationFrame(() => el.classList.add("open"));
  const close = async (force) => {
    if (!force && S.done > 0 && S.pos < S.queue.length) {
      const ok = await alertBox("Interrompere la sessione?", "Le risposte date finora sono già salvate.", [{ label: "Continua", value: false, style: "bold" }, { label: "Interrompi", value: true, style: "danger" }]);
      if (!ok) return;
    }
    speech.stop();
    el.classList.remove("open");
    document.removeEventListener("keydown", onKey);
    if (active === S) active = null;
    setTimeout(() => { el.remove(); document.body.classList.remove("in-player"); hooks.onEnd(); }, 250);
  };
  S.close = close;
  active = S;
  el.querySelector(".p-close").onclick = () => close();
  const onKey = (e) => {
    if (document.querySelector(".sheet-wrap, .alert-wrap")) return;
    if (e.key === "Escape") { close(); return; }
    S.onKey?.(e);
  };
  document.addEventListener("keydown", onKey);
  S.el = el;
  next(S);
  return S;
}

function setProgress(S) {
  const total = S.queue.length;
  const pct = total ? (S.pos / total) * 100 : 0;
  S.el.querySelector(".progress span").style.width = pct + "%";
  S.el.querySelector(".progress").setAttribute("aria-valuenow", Math.round(pct));
  S.el.querySelector(".p-count").textContent = `${Math.min(S.pos + 1, total)}/${total}`;
}

function next(S) {
  const main = S.el.querySelector(".player-main");
  main.scrollTop = 0;
  if (S.pos >= S.queue.length) return summary(S, main);
  setProgress(S);
  const q = S.queue[S.pos];
  const item = itemFor(q.c);
  item.nuova = q.nuova;
  main.replaceChildren(q.phase === "presenta" ? presentCard(S, item) : exerciseCard(S, item));
  main.querySelector("[autofocus]")?.focus({ preventScroll: true });
}

function advance(S) { S.pos++; next(S); }

function grade(S, item, g, detail) {
  const card = item.card;
  const st = store.get();
  const cur = st.cards[card.id];
  const now = Date.now();
  const due = !cur || cur.due <= now + 3600000;
  if (S.mode === "srs" || due) {
    st.cards[card.id] = srs.review(cur, g, now);
    st.cards[card.id].first = cur?.first || today();
  }
  store.recordAnswer(card.id, item.tags, g, detail);
  S.results.push({ id: card.id, g, item, detail });
  S.done++;
  // ripresentazione nella stessa sessione dopo un errore
  if (g === 1) {
    const n = S.requeued.get(card.id) || 0;
    if (n < 2) { S.requeued.set(card.id, n + 1); S.queue.splice(Math.min(S.queue.length, S.pos + 4), 0, { c: card, phase: "test" }); }
  }
}

// ---- carta di presentazione (parola nuova) ----
function presentCard(S, item) {
  const v = item.v;
  const el = h(`<article class="ex-card">
    <p class="ex-kicker"><span class="badge new">Nuova parola</span> <span>${esc(C.lessonById.get(v.lezione)?.titolo || "")}</span></p>
    <div class="present">
      <div class="present-fr" lang="fr">${esc(v.fr)} ${audioBtn()}</div>
      <div class="present-it">${esc(v.it)}</div>
      ${v.nota ? `<p class="present-note">${mdInline(v.nota)}</p>` : ""}
      <p class="footnote">${esc([v.cat, v.genere === "m" ? "maschile" : v.genere === "f" ? "femminile" : "", "livello " + v.livello + " (stima)"].filter(Boolean).join(" · "))}</p>
    </div>
    <div class="ex-actions"><button class="btn primary wide" autofocus>Ho capito</button></div>
  </article>`);
  el.querySelector(".audio").onclick = () => speech.speak(cleanFr(v.fr));
  speech.speak(cleanFr(v.fr));
  const go = () => { S.pos++; next(S); };
  el.querySelector(".btn.primary").onclick = go;
  S.onKey = (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } };
  return el;
}
const audioBtn = (label = "Ascolta") => speech.supported() ? `<button class="icon-btn audio" aria-label="${label}">${icon("audio")}</button>` : "";

function tagChips(tags) {
  if (!tags?.length) return "";
  return `<div class="chips">${tags.map((t) => `<button class="chip tag" data-tag="${esc(t)}">${icon("teoria")}<span>${esc(C.theory.get(t)?.titolo || t)}</span></button>`).join("")}</div>`;
}
function wireTags(el) {
  el.querySelectorAll(".chip.tag").forEach((b) => (b.onclick = () => hooks.openTheory(b.dataset.tag, { quick: true })));
}

// ---- carta esercizio ----
function exerciseCard(S, item) {
  const { tipo, e } = item;
  const label = TIPO_LABEL[tipo] || tipo;
  const el = h(`<article class="ex-card">
    <p class="ex-kicker"><span>${esc(label)}</span>${item.nuova ? '<span class="badge new">Nuovo</span>' : ""}</p>
    <div class="ex-body"></div>
    <div class="ex-feedback" aria-live="polite"></div>
    <div class="ex-input"></div>
    <div class="ex-actions"></div>
    ${tagChips(item.tags)}
  </article>`);
  wireTags(el);
  const body = el.querySelector(".ex-body"), inp = el.querySelector(".ex-input"), act = el.querySelector(".ex-actions"), fb = el.querySelector(".ex-feedback");
  const ctx = { S, item, el, body, inp, act, fb, attempts: 0 };
  const R = RENDER[tipo] || RENDER.completa;
  R(ctx);
  return el;
}

// input testuale con tastiera accenti
function textInput(ctx, { prefix = "", multiline = false, placeholder = "Scrivi in francese" } = {}) {
  const wrap = h(`<div class="field ${prefix ? "with-prefix" : ""}">
    ${prefix ? `<span class="prefix" lang="fr">${esc(prefix)}</span>` : ""}
    ${multiline ? `<textarea rows="2" lang="fr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${placeholder}" autofocus></textarea>`
      : `<input type="text" lang="fr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${placeholder}" autofocus>`}
  </div>`);
  const field = wrap.querySelector("input,textarea");
  ctx.inp.append(wrap, accentBar(field));
  ctx.field = field;
  return field;
}

function primary(ctx, label, fn) {
  ctx.act.innerHTML = `<button class="btn primary wide">${esc(label)}</button>`;
  const b = ctx.act.firstElementChild;
  b.onclick = fn;
  ctx.S.onKey = (ev) => { if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); fn(); } };
  return b;
}

// feedback dopo la risposta
function showFeedback(ctx, kind, { atteso, dato, frase, spieg, it, analysis, extra } = {}) {
  const { fb, item, S } = ctx;
  const titles = { ok: "Esatto!", acc: "Quasi: attenzione agli accenti", quasi: "Quasi giusto", no: "Non è corretto", hint: "Non ancora" };
  const ico = { ok: "ok", acc: "info", quasi: "info", no: "chiudi", hint: "lampadina" };
  fb.className = "ex-feedback show " + (kind === "quasi" ? "acc" : kind);
  fb.innerHTML = `<div class="fb-head">${icon(ico[kind])}<strong>${titles[kind]}</strong></div>
    ${analysis ? analysisHTML(analysis) : ""}
    ${atteso && kind !== "hint" ? `<p class="fb-answer"><span class="footnote">Risposta corretta</span><span lang="fr">${esc(atteso)}</span>${frase ? audioBtn("Ascolta la frase") : ""}</p>` : ""}
    ${extra || ""}
    ${spieg ? `<div class="fb-expl">${md(spieg)}</div>` : ""}
    ${it ? `<p class="fb-it">${esc(it)}</p>` : ""}`;
  fb.querySelector(".audio")?.addEventListener("click", () => speech.speak(frase));
  wireTags(fb);
  if (frase && kind !== "hint" && speech.available()) speech.speak(frase);
}

function finishActions(ctx, { canOverride = false, g, detail } = {}) {
  const { act, S, item } = ctx;
  act.innerHTML = `<div class="row-actions">
      <button class="btn plain small flag">${icon("bandiera")}<span>Segnala</span></button>
      ${canOverride ? `<button class="btn plain small override">Era giusta</button>` : ""}
    </div>
    <button class="btn primary wide go">Continua</button>`;
  let gg = g;
  act.querySelector(".flag").onclick = () => flagItem(item);
  const ov = act.querySelector(".override");
  if (ov) ov.onclick = () => { gg = 2; ov.disabled = true; ov.textContent = "Segnata come giusta"; ctx.fb.className = "ex-feedback show acc"; };
  const go = () => { grade(S, item, gg, gg === 1 ? detail : null); advance(S); };
  act.querySelector(".go").onclick = go;
  act.querySelector(".go").focus({ preventScroll: true });
  S.onKey = (ev) => { if (ev.key === "Enter" && !ev.isComposing) { ev.preventDefault(); go(); } };
  ctx.inp.querySelectorAll("input,textarea,button").forEach((x) => (x.disabled = true));
}

// valutazione di una risposta scritta con un secondo tentativo dopo il suggerimento
function typedFlow(ctx, answers, { hint, frase, spieg, it, aiutoAuto = true, onArticle, showFull = false, graded = null } = {}) {
  const submit = () => {
    const val = ctx.field.value;
    if (!val.trim()) { ctx.field.focus(); return; }
    let r = check(val, answers);
    if (r.esito === "no" && onArticle) { const r2 = onArticle(val); if (r2) r = r2; }
    const fr = typeof frase === "function" ? frase(r.atteso) : frase;
    const shown = showFull ? frase(val) : val;
    if (showFull) r = { ...r, atteso: fr };
    if (r.esito === "ok") {
      showFeedback(ctx, "ok", { atteso: ctx.attempts ? r.atteso : null, frase: fr, spieg: ctx.attempts ? spieg : "", it });
      return finishActions(ctx, { g: ctx.attempts ? 2 : 3 });
    }
    if (r.esito === "accenti" || r.esito === "articolo") {
      showFeedback(ctx, "acc", { atteso: r.atteso, frase: fr, spieg, it, analysis: r.esito === "accenti" ? analyze(shown, r.atteso) : null, extra: r.esito === "articolo" ? '<p class="fb-note">Ricorda di imparare la parola con il suo articolo.</p>' : "" });
      return finishActions(ctx, { g: 2 });
    }
    const A = analyze(shown, r.atteso);
    if (graded && ["quasi", "acc", "ok"].includes(verdict(A, graded))) {
      showFeedback(ctx, "quasi", { atteso: r.atteso, frase: fr, spieg, it, analysis: A });
      return finishActions(ctx, { g: 2 });
    }
    ctx.attempts++;
    if (ctx.attempts === 1) {
      const auto = aiutoAuto ? autoHint(r.atteso) : "";
      showFeedback(ctx, "hint", { extra: `<p class="fb-hint">${mdInline(hint || auto)}</p>` });
      ctx.field.select();
      return;
    }
    showFeedback(ctx, "no", { atteso: r.atteso, frase: fr, spieg, it, analysis: A });
    finishActions(ctx, { canOverride: true, g: 1, detail: { dato: val, atteso: r.atteso } });
  };
  primary(ctx, "Verifica", submit);
}
function autoHint(atteso) {
  const words = atteso.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
  return `Inizia con «${atteso.slice(0, Math.min(3, Math.ceil(atteso.length / 3)))}…» · ${plural(words.length, "parola", "parole")}`;
}

const blankHTML = (t) => esc(t).replace("___", '<span class="blank">&nbsp;</span>');

const RENDER = {
  completa(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-text" lang="fr">${blankHTML(e.testo)}</p>`;
    const frase = (a) => completaFrase(e.testo, a);
    if (e.opzioni) return choiceFlow(ctx, e.opzioni, e.risposte[0], { spieg: e.spiegazione, it: e.it, frase: frase(e.risposte[0]) });
    textInput(ctx, { placeholder: "Parola mancante" });
    typedFlow(ctx, e.risposte, { hint: e.aiuto, frase, spieg: e.spiegazione, it: e.it });
  },
  scelta(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-text">${mdInline(e.testo)}</p>`;
    choiceFlow(ctx, e.opzioni, e.risposte[0], { spieg: e.spiegazione, it: e.it });
  },
  errore(ctx) { RENDER.scelta(ctx); },
  trasforma(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-instr">${mdInline(e.consegna)}</p><p class="ex-text" lang="fr">${esc(e.testo)} ${audioBtn()}</p>`;
    ctx.body.querySelector(".audio")?.addEventListener("click", () => speech.speak(e.testo));
    textInput(ctx, { multiline: true, placeholder: "Scrivi la frase" });
    typedFlow(ctx, e.risposte, { hint: e.aiuto, frase: (a) => a, spieg: e.spiegazione, it: e.it });
  },
  traduci(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-text it">${esc(e.testo)}</p>`;
    textInput(ctx, { multiline: true, placeholder: "Traduzione in francese" });
    typedFlow(ctx, e.risposte, { hint: e.aiuto, frase: (a) => a, spieg: e.spiegazione, graded: "traduzione" });
  },
  ascolta(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-instr">Ascolta e scrivi la frase.</p>
      <div class="listen"><button class="listen-btn big">${icon("audio")}<span>Ascolta</span></button><button class="listen-btn slow">${icon("audio")}<span>Lento</span></button></div>`;
    if (!speech.available()) ctx.body.insertAdjacentHTML("beforeend", `<p class="fb-note">Il dispositivo non ha una voce francese: ecco il testo da copiare.<br><span lang="fr">${esc(e.testo)}</span></p>`);
    const vz = speech.randomVoice(e.testo); // stessa voce per «Ascolta» e «Lento»; cambia da un dettato all'altro
    ctx.body.querySelector(".big").onclick = () => speech.speak(e.testo, { voice: vz });
    ctx.body.querySelector(".slow").onclick = () => speech.speak(e.testo, { slow: true, voice: vz });
    setTimeout(() => speech.speak(e.testo, { voice: vz }), 300);
    textInput(ctx, { multiline: true, placeholder: "Scrivi quello che senti" });
    const submit = () => {
      const val = ctx.field.value; if (!val.trim()) return;
      const r = check(val, e.risposte);
      const A = analyze(val, e.testo);
      const v = r.esito === "ok" ? "ok" : r.esito === "accenti" ? "acc" : verdict(A, "dettato");
      const k = v === "ok" && r.esito !== "ok" ? "acc" : v;
      showFeedback(ctx, k, { atteso: k === "ok" ? null : e.testo, frase: e.testo, it: e.it, analysis: k === "ok" ? null : A });
      finishActions(ctx, { canOverride: k === "no", g: k === "ok" ? 3 : k === "no" ? 1 : 2, detail: { dato: val, atteso: e.testo } });
    };
    primary(ctx, "Verifica", submit);
  },
  suoni(ctx) {
    const { e } = ctx.item;
    const target = e.opzioni[Math.floor(Math.random() * e.opzioni.length)];
    ctx.body.innerHTML = `<p class="ex-instr">Quale parola senti?</p>
      <div class="listen"><button class="listen-btn big">${icon("orecchio")}<span>Riascolta</span></button><button class="listen-btn slow">${icon("audio")}<span>Lento</span></button></div>`;
    // sempre la voce principale: nelle coppie minime le voci alternative confondono alcune vocali nasali
    const say = () => speech.speak(target);
    ctx.body.querySelector(".big").onclick = say;
    ctx.body.querySelector(".slow").onclick = () => speech.speak(target, { slow: true });
    setTimeout(say, 300);
    if (!speech.available()) ctx.body.insertAdjacentHTML("beforeend", '<p class="fb-note">Questo esercizio richiede una voce francese sul dispositivo (Impostazioni del sistema → Voci).</p>');
    const sig = e.significati || [];
    const pairs = `<p class="fb-heard">Hai sentito: <b lang="fr">${esc(target)}</b></p>
      <div class="pairs">${e.opzioni.map((w, i) => `<div class="pair ${w === target ? "is-target" : ""}"><button class="icon-btn audio" data-say="${esc(w)}" aria-label="Ascolta ${esc(w)}">${icon("audio")}</button><span lang="fr"><b>${esc(w)}</b></span><span class="muted">${esc(sig[i] || "")}</span></div>`).join("")}</div>
      <button class="btn tinted small say-all">${icon("orecchio")}<span>Ascolta tutte, una dopo l'altra</span></button>`;
    choiceFlow(ctx, e.opzioni, target, {
      spieg: e.spiegazione || (e.it ? `Significati: ${e.it}.` : ""), keepOrder: true, extra: pairs,
      after: (fb) => fb.querySelector(".say-all")?.addEventListener("click", () => speech.speakSeq(e.opzioni)),
    });
  },
  ordina(ctx) {
    const { e } = ctx.item;
    const target = e.risposte[0];
    const words = target.split(/\s+/);
    let bank = shuffle(words.map((w, i) => ({ w, i })));
    if (bank.every((x, k) => x.i === k) && words.length > 1) bank = [...bank.slice(1), bank[0]];
    const chosen = [];
    ctx.body.innerHTML = `<p class="ex-text it">${esc(e.it)}</p>
      <div class="order-line" lang="fr" aria-label="La tua frase"></div>
      <div class="order-bank" lang="fr"></div>`;
    const line = ctx.body.querySelector(".order-line"), bk = ctx.body.querySelector(".order-bank");
    const draw = () => {
      line.innerHTML = chosen.map((x, k) => `<button class="word" data-k="${k}">${esc(x.w)}</button>`).join("") || '<span class="placeholder">Tocca le parole nell\'ordine giusto</span>';
      bk.innerHTML = bank.map((x, k) => `<button class="word ${chosen.includes(x) ? "used" : ""}" data-b="${k}" ${chosen.includes(x) ? "disabled" : ""}>${esc(x.w)}</button>`).join("");
    };
    ctx.body.addEventListener("click", (ev) => {
      const b = ev.target.closest(".word"); if (!b || ctx.done) return;
      if (b.dataset.k !== undefined) chosen.splice(+b.dataset.k, 1); else chosen.push(bank[+b.dataset.b]);
      draw();
    });
    draw();
    const submit = () => {
      if (!chosen.length) return;
      const val = chosen.map((x) => x.w).join(" ");
      const r = check(val, e.risposte);
      if (r.esito !== "no") { ctx.done = true; showFeedback(ctx, "ok", { frase: target, spieg: ctx.attempts ? e.spiegazione : "" }); return finishActions(ctx, { g: ctx.attempts ? 2 : 3 }); }
      ctx.attempts++;
      if (ctx.attempts === 1) { chosen.length = 0; draw(); showFeedback(ctx, "hint", { extra: `<p class="fb-hint">La frase inizia con «${esc(words[0])}». Riprova.</p>` }); return; }
      ctx.done = true;
      showFeedback(ctx, "no", { atteso: target, frase: target, spieg: e.spiegazione });
      finishActions(ctx, { g: 1, detail: { dato: val, atteso: target } });
    };
    primary(ctx, "Verifica", submit);
  },
  abbina(ctx) {
    const { e } = ctx.item;
    const left = shuffle(e.coppie.map((c, i) => ({ t: c[0], i }))), right = shuffle(e.coppie.map((c, i) => ({ t: c[1], i })));
    let sel = null, errors = 0, matched = 0;
    ctx.body.innerHTML = `<p class="ex-instr">${esc(e.consegna || "Abbina le coppie.")}</p>
      <div class="match"><div class="col">${left.map((x) => `<button class="m-item" lang="fr" data-side="l" data-i="${x.i}">${esc(x.t)}</button>`).join("")}</div>
      <div class="col">${right.map((x) => `<button class="m-item" data-side="r" data-i="${x.i}">${esc(x.t)}</button>`).join("")}</div></div>`;
    ctx.body.addEventListener("click", (ev) => {
      const b = ev.target.closest(".m-item"); if (!b || b.classList.contains("done")) return;
      if (b.dataset.side === "l" && speech.available()) speech.speak(b.textContent);
      if (!sel || sel.dataset.side === b.dataset.side) { ctx.body.querySelectorAll(".m-item.sel").forEach((x) => x.classList.remove("sel")); sel = b; b.classList.add("sel"); return; }
      if (sel.dataset.i === b.dataset.i) {
        sel.classList.remove("sel"); sel.classList.add("done"); b.classList.add("done"); sel.disabled = b.disabled = true; matched++;
        if (matched === e.coppie.length) {
          const g = errors === 0 ? 3 : errors === 1 ? 2 : 1;
          showFeedback(ctx, g === 3 ? "ok" : g === 2 ? "acc" : "no", { extra: errors ? `<p class="fb-note">${plural(errors, "errore", "errori")} durante l'abbinamento.</p>` : "" });
          if (g === 2) ctx.fb.querySelector("strong").textContent = "Completato con un errore";
          if (g === 1) ctx.fb.querySelector("strong").textContent = "Completato, ma con diversi errori";
          finishActions(ctx, { g, detail: { dato: `${errors} errori`, atteso: e.coppie.map((c) => c.join(" = ")).join("; ") } });
        }
      } else {
        errors++;
        const a = sel; [a, b].forEach((x) => x.classList.add("wrong"));
        setTimeout(() => [a, b].forEach((x) => x.classList.remove("wrong", "sel")), 450);
      }
      sel = null;
    });
    ctx.act.innerHTML = "";
    ctx.S.onKey = null;
  },
  scrivi(ctx) {
    const { e } = ctx.item;
    ctx.body.innerHTML = `<p class="ex-text">${mdInline(e.consegna)}</p>${e.spunti?.length ? `<ul class="hints">${e.spunti.map((s) => `<li>${mdInline(s)}</li>`).join("")}</ul>` : ""}`;
    const f = textInput(ctx, { multiline: true, placeholder: "Scrivi qui il tuo testo in francese" });
    f.rows = 8;
    const count = h('<p class="footnote count">0 parole</p>');
    ctx.inp.append(count);
    f.addEventListener("input", () => (count.textContent = plural(f.value.trim().split(/\s+/).filter(Boolean).length, "parola", "parole")));
    ctx.act.innerHTML = `<button class="btn primary wide">${icon("copia")}<span>Copia per la correzione con Claude</span></button>
      <p class="footnote center">Incolla il testo in una chat del progetto «francese»: Claude lo correggerà spiegando gli errori rispetto all'italiano.</p>
      <button class="btn plain wide skip">Fatto, continua</button>`;
    ctx.act.querySelector(".primary").onclick = () => {
      if (!f.value.trim()) { f.focus(); return; }
      const topics = e.tag.map((t) => C.theory.get(t)?.titolo || t).join(", ");
      copyText(`Correggi questo mio testo in francese (livello A2).\nConsegna: ${e.consegna}\nArgomenti su cui mi sto esercitando: ${topics}\n\nTesto:\n${f.value.trim()}\n\nPer favore: 1) riscrivi il testo corretto; 2) elenca gli errori uno per uno con una spiegazione breve in italiano, confrontando con l'italiano; 3) indica per ogni errore l'argomento di grammatica.`);
    };
    ctx.act.querySelector(".skip").onclick = () => { store.recordAnswer("ex:" + e.id, e.tag, 3); ctx.S.results.push({ id: "ex:" + e.id, g: 3, item: ctx.item }); ctx.S.done++; advance(ctx.S); };
    ctx.S.onKey = null;
  },
  lx(ctx) {
    const v = ctx.item.v, ans = ctx.item.answers;
    ctx.body.innerHTML = `<p class="ex-instr">Come si dice in francese?</p><p class="ex-text it">${esc(v.it)}</p>${v.genere ? `<p class="footnote">${v.genere === "m" ? "maschile" : "femminile"}</p>` : ""}`;
    textInput(ctx, { placeholder: v.cat === "nome" ? "Con l'articolo" : "In francese" });
    typedFlow(ctx, ans.full, {
      frase: () => cleanFr(v.fr), spieg: v.nota || "",
      onArticle: (val) => { const r = check(val, ans.noArt); return r.esito !== "no" ? { esito: "articolo", atteso: ans.full[0] } : null; },
    });
  },
  cj(ctx) {
    const { vv, verb, tense, i, form } = ctx.item;
    const tname = C.tenses[tense]?.nome || tense;
    ctx.body.innerHTML = `<p class="ex-instr">Coniuga il verbo</p>
      <p class="ex-text"><span lang="fr" class="verb">${esc(verb)}</span> <span class="muted">(${esc(vv.it)})</span></p>
      <p class="conj-meta"><span class="pill">${esc(tname)}</span><span class="pill">${esc(PERS[i])}</span></p>`;
    textInput(ctx, { prefix: form.s, placeholder: "forma del verbo" });
    const answers = [form.f, ...(form.alt || [])];
    const subj = (a) => subjForm(form.s, a);
    typedFlow(ctx, answers, { frase: subj, showFull: true, spieg: tense === "pc" ? `Ausiliare: **${vv.aux}** · participio: *${vv.pp}*` : "", aiutoAuto: true });
  },
};

function choiceFlow(ctx, options, correct, { spieg, it, frase, keepOrder = false, extra = "", after } = {}) {
  const opts = keepOrder ? options : shuffle(options);
  const list = h(`<div class="choices" role="list">${opts.map((o, k) => `<button class="choice" role="listitem" data-v="${esc(o)}"><span class="key">${k + 1}</span><span class="txt">${mdInline(o)}</span></button>`).join("")}</div>`);
  ctx.inp.append(list);
  const pickIt = (b) => {
    if (ctx.done) return; ctx.done = true;
    const ok = b.dataset.v === correct;
    list.querySelectorAll(".choice").forEach((x) => { x.disabled = true; if (x.dataset.v === correct) x.classList.add("right"); });
    if (!ok) b.classList.add("wrong");
    showFeedback(ctx, ok ? "ok" : "no", { atteso: extra ? null : ok ? null : correct, frase, spieg, it, extra });
    after?.(ctx.fb);
    finishActions(ctx, { g: ok ? 3 : 1, detail: { dato: b.dataset.v, atteso: correct } });
  };
  list.addEventListener("click", (ev) => { const b = ev.target.closest(".choice"); if (b) pickIt(b); });
  ctx.act.innerHTML = "";
  ctx.S.onKey = (ev) => { const n = +ev.key; if (n >= 1 && n <= opts.length) pickIt(list.children[n - 1]); };
}

// ---- segnalazione di un problema nel contenuto ----
export function flagItem(item) {
  const id = item.card?.id || item.id;
  const s = sheet({ title: "Segnala un problema", body: `<div class="pad">
    <p class="footnote">La segnalazione resta sul dispositivo. Da Progressi → Segnalazioni puoi copiarle tutte e incollarle in Claude per correggere il modulo.</p>
    <p class="footnote">Esercizio: <code>${esc(id)}</code></p>
    <textarea class="flag-text" rows="4" placeholder="Es.: anche «…» dovrebbe essere accettata"></textarea>
    <button class="btn primary wide">Salva segnalazione</button></div>` });
  const ta = s.body.querySelector("textarea");
  ta.focus();
  s.body.querySelector(".btn").onclick = () => {
    if (!ta.value.trim()) { ta.focus(); return; }
    store.get().flags.unshift({ id, ts: Date.now(), testo: ta.value.trim() });
    store.save(); s.close(); toast("Segnalazione salvata");
  };
}

// ---- riepilogo ----
function summary(S, main) {
  setProgress(S);
  S.el.querySelector(".progress span").style.width = "100%";
  S.el.querySelector(".p-count").textContent = "";
  const graded = S.results.filter((r) => r.item.tipo !== "scrivi");
  const ok = graded.filter((r) => r.g >= 3).length, hard = graded.filter((r) => r.g === 2).length, wrong = graded.filter((r) => r.g === 1).length;
  const mins = Math.max(1, Math.round((Date.now() - S.start) / 60000));
  const errTags = new Map();
  for (const r of graded) if (r.g === 1) for (const t of r.item.tags || []) errTags.set(t, (errTags.get(t) || 0) + 1);
  const el = h(`<article class="ex-card summary">
    <div class="sum-hero">${icon("ok", "big")}<h2>Sessione completata</h2><p class="muted">${esc(S.title)} · ${plural(mins, "minuto", "minuti")}</p></div>
    <div class="stats3"><div><b>${ok}</b><span>giuste</span></div><div><b>${hard}</b><span>incerte</span></div><div><b>${wrong}</b><span>da rivedere</span></div></div>
    ${errTags.size ? `<h3 class="sec">Argomenti da ripassare</h3><div class="group">${[...errTags].sort((a, b) => b[1] - a[1]).map(([t, n]) => `<button class="cell" data-tag="${esc(t)}"><span class="cell-main">${esc(C.theory.get(t)?.titolo || t)}</span><span class="cell-detail">${plural(n, "errore", "errori")}</span>${icon("chevron", "chev")}</button>`).join("")}</div>` : ""}
    <div class="ex-actions"><button class="btn primary wide">Fine</button></div>
  </article>`);
  el.querySelectorAll(".cell[data-tag]").forEach((b) => (b.onclick = () => hooks.openTheory(b.dataset.tag, { quick: true })));
  el.querySelector(".btn.primary").onclick = () => S.close(true);
  S.onKey = (e) => { if (e.key === "Enter") S.close(true); };
  main.replaceChildren(el);
}
