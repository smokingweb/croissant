#!/usr/bin/env python3
"""Prova audio: genera alcune frasi con diverse voci francesi di Piper e una pagina per ascoltarle.
Eseguito da GitHub Actions (.github/workflows/prova-audio.yml). Risultato in prove-audio/."""
import json, os, subprocess, sys, urllib.request, wave, html
from pathlib import Path

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:
    from piper import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "prove-audio"
MODELS = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "piper-voci"
BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR"

VOCI = [  # (nome, qualità, speaker, etichetta)
    ("siwis", "medium", None, "Siwis · voce femminile"),
    ("tom", "medium", None, "Tom · voce maschile"),
    ("upmc", "medium", 0, "UPMC · voce femminile"),
    ("upmc", "medium", 1, "UPMC · voce maschile"),
]
FRASI = [
    ("dettato", "Le matin, je prépare le café et je regarde les nouvelles."),
    ("cartolina", "Nous sommes arrivés à Marrakech samedi dernier."),
    ("passato", "Il faisait froid, alors j'ai mis mes gants."),
    ("ipotesi", "Si j'avais le temps, je voyagerais plus."),
    ("liaison", "Les enfants s'amusent dans le jardin."),
    ("suoni", "tu… tout. vu… vous. vent… vont… vin."),
    ("parola", "l'âge"),
]

def scarica(nome, q):
    MODELS.mkdir(parents=True, exist_ok=True)
    base = f"{BASE}/{nome}/{q}/fr_FR-{nome}-{q}.onnx"
    onnx, cfg = MODELS / f"fr_FR-{nome}-{q}.onnx", MODELS / f"fr_FR-{nome}-{q}.onnx.json"
    for url, dest in ((base, onnx), (base + ".json", cfg)):
        if not dest.exists():
            print("scarico", url, flush=True)
            urllib.request.urlretrieve(url, dest)
    return onnx

def main():
    OUT.mkdir(exist_ok=True)
    righe, voci_ok, errori = {}, [], []
    for nome, q, spk, etichetta in VOCI:
        try:
            voice = PiperVoice.load(scarica(nome, q))
        except Exception as e:
            errori.append(f"{etichetta}: {e}"); continue
        vid = f"{nome}{'' if spk is None else '-' + str(spk)}"
        voci_ok.append((vid, etichetta))
        for fid, testo in FRASI:
            wav = OUT / f"{fid}-{vid}.wav"
            with wave.open(str(wav), "wb") as wf:
                voice.synthesize_wav(testo, wf, syn_config=SynthesisConfig(speaker_id=spk))
            mp3 = wav.with_suffix(".mp3")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-b:a", "48k", str(mp3)], check=True)
            wav.unlink()
            righe.setdefault(fid, []).append((vid, etichetta, mp3.name, mp3.stat().st_size))
    pagina(righe, voci_ok, errori)
    print("voci generate:", [v for v, _ in voci_ok], "errori:", errori)

def pagina(righe, voci_ok, errori):
    blocchi = []
    for fid, testo in FRASI:
        audio = "".join(
            f'<div class="v"><span>{html.escape(et)}</span><audio controls preload="none" src="{html.escape(f)}"></audio><small>{kb // 1024 or 1} KB</small></div>'
            for _, et, f, kb in righe.get(fid, []))
        blocchi.append(f'<section><p class="fr">{html.escape(testo)}</p>{audio}'
                       f'<div class="v"><span>Voce del dispositivo</span><button data-t="{html.escape(testo)}">▶︎ Ascolta</button><small>attuale</small></div></section>')
    err = "".join(f"<li>{html.escape(e)}</li>" for e in errori)
    doc = f"""<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prova audio · Français</title><style>
:root{{color-scheme:light dark;--bg:#f3f4f7;--card:#fff;--ink:#1c1c1e;--mut:#6b6b73;--tint:#2e6fdb}}
@media (prefers-color-scheme:dark){{:root{{--bg:#0b0b0f;--card:#1c1c21;--ink:#f5f5f7;--mut:#9a9aa3;--tint:#5a9bff}}}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif}}
main{{max-width:760px;margin:0 auto;padding:32px 20px 60px}}h1{{font-size:34px;margin:0 0 6px}}p.lead{{color:var(--mut);margin:0 0 24px}}
section{{background:var(--card);border-radius:18px;padding:18px 18px 10px;margin:0 0 16px;box-shadow:0 8px 24px rgba(0,0,0,.06)}}
.fr{{font-size:20px;font-weight:600;margin:0 0 12px}}.v{{display:grid;grid-template-columns:170px 1fr auto;gap:12px;align-items:center;padding:6px 0;border-top:.5px solid rgba(127,127,127,.25)}}
.v span{{font-size:15px;color:var(--mut)}}.v small{{color:var(--mut);font-size:13px}}audio{{width:100%;height:36px}}
button{{font:inherit;font-size:15px;border:0;border-radius:10px;padding:7px 14px;background:color-mix(in srgb,var(--tint) 14%,transparent);color:var(--tint);justify-self:start;cursor:pointer}}
@media (max-width:560px){{.v{{grid-template-columns:1fr auto}}.v span{{grid-column:1/-1}}}}</style></head><body><main>
<h1>Prova audio</h1><p class="lead">Le stesse frasi lette da {len(voci_ok)} voci di Piper (file MP3 generati in anticipo) e dalla voce del tuo dispositivo, per confrontarle.</p>
{"".join(blocchi)}{f"<p>Voci non generate:</p><ul>{err}</ul>" if err else ""}
</main><script>
document.addEventListener("click",e=>{{const b=e.target.closest("button[data-t]");if(!b||!window.speechSynthesis)return;speechSynthesis.cancel();
const u=new SpeechSynthesisUtterance(b.dataset.t);u.lang="fr-FR";const v=speechSynthesis.getVoices().find(v=>/^fr/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)}});
</script></body></html>"""
    (OUT / "index.html").write_text(doc, encoding="utf-8")

if __name__ == "__main__":
    if "--solo-pagina" in sys.argv:
        OUT.mkdir(exist_ok=True); pagina({}, [], ["prova locale"]); sys.exit()
    main()
