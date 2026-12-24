/**
 * The steps of the tutorial: the board, the goal, the cards, a turn, the end. Short texts, one idea each.
 */
import React from 'react';
import { CardFrame } from '../components/CardFrame';
import { Move, RIVAL } from './TutorialGame';
import { Icone } from '../components/Icone';

export interface Step {
    chapter: string;
    title: string;
    text: React.ReactNode;
    phoneText?: React.ReactNode;
    /** What is lit: CSS selectors (several lights); in each, "a | b" = the first one that is on the screen */
    light?: string[];
    /** Shown in the middle of the screen */
    panel?: React.ReactNode;
    /** What the player must do to go on */
    move?: Move;
    /** What the game does by itself when the step starts */
    auto?: Move[];
    /** Time left to the animations after the move (ms) */
    settle?: number;
    end?: boolean;
}

const Kind: React.FC<{ id: string; name: string; text: string; color: string }> = ({ id, name, text, color }) => (
    <div className="tg-kind" style={{ ['--kind' as any]: color }}>
        <CardFrame cardId={id} variant="full" showCost fitText />
        <b>{name}</b>
        <span>{text}</span>
    </div>
);

const Phase: React.FC<{ n: number; name: string; text: string; color: string }> = ({ n, name, text, color }) => (
    <div className="tg-phase" style={{ ['--kind' as any]: color }}>
        <i>{n}</i><b>{name}</b><span>{text}</span>
    </div>
);

const hand = (id: string) => `.zone-14-hand [data-card-id="${id}"]`;
const pile = (id: string) => `.zone-6-7-supply [data-card-id="${id}"]`;
const BAR = '.action-bar-zone', PILES = '.profile-piles', HAND = '.zone-14-hand';

const BOARD = 'Le plateau', GOAL = 'Le but', CARDS = 'Les cartes', TURN = 'Un tour', END = 'La fin';

export const STEPS: Step[] = [
    {
        chapter: BOARD, title: 'Bienvenue !',
        text: <>Voici le plateau d’une vraie partie, déjà bien avancée. Faisons le tour, puis <b>vous jouerez la fin</b>. Comptez 3 ou 4 minutes.</>,
    },
    {
        chapter: BOARD, title: 'Le Royaume', light: ['.zone-11-kingdom'],
        text: <><b>10 piles de cartes</b>, différentes à chaque partie. Tous les joueurs achètent ici. Le prix est écrit dans la pièce, et le nombre indique les cartes restantes.</>,
    },
    {
        chapter: BOARD, title: 'Trésors et Victoire', light: ['.zone-6-7-supply'],
        text: <>Ces piles sont <b>dans toutes les parties</b> : les Trésors pour payer, les cartes Victoire pour les points. Avec le Royaume, elles forment la <b>Réserve</b>.</>,
    },
    {
        chapter: BOARD, title: 'Votre main', light: [HAND],
        text: <>Vous commencez chaque tour avec <b>5 cartes</b>. Vous seul les voyez.</>,
    },
    {
        chapter: BOARD, title: 'Pioche et défausse', light: [PILES],
        text: <>À gauche, votre <b>pioche</b>. À droite, votre <b>défausse</b> : les cartes utilisées et celles que vous achetez. Elles reviendront.</>,
    },
    {
        chapter: BOARD, title: 'La table', light: ['.zone-12-play-area'],
        text: <>Les cartes jouées pendant le tour se posent ici.</>,
    },
    {
        chapter: BOARD, title: 'Votre guide', light: [BAR],
        text: <>Vos <b>Actions</b>, <b>Achats</b> et <b>pièces</b>, les boutons, et au milieu <b>ce que vous devez faire</b>. Perdu ? Regardez ici.</>,
    },
    {
        chapter: BOARD, title: 'Votre adversaire', light: ['.center-header .opponents-hands-header | .phone-chip'],
        text: <>Alix joue contre vous. Vous voyez le nombre de ses cartes, pas lesquelles. L’<b>Écart</b>, tout près, reçoit les cartes retirées du jeu pour de bon.</>,
        phoneText: <>Alix joue contre vous : ses points, puis le nombre de cartes en main, en pioche et en défausse. À droite, l’<b>Écart</b> <Icone name="brasero" /> reçoit les cartes retirées pour de bon.</>,
    },
    {
        chapter: GOAL, title: 'Le but du jeu', light: [pile('province')],
        text: <>Avoir <b>le plus de points de victoire</b> à la fin. Une Province en vaut 6. La partie s’arrête quand <b>la pile des Provinces est vide</b>, ou 3 piles de la Réserve. Il n’en reste qu’une…</>,
    },
    {
        chapter: GOAL, title: 'Votre paquet', light: [PILES, HAND],
        text: <>Chacun commence avec <b>7 Cuivres et 3 Domaines</b>, puis améliore son paquet en achetant. L’équilibre est là : les cartes Victoire donnent des points, mais <b>encombrent votre main</b>.</>,
    },
    {
        chapter: CARDS, title: 'Trois familles de cartes',
        text: <>Leur couleur les distingue.</>,
        panel: <div className="tg-kinds">
            <Kind id="gold" name="Trésor" text="donne des pièces pour acheter" color="#daa520" />
            <Kind id="province" name="Victoire" text="donne des points à la fin" color="#3a9d40" />
            <Kind id="market" name="Action" text="fait ce qui est écrit" color="#e0e0e0" />
        </div>,
    },
    {
        chapter: CARDS, title: 'Les cartes spéciales',
        text: <>Survolez une carte pour la lire, <b>clic droit</b> pour la voir en grand.</>,
        phoneText: <><b>Appui long</b> sur une carte pour la voir en grand.</>,
        panel: <div className="tg-kinds">
            <Kind id="militia" name="Attaque" text="gêne tous les adversaires" color="#d63b3b" />
            <Kind id="moat" name="Réaction" text="répond au tour d’un autre" color="#2f7bd0" />
            <Kind id="curse" name="Malédiction" text="−1 point, on vous la donne" color="#8e44ad" />
            <Kind id="chapel" name="Écarter" text="retire des cartes de votre paquet" color="#e0e0e0" />
        </div>,
    },
    {
        chapter: TURN, title: 'Un tour en 3 phases',
        text: <>Toujours dans cet ordre, sans retour en arrière. Rien n’est obligatoire.</>,
        panel: <div className="tg-phases">
            <Phase n={1} name="Action" text="jouez 1 carte Action" color="#8fc1f5" />
            <Phase n={2} name="Achat" text="jouez vos Trésors, achetez 1 carte" color="#ffd700" />
            <Phase n={3} name="Nettoyage" text="tout à la défausse, piochez 5 cartes" color="#b9bec9" />
        </div>,
    },
    {
        chapter: TURN, title: '1. La phase Action', light: [hand('village')],
        text: <>À vous ! Vous avez <b>1 Action</b>. Le Village donne +1 Carte et +2 Actions : <b>jouez-le</b>.</>,
        move: { play: 'village' },
    },
    {
        chapter: TURN, title: 'Enchaîner', light: ['[data-res="actions"]'],
        text: <>Le Village a coûté 1 Action et en a rendu 2, et vous avez pioché une carte. <b>L’ordre compte</b> : avec le Forgeron d’abord, vous n’auriez plus eu d’Action.</>,
    },
    {
        chapter: TURN, title: 'Le Forgeron', light: [hand('smithy')],
        text: <>+3 Cartes. <b>Jouez-le</b> et regardez votre pioche.</>,
        move: { play: 'smithy' }, settle: 2000,
    },
    {
        chapter: TURN, title: '2. La phase Achat', light: ['.btn-treasure'],
        text: <>Plus de carte Action en main : le jeu passe tout seul à l’Achat. <b>Jouez vos Trésors</b>, ils ne coûtent pas d’Action.</>,
        move: { treasures: true },
    },
    {
        chapter: TURN, title: 'Acheter', light: [pile('gold')],
        text: <><b>6 pièces</b>, et 1 Achat. Les cartes que vous pouvez payer sont mises en valeur. <b>Achetez un Or</b> : il donnera 3 pièces à chaque passage.</>,
        phoneText: <><b>6 pièces</b>, et 1 Achat. Touchez l’<b>Or</b>, puis <b>Acheter</b> : il donnera 3 pièces à chaque passage.</>,
        move: { buy: 'gold' }, settle: 3200,
    },
    {
        chapter: TURN, title: '3. Le nettoyage', light: [PILES, HAND],
        text: <>Plus d’Achat : votre tour s’est terminé. L’Or, les cartes jouées <b>et votre main</b> sont partis à la défausse, et vous avez pioché <b>5 nouvelles cartes</b>.</>,
    },
    {
        chapter: TURN, title: 'Une Attaque !', light: ['.zone-12-play-area'],
        text: <>C’est le tour d’Alix, qui joue une <b>Milice</b> : les autres joueurs ne gardent que 3 cartes en main.</>,
        auto: [{ by: RIVAL, play: 'militia' }],
    },
    {
        chapter: TURN, title: 'Votre Réaction', light: [hand('moat'), '.action-bar-zone .btn-primary'],
        text: <>Mais vous avez les <b>Douves</b> ! Choisissez-les dans votre main, puis <b>validez</b>.</>,
        move: { reveal: 'moat' },
    },
    {
        chapter: TURN, title: 'Protégé', light: [HAND, '.center-header .opponents-hands-header | .phone-chip'],
        text: <>L’Attaque n’a pas d’effet sur vous. Alix paie 5 pièces pour un <b>Duché</b> : c’est à nouveau votre tour.</>,
        auto: [{ by: RIVAL, treasures: true }, { by: RIVAL, buy: 'duchy' }], settle: 1800,
    },
    {
        chapter: END, title: 'Pioche vide', light: [hand('moat')],
        text: <>Les Douves sont aussi une Action : +2 Cartes. Votre pioche est vide, votre <b>défausse sera mélangée</b> pour en refaire une. <b>Jouez-les</b>.</>,
        move: { play: 'moat' }, settle: 2600,
    },
    {
        chapter: END, title: 'Votre Or est revenu', light: [hand('gold')],
        text: <>L’Or acheté au tour précédent est dans votre main. C’est tout le jeu : <b>vos achats reviennent</b>, encore et encore.</>,
    },
    {
        chapter: END, title: 'Encore une fois', light: ['.btn-treasure'],
        text: <><b>Jouez vos Trésors</b>.</>,
        move: { treasures: true },
    },
    {
        chapter: END, title: 'La dernière Province', light: [pile('province')],
        text: <><b>8 pièces</b>, juste ce qu’il faut. <b>Achetez la dernière Province</b> : la partie s’arrêtera à la fin de ce tour.</>,
        phoneText: <><b>8 pièces</b>, juste ce qu’il faut. Touchez la <b>Province</b>, puis <b>Acheter</b> : la partie s’arrêtera.</>,
        move: { buy: 'province' }, settle: 1500,
    },
    {
        chapter: END, title: 'Vous avez gagné !', end: true,
        text: <>On compte les points de <b>toutes vos cartes</b>. À égalité, celui qui a joué le moins de tours gagne. Pour vous entraîner : créez une salle, puis « Ajouter un Bot ».</>,
    },
];

export const CHAPTERS = [BOARD, GOAL, CARDS, TURN, END];
