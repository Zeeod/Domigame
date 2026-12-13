"""
Génère les illustrations des cartes avec un modèle d'images local (SDXL, carte NVIDIA).

Lit tools/art/cards.json (créé par export-cards.ts) et écrit data/card-images/<id>.jpg.
Les images déjà présentes sont sautées : on peut arrêter et relancer quand on veut.
Une image refaite avec --force est d'abord mise de côté dans data/card-images-ancien.

Exemples :
  python generate.py                          toutes les cartes manquantes
  python generate.py --only village,smithy    seulement ces cartes
  python generate.py --expansion base         une extension
  python generate.py --only village --force --seed 2   refaire une carte avec un autre tirage
  python generate.py --essai                  une quinzaine de cartes variées, dans data/card-images-essai,
                                              avec une planche « avant / après » pour comparer
"""
import argparse
import hashlib
import json
import re
import shutil
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

MODEL = "Lykon/dreamshaper-xl-lightning"
VAE = "madebyollin/sdxl-vae-fp16-fix"

# The subject comes first: the model reads only about 75 tokens, and what is cut must be the style, not the scene.
STYLE = ("{subject}. Medieval fantasy oil painting, {era}, authentic period clothing, "
         "cinematic composition, dramatic lighting, {mood}, highly detailed, masterpiece")
# One mood per expansion, as the games themselves have one: gloomy Dark Ages, warm Prosperity...
MOODS = {
    "base": "warm daylight, rich earthy greens with touches of red and blue",
    "intrigue": "candlelit court intrigue, deep crimson, gold and shadows",
    "seaside": "salty sea air, deep ocean blues, weathered wood and white sails",
    "prosperity": "warm golden glow, opulent gold, burgundy and amber",
    "dark_ages": "bleak and ominous, cold grey fog, muted desaturated colors, deep shadows",
    "hinterlands": "wild frontier, vast landscape, ochre, sage green and dusty sky",
    "cornucopia": "festive harvest light, warm autumn oranges, reds and gold",
    "guilds": "busy craftsmen's town, warm workshop light, wood, brass and soot",
    "alchemy": "mysterious arcane glow, emerald, violet and smoky amber",
    "adventures": "epic adventure, dramatic sky, sweeping vista, bold blue and gold",
    "empires": "imperial grandeur, marble, bronze and crimson, bright sunlight",
    "nocturne": "dark eerie night, cold moonlight, deep blue and sickly green, gothic",
    "renaissance": "rich velvet colors, warm candlelight and sunbeams",
    "menagerie": "pastoral countryside, soft natural light, green fields and warm earth",
    "allies": "lively medieval town, warm daylight, stone, wood and heraldic colors",
    "plunder": "age of sail, sun-bleached sea, turquoise water, weathered wood and gold",
    "rising_sun": "misty mountains, red lacquer, cherry blossom pink and ink-wash tones",
    "promos": "warm daylight, rich natural colors",
}
NEGATIVE = ("text, letters, watermark, signature, logo, frame, border, playing cards, "
            "cartoon, cute, anime, 3d render, modern clothing, oversaturated, neon, "
            "blurry, lowres, deformed, bad anatomy, extra fingers, extra limbs, nsfw, nude")

# Generation size (multiple of 64, SDXL-friendly) -> saved size
SIZES = {
    "standard": ((1216, 832), (1200, 800)),
    "landscape": ((1216, 832), (1200, 800)),
    "square": ((1024, 1024), (1024, 1024)),
}

# A varied sample, to judge a change of style before redoing everything
ESSAI = ["village", "smithy", "witch", "gold", "province", "lookout", "fishing_village", "bridge_troll",
         "treasure_hunter", "first_mate", "werewolf", "sheepdog", "courtier", "graverobber", "hoard", "bank"]


def build_prompt(card: dict, subject: str, tokenizer=None) -> str:
    subject = subject.strip().rstrip(".")
    era = "feudal Japan" if card.get("expansion") == "rising_sun" else "medieval Europe"
    mood = MOODS.get(card.get("expansion"), MOODS["base"])
    prompt = STYLE.format(subject=subject[0].upper() + subject[1:], era=era, mood=mood)
    if tokenizer is not None:
        n = len(tokenizer(prompt).input_ids)
        if n > 77:
            print(f"  ! {card['id']} : description trop longue ({n} jetons sur 77), la fin du style est coupée", flush=True)
    return prompt


def seed_for(card_id: str, offset: int) -> int:
    return int(hashlib.sha1(card_id.encode()).hexdigest()[:8], 16) + offset * 1000003


def load_pipeline(full_gpu: bool):
    import torch
    from diffusers import AutoencoderKL, DPMSolverMultistepScheduler, StableDiffusionXLPipeline

    if not torch.cuda.is_available():
        sys.exit("Aucune carte NVIDIA détectée par PyTorch : la génération serait beaucoup trop lente.")
    # The whole SDXL model does not fit in less than ~12 GB: Windows then spills into system RAM and
    # each image takes 5x longer. Offloading the unused parts to the CPU is much faster there.
    low_vram = not full_gpu and torch.cuda.get_device_properties(0).total_memory < 12 * 1024 ** 3
    vae = AutoencoderKL.from_pretrained(VAE, torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained(MODEL, vae=vae, torch_dtype=torch.float16, variant="fp16")
    # DreamShaper XL Lightning: DPM++ SDE Karras, few steps, low guidance
    pipe.scheduler = DPMSolverMultistepScheduler.from_config(
        pipe.scheduler.config, algorithm_type="sde-dpmsolver++", use_karras_sigmas=True)
    if low_vram:
        pipe.enable_model_cpu_offload()
    else:
        pipe.to("cuda")
    pipe.vae.enable_slicing()
    pipe.set_progress_bar_config(disable=True)
    return pipe


def load_refiner():
    """The same model for the detail pass (image to image), loaded on its own."""
    import torch
    from diffusers import AutoencoderKL, DPMSolverMultistepScheduler, StableDiffusionXLImg2ImgPipeline
    vae = AutoencoderKL.from_pretrained(VAE, torch_dtype=torch.float16)
    pipe = StableDiffusionXLImg2ImgPipeline.from_pretrained(MODEL, vae=vae, torch_dtype=torch.float16, variant="fp16")
    pipe.scheduler = DPMSolverMultistepScheduler.from_config(
        pipe.scheduler.config, algorithm_type="sde-dpmsolver++", use_karras_sigmas=True)
    pipe.enable_model_cpu_offload()
    pipe.vae.enable_slicing()
    pipe.vae.enable_tiling()
    pipe.set_progress_bar_config(disable=True)
    return pipe


def free_gpu():
    import gc
    import torch
    gc.collect()
    torch.cuda.empty_cache()


def report(done, total, card, start):
    elapsed = time.time() - start
    left = elapsed / done * (total - done)
    print(f"[{done}/{total}] {card['id']} ({card['name']}) - reste environ {int(left // 60)} min", flush=True)


def main():
    p = argparse.ArgumentParser(description="Génère les illustrations des cartes Dominion")
    p.add_argument("--only", help="identifiants séparés par des virgules")
    p.add_argument("--expansion", help="identifiant d'extension (base, intrigue, seaside...)")
    p.add_argument("--limit", type=int, help="nombre maximum d'images à générer")
    p.add_argument("--force", action="store_true", help="refaire même si l'image existe")
    p.add_argument("--seed", type=int, default=0, help="change le tirage (0 = tirage par défaut)")
    p.add_argument("--steps", type=int, default=6)
    p.add_argument("--guidance", type=float, default=1.5)
    p.add_argument("--out", default=str(ROOT / "data" / "card-images"))
    p.add_argument("--rapide", action="store_true",
                   help="sans la passe de détail (3x plus rapide, images moins nettes)")
    p.add_argument("--essai", action="store_true",
                   help="refaire une quinzaine de cartes variées dans data/card-images-essai, avec une planche avant / après")
    p.add_argument("--tout-refaire", action="store_true",
                   help="refaire toutes les cartes au nouveau style ; reprend où il s'était arrêté "
                        "(une carte déjà refaite a sa première version dans data/card-images-ancien)")
    p.add_argument("--voir", action="store_true", help="afficher les descriptions envoyées au modèle, sans rien générer")
    p.add_argument("--full-gpu", action="store_true",
                   help="garder tout le modèle sur la carte graphique (par défaut seulement à partir de 12 Go)")
    args = p.parse_args()

    cards_file = HERE / "cards.json"
    if not cards_file.exists():
        sys.exit("tools/art/cards.json manque : lancez d'abord  npx tsx tools/art/export-cards.ts")
    cards = json.loads(cards_file.read_text(encoding="utf-8"))

    if args.essai and not args.only:
        args.only = ",".join(ESSAI)
    if args.essai:
        args.force = True
        args.out = str(ROOT / "data" / "card-images-essai")
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        unknown = wanted - {c["id"] for c in cards}
        if unknown:
            sys.exit("Identifiants inconnus : " + ", ".join(sorted(unknown)))
        cards = [c for c in cards if c["id"] in wanted]
    if args.expansion:
        cards = [c for c in cards if c["expansion"] == args.expansion]

    if args.voir:
        for c in cards:
            subject = c["prompt"] or c["id"].replace("_", " ")
            print(f"{c['id']}: {build_prompt(c, subject)}")
        return

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    # Images about to be redone are kept aside once (the first version), to go back if needed
    old_dir = ROOT / "data" / "card-images-ancien"
    main_dir = (ROOT / "data" / "card-images").resolve()
    if args.tout_refaire:
        # Redone = its first version was kept aside; a card that never had an image is simply missing
        todo = [c for c in cards if not (old_dir / f"{c['id']}.jpg").exists()]
    else:
        todo = [c for c in cards if args.force or not (out / f"{c['id']}.jpg").exists()]
    if args.limit:
        todo = todo[: args.limit]
    if not todo:
        print("Rien à faire : toutes les images demandées existent déjà.")
        return

    print(f"{len(todo)} image(s) à générer dans {out}")
    print("Chargement du modèle (le premier lancement télécharge environ 7 Go)...")
    import torch
    from PIL import Image

    def save(card, image):
        (_, _), (sw, sh) = SIZES.get(card["format"], SIZES["standard"])
        if image.size != (sw, sh):
            image = image.resize((sw, sh), Image.LANCZOS)
        tmp = out / f"{card['id']}.tmp.jpg"
        image.convert("RGB").save(tmp, "JPEG", quality=85, optimize=True)
        target = out / f"{card['id']}.jpg"
        if out.resolve() == main_dir:
            old_dir.mkdir(parents=True, exist_ok=True)
            if not (old_dir / target.name).exists():
                if target.exists():
                    shutil.copy2(target, old_dir / target.name)
                else:
                    (old_dir / target.name).write_bytes(b"")  # no first version: only marks the card as done
        tmp.replace(target)

    # By groups of cards: first the images, then the detail pass on them. The two models cannot share the
    # graphics card (the detail pass would then run on the processor, 10x slower), so each is loaded in turn.
    batch_size = len(todo) if args.rapide else 24
    start = time.time()
    done = 0
    for b0 in range(0, len(todo), batch_size):
        batch = todo[b0:b0 + batch_size]
        pipe = load_pipeline(args.full_gpu)
        bases = []
        for card in batch:
            subject = card["prompt"] or card["id"].replace("_", " ")
            prompt = build_prompt(card, subject, pipe.tokenizer)
            (gw, gh), _ = SIZES.get(card["format"], SIZES["standard"])
            generator = torch.Generator("cuda").manual_seed(seed_for(card["id"], args.seed))
            image = pipe(prompt=prompt, negative_prompt=NEGATIVE, width=gw, height=gh,
                         num_inference_steps=args.steps, guidance_scale=args.guidance,
                         generator=generator).images[0]
            if args.rapide:
                save(card, image)
                done += 1
                report(done, len(todo), card, start)
            else:
                bases.append((card, prompt, image))
        del pipe
        free_gpu()
        if not bases:
            continue
        refiner = load_refiner()
        for card, prompt, image in bases:
            # Detail pass: the image is enlarged a little, then repainted lightly: faces, hands and objects
            # come out sharper while the composition stays the same
            w, h = image.size
            big = image.resize((w * 5 // 4 // 8 * 8, h * 5 // 4 // 8 * 8), Image.LANCZOS)
            generator = torch.Generator("cuda").manual_seed(seed_for(card["id"], args.seed) + 1)
            image = refiner(prompt=prompt, negative_prompt=NEGATIVE, image=big, strength=0.35,
                            num_inference_steps=max(args.steps * 2, 12), guidance_scale=args.guidance,
                            generator=generator).images[0]
            save(card, image)
            done += 1
            report(done, len(todo), card, start)
        del refiner
        free_gpu()
    print(f"Terminé : {len(todo)} image(s) en {int((time.time() - start) // 60)} min.")
    if args.essai:
        sheet = make_sheet(todo, out, [ROOT / "data" / "card-images-ancien", ROOT / "data" / "card-images"])
        print(f"Planche avant / après : {sheet}")
        try:
            import os
            os.startfile(sheet)  # Windows: opens it in the photo viewer
        except Exception:
            pass


def make_sheet(cards, new_dir: Path, old_dirs) -> Path:
    """Old image (left) and new one (right) for each card, with its name, in one JPG."""
    from PIL import Image, ImageDraw, ImageFont
    w, h, label = 480, 320, 34
    cols = 2  # two cards per row, each as a before / after pair
    rows = (len(cards) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (2 * w + 30), rows * (h + label + 20)), (24, 22, 28))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("arial.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    for i, card in enumerate(cards):
        x0 = (i % cols) * (2 * w + 30)
        y0 = (i // cols) * (h + label + 20)
        draw.text((x0 + 8, y0 + 6), f"{card['name']}  ({card['id']})   avant  |  après", fill=(235, 225, 200), font=font)
        old = next((d / f"{card['id']}.jpg" for d in old_dirs if (d / f"{card['id']}.jpg").exists() and (d / f"{card['id']}.jpg").stat().st_size > 0), None)
        for j, path in enumerate([old, new_dir / f"{card['id']}.jpg"]):
            if path and path.exists():
                img = Image.open(path).convert("RGB")
                img.thumbnail((w, h))
                sheet.paste(img, (x0 + j * w, y0 + label))
    path = new_dir / "planche.jpg"
    sheet.save(path, "JPEG", quality=88)
    return path


if __name__ == "__main__":
    main()
