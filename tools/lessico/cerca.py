#!/usr/bin/env python3
"""Consulta la banca lessicale locale (dati/). Uso: python3 tools/lessico/cerca.py parola [parola…]
Mostra categoria, genere, forme, pronuncia, traduzioni italiane, sinonimi, livello FLELex e frequenza."""
import json, os, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
base = json.load(open(os.path.join(ROOT, "dati", "lessico-base.json"), encoding="utf-8"))
try:
    livelli = json.load(open(os.path.join(ROOT, "dati", "livelli-flelex.json"), encoding="utf-8"))["livelli"]
except FileNotFoundError:
    livelli = {}
idx = {}
for v in base["voci"] + base.get("espressioni", []):
    idx.setdefault(v["l"].lower(), []).append(v)
plain = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")
for q in sys.argv[1:]:
    hits = idx.get(q.lower()) or [v for k, vs in idx.items() if plain(k) == plain(q) for v in vs]
    if not hits:
        print(f"{q}: non trovato"); continue
    for v in hits:
        bits = [v["c"], v.get("g", ""), f"livello {livelli.get(v['l'], '?')}", f"freq {v.get('f', '?')}/milione"]
        print(f"{v['l']} — " + " · ".join(b for b in bits if b))
        for k, lab in (("ipa", "pronuncia"), ("it", "italiano"), ("sin", "sinonimi"), ("con", "contrari"), ("forme", "forme"), ("def", "definizione")):
            if v.get(k): print(f"   {lab}: {v[k] if isinstance(v[k], str) else ', '.join(v[k]) if isinstance(v[k], list) else v[k]}")
