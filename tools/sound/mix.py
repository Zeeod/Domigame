"""
Monte les sons du jeu à partir de vrais enregistrements (tools/sound/mix.json).

Chaque version d'un son est faite de couches : un enregistrement, son départ (s), son volume (dB), sa
hauteur (1 = normale, 0.5 = une octave plus bas), un filtre éventuel. Le tout passe dans la même petite
salle en bois, puis est mis au même niveau. Les enregistrements restent hors du dépôt (public) :
leurs licences interdisent souvent de les redistribuer tels quels.

  python mix.py               monte tout dans <sons>/montages et écrit la page <sons>/ecoute.html
  python mix.py --only coins  seulement ces sons
"""
import argparse, base64, html, json, os
from pathlib import Path
import lameenc
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

HERE = Path(__file__).resolve().parent
LIB = Path(os.environ.get("DOMINION_SONS", HERE.parent.parent.parent / "DomigameArt" / "sons"))
SR = 44100
PEAK = 10 ** (-1 / 20)


def read(name):
    a, sr = sf.read(LIB / name, always_2d=True, dtype="float32")
    a = a[:, :2] if a.shape[1] > 1 else np.repeat(a, 2, axis=1)
    if sr != SR:
        g = np.gcd(sr, SR)
        a = resample_poly(a, SR // g, sr // g, axis=0)
    loud = np.nonzero(np.abs(a).max(axis=1) > np.abs(a).max() * 0.01)[0]
    return a[max(0, loud[0] - 60):loud[-1] + 200] if len(loud) else a


def pitched(a, rate):
    if rate == 1:
        return a
    x = np.arange(0, len(a) - 1, rate)
    return np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], axis=1)


def layer(l):
    a = pitched(read(l["file"]), l.get("pitch", 1))
    if "from" in l or "to" in l:
        a = a[int(l.get("from", 0) * SR):int(l["to"] * SR) if "to" in l else None].copy()
    for key, kind in (("low", "highpass"), ("high", "lowpass")):  # keeps what is above low, below high
        if key in l:
            a = sosfilt(butter(2, l[key], kind, fs=SR, output="sos"), a, axis=0)
    if l.get("reverse"):
        a = a[::-1]
    n = min(len(a), int(SR * l.get("fade", 0.03)))
    a = a.copy()
    a[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    # Same level for every recording before its own gain
    a *= 10 ** (l.get("gain", 0) / 20) * 0.5 / max(1e-6, np.abs(a).max())
    return a


def room(seconds, rng):
    t = np.arange(int(SR * seconds)) / SR
    ir = rng.normal(size=(len(t), 2)) * np.exp(-6.9 * t / seconds)[:, None]
    ir = sosfilt(butter(1, [180, 3800], "bandpass", fs=SR, output="sos"), ir, axis=0)
    ir[:int(SR * 0.008)] = 0
    return ir / np.sqrt((ir ** 2).sum())


def mix(version, spec):
    layers = [(int(l.get("at", 0) * SR), layer(l)) for l in version["layers"]]
    wet, size = version.get("room", spec.get("room", [0.12, 0.35]))
    out = np.zeros((max(s + len(a) for s, a in layers) + int(SR * size), 2))
    for s, a in layers:
        out[s:s + len(a)] += a
    out += wet * fftconvolve(out, room(size, np.random.default_rng(7)), axes=0)[:len(out)]
    # Loudness of the strongest 80 ms, then a soft limit: impacts stay full, never harsh
    w = int(SR * 0.08)
    power = np.convolve((out ** 2).mean(axis=1), np.ones(w) / w, "same")
    out *= 10 ** (spec.get("level", -15) / 20) / np.sqrt(power.max())
    out = np.tanh(out / PEAK) * PEAK
    loud = np.nonzero(np.abs(out).max(axis=1) > 0.0015)[0]
    out = out[:loud[-1] + 1]
    n = min(len(out), int(SR * 0.04))
    out[-n:] *= np.linspace(1, 0, n)[:, None]
    return out


def mp3(a):
    e = lameenc.Encoder()
    e.set_bit_rate(160); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); e.silence()
    return bytes(e.encode((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes()) + e.flush())


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--only", default="")
    only = [x for x in p.parse_args().only.split(",") if x]
    specs = json.loads((HERE / "mix.json").read_text(encoding="utf-8"))
    out = LIB / "montages"
    out.mkdir(parents=True, exist_ok=True)
    cards = []
    for sid, spec in specs.items():
        rows = []
        for i, v in enumerate(spec["versions"]):
            f = out / f"{sid}_{'ABCDEF'[i]}.mp3"
            if not f.exists() or not only or sid in only:
                a = mix(v, spec)
                f.write_bytes(mp3(a))
                print(f"{f.name:22} {len(a) / SR:4.2f} s  crête {np.abs(a).max():.2f}")
            data = base64.b64encode(f.read_bytes()).decode()
            rows.append(f'<button data-son="{sid}" data-v="{"ABCDEF"[i]}" data-a="data:audio/mpeg;base64,{data}"><b>{"ABCDEF"[i]}</b>{html.escape(v["name"])}</button>')
        cards.append(f'<section><h2>{html.escape(spec["title"])}</h2><p>{html.escape(spec["when"])}</p><div>{"".join(rows)}</div></section>')
    page = (HERE / "ecoute.html").read_text(encoding="utf-8").replace("<!--SONS-->", "\n".join(cards))
    (LIB / "ecoute.html").write_text(page, encoding="utf-8")
    print("Page d'écoute :", LIB / "ecoute.html")


if __name__ == "__main__":
    main()
