export interface HistoricalPersona {
    name: string;
    description: string;
    era: string;
    years: string;
    /** "Le saviez-vous ?": short, true facts shown in the bot's card */
    facts?: string[];
}

export const HISTORICAL_PERSONAS: HistoricalPersona[] = [
    // Haut Moyen Âge
    {
        name: "Clovis Ier",
        description: "Chef de guerre impitoyable, il unifie les tribus franques par les armes et la ruse. Sa conversion au catholicisme lors de la bataille de Tolbiac lui assure le soutien de l'Église.",
        era: "Haut Moyen Âge",
        years: "466 - 511",
        facts: [
          "L'épisode du vase de Soissons : un soldat brise un vase réclamé par Clovis ; un an plus tard, le roi lui fend le crâne en lui rappelant le vase.",
          "Il est baptisé à Reims par l'évêque Remi, avec, dit-on, 3 000 de ses guerriers."
        ]
    },
    {
        name: "Sainte Geneviève",
        description: "Figure spirituelle et politique majeure, elle galvanise le courage des Parisiens face à l'invasion des Huns d'Attila. Elle est la sainte patronne de Paris.",
        era: "Haut Moyen Âge",
        years: "420 - 500",
        facts: [
          "Pendant le blocus de Paris par les Francs de Childéric, elle remonte la Seine en bateau pour ramener du blé aux Parisiens affamés.",
          "La bibliothèque Sainte-Geneviève et le Panthéon se trouvent sur la montagne qui porte son nom."
        ]
    },
    {
        name: "Sainte Clotilde",
        description: "Princesse burgonde catholique, elle joue un rôle diplomatique crucial en épousant Clovis et en œuvrant sans relâche pour sa conversion.",
        era: "Haut Moyen Âge",
        years: "474 - 545",
        facts: [
          "Veuve, elle se retire à Tours, près du tombeau de saint Martin, où elle meurt plus de trente ans après Clovis.",
          "Une basilique néo-gothique lui est dédiée à Paris, dans le 7ᵉ arrondissement."
        ]
    },
    {
        name: "Dagobert Ier",
        description: "Roi puissant qui unifie le royaume et établit sa capitale à Paris. Connu pour sa justice itinérante et son mécénat artistique (Abbaye de Saint-Denis).",
        era: "Haut Moyen Âge",
        years: "602 - 639",
        facts: [
          "La chanson « Le bon roi Dagobert » (qui met sa culotte à l'envers) date du XVIIIᵉ siècle : c'est une satire écrite bien après lui.",
          "Il est le premier roi enterré dans la basilique de Saint-Denis, future nécropole des rois de France."
        ]
    },
    {
        name: "Saint Éloi",
        description: "Orfèvre de génie, trésorier et conseiller de Dagobert. Homme de foi, il rachète de nombreux esclaves et fonde des monastères.",
        era: "Haut Moyen Âge",
        years: "588 - 660",
        facts: [
          "C'est lui qui, dans la chanson, prévient le roi : « Ô mon roi, Votre Majesté est mal culottée ! »",
          "Il est le saint patron des orfèvres, des forgerons et des maréchaux-ferrants."
        ]
    },
    {
        name: "Charles Martel",
        description: "Maire du Palais et grand-père de Charlemagne. Sa victoire à Poitiers en 732 arrête l'expansion omeyyade en Europe de l'Ouest.",
        era: "Haut Moyen Âge",
        years: "688 - 741",
        facts: [
          "Son surnom « Martel » signifie « marteau », en souvenir de sa force au combat.",
          "Il gouverne le royaume des Francs sans jamais porter le titre de roi."
        ]
    },
    {
        name: "Pépin le Bref",
        description: "Fils de Charles Martel, il met fin à la dynastie mérovingienne et devient le premier roi sacré par une onction religieuse.",
        era: "Haut Moyen Âge",
        years: "714 - 768",
        facts: [
          "« Le Bref » viendrait de sa petite taille.",
          "En donnant au pape les terres conquises sur les Lombards (756), il pose la base des États pontificaux."
        ]
    },
    {
        name: "Charlemagne",
        description: "Conquérant infatigable, il double la taille du royaume et se fait couronner Empereur d'Occident en l'an 800. Il lance la Renaissance carolingienne.",
        era: "Haut Moyen Âge",
        years: "742 - 814",
        facts: [
          "Selon son biographe Éginhard, il gardait des tablettes sous son oreiller pour s'entraîner à écrire, sans jamais vraiment y parvenir.",
          "Il n'a pas « inventé l'école », comme le dit la chanson, mais il a beaucoup développé les écoles des monastères et des cathédrales."
        ]
    },
    {
        name: "Roland",
        description: "Héros de la Chanson de Roland, mort à Roncevaux. Archétype du chevalier loyal qui refuse de sonner du cor par fierté.",
        era: "Haut Moyen Âge",
        years: "? - 778",
        facts: [
          "Son épée s'appelle Durandal ; la légende dit qu'il fendit la montagne en voulant la briser, créant la Brèche de Roland dans les Pyrénées.",
          "La Chanson de Roland est l'un des plus anciens textes de la littérature française (vers 1100)."
        ]
    },
    {
        name: "Charles le Chauve",
        description: "Petit-fils de Charlemagne, son règne aboutit à la création de la Francie occidentale (France) après le Traité de Verdun.",
        era: "Haut Moyen Âge",
        years: "823 - 877",
        facts: [
          "Les Serments de Strasbourg (842), prononcés lors de son alliance avec son frère Louis, sont le plus ancien texte connu en langue romane, ancêtre du français.",
          "Son surnom serait peut-être ironique : certains pensent qu'il était au contraire très chevelu."
        ]
    },

    // Moyen Âge Central
    {
        name: "Hugues Capet",
        description: "Élu roi en 987, il installe le principe d'hérédité qui permettra à la dynastie capétienne de régner pendant 800 ans.",
        era: "Moyen Âge Central",
        years: "940 - 996",
        facts: [
          "Son surnom viendrait de la « cape » d'abbé laïc de Saint-Martin de Tours qu'il portait.",
          "Pendant la Révolution, Louis XVI fut jugé sous le nom de « Louis Capet », en référence à son lointain ancêtre."
        ]
    },
    {
        name: "Guillaume le Conquérant",
        description: "Duc de Normandie, il conquiert l'Angleterre en 1066 (bataille d'Hastings), devenant roi tout en restant vassal du roi de France.",
        era: "Moyen Âge Central",
        years: "1027 - 1087",
        facts: [
          "Sa conquête de l'Angleterre en 1066 est racontée sur la tapisserie de Bayeux, longue d'environ 70 mètres.",
          "Il fait recenser tout son royaume dans le « Domesday Book » (1086), un inventaire d'une précision exceptionnelle."
        ]
    },
    {
        name: "Urbain II",
        description: "Pape français qui déclenche la Première Croisade en 1095 avec son appel 'Dieu le veut !'.",
        era: "Moyen Âge Central",
        years: "1042 - 1099",
        facts: [
          "Il lance la première croisade à Clermont en 1095 ; la foule lui aurait répondu « Dieu le veut ! ».",
          "C'était un Français, né en Champagne, ancien moine de Cluny."
        ]
    },
    {
        name: "Pierre l'Ermite",
        description: "Prédicateur exalté qui entraîne la 'Croisade populaire' des pauvres gens avant même le départ des chevaliers.",
        era: "Moyen Âge Central",
        years: "1050 - 1115",
        facts: [
          "Il entraîne des milliers de pauvres gens dans une « croisade populaire » partie avant celle des chevaliers.",
          "Il parcourait les routes pieds nus sur une mule ; ses fidèles arrachaient les poils de l'animal pour les garder comme reliques."
        ]
    },
    {
        name: "Godefroy de Bouillon",
        description: "Chef militaire de la Première Croisade. Il refuse le titre de roi à Jérusalem, préférant 'Avoué du Saint-Sépulcre'.",
        era: "Moyen Âge Central",
        years: "1058 - 1100",
        facts: [
          "Après la prise de Jérusalem (1099), il refuse le titre de roi et se fait appeler « Avoué du Saint-Sépulcre ».",
          "Il aurait refusé de porter une couronne d'or là où le Christ avait porté une couronne d'épines."
        ]
    },
    {
        name: "Héloïse",
        description: "Femme d'une érudition exceptionnelle, célèbre pour sa passion tragique et sa correspondance philosophique avec Abélard.",
        era: "Moyen Âge Central",
        years: "1101 - 1164",
        facts: [
          "C'était l'une des femmes les plus savantes de son temps ; ses lettres à Abélard sont encore lues aujourd'hui.",
          "Elle repose avec Abélard au cimetière du Père-Lachaise, où leurs restes ont été transférés en 1817."
        ]
    },
    {
        name: "Pierre Abélard",
        description: "Logicien brillant et professeur charismatique, amant d'Héloïse. Il révolutionne la théologie médiévale.",
        era: "Moyen Âge Central",
        years: "1079 - 1142",
        facts: [
          "Professeur vedette à Paris, il attirait des centaines d'étudiants ; son livre « Sic et Non » confronte des textes qui se contredisent.",
          "Son amour pour Héloïse lui valut une terrible vengeance de l'oncle de celle-ci, le chanoine Fulbert."
        ]
    },
    {
        name: "Hugues de Payns",
        description: "Chevalier champenois fondateur de l'Ordre du Temple (Templiers) pour protéger les pèlerins en Terre Sainte.",
        era: "Moyen Âge Central",
        years: "1070 - 1136",
        facts: [
          "Il fonde vers 1120 l'ordre du Temple, dont il devient le premier grand maître.",
          "Les Templiers tirent leur nom de leur premier logement à Jérusalem, sur l'emplacement du Temple de Salomon."
        ]
    },
    {
        name: "Aliénor d'Aquitaine",
        description: "Reine de France puis d'Angleterre. Femme de caractère, mère de Richard Cœur de Lion et Jean sans Terre.",
        era: "Moyen Âge Central",
        years: "1122 - 1204",
        facts: [
          "Reine de France puis reine d'Angleterre, elle est la mère de Richard Cœur de Lion et de Jean sans Terre.",
          "Elle vit jusqu'à environ 82 ans, un âge exceptionnel pour l'époque."
        ]
    },
    {
        name: "Louis VII le Jeune",
        description: "Roi pieux participant à la Deuxième Croisade. Son divorce avec Aliénor d'Aquitaine a des conséquences désastreuses pour le royaume.",
        era: "Moyen Âge Central",
        years: "1120 - 1180",
        facts: [
          "Il part en croisade avec Aliénor ; le voyage tourne mal et leur mariage est annulé en 1152.",
          "Aliénor épouse ensuite Henri Plantagenêt, qui devient roi d'Angleterre : l'Aquitaine passe aux Anglais."
        ]
    },
    {
        name: "Abbé Suger",
        description: "Conseiller de Louis VI et VII, régent du royaume. Père de l'art gothique (Basilique Saint-Denis).",
        era: "Moyen Âge Central",
        years: "1080 - 1151",
        facts: [
          "Sa reconstruction de la basilique de Saint-Denis (vers 1140) est considérée comme la naissance de l'art gothique.",
          "Il gouverne le royaume comme régent pendant que Louis VII est en croisade."
        ]
    },
    {
        name: "Saint Bernard de Clairvaux",
        description: "Moine cistercien à l'influence politique immense. Il rédige la règle des Templiers et prêche la Deuxième Croisade.",
        era: "Moyen Âge Central",
        years: "1090 - 1153",
        facts: [
          "Il prêche la deuxième croisade à Vézelay en 1146, devant une foule immense.",
          "Il fonde l'abbaye de Clairvaux en 1115 et fait de l'ordre cistercien l'un des plus puissants d'Europe."
        ]
    },
    {
        name: "Chrétien de Troyes",
        description: "Auteur majeur des légendes arthuriennes (Lancelot, Perceval). Il introduit le mystère du Graal.",
        era: "Moyen Âge Central",
        years: "1130 - 1191",
        facts: [
          "Il est le premier à raconter la quête du Graal, dans « Perceval », resté inachevé.",
          "On lui doit Lancelot et le nom de Camelot, devenus incontournables dans les légendes arthuriennes."
        ]
    },
    {
        name: "Philippe II Auguste",
        description: "Grand stratège, vainqueur à Bouvines (1214). Il transforme la monarchie féodale en puissance nationale et modernise Paris (Louvre).",
        era: "Moyen Âge Central",
        years: "1165 - 1223",
        facts: [
          "Sa victoire à Bouvines (1214) est l'une des plus célèbres batailles du Moyen Âge français.",
          "Il fait construire une enceinte autour de Paris et la forteresse du Louvre, ancêtre du musée."
        ]
    },
    {
        name: "Blanche de Castille",
        description: "Régente énergique et mère de Saint Louis, elle défend le trône contre les barons révoltés.",
        era: "Moyen Âge Central",
        years: "1188 - 1252",
        facts: [
          "Deux fois régente du royaume, elle gouverne d'une main ferme pendant l'enfance puis la croisade de son fils Louis IX.",
          "Elle aurait dit préférer voir son fils mort plutôt que coupable d'un péché mortel."
        ]
    },
    {
        name: "Saint Louis (Louis IX)",
        description: "Roi modèle de justice (rendue sous un chêne) et de piété. Il meurt lors de sa seconde croisade à Tunis.",
        era: "Moyen Âge Central",
        years: "1214 - 1270",
        facts: [
          "La tradition le montre rendant la justice sous un chêne, dans le bois de Vincennes.",
          "Il fait construire la Sainte-Chapelle à Paris pour abriter la couronne d'épines ; il meurt devant Tunis en 1270."
        ]
    },
    {
        name: "Robert de Sorbon",
        description: "Confesseur de Saint Louis et fondateur du collège théologique qui deviendra la Sorbonne.",
        era: "Moyen Âge Central",
        years: "1201 - 1274",
        facts: [
          "Le collège qu'il fonde en 1257 pour les étudiants pauvres en théologie a donné son nom à la Sorbonne.",
          "Il était le chapelain et le confident de Saint Louis."
        ]
    },
    {
        name: "Jean de Joinville",
        description: "Biographe et ami intime de Saint Louis, son œuvre témoigne de la vie et des vertus du roi saint.",
        era: "Moyen Âge Central",
        years: "1224 - 1317",
        facts: [
          "Compagnon de Saint Louis en croisade, il écrit sa « Vie de Saint Louis » à plus de 80 ans.",
          "Il est mort à plus de 90 ans, après avoir connu six rois de France."
        ]
    },

    // Bas Moyen Âge
    {
        name: "Philippe IV le Bel",
        description: "Roi froid et calculateur qui renforce l'État. Il orchestre la destruction de l'Ordre du Temple en 1307.",
        era: "Bas Moyen Âge",
        years: "1268 - 1314",
        facts: [
          "Le vendredi 13 octobre 1307, il fait arrêter tous les Templiers du royaume en une seule journée.",
          "Il réunit en 1302 la première assemblée des trois ordres, ancêtre des États généraux."
        ]
    },
    {
        name: "Guillaume de Nogaret",
        description: "Juriste et bras droit de Philippe le Bel. Il instruit le procès des Templiers et s'attaque au Pape Boniface VIII.",
        era: "Bas Moyen Âge",
        years: "1260 - 1313",
        facts: [
          "En 1303, il mène l'« attentat d'Anagni » contre le pape Boniface VIII, retenu prisonnier par ses hommes.",
          "Juriste brillant, il est le cerveau du procès contre les Templiers."
        ]
    },
    {
        name: "Jacques de Molay",
        description: "Dernier Grand Maître des Templiers, brûlé vif sur l'île de la Cité. La légende lui attribue la malédiction des rois maudits.",
        era: "Bas Moyen Âge",
        years: "1244 - 1314",
        facts: [
          "Dernier grand maître des Templiers, il est brûlé à Paris en 1314, sur une petite île de la Seine.",
          "La légende dit qu'il maudit le roi et le pape : tous deux meurent dans l'année. C'est le point de départ des « Rois maudits »."
        ]
    },
    {
        name: "Jean II le Bon",
        description: "Roi chevaleresque capturé à Poitiers. Sa rançon oblige à la création du 'Franc'.",
        era: "Bas Moyen Âge",
        years: "1319 - 1364",
        facts: [
          "À la bataille de Poitiers (1356), son fils Philippe lui crie : « Père, gardez-vous à droite ! Père, gardez-vous à gauche ! »",
          "Le franc, première pièce de ce nom, est créé en 1360 pour payer sa rançon."
        ]
    },
    {
        name: "Étienne Marcel",
        description: "Prévôt des marchands de Paris, il tente une révolution bourgeoise mais finit assassiné.",
        era: "Bas Moyen Âge",
        years: "1302 - 1358",
        facts: [
          "Prévôt des marchands de Paris, il tient tête au dauphin et fait même tuer deux de ses conseillers sous ses yeux.",
          "Sa statue équestre se dresse aujourd'hui à côté de l'Hôtel de Ville de Paris."
        ]
    },
    {
        name: "Charles V le Sage",
        description: "Roi intellectuel qui reconquiert le territoire par la diplomatie. Fondateur de la librairie royale (future BNF).",
        era: "Bas Moyen Âge",
        years: "1338 - 1380",
        facts: [
          "Sa bibliothèque du Louvre, riche d'environ 900 manuscrits, est l'ancêtre de la Bibliothèque nationale de France.",
          "La construction de la Bastille commence sous son règne, en 1370."
        ]
    },
    {
        name: "Bertrand du Guesclin",
        description: "Connétable de France, expert en guérilla. L'un des rares non-royaux enterrés à Saint-Denis.",
        era: "Bas Moyen Âge",
        years: "1320 - 1380",
        facts: [
          "Prisonnier des Anglais, il aurait fixé lui-même une rançon énorme en disant que toutes les fileuses de France fileraient pour la payer.",
          "Son corps fut partagé entre plusieurs tombeaux : son cœur repose à Dinan, son corps à Saint-Denis."
        ]
    },
    {
        name: "Gaston Fébus",
        description: "Comte de Foix, prince éclairé et grand chasseur. Auteur du 'Livre de la chasse'.",
        era: "Bas Moyen Âge",
        years: "1331 - 1391",
        facts: [
          "Son « Livre de la chasse » (vers 1388) est l'un des plus beaux manuscrits du Moyen Âge.",
          "Il choisit lui-même le surnom de Fébus (Phœbus, le soleil), peut-être pour sa chevelure blonde."
        ]
    },
    {
        name: "Jean Froissart",
        description: "Chroniqueur majeur de la Guerre de Cent Ans et de l'idéal chevaleresque.",
        era: "Bas Moyen Âge",
        years: "1337 - 1405",
        facts: [
          "Ses « Chroniques » racontent la guerre de Cent Ans en voyageant de cour en cour pour interroger les témoins.",
          "Il a aussi été poète et chanoine, et a vécu à la cour d'Angleterre."
        ]
    },
    {
        name: "Nicolas Flamel",
        description: "Bourgeois parisien et mécène, la rumeur en a fait un alchimiste ayant découvert la Pierre Philosophale.",
        era: "Bas Moyen Âge",
        years: "1330 - 1418",
        facts: [
          "Écrivain public bien réel, il est devenu après sa mort un alchimiste de légende, qui aurait trouvé la pierre philosophale.",
          "Sa maison de la rue de Montmorency (1407) est l'une des plus anciennes de Paris."
        ]
    },
    {
        name: "Christine de Pizan",
        description: "Première femme de lettres professionnelle. Auteure féministe avant l'heure ('La Cité des Dames').",
        era: "Bas Moyen Âge",
        years: "1364 - 1430",
        facts: [
          "Elle est souvent considérée comme la première femme en France à vivre de sa plume.",
          "Dans « La Cité des dames » (1405), elle défend les femmes contre les préjugés de son temps."
        ]
    },
    {
        name: "Jean sans Peur",
        description: "Duc de Bourgogne ambitieux, assassiné sur le pont de Montereau en pleine guerre civile.",
        era: "Bas Moyen Âge",
        years: "1371 - 1419",
        facts: [
          "Il gagne son surnom à la bataille de Nicopolis (1396), contre les Ottomans.",
          "Après avoir fait assassiner Louis d'Orléans, il est lui-même tué sur le pont de Montereau en 1419."
        ]
    },
    {
        name: "Charles VII",
        description: "Le 'Victorieux'. Métamorphosé par Jeanne d'Arc, il termine la Guerre de Cent Ans et crée l'armée permanente.",
        era: "Bas Moyen Âge",
        years: "1403 - 1461",
        facts: [
          "Sacré à Reims en 1429 grâce à Jeanne d'Arc, il est surnommé « le Victorieux ».",
          "La bataille de Castillon (1453) met fin à la guerre de Cent Ans sous son règne."
        ]
    },
    {
        name: "Yolande d'Aragon",
        description: "Belle-mère de Charles VII et politicienne avisée, elle soutient Jeanne d'Arc et forge les alliances décisives.",
        era: "Bas Moyen Âge",
        years: "1381 - 1442",
        facts: [
          "On l'appelait « la reine des quatre royaumes ».",
          "Belle-mère de Charles VII, elle soutient Jeanne d'Arc et finance en partie l'armée envoyée à Orléans."
        ]
    },
    {
        name: "Jeanne d'Arc",
        description: "La Pucelle d'Orléans. Libère Orléans et fait sacrer le roi. Brûlée à Rouen, symbole de résistance nationale.",
        era: "Bas Moyen Âge",
        years: "1412 - 1431",
        facts: [
          "Elle fait lever le siège d'Orléans le 8 mai 1429 ; la ville le fête encore chaque année.",
          "Elle avait à peine 19 ans quand elle fut brûlée à Rouen, en 1431."
        ]
    },
    {
        name: "Gilles de Rais",
        description: "Compagnon de Jeanne d'Arc devenu tueur en série d'enfants. Inspire la légende de Barbe Bleue.",
        era: "Bas Moyen Âge",
        years: "1405 - 1440",
        facts: [
          "Compagnon de Jeanne d'Arc et maréchal de France à 25 ans.",
          "Condamné et exécuté à Nantes en 1440, il a souvent été rapproché de la légende de Barbe-Bleue."
        ]
    },
    {
        name: "La Hire (Étienne de Vignolles)",
        description: "Capitaine gascon fidèle à Jeanne d'Arc. Il est le 'Valet de Cœur' des jeux de cartes.",
        era: "Bas Moyen Âge",
        years: "1390 - 1443",
        facts: [
          "Dans le jeu de cartes français, le valet de cœur porte son nom : « La Hire ».",
          "Célèbre pour son franc-parler et ses colères, il combat aux côtés de Jeanne d'Arc."
        ]
    },
    {
        name: "Jean de Dunois",
        description: "Le Bâtard d'Orléans. Brillant tacticien qui dirige les armées royales lors de la reconquête finale.",
        era: "Bas Moyen Âge",
        years: "1402 - 1468",
        facts: [
          "Surnommé « le Bâtard d'Orléans », il défend la ville avant l'arrivée de Jeanne d'Arc.",
          "Il est l'ancêtre de la famille d'Orléans-Longueville."
        ]
    },
    {
        name: "Jacques Cœur",
        description: "Marchand génial et Grand Argentier, il finance la guerre mais finit disgracié par jalousie.",
        era: "Bas Moyen Âge",
        years: "1395 - 1456",
        facts: [
          "Sa devise : « À vaillans cuers riens impossible » (à cœur vaillant, rien d'impossible).",
          "Son palais de Bourges est l'un des plus beaux exemples d'architecture civile gothique."
        ]
    },
    {
        name: "Agnès Sorel",
        description: "Première favorite officielle influente. Elle lance la mode et meurt probablement empoisonnée.",
        era: "Bas Moyen Âge",
        years: "1422 - 1450",
        facts: [
          "Elle est la première favorite officielle d'un roi de France.",
          "En 2005, des analyses ont montré qu'elle était morte empoisonnée au mercure, peut-être par un traitement médical."
        ]
    },
    {
        name: "François Villon",
        description: "Poète maudit et génial de la fin du Moyen Âge, auteur de la 'Ballade des pendus'.",
        era: "Bas Moyen Âge",
        years: "1431 - 1463",
        facts: [
          "On lui doit le célèbre vers « Mais où sont les neiges d'antan ? ».",
          "Condamné à la pendaison, il écrit la « Ballade des pendus » ; sa peine est commuée en exil, et on perd ensuite sa trace."
        ]
    },
    {
        name: "Louis XI",
        description: "L'Universelle Aragne. Roi diplomate et rusé qui brise les féodaux et agrandit la France.",
        era: "Bas Moyen Âge",
        years: "1423 - 1483",
        facts: [
          "Ses ennemis l'appelaient « l'universelle aragne » (l'araignée), tant il tissait de complots.",
          "On raconte qu'il enfermait certains prisonniers dans des cages de fer surnommées les « fillettes du roi »."
        ]
    }
];
