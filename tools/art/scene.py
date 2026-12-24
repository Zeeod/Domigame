"""
Peint les décors vivants de la table (cadrés pour le jeu : le sujet au milieu, là où les cartes laissent
voir le fond), avec le même modèle local que les cartes.

  python scene.py essais E:/DomigameArt/scenes tout [graines...]   des essais (ou un seul lieu à la place de tout)
  python scene.py finir  E:/DomigameArt/scenes taverne 3           l'essai retenu, repeint en plus grand
  python scene.py matieres E:/DomigameArt/matieres tout [graines]  les matières de l'interface, sans raccord
  python scene.py icones E:/DomigameArt/icones tout [graines]  les petits objets de l'interface, sur fond noir

Avec PARTAGE=1, le modèle passe morceau par morceau sur la carte graphique : environ 1,5 Go suffisent, pour
peindre pendant qu'une autre IA travaille.
"""
import os
import sys
import time
from pathlib import Path

# The subject is in the middle, with real lights in the picture: the game makes them burn
SCENES = {
    "taverne": "Large stone fireplace with burning log fire in the center of a dark medieval tavern, front view, thick candles on the wooden mantel, pewter tankards on a rough oak table, old barrels",
    "forge": "Medieval blacksmith forge at night, glowing coal furnace in the center, anvil on a stump, hammers and swords on the stone wall, hanging lanterns, orange firelight",
    "bibliotheque": "Gothic monastery library, tall shelves of ancient leather books, long reading desk with many lit candles, open illuminated manuscript, tall pointed window with dusty sunbeams",
    "chateau": "Medieval castle throne hall, empty throne in the center, tall stone columns, red banners, iron braziers burning on both sides, stained glass window with golden sunbeams",
    "crypte": "Gothic crypt under a cathedral, stone tomb in the center, vaulted arches, many melted lit candles on the floor, cold blue moonlight, low mist",
    "port": "Medieval harbor at dusk, moored wooden sailing ships, stone quay with lit lanterns, half timbered houses, calm water reflecting the lights, orange and teal sky",
    "navire": "Wooden deck of an old sailing ship at sea seen from the stern, tall mast and ropes in the center, lit brass lanterns, rolling ocean waves, dramatic sunset clouds",
    "marche": "Medieval town square at dusk, market stalls with colorful awnings, stone fountain in the center, half timbered houses with lit windows, lanterns, wet cobblestones",
    "remparts": "View from stone castle ramparts over a wide valley, burning iron brazier on the wall, banners in the wind, river, distant snowy mountains, golden hour sky",
    "campement": "Medieval army camp at night in a pine forest, large campfire in the center, canvas tents glowing from inside, banners, shields leaning on logs, starry sky",
    "foret": "Ancient enchanted forest, huge mossy oak in the center, small stream with clear water, ferns, old stone shrine with lit candles, morning mist, soft sunbeams",
    "accueil": "Fairytale medieval stone castle on a rocky island on the right side of a calm lake, warm sunlight, bright blue and gold sky, snowy mountains far away, green meadows on the left, reflections on the water",
    "jardin": "Feudal Japanese garden at dusk, red arched wooden bridge over a koi pond, lit stone lanterns, cherry blossoms, pagoda, misty mountains",
}
# Real materials for the interface (client/styles/theme-medieval.css)
MATERIALS = {
    "chene": "dark walnut stained oak wood planks, fine vertical grain, old, waxed, few nail heads",
    "cuir": "dark brown aged leather book cover, fine grain, subtle wear",
    "parchemin": "old blank vellum parchment, cream beige, subtle fibers and stains",
    "pierre": "dark grey medieval castle stone wall, large weathered blocks",
    "fer": "black hand forged wrought iron plate, subtle hammer marks",
    "or": "aged brushed antique gold metal plate, subtle patina and scratches",
    "velours": "deep burgundy red velvet cloth, subtle woven damask pattern",
}
# Small objects for the interface: one gilded family, on black, cut out by icones.py
ICONS = {
    "bourse": "small brown leather coin purse overflowing with shiny gold coins",
    "epees": "two crossed ornate golden swords",
    "sceau": "single blank round red wax seal, irregular melted edges, smooth empty center, top view",
    "brasero": "ornate iron brazier with bright orange flames",
    "engrenage": "ornate golden gear wheel, front view",
    "chateau": "small ornate golden castle with three towers, front view",
    "cor": "ornate golden hunting horn",
    "scarabee": "golden scarab beetle with ruby red wings, top view",
    "porte": "arched medieval wooden door with golden iron hinges, front view",
    "plume": "white feather quill standing in a golden inkwell",
    "livre": "open ancient book with golden page edges and red ribbon",
    "couronne": "royal golden crown with rubies and sapphires",
    "ecu": "ornate golden heraldic shield with emerald green enamel",
    "sablier": "ornate golden hourglass with glowing orange sand",
    "coffre": "wooden treasure chest open full of gold coins, front view",
    "parchemin": "rolled parchment scroll with red wax seal",
    "potion": "round glass potion bottle with glowing blue liquid and cork",
    "des": "two ivory dice with gold dots",
    "coeur": "red ruby heart in ornate golden setting",
    "cartes": "fan of three ornate playing cards with blue and gold backs",
    "medaille": "round golden medal with red ribbon",
    "lettre": "folded parchment letter closed with red wax seal",
    "chope": "wooden tankard of beer with golden rings and foam",
    "crane": "polished ivory skull with golden crown",
    "boussole": "ornate golden compass, top view",
    "lanterne": "ornate golden lantern with glowing warm light",
    "cadenas": "ornate golden padlock",
    "etendard": "red medieval banner with golden lion on golden pole",
}
ICON = "{0}. Single object centered, isolated on pure black background, bold simple silhouette, polished, studio rim light, game item icon, highly detailed"
MATERIAL = "{0}. Seamless flat texture, top view, even soft lighting, photograph, macro, highly detailed"
STYLE = "{0}. Photorealistic cinematic film still, volumetric light, deep shadows, 35mm"
NEGATIVE = ("people, person, face, text, letters, watermark, signature, frame, cartoon, anime, drawing, sketch, outlines, "
            "oversharpened, oversaturated, plastic, 3d render, modern, electric light, blurry, lowres, deformed")


def main():
    mode, out, name, *rest = sys.argv[1:]
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    import torch
    from generate import load_pipeline
    pipe = load_pipeline(False)
    if os.environ.get("PARTAGE"):
        pipe.remove_all_hooks()
        pipe.to("cpu")
        pipe.enable_sequential_cpu_offload()
    if mode == "matieres":
        # Convolutions that wrap around: the left edge continues the right one
        for part in (pipe.unet, pipe.vae):
            for m in part.modules():
                if isinstance(m, torch.nn.Conv2d):
                    m.padding_mode = "circular"
        for n in map(int, rest or "12"):
            for k in MATERIALS if name == "tout" else name.split(","):
                f = out / f"{k}_{n}.png"
                if f.exists():
                    continue
                t = time.time()
                pipe(MATERIAL.format(MATERIALS[k]), negative_prompt="object, frame, border, text, people, vignette, shadow, cartoon, blurry, plastic",
                     guidance_scale=2.0, width=1024, height=1024, num_inference_steps=8,
                     generator=torch.Generator("cpu").manual_seed(500 + n)).images[0].save(f)
                print(f.name, f"{time.time() - t:.0f} s", flush=True)
        return
    if mode == "icones":
        for n in map(int, rest or "1"):
            for k in ICONS if name == "tout" else name.split(","):
                f = out / f"{k}_{n}.png"
                if f.exists():
                    continue
                t = time.time()
                pipe(ICON.format(ICONS[k]), negative_prompt="hands, people, text, letters, watermark, multiple objects, table, floor, grey background, white background, blurry, cartoon, cropped",
                     guidance_scale=2.0, width=768, height=768, num_inference_steps=8,
                     generator=torch.Generator("cpu").manual_seed(700 + n)).images[0].save(f)
                print(f.name, f"{time.time() - t:.0f} s", flush=True)
        return
    if mode == "essais":
        for n in map(int, rest or "1234"):
            for place in SCENES if name == "tout" else [name]:
                f = out / f"{place}_{n}.png"
                if f.exists():
                    continue
                t = time.time()
                pipe(STYLE.format(SCENES[place]), negative_prompt=NEGATIVE, guidance_scale=2.0, width=1344, height=768,
                     num_inference_steps=8, generator=torch.Generator("cpu").manual_seed(4000 + n)).images[0].save(f)
                print(f.name, f"{time.time() - t:.0f} s", flush=True)
        return
    from diffusers import StableDiffusionXLImg2ImgPipeline
    from PIL import Image
    pipe = StableDiffusionXLImg2ImgPipeline(**pipe.components)
    pipe.enable_model_cpu_offload()
    pipe.vae.enable_tiling()
    image = Image.open(out / f"{name}_{rest[0]}.png").convert("RGB").resize((1920, 1088), Image.LANCZOS)
    pipe(STYLE.format(SCENES[name]), negative_prompt=NEGATIVE, guidance_scale=2.0, image=image, strength=0.35,
         num_inference_steps=20, generator=torch.Generator("cpu").manual_seed(7)).images[0].save(out / f"{name}_final.png")
    print("fini", flush=True)


if __name__ == "__main__":
    main()
