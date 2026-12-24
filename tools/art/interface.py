"""
Fabrique les matières et les cadres de l'interface médiévale (client/theme/*.webp) : chaque pièce est une forme
en relief (or, fer, émail, cuir, bois, parchemin) éclairée d'en haut à gauche, comme un objet photographié.

  python interface.py            tout refaire
  python interface.py planche.png   et une planche pour juger
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(os.environ.get("SORTIE") or Path(__file__).resolve().parents[2] / "client" / "theme")
S = 2  # pieces are drawn at twice their size on screen
rng = np.random.default_rng(12)


def noise(h, w, power=1.6, sx=1.0, sy=1.0, seed=None):
    """Cloudy noise without seam (made in frequencies); sx, sy stretch it. Mean 0, deviation 1"""
    r = np.random.default_rng(seed) if seed is not None else rng
    fy, fx = np.fft.fftfreq(h)[:, None] * h * sy, np.fft.rfftfreq(w)[None] * w * sx
    amp = 1 / np.maximum(1, np.sqrt(fx ** 2 + fy ** 2)) ** power
    amp[0, 0] = 0
    f = amp * np.exp(2j * np.pi * r.random((h, w // 2 + 1)))
    n = np.fft.irfft2(f, (h, w))
    return (n - n.mean()) / n.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def light(height, albedo, metal=0.0, shine=30.0, gloss=0.5, wrap=False):
    """height in px, albedo h,w,3 (0..1) -> lit colour. Light from the top left"""
    if wrap:
        gx, gy = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2, (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    else:
        gy, gx = np.gradient(height)
    n = np.stack([-gx, -gy, np.ones_like(height)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    l = np.array([-0.42, -0.62, 0.66])
    l /= np.linalg.norm(l)
    half = l + np.array([0, 0, 1.0])
    half /= np.linalg.norm(half)
    diff = np.clip(n @ l, 0, 1)[..., None]
    spec = (np.clip(n @ half, 0, 1) ** shine)[..., None] * gloss
    # The room reflected in metal: bright above, dark below, with a horizon
    up = -n[..., 1]
    room = (0.55 + 0.5 * smooth(-0.25, 0.75, up) - 0.32 * smooth(0.1, 0.8, -up))[..., None]
    matte = albedo * (0.28 + 0.95 * diff)
    metallic = albedo * (0.25 + 0.55 * diff) * (0.6 + room)
    return matte * (1 - metal) + metallic * metal + spec * (albedo * metal + (1 - metal) * 0.8)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


def save(name, colour, alpha=None, quality=90):
    c = np.clip(colour, 0, 1) ** (1 / 2.2)
    if alpha is not None:
        c = np.concatenate([c, np.clip(alpha, 0, 1)[..., None]], -1)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(OUT / f"{name}.webp", quality=quality, method=6)
    return c


def rounded(size, radius, inset=0.0):
    """Distance to the edge of a rounded square: positive inside, in px"""
    c = np.arange(size) + 0.5 - size / 2
    x, y = np.meshgrid(np.abs(c), np.abs(c))
    b = size / 2 - inset - radius
    qx, qy = x - b, y - b
    return radius - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))


def ridge(d, a, b, high):
    """A round moulding between the distances a and b"""
    t = np.clip((d - a) / (b - a), 0, 1)
    return high * np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1))


def worn_gold(size, seed):
    n, fine = noise(size, size, 1.7, seed=seed), noise(size, size, 0.6, seed=seed + 1)
    base = rgb("#c9983f")[None, None] * (1 + 0.13 * n[..., None] + 0.05 * fine[..., None])
    grime = smooth(0.6, 2.0, n)[..., None]
    return base * (1 - grime * 0.45) + rgb("#3a2410") * grime * 0.35, fine * 0.05


# ------------------------------------------------------------------ seamless materials
def leather(name, colour, n=512, deep=1.0):
    from numpy.fft import irfft2, rfft2
    # Grain of leather: cells around random points
    k = 2600
    p = np.random.default_rng(5).random((k, 2)) * n
    y, x = np.mgrid[0:n, 0:n]
    best, second = np.full((n, n), 1e9), np.full((n, n), 1e9)
    r = 26
    for px, py in p:
        xs, ys = np.arange(int(px) - r, int(px) + r) % n, np.arange(int(py) - r, int(py) + r) % n
        dx, dy = np.arange(int(px) - r, int(px) + r) - px, np.arange(int(py) - r, int(py) + r) - py
        d = np.hypot(*np.meshgrid(dx, dy))
        ix = np.ix_(ys, xs)
        b, s = best[ix], second[ix]
        second[ix] = np.where(d < b, b, np.minimum(s, d))
        best[ix] = np.minimum(b, d)
    crease = smooth(0, 2.6, second - best)
    h = crease * 1.1 * deep + noise(n, n, 1.2, seed=6) * 0.12
    big = noise(n, n, 1.9, seed=7)
    a = rgb(colour)[None, None] * (1 + 0.16 * big[..., None]) * (0.72 + 0.28 * crease[..., None])
    return save(name, light(h, a, shine=18, gloss=0.035, wrap=True), quality=82)


def wood(name, colour, dark, n=768, plank=192, seed=20, sideways=False):
    """Waxed planks: grain stretched along the plank, a knot here and there, a joint between two planks"""
    y, x = np.mgrid[0:n, 0:n].astype(float)
    h, a = np.zeros((n, n)), np.zeros((n, n, 3))
    for i in range(n // plank):
        s = slice(i * plank, (i + 1) * plank)
        warp = noise(n, n, 2.1, sx=2.4, sy=0.5, seed=seed + i)[:, s]
        u = (x[:, s] - i * plank) / plank
        rings = np.sin((u * 9 + warp * 1.15) * 2 * np.pi) * 0.5 + np.sin((u * 23 + warp * 2.6) * 2 * np.pi) * 0.25
        fibre = noise(n, n, 0.75, sx=0.12, sy=2.6, seed=seed + 50 + i)[:, s]
        pores = smooth(1.1, 2.3, noise(n, n, 0.55, sx=0.1, sy=1.9, seed=seed + 90 + i)[:, s])
        tone = 0.5 + 0.24 * rings + 0.13 * fibre
        col = rgb(dark) + (rgb(colour) - rgb(dark)) * np.clip(tone, 0, 1.25)[..., None]
        a[:, s] = col * (0.86 + 0.28 * np.random.default_rng(seed + i).random()) * (1 - 0.55 * pores[..., None])
        edge = np.minimum(u, 1 - u) * plank
        h[:, s] = 0.35 * rings * 0.4 + 0.16 * fibre - 0.7 * pores + 3.2 * smooth(0, 5, edge)
        a[:, s] *= (0.25 + 0.75 * smooth(0.3, 3.5, edge))[..., None]
    c = light(h, a, shine=26, gloss=0.03, wrap=True)
    if sideways:
        c = c.transpose(1, 0, 2)
    return save(name, c, quality=80)


def parchment(name, n=640):
    big, fine, fibre = noise(n, n, 1.9, seed=40), noise(n, n, 0.9, seed=41), noise(n, n, 0.8, sx=0.2, sy=1.4, seed=42)
    t = smooth(-1.4, 2.4, big + 0.25 * fine)[..., None]
    a = rgb("#efe1bd") * (1 - t) + rgb("#d9c08c") * t
    a = a * (1 + 0.018 * fibre[..., None] + 0.015 * fine[..., None])
    return save(name, light(fine * 0.1 + fibre * 0.06, a, gloss=0, wrap=True) * 1.12, quality=82)


# ------------------------------------------------------------------ pieces cut in nine (border-image)
def frame(name, size=96, corner=True):
    """Gilded moulding of a panel: 20 px wide on screen, the middle is empty"""
    n = size * S
    d = rounded(n, 5 * S)
    gold, rough = worn_gold(n, 60)
    h = ridge(d, 0.5 * S, 7 * S, 3.1 * S) + ridge(d, 9.4 * S, 11.6 * S, 1.0 * S) + rough
    mask = np.maximum(smooth(0, 0.8 * S, d) * (1 - smooth(7 * S, 7.6 * S, d)), smooth(9.2 * S, 9.8 * S, d) * (1 - smooth(11.2 * S, 11.8 * S, d)))
    iron = smooth(0, 0.8 * S, d) * (1 - smooth(11 * S, 12 * S, d))
    if corner:
        # A chased boss at each corner: a lozenge with a bead, on the moulding
        c = np.arange(n) + 0.5
        x, y = np.meshgrid(np.minimum(c, n - c), np.minimum(c, n - c))
        cx = 9.5 * S
        dx, dy = np.abs(x - cx), np.abs(y - cx)
        loz = 11.5 * S - (dx + dy)
        r = np.hypot(dx, dy)
        petals = np.cos(np.arctan2(dy, dx) * 4) * 0.5 + 0.5
        hb = 3.4 * S * smooth(0, 2.6 * S, loz) - 1.5 * S * smooth(2.6 * S, 3.6 * S, loz) * smooth(2.4 * S, 3.4 * S, r) \
            + 2.4 * S * np.sqrt(np.clip(1 - (r / (3 * S)) ** 2, 0, 1)) + petals * 0.6 * S * smooth(2.6 * S, 4.2 * S, loz)
        inside = smooth(0, 0.8 * S, loz)
        h = np.maximum(h * (1 - inside), hb * inside + rough)
        mask = np.maximum(mask, inside)
        iron = np.maximum(iron, smooth(-2.5 * S, 0, loz) * (d > 0))
    lit = light(h, gold, metal=1, shine=42, gloss=1.0)
    base = np.broadcast_to(rgb("#120b05"), lit.shape)
    c = base * (1 - mask[..., None]) + lit * mask[..., None]
    # Its shadow on what it frames
    shade = 0.55 * (1 - smooth(11 * S, 20 * S, d)) * (d > 0)
    alpha = np.maximum(iron, shade)
    return save(name, c, alpha)


def button(name, colour, size=64, rim="gold", radius=7, dome=1.0):
    """Coloured enamel in a gilded rim, slightly domed"""
    n = size * S
    d = rounded(n, radius * S)
    if rim == "gold":
        metal, rough = worn_gold(n, 80)
    else:
        f = noise(n, n, 1.3, seed=81)
        metal, rough = rgb("#77706a") * (1 + 0.14 * f[..., None]), f * 0.12
    w = 3.4 * S
    in_rim = smooth(0, 0.7 * S, d) * (1 - smooth(w - 0.6 * S, w, d))
    hr = ridge(d, 0.2 * S, w, 1.9 * S) + rough
    ring = light(hr, metal, metal=1, shine=40, gloss=0.9)
    # Enamel: brighter above, a gleam near the upper edge, the rim's shadow around
    y = np.linspace(0, 1, n)[:, None]
    grain = noise(n, n, 0.9, seed=82)
    base = rgb(colour)[None, None] * (1.38 - 0.85 * smooth(0.02, 1.0, y))[..., None] * (1 + 0.05 * grain[..., None])
    hi = light(4.5 * S * dome * smooth(w, w + 7 * S, d) + grain * 0.10, base, shine=22, gloss=0.10)
    hi = hi * (0.38 + 0.62 * smooth(w, w + 4.2 * S, d))[..., None]
    c = hi * (1 - in_rim[..., None]) + ring * in_rim[..., None]
    c = c * smooth(-0.2 * S, 0.9 * S, d)[..., None]
    return save(name, c, smooth(-0.6, 0.6, d))


def rule(name, w=480, h=14):
    """A gilded line that fades at both ends, a bead in the middle"""
    W, H = w * S, h * S
    y, x = np.mgrid[0:H, 0:W] + 0.5
    x, y = (x - W / 2), (y - H / 2)
    loz = 5.6 * S - (np.abs(x) * 0.62 + np.abs(y))
    small = np.maximum.reduce([2.6 * S - (np.abs(np.abs(x) - o * S) + np.abs(y)) for o in (17,)])
    line = 0.8 * S - np.abs(y)
    hgt = np.maximum.reduce([2.2 * S * smooth(0, 3 * S, loz), 1.2 * S * smooth(0, 1.8 * S, small), 0.8 * S * smooth(0, 0.8 * S, line)])
    n = np.random.default_rng(3).normal(size=(H, W)) * 0.02
    c = light(hgt + n, np.broadcast_to(rgb("#d2a349"), (H, W, 3)), metal=1, shine=36, gloss=0.9)
    a = np.maximum.reduce([smooth(-0.5, 0.7, loz), smooth(-0.5, 0.7, small), smooth(-0.4, 0.6, line) * (np.abs(x) > 23 * S)])
    return save(name, c, a * (1 - smooth(0.55, 1.0, np.abs(x) / (W / 2))))


def card(name, colour, size=72, gloss=0.35):
    """Frame of a card: gilded edge, band of enamel in the colour of its type, thin gilded line inside"""
    n = size * S
    d = rounded(n, 7 * S)
    gold, rough = worn_gold(n, 90)
    grain = noise(n, n, 1.0, seed=91)
    a, b, c_ = 2.4 * S, 7.6 * S, 9.2 * S
    hg = ridge(d, 0.1 * S, a, 1.5 * S) + ridge(d, b, c_, 0.9 * S) + rough
    metal = light(hg, gold, metal=1, shine=38, gloss=1.0)
    y = np.linspace(0, 1, n)[:, None]
    base = rgb(colour)[None, None] * (1.3 - 0.6 * y)[..., None] * (1 + 0.06 * grain[..., None])
    enamel = light(ridge(d, a, b, 1.7 * S) + grain * 0.05, base, shine=26, gloss=gloss)
    is_enamel = smooth(a - 0.5 * S, a + 0.3 * S, d) * (1 - smooth(b - 0.3 * S, b + 0.5 * S, d))
    c = metal * (1 - is_enamel[..., None]) + enamel * is_enamel[..., None]
    c = c * (0.35 + 0.65 * smooth(0, 1.0 * S, d))[..., None]
    solid = smooth(-0.6, 0.6, d) * (1 - smooth(c_ - 0.4 * S, c_ + 0.4 * S, d))
    shade = 0.6 * (1 - smooth(c_, c_ + 7 * S, d)) * (d > c_)
    c = c * solid[..., None]
    return save(name, c, np.maximum(solid, shade))


def coin(name, colour="#d9a431", size=56):
    """A struck coin: beaded rim, plain field for its number"""
    n = size * S
    c = np.arange(n) + 0.5 - n / 2
    x, y = np.meshgrid(c, c)
    r, th = np.hypot(x, y), np.arctan2(y, x)
    R = n / 2 - 1.5
    d = R - r
    rough = noise(n, n, 1.4, seed=95)
    beads = 40
    along = (th / (2 * np.pi) * beads) % 1 - 0.5
    br = np.hypot(along * 2 * np.pi * (R - 6.2 * S) / beads, d - 6.2 * S)
    h = ridge(d, 0, 3.6 * S, 2.4 * S) + 1.5 * S * np.sqrt(np.clip(1 - (br / (1.55 * S)) ** 2, 0, 1)) \
        + ridge(d, 8.6 * S, 10 * S, 0.8 * S) + 2.6 * S * smooth(10 * S, 24 * S, d) * 0.5 + rough * 0.14
    a = rgb(colour)[None, None] * (1 + 0.10 * rough[..., None]) * (1 - 0.35 * (smooth(3.4 * S, 4.2 * S, d) * (1 - smooth(8 * S, 8.8 * S, d)))[..., None])
    return save(name, light(h, a, metal=1, shine=34, gloss=0.9) * 1.12, smooth(-0.6, 0.8, d))


TYPES = {"action": "#cfc6b4", "tresor": "#d99a16", "victoire": "#2c8a3a", "attaque": "#b8241c", "reaction": "#1f68c4",
         "duree": "#e0701a", "malediction": "#6d2a9c", "nuit": "#2a2836", "terre": "#8f4526"}


def main():
    OUT.mkdir(exist_ok=True)
    made = {
        "cuir": leather("cuir", "#4a3222"),
        "poutre": wood("poutre", "#7a4a26", "#2a150a", plank=256, seed=31, sideways=True), "parchemin": parchment("parchemin"),
        "cadre": frame("cadre"), "filet": rule("filet"),
        "btn-vert": button("btn-vert", "#2f6b34"), "btn-bleu": button("btn-bleu", "#264f8c"), "btn-rouge": button("btn-rouge", "#8f2219"),
        "btn-or": button("btn-or", "#c08a26"), "btn-brun": button("btn-brun", "#4c3320"),
        "btn-fer": button("btn-fer", "#2b2724", rim="iron", radius=6), "btn-gris": button("btn-gris", "#45403a", rim="iron"),
    }
    made["piece"] = coin("piece")
    for k, colour in TYPES.items():
        made[f"carte-{k}"] = card(f"carte-{k}", colour)
    if len(sys.argv) > 1:
        sheet = Image.new("RGB", (1500, 980), (40, 34, 30))
        x = y = tall = 10
        for c in made.values():
            im = Image.fromarray((c * 255).astype(np.uint8))
            im.thumbnail((360, 300))
            if x + im.width > 1490:
                x, y = 10, y + 310
            sheet.paste(im, (x, y), im if im.mode == "RGBA" else None)
            x += im.width + 10
        sheet.save(sys.argv[1])


if __name__ == "__main__":
    main()
