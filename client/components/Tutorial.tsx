/**
 * "Comment jouer": the goal and the basic rules in a few short pages, opened from the home page.
 * Text on one side, a scene on the other; two scenes are played (the Action and the Buy phases).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { CardFrame } from './CardFrame';
import { FitToBox } from './FitToBox';
import { useCardInspect } from '../context/CardInspectContext';
import { isPhone } from '../utils/device';
import './Tutorial.css';

const Card: React.FC<{ id: string; onClick?: () => void; off?: boolean; on?: boolean; label?: string }> = ({ id, onClick, off, on, label }) => (
    <div className={`tuto-card ${off ? 'off' : ''} ${on ? 'on' : ''}`}>
        <CardFrame cardId={id} variant="full" showCost fitText onClick={onClick} />
        {label && <span className="tuto-card-label">{label}</span>}
    </div>
);

const Counters: React.FC<{ actions?: number; buys: number; coins: number }> = ({ actions, buys, coins }) => (
    <div className="tuto-counters">
        {actions !== undefined && <span className={actions ? '' : 'zero'}>Actions <b>{actions}</b></span>}
        <span className={buys ? '' : 'zero'}>Achats <b>{buys}</b></span>
        <span>Pièces <b>{coins}</b></span>
    </div>
);

// ---------------------------------------------------------------------------- Scenes

const HAND = ['village', 'smithy', 'copper', 'copper', 'estate'];
const DECK = ['silver', 'copper', 'estate', 'copper'];

const ActionScene: React.FC = () => {
    const [played, setPlayed] = useState<string[]>([]);
    // Village: +1 Card, +2 Actions. Smithy: +3 Cards. Each one played costs 1 Action
    const actions = played.reduce((n, id) => n - 1 + (id === 'village' ? 2 : 0), 1);
    const drawn = played.reduce((n, id) => n + (id === 'village' ? 1 : 3), 0);
    const hand = [...HAND.filter(id => !played.includes(id)), ...DECK.slice(0, drawn)];
    const stuck = actions === 0 && played.length === 1;
    const done = played.length === 2;
    return (
        <div className="tuto-scene demo">
            <Counters actions={actions} buys={1} coins={0} />
            <div className="tuto-label">En jeu</div>
            <div className="tuto-cards small played">{played.map(id => <Card key={id} id={id} />)}</div>
            <div className="tuto-label">Votre main ({hand.length} cartes)</div>
            <div className="tuto-cards small">
                {hand.map((id, i) => {
                    const action = id === 'village' || id === 'smithy';
                    const ok = action && actions > 0;
                    return <Card key={i + id} id={id} on={ok} off={action && !ok} onClick={ok ? () => setPlayed(p => [...p, id]) : undefined} />;
                })}
            </div>
            <div className={`tuto-say ${stuck ? 'bad' : done ? 'good' : ''}`}>
                <span>{stuck ? 'Plus d’Action : le Village reste en main. Dommage !'
                    : done ? 'Bravo ! Les deux cartes sont jouées, et vous avez 7 cartes en main.'
                    : played.length ? 'Le Village a donné 2 Actions : vous pouvez continuer.'
                    : 'À vous : jouez une carte Action.'}</span>
                {(stuck || done) && <button onClick={() => setPlayed([])}>Recommencer</button>}
            </div>
        </div>
    );
};

const PURSE: [string, number][] = [['copper', 1], ['copper', 1], ['silver', 2], ['gold', 3]];
const SHOP: [string, number][] = [['silver', 3], ['smithy', 4], ['market', 5], ['gold', 6], ['province', 8]];

const BuyScene: React.FC = () => {
    const [paid, setPaid] = useState<number[]>([]);
    const [bought, setBought] = useState<[string, number] | null>(null);
    const coins = paid.reduce((n, i) => n + PURSE[i][1], 0) - (bought?.[1] ?? 0);
    const reset = () => { setPaid([]); setBought(null); };
    return (
        <div className="tuto-scene demo">
            <Counters buys={bought ? 0 : 1} coins={coins} />
            <div className="tuto-label">La Réserve</div>
            <div className="tuto-cards small">
                {SHOP.map(([id, cost]) => {
                    const ok = !bought && coins >= cost;
                    return <Card key={id} id={id} on={ok} off={!ok && bought?.[0] !== id} onClick={ok ? () => setBought([id, cost]) : undefined} />;
                })}
            </div>
            <div className="tuto-label">Vos Trésors</div>
            <div className="tuto-cards small">
                {PURSE.map(([id], i) => {
                    const ok = !bought && !paid.includes(i);
                    return <Card key={i} id={id} on={ok} off={!ok} onClick={ok ? () => setPaid(p => [...p, i]) : undefined} />;
                })}
            </div>
            <div className={`tuto-say ${bought ? 'good' : ''}`}>
                <span>{bought ? 'La carte achetée part dans votre défausse : vous la piocherez plus tard.'
                    : paid.length === PURSE.length ? '7 pièces : pas assez pour une Province. Achetez autre chose !'
                    : 'À vous : jouez vos Trésors, puis achetez une carte.'}</span>
                {bought && <button onClick={reset}>Recommencer</button>}
            </div>
        </div>
    );
};

const CardScene: React.FC = () => (
    <div className="tuto-scene anatomy">
        <div className="tuto-notes left">
            <span>Son prix en pièces</span>
        </div>
        <div className="tuto-big"><Card id="market" /></div>
        <div className="tuto-notes right">
            <span>Son nom</span>
            <span>Ce qu’elle fait</span>
            <span>Son type</span>
        </div>
    </div>
);

const TurnScene: React.FC = () => (
    <div className="tuto-scene turn">
        {[
            ['1', 'Action', 'Jouez 1 carte Action', 'blue'],
            ['2', 'Achat', 'Jouez vos Trésors, puis achetez 1 carte', 'gold'],
            ['3', 'Nettoyage', 'Tout part dans la défausse, vous piochez 5 cartes', 'grey'],
        ].map(([n, name, text, color]) => (
            <div key={n} className={`tuto-step ${color}`}><i>{n}</i><div><b>{name}</b><span>{text}</span></div></div>
        ))}
        <div className="tuto-next">↻ puis c’est au joueur suivant</div>
    </div>
);

const CycleScene: React.FC = () => (
    <div className="tuto-scene cycle">
        <div className="tuto-stage"><div className="tuto-deck" /><b>Pioche</b></div>
        <div className="tuto-arrow">→<small>5 cartes</small></div>
        <div className="tuto-stage"><div className="tuto-fan"><Card id="copper" /><Card id="village" /><Card id="estate" /></div><b>Main</b></div>
        <div className="tuto-arrow">→<small>fin du tour</small></div>
        <div className="tuto-stage"><Card id="market" /><b>Défausse</b></div>
        <div className="tuto-back">↩ pioche vide : la défausse est mélangée et redevient votre pioche</div>
    </div>
);

const Cards: React.FC<{ rows: [string, string?][][] }> = ({ rows }) => (
    <div className="tuto-scene">
        {rows.map((r, i) => <div key={i} className="tuto-cards">{r.map(([id, label]) => <Card key={id} id={id} label={label} />)}</div>)}
    </div>
);

const EndScene: React.FC = () => (
    <div className="tuto-scene end">
        <div className="tuto-ends">
            <div><Card id="province" /><b>0</b><span>La pile des Provinces est vide</span></div>
            <em>ou</em>
            <div><div className="tuto-fan"><Card id="village" /><Card id="smithy" /><Card id="market" /></div><b>0</b><span>3 piles sont vides</span></div>
        </div>
        <div className="tuto-next">🏆 le plus de points de victoire gagne</div>
    </div>
);

const ControlScene: React.FC = () => {
    const rows = isPhone() ? [
        ['Toucher une carte de sa main', 'la jouer'],
        ['Toucher une carte de la Réserve', 'la voir, puis « Acheter »'],
        ['Appui long sur une carte', 'la voir en grand'],
    ] : [
        ['Clic sur une carte de sa main', 'la jouer'],
        ['Clic sur une carte de la Réserve', 'l’acheter'],
        ['Survol', 'lire la carte'],
        ['Clic droit sur une carte', 'la voir en grand'],
    ];
    return (
        <div className="tuto-scene controls">
            {[...rows, ['💰 TOUT JOUER', 'jouer tous ses Trésors d’un coup'], ['🛒 ACHETER', 'finir la phase Action'], ['FIN DU TOUR', 'passer au joueur suivant'], [isPhone() ? '☰ puis 🐞' : '🐞', 'signaler un bug']].map(([k, v]) => (
                <div key={k} className="tuto-control"><kbd>{k}</kbd><span>{v}</span></div>
            ))}
        </div>
    );
};

// ---------------------------------------------------------------------------- Pages

const PAGES: { short: string; title: string; text: React.ReactNode; scene: React.ReactNode }[] = [
    {
        short: 'But du jeu', title: 'Le but du jeu',
        text: <>
            <p>Vous bâtissez un royaume, représenté par <b>votre paquet de cartes</b>. Chacun a le sien, presque vide au départ, et l’améliore en achetant des cartes.</p>
            <p>À la fin, on compte les <b>points de victoire (PV)</b> de toutes les cartes de chacun. <b>Le plus de points gagne.</b></p>
            <p className="tuto-tip">Le piège : les cartes Victoire rapportent des points, mais ne servent le plus souvent à rien pendant la partie.</p>
        </>,
        scene: <Cards rows={[[['estate', '1 PV'], ['duchy', '3 PV'], ['province', '6 PV']]]} />,
    },
    {
        short: 'Le départ', title: 'Votre paquet de départ',
        text: <>
            <p>Tout le monde commence avec les mêmes 10 cartes : <b>7 Cuivres</b> et <b>3 Domaines</b>. Elles sont mélangées et vous en piochez <b>5</b>.</p>
            <p>Au centre, la <b>Réserve</b> : les Trésors, les cartes Victoire et <b>10 cartes Royaume</b>, différentes à chaque partie. C’est là que tout le monde achète.</p>
            <p className="tuto-tip">Certaines extensions changent un peu les cartes de départ.</p>
        </>,
        scene: <Cards rows={[[['copper', '× 7'], ['estate', '× 3']]]} />,
    },
    {
        short: 'Les cartes', title: 'Lire une carte',
        text: <>
            <ul>
                <li><i className="dot gold" /><span><b>Trésor</b> : donne des pièces pour acheter.</span></li>
                <li><i className="dot green" /><span><b>Victoire</b> : donne des points à la fin.</span></li>
                <li><i className="dot white" /><span><b>Action</b> : fait quelque chose quand on la joue.</span></li>
            </ul>
            <p>Le <b>Marché</b> se lit : piochez 1 carte, vous pouvez jouer 1 Action de plus, acheter 1 carte de plus, et vous avez 1 pièce de plus. Tout cela <b>pour ce tour</b>.</p>
        </>,
        scene: <CardScene />,
    },
    {
        short: 'Un tour', title: 'Un tour en 3 phases',
        text: <>
            <p>À chaque tour vous avez <b>1 Action</b> et <b>1 Achat</b>. Les cartes jouées peuvent en donner plus.</p>
            <p>On ne revient jamais en arrière : une fois à l’Achat, il est trop tard pour jouer ses cartes Action.</p>
            <p className="tuto-tip">Rien n’est obligatoire : vous pouvez ne rien jouer et ne rien acheter.</p>
        </>,
        scene: <TurnScene />,
    },
    {
        short: 'Phase Action', title: '1. La phase Action',
        text: <>
            <p>Jouer une carte Action <b>coûte 1 Action</b>. Faites ensuite ce qu’elle dit, de haut en bas.</p>
            <p>Une carte qui donne <b>+1 Action</b> ou <b>+2 Actions</b> permet donc d’en jouer d’autres derrière.</p>
            <p className="tuto-tip"><b>Essayez !</b> Jouez le Village et le Forgeron. L’ordre compte…</p>
        </>,
        scene: <ActionScene />,
    },
    {
        short: 'Phase Achat', title: '2. La phase Achat',
        text: <>
            <p>Jouez vos <b>Trésors</b> : ils ne coûtent pas d’Action. Leurs pièces s’ajoutent à celles de vos cartes Action.</p>
            <p>Achetez ensuite une carte de la Réserve (<b>1 par Achat</b>). Les pièces non dépensées sont perdues ; vos Trésors, eux, vous reviendront.</p>
            <p className="tuto-tip"><b>Essayez !</b> Jouez vos Trésors, puis achetez une carte.</p>
        </>,
        scene: <BuyScene />,
    },
    {
        short: 'Le cycle', title: '3. Le nettoyage et le cycle',
        text: <>
            <p>En fin de tour, <b>tout part dans votre défausse</b> : cartes jouées, cartes achetées, et même celles restées en main. Puis vous piochez 5 cartes.</p>
            <p>Quand la pioche est vide, la défausse est mélangée. <b>Vos achats reviennent donc en main</b>, encore et encore.</p>
            <p className="tuto-tip">Mieux vaut un petit paquet de bonnes cartes qu’un gros paquet moyen.</p>
        </>,
        scene: <CycleScene />,
    },
    {
        short: 'Attaques', title: 'Attaquer, écarter…',
        text: <>
            <ul>
                <li><i className="dot red" /><span><b>Attaque</b> : gêne tous vos adversaires.</span></li>
                <li><i className="dot blue" /><span><b>Réaction</b> : se joue hors de son tour. Les Douves vous protègent.</span></li>
                <li><i className="dot purple" /><span><b>Malédiction</b> : −1 PV, on vous la donne.</span></li>
                <li><i className="dot grey" /><span><b>Écarter</b> : la carte quitte votre paquet pour de bon. Parfait pour se débarrasser des Cuivres.</span></li>
                <li><i className="dot white" /><span><b>Défausser</b> : elle reviendra.</span></li>
            </ul>
        </>,
        scene: <Cards rows={[[['militia', 'Attaque'], ['moat', 'Réaction'], ['curse', 'Malédiction'], ['chapel', 'Écarter']]]} />,
    },
    {
        short: 'La fin', title: 'La fin de la partie',
        text: <>
            <p>La partie s’arrête à la fin d’un tour si la pile des <b>Provinces</b> est vide, ou si <b>3 piles</b> de la Réserve le sont (4 à cinq joueurs).</p>
            <p>À égalité de points, celui qui a joué <b>le moins de tours</b> gagne.</p>
            <p className="tuto-tip">Achetez des Argents et des Actions au début, puis des Provinces dès que vous atteignez 8 pièces.</p>
        </>,
        scene: <EndScene />,
    },
    {
        short: 'Les commandes', title: 'À vous de jouer !',
        text: <>
            <p>Le jeu applique les règles pour vous : les cartes jouables sont mises en valeur, et un message vous dit toujours <b>ce que vous devez faire</b>.</p>
            <p>Les extensions ajoutent des cartes et des règles. Pour une première partie, gardez la <b>Base</b>.</p>
            <p className="tuto-tip">Entraînez-vous : créez une salle, puis « Ajouter un Bot ».</p>
        </>,
        scene: <ControlScene />,
    },
];

export const Tutorial: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [page, setPage] = useState(0);
    const { zoomedCardId, clearHovered } = useCardInspect();
    const last = page === PAGES.length - 1;
    const go = useCallback((n: number) => {
        clearHovered();
        setPage(Math.max(0, Math.min(PAGES.length - 1, n)));
    }, [clearHovered]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (zoomedCardId) return; // the big card takes the keys
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight') go(page + 1);
            else if (e.key === 'ArrowLeft') go(page - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [page, go, onClose, zoomedCardId]);

    const p = PAGES[page];
    return (
        <div className="tuto-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="tuto" role="dialog" aria-label="Comment jouer">
                <nav className="tuto-nav">
                    <div className="tuto-nav-title">Comment jouer</div>
                    {PAGES.map((x, i) => (
                        <button key={x.short} className={`${i === page ? 'active' : ''} ${i < page ? 'seen' : ''}`} onClick={() => go(i)} aria-label={x.short}>
                            <i>{i + 1}</i><span>{x.short}</span>
                        </button>
                    ))}
                </nav>
                <button className="tuto-close" onClick={onClose} aria-label="Fermer">✕</button>
                <div className="tuto-page" key={page}>
                    <div className="tuto-text">
                        <h2>{p.title}</h2>
                        {p.text}
                    </div>
                    <FitToBox className="tuto-visual" maxScale={1.5}>{p.scene}</FitToBox>
                </div>
                <div className="tuto-foot">
                    <button className="tuto-prev" onClick={() => go(page - 1)} disabled={page === 0}>Précédent</button>
                    <span>{page + 1} / {PAGES.length}</span>
                    <button className="tuto-go" onClick={() => (last ? onClose() : go(page + 1))}>{last ? 'C’est parti !' : 'Suivant'}</button>
                </div>
            </div>
        </div>
    );
};
