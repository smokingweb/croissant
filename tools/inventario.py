#!/usr/bin/env python3
"""Genera docs/INVENTARIO.md: schede per area, lezioni, esercizi, lessico per tema e verbi.
Serve a Claude per non duplicare contenuti quando aggiunge una lezione. Uso: python3 tools/inventario.py"""
import json, os, re
from collections import defaultdict
R = os.path.join(os.path.dirname(__file__), "..")
C = lambda p: os.path.join(R, "content", p)
J = lambda p: json.load(open(C(p), encoding="utf-8"))
idx = J("indice.json")
L = ["# Inventario dei contenuti dell'app «Croissant»", "",
     f"Versione contenuti: **{idx['versione']}** (aggiornato {idx['aggiornato']}). Generato da tools/inventario.py: va rigenerato a ogni aggiornamento.", "",
     "## Teoria per area", ""]
ultimi = defaultdict(int)
for a in idx["aree"]:
    d = J(a["file"])
    L += [f"### {d['titolo']} (`{a['file']}`)", ""]
    for t in d["schede"]:
        n = sum(1 for e in d["esercizi"] if t["id"] in e["tag"])
        L.append(f"- `{t['id']}` — {t['titolo']} · {n} esercizi")
    for e in d["esercizi"]:
        m = re.match(r"^(.*)-(\d+)$", e["id"])
        ultimi[m.group(1)] = max(ultimi[m.group(1)], int(m.group(2)))
    L.append("")
L += ["## Ultimo numero di esercizio per prefisso", "", ", ".join(f"`{k}-{v:02d}`" for k, v in sorted(ultimi.items())), "", "## Lezioni", ""]
for l in idx["lezioni"]:
    d = J(l["file"]); g = d["grammatica"]
    us = [u if isinstance(u, str) else u["id"] for u in g.get("usata", [])]
    L.append(f"- **{d['id']}** — {d['titolo']} ({d.get('livello','')}, fonte: {d.get('fonte','')}) · spiegata: {', '.join(g['spiegata']) or '—'} · usata: {', '.join(us) or '—'}")
lx = J(idx["lessico"])
L += ["", "## Lessico per tema", ""]
for t in lx["temi"]:
    ws = [v["fr"] for v in lx["voci"] if v["tema"] == t["id"]]
    if ws: L += [f"**{t['titolo']}** (`{t['id']}`, {len(ws)}): " + ", ".join(ws), ""]
v = J(idx["verbi"])
L += ["## Verbi in verbi.json", ", ".join(sorted(v["verbi"])), ""]
L += ["## indice.json attuale", "```json", json.dumps(idx, ensure_ascii=False, indent=1), "```", ""]
os.makedirs(os.path.join(R, "docs"), exist_ok=True)
out = os.path.join(R, "docs", "INVENTARIO.md")
open(out, "w", encoding="utf-8").write("\n".join(L))
print("Scritto", out)
