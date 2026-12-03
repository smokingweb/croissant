#!/usr/bin/env python3
"""Genera gli MP3 dell'app con Piper (eseguito da GitHub Actions: .github/workflows/audio.yml).

Uso: python tools/audio/genera.py testi.json
- testi.json viene da `node tools/audio/elenca.mjs` (testo, impronta, multi)
- crea solo i file mancanti in audio/<voce>/<impronta>.mp3
- elimina i file che nessun contenuto usa più
- scrive audio/indice.json, letto dall'app
"""
import json, os, subprocess, sys, tempfile, time, urllib.request, wave
from pathlib import Path

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:
    from piper import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[2]
AUDIO = ROOT / "audio"
MODELS = Path(os.environ.get("PIPER_MODELS", Path.home() / ".cache" / "piper-voci"))
BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR"
BITRATE = "48k"

# id voce -> (modello, qualità, speaker, etichetta)
VOCI = {
    "siwis": ("siwis", "medium", None, "Siwis · voce femminile"),
    "upmc-0": ("upmc", "medium", 0, "UPMC · voce femminile"),
    "upmc-1": ("upmc", "medium", 1, "UPMC · voce maschile"),
}
PRINCIPALE = "siwis"


def modello(nome, q):
    MODELS.mkdir(parents=True, exist_ok=True)
    url = f"{BASE}/{nome}/{q}/fr_FR-{nome}-{q}.onnx"
    onnx = MODELS / f"fr_FR-{nome}-{q}.onnx"
    for u, dest in ((url, onnx), (url + ".json", Path(str(onnx) + ".json"))):
        if not dest.exists():
            print("scarico", u, flush=True)
            urllib.request.urlretrieve(u, dest)
    return onnx


def main(testi_path):
    testi = json.load(open(testi_path, encoding="utf-8"))
    voluti = {v: set() for v in VOCI}
    for x in testi:
        for v in (VOCI if x["multi"] else [PRINCIPALE]):
            voluti[v].add(x["h"])
    by_hash = {x["h"]: x["t"] for x in testi}

    caricate, creati, t0 = {}, 0, time.time()
    with tempfile.TemporaryDirectory() as tmp:
        for vid, hs in voluti.items():
            cartella = AUDIO / vid
            cartella.mkdir(parents=True, exist_ok=True)
            mancanti = sorted(h for h in hs if not (cartella / f"{h}.mp3").exists())
            if not mancanti:
                continue
            nome, q, spk, _ = VOCI[vid]
            key = (nome, q)
            if key not in caricate:
                caricate[key] = PiperVoice.load(modello(nome, q))
            voice, cfg = caricate[key], SynthesisConfig(speaker_id=spk)
            for i, h in enumerate(mancanti, 1):
                wav = Path(tmp) / f"{h}.wav"
                with wave.open(str(wav), "wb") as wf:
                    voice.synthesize_wav(by_hash[h], wf, syn_config=cfg)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-b:a", BITRATE, str(cartella / f"{h}.mp3")], check=True)
                wav.unlink()
                creati += 1
                if i % 200 == 0:
                    print(f"{vid}: {i}/{len(mancanti)}", flush=True)

    # pulizia dei file non più usati
    rimossi = 0
    for vid in VOCI:
        for f in (AUDIO / vid).glob("*.mp3"):
            if f.stem not in voluti[vid]:
                f.unlink(); rimossi += 1

    file = {vid: sorted(f.stem for f in (AUDIO / vid).glob("*.mp3")) for vid in VOCI}
    byte = sum(f.stat().st_size for vid in VOCI for f in (AUDIO / vid).glob("*.mp3"))
    indice = {
        "motore": "Piper",
        "principale": PRINCIPALE,
        "voci": {vid: VOCI[vid][3] for vid in VOCI},
        "byte": byte,
        "file": file,
    }
    (AUDIO / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"creati {creati}, rimossi {rimossi}, totale {sum(len(v) for v in file.values())} file, {byte / 1048576:.1f} MB, {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main(sys.argv[1])
