// Le schermate: Oggi, Teoria, Esercizi, Lessico, Progressi, Impostazioni, Ricerca.
import { h, esc, md, mdInline, shuffle, today, relDays, plural, searchKey } from "./util.js";
import { icon, sheet, segmented, toast, alertBox, copyText, ring } from "./ui.js";
import { C, search, cardAvailable, theoryOpen, needsReading, mastery, lessonLabel, dizionari, occorrenze } from "./content.js";
import * as store from "./store.js";
import * as speech from "./speech.js";
import { startSession } from "./player.js";
import { stato } from "./srs.js";

const view = () => document.getElementById("view");
const S = () => store.get();
const audioBtn = (text, label = "Ascolta") => speech.supported() ? `<button class="icon-btn audio" data-say="${esc(text)}" aria-label="${label}">${icon("audio")}</button>` : "";
import { cleanFr, subjForm } from "./testi.js";
const lessonTitle = (id) => C.lessonById.get(id)?.titolo || "";
const exSource = (e) => (e.lezione ? lessonTitle(e.lezione) : C.theory.get(e.tag[0])?.titolo || "");
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-say]");
  if (b) { e.stopPropagation(); speech.speak(b.dataset.say); }
});

function page(title, { actions = "", back = null, subtitle = "" } = {}) {
  const el = h(`<div class="page">
    <header class="navbar">
      <div class="nav-left">${back ? `<button class="back-btn" data-back="${esc(back.href)}">${icon("chevron", "flip")}<span>${esc(back.label)}</span></button>` : ""}</div>
      <div class="nav-title">${esc(title)}</div>
      <div class="nav-right">${actions}<button class="icon-btn nav-search" aria-label="Cerca">${icon("cerca")}</button></div>
    </header>
    <div class="page-head"><h1 class="large-title">${esc(title)}</h1>${subtitle ? `<p class="subtitle">${subtitle}</p>` : ""}</div>
    <div class="page-body"></div>
  </div>`);
  el.querySelector(".nav-search").onclick = openSearch;
  el.querySelector(".back-btn")?.addEventListener("click", (e) => {
    const href = e.currentTarget.dataset.back;
    if (window.__prevHash === href) history.back();
    else location.hash = href;
  });
  view().replaceChildren(el);
  return el.querySelector(".page-body");
}

// ===================== OGGI =====================
function dailyCards() {
  const st = S(), now = Date.now(), d = today();
  const avail = C.cards.filter(cardAvailable);
  const due = avail.filter((c) => st.cards[c.id] && st.cards[c.id].due <= now).sort((a, b) => st.cards[a.id].due - st.cards[b.id].due);
  const introduced = Object.values(st.cards).filter((c) => c.first === d).length;
  const newLeft = Math.max(0, st.settings.nuove - introduced);
  const pool = avail.filter((c) => !st.cards[c.id]);
  // varietà: alterna lessico, esercizi e coniugazioni nell'ordine delle lezioni
  const byKind = { lx: [], ex: [], cj: [] };
  for (const c of pool) byKind[c.kind].push(c);
  const fresh = [];
  const pattern = ["lx", "ex", "lx", "ex", "cj"];
  for (let k = 0; fresh.length < newLeft && k < 500; k++) {
    const kind = pattern[k % pattern.length];
    if (byKind[kind].length) fresh.push(byKind[kind].shift());
    if (!byKind.lx.length && !byKind.ex.length && !byKind.cj.length) break;
  }
  return { due, fresh, poolSize: pool.length };
}
function startDaily() {
  const st = S();
  const { due, fresh } = dailyCards();
  const max = st.settings.sessione;
  const d = due.slice(0, max);
  const f = fresh.slice(0, Math.max(0, max - d.length));
  const cards = shuffle([...d, ...f]);
  startSession(cards, { title: "Ripasso di oggi", mode: "srs", newIds: new Set(f.map((c) => c.id)) });
}
function weakCards(n = 15) {
  const st = S();
  const ids = [...new Set(st.errors.map((e) => e.id))].filter((id) => C.cardById.has(id));
  const weakTopics = Object.entries(st.topics).filter(([, s]) => s.n >= 3).sort((a, b) => a[1].ema - b[1].ema).slice(0, 3).map(([t]) => t);
  for (const t of weakTopics) for (const id of C.byTag.get(t) || []) if (C.exercises.get(id).tipo !== "scrivi") ids.push("ex:" + id);
  return shuffle([...new Set(ids)]).slice(0, n).map((id) => C.cardById.get(id)).filter(Boolean);
}

export function renderOggi() {
  const st = S(), d = today();
  const dateStr = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const body = page("Oggi", { subtitle: esc(dateStr.charAt(0).toUpperCase() + dateStr.slice(1)) });
  const { due, fresh } = dailyCards();
  const nToday = st.history[d] || 0, goal = st.settings.obiettivo;
  const streak = store.streakNow();
  const sess = Math.min(st.settings.sessione, due.length + fresh.length);
  const newMods = C.lessons.filter((m) => !st.seenModules.includes(m.id));
  const firstRun = Object.keys(st.cards).length === 0;
  const unread = [...C.theory.values()].filter((t) => needsReading(t.id)).sort((a, b) => b.usataIn.length - a.usataIn.length);
  const weak = weakCards(50).length;

  body.append(h(`<section class="hero card">
    <div class="hero-ring">${ring(nToday / goal, 88, 9)}<div class="hero-ring-label"><b>${nToday}</b><span>/${goal}</span></div></div>
    <div class="hero-text">
      <p class="hero-line">${icon("fiamma", "flame")}<b>${plural(streak, "giorno", "giorni")}</b> di fila</p>
      <p class="muted">${sess ? `${plural(Math.min(due.length, st.settings.sessione), "ripasso", "ripassi")} e ${plural(Math.min(fresh.length, Math.max(0, st.settings.sessione - due.length)), "novità", "novità")} in programma` : "Nessun ripasso in programma: ottimo lavoro!"}${st.streak.jolly > 0 ? '<br><span class="footnote">1 jolly a settimana: salti un giorno senza perdere la serie.</span>' : ""}</p>
    </div>
    <button class="btn primary wide start" ${sess ? "" : "disabled"}>${sess ? `Inizia (${sess})` : "Tutto fatto per oggi"}</button>
  </section>`));
  body.querySelector(".start").onclick = startDaily;

  if (firstRun) body.append(h(`<section class="card note-card">${icon("info")}<div><b>Benvenuto!</b><p>Ogni giorno l'app ti propone i ripassi in scadenza e qualche elemento nuovo, nell'ordine delle tue lezioni. Gli argomenti di grammatica non spiegati a lezione entrano nel ripasso dopo che hai letto la loro scheda.</p></div></section>`));

  if (newMods.length && !firstRun) {
    const c = h(`<section class="card news"><h3>${icon("lampo")} Novità</h3><p>${plural(newMods.length, "lezione aggiunta", "lezioni aggiunte")}: ${newMods.map((m) => `<b>${esc(m.titolo)}</b>`).join(", ")}.</p><button class="btn tinted">Apri la lezione</button></section>`);
    c.querySelector("button").onclick = () => { st.seenModules = C.lessons.map((m) => m.id); store.save(); location.hash = "#lezione/" + newMods[0].id; };
    body.append(c);
  } else if (firstRun) { st.seenModules = C.lessons.map((m) => m.id); store.save(); }

  if (unread.length) {
    const t = unread[0];
    const c = h(`<h2 class="sec">Da studiare</h2>`);
    const g = h(`<div class="group"><button class="cell tall"><span class="cell-icon tint-orange">${icon("teoria")}</span><span class="cell-main"><span>${esc(t.titolo)}</span><span class="cell-sub">${esc(t.sommario)}</span></span>${icon("chevron", "chev")}</button></div>`);
    g.querySelector(".cell").onclick = () => (location.hash = "#teoria/" + t.id);
    body.append(c, g, h(`<p class="footnote pad-x">${plural(unread.length, "scheda non ancora letta", "schede non ancora lette")}: i loro esercizi entrano nel ripasso dopo la lettura.</p>`));
  }

  body.append(h(`<h2 class="sec">Allenamento libero</h2>`));
  const tiles = h(`<div class="tiles">
    <button class="tile" data-a="weak"><span class="tile-ic tint-red">${icon("lampo")}</span><b>Punti deboli</b><span>${weak ? plural(weak, "esercizio", "esercizi") : "Ancora nessun errore"}</span></button>
    <button class="tile" data-a="listen"><span class="tile-ic tint-indigo">${icon("orecchio")}</span><b>Ascolto</b><span>Dettati e suoni</span></button>
    <button class="tile" data-a="verbs"><span class="tile-ic tint-green">${icon("ricomincia")}</span><b>Verbi</b><span>Coniugazioni miste</span></button>
    <button class="tile" data-a="write"><span class="tile-ic tint-orange">${icon("matita")}</span><b>Scrittura</b><span>Con correzione di Claude</span></button>
  </div>`);
  tiles.addEventListener("click", (e) => { const b = e.target.closest(".tile"); if (b) quick(b.dataset.a); });
  body.append(tiles);
}

export function quick(a) {
  if (a === "weak") { const c = weakCards(); if (!c.length) return toast("Ancora nessun errore da ripassare"); startSession(c, { title: "Punti deboli", mode: "pratica" }); }
  if (a === "listen") startSession(shuffle(C.cards.filter((c) => c.kind === "ex" && ["ascolta", "suoni"].includes(C.exercises.get(c.ref).tipo))).slice(0, 10), { title: "Ascolto", mode: "pratica" });
  if (a === "verbs") startSession(shuffle(C.cards.filter((c) => c.kind === "cj" && theoryOpen(c.tags[0]))).slice(0, 15), { title: "Verbi", mode: "pratica" });
  if (a === "write") pickWriting();
  if (a === "mix") startSession(shuffle(C.cards.filter((c) => c.kind === "ex")).slice(0, 12), { title: "Sessione mista", mode: "pratica" });
}
function pickWriting() {
  const items = [...C.exercises.values()].filter((e) => e.tipo === "scrivi");
  const s = sheet({ title: "Scrittura", body: `<p class="footnote pad">Scegli una consegna. Alla fine potrai copiare il testo per farlo correggere da Claude.</p>
    <div class="group inset">${items.map((e) => `<button class="cell tall" data-id="${esc(e.id)}"><span class="cell-main"><span>${esc(e.consegna)}</span><span class="cell-sub">${esc(exSource(e))}</span></span>${icon("chevron", "chev")}</button>`).join("")}</div>` });
  s.body.addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (!b) return; s.close(); startSession([C.cardById.get("ex:" + b.dataset.id) || { id: "ex:" + b.dataset.id, kind: "ex", ref: b.dataset.id, tags: C.exercises.get(b.dataset.id).tag }], { title: "Scrittura", mode: "pratica" }); });
}

// ===================== TEORIA =====================
let theoryMode = "argomenti", theoryQuery = "";
export function renderTeoria() {
  const body = page("Teoria");
  const sb = searchBar("Cerca un argomento", theoryQuery, (q) => { theoryQuery = q; draw(); });
  const seg = segmented([["argomenti", "Argomenti"], ["lezioni", "Lezioni"]], theoryMode, (v) => { theoryMode = v; draw(); });
  const list = h('<div class="theory-list"></div>');
  body.append(sb, h('<div class="seg-wrap"></div>'), list);
  body.querySelector(".seg-wrap").append(seg);
  function draw() {
    const k = searchKey(theoryQuery);
    let html = "";
    if (theoryMode === "argomenti") {
      for (const a of C.areas) {
        const ts = a.schede.filter((t) => !k || searchKey(t.titolo + " " + t.sommario).includes(k));
        if (!ts.length) continue;
        html += `<h2 class="sec mod"><small>${esc(plural(a.schede.length, "scheda", "schede"))}</small>${esc(a.titolo)}</h2><div class="group">` + ts.map((t) => theoryCell(t)).join("") + "</div>";
      }
    } else {
      const ls = C.lessons.filter((l) => !k || searchKey(l.titolo + " " + (l.temi || []).join(" ")).includes(k));
      html = ls.length ? `<div class="group">${ls.map((l) => lessonCell(l)).join("")}</div><p class="footnote pad-x">Le lezioni sono percorsi: raccolgono la grammatica spiegata o usata in classe, gli esercizi e le parole nuove. Grammatica e lessico restano disponibili anche da soli.</p>` : "";
    }
    list.innerHTML = html || `<p class="empty">Nessun risultato.</p>`;
  }
  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-th]"); if (b) { location.hash = "#teoria/" + b.dataset.th; return; }
    const l = e.target.closest("[data-lez]"); if (l) location.hash = "#lezione/" + l.dataset.lez;
  });
  draw();
}
function lessonCell(l) {
  const g = l.grammatica, n = [...C.exercises.values()].filter((e) => e.lezione === l.id).length;
  const bits = [lessonLabel(l.id), plural(g.spiegata.length + (g.usata || []).length, "argomento", "argomenti"), plural(n, "esercizio", "esercizi")];
  return `<button class="cell tall" data-lez="${esc(l.id)}"><span class="cell-main"><span>${esc(l.titolo)}</span><span class="cell-sub">${esc(bits.join(" · "))}</span></span>${icon("chevron", "chev")}</button>`;
}
function theoryCell(t, note = "") {
  const full = C.theory.get(t.id) || t;
  const m = mastery(t.id), read = S().read[t.id];
  const right = needsReading(t.id) ? '<span class="badge orange">Da leggere</span>' : m !== null ? `<span class="pct ${m < 50 ? "low" : m < 80 ? "mid" : "high"}">${m}%</span>` : read ? icon("ok", "read-ok") : "";
  return `<button class="cell tall" data-th="${esc(t.id)}"><span class="cell-main"><span>${esc(full.titolo)}</span><span class="cell-sub">${esc(note || full.sommario)}</span></span>${right}${icon("chevron", "chev")}</button>`;
}

// ===================== LEZIONE =====================
export function renderLezione(id) {
  const l = C.lessonById.get(id);
  if (!l) { location.hash = "#teoria"; return; }
  theoryMode = "lezioni";
  const body = page(l.titolo, { back: { label: "Teoria", href: "#teoria" }, subtitle: esc([lessonLabel(l.id), l.livello].filter(Boolean).join(" · ")) });
  const exs = [...C.exercises.values()].filter((e) => e.lezione === l.id && e.tipo !== "scrivi");
  const words = C.vocab.filter((v) => v.lezione === l.id);
  const g = l.grammatica;
  const el = h(`<div>
    ${l.descrizione ? `<p class="theory-sum">${esc(l.descrizione)}</p>` : ""}
    <div class="theory-actions">
      ${exs.length ? `<button class="btn primary wide ex">${icon("esercizi")}<span>Esercizi della lezione (${exs.length})</span></button>` : ""}
      ${words.length ? `<button class="btn tinted wide words">${icon("lessico")}<span>Ripassa le parole (${words.length})</span></button>` : ""}
    </div>
    ${g.spiegata.length ? `<h2 class="sec">Grammatica spiegata a lezione</h2><div class="group">${g.spiegata.map((t) => C.theory.get(t)).filter(Boolean).map((t) => theoryCell(t)).join("")}</div>` : ""}
    ${(g.usata || []).length ? `<h2 class="sec">Grammatica usata nei testi</h2><p class="footnote pad-x">Argomenti che compaiono nei testi della lezione senza essere spiegati.</p><div class="group">${g.usata.map((u) => typeof u === "string" ? { id: u } : u).filter((u) => C.theory.has(u.id)).map((u) => theoryCell(C.theory.get(u.id), u.esempio ? "«" + u.esempio + "»" : "")).join("")}</div>` : ""}
    ${words.length ? `<h2 class="sec">Parole nuove</h2><div class="group">${words.map((v) => `<div class="cell lex" data-v="${esc(v.id)}" role="button" tabindex="0"><span class="cell-main"><span lang="fr">${esc(v.fr)}</span><span class="cell-sub">${esc(v.it)}</span></span>${audioBtn(cleanFr(v.fr))}</div>`).join("")}</div>` : ""}
    ${l.fonte ? `<p class="footnote pad-x">Materiale: ${esc(l.fonte)}${l.data ? " · " + new Date(l.data).toLocaleDateString("it-IT") : ""}</p>` : ""}
  </div>`);
  body.append(el);
  el.querySelector(".ex")?.addEventListener("click", () => startSession(shuffle(exs.map((x) => C.cardById.get("ex:" + x.id)).filter(Boolean)).slice(0, 15), { title: l.titolo, mode: "pratica" }));
  el.querySelector(".words")?.addEventListener("click", () => startSession(shuffle(words.map((v) => C.cardById.get("lx:" + v.id)).filter(Boolean)).slice(0, 20), { title: "Parole · " + l.titolo, mode: "pratica" }));
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-say]")) return;
    const b = e.target.closest("[data-th]"); if (b) { location.hash = "#teoria/" + b.dataset.th; return; }
    const w = e.target.closest("[data-v]"); if (w) openWord(w.dataset.v);
  });
}

function theoryContent(t, { quick = false } = {}) {
  const st = S();
  const nEx = (C.byTag.get(t.id) || []).length;
  const blocks = t.blocchi.map((b) => {
    if (b.t === "testo") return `<div class="prose">${md(b.md)}</div>`;
    if (b.t === "italiano") return `<aside class="callout it"><p class="callout-h">Confronto con l'italiano</p>${md(b.md)}</aside>`;
    if (b.t === "attenzione") return `<aside class="callout warn"><p class="callout-h">Attenzione</p>${md(b.md)}</aside>`;
    if (b.t === "tabella") return `<div class="table-wrap"><table><thead><tr>${b.intestazioni.map((x) => `<th>${mdInline(x)}</th>`).join("")}</tr></thead><tbody>${b.righe.map((r) => `<tr>${r.map((c, i) => `<td ${i ? 'lang="fr"' : ""}>${mdInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    if (b.t === "esempi") return `<div class="examples">${b.voci.map((v) => `<div class="example"><p lang="fr">${esc(v.fr)} ${audioBtn(v.fr)}</p><p class="muted">${esc(v.it)}</p></div>`).join("")}</div>`;
    return "";
  }).join("");
  const tense = Object.entries(C.tenses).find(([, x]) => x.teoria === t.id);
  const isInt = needsReading(t.id);
  const lez = [...t.spiegataIn.map((x) => [x, "spiegata"]), ...t.usataIn.filter((x) => !t.spiegataIn.includes(x)).map((x) => [x, "usata"])];
  const el = h(`<div class="theory">
    <p class="theory-meta"><span class="pill">${esc(t.areaTitolo)}</span>${t.livello ? `<span class="pill">${esc(t.livello)}</span>` : ""}${mastery(t.id) !== null ? `<span class="pill">Padronanza ${mastery(t.id)}%</span>` : ""}</p>
    ${lez.length ? `<p class="theory-meta lez">${lez.map(([x, k]) => `<a class="pill link" href="#lezione/${esc(x)}" title="${k === "spiegata" ? "Spiegata" : "Usata"} in questa lezione">${k === "spiegata" ? "Spiegata" : "Usata"}: ${esc(lessonLabel(x))}</a>`).join("")}</p>` : ""}
    ${quick ? `<h2 class="theory-title">${esc(t.titolo)}</h2>` : ""}
    <p class="theory-sum">${esc(t.sommario)}</p>
    ${blocks}
    <div class="theory-actions">
      ${nEx ? `<button class="btn primary wide practice">${icon("esercizi")}<span>Esercitati su questo argomento (${nEx})</span></button>` : ""}
      ${tense ? `<button class="btn tinted wide verbs">${icon("ricomincia")}<span>Allena le coniugazioni: ${esc(tense[1].nome)}</span></button>` : ""}
      <button class="btn ${st.read[t.id] ? "plain" : "tinted"} wide mark">${st.read[t.id] ? icon("ok") + "<span>Scheda letta</span>" : `<span>Segna come letta${isInt ? " e aggiungila al ripasso" : ""}</span>`}</button>
    </div>
    ${t.collegate?.length ? `<h3 class="sec">Vedi anche</h3><div class="group">${t.collegate.map((v) => C.theory.get(v)).filter(Boolean).map((v) => theoryCell(v)).join("")}</div>` : ""}
  </div>`);
  el.querySelector(".practice")?.addEventListener("click", () => practiceTopic(t.id));
  el.querySelector(".verbs")?.addEventListener("click", () => startSession(shuffle(C.cards.filter((c) => c.kind === "cj" && c.tense === tense[0])).slice(0, 15), { title: tense[1].nome, mode: "pratica" }));
  el.querySelector(".mark").onclick = (e) => {
    if (st.read[t.id]) delete st.read[t.id]; else st.read[t.id] = Date.now();
    store.save();
    const b = e.currentTarget;
    b.className = `btn ${st.read[t.id] ? "plain" : "tinted"} wide mark`;
    b.innerHTML = st.read[t.id] ? icon("ok") + "<span>Scheda letta</span>" : `<span>Segna come letta${isInt ? " e aggiungila al ripasso" : ""}</span>`;
    if (st.read[t.id]) toast(isInt ? "Gli esercizi entreranno nel ripasso" : "Segnata come letta");
  };
  return el;
}
export function practiceTopic(tag) {
  const cards = (C.byTag.get(tag) || []).map((id) => C.cardById.get("ex:" + id)).filter(Boolean);
  startSession(shuffle(cards).slice(0, 12), { title: C.theory.get(tag)?.titolo || "Esercizi", mode: "pratica" });
}

export function renderTheoryDetail(id) {
  const t = C.theory.get(id);
  if (!t) { location.hash = "#teoria"; return; }
  const body = page(t.titolo, { back: { label: "Teoria", href: "#teoria" } });
  body.append(theoryContent(t));
}
export function openTheory(id, { quick = true } = {}) {
  const t = C.theory.get(id);
  if (!t) return;
  const inPlayer = document.body.classList.contains("in-player");
  const s = sheet({ title: inPlayer ? "Teoria" : t.titolo, large: true, body: theoryContent(t, { quick: true }),
    action: inPlayer ? null : { label: "Apri", run: (close) => { close(); location.hash = "#teoria/" + id; } } });
  if (inPlayer) s.body.querySelectorAll(".practice, .verbs").forEach((b) => b.remove());
  else s.body.querySelectorAll(".practice, .verbs").forEach((b) => b.addEventListener("click", () => s.close(), true));
  s.body.addEventListener("click", (e) => { const b = e.target.closest("[data-th]"); if (b) { s.close(); setTimeout(() => openTheory(b.dataset.th), 300); } });
}

// ===================== ESERCIZI =====================
let exMode = "argomenti";
export function renderEsercizi() {
  const body = page("Esercizi");
  const nEx = [...C.exercises.values()].length;
  body.append(h(`<p class="subtitle-in">${plural(nEx, "esercizio", "esercizi")} su ${plural(C.theory.size, "argomento", "argomenti")}, più ${plural(Object.keys(C.verbs).length, "verbo", "verbi")} da coniugare e ${plural(C.vocab.length, "parola", "parole")}.</p>`));
  const tiles = h(`<div class="tiles">
    <button class="tile" data-a="mix"><span class="tile-ic tint-blue">${icon("lampo")}</span><b>Sessione mista</b><span>12 esercizi a caso</span></button>
    <button class="tile" data-a="weak"><span class="tile-ic tint-red">${icon("bandiera")}</span><b>Punti deboli</b><span>Dagli errori</span></button>
    <button class="tile" data-a="listen"><span class="tile-ic tint-indigo">${icon("orecchio")}</span><b>Ascolto</b><span>Dettati e suoni</span></button>
    <button class="tile" data-a="verbs"><span class="tile-ic tint-green">${icon("ricomincia")}</span><b>Verbi</b><span>Coniugazioni</span></button>
    <button class="tile" data-a="write"><span class="tile-ic tint-orange">${icon("matita")}</span><b>Scrittura</b><span>Testo libero</span></button>
  </div>`);
  tiles.addEventListener("click", (e) => { const b = e.target.closest(".tile"); if (b) quick(b.dataset.a); });
  const seg = segmented([["argomenti", "Argomenti"], ["lezioni", "Lezioni"], ["tipi", "Tipi"]], exMode, (v) => { exMode = v; draw(); });
  const wrap = h('<div class="seg-wrap"></div>'); wrap.append(seg);
  const list = h("<div></div>");
  body.append(tiles, wrap, list);
  function draw() {
    if (exMode === "argomenti") {
      let html = "";
      for (const m of C.areas) {
        const rows = m.schede.filter((t) => (C.byTag.get(t.id) || []).length).map((t) => {
          const n = C.byTag.get(t.id).length, mm = mastery(t.id);
          return `<button class="cell" data-topic="${esc(t.id)}"><span class="cell-main"><span>${esc(t.titolo)}</span><span class="cell-sub">${plural(n, "esercizio", "esercizi")}${!theoryOpen(t.id) ? " · teoria da leggere" : ""}</span></span>${mm !== null ? `<span class="pct ${mm < 50 ? "low" : mm < 80 ? "mid" : "high"}">${mm}%</span>` : ""}<span class="cell-btn" data-th="${esc(t.id)}" role="button" aria-label="Teoria">${icon("teoria")}</span>${icon("play", "chev play")}</button>`;
        }).join("");
        if (rows) html += `<h2 class="sec mod">${esc(m.titolo)}</h2><div class="group">${rows}</div>`;
      }
      list.innerHTML = html;
    } else if (exMode === "lezioni") {
      list.innerHTML = `<div class="group">${C.lessons.map((m) => [m, [...C.exercises.values()].filter((e) => e.lezione === m.id && e.tipo !== "scrivi").length]).filter(([, n]) => n).map(([m, n]) => `<button class="cell" data-mod="${esc(m.id)}"><span class="cell-main"><span>${esc(m.titolo)}</span><span class="cell-sub">${esc(lessonLabel(m.id))} · ${plural(n, "esercizio", "esercizi")}</span></span>${icon("play", "chev play")}</button>`).join("")}</div>`;
    } else {
      const types = {};
      for (const e of C.exercises.values()) types[e.tipo] = (types[e.tipo] || 0) + 1;
      const L = { completa: "Completa la frase", scelta: "Scelta multipla", trasforma: "Trasforma la frase", traduci: "Traduci dall'italiano", ordina: "Riordina le parole", abbina: "Abbina", ascolta: "Dettato", suoni: "Distingui i suoni", scrivi: "Scrittura libera", errore: "Trova l'errore" };
      list.innerHTML = `<div class="group">${Object.entries(types).map(([k, n]) => `<button class="cell" data-type="${esc(k)}"><span class="cell-main"><span>${esc(L[k] || k)}</span><span class="cell-sub">${plural(n, "esercizio", "esercizi")}</span></span>${icon("play", "chev play")}</button>`).join("")}
        <button class="cell" data-type="cj"><span class="cell-main"><span>Coniugazione</span><span class="cell-sub">${plural(C.cards.filter((c) => c.kind === "cj").length, "combinazione", "combinazioni")} verbo e tempo</span></span>${icon("play", "chev play")}</button>
        <button class="cell" data-type="lx"><span class="cell-main"><span>Lessico (italiano → francese)</span><span class="cell-sub">${plural(C.vocab.length, "parola", "parole")}</span></span>${icon("play", "chev play")}</button></div>`;
    }
  }
  list.addEventListener("click", (e) => {
    const th = e.target.closest(".cell-btn[data-th]");
    if (th) { e.stopPropagation(); openTheory(th.dataset.th); return; }
    const b = e.target.closest(".cell"); if (!b) return;
    if (b.dataset.topic) practiceTopic(b.dataset.topic);
    if (b.dataset.mod) { const m = C.lessonById.get(b.dataset.mod); startSession(shuffle([...C.exercises.values()].filter((x) => x.lezione === m.id && x.tipo !== "scrivi").map((x) => C.cardById.get("ex:" + x.id)).filter(Boolean)).slice(0, 15), { title: m.titolo, mode: "pratica" }); }
    if (b.dataset.type) {
      const t = b.dataset.type;
      if (t === "scrivi") return pickWriting();
      const cards = t === "cj" ? C.cards.filter((c) => c.kind === "cj" && theoryOpen(c.tags[0])) : t === "lx" ? C.cards.filter((c) => c.kind === "lx") : C.cards.filter((c) => c.kind === "ex" && C.exercises.get(c.ref).tipo === t);
      startSession(shuffle(cards).slice(0, 12), { title: b.querySelector(".cell-main span").textContent, mode: "pratica" });
    }
  });
  draw();
}

// ===================== LESSICO =====================
let lexMode = "parole", lexQuery = "", lexFilter = "tutte";
function hardWords() {
  const st = S(), n = new Map();
  for (const e of st.errors) if (e.id?.startsWith("lx:")) n.set(e.id.slice(3), (n.get(e.id.slice(3)) || 0) + 1);
  for (const [id, c] of Object.entries(st.cards)) if (id.startsWith("lx:") && (c.lapses || 0) > 0) n.set(id.slice(3), Math.max(n.get(id.slice(3)) || 0, c.lapses));
  return n;
}
export function renderLessico() {
  const body = page("Lessico");
  const sb = searchBar("Cerca in francese o in italiano", lexQuery, (q) => { lexQuery = q; draw(); });
  const seg = segmented([["parole", `Parole (${C.vocab.length})`], ["verbi", `Verbi (${Object.keys(C.verbs).length})`]], lexMode, (v) => { lexMode = v; drawChips(); draw(); });
  const wrap = h('<div class="seg-wrap"></div>'); wrap.append(seg);
  const chips = h('<div class="filter-chips" role="toolbar" aria-label="Filtri"></div>');
  const list = h('<div class="lex-list"></div>');
  body.append(sb, wrap, chips, list);
  function drawChips() {
    const used = new Set(C.vocab.map((v) => v.tema));
    const opts = lexMode === "parole"
      ? [["tutte", "Tutte"], ["temi", "Per tema"], ["difficili", "Difficili"], ["stelle", "★ Preferite"], ...C.temi.filter((t) => used.has(t.id)).map((t) => ["t:" + t.id, t.titolo])]
      : [["tutte", "Tutti"], ["stelle", "★ Preferiti"], ["avoir", "con avoir"], ["être", "con être"]];
    if (!opts.some(([v]) => v === lexFilter)) lexFilter = "tutte";
    chips.innerHTML = opts.map(([v, l]) => `<button class="fchip" aria-pressed="${v === lexFilter}" data-f="${esc(v)}">${esc(l)}</button>`).join("");
  }
  chips.addEventListener("click", (e) => { const b = e.target.closest(".fchip"); if (!b) return; lexFilter = b.dataset.f; drawChips(); draw(); });
  const row = (v, st, extra = "") => {
    const s = stato(st.cards["lx:" + v.id]);
    return `<div class="cell lex" data-v="${esc(v.id)}" role="button" tabindex="0"><span class="dot ${s.replace(/ /g, "-")}" title="${s}"></span><span class="cell-main"><span lang="fr">${esc(v.fr)}${st.stars[v.id] ? ' <span class="star-on">★</span>' : ""}</span><span class="cell-sub">${esc(v.it)}${extra}</span></span>${audioBtn(cleanFr(v.fr))}</div>`;
  };
  function draw() {
    const k = searchKey(lexQuery), st = S();
    if (lexMode === "parole") {
      let items = C.vocab.filter((v) => !k || searchKey(v.fr + " " + v.it).includes(k));
      const sortKey = (v) => searchKey(v.fr.replace(/^(le |la |l'|les |un |une |des |se |s')/, ""));
      items.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
      let html = "";
      if (lexFilter === "difficili") {
        const hw = hardWords();
        items = items.filter((v) => hw.has(v.id)).sort((a, b) => hw.get(b.id) - hw.get(a.id));
        html = items.length ? `<div class="group">${items.map((v) => row(v, st, ` · ${plural(hw.get(v.id), "errore", "errori")}`)).join("")}</div>`
          : `<p class="empty">Ancora nessuna parola sbagliata. Qui compaiono le parole su cui sbagli nel ripasso.</p>`;
        if (items.length) html += `<button class="btn tinted wide mt hard-go">${icon("lampo")}<span>Ripassa le parole difficili</span></button>`;
      } else if (lexFilter === "temi") {
        for (const t of C.temi) {
          const ws = items.filter((v) => v.tema === t.id);
          if (ws.length) html += `<h2 class="sec">${esc(t.titolo)} <small>${ws.length}</small></h2><div class="group">${ws.map((v) => row(v, st)).join("")}</div>`;
        }
      } else {
        if (lexFilter === "stelle") items = items.filter((v) => st.stars[v.id]);
        else if (lexFilter.startsWith("t:")) items = items.filter((v) => v.tema === lexFilter.slice(2));
        let letter = "";
        for (const v of items) {
          const L = sortKey(v)[0]?.toUpperCase() || "#";
          if (L !== letter) { if (letter) html += "</div>"; html += `<h2 class="sec letter">${L}</h2><div class="group">`; letter = L; }
          html += row(v, st);
        }
        if (html) html += "</div>";
      }
      list.innerHTML = (html || `<p class="empty">Nessuna parola trovata.</p>`) + `<p class="footnote pad-x">${plural(items.length, "parola", "parole")}.</p>`;
      list.querySelector(".hard-go")?.addEventListener("click", () => startSession(items.slice(0, 20).map((v) => C.cardById.get("lx:" + v.id)).filter(Boolean), { title: "Parole difficili", mode: "pratica" }));
    } else {
      let items = Object.entries(C.verbs).filter(([inf, v]) => !k || searchKey(inf + " " + v.it + " " + Object.values(v.t).flat().map((x) => x.f).join(" ")).includes(k));
      if (lexFilter === "stelle") items = items.filter(([inf]) => st.stars["verbo:" + inf]);
      if (lexFilter === "avoir" || lexFilter === "être") items = items.filter(([, v]) => v.aux === lexFilter);
      items.sort((a, b) => searchKey(a[0].replace(/^(se |s')/, "")).localeCompare(searchKey(b[0].replace(/^(se |s')/, ""))));
      list.innerHTML = items.length ? `<div class="group">${items.map(([inf, v]) => `<div class="cell lex" data-verb="${esc(inf)}" role="button" tabindex="0"><span class="cell-main"><span lang="fr">${esc(inf)}</span><span class="cell-sub">${esc(v.it)}</span></span><span class="pill small">${esc(v.aux)}</span>${icon("chevron", "chev")}</div>`).join("")}</div>` : `<p class="empty">Nessun verbo trovato.</p>`;
    }
  }
  const openRow = (e) => {
    if (e.target.closest("[data-say]")) return;
    const r = e.target.closest(".cell.lex"); if (!r) return;
    if (r.dataset.v) openWord(r.dataset.v, draw); else openVerb(r.dataset.verb);
  };
  list.addEventListener("click", openRow);
  list.addEventListener("keydown", (e) => { if (e.key === "Enter") openRow(e); });
  drawChips(); draw();
}

const CAT = { nome: "nome", verbo: "verbo", parola: "aggettivo o avverbio", espressione: "espressione" };
export function openWord(id, onChange) {
  const v = C.vocabById.get(id); if (!v) return;
  const st = S(), card = st.cards["lx:" + id];
  const verb = C.verbs[v.fr] || (v.cat === "verbo" ? C.verbs[v.fr.replace(/\s*\(.*?\)/, "")] : null);
  const errs = st.errors.filter((e) => e.id === "lx:" + id).length;
  const occ = occorrenze(v);
  const dz = dizionari(v);
  const gen = v.genere ? (v.genere === "m" ? "maschile" : "femminile") : "";
  const el = h(`<div class="word">
    <div class="word-head"><p class="word-fr" lang="fr">${esc(v.fr)}</p>${audioBtn(cleanFr(v.fr))}</div>
    <p class="word-it">${esc(v.it)}</p>
    <p class="word-cat">${esc([CAT[v.cat] || v.cat, gen].filter(Boolean).join(" · "))}</p>
    ${v.nota ? `<aside class="callout it"><p class="callout-h">Per un italiano</p><p>${mdInline(v.nota)}</p></aside>` : ""}
    ${occ.length ? `<h3 class="sec">Nelle frasi dell'app</h3><div class="examples">${occ.map((o) => `<div class="example"><p lang="fr">${esc(o.fr)} ${audioBtn(o.fr)}</p>${o.it ? `<p class="muted">${esc(o.it)}</p>` : ""}</div>`).join("")}</div>` : ""}
    <h3 class="sec">Approfondisci nel dizionario</h3>
    <div class="group inset">
      <a class="cell" href="${dz.traduzione}" target="_blank" rel="noopener"><span class="cell-icon tint-blue">${icon("libri")}</span><span class="cell-main"><span>Traduzione</span><span class="cell-sub">Larousse francese-italiano</span></span>${icon("chevron", "chev")}</a>
      <a class="cell" href="${dz.definizione}" target="_blank" rel="noopener"><span class="cell-icon tint-indigo">${icon("libri")}</span><span class="cell-main"><span>Definizione in francese</span><span class="cell-sub">Larousse</span></span>${icon("chevron", "chev")}</a>
    </div>
    <h3 class="sec">Il tuo ripasso</h3>
    <div class="group inset">
      <div class="cell"><span class="cell-main">Stato</span><span class="cell-detail">${card ? `${stato(card)} · prossimo ${relDays(card.due)}` : "non ancora introdotta"}</span></div>
      ${errs ? `<div class="cell"><span class="cell-main">Errori</span><span class="cell-detail">${errs}</span></div>` : ""}
    </div>
    <div class="theory-actions">
      <button class="btn primary wide test">${icon("esercizi")}<span>Ripassa ora</span></button>
      ${verb ? `<button class="btn tinted wide conj">${icon("ricomincia")}<span>Coniugazione</span></button>` : ""}
      <button class="btn ${st.stars[id] ? "plain" : "tinted"} wide star">${icon("stella")}<span>${st.stars[id] ? "Togli dai preferiti" : "Aggiungi ai preferiti"}</span></button>
    </div>
    <p class="footnote word-foot">${esc([v.lezione ? lessonLabel(v.lezione) + (lessonTitle(v.lezione) ? " · " + lessonTitle(v.lezione) : "") : "", C.temi.find((t) => t.id === v.tema)?.titolo, v.livello ? "livello " + v.livello + " (stima)" : ""].filter(Boolean).join(" · "))}</p>
  </div>`);
  const s = sheet({ title: "Parola", body: el, large: true });
  el.querySelector(".star").onclick = () => { if (st.stars[id]) delete st.stars[id]; else st.stars[id] = 1; store.save(); s.close(); onChange?.(); toast(st.stars[id] ? "Aggiunta ai preferiti" : "Tolta dai preferiti"); };
  el.querySelector(".conj")?.addEventListener("click", () => { s.close(); setTimeout(() => openVerb(verb === C.verbs[v.fr] ? v.fr : v.fr.replace(/\s*\(.*?\)/, "")), 300); });
  el.querySelector(".test").onclick = () => { s.close(); startSession([C.cardById.get("lx:" + id)], { title: "Lessico", mode: "pratica" }); };
}

export function openVerb(inf) {
  const v = C.verbs[inf]; if (!v) return;
  const st = S();
  let tense = "pres";
  const el = h(`<div class="verb">
    <div class="word-head"><p class="word-fr" lang="fr">${esc(inf)}</p>${audioBtn(inf)}</div>
    <p class="word-it">${esc(v.it)} · ausiliare <b>${esc(v.aux)}</b> · participio <i lang="fr">${esc(v.pp)}</i></p>
    <div class="seg-wrap"></div>
    <div class="conj-table"></div>
    <div class="theory-actions">
      <button class="btn tinted wide th">${icon("teoria")}<span>Teoria del tempo</span></button>
      <button class="btn primary wide train">${icon("esercizi")}<span>Allena questo verbo</span></button>
      <button class="btn plain wide star">${icon("stella")}<span>${st.stars["verbo:" + inf] ? "Togli dai preferiti" : "Aggiungi ai preferiti"}</span></button>
    </div></div>`);
  const tbl = el.querySelector(".conj-table");
  const draw = () => {
    const row = v.t[tense];
    tbl.innerHTML = `<div class="group inset">${row.map((r) => { const full = (r.s.endsWith("'") ? r.s : r.s + " ") + r.f; return `<div class="cell"><span class="cell-main" lang="fr"><span class="muted">${esc(r.s.endsWith("'") ? r.s : r.s + " ")}</span>${esc(r.f)}</span>${audioBtn(full)}</div>`; }).join("")}</div>
      <button class="btn plain small say-all">${icon("audio")}<span>Ascolta tutto</span></button>`;
    tbl.querySelector(".say-all").onclick = () => speech.speakSeq(row.map((r) => subjForm(r.s, r.f)), { gap: 250 });
  };
  el.querySelector(".seg-wrap").append(segmented(Object.entries(C.tenses).map(([k, t]) => [k, { pres: "Presente", imp: "Imparf.", pc: "P. comp.", fut: "Futuro", cond: "Condiz." }[k] || t.nome]), tense, (t) => { tense = t; draw(); }));
  draw();
  const s = sheet({ title: "Verbo", body: el, large: true });
  el.querySelector(".th").onclick = () => { s.close(); setTimeout(() => openTheory(C.tenses[tense].teoria), 300); };
  el.querySelector(".train").onclick = () => { s.close(); startSession(Object.keys(C.tenses).map((t) => C.cardById.get(`cj:${inf}:${t}`)).filter(Boolean).flatMap((c) => [c, c]), { title: inf, mode: "pratica" }); };
  el.querySelector(".star").onclick = (e) => { const k = "verbo:" + inf; if (st.stars[k]) delete st.stars[k]; else st.stars[k] = 1; store.save(); e.currentTarget.querySelector("span").textContent = st.stars[k] ? "Togli dai preferiti" : "Aggiungi ai preferiti"; };
}

// ===================== PROGRESSI =====================
export function renderProgressi() {
  const body = page("Progressi");
  const st = S(), now = Date.now();
  const all = C.cards.length;
  let nuove = 0, appr = 0, mat = 0;
  for (const c of C.cards) { const s = stato(st.cards[c.id]); if (s === "nuova") nuove++; else if (s === "matura") mat++; else appr++; }
  const dueToday = C.cards.filter((c) => st.cards[c.id] && st.cards[c.id].due <= now).length;
  const totAns = Object.values(st.history).reduce((a, b) => a + b, 0);
  // heatmap 12 settimane
  const days = [];
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 83 - ((start.getDay() + 6) % 7) + 6);
  for (let i = 0; i < 84; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push([today(d), st.history[today(d)] || 0, d > new Date()]); }
  const lvl = (n) => (n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4);
  body.append(h(`<section class="stat-grid">
    <div class="card stat"><span class="stat-ic">${icon("fiamma", "flame")}</span><b>${store.streakNow()}</b><span>giorni di fila</span></div>
    <div class="card stat"><b>${st.history[today()] || 0}</b><span>risposte oggi</span></div>
    <div class="card stat"><b>${totAns}</b><span>risposte in tutto</span></div>
    <div class="card stat"><b>${dueToday}</b><span>ripassi in scadenza</span></div>
  </section>`));
  body.append(h(`<section class="card"><h3 class="card-h">Ultime 12 settimane</h3>
    <div class="heat" role="img" aria-label="Attività degli ultimi 84 giorni">${days.map(([d, n, fut]) => `<span class="hc l${fut ? "x" : lvl(n)}" title="${d}: ${n}"></span>`).join("")}</div>
    <div class="heat-legend"><span>meno</span>${[0, 1, 2, 3, 4].map((l) => `<span class="hc l${l}"></span>`).join("")}<span>più</span></div></section>`));
  const bar = (n, cls) => `<span class="seg-bar ${cls}" style="width:${((n / all) * 100).toFixed(2)}%"></span>`;
  body.append(h(`<section class="card"><h3 class="card-h">Elementi di studio</h3>
    <div class="stack-bar">${bar(mat, "mat")}${bar(appr, "appr")}${bar(nuove, "new")}</div>
    <div class="legend"><span><i class="mat"></i>Maturi ${mat}</span><span><i class="appr"></i>In apprendimento ${appr}</span><span><i class="new"></i>Da introdurre ${nuove}</span></div>
    <p class="footnote">«Maturo» = intervallo di ripasso di almeno 21 giorni.</p></section>`));

  const topics = [...C.theory.values()].map((t) => [t, mastery(t.id)]).filter(([, m]) => m !== null).sort((a, b) => a[1] - b[1]);
  body.append(h(`<h2 class="sec">Padronanza per argomento</h2>`));
  if (topics.length) {
    const g = h(`<div class="group">${topics.map(([t, m]) => `<button class="cell" data-th="${esc(t.id)}"><span class="cell-main"><span>${esc(t.titolo)}</span><span class="mbar"><span class="${m < 50 ? "low" : m < 80 ? "mid" : "high"}" style="width:${m}%"></span></span></span><span class="pct ${m < 50 ? "low" : m < 80 ? "mid" : "high"}">${m}%</span>${icon("chevron", "chev")}</button>`).join("")}</div>`);
    g.addEventListener("click", (e) => { const b = e.target.closest("[data-th]"); if (b) { e.preventDefault(); openTheory(b.dataset.th); } });
    body.append(g);
  } else body.append(h(`<p class="empty">Compare dopo almeno 3 risposte per argomento.</p>`));

  body.append(h(`<h2 class="sec">Diario degli errori</h2>`));
  if (st.errors.length) {
    const g = h(`<div class="group">${st.errors.slice(0, 15).map((e) => `<div class="cell tall err"><span class="cell-main"><span lang="fr"><s>${esc(e.dato || "")}</s> → <b>${esc(e.atteso || "")}</b></span><span class="cell-sub">${esc((e.tag || []).map((t) => C.theory.get(t)?.titolo || t).join(", ") || "Lessico")} · ${new Date(e.ts).toLocaleDateString("it-IT")}</span></span></div>`).join("")}</div>`);
    const b = h(`<button class="btn tinted wide mt">${icon("lampo")}<span>Ripassa i punti deboli</span></button>`);
    b.onclick = () => quick("weak");
    body.append(g, b);
  } else body.append(h(`<p class="empty">Nessun errore registrato.</p>`));

  body.append(h(`<h2 class="sec">Altro</h2>`));
  const g2 = h(`<div class="group">
    <button class="cell" data-go="flags"><span class="cell-icon tint-red">${icon("bandiera")}</span><span class="cell-main">Segnalazioni sui contenuti</span><span class="cell-detail">${st.flags.length}</span>${icon("chevron", "chev")}</button>
    <button class="cell" data-go="res"><span class="cell-icon tint-indigo">${icon("libri")}</span><span class="cell-main">Risorse esterne per livello</span>${icon("chevron", "chev")}</button>
    <button class="cell" data-go="set"><span class="cell-icon tint-gray">${icon("impostazioni")}</span><span class="cell-main">Impostazioni e backup</span>${icon("chevron", "chev")}</button>
  </div>`);
  g2.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (!b) return; if (b.dataset.go === "flags") openFlags(); if (b.dataset.go === "res") openResources(); if (b.dataset.go === "set") location.hash = "#impostazioni"; });
  body.append(g2, h(`<p class="footnote pad-x">Contenuti versione ${esc(C.versione)} · ${plural(C.lessons.length, "lezione", "lezioni")} · ${plural(C.theory.size, "scheda", "schede")} di teoria.</p>`));
}

function openFlags() {
  const st = S();
  const text = () => "Segnalazioni dall'app di francese:\n" + st.flags.map((f) => `- [${f.id}] ${f.testo}`).join("\n");
  const s = sheet({ title: "Segnalazioni", body: st.flags.length ? `<p class="footnote pad">Copia l'elenco e incollalo in una chat del progetto «francese»: Claude correggerà i moduli.</p>
    <div class="group inset">${st.flags.map((f) => `<div class="cell tall"><span class="cell-main"><span>${esc(f.testo)}</span><span class="cell-sub"><code>${esc(f.id)}</code> · ${new Date(f.ts).toLocaleDateString("it-IT")}</span></span></div>`).join("")}</div>
    <div class="theory-actions"><button class="btn primary wide copy">${icon("copia")}<span>Copia per Claude</span></button><button class="btn plain wide danger clear">Svuota l'elenco</button></div>` : `<p class="empty">Nessuna segnalazione. Durante gli esercizi usa «Segnala» per annotare risposte da accettare o errori nei contenuti.</p>` });
  s.body.querySelector(".copy")?.addEventListener("click", () => copyText(text()));
  s.body.querySelector(".clear")?.addEventListener("click", async () => { if (await alertBox("Svuotare le segnalazioni?", "Fallo dopo averle inviate a Claude.", [{ label: "Annulla", value: false }, { label: "Svuota", value: true, style: "danger" }])) { st.flags = []; store.save(); s.close(); } });
}
function openResources() {
  sheet({ title: "Risorse esterne", body: `<p class="footnote pad">Materiale autentico organizzato per livello, da usare accanto all'app. Si apre nel browser.</p>
    <div class="group inset">${C.resources.map((r) => `<a class="cell tall" href="${r.url.startsWith("https://") ? esc(r.url) : "#"}" target="_blank" rel="noopener"><span class="cell-main"><span>${esc(r.titolo)}</span><span class="cell-sub">${esc(r.descrizione)} · ${esc(r.livelli.join(", "))}</span></span>${icon("chevron", "chev")}</a>`).join("")}</div>` });
}

// ===================== IMPOSTAZIONI =====================
export function renderImpostazioni() {
  const body = page("Impostazioni", { back: { label: "Progressi", href: "#progressi" } });
  const st = S(), set = st.settings;
  const stepper = (key, label, min, max, step, sub = "") => `<div class="cell"><span class="cell-main"><span>${label}</span>${sub ? `<span class="cell-sub">${sub}</span>` : ""}</span><span class="stepper" data-k="${key}" data-min="${min}" data-max="${max}" data-step="${step}"><button aria-label="Diminuisci">−</button><output>${set[key]}</output><button aria-label="Aumenta">+</button></span></div>`;
  const voices = speech.list();
  const info = speech.audioInfo();
  if (!set.audio) set.audio = "registrato";
  body.append(h(`<div>
    <h2 class="sec">Studio</h2>
    <div class="group">
      ${stepper("nuove", "Elementi nuovi al giorno", 0, 40, 1, "Parole, esercizi e verbi introdotti ogni giorno")}
      ${stepper("sessione", "Lunghezza della sessione", 10, 80, 5, "Numero massimo di elementi per sessione")}
      ${stepper("obiettivo", "Obiettivo giornaliero", 10, 150, 10, "Risposte al giorno per l'anello e la serie")}
    </div>
    <h2 class="sec">Audio</h2>
    <div class="group">
      ${info ? `<div class="cell"><span class="cell-main">Fonte</span><span class="src"></span></div>` : ""}
      <div class="cell"><span class="cell-main">Velocità</span><span class="speed"></span></div>
      <button class="cell try"><span class="cell-main link">Prova l'audio</span></button>
    </div>
    ${info ? `<p class="footnote pad-x">${set.audio === "dispositivo" ? "Ora usi la sintesi vocale del dispositivo." : `Audio registrato con ${esc(info.motore || "Piper")}: voce principale ${esc((info.voci[info.principale] || info.principale).split(" · ")[0])}; nei dettati e nei suoni si alternano tre voci diverse. I testi non registrati usano la voce del dispositivo.`}</p>
    <div class="group mt"><button class="cell dl"><span class="cell-main"><span class="link">Scarica tutto l'audio per l'uso offline</span><span class="cell-sub dl-status">Controllo…</span></span></button></div>` : ""}
    <h2 class="sec">Voce del dispositivo</h2>
    <div class="group">
      ${voices.length ? `<label class="cell"><span class="cell-main">Voce</span><span class="select-wrap"><select class="voice"><option value="" ${!set.voce ? "selected" : ""}>Automatica · ${esc(voices[0].name)}</option>${voices.map((v) => `<option ${v.name === set.voce ? "selected" : ""} value="${esc(v.name)}">${esc(v.name)} · ${esc(v.q)}</option>`).join("")}</select></span></label>`
        : `<div class="cell tall"><span class="cell-main"><span>Nessuna voce francese trovata</span><span class="cell-sub">${info && set.audio !== "dispositivo" ? "Non serve finché usi l’audio registrato." : "Aggiungine una dalle impostazioni del sistema (istruzioni qui sotto)."}</span></span></div>`}
    </div>
    ${(!info || set.audio === "dispositivo") && (!voices.length || speech.bestIsLow()) ? `<aside class="callout warn inset-x"><p class="callout-h">Sulla qualità della voce</p><p>Le app web possono usare solo le voci <b>preinstallate</b> nel sistema: le voci Premium scaricate a parte e quelle di Siri non sono accessibili, per una scelta di Apple. Su iPhone e iPad le voci preinstallate sono di solito migliori che sul Mac.</p><p>Se la voce non ti basta, la soluzione è l'audio registrato con voci di qualità, che stiamo provando.</p></aside>` : ""}
    <h2 class="sec">Aspetto</h2>
    <div class="group"><div class="cell"><span class="cell-main">Tema</span><span class="theme"></span></div></div>
    <h2 class="sec">Dati e backup</h2>
    <div class="group">
      <button class="cell exp"><span class="cell-main link">Esporta i progressi</span></button>
      <label class="cell imp"><span class="cell-main link">Importa i progressi…</span><input type="file" accept="application/json,.json" hidden></label>
      <button class="cell reset"><span class="cell-main danger-text">Azzera tutti i progressi</span></button>
    </div>
    <p class="footnote pad-x">I progressi sono salvati solo su questo dispositivo${store.isMemoryOnly() ? " (attenzione: in questa finestra il salvataggio non è disponibile e i dati si perdono alla chiusura)" : ""}. Per continuare su un altro dispositivo, esporta il file e importalo lì.</p>
  </div>`));
  body.querySelectorAll(".stepper").forEach((sp) => sp.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = sp.dataset.k, step = +sp.dataset.step, dir = b.textContent === "+" ? 1 : -1;
    set[k] = Math.min(+sp.dataset.max, Math.max(+sp.dataset.min, set[k] + dir * step));
    sp.querySelector("output").textContent = set[k]; store.save();
  }));
  body.querySelector(".voice")?.addEventListener("change", (e) => { set.voce = e.target.value; store.save(); speech.speak("Bonjour ! Je suis votre voix française."); });
  body.querySelector(".speed").append(segmented([["0.75", "Lenta"], ["0.9", "Normale"], ["1", "Veloce"]], String(set.velocita), (v) => { set.velocita = +v; store.save(); }));
  body.querySelector(".theme").append(segmented([["auto", "Auto"], ["light", "Chiaro"], ["dark", "Scuro"]], set.tema, (v) => { set.tema = v; store.save(); applyTheme(); }));
  body.querySelector(".try").onclick = () => speech.speak("Bonjour ! Aujourd'hui, il fait beau.");
  if (info) {
    body.querySelector(".src").append(segmented([["registrato", "Registrato"], ["dispositivo", "Dispositivo"]], set.audio, (v) => { set.audio = v; store.save(); renderImpostazioni(); }));
    const st = body.querySelector(".dl-status"), btn = body.querySelector(".dl");
    const mb = (info.byte / 1048576).toFixed(1).replace(".", ",");
    speech.offlineCount().then((n) => { st.textContent = n >= info.file ? `Tutto scaricato (${mb} MB)` : n ? `${n} di ${info.file} file già sul dispositivo · ${mb} MB in tutto` : `${mb} MB, consigliato in Wi-Fi`; });
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await speech.downloadAll((d, t) => { st.textContent = `Scaricamento… ${d} di ${t}`; });
        st.textContent = `Tutto scaricato (${mb} MB)`; toast("Audio disponibile anche offline");
      } catch (e) { st.textContent = String(e.message || e); }
      btn.disabled = false;
    };
  }
  body.querySelector(".exp").onclick = () => {
    const data = store.exportJSON();
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
      a.download = `francese-progressi-${today()}.json`;
      document.body.append(a); a.click(); a.remove();
      toast("File esportato");
    } catch { copyText(data); }
  };
  body.querySelector(".imp input").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const txt = await f.text();
      if (!(await alertBox("Importare i progressi?", "Sostituiranno quelli presenti su questo dispositivo.", [{ label: "Annulla", value: false }, { label: "Importa", value: true, style: "bold" }]))) return;
      store.importJSON(txt); toast("Progressi importati"); location.hash = "#oggi";
    } catch (err) { alertBox("File non valido", String(err.message || err), [{ label: "OK", value: 1 }]); }
  };
  body.querySelector(".reset").onclick = async () => {
    if (await alertBox("Azzerare tutti i progressi?", "L'operazione non si può annullare. Esporta prima un backup se vuoi conservarli.", [{ label: "Annulla", value: false, style: "bold" }, { label: "Azzera", value: true, style: "danger" }])) { store.reset(); toast("Progressi azzerati"); location.hash = "#oggi"; }
  };
}
export function applyTheme() {
  const t = S().settings.tema;
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = t;
}

// ===================== RICERCA =====================
function searchBar(ph, value, onInput) {
  const el = h(`<div class="searchbar">${icon("cerca")}<input type="search" placeholder="${esc(ph)}" value="${esc(value)}" autocomplete="off" spellcheck="false" aria-label="${esc(ph)}"></div>`);
  let t;
  el.querySelector("input").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => onInput(e.target.value), 80); });
  return el;
}
export function openSearch() {
  const s = sheet({ title: "Cerca", large: true, body: `<div class="search-sheet"></div>` });
  const host = s.body.querySelector(".search-sheet");
  const res = h('<div class="search-results"><p class="footnote pad">Cerca in teoria, lezioni, lessico, verbi ed esercizi. Gli accenti non servono: «eleve» trova «élève».</p></div>');
  const sb = searchBar("Teoria, parole, verbi…", "", (q) => draw(q));
  host.append(sb, res);
  setTimeout(() => sb.querySelector("input").focus(), 120);
  const LBL = { teoria: "Teoria", lezione: "Lezioni", lessico: "Lessico", verbo: "Verbi", esercizio: "Esercizi" };
  function draw(q) {
    const r = search(q);
    if (!q.trim()) { res.innerHTML = '<p class="footnote pad">Cerca in teoria, lessico, verbi ed esercizi.</p>'; return; }
    if (!r.length) { res.innerHTML = `<p class="empty">Nessun risultato per «${esc(q)}».</p>`; return; }
    const groups = {};
    for (const x of r) (groups[x.tipo] ||= []).push(x);
    res.innerHTML = ["teoria", "lezione", "lessico", "verbo", "esercizio"].filter((k) => groups[k]).map((k) => `<h3 class="sec">${LBL[k]}</h3><div class="group inset">${groups[k].slice(0, k === "esercizio" ? 6 : 10).map((x) => `<button class="cell tall" data-t="${k}" data-id="${esc(x.id)}"><span class="cell-main"><span ${k !== "teoria" ? 'lang="fr"' : ""}>${esc(x.titolo)}</span><span class="cell-sub">${esc(x.sotto)}</span></span>${icon("chevron", "chev")}</button>`).join("")}</div>`).join("");
  }
  res.addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]"); if (!b) return;
    const { t, id } = b.dataset;
    s.close();
    setTimeout(() => {
      if (t === "teoria") location.hash = "#teoria/" + id;
      if (t === "lezione") location.hash = "#lezione/" + id;
      if (t === "lessico") openWord(id);
      if (t === "verbo") openVerb(id);
      if (t === "esercizio") startSession([C.cardById.get("ex:" + id) || { id: "ex:" + id, kind: "ex", ref: id, tags: C.exercises.get(id).tag }], { title: "Esercizio", mode: "pratica" });
    }, 280);
  });
}
