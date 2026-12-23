"""
Peint les décors de la table (taverne, port, château, forêt, crypte, jardin) avec le même modèle local que les
cartes (generate.py). Les essais vont dans <dossier>/<décor>_<n>.jpg ; ceux qui sont retenus sont copiés,
réduits, dans client/tables/<décor>.jpg.

  python decors.py E:/DomigameArt/decors            trois essais par décor
  python decors.py E:/DomigameArt/decors --only port
  python decors.py E:/DomigameArt/decors --garder taverne=2,port=1
"""
import argparse
from pathlib import Path

DECORS = {
    "taverne": "Interior of a cozy medieval tavern at night, empty, large stone fireplace glowing, wooden beams, candles on barrels, warm amber light",
    "port": "Medieval harbor at dusk, moored sailing ships, wooden docks, lanterns reflecting on calm blue water, seagulls, teal and orange sky",
    "chateau": "Grand medieval castle throne hall, empty, tall stone columns, long red and gold banners, stained glass windows, golden sunbeams",
    "foret": "Ancient forest clearing in the morning, huge mossy oak trees, soft sunbeams through green leaves, small stream, ferns, distant village",
    "crypte": "Gothic crypt at night, empty, stone arches, blue moonlight, purple mist on the floor, melted candles, ravens, old tombs",
    "jardin": "Feudal Japanese garden at dawn, red wooden bridge, pagoda, cherry blossoms, koi pond, misty mountains, paper lanterns",
}
STYLE = "{0}. Wide establishing view, no people, medieval fantasy oil painting, painterly, atmospheric depth, rich colors, highly detailed"
NEGATIVE = ("people, person, face, crowd, text, letters, watermark, signature, logo, frame, border, cartoon, anime, "
            "3d render, modern, neon, blurry, lowres")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("dossier", type=Path)
    p.add_argument("--only", default="")
    p.add_argument("--garder", default="")
    a = p.parse_args()
    if a.garder:
        from PIL import Image
        out = Path(__file__).resolve().parents[2] / "client" / "tables"
        out.mkdir(exist_ok=True)
        for name, n in (x.split("=") for x in a.garder.split(",")):
            Image.open(a.dossier / f"{name}_{n}.jpg").resize((1600, 914), Image.LANCZOS).save(out / f"{name}.jpg", quality=80, optimize=True)
        return
    import torch
    from generate import load_pipeline
    a.dossier.mkdir(parents=True, exist_ok=True)
    pipe = load_pipeline(False)
    for name in a.only.split(",") if a.only else DECORS:
        for n in (1, 2, 3):
            f = a.dossier / f"{name}_{n}.jpg"
            if f.exists():
                continue
            g = torch.Generator("cpu").manual_seed(sum(map(ord, name)) * 100 + n)
            pipe(STYLE.format(DECORS[name]), negative_prompt=NEGATIVE, width=1344, height=768,
                 num_inference_steps=6, guidance_scale=2.0, generator=g).images[0].save(f, quality=92)
            print(f.name, flush=True)


if __name__ == "__main__":
    main()
