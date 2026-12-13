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
| `generate.py` | Le générateur (modèle DreamShaper XL Lightning, peinture médiévale). |

### Le style

Chaque image reçoit sa description (`prompts/*.json`) puis le style commun : **peinture à l'huile médiévale**, costumes d'époque, cadrage de cinéma et éclairage dramatique (Japon féodal pour Rising Sun). L'**ambiance dépend de l'extension**, comme dans le vrai jeu : l'Âge des Ténèbres est lugubre et brumeux, Prospérité dorée et chaleureuse, Nocturne sombre et inquiétante, Seaside et Plunder marines, etc. (`MOODS` dans `generate.py`). Les dessins animés, le « mignon », les vêtements modernes et les couleurs criardes sont exclus.

Chaque image est faite en deux passes : le dessin, puis une **passe de détail** qui l'agrandit et la redessine légèrement (visages, mains et objets plus nets). Les deux modèles ne tiennent pas ensemble sur la carte graphique : le générateur fait les images par groupes de 24, puis la passe de détail sur ce groupe. `--rapide` saute la passe de détail. Pendant la génération, **quittez Ollama** (ou tout autre modèle local) : il prend plus de 20 Go de mémoire et rend tout dix fois plus lent.

Les descriptions décrivent la scène de la carte du vrai jeu, **sérieusement, avec au plus une touche d'humour discrète**. Les personnages sont des hommes, sauf quand le nom français de la carte est féminin (Chasseuse, Dame…). Les trésors (Cuivre, Argent, Or, Platine) sont une seule grande pièce. Pour ce modèle, une bonne description :
- commence par le sujet principal et reste courte (le modèle ne lit qu'environ 75 « jetons », le générateur prévient si c'est trop long) ;
- évite un animal posé sur un personnage (épaule, bras) : le modèle fusionne les deux ;
- évite les transformations, les « pendant que », les nombres et les idées abstraites : il dessine une scène figée ;
- évite trop de sujets : il en oublie.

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

## Images signalées par les joueurs

Sur une carte agrandie, le bouton « ⚑ Signaler l'image » (en bas à droite) enregistre le problème dans
`data/image-reports.jsonl` sur le serveur. Pour les lire et obtenir la commande qui refait ces images :

    python tools/art/signalements.py

(il lit le fichier du NAS, ou celui donné en argument). Après avoir refait les images, videz ce fichier.
