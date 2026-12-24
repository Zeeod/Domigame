"""
Monte les sons du jeu à partir de vrais enregistrements (tools/sound/mix.json).

Chaque son a plusieurs versions, tirées au hasard dans le jeu. Une version est faite de couches
[source, départ (s), volume (dB), hauteur, début de l'extrait (s), fin de l'extrait (s), options], où 1 = hauteur
normale et 0.5 = une octave plus bas. Options : "low" / "high" (garde ce qui est au-dessus / au-dessous, en Hz),
"in" / "fade" (montée et descente, s), "reverse". Le tout passe dans la même petite salle en bois, puis est mis
au même niveau. "loop" fait une boucle sans couture (ambiances).

Les enregistrements restent hors du dépôt, qui est public : la licence de Sonniss interdit de les
redistribuer. Les montages vont dans data/sounds (ignoré par git), que le serveur du jeu donne à la page.

  python mix.py                      monte tout dans data/sounds et écrit la page <sons>/ecoute.html
  python mix.py --only coins,gold    seulement ces sons
"""
import argparse, base64, functools, html, json, os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import lameenc
import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter
from scipy.signal import istft, stft, butter, fftconvolve, resample_poly, sosfilt

HERE = Path(__file__).resolve().parent
LIB = Path(os.environ.get("DOMINION_SONS", HERE.parent.parent.parent / "DomigameArt" / "sons"))
OUT = HERE.parent.parent / "data" / "sounds"
SR = 44100
PEAK = 10 ** (-1 / 20)
LETTERS = "ABCDEF"




@functools.lru_cache(None)
def find(pattern):
    folder, _, stem = pattern.partition("/")
    hits = [f for f in sorted((LIB / folder).rglob("*")) if f.name.startswith(stem) and f.suffix in (".wav", ".ogg")]
    if not hits:
        raise SystemExit(f"Enregistrement introuvable : {pattern}")
    return hits[0]


def read(pattern, start, end):
    f = find(pattern)
    sr = sf.info(f).samplerate
    a, _ = sf.read(f, start=int(start * sr), stop=int(end * sr) if end else None, always_2d=True, dtype="float32")
    a = a if a.shape[1] == 2 else np.repeat(a[:, :1], 2, axis=1)
    if sr != SR:
        g = np.gcd(sr, SR)
        a = resample_poly(a, SR // g, sr // g, axis=0)
    loud = np.nonzero(np.abs(a).max(axis=1) > np.abs(a).max() * 0.02)[0]
    return a[max(0, loud[0] - 60):loud[-1] + 200]


def clean(a, keep):
    """Removes what never stops (wind, hiss, rain): each frequency only passes when it rises above its usual level"""
    size, hop = 2048, 512
    f, t, z = stft(a.T, SR, nperseg=size, noverlap=size - hop)
    power = uniform_filter(np.abs(z).mean(axis=0), (5, 5))
    usual = np.percentile(power, 60, axis=1, keepdims=True) + 1e-12
    mask = np.clip((power / usual - keep) / keep, 0, 1)
    mask = uniform_filter(mask, (3, 7))
    _, out = istft(z * mask, SR, nperseg=size, noverlap=size - hop)
    out = out.T[:len(a)]
    return np.pad(out, ((0, len(a) - len(out)), (0, 0)))


def layer(spec, sources):
    src, at, gain, pitch, start, end, o = (list(spec) + [0, 0, 1, 0, None, {}][len(spec) - 1:])[:7]
    a = read(sources[src], start, end)
    if pitch != 1:
        x = np.arange(0, len(a) - 1, pitch)
        a = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], axis=1)
    if "clean" in o:
        a = clean(a, o["clean"])
    for key, kind in (("low", "highpass"), ("high", "lowpass")):
        if key in o:
            a = sosfilt(butter(2, o[key], kind, fs=SR, output="sos"), a, axis=0)
    a = a[::-1].copy() if o.get("reverse") else a.copy()
    n = min(len(a), int(SR * o.get("in", 0.002)))
    a[:n] *= np.linspace(0, 1, n)[:, None]
    n = min(len(a), int(SR * o.get("fade", min(0.5, len(a) / SR * 0.5) if end else 0.03)))
    a[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
    # Same level for every recording before its own gain
    a *= 10 ** (gain / 20) * 0.5 / max(1e-6, np.abs(a).max())
    return int(at * SR), a


def room(seconds):
    rng = np.random.default_rng(7)
    t = np.arange(int(SR * seconds)) / SR
    ir = rng.normal(size=(len(t), 2)) * np.exp(-6.9 * t / seconds)[:, None]
    ir = sosfilt(butter(1, [180, 3800], "bandpass", fs=SR, output="sos"), ir, axis=0)
    ir[:int(SR * 0.008)] = 0
    return ir / np.sqrt((ir ** 2).sum())


def mix(version, spec, sources):
    layers = [layer(l, sources) for l in version["layers"]]
    wet, size = version.get("room", spec.get("room", [0.12, 0.35]))
    out = np.zeros((max(s + len(a) for s, a in layers) + int(SR * size), 2))
    for s, a in layers:
        out[s:s + len(a)] += a
    if wet:
        out += wet * fftconvolve(out, room(size), axes=0)[:len(out)]
    # Loudness of the strongest 80 ms, then a soft limit: impacts stay full, never harsh
    w = int(SR * 0.08)
    power = np.convolve((out ** 2).mean(axis=1), np.ones(w) / w, "same")
    out *= 10 ** (spec.get("level", -15) / 20) / np.sqrt(power.max())
    out = np.tanh(out / PEAK) * PEAK
    if "loop" in spec:  # the end fades into the beginning
        n, x = int(SR * spec["loop"]), int(SR * 3)
        k = np.linspace(0, 1, x)[:, None]
        body = out[:n].copy()
        body[:x] = out[:x] * np.sqrt(k) + out[n:n + x] * np.sqrt(1 - k)
        return body
    loud = np.nonzero(np.abs(out).max(axis=1) > 0.002)[0]
    out = out[:loud[-1] + 1]
    n = min(len(out), int(SR * 0.04))
    out[-n:] *= np.linspace(1, 0, n)[:, None]
    return out


def mp3(a, rate):
    e = lameenc.Encoder()
    e.set_bit_rate(rate); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); e.silence()
    return bytes(e.encode((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes()) + e.flush())


def job(args):
    sid, i, spec, sources = args
    a = mix(spec["versions"][i], spec, sources)
    (OUT / f"{sid}_{i + 1}.mp3").write_bytes(mp3(a, 96 if "loop" in spec else 128))
    return f"{sid + ' ' + LETTERS[i]:18} {len(a) / SR:5.2f} s  crête {np.abs(a).max():.2f}"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--only", default="")
    only = [x for x in p.parse_args().only.split(",") if x]
    data = json.loads((HERE / "mix.json").read_text(encoding="utf-8"))
    specs, sources = data["sounds"], data["sources"]
    for s in sources.values():
        find(s)
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(sid, i, s, sources) for sid, s in specs.items() if not only or sid in only for i in range(len(s["versions"]))]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(job, jobs):
            print(line)
    # The tunes are made by musiques.py
    known = json.loads((OUT / "manifest.json").read_text("utf-8")) if (OUT / "manifest.json").exists() else {}
    tunes = {k: n for k, n in known.items() if k.startswith("tune_")}
    (OUT / "manifest.json").write_text(json.dumps({**{k: len(s["versions"]) for k, s in specs.items()}, **tunes}), encoding="utf-8")
    page(specs)


def page(specs):
    parts = []
    for sid, spec in specs.items():
        rows = []
        for i, v in enumerate(spec["versions"]):
            b = base64.b64encode((OUT / f"{sid}_{i + 1}.mp3").read_bytes()).decode()
            rows.append(f'<span><button class="play" data-a="data:audio/mpeg;base64,{b}"><b>{LETTERS[i]}</b>{html.escape(v["name"])}</button>'
                        f'<button class="no" data-n="{sid} {LETTERS[i]}" aria-label="Je n\'aime pas">✕</button></span>')
        parts.append(f'<section><h2>{html.escape(spec["title"])}</h2><p>{html.escape(spec["when"])}</p><div>{"".join(rows)}</div></section>')
    text = (HERE / "ecoute.html").read_text(encoding="utf-8").replace("<!--SONS-->", "\n".join(parts))
    (LIB / "ecoute.html").write_text(text, encoding="utf-8")
    print("Page d'écoute :", LIB / "ecoute.html")


if __name__ == "__main__":
    main()
