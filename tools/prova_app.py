#!/usr/bin/env python3
"""Prova automatica dell'app in un browser vero (Playwright + Chromium).

Apre l'app, visita ogni scheda di teoria e tocca ogni «Vedi anche», apre ogni lezione e tocca le sue schede,
apre alcune parole del lessico e controlla che non ci siano errori JavaScript.
Uso (dalla cartella dell'app):  python3 tools/prova_app.py
Esce con codice 1 se trova problemi. GitHub la esegue a ogni pubblicazione (.github/workflows/controlli.yml).
"""
import functools, http.server, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    U = f"http://127.0.0.1:{srv.server_address[1]}/"
    problemi, errori = [], []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1100, "height": 900})
        pg.on("pageerror", lambda e: errori.append(str(e)))
        pg.goto(U + "#oggi")
        pg.wait_for_function("window.__app && window.__app.C.theory.size > 0", timeout=20000)

        def vai(h):
            pg.goto(U + h); pg.wait_for_timeout(150)

        # 1. ogni scheda: «Vedi anche» porta alla scheda giusta
        schede = pg.evaluate("[...window.__app.C.theory.values()].map(t => [t.id, t.collegate || t.vedi || []])")
        n = 0
        for sid, coll in schede:
            if not coll:
                problemi.append(f"scheda {sid}: nessun «Vedi anche»")
            for v in coll:
                vai("#teoria/" + sid)
                try:
                    pg.locator(f".theory .group [data-th='{v}']").last.click(timeout=3000)
                except Exception:
                    problemi.append(f"scheda {sid}: «Vedi anche» → {v} non è mostrato"); continue
                pg.wait_for_timeout(120)
                if not pg.url.endswith("#teoria/" + v):
                    problemi.append(f"scheda {sid}: «Vedi anche» → {v} non funziona")
                n += 1
        print(f"«Vedi anche»: {n} collegamenti provati su {len(schede)} schede")

        # 2. elenco Teoria (argomenti) e ogni lezione
        vai("#teoria")
        primo = schede[0][0]
        pg.locator(f".theory-list [data-th='{primo}']").first.click(); pg.wait_for_timeout(120)
        if not pg.url.endswith("#teoria/" + primo):
            problemi.append("elenco Teoria: la scheda non si apre")
        lezioni = pg.evaluate("window.__app.C.lessons.map(l => [l.id, [...l.grammatica.spiegata, ...(l.grammatica.usata || []).map(u => u.id || u)]])")
        for lid, ths in lezioni:
            vai("#lezione/" + lid)
            if not pg.locator(".large-title, .page-title, h1").count():
                problemi.append(f"lezione {lid}: la pagina non si apre")
            for t in ths[:3]:
                vai("#lezione/" + lid)
                cell = pg.locator(f"[data-th='{t}']").first
                if not cell.count():
                    problemi.append(f"lezione {lid}: manca la scheda {t}"); continue
                cell.click(timeout=3000); pg.wait_for_timeout(120)
                if not pg.url.endswith("#teoria/" + t):
                    problemi.append(f"lezione {lid}: la scheda {t} non si apre")
        print(f"Lezioni: {len(lezioni)} provate")

        # 3. lessico: alcune parole si aprono
        vai("#lessico")
        voci = pg.evaluate("window.__app.C.vocab.filter((v, i) => i % 50 === 0).map(v => v.id)")
        for vid in voci:
            vai("#lessico")
            cell = pg.locator(f"[data-v='{vid}'] .cell-main").first
            if not cell.count():
                problemi.append(f"lessico: la parola {vid} non è nell'elenco"); continue
            cell.click(); pg.wait_for_timeout(350)
            if not pg.locator(".sheet .word-fr").count():
                problemi.append(f"lessico: la scheda della parola {vid} non si apre")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        print(f"Lessico: {len(voci)} parole aperte")
        b.close()
    srv.shutdown()
    for e in errori: problemi.append("errore JavaScript: " + e[:200])
    if problemi:
        print("\n".join("PROBLEMA: " + x for x in problemi))
        print(f"\n{len(problemi)} problemi.")
        sys.exit(1)
    print("OK — nessun problema.")


if __name__ == "__main__":
    main()
