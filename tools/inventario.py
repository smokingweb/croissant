#!/usr/bin/env python3
"""Genera docs/INVENTARIO.md: elenco di schede, esercizi, lessico e verbi presenti.
Serve a Claude per non duplicare contenuti quando aggiunge una lezione. Uso: python3 tools/inventario.py"""
import json, os
R = os.path.join(os.path.dirname(__file__), "..")
C = lambda p: os.path.join(R, "content", p)
idx = json.load(open(C("indice.json"), encoding="utf-8"))
L = ["# Inventario dei contenuti dell'app «Croissant»", "",
     f"Versione contenuti: **{idx['versione']}** (aggiornato {idx['aggiornato']}). Generato da tools/inventario.py: va rigenerato a ogni aggiornamento.", ""]
for m in idx["moduli"]:
    d = json.load(open(C(m["file"]), encoding="utf-8"))
    ex = d["esercizi"]
    L += [f"## {d['id']} — {d['titolo']} ({d['tipo']}, {d['livello']})",
          f"Fonte: {d.get('fonte', '')} · esercizi: {len(ex)} (ultimo id: {ex[-1]['id'] if ex else '—'}) · parole: {len(d['lessico'])}", ""]
    for t in d["teoria"]:
        n = sum(1 for e in ex if t["id"] in e["tag"])
        L.append(f"- `{t['id']}` — {t['titolo']} · {n} esercizi in questo modulo")
    if d["lessico"]:
        L += ["", "Lessico: " + ", ".join(v["fr"] for v in d["lessico"])]
    L.append("")
v = json.load(open(C(idx["verbi"]), encoding="utf-8"))
L += ["## Verbi in verbi.json", ", ".join(sorted(v["verbi"])), ""]
L += ["## indice.json attuale", "```json", json.dumps(idx, ensure_ascii=False, indent=1), "```", ""]
os.makedirs(os.path.join(R, "docs"), exist_ok=True)
out = os.path.join(R, "docs", "INVENTARIO.md")
open(out, "w", encoding="utf-8").write("\n".join(L))
print("Scritto", out)
