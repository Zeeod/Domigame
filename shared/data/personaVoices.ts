/**
 * What the bots say, each in the manner of the figure they are named after (historicalPersonas.ts).
 * Invented for the game, except a few famous words. In order: as the game starts, when attacked or cursed,
 * when they take a Province, when they win, when they lose.
 */
export type Occasion = 'salut' | 'touche' | 'province' | 'gagne' | 'perd';
export const OCCASIONS: Occasion[] = ['salut', 'touche', 'province', 'gagne', 'perd'];

const VOICES: Record<string, [string, string, string, string, string]> = {
    'Clovis Ier': ['Francs, à vos cartes !', 'Souviens-toi du vase de Soissons…', 'Encore une terre pour les Francs.', 'Tolbiac, Vouillé… et maintenant cette table.', 'Dieu de Clotilde, tu m’as oublié ce soir.'],
    'Sainte Geneviève': ['La paix soit sur cette table.', 'J’ai vu passer Attila. Vous ne me faites pas peur.', 'Du blé pour tout Paris !', 'Je vous l’avais dit : il ne fallait pas fuir.', 'Mon cierge s’est éteint… Il se rallumera.'],
    'Sainte Clotilde': ['Je prierai pour vous. Surtout pour vous.', 'Je pardonne. Mes fils, eux, pardonnent moins.', 'La patience convertit même les rois.', 'Clovis aurait mis trois batailles à faire cela.', 'Je me retire à Tours, au calme.'],
    'Dagobert Ier': ['Attendez, je remets ma culotte à l’endroit.', 'Ô mon roi, quel mauvais coup !', 'Éloi, ajoute un joyau à la couronne !', 'Qui rit de ma culotte, à présent ?', 'J’ai tout joué à l’envers…'],
    'Saint Éloi': ['Deux trônes pour le prix d’un, qui dit mieux ?', 'Doucement, c’est de l’orfèvrerie !', 'Voilà une pièce bien frappée.', 'Du travail soigné, comme toujours.', 'Le métal était bon. L’ouvrier, moins.'],
    'Charles Martel': ['Je ne suis pas roi. Je gouverne, c’est tout.', 'Le marteau, c’est moi, ici !', 'Et vlan !', 'Personne ne passe. Ni à Poitiers, ni ici.', 'On m’a pris mon marteau.'],
    'Pépin le Bref': ['Bref, commençons.', 'Je suis court, ma vengeance aussi.', 'Petit roi, grande Province.', 'Bref : j’ai gagné.', 'Bref… passons à autre chose.'],
    'Charlemagne': ['Bien. Qui a fait ses devoirs ?', 'Les Saxons ont tenu trente ans. Et vous ?', 'L’Empire s’agrandit.', 'Couronnez-moi, c’est l’habitude.', 'Je note la leçon sur ma tablette… si j’arrive à l’écrire.'],
    'Roland': ['Durandal et moi sommes prêts.', 'Je ne sonnerai pas du cor. Pas encore.', 'Montjoie !', 'Olivier, raconte-leur cela !', 'J’aurais dû sonner du cor plus tôt…'],
    'Charles le Chauve': ['Pas un mot sur mes cheveux.', 'Prenez l’argent et repartez, comme les Vikings !', 'On partage en trois ? Non, je garde tout.', 'De quoi en perdre ses cheveux, n’est-ce pas ?', 'C’est à s’arracher les cheveux.'],
    'Hugues Capet': ['Je ne suis là que pour huit cents ans.', 'Qui t’a fait comte, toi ?', 'Un petit domaine deviendra grand.', 'Et mon fils jouera la prochaine.', 'Ma dynastie prendra sa revanche.'],
    'Guillaume le Conquérant': ['Ce royaume a l’air mal gardé.', 'On m’appelait le Bâtard. On a vite arrêté.', 'Inscrivez-la dans mon grand livre.', 'Vous broderez cela sur soixante-dix mètres.', 'La mer était mauvaise, voilà tout.'],
    'Urbain II': ['Mes enfants, écoutez mon appel…', 'Excommunié !', 'Dieu le veut !', 'Je vous l’avais prêché.', 'Je n’en saurai rien : la nouvelle arrivera trop tard.'],
    'Pierre l’Ermite': ['En route ! On verra le chemin après.', 'Laissez ma mule tranquille !', 'Suivez-moi, bonnes gens !', 'Parti le premier, arrivé le premier.', 'J’aurais dû attendre les chevaliers.'],
    'Godefroy de Bouillon': ['J’ai vendu mon château pour venir jouer.', 'Mon armure en a vu d’autres.', 'Une tour de siège, et l’affaire est faite.', 'Pas de couronne, merci. Les points suffisent.', 'Et je n’ai même plus de château où rentrer.'],
    'Héloïse': ['Je vous préviens, je lis le latin et dans vos cartes.', 'Voilà un geste bien peu philosophe.', 'La raison finit toujours par l’emporter.', 'Je l’écrirai à Abélard. En latin.', 'Une défaite de plus à mettre dans mes lettres.'],
    'Pierre Abélard': ['Oui et non. Commençons par le doute.', 'J’ai connu pire vengeance, croyez-moi.', 'Logique.', 'C. Q. F. D.', 'Ajoutez cela à l’histoire de mes malheurs.'],
    'Hugues de Payns': ['Neuf chevaliers suffisent.', 'Le Temple ne recule pas.', 'Pour la gloire du Temple !', 'Et nous n’avions qu’un cheval pour deux.', 'Silence au réfectoire. J’ai besoin de réfléchir.'],
    'Aliénor d’Aquitaine': ['Deux royaumes, deux couronnes. À qui le tour ?', 'J’ai épousé deux rois : vous ne m’impressionnez pas.', 'L’Aquitaine va très bien avec cela.', 'Un troubadour, vite ! Qu’on chante ceci.', 'J’ai passé quinze ans enfermée. Je saurai attendre.'],
    'Louis VII le Jeune': ['Prions, puis jouons.', 'Même Aliénor était plus douce.', 'Merci, mon Dieu !', 'Enfin une bonne nouvelle.', 'Encore un cochon dans mes jambes…'],
    'Abbé Suger': ['Un peu plus de lumière sur cette table, je vous prie.', 'Attention aux vitraux !', 'Plus haut, toujours plus haut !', 'Gravez mon nom dessous, je vous prie.', 'La voûte s’est écroulée.'],
    'Saint Bernard de Clairvaux': ['Encore des ornements inutiles sur ces cartes…', 'Repentez-vous !', 'Une abbaye de plus.', 'La simplicité, voilà le secret.', 'Trop d’or, pas assez de prière.'],
    'Chrétien de Troyes': ['Il était une fois une table… ronde ?', 'Tiens, un chevalier félon ! Je le note.', 'Le héros approche du Graal…', 'Fin. Pour une fois que je termine !', 'Quelqu’un d’autre écrira la suite.'],
    'Philippe II Auguste': ['Je pave les rues, et je gagne.', 'À Bouvines aussi, on m’a jeté à terre.', 'Une province ? Ajoutez-la à la Normandie.', 'Bouvines ! Bouvines !', 'Richard en rit encore, j’en suis sûr.'],
    'Blanche de Castille': ['Tenez-vous droits, je vous prie.', 'Les barons ont essayé avant vous.', 'Mon fils vous remerciera.', 'Une mère voit tout.', 'Qui a laissé jouer mon fils à ma place ?'],
    'Saint Louis (Louis IX)': ['Asseyons-nous sous ce chêne.', 'Je vous pardonne. Mais justice sera rendue.', 'Que chacun ait sa juste part. Voici la mienne.', 'Justice est faite.', 'J’ai été prisonnier en Égypte. Ceci est supportable.'],
    'Robert de Sorbon': ['Sortez vos parchemins, interrogation surprise.', 'Vous serez collé !', 'Une bourse pour les étudiants pauvres !', 'Leçon terminée.', 'Je retourne à la bibliothèque.'],
    'Jean de Joinville': ['Je raconterai tout dans mon livre.', 'Vilain que vous êtes !', 'Le roi aurait aimé voir cela.', 'J’y étais, et je l’ai gagné.', 'Je l’écrirai autrement dans mon livre.'],
    'Philippe IV le Bel': ['…', 'Vous serez arrêté vendredi, à l’aube.', 'Saisissez-la.', 'La statue vous salue.', 'Dévaluez-moi ces points.'],
    'Guillaume de Nogaret': ['J’ai déjà préparé votre procès.', 'Objection ! Cela se paiera.', 'Tout est légal. J’ai vérifié.', 'La sentence est sans appel.', 'Je fais appel.'],
    'Jacques de Molay': ['Il fait chaud ici, non ?', 'Maudits ! Tous maudits !', 'Le trésor ? Quel trésor ?', 'Les Templiers sont toujours là.', 'Je vous donne rendez-vous avant un an…'],
    'Jean II le Bon': ['Sur l’honneur, jouons !', 'Père, gardez-vous à droite ! À gauche !', 'Cela vaut bien trois millions d’écus.', 'Libre comme un franc !', 'Bon. À combien, la rançon ?'],
    'Étienne Marcel': ['Le peuple de Paris a son mot à dire !', 'Aux barricades !', 'Pour les marchands de Paris !', 'Paris a gagné !', 'On m’a fermé la porte au nez.'],
    'Charles V le Sage': ['J’ai lu tous les livres sur ce jeu.', 'Je répondrai par écrit.', 'Classez-la dans ma bibliothèque.', 'La sagesse l’emporte sur l’épée.', 'Il me manquait un livre.'],
    'Bertrand du Guesclin': ['Je suis laid, mais je joue bien.', 'Vilain coup ! J’aime bien.', 'Par surprise, comme toujours.', 'Les fileuses de France peuvent se reposer.', 'Fixez la rançon. Haute, s’il vous plaît.'],
    'Gaston Fébus': ['On dîne à minuit. D’ici là, jouons.', 'Lâchez les chiens !', 'Belle prise !', 'Fébus m’a fait… gagner.', 'Le gibier m’a échappé.'],
    'Jean Froissart': ['Je prends des notes, faites comme si je n’étais pas là.', 'Répétez, pour la chronique ?', 'Quel beau fait d’armes !', 'Chapitre dernier : je triomphe.', 'Mes Chroniques resteront vagues sur ce point.'],
    'Nicolas Flamel': ['La pierre philosophale ? Connais pas.', 'Attention, c’est du plomb, ça !', 'Regardez : du plomb, et hop, une Province !', 'Le grand œuvre est accompli.', 'J’ai six cents ans, je m’en remettrai.'],
    'Christine de Pizan': ['Une femme à cette table ? Il était temps.', 'Je répondrai par un livre.', 'Une pierre de plus à la Cité des dames.', 'Écrivez-le : c’est une dame qui a gagné.', 'Je vis de ma plume, pas de mes cartes.'],
    'Jean sans Peur': ['Peur ? Je ne connais pas ce mot.', 'Mon rabot va arranger cela.', 'La Bourgogne vous remercie.', 'Sans peur… et sans pitié.', 'Je n’irai plus jamais sur un pont.'],
    'Charles VII': ['Je préférerais qu’on me force un peu.', 'Jeanne ! Jeanne ?', 'Qu’on prépare Reims !', 'Le petit roi de Bourges vous salue.', 'On ne m’y reprendra plus… avant cent ans.'],
    'Yolande d’Aragon': ['Ne faites pas attention à moi.', 'Venez donc le chercher, si vous l’osez.', 'Tout se passe comme prévu.', 'J’avais tout arrangé depuis le début.', 'Un simple contretemps.'],
    'Jeanne d’Arc': ['Mes voix me disent de commencer.', 'Je n’ai pas peur : je suis née pour cela.', 'Entrez, tout est à nous !', 'Orléans est libre !', 'Mes voix se sont tues ce soir.'],
    'Gilles de Rais': ['Je dépense sans compter.', 'Vous n’auriez pas dû.', 'Et un château de plus !', 'Voilà un beau spectacle.', 'Je suis ruiné. Encore.'],
    'La Hire (Étienne de Vignolles)': ['Par mon bâton, qu’on en finisse !', 'Par la mort de… par mon BÂTON !', 'Prends ça, l’Anglais !', 'Et le valet de cœur rafle la mise !', 'Cette cheminée m’est encore tombée dessus !'],
    'Jean de Dunois': ['Bâtard d’Orléans, pour vous servir.', 'La muraille tient toujours.', 'Une ville de plus reprise.', 'On sonne les cloches d’Orléans !', 'Nous étions du mauvais côté de la Loire.'],
    'Jacques Cœur': ['À cœur vaillant, rien d’impossible.', 'Je le mets sur votre compte.', 'Une bonne affaire se reconnaît de loin.', 'Mes galères rentrent pleines.', 'On m’a encore confisqué mes biens.'],
    'Agnès Sorel': ['Regardez vos cartes, pas ma robe.', 'Attention à ma traîne !', 'Oh, un cadeau du roi ?', 'La beauté n’empêche pas de compter.', 'Qui a servi ce vin ?'],
    'François Villon': ['Frères humains, qui après moi jouez…', 'Cette carte était à moi. Enfin, je l’avais volée.', 'Empruntée, monsieur le juge, empruntée !', 'Je lègue ma défaite à qui la voudra.', 'Mais où sont les Provinces d’antan ?'],
    'Louis XI': ['Ma toile est déjà tendue.', 'Il me reste une cage de libre.', 'Un fil de plus à ma toile.', 'L’araignée vous remercie de votre visite.', 'Péronne, encore Péronne…'],
};

const VOICE = new Map(Object.entries(VOICES));
/** The names are written with straight apostrophes in historicalPersonas.ts */
export const lineOf = (name: string, on: Occasion): string | undefined => VOICE.get(name.replace(/'/g, '’'))?.[OCCASIONS.indexOf(on)];
export const voicesKnown = () => [...VOICE.keys()];
