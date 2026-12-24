"""
Compose les musiques du jeu avec l'IA de musique du PC (ACE-Step 1.5 XL, licence MIT, dans ComfyUI), puis les met au
même niveau et les convertit en MP3 dans data/sounds (tune_*.mp3, hors du dépôt comme les autres sons).

  1. lancer « Studio Musique »
  2. python musiques.py composer [--only accueil,port] [--prises 2]     brouillons FLAC (environ 3 min chacun)
  3. python musiques.py monter                                          choisit la prise la plus propre et l'installe

Le choix d'une prise se force dans PRISES : {"accueil_1": 2}.
"""
import argparse, json, os, sys, time, urllib.request
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "data" / "sounds"
DRAFTS = Path(os.environ.get("DOMINION_MUSIQUE", HERE.parent.parent.parent / "DomigameArt" / "musique"))
API = "http://127.0.0.1:8188"
COMMON = "medieval instrumental, acoustic period instruments, natural room reverb, warm recording, high quality, no vocals, no drums machine, no synthesizer"
# nom: (style, tempo, tonalité, mesure, durée en s)
TUNES = {
    "accueil_1": ("epic noble medieval main theme, memorable melody, solo wooden flute then full ensemble, hurdy-gurdy drone, lute arpeggios, strings, french horns, frame drum, majestic, hopeful, kingdom at dawn", 84, "D minor", "4", 150),
    "accueil_2": ("gentle medieval ballad, celtic harp and recorder duet, soft viola da gamba, nostalgic, starry night over a castle, slow and beautiful melody", 72, "G major", "3", 140),
    "taverne_1": ("lively medieval tavern dance, fiddle, lute strumming, tin whistle, bodhran, tambourine, hurdy-gurdy, joyful folk jig, foot tapping", 112, "G major", "6", 140),
    "taverne_2": ("relaxed medieval tavern music, fingerpicked lute, wooden recorder, soft hand drum, cosy fireplace evening, friendly, playful melody", 92, "D major", "4", 140),
    "port_1": ("medieval sea voyage folk music, concertina, fiddle, low whistle, acoustic guitar, bodhran, rolling waves rhythm, adventurous sailors, nautical", 98, "A minor", "6", 140),
    "chateau_1": ("royal medieval court dance, renaissance pavane, harpsichord, viols consort, recorder ensemble, soft sackbut and cornett, tabor drum, elegant, stately", 88, "F major", "4", 140),
    "foret_1": ("mystical medieval forest music, celtic harp, wooden flute, nyckelharpa, soft hand percussion, pastoral, enchanted woodland, peaceful", 80, "E minor", "3", 140),
    "crypte_1": ("dark medieval ambient music, low viola da gamba, psaltery, distant bells, dulcimer, slow frame drum, mysterious catacombs, haunting melody", 66, "C minor", "4", 140),
    "jardin_1": ("traditional japanese garden music, koto, shakuhachi flute, shamisen, soft taiko, tranquil, feudal japan, cherry blossoms", 76, "D minor", "4", 140),
    "finale_1": ("tense medieval battle preparation, driving frame drums, war drums, low strings ostinato, hurdy-gurdy, urgent, suspenseful, final confrontation", 120, "D minor", "4", 120),
    "victoire_1": ("triumphant medieval victory fanfare and celebration, brass, natural trumpets, bells, tambourine, fiddles, joyful royal feast", 116, "D major", "4", 50),
}
PRISES = {}


def call(path, body=None):
    r = urllib.request.Request(API + path, json.dumps(body).encode() if body else None, {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=30))


def graph(name, seed):
    style, bpm, key, beats, seconds = TUNES[name]
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "acestep_v1.5_xl_sft_bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "DualCLIPLoader", "inputs": {"clip_name1": "qwen_0.6b_ace15.safetensors", "clip_name2": "qwen_1.7b_ace15.safetensors", "type": "ace", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "ace_1.5_vae.safetensors"}},
        "4": {"class_type": "TextEncodeAceStepAudio1.5", "inputs": {"clip": ["2", 0], "tags": f"{style}, {COMMON}", "lyrics": "[Instrumental]", "seed": seed, "bpm": bpm, "duration": seconds,
              "timesignature": beats, "language": "unknown", "keyscale": key, "generate_audio_codes": True, "cfg_scale": 2, "temperature": .85, "top_p": .9, "top_k": 0, "min_p": 0}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "6": {"class_type": "EmptyAceStep1.5LatentAudio", "inputs": {"seconds": seconds, "batch_size": 1}},
        "7": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3, "sampling": "flow"}},
        "8": {"class_type": "KSampler", "inputs": {"model": ["7", 0], "seed": seed, "steps": 50, "cfg": 7, "sampler_name": "euler", "scheduler": "simple", "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0], "denoise": 1}},
        "9": {"class_type": "VAEDecodeAudio", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
        "10": {"class_type": "SaveAudio", "inputs": {"audio": ["9", 0], "filename_prefix": f"{name}-p{seed}"}},
    }


def compose(names, takes):
    jobs = []
    for take in range(1, takes + 1):
        for n in names:
            if list(DRAFTS.glob(f"{n}-p{take}_*.flac")):
                continue
            r = call("/prompt", {"prompt": graph(n, take)})
            jobs.append((f"{n} prise {take}", r["prompt_id"], time.time()))
    print(len(jobs), "morceaux en file", flush=True)
    failed = 0
    for label, pid, _ in jobs:
        while pid not in (h := call(f"/history/{pid}")):
            time.sleep(3)
        ok = h[pid]["status"]["status_str"] == "success"
        failed += not ok
        print(time.strftime("%H:%M:%S"), label, "ok" if ok else json.dumps(h[pid]["status"])[-600:], flush=True)
    return failed


def measure(a, sr):
    """Low is good: clipped, holes of silence, or noise instead of notes"""
    mono = a.mean(axis=1)
    k = sr // 2
    rms = np.array([np.sqrt((mono[i:i + k] ** 2).mean()) for i in range(0, len(mono) - k, k)])
    body = rms[2:-8]
    holes = float((body < rms.max() * 0.02).mean())
    clipped = float((np.abs(a) > 0.999).mean())
    flat = []
    for i in range(sr, len(mono) - 4096, sr):
        p = np.abs(np.fft.rfft(mono[i:i + 4096] * np.hanning(4096)))[20:900] ** 2 + 1e-12
        flat.append(np.exp(np.log(p).mean()) / p.mean())
    return {"trous": round(holes, 3), "sature": round(clipped, 5), "bruit": round(float(np.mean(flat)), 4), "niveau": round(float(20 * np.log10(np.sqrt((mono ** 2).mean()) + 1e-9)), 1)}


def install(names):
    import lameenc, soundfile as sf
    manifest = OUT / "manifest.json"
    known = json.loads(manifest.read_text("utf-8"))
    known = {k: v for k, v in known.items() if not k.startswith("tune_")}
    for n in TUNES:
        base, number = n.rsplit("_", 1)
        if n in names:
            takes = {}
            for f in sorted(DRAFTS.glob(f"{n}-p*_*.flac")):
                a, sr = sf.read(f, always_2d=True, dtype="float32")
                takes[int(f.name.split("-p")[1].split("_")[0])] = (a, sr, measure(a, sr))
            if not takes:
                continue
            for t, (_, _, m) in takes.items():
                print(f"{n} prise {t}", m)
            best = PRISES.get(n) or min(takes, key=lambda t: takes[t][2]["trous"] * 10 + takes[t][2]["sature"] * 100 + takes[t][2]["bruit"])
            a, sr, _ = takes[best]
            loud = np.nonzero(np.abs(a).max(axis=1) > 0.004)[0]
            a = a[max(0, loud[0] - sr // 20):loud[-1] + sr // 4].copy()
            a -= a.mean(axis=0)
            # Same level for all, then soft peaks
            a *= 10 ** (-18 / 20) / np.sqrt((a ** 2).mean())
            peak = np.abs(a).max()
            if peak > 0.89:
                a = np.tanh(a / 0.89) * 0.89
            fade_in, fade_out = int(sr * 0.05), int(sr * 3)
            a[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
            a[-fade_out:] *= (np.linspace(1, 0, fade_out) ** 1.5)[:, None]
            e = lameenc.Encoder()
            e.set_bit_rate(144); e.set_in_sample_rate(sr); e.set_channels(2); e.set_quality(2)
            (OUT / f"tune_{n}.mp3").write_bytes(e.encode((a * 32767).astype("<i2").tobytes()) + e.flush())
            print(f"  -> tune_{n}.mp3 prise {best}, {len(a) / sr:.0f} s")
        if (OUT / f"tune_{n}.mp3").exists():
            known[f"tune_{base}"] = max(known.get(f"tune_{base}", 0), int(number))
    manifest.write_text(json.dumps(known), "utf-8")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["composer", "monter"])
    p.add_argument("--only", default="")
    p.add_argument("--prises", type=int, default=2)
    o = p.parse_args()
    names = [n for n in TUNES if not o.only or any(n.startswith(x) for x in o.only.split(","))]
    sys.exit(compose(names, o.prises) if o.action == "composer" else install(names))
