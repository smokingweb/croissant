#!/usr/bin/env python3
"""Costruisce la banca lessicale locale (cartella dati/) da fonti aperte.

Fonti (scaricate da GitHub Actions, vedi .github/workflows/lessico.yml):
  - Lexique 3.83 (lexique.org, CC BY-SA 4.0): genere, numero, categoria, frequenze, forme.
  - Wiktionnaire tramite Wiktextract (kaikki.org, contenuti Wiktionary CC BY-SA): IPA, traduzioni italiane, sinonimi.
  - FLELex (UCLouvain, copia su Hugging Face, CC BY-NC-SA 4.0): livello del Quadro europeo.

Uscite (licenze diverse → file separati):
  dati/lessico-base.json      Lexique + Wiktionnaire (CC BY-SA 4.0)
  dati/livelli-flelex.json    FLELex (CC BY-NC-SA 4.0)
  dati/RAPPORTO.md            numeri, intestazioni dei file, esempi: per controllare il risultato

Uso: python3 tools/lessico/costruisci.py [--cache DIR] [--max-lemmi N]
"""
import argparse, csv, gzip, io, json, os, re, sys, time, urllib.request
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "dati")
LEXIQUE_URL = "http://www.lexique.org/databases/Lexique383/Lexique383.tsv"
WIKT_URL = "https://kaikki.org/frwiktionary/raw-wiktextract-data.jsonl.gz"
FLELEX_API = "https://huggingface.co/api/datasets/FrancophonIA/FLELex"
FLELEX_FILE = "https://huggingface.co/datasets/FrancophonIA/FLELex/resolve/main/{}"
UA = {"User-Agent": "croissant-lessico/1.0 (app di studio personale; github.com/smokingweb/croissant)"}
CAT = {"NOM": "nome", "VER": "verbo", "AUX": "verbo", "ADJ": "aggettivo", "ADV": "avverbio", "PRE": "preposizione",
       "CON": "congiunzione", "PRO": "pronome", "ART": "articolo", "ONO": "interiezione"}
LIVELLI = ["A1", "A2", "B1", "B2", "C1", "C2"]
rapporto = []


def log(*a):
    print(*a, flush=True)


def scarica(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        log("già in cache:", dest); return dest
    log("scarico", url)
    t = time.time()
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r, open(dest + ".part", "wb") as f:
        while True:
            b = r.read(1 << 20)
            if not b: break
            f.write(b)
    os.replace(dest + ".part", dest)
    log(f"  {os.path.getsize(dest) / 1e6:.1f} MB in {time.time() - t:.0f} s")
    return dest


# ---------------------------------------------------------------- Lexique
TUTTE_LE_FORME = set()


def leggi_lexique(path):
    lemmi = {}   # (lemma, cat) -> info
    with open(path, encoding="utf-8") as f:
        rd = csv.DictReader(f, delimiter="\t")
        rapporto.append("Lexique, colonne: " + ", ".join(rd.fieldnames[:40]))
        for r in rd:
            TUTTE_LE_FORME.add(r["ortho"].lower())
            cg = (r.get("cgram") or "").split(":")[0]
            cat = CAT.get(cg)
            if not cat: continue
            lem = r["lemme"]
            k = (lem, cat)
            d = lemmi.setdefault(k, {"lemma": lem, "cat": cat, "genere": "", "freq": 0.0, "forme": {}})
            try:
                fl = float(r.get("freqlemfilms2") or 0) + float(r.get("freqlemlivres") or 0)
            except ValueError:
                fl = 0.0
            d["freq"] = max(d["freq"], round(fl / 2, 2))   # media film/libri, per milione di parole
            if cat == "nome" and r.get("genre") in ("m", "f") and r["genre"] not in d["genere"]:
                d["genere"] += r["genre"]
            orto, gen, num = r["ortho"], r.get("genre") or "", r.get("nombre") or ""
            if cat in ("nome", "aggettivo") and orto != lem:
                key = (gen + num) or "x"
                d["forme"].setdefault(key, orto)
    return lemmi


# ---------------------------------------------------------------- FLELex
def leggi_flelex(cache):
    meta = json.load(urllib.request.urlopen(urllib.request.Request(FLELEX_API, headers=UA), timeout=60))
    files = [s["rfilename"] for s in meta.get("siblings", []) if s["rfilename"].lower().endswith((".txt", ".tsv", ".csv"))]
    rapporto.append("FLELex, file disponibili: " + ", ".join(files))
    # preferisci la versione «Beacco», che dà direttamente un livello; altrimenti TreeTagger
    pref = sorted(files, key=lambda n: (0 if "beacco" in n.lower() else 1 if "treetagger" in n.lower() else 2, n))
    livelli = {}
    for name in pref[:1]:
        p = scarica(FLELEX_FILE.format(name), os.path.join(cache, os.path.basename(name)))
        raw = open(p, encoding="utf-8", errors="replace").read()
        sep = "\t" if raw.count("\t") > raw.count(",") else ","
        rows = list(csv.reader(io.StringIO(raw), delimiter=sep))
        head = [h.strip() for h in rows[0]]
        rapporto.append(f"FLELex usato: {name}; intestazioni: {head}; prime righe: {rows[1:4]}")
        low = [h.lower() for h in head]
        i_lem = next((i for i, h in enumerate(low) if h in ("word", "lemma", "lemme", "mot")), 0)
        i_tag = next((i for i, h in enumerate(low) if h in ("tag", "pos", "cat")), 1)
        i_lvl = next((i for i, h in enumerate(low) if "level" in h or "niveau" in h or h == "cefr"), None)
        i_freq = {L: next((i for i, h in enumerate(head) if h.upper().startswith(f"FREQ_{L}") or h.upper() == L or h.upper().endswith(L)), None) for L in LIVELLI}
        for r in rows[1:]:
            if len(r) <= max(i_lem, i_tag): continue
            lem, tag = r[i_lem].strip(), r[i_tag].strip()
            lvl = None
            if i_lvl is not None and i_lvl < len(r) and r[i_lvl].strip().upper() in LIVELLI:
                lvl = r[i_lvl].strip().upper()
            else:  # primo livello in cui la parola compare
                for L in LIVELLI:
                    i = i_freq[L]
                    try:
                        if i is not None and float(r[i]) > 0: lvl = L; break
                    except (ValueError, IndexError):
                        pass
            if lvl and lem:
                prev = livelli.get(lem)
                if not prev or LIVELLI.index(lvl) < LIVELLI.index(prev["livello"]):
                    livelli[lem] = {"livello": lvl, "pos": tag}
    return livelli


# ---------------------------------------------------------------- Wiktionnaire (Wiktextract, edizione francese)
POS_WIKT = {"noun": "nome", "verb": "verbo", "adj": "aggettivo", "adv": "avverbio", "prep": "preposizione", "conj": "congiunzione",
            "pron": "pronome", "intj": "interiezione", "phrase": "espressione", "name": None}


MARCATI = r"famil|slang|vulgar|dated|archaic|literary|poetic|pejorative|informal|colloquial|regional|obsolete|popul|argot|vulg|vieilli|vieux|désuet|archa|litt|rare|soutenu|poét|péjor|régional|belgique|québec|suisse|afrique|canada"
campioni_sin = []


def leggi_wikt(path, voluti):
    """voluti: insieme dei lemmi che ci interessano (per tenere il file piccolo)."""
    out = {}
    n = 0
    esempio = None
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            if '"lang_code": "fr"' not in line and '"lang_code":"fr"' not in line: continue
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                continue
            if e.get("lang_code") != "fr": continue
            w = e.get("word", "")
            if w not in voluti and not (" " in w and len(w) < 40): continue
            cat = POS_WIKT.get(e.get("pos"), "altro")
            if cat is None: continue
            n += 1
            if esempio is None and w == "maison": esempio = {k: e[k] for k in list(e)[:12]}
            d = out.setdefault((w, cat), {"ipa": "", "it": [], "sinonimi": [], "sin_marcati": [], "contrari": [], "senso": ""})
            if w in ("manger", "maison", "voler") and len(campioni_sin) < 3:
                campioni_sin.append({"word": w, "synonyms": e.get("synonyms", [])[:6], "senses0": {k: v for k, v in (e.get("senses") or [{}])[0].items() if k in ("glosses", "tags", "raw_tags", "synonyms")}})
            for s in e.get("sounds", []):
                if s.get("ipa") and not d["ipa"]: d["ipa"] = s["ipa"]
            for t in e.get("translations", []):
                if t.get("lang_code") == "it" and t.get("word") and t["word"] not in d["it"]: d["it"].append(t["word"])
            # sinonimi del primo significato: nella lista generale (con sense_index 1 o senza indicazione)
            # e dentro il primo senso; quelli marcati (familiare, argot, vieilli…) vanno a parte
            primo = (e.get("senses") or [{}])[0]
            cand = [x for x in e.get("synonyms", []) if str(x.get("sense_index", "1")).split(".")[0] in ("1", "")] + list(primo.get("synonyms", []))
            for x in cand:
                ww = x.get("word")
                if not ww or ww == w: continue
                marc = " ".join(x.get("tags", []) + x.get("raw_tags", [])).lower()
                lista = d["sin_marcati"] if re.search(MARCATI, marc) else d["sinonimi"]
                if ww not in lista: lista.append(ww)
            for s in e.get("antonyms", []):
                if s.get("word") and s["word"] not in d["contrari"]: d["contrari"].append(s["word"])
            if not d["senso"]:
                for s in e.get("senses", []):
                    g = (s.get("glosses") or [""])[0]
                    if g: d["senso"] = g[:160]; break
    rapporto.append(f"Wiktionnaire: {n} voci francesi lette")
    for c in campioni_sin: rapporto.append("Wiktionnaire, sinonimi grezzi: " + json.dumps(c, ensure_ascii=False)[:1500])
    if esempio: rapporto.append("Wiktionnaire, esempio di struttura (maison): " + json.dumps(esempio, ensure_ascii=False)[:1500])
    return out


# ---------------------------------------------------------------- unione
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=os.path.join(ROOT, ".cache-lessico"))
    ap.add_argument("--max-lemmi", type=int, default=15000)
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True); os.makedirs(OUT, exist_ok=True)

    lex = leggi_lexique(scarica(LEXIQUE_URL, os.path.join(a.cache, "Lexique383.tsv")))
    log("Lexique:", len(lex), "lemmi")
    try:
        flelex = leggi_flelex(a.cache)
    except Exception as ex:
        flelex = {}; rapporto.append(f"FLELex NON disponibile: {ex!r}")
    log("FLELex:", len(flelex), "lemmi")

    # lemmi tenuti: tutti quelli di FLELex fino al B2 + i più frequenti di Lexique
    per_freq = sorted(lex.values(), key=lambda d: -d["freq"])
    tenuti = {}
    for d in per_freq[: a.max_lemmi]:
        tenuti[(d["lemma"], d["cat"])] = d
    nomi_flelex = {lem for lem, f in flelex.items() if LIVELLI.index(f["livello"]) <= 3}
    for k, d in lex.items():
        if d["lemma"] in nomi_flelex: tenuti[k] = d
    voluti = {k[0] for k in tenuti} | nomi_flelex
    log("lemmi tenuti:", len(tenuti))

    try:
        wikt = leggi_wikt(scarica(WIKT_URL, os.path.join(a.cache, "frwikt.jsonl.gz")), voluti)
    except Exception as ex:
        wikt = {}; rapporto.append(f"Wiktionnaire NON disponibile: {ex!r}")
    log("Wiktionnaire:", len(wikt), "voci utili")

    # indice dei lemmi frequenti, per filtrare i sinonimi rari
    freq_lemma = defaultdict(float)
    for d in lex.values(): freq_lemma[d["lemma"]] = max(freq_lemma[d["lemma"]], d["freq"])

    def wk(lem, cat):
        alias = {"aggettivo": ["aggettivo"], "nome": ["nome"], "verbo": ["verbo"], "avverbio": ["avverbio"]}.get(cat, [cat])
        for c in alias + ["altro"]:
            if (lem, c) in wikt: return wikt[(lem, c)]
        return None

    voci = []
    for (lem, cat), d in sorted(tenuti.items(), key=lambda kv: (kv[0][0], kv[0][1])):
        w = wk(lem, cat) or {}
        sin = [s for s in w.get("sinonimi", []) if s != lem and freq_lemma.get(s, 0) >= 5][:3]
        fam = [s for s in w.get("sin_marcati", []) if s != lem and freq_lemma.get(s, 0) >= 2][:3]
        con = [s for s in w.get("contrari", []) if freq_lemma.get(s, 0) >= 5][:3]
        v = {"l": lem, "c": cat, "f": d["freq"]}
        if d["genere"]: v["g"] = d["genere"]
        if d["forme"]: v["forme"] = d["forme"]
        if w.get("ipa"): v["ipa"] = w["ipa"]
        if w.get("it"): v["it"] = w["it"][:4]
        if sin: v["sin"] = sin
        if fam: v["sin_reg"] = fam
        if con: v["con"] = con
        if w.get("senso"): v["def"] = w["senso"]
        voci.append(v)
    # espressioni (più parole) presenti nel Wiktionnaire con traduzione italiana
    espr = [{"l": k[0], "c": "espressione", "it": v["it"][:4], **({"def": v["senso"]} if v.get("senso") else {})}
            for k, v in wikt.items() if " " in k[0] and v.get("it")]

    meta = {"generato": time.strftime("%Y-%m-%d"), "licenza": "CC BY-SA 4.0",
            "fonti": ["Lexique 3.83 — New, Pallier et al., www.lexique.org (CC BY-SA 4.0)",
                      "Wiktionnaire tramite Wiktextract — Ylonen, LREC 2022, kaikki.org (contenuti Wiktionary, CC BY-SA)"],
            "campi": {"l": "lemma", "c": "categoria", "f": "frequenza per milione (media film/libri, Lexique)", "g": "genere (nomi)",
                      "forme": "forme flesse (chiave genere+numero)", "ipa": "pronuncia IPA (Wiktionnaire)", "it": "traduzioni italiane (Wiktionnaire)",
                      "sin": "sinonimi del significato principale, registro neutro, frequenti (Wiktionnaire + Lexique)", "sin_reg": "sinonimi di registro marcato (familiare, letterario, regionale…)", "con": "contrari", "def": "prima definizione (Wiktionnaire)", "forme_tutte": "tutte le forme scritte di Lexique (per il controllo ortografico)"}}
    with open(os.path.join(OUT, "lessico-base.json"), "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "voci": voci, "espressioni": espr, "forme_tutte": sorted(TUTTE_LE_FORME)}, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "livelli-flelex.json"), "w", encoding="utf-8") as f:
        json.dump({"meta": {"generato": time.strftime("%Y-%m-%d"), "licenza": "CC BY-NC-SA 4.0",
                            "fonte": "FLELex — François, Gala, Watrin, Fairon, LREC 2014, UCLouvain CENTAL (copia FrancophonIA/FLELex su Hugging Face)"},
                   "livelli": {k: v["livello"] for k, v in sorted(flelex.items())}}, f, ensure_ascii=False, separators=(",", ":"))

    # rapporto per il controllo umano
    byl = {l: sum(1 for v in flelex.values() if v["livello"] == l) for l in LIVELLI}
    campione = [v for v in voci if v["l"] in ("maison", "manger", "boulangerie", "sentir", "voler", "lent", "blond", "mer", "dérober", "heureux")]
    R = ["# Banca lessicale — rapporto di costruzione", "", f"Generato il {meta['generato']}.", "",
         f"- voci (lemmi): **{len(voci)}**; espressioni con traduzione: **{len(espr)}**",
         f"- con traduzione italiana: {sum(1 for v in voci if 'it' in v)}; con IPA: {sum(1 for v in voci if 'ipa' in v)}; con sinonimi: {sum(1 for v in voci if 'sin' in v)}",
         f"- livelli FLELex: {byl}", "", "## Esempi", "", "```json"] + [json.dumps(v, ensure_ascii=False) for v in campione] + ["```", "", "## Note tecniche", ""] + ["- " + x.replace("\n", " ")[:2000] for x in rapporto]
    open(os.path.join(OUT, "RAPPORTO.md"), "w", encoding="utf-8").write("\n".join(R) + "\n")
    log("\n".join(R[:8]))


if __name__ == "__main__":
    main()
