// Avvio dell'app: carica i contenuti, gestisce la navigazione e registra il service worker per l'uso offline.
import * as store from "./store.js";
import { loadAll, C } from "./content.js";
import { setHooks, closeActive } from "./player.js";
import { icon, closeTopSheet, toast } from "./ui.js";
import * as V from "./views.js";
import * as speech from "./speech.js";

const TABS = [
  ["oggi", "Oggi", "oggi"],
  ["teoria", "Teoria", "teoria"],
  ["esercizi", "Esercizi", "esercizi"],
  ["lessico", "Lessico", "lessico"],
  ["progressi", "Progressi", "progressi"],
];

function shell() {
  const nav = TABS.map(([id, label, ic]) => `<a href="#${id}" class="tab" data-tab="${id}">${icon(ic)}<span>${label}</span></a>`).join("");
  document.getElementById("tabbar").innerHTML = nav;
  document.getElementById("sidebar").innerHTML = `<div class="side-brand"><img class="app-icon" src="icons/icon-192.png" alt="" aria-hidden="true"><div><b>Croissant</b><span>Mon cours de français</span></div></div>
    <button class="side-search">${icon("cerca")}<span>Cerca</span><kbd>/</kbd></button>
    <nav class="side-nav">${nav}</nav>`;
  document.querySelector(".side-search").onclick = V.openSearch;
}

let current = "";
function route() {
  if (closeActive()) return;
  const raw = location.hash.slice(1) || "oggi";
  const [section, arg] = raw.split("/");
  window.__prevHash = current ? "#" + current : "";
  current = raw;
  const tab = section === "impostazioni" ? "progressi" : section === "lezione" ? "teoria" : section;
  document.querySelectorAll("[data-tab]").forEach((a) => a.setAttribute("aria-current", a.dataset.tab === tab ? "page" : "false"));
  window.scrollTo(0, 0);
  switch (section) {
    case "teoria": arg ? V.renderTheoryDetail(decodeURIComponent(arg)) : V.renderTeoria(); break;
    case "lezione": V.renderLezione(decodeURIComponent(arg || "")); break;
    case "esercizi": V.renderEsercizi(); break;
    case "lessico": V.renderLessico(); break;
    case "progressi": V.renderProgressi(); break;
    case "impostazioni": V.renderImpostazioni(); break;
    default: V.renderOggi();
  }
  document.title = (document.querySelector(".large-title")?.textContent || "Oggi") + " · Croissant";
}

// barra di navigazione compatta quando si scorre (titoli grandi HIG)
function onScroll() {
  document.body.classList.toggle("scrolled", window.scrollY > 36);
}

async function boot() {
  store.load();
  V.applyTheme();
  shell();
  const status = document.getElementById("boot-status");
  try {
    await Promise.all([
      loadAll((n, tot) => { if (status) status.textContent = `Caricamento dei contenuti… ${n}/${tot}`; }),
      speech.initAudio(),
    ]);
  } catch (e) {
    document.getElementById("view").innerHTML = `<div class="page"><div class="page-head"><h1 class="large-title">Contenuti non disponibili</h1></div><p class="empty">Non è stato possibile caricare i file dei contenuti (${String(e.message || e).replace(/[<>&]/g, "")}). Controlla la connessione e riprova.</p></div>`;
    return;
  }
  document.body.classList.remove("booting");
  setHooks({ openTheory: (id) => V.openTheory(id), onEnd: () => route() });
  window.addEventListener("hashchange", route);
  // Un solo gestore per tutta l'app: ogni elemento con data-th (scheda) o data-lez (lezione) porta lì,
  // in qualunque pagina, anche quelle future. Dentro una finestra (sheet) decide la finestra stessa;
  // chi vuole un comportamento diverso (es. aprire la teoria in una finestra) chiama e.preventDefault().
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.target.closest("[data-say]")) return;
    const el = e.target.closest("[data-th], [data-lez]");
    if (!el || el.closest(".sheet, .player")) return;
    const hash = el.dataset.th ? "#teoria/" + el.dataset.th : "#lezione/" + el.dataset.lez;
    if (location.hash !== hash) location.hash = hash;
  });
  window.addEventListener("scroll", onScroll, { passive: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", V.applyTheme);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && closeTopSheet()) return;
    if (e.key === "/" && !e.target.closest("input,textarea,select") && !document.body.classList.contains("in-player")) { e.preventDefault(); V.openSearch(); }
  });
  window.addEventListener("voce-muta", () => toast("La voce non è partita: controlla il volume o scegli un'altra voce nelle Impostazioni"));
  route();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    try {
      // quando una versione nuova prende il controllo, ricarica una volta: così non restano in uso file vecchi
      const had = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register("sw.js").then((r) => r.update?.()).catch(() => {});
    } catch {}
  }
  window.__app = { C, store };
}
boot();
