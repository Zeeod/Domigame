"""
Génère les illustrations des cartes avec un modèle d'images local (SDXL, carte NVIDIA).

Lit tools/art/cards.json (créé par export-cards.ts) et écrit data/card-images/<id>.jpg.
Les images déjà présentes sont sautées : on peut arrêter et relancer quand on veut.

Exemples :
  python generate.py                          toutes les cartes manquantes
  python generate.py --only village,smithy    seulement ces cartes
  python generate.py --expansion base         une extension
  python generate.py --only village --force --seed 2   refaire une carte avec un autre tirage
"""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

MODEL = "Lykon/dreamshaper-xl-lightning"
VAE = "madebyollin/sdxl-vae-fp16-fix"

STYLE = ("semi-realistic medieval fantasy oil painting of {subject}, picturesque and charming scene, "
         "lifelike faces and textures, expressive characters, soft natural lighting, warm earthy palette, "
         "fine painterly detail")
NEGATIVE = ("text, letters, words, writing, watermark, signature, logo, frame, border, playing cards, board game, "
            "blurry, lowres, deformed, ugly, bad anatomy, extra fingers, extra limbs, oversaturated, "
            "hdr, neon, cleavage, nsfw, nude")

# Generation size (multiple of 64, SDXL-friendly) -> saved size
SIZES = {
    "standard": ((1216, 832), (1200, 800)),
    "landscape": ((1216, 832), (1200, 800)),
    "square": ((1024, 1024), (1024, 1024)),
}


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
    p.add_argument("--full-gpu", action="store_true",
                   help="garder tout le modèle sur la carte graphique (par défaut seulement à partir de 12 Go)")
    args = p.parse_args()

    cards_file = HERE / "cards.json"
    if not cards_file.exists():
        sys.exit("tools/art/cards.json manque : lancez d'abord  npx tsx tools/art/export-cards.ts")
    cards = json.loads(cards_file.read_text(encoding="utf-8"))

    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        unknown = wanted - {c["id"] for c in cards}
        if unknown:
            sys.exit("Identifiants inconnus : " + ", ".join(sorted(unknown)))
        cards = [c for c in cards if c["id"] in wanted]
    if args.expansion:
        cards = [c for c in cards if c["expansion"] == args.expansion]

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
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

    pipe = load_pipeline(args.full_gpu)
    start = time.time()
    for i, card in enumerate(todo, 1):
        subject = card["prompt"] or card["id"].replace("_", " ")
        (gw, gh), (sw, sh) = SIZES.get(card["format"], SIZES["standard"])
        generator = torch.Generator("cuda").manual_seed(seed_for(card["id"], args.seed))
        t0 = time.time()
        image = pipe(
            prompt=STYLE.format(subject=subject),
            negative_prompt=NEGATIVE,
            width=gw, height=gh,
            num_inference_steps=args.steps,
            guidance_scale=args.guidance,
            generator=generator,
        ).images[0]
        if (gw, gh) != (sw, sh):
            image = image.resize((sw, sh), Image.LANCZOS)
        tmp = out / f"{card['id']}.tmp.jpg"
        image.convert("RGB").save(tmp, "JPEG", quality=85, optimize=True)
        tmp.replace(out / f"{card['id']}.jpg")
        elapsed = time.time() - start
        left = elapsed / i * (len(todo) - i)
        print(f"[{i}/{len(todo)}] {card['id']} ({card['name']}) {time.time() - t0:.1f}s"
              f" - reste environ {int(left // 60)} min", flush=True)
    print(f"Terminé : {len(todo)} image(s) en {int((time.time() - start) // 60)} min.")


if __name__ == "__main__":
    main()
