# Sons du jeu

Le jeu joue des **sons enregistrés** quand ils existent (`client/public/sounds/gen/`, listés dans `manifest.json`), sinon des sons fabriqués à la volée par le navigateur. Chaque son a plusieurs variantes : le jeu en tire une au hasard (jamais deux fois la même de suite) et change très légèrement sa hauteur, pour que cinq cartes jouées d'affilée ne sonnent pas pareil. Une musique de fond tourne pendant la partie et baisse pendant les fanfares.

Dans la partie, ⚙️ **Options** : sons oui / non, volume des **effets**, volume de la **musique** (affiché seulement s'il y a une musique). Les réglages sont gardés dans le navigateur.

## Générer les sons (PC avec carte NVIDIA)

Tout est dans `tools/sound/` :

| Fichier | Rôle |
|---|---|
| `generer-sons.bat` | Double-clic : génère les sons qui manquent. Utilise le même environnement Python que les images (`..\DomigameArt`). |
| `sounds.json` | La liste des sons : description (en anglais), durée, nombre de variantes, correction de volume (`gain`, en dB). |
| `generate_sounds.py` | Le générateur (modèle **Stable Audio Open 1.0**, local). |

### Une seule fois : accepter la licence du modèle

Stable Audio Open est gratuit pour un usage comme le nôtre, mais Hugging Face demande d'accepter sa licence :

1. Créez un compte sur huggingface.co et ouvrez la page **stabilityai/stable-audio-open-1.0**, puis cliquez sur **Agree and access repository**.
2. Dans **Settings > Access Tokens**, créez un jeton de type **Read**.
3. Lancez `tools\sound\generer-sons.bat --connexion` et collez le jeton.

### Ce que fait le générateur

1. Pour chaque son, il fait plusieurs **essais** (2 par variante + 2) dans `data/sons-essai/<son>/`.
2. Chaque essai est **nettoyé** : silence coupé au début et à la fin, petits fondus, volume égalisé, jamais saturé. Les musiques sont fondues de la fin vers le début pour **boucler sans à-coup**.
3. Les meilleurs (bonne durée, son qui démarre tout de suite, pas saturé) sont **gardés** et écrits en MP3 dans `client/public/sounds/gen/`.
4. La page **`data/sons-essai/ecoute.html`** s'ouvre : tous les essais, les gardés marqués ★.

Compter quelques secondes par essai pour les effets et environ une minute par musique.

### Changer ce qui est gardé

```
tools\sound\generer-sons.bat --garder coins=2,5
```

garde les essais 2 et 5 de `coins` à la place de ceux choisis automatiquement. `--ecouter` rouvre la page d'écoute.

### Refaire un son

Modifiez sa description dans `sounds.json` si besoin, puis :

```
tools\sound\generer-sons.bat --only coins --force
```

`--seed 2` donne d'autres essais, `--steps 150` un peu plus de qualité (plus lent).

### Mettre en ligne

Les sons font partie du jeu (pas du dossier `data` du NAS) : une fois contents, il faut les **publier** (commit + push), puis lancer la mise à jour sur le NAS.
