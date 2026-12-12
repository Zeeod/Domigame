"""
Génère les sons du jeu avec un modèle audio local (Stable Audio Open, carte NVIDIA).

Pour chaque son de tools/sound/sounds.json :
  1. plusieurs essais sont générés (data/sons-essai/<son>/1.wav, 2.wav…) ;
  2. chacun est nettoyé : silence coupé au début et à la fin, fondu, volume égalisé (et, pour les
     musiques, la fin fondue dans le début pour qu'elles bouclent sans à-coup) ;
  3. les meilleurs sont gardés automatiquement (bonne durée, pas de silence au début, pas saturés)
     et écrits en MP3 dans client/public/sounds/gen/, avec la liste client/public/sounds/gen/manifest.json.
Une page data/sons-essai/ecoute.html permet d'écouter tous les essais, gardés ou non.

Exemples :
  python generate_sounds.py                        tous les sons qui manquent
  python generate_sounds.py --only coins,attack    seulement ces sons
  python generate_sounds.py --only coins --force   refaire un son (nouveaux essais)
  python generate_sounds.py --garder coins=2,5     garder d'autres essais que ceux choisis
  python generate_sounds.py --ecouter              refaire et ouvrir la page d'écoute
"""
import argparse
import hashlib
import html
import json
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
MODEL = "stabilityai/stable-audio-open-1.0"
TRIALS = ROOT / "data" / "sons-essai"
OUT = ROOT / "client" / "public" / "sounds" / "gen"

NEGATIVE = {
    "sfx": "low quality, noise, hiss, distortion, speech, voice, music, reverb tail, echo",
    "music": "low quality, noise, distortion, vocals, singing, speech, drums too loud",
}
# Loudness of the kept sounds (RMS of the audible part, dBFS); the game mixes them on top of this
TARGET_RMS = {"sfx": -17.0, "music": -24.0}
PEAK = 10 ** (-1.0 / 20)  # never above -1 dBFS


def load_sounds():
    data = json.loads((HERE / "sounds.json").read_text(encoding="utf-8"))
    return {k: v for k, v in data.items() if not k.startswith("_")}


def db(x):
    return 20 * math.log10(max(x, 1e-9))


# --- Cleaning -----------------------------------------------------------------------------------

def to_mono(a):
    return a.mean(axis=0, keepdims=True) if a.shape[0] > 1 else a


def trim(a, sr, max_seconds):
    """Cuts the silence around the sound; returns the audio and how late the sound started."""
    import numpy as np
    env = np.abs(a).max(axis=0)
    win = max(1, int(sr * 0.005))
    env = np.convolve(env, np.ones(win) / win, mode="same")
    peak = env.max()
    if peak <= 0:
        return a[:, :1], 99.0
    loud = np.nonzero(env > peak * 10 ** (-40 / 20))[0]
    start = max(0, loud[0] - int(sr * 0.004))
    end = min(a.shape[1], loud[-1] + int(sr * 0.03))
    end = min(end, start + int(sr * max_seconds))
    return a[:, start:end], start / sr


def fades(a, sr, fade_in=0.004, fade_out=0.04):
    import numpy as np
    n = a.shape[1]
    i = min(n // 4, int(sr * fade_in))
    o = min(n // 3, int(sr * fade_out))
    if i > 0:
        a[:, :i] *= np.linspace(0, 1, i)
    if o > 0:
        a[:, -o:] *= np.linspace(1, 0, o) ** 2
    return a


def make_loop(a, sr, cross=3.0):
    """Fades the end of a music into its beginning, so that it can loop forever without a jump."""
    import numpy as np
    c = min(int(sr * cross), a.shape[1] // 4)
    body = a[:, :-c].copy()
    t = np.linspace(0, 1, c)
    body[:, :c] = a[:, :c] * np.sqrt(t) + a[:, -c:] * np.sqrt(1 - t)
    return body


def level(a, kind, gain_db):
    import numpy as np
    rms = float(np.sqrt(np.mean(a ** 2))) or 1e-9
    a = a * (10 ** ((TARGET_RMS[kind] + gain_db) / 20) / rms)
    peak = float(np.abs(a).max())
    if peak > PEAK:
        a = a * (PEAK / peak)
    return a


def clean(raw, sr, spec):
    """Returns the cleaned audio and a score (higher is better) used to pick the kept ones."""
    import numpy as np
    kind = spec["kind"]
    a = raw.astype(np.float32)
    clipped = float(np.mean(np.abs(a) > 0.99))
    if kind == "music":
        a = make_loop(fades(a, sr, 0.01, 0.01), sr)
        score = -clipped * 100
    else:
        a = to_mono(a)
        a, late = trim(a, sr, spec["seconds"] * 1.3)
        a = fades(a, sr)
        length = a.shape[1] / sr
        # The right length, starting at once, not saturated
        score = -abs(math.log(max(length, 0.05) / spec["seconds"])) - late * 4 - clipped * 100
        if length < 0.08:
            score -= 10
    return level(a, kind, spec.get("gain", 0)), score


# --- Files --------------------------------------------------------------------------------------

def write_wav(path, a, sr):
    import numpy as np
    import wave
    pcm = (np.clip(a, -1, 1).T * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(a.shape[0])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def read_wav(path):
    import numpy as np
    import wave
    with wave.open(str(path), "rb") as w:
        ch, sr = w.getnchannels(), w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32767
    return data.reshape(-1, ch).T, sr


def write_mp3(path, a, sr, kind):
    import lameenc
    import numpy as np
    enc = lameenc.Encoder()
    enc.set_bit_rate(128 if kind == "music" else 96)
    enc.set_in_sample_rate(sr)
    enc.set_channels(a.shape[0])
    enc.set_quality(2)
    pcm = (np.clip(a, -1, 1).T * 32767).astype("<i2")
    path.write_bytes(enc.encode(pcm.tobytes()) + enc.flush())


def read_manifest():
    f = OUT / "manifest.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def keep(sound_id, spec, numbers, manifest):
    """Copies the chosen trials (as MP3) into the game and records how many there are."""
    for old in OUT.glob(f"{sound_id}_*.mp3"):
        old.unlink()
    for n, k in enumerate(numbers, 1):
        a, sr = read_wav(TRIALS / sound_id / f"{k}.wav")
        write_mp3(OUT / f"{sound_id}_{n}.mp3", a, sr, spec["kind"])
    manifest[sound_id] = len(numbers)
    meta = TRIALS / sound_id / "garde.json"
    meta.write_text(json.dumps(numbers), encoding="utf-8")


def write_page(sounds):
    """data/sons-essai/ecoute.html: every trial of every sound, the kept ones marked."""
    rows = []
    for sid, spec in sounds.items():
        folder = TRIALS / sid
        trials = sorted(folder.glob("*.wav"), key=lambda p: int(p.stem)) if folder.exists() else []
        if not trials:
            continue
        kept = json.loads((folder / "garde.json").read_text()) if (folder / "garde.json").exists() else []
        cells = "".join(
            f'<div class="t{" k" if int(p.stem) in kept else ""}"><b>{p.stem}{" ★" if int(p.stem) in kept else ""}</b>'
            f'<audio controls preload="none" src="{sid}/{p.name}"></audio></div>' for p in trials)
        rows.append(f'<section><h2>{html.escape(sid)}</h2><p>{html.escape(spec["prompt"])}</p>{cells}'
                    f'<code>generer-sons.bat --garder {sid}={",".join(map(str, kept)) or "1"}</code></section>')
    page = ("<!doctype html><meta charset=utf-8><title>Sons — essais</title><style>"
            "body{font-family:sans-serif;background:#1b1a20;color:#eee;margin:24px}"
            "section{border-bottom:1px solid #444;padding:10px 0}h2{margin:0;color:#f0c060}p{color:#aaa;margin:4px 0}"
            ".t{display:inline-block;margin:6px 10px 6px 0;padding:6px;border-radius:6px;background:#2a2930}"
            ".t.k{background:#2f4a2f}code{display:block;color:#9cf;margin-top:4px}</style>"
            "<h1>Sons du jeu : essais</h1><p>★ = gardé dans le jeu. Pour en garder d'autres, lancez la commande "
            "sous le son avec les numéros voulus.</p>" + "".join(rows))
    TRIALS.mkdir(parents=True, exist_ok=True)
    path = TRIALS / "ecoute.html"
    path.write_text(page, encoding="utf-8")
    return path


# --- Generation ---------------------------------------------------------------------------------

def load_pipeline():
    import torch
    from diffusers import StableAudioPipeline
    if not torch.cuda.is_available():
        sys.exit("Aucune carte NVIDIA détectée par PyTorch : la génération serait beaucoup trop lente.")
    try:
        pipe = StableAudioPipeline.from_pretrained(MODEL, torch_dtype=torch.float16)
    except Exception as e:  # gated model: licence to accept and login needed once
        if any(w in str(e).lower() for w in ("gated", "401", "403", "access", "token")):
            sys.exit(
                "\nLe modèle Stable Audio Open demande d'accepter sa licence (gratuite) une fois :\n"
                "  1. créez un compte sur huggingface.co et ouvrez huggingface.co/stabilityai/stable-audio-open-1.0\n"
                "  2. cliquez sur « Agree and access repository »\n"
                "  3. créez un jeton (Settings > Access Tokens, type Read)\n"
                "  4. lancez :  generer-sons.bat --connexion   et collez le jeton\n")
        raise
    if torch.cuda.get_device_properties(0).total_memory < 10 * 1024 ** 3:
        pipe.enable_model_cpu_offload()
    else:
        pipe.to("cuda")
    pipe.set_progress_bar_config(disable=True)
    return pipe


def seed_for(sound_id: str, offset: int) -> int:
    return int(hashlib.sha1(sound_id.encode()).hexdigest()[:8], 16) + offset * 1000003


def main():
    p = argparse.ArgumentParser(description="Génère les sons du jeu")
    p.add_argument("--only", help="sons séparés par des virgules (voir sounds.json)")
    p.add_argument("--force", action="store_true", help="refaire même si le son existe déjà dans le jeu")
    p.add_argument("--essais", type=int, default=0, help="nombre d'essais par son (par défaut : 2 par variante + 2)")
    p.add_argument("--steps", type=int, default=100, help="qualité (plus = mieux et plus lent)")
    p.add_argument("--seed", type=int, default=0, help="change le tirage")
    p.add_argument("--garder", action="append", default=[], help="son=numéros : garder ces essais-là")
    p.add_argument("--ecouter", action="store_true", help="refaire la page d'écoute et l'ouvrir")
    args = p.parse_args()

    sounds = load_sounds()
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = read_manifest()

    if args.garder or args.ecouter:
        for g in args.garder:
            sid, _, nums = g.partition("=")
            if sid not in sounds:
                sys.exit(f"Son inconnu : {sid}")
            numbers = [int(n) for n in nums.split(",") if n.strip()]
            missing = [n for n in numbers if not (TRIALS / sid / f"{n}.wav").exists()]
            if missing or not numbers:
                sys.exit(f"{sid} : essai(s) introuvable(s) {missing or nums}")
            keep(sid, sounds[sid], numbers, manifest)
            print(f"{sid} : essais {numbers} gardés")
        (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding="utf-8")
        page = write_page(sounds)
        if args.ecouter:
            open_file(page)
        return

    wanted = sounds
    if args.only:
        ids = [s.strip() for s in args.only.split(",") if s.strip()]
        unknown = [s for s in ids if s not in sounds]
        if unknown:
            sys.exit("Sons inconnus : " + ", ".join(unknown) + "\nSons possibles : " + ", ".join(sounds))
        wanted = {s: sounds[s] for s in ids}
    todo = {k: v for k, v in wanted.items() if args.force or not manifest.get(k)}
    if not todo:
        print("Rien à faire : tous ces sons sont déjà dans le jeu (ajoutez --force pour les refaire).")
        return

    print(f"{len(todo)} son(s) à générer")
    print("Chargement du modèle (le premier lancement télécharge environ 5 Go)...")
    import torch
    pipe = load_pipeline()
    sr = pipe.vae.sampling_rate
    start = time.time()
    for i, (sid, spec) in enumerate(todo.items(), 1):
        t0 = time.time()
        n = args.essais or spec["variants"] * 2 + 2
        if spec["kind"] == "music":
            n = args.essais or 3
        folder = TRIALS / sid
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.wav"):
            old.unlink()
        # A little room after short sounds: the model ends them more naturally, the cleaning cuts the rest
        seconds = spec["seconds"] if spec["kind"] == "music" else max(1.5, spec["seconds"] + 0.6)
        results = []
        for k in range(1, n + 1):
            gen = torch.Generator("cuda").manual_seed(seed_for(sid, args.seed * 100 + k))
            audio = pipe(prompt=spec["prompt"], negative_prompt=NEGATIVE[spec["kind"]],
                         num_inference_steps=args.steps, audio_end_in_s=seconds,
                         num_waveforms_per_prompt=1, generator=gen).audios[0]
            a, score = clean(audio.float().cpu().numpy(), sr, spec)
            write_wav(folder / f"{k}.wav", a, sr)
            results.append((score, k))
        best = sorted(k for _, k in sorted(results, reverse=True)[: spec["variants"]])
        keep(sid, spec, best, manifest)
        (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding="utf-8")
        left = (time.time() - start) / i * (len(todo) - i)
        print(f"[{i}/{len(todo)}] {sid} : {n} essais, gardés {best} ({time.time() - t0:.0f}s)"
              f" - reste environ {int(left // 60)} min", flush=True)
    page = write_page(sounds)
    print(f"Terminé en {int((time.time() - start) // 60)} min. Écoutez les essais : {page}")
    open_file(page)


def open_file(path):
    try:
        import os
        os.startfile(path)  # Windows
    except Exception:
        print(path)


if __name__ == "__main__":
    main()
