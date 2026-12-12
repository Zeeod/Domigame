# Ajouter des illustrations de cartes

La liste des images manquantes est dans [IMAGES_MANQUANTES.md](IMAGES_MANQUANTES.md) (ou [images-manquantes.csv](images-manquantes.csv), qui contient aussi le texte de chaque carte, pratique pour écrire un prompt).
Pour la régénérer après avoir ajouté des images : `npx tsx scripts/tools/list-missing-images.ts`.

## Où les mettre

Sur le NAS : **`docker/dominion/data/card-images/`** (File Station). Pas besoin de reconstruire ni de redémarrer : un **Ctrl+F5** dans le navigateur suffit.
Une image placée là remplace aussi celle livrée avec le jeu si elle porte le même nom.

## Nom du fichier

L'identifiant de la carte (colonne **Fichier**), en minuscules, puis `.jpg` ou `.png` : `throne_room.jpg`, `bazaar.png`.

## Format

| Format (colonne) | Cartes | Proportions | Taille conseillée | Cadrage |
|---|---|---|---|---|
| **standard** | Royaume (Action, Trésor, Victoire, Nuit…) | **3:2** paysage | 1200 × 800 (SDXL : 1216 × 832) | Sujet **centré** : en petit dans la Réserve, l'image est recadrée au centre. |
| **paysage** | Événements, Projets, Jalons, Voies, Alliés, Traits, Prophéties, Bienfaits, Maléfices, États, Artefacts | **3:2** paysage | 1200 × 800 (SDXL : 1216 × 832) | Sujet dans les **60 % du haut** : le texte de la carte couvre le bas. |
| **carré** | Cuivre, Argent, Or, Platine, Domaine, Duché, Province, Colonie, Malédiction | **1:1** | 1024 × 1024 | Image pleine carte. |

- **JPG qualité 80–85** conseillé (100 à 250 Ko par image). PNG fonctionne aussi mais pèse plus lourd.
- Pas de texte, de cadre ni de bordure dans l'image : le jeu dessine le nom, le coût et le texte par-dessus.
- Une image aux mauvaises proportions s'affiche quand même (recadrée au centre), mais perd ses bords.

## Génération automatique (PC avec carte NVIDIA)

Tout est dans `tools/art/` :

| Fichier | Rôle |
|---|---|
| `generer-images.bat` | Double-clic : installe le nécessaire au premier lancement (dans `..\DomigameArt`, ~12 Go avec le modèle), puis génère toutes les images manquantes dans `data/card-images`. On peut l'arrêter (fermer la fenêtre) et le relancer : il reprend où il s'était arrêté. |
| `envoyer-nas.bat` | Copie les images générées vers `\\NAS_ZEEOD\docker\dominion\data\card-images`. |
| `prompts/*.json` | La description visuelle de chaque carte (en anglais), par extension. Modifiez-en une puis refaites la carte. |
| `generate.py` | Le générateur (modèle DreamShaper XL Lightning, style peinture fantasy). |

### Le style

Chaque image reçoit sa description (`prompts/*.json`) puis le style commun : peinture fantasy semi-réaliste, ambiance de livre d'images joyeuse, visages expressifs. Pour que les cartes ne soient pas toutes brunes, chacune reçoit **une palette de couleurs tirée de son identifiant**, parmi dix palettes vives (printemps, été, automne, hiver, fête, pastel, coucher de soleil, bord de mer, marché, conte) et trois palettes de nuit pour les scènes nocturnes. Les couleurs ne dépendent donc pas du type de carte, mais deux cartes voisines ont rarement la même.

Les descriptions décrivent **un personnage qui fait quelque chose, avec un détail drôle** quand c'est possible, d'après le nom et l'effet de la carte. Elles restent courtes (moins de 28 mots environ) : le modèle ne lit qu'environ 75 « jetons », et le générateur prévient si une description est trop longue. Les marins, marchands et pêcheurs ne doivent pas ressembler à des pirates : « pirate, cache-œil, tricorne » est interdit sauf si la description parle de pirates.

### Essayer avant de tout refaire

```
tools\art\generer-images.bat --essai
```

refait seize cartes variées dans `data/card-images-essai` et ouvre une **planche avant / après** (`planche.jpg`). `--essai --only village,witch` pour choisir les cartes, `--voir` pour afficher les descriptions envoyées au modèle sans rien générer.

### Tout refaire

```
tools\art\generer-images.bat --tout-refaire
```

Environ 15 secondes par image sur une RTX 2070 Super, soit 3 à 4 heures pour les 820 cartes. On peut fermer la fenêtre et relancer la même commande : elle reprend aux cartes pas encore refaites. Chaque image remplacée est d'abord copiée dans `data/card-images-ancien` (la première version seulement) : pour revenir en arrière sur une carte, recopiez-la dans `data/card-images`. Ensuite `envoyer-nas.bat`.

Refaire une carte qui ne plaît pas, avec un autre tirage (en ligne de commande, depuis le dossier du jeu) :

```
tools\art\generer-images.bat --only village --force --seed 2
```

Autres options : `--expansion base` (une extension), `--limit 10`.

## Conseils pour la génération avec un autre outil (ComfyUI, Fooocus…)

- Garder le même style pour toutes les cartes : un préfixe fixe, par exemple
  `fantasy medieval painting, oil painting style, warm lighting, detailed, no text, no border` + la description de la carte.
- Le nom anglais aide souvent le modèle à comprendre le sujet (l'identifiant `fishing_village` → « fishing village »).
- Prompt négatif : `text, letters, watermark, frame, border, card, logo`.
