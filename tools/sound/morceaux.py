"""Prépare les musiques du jeu : même niveau, silences retirés, MP3 plus léger sans les informations d'origine.
python morceaux.py <dossier des originaux>   lit morceaux.json, écrit data/sounds/morceau_*.mp3 et morceaux.json (hors du dépôt)"""
import json, os, sys
from pathlib import Path
import lameenc
import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "data" / "sounds"
LEVEL = -20  # dB


def prepare(src, dst):
    a, sr = sf.read(src, dtype="float32", always_2d=True)
    a = np.repeat(a, 2, 1) if a.shape[1] == 1 else a[:, :2]
    heard = np.nonzero(np.abs(a).max(1) > 0.004)[0]
    a = a[heard[0]:heard[-1] + 1]
    a = a * min(10 ** (LEVEL / 20) / np.sqrt((a ** 2).mean()), 0.95 / np.abs(a).max())
    n = int(sr * 1.5)
    a[-n:] *= np.linspace(1, 0, n)[:, None]
    e = lameenc.Encoder()
    e.set_bit_rate(128); e.set_in_sample_rate(sr); e.set_channels(2); e.set_quality(2); e.silence()
    dst.write_bytes(bytes(e.encode((a * 32767).astype("<i2").tobytes()) + e.flush()))
    return round(len(a) / sr), 20 * np.log10(np.sqrt((a ** 2).mean()))


def main():
    originals = Path(sys.argv[1])
    listed = []
    tunes = json.loads((HERE / "morceaux.json").read_text("utf-8"))
    for id, (file, name, place) in ((k, v) for k, v in tunes.items() if k[0] != "_"):
        dst = OUT / f"morceau_{id}.mp3"
        seconds, level = prepare(originals / file, dst)
        listed.append({"id": id, "name": name, "place": place, "s": seconds, "v": format(int(os.path.getmtime(dst)), "x")})
        print(f"{name:28} {place:8} {seconds // 60}:{seconds % 60:02} {level:.1f} dB {dst.stat().st_size // 1024} Ko")
    (OUT / "morceaux.json").write_text(json.dumps(listed, ensure_ascii=False, indent=1), "utf-8")


if __name__ == "__main__":
    main()
