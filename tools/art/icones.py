"""
Détoure les petits objets peints sur fond noir (scene.py icones) pour l'interface.

  python icones.py E:/DomigameArt/icones client/theme/icones 1 [nom=graine[:seuil[!]] ...]   (! : ne garde que le plus gros morceau)

Jeu actuel : python icones.py E:/DomigameArt/icones client/theme/icones 1 coffre=1:55 livre=1:55 parchemin=1:75 epees=1:35 lanterne=1:55 lettre=1:45 "des=1:120!"
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, dst, seed, *picked = sys.argv[1:]
picked = dict(p.split("=") for p in picked)
Path(dst).mkdir(parents=True, exist_ok=True)
for name in sorted({f.stem.rsplit("_", 1)[0] for f in Path(src).glob("*_*.png")}):
    n, _, margin = picked.get(name, seed).partition(":")
    alone, margin = margin.endswith("!"), margin.rstrip("!")
    f = Path(src) / f"{name}_{n}.png"
    if not f.exists():
        continue
    a = np.asarray(Image.open(f).convert("RGB")).astype(float)
    # Dark leather and wax have colour, the background has none
    lum = a.max(2) + 1.1 * (a.max(2) - a.min(2))
    edge = np.concatenate([lum[:12].ravel(), lum[-12:].ravel(), lum[:, :12].ravel(), lum[:, -12:].ravel()])
    level = np.percentile(edge, 75) + float(margin or 13)
    # The background is what the dark reaches from the border: dark hollows inside the object stay
    dark = nd.gaussian_filter(lum, 1.2) < level
    lab, _ = nd.label(dark)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    out = np.isin(lab, border[border > 0])
    body = nd.binary_opening(nd.binary_fill_holes(~out), iterations=2)
    lab, n = nd.label(body)
    if n > 1:
        size = nd.sum(body, lab, range(1, n + 1))
        body = np.isin(lab, 1 + np.flatnonzero(size > size.max() * (0.99 if alone else 0.06)))
    alpha = np.clip(nd.gaussian_filter(nd.binary_erosion(body, iterations=1).astype(float), 1.3), 0, 1)
    ys, xs = np.where(alpha > 0.4)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    side = int(max(y1 - y0, x1 - x0) * 1.04)
    im = Image.fromarray(np.dstack([a, alpha * 255]).astype(np.uint8), "RGBA").crop((x0, y0, x1, y1))
    sq = Image.new("RGBA", (side, side))
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    sq.resize((160, 160), Image.LANCZOS).save(Path(dst) / f"{name}.webp", quality=90, method=6)
    print(name, side)
