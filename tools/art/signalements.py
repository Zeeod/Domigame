"""Images signalées par les joueurs (bouton « Signaler l'image » sur une carte agrandie).

  python signalements.py                 lit le fichier du NAS
  python signalements.py chemin.jsonl    lit un autre fichier

Affiche les cartes signalées, des plus signalées aux moins, avec les problèmes et les commentaires,
puis la commande pour les refaire (avec un autre tirage).
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

NAS = Path(r"\\NAS_ZEEOD\docker\dominion\data\image-reports.jsonl")
LOCAL = Path(__file__).resolve().parents[2] / "data" / "image-reports.jsonl"
PROBLEMS = {
    "mismatch": "ne correspond pas à la carte",
    "drawing": "personnage ou objet raté",
    "period": "pas d'époque",
    "readability": "peu lisible ou trop terne",
    "other": "autre",
    "film_drawing": "ANIMATION : le dessin se déforme",
    "film_gesture": "ANIMATION : le geste ne va pas",
    "film_sound": "ANIMATION : le bruit ne va pas",
    "film_other": "ANIMATION : autre",
}


def main():
    if len(sys.argv) > 1:
        path = Path(sys.argv[1])
    else:
        path = NAS if NAS.exists() else LOCAL
    if not path.exists():
        print(f"Aucun signalement ({path} introuvable).")
        return
    by_card = defaultdict(list)
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            r = json.loads(line)
        except ValueError:
            continue
        by_card[r["cardId"]].append(r)
    if not by_card:
        print("Aucun signalement.")
        return
    print(f"{sum(len(v) for v in by_card.values())} signalement(s) sur {len(by_card)} carte(s), dans {path}\n")
    for card, reports in sorted(by_card.items(), key=lambda kv: -len(kv[1])):
        print(f"{card} ({len(reports)})")
        for r in reports:
            comment = f" : « {r['comment']} »" if r.get("comment") else ""
            print(f"  - {r['date'][:10]} {r.get('reporter', '?')}, {PROBLEMS.get(r['problem'], r['problem'])}{comment}")
    films = [c for c, v in by_card.items() if any(r["problem"].startswith("film_") for r in v)]
    images = [c for c, v in by_card.items() if any(not r["problem"].startswith("film_") for r in v)]
    if images:
        print("\nImages à refaire avec un autre tirage (corrigez d'abord la description si besoin) :")
        print(f"  python generate.py --only {','.join(images)} --force --seed 1")
    if films:
        print(f"\nAnimations à refaire (tools/art/films) : {', '.join(films)}")


if __name__ == "__main__":
    main()
