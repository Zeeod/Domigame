/**
 * More about the historical figures of the bots (historicalPersonas.ts): the key dates of their life and
 * other "Did you know?" facts. Legends are told as such. Loaded only when a card is opened.
 */
export interface PersonaLife { dates: [when: string, what: string][]; facts: string[] }

export const PERSONA_LIVES: Record<string, PersonaLife> = {
    'Clovis Ier': {
        dates: [['481', 'À une quinzaine d’années, il succède à son père Childéric à la tête des Francs saliens.'], ['486', 'Il bat Syagrius à Soissons, le dernier maître romain du nord de la Gaule.'], ['Vers 496', 'Bataille de Tolbiac contre les Alamans : il promet de se convertir s’il gagne.'], ['507', 'Victoire de Vouillé sur les Wisigoths, dont il chasse le royaume d’Aquitaine.'], ['511', 'Il réunit un concile à Orléans, puis meurt à Paris, dont il a fait sa capitale.']],
        facts: ['Son nom, Chlodowig, a évolué en « Ludovicus », puis en « Louis » : dix-huit rois de France portent donc son nom.', 'À sa mort, son royaume est partagé entre ses quatre fils, selon la coutume franque.', 'La loi salique, mise par écrit sous son règne, fixe surtout le prix à payer pour chaque blessure ou chaque vol.'],
    },
    'Sainte Geneviève': {
        dates: [['Vers 420', 'Elle naît à Nanterre.'], ['Vers 430', 'Enfant, elle rencontre l’évêque Germain d’Auxerre, qui remarque sa foi.'], ['451', 'Attila approche : elle convainc les Parisiens de ne pas fuir. Les Huns passent ailleurs.'], ['Vers 475', 'Elle fait bâtir une église sur le tombeau de saint Denis.'], ['Vers 500', 'Elle meurt très âgée, à plus de 80 ans.']],
        facts: ['Aux Parisiens qui voulaient fuir, elle aurait lancé : « Que les hommes fuient s’ils veulent ; nous, les femmes, nous prierons. »', 'On la représente souvent avec un cierge que le diable tente d’éteindre et qui se rallume toujours.', 'Elle est aussi la sainte patronne des gendarmes.'],
    },
    'Sainte Clotilde': {
        dates: [['Vers 474', 'Elle naît dans la famille royale des Burgondes.'], ['Vers 493', 'Elle épouse Clovis, encore païen.'], ['Vers 496', 'La victoire de Tolbiac décide son mari à se convertir.'], ['511', 'Veuve, elle se retire à Tours.'], ['545', 'Elle meurt et rejoint Clovis dans son église de Paris.']],
        facts: ['Leur premier fils mourut juste après son baptême : Clovis l’accusa d’avoir irrité ses dieux.', 'Clovis, à Tolbiac, aurait invoqué « le Dieu de Clotilde ».', 'Deux de ses petits-fils furent assassinés par leurs propres oncles, pour une affaire d’héritage. Un troisième, Cloud, y échappa et donna son nom à Saint-Cloud.'],
    },
    'Dagobert Ier': {
        dates: [['623', 'Son père Clotaire II lui confie l’Austrasie.'], ['629', 'Il devient roi de tous les Francs.'], ['631', 'Son armée est battue par les Slaves de Samo, à Wogastisburg.'], ['Vers 632', 'Il fait embellir l’abbaye de Saint-Denis.'], ['639', 'Il meurt et y est enterré.']],
        facts: ['On lui attribue un célèbre trône de bronze, conservé à la Bibliothèque nationale. Napoléon s’en servit en 1804 pour remettre des Légions d’honneur.', 'C’est l’un des derniers Mérovingiens à vraiment gouverner. Après lui viennent les « rois fainéants ».', 'Il s’entourait de conseillers brillants : Éloi, Ouen et Didier, tous trois devenus évêques et saints.'],
    },
    'Saint Éloi': {
        dates: [['Vers 588', 'Il naît à Chaptelat, près de Limoges.'], ['Vers 610', 'Apprenti orfèvre, il apprend à frapper la monnaie.'], ['Vers 632', 'Il fonde l’abbaye de Solignac.'], ['641', 'Il devient évêque de Noyon.'], ['660', 'Il meurt un 1er décembre, devenu depuis le jour de la Saint-Éloi.']],
        facts: ['Le roi lui aurait donné de l’or pour un trône : honnête, il en fabriqua deux avec la même quantité.', 'La légende raconte qu’il coupa la patte d’un cheval rétif, la ferra tranquillement, puis la remit en place.', 'Les forgerons fêtent encore la Saint-Éloi, et les mécaniciens et agriculteurs en ont fait aussi leur patron.'],
    },
    'Charles Martel': {
        dates: [['Vers 688', 'Il naît d’Alpaïde, seconde épouse du maire du palais Pépin de Herstal.'], ['715', 'Emprisonné par sa belle-mère Plectrude, il s’évade.'], ['717', 'Vainqueur à Vinchy, il s’impose peu à peu à tout le royaume.'], ['732', 'Il arrête une armée omeyyade entre Tours et Poitiers.'], ['741', 'Il meurt et partage le pouvoir entre ses fils, comme un roi.']],
        facts: ['De 737 à sa mort, il gouverne sans même nommer un nouveau roi : le trône reste vide.', 'Il repose à Saint-Denis, parmi les rois, alors qu’il n’en fut jamais un.', 'Il prit des terres à l’Église pour récompenser ses guerriers ; des moines racontèrent qu’on avait trouvé un dragon dans son tombeau vide.'],
    },
    'Pépin le Bref': {
        dates: [['741', 'Il devient maire du palais avec son frère Carloman.'], ['747', 'Carloman se fait moine : Pépin gouverne seul.'], ['751', 'Il dépose le dernier Mérovingien, Childéric III, et se fait élire roi.'], ['754', 'Le pape Étienne II vient en personne le sacrer à Saint-Denis.'], ['768', 'Il meurt en laissant deux fils : Charles, futur Charlemagne, et Carloman.']],
        facts: ['Il avait demandé au pape qui devait être roi : celui qui en a le titre ou celui qui en a le pouvoir ? La réponse lui convint.', 'Le dernier Mérovingien fut tondu et envoyé au monastère : ses longs cheveux étaient le signe de la royauté.', 'Selon la légende, il aurait tranché d’un coup d’épée un lion et un taureau pour faire taire les moqueurs.', 'Sa femme est restée célèbre sous le nom de « Berthe au grand pied ».'],
    },
    'Charlemagne': {
        dates: [['768', 'Il devient roi des Francs avec son frère, qui meurt trois ans plus tard.'], ['774', 'Il prend la couronne des Lombards, en Italie.'], ['772 à 804', 'Il mène plus de trente ans de guerre contre les Saxons.'], ['800', 'Le pape Léon III le couronne empereur à Rome, le jour de Noël.'], ['814', 'Il meurt à Aix-la-Chapelle, où il repose encore.']],
        facts: ['La célèbre « barbe fleurie » est une invention de poètes : il portait sans doute seulement la moustache.', 'Le calife Haroun al-Rachid lui offrit un éléphant blanc nommé Aboul-Abbas.', 'L’étude de ses os suggère une taille d’environ 1,84 m, immense pour l’époque.', 'Il adorait nager : il choisit Aix-la-Chapelle en partie pour ses sources chaudes.', 'Une belle écriture ronde, la « caroline », se répand sous son règne : nos minuscules en descendent.'],
    },
    'Roland': {
        dates: [['778', 'Charlemagne rentre d’une expédition manquée devant Saragosse.'], ['15 août 778', 'L’arrière-garde est attaquée dans les Pyrénées : Roland y meurt.'], ['Vers 830', 'Éginhard cite son nom en une ligne, comme préfet de la Marche de Bretagne.'], ['Vers 1100', 'La Chanson de Roland en fait un héros de toute l’Europe.']],
        facts: ['Les véritables assaillants étaient des Basques ; la Chanson les a remplacés par une immense armée sarrasine.', 'Son cor s’appelle l’Olifant, parce qu’il était taillé dans l’ivoire d’un éléphant.', 'Dans le poème, il souffle si fort dans son cor que ses tempes éclatent.', 'De nombreuses villes allemandes possèdent leur statue de Roland ; la plus célèbre est à Brême.', 'Rocamadour montre toujours une « Durandal » plantée dans son rocher. Elle a disparu en 2024.'],
    },
    'Charles le Chauve': {
        dates: [['823', 'Il naît à Francfort, dernier fils de l’empereur Louis le Pieux.'], ['842', 'Il s’allie à son frère Louis contre leur aîné Lothaire : ce sont les Serments de Strasbourg.'], ['843', 'Le traité de Verdun coupe l’empire en trois ; il reçoit l’Ouest.'], ['845', 'Il paie les Vikings, venus jusqu’à Paris, pour qu’ils repartent.'], ['875', 'Il est couronné empereur à Rome.']],
        facts: ['Il meurt en 877 en traversant les Alpes ; la rumeur accusa son médecin de l’avoir empoisonné.', 'Il fit construire des ponts fortifiés pour barrer les rivières aux drakkars.', 'Pour payer les Vikings en 845, il fallut réunir environ 7 000 livres d’argent.'],
    },
    'Hugues Capet': {
        dates: [['956', 'Encore enfant, il hérite de son père Hugues le Grand, l’homme le plus puissant du royaume.'], ['987', 'Louis V meurt d’un accident de chasse ; les grands élisent Hugues roi à Senlis.'], ['Noël 987', 'Il fait sacrer son fils Robert de son vivant.'], ['991', 'Il capture son rival carolingien, Charles de Lorraine.'], ['996', 'Il meurt et repose à Saint-Denis.']],
        facts: ['Faire couronner son fils tout de suite était une ruse : la couronne devenait peu à peu héréditaire.', 'Son domaine se limitait surtout à la région de Paris et d’Orléans ; plusieurs de ses vassaux étaient plus riches que lui.', '« Qui t’a fait comte ? — Qui t’a fait roi ? » : cette réplique célèbre avec un vassal est sans doute inventée, mais dit bien sa faiblesse.', 'Tous les rois de France après lui descendent de lui en ligne masculine.'],
    },
    'Guillaume le Conquérant': {
        dates: [['1035', 'À 7 ou 8 ans, il devient duc de Normandie.'], ['1047', 'Il écrase les barons révoltés au Val-ès-Dunes.'], ['14 octobre 1066', 'Il bat Harold à Hastings.'], ['Noël 1066', 'Il est couronné à Westminster.'], ['1087', 'Blessé à cheval à Mantes, il meurt à Rouen.']],
        facts: ['Né d’une liaison du duc et d’Arlette, il fut longtemps appelé « Guillaume le Bâtard ».', 'La nouvelle noblesse parlait français : c’est pourquoi l’anglais dit « beef » dans l’assiette et « cow » au pré.', 'À son enterrement, un homme interrompit la cérémonie en réclamant le terrain où l’on creusait la tombe. On le paya sur-le-champ.', 'La tour de Londres commence avec lui.', 'En débarquant en Angleterre, il serait tombé et aurait rattrapé le mauvais présage en disant tenir le pays « à deux mains ».'],
    },
    'Urbain II': {
        dates: [['Vers 1042', 'Eudes de Châtillon naît en Champagne.'], ['Vers 1070', 'Il devient moine, puis prieur à Cluny.'], ['1088', 'Il est élu pape.'], ['27 novembre 1095', 'Il lance l’appel à la croisade au concile de Clermont.'], ['1099', 'Il meurt deux semaines après la prise de Jérusalem, sans que la nouvelle lui soit parvenue.']],
        facts: ['Il parla en plein air : la cathédrale de Clermont était trop petite pour la foule.', 'Aucun texte exact de son discours n’existe : les versions connues ont été écrites après coup et se contredisent.', 'Au début de son règne, un pape rival, Clément III, tenait Rome.'],
    },
    'Pierre l’Ermite': {
        dates: [['Vers 1050', 'Il naît sans doute près d’Amiens.'], ['1095', 'Il prêche la croisade dans tout le nord de la France.'], ['Août 1096', 'Sa troupe passe en Asie Mineure.'], ['Octobre 1096', 'Elle est massacrée par les Turcs ; Pierre est alors à Constantinople.'], ['1099', 'Il est devant Jérusalem avec les chevaliers.']],
        facts: ['Pendant le terrible siège d’Antioche, il tenta de s’enfuir ; on le rattrapa et le ramena au camp.', 'Il fut pourtant envoyé ensuite négocier avec l’émir Kerbogha qui assiégeait les croisés.', 'Une statue le représente derrière la cathédrale d’Amiens.'],
    },
    'Godefroy de Bouillon': {
        dates: [['Vers 1058', 'Il naît, fils du comte de Boulogne.'], ['1087', 'Il reçoit le duché de Basse-Lotharingie.'], ['1096', 'Il part en croisade avec ses frères.'], ['15 juillet 1099', 'Il est parmi les premiers à entrer dans Jérusalem, par une tour de siège.'], ['1100', 'Il meurt après un an de gouvernement.']],
        facts: ['Pour financer son départ, il mit en gage son château de Bouillon auprès de l’évêque de Liège. Il ne revint jamais le racheter.', 'Son frère Baudouin eut moins de scrupules : il prit, lui, le titre de roi de Jérusalem.', 'Le Moyen Âge le plaça parmi les Neuf Preux, avec Alexandre, César, Arthur et Charlemagne.', 'Sa statue équestre trône sur la place Royale, à Bruxelles.'],
    },
    'Héloïse': {
        dates: [['Vers 1115', 'Elle étudie avec Abélard, engagé comme précepteur par son oncle.'], ['Vers 1118', 'Leur fils naît ; ils se marient en secret.'], ['Peu après', 'Abélard est mutilé ; elle prend le voile à Argenteuil.'], ['1129', 'Elle s’installe au Paraclet, dont elle devient abbesse.'], ['1164', 'Elle meurt, une vingtaine d’années après Abélard.']],
        facts: ['Elle appela son fils Astrolabe, du nom de l’instrument des astronomes.', 'Elle ne voulait pas se marier : selon elle, un philosophe ne peut pas travailler au milieu des cris d’enfants.', 'On disait qu’elle lisait le latin, mais aussi un peu de grec et d’hébreu, ce qui était rarissime.', 'La légende veut qu’à l’ouverture de la tombe, Abélard ait tendu les bras pour l’accueillir.'],
    },
    'Pierre Abélard': {
        dates: [['1079', 'Il naît au Pallet, près de Nantes, dans une famille de chevaliers.'], ['Vers 1100', 'Il défie ses maîtres parisiens dans des débats publics.'], ['Vers 1117', 'Il est mutilé sur ordre de l’oncle d’Héloïse, puis devient moine.'], ['1121', 'Un concile à Soissons l’oblige à brûler son propre livre.'], ['1140', 'Bernard de Clairvaux le fait condamner à Sens.'], ['1142', 'Il meurt sous la protection de Cluny.']],
        facts: ['Il renonça à son droit d’aînesse et au métier des armes pour, disait-il, combattre avec les armes de la logique.', 'Il raconta sa vie dans une lettre intitulée « Histoire de mes malheurs ».', 'Abbé en Bretagne, il affirma que ses moines avaient essayé de l’empoisonner jusque dans le calice de la messe.', 'Il composa des chansons d’amour que tout Paris fredonnait. Elles sont perdues.'],
    },
    'Hugues de Payns': {
        dates: [['Vers 1070', 'Il naît en Champagne, à Payns, près de Troyes.'], ['Vers 1120', 'Avec quelques chevaliers, il jure de protéger les pèlerins.'], ['1127', 'Il revient en Europe chercher des hommes et de l’argent.'], ['1129', 'Le concile de Troyes donne une règle à l’ordre.'], ['1136', 'Il meurt ; l’ordre est déjà riche dans toute l’Europe.']],
        facts: ['La tradition raconte que les Templiers n’étaient que neuf pendant leurs premières années.', 'Le sceau du Temple montre deux chevaliers sur un seul cheval, symbole de pauvreté ou de fraternité.', 'La fameuse croix rouge sur manteau blanc ne fut accordée qu’après lui.', 'Leur règle fixait tout : repas en silence, cheveux courts, et chasse interdite, sauf au lion.'],
    },
    'Aliénor d’Aquitaine': {
        dates: [['1137', 'Elle hérite de l’Aquitaine et épouse le futur Louis VII.'], ['1147', 'Elle part en croisade avec lui.'], ['1152', 'Mariage annulé en mars ; en mai, elle épouse Henri Plantagenêt.'], ['1154', 'Elle devient reine d’Angleterre.'], ['1173', 'Elle soutient la révolte de ses fils ; son mari l’enferme une quinzaine d’années.'], ['1204', 'Elle meurt et repose à Fontevraud.']],
        facts: ['À près de 80 ans, elle franchit encore les Pyrénées pour aller chercher sa petite-fille Blanche de Castille, future reine de France.', 'Elle réunit elle-même l’énorme rançon de Richard Cœur de Lion, prisonnier en Allemagne.', 'Son gisant à Fontevraud la montre en train de lire.', 'Son grand-père Guillaume IX est le premier troubadour dont on ait gardé les poèmes.', 'Elle eut dix enfants : deux filles avec le roi de France, huit enfants avec le roi d’Angleterre.'],
    },
    'Louis VII le Jeune': {
        dates: [['1131', 'Son frère aîné meurt d’une chute de cheval : il devient l’héritier.'], ['1137', 'Il épouse Aliénor et devient roi la même année.'], ['1147', 'Il part pour la deuxième croisade.'], ['1152', 'Son mariage avec Aliénor est annulé.'], ['1165', 'Après deux mariages et quatre filles, naît enfin un fils : Philippe Auguste.'], ['1180', 'Il meurt, paralysé depuis un an.']],
        facts: ['Le cheval de son frère Philippe avait trébuché sur un cochon dans une rue de Paris : ce cochon a changé l’histoire de France.', 'Élevé pour l’Église, il avait des manières de moine ; Aliénor s’en serait plainte.', 'En 1143, l’incendie de l’église de Vitry, pleine d’habitants réfugiés, le marqua à vie.', 'La fleur de lys devient sous son règne un emblème du roi.'],
    },
    'Abbé Suger': {
        dates: [['Vers 1081', 'Il naît dans une famille modeste.'], ['Vers 1091', 'Enfant, il est confié à l’abbaye de Saint-Denis.'], ['1122', 'Il en devient l’abbé.'], ['1144', 'Le nouveau chœur est consacré devant le roi et la reine.'], ['1147 à 1149', 'Il est régent pendant la croisade.'], ['1151', 'Il meurt, salué comme « père de la patrie ».']],
        facts: ['À l’école de l’abbaye, il eut pour camarade le futur roi Louis VI.', 'Il fit graver son nom et son portrait dans l’église : on le voit encore dans un vitrail, aux pieds de la Vierge.', 'Il raconte avoir trouvé lui-même en forêt les douze poutres géantes que tout le monde disait introuvables.', 'Un vase antique qu’il fit monter en aigle d’or est aujourd’hui au Louvre.', 'Pour lui, la lumière des vitraux rapprochait de Dieu : cette idée nourrit tout l’art gothique.'],
    },
    'Saint Bernard de Clairvaux': {
        dates: [['1090', 'Il naît au château de Fontaine, près de Dijon.'], ['Vers 1112', 'Il entre à Cîteaux avec une trentaine de parents et d’amis.'], ['1115', 'Il fonde Clairvaux.'], ['1129', 'Il défend les Templiers au concile de Troyes.'], ['1146', 'Il prêche la croisade à Vézelay.'], ['1153', 'Il meurt ; il est canonisé vingt et un ans plus tard.']],
        facts: ['Il était si convaincant que, dit-on, les mères cachaient leurs fils à son passage, de peur qu’ils ne deviennent moines.', 'À Vézelay, on manqua de croix de tissu : il aurait découpé ses propres vêtements pour en faire.', 'Il se moquait des sculptures d’église : « Que viennent faire là ces singes immondes, ces lions féroces ? »', 'Les chiens saint-bernard ne lui doivent rien : ils viennent d’un autre Bernard, celui de Menthon.'],
    },
    'Chrétien de Troyes': {
        dates: [['Vers 1170', 'Il écrit « Érec et Énide », son premier roman arthurien connu.'], ['Vers 1177', 'Il travaille à la fois à « Yvain » et à « Lancelot ».'], ['Vers 1181', 'Il commence « Perceval ou le Conte du Graal ».'], ['Vers 1190', 'Il disparaît des textes, son roman inachevé.']],
        facts: ['On ne sait presque rien de lui : tout ce qu’on en connaît vient de ses propres livres.', 'Dans son récit, le Graal est un simple plat précieux ; ce sont ses successeurs qui en firent la coupe du Christ.', 'C’est la comtesse Marie de Champagne, fille d’Aliénor d’Aquitaine, qui lui commanda « Lancelot ».', 'Il ne termina pas non plus « Lancelot » : un certain Godefroi de Lagny écrivit la fin.', 'Plusieurs auteurs tentèrent de finir « Perceval » : leurs suites comptent des dizaines de milliers de vers.'],
    },
    'Philippe II Auguste': {
        dates: [['1180', 'Il devient roi à 15 ans.'], ['1191', 'Il prend Acre avec Richard Cœur de Lion, puis rentre malade de croisade.'], ['1204', 'Il s’empare de Château-Gaillard et de la Normandie.'], ['27 juillet 1214', 'Il gagne la bataille de Bouvines.'], ['1223', 'Il meurt à Mantes, avec un royaume bien plus grand.']],
        facts: ['Il fit paver les principales rues de Paris : l’odeur de la boue remuée par les chariots l’aurait incommodé.', 'Il répudia Ingeburge de Danemark au lendemain de leurs noces, sans jamais vraiment dire pourquoi. L’affaire dura vingt ans.', 'À Bouvines, jeté à bas de son cheval, il faillit être tué ; ses chevaliers le sauvèrent.', 'Des morceaux de son enceinte se voient encore à Paris, par exemple rue des Jardins-Saint-Paul.', '« Auguste » rappelle qu’il naquit au mois d’août et qu’il agrandit le royaume (du latin « augere »).'],
    },
    'Blanche de Castille': {
        dates: [['1200', 'À 12 ans, elle quitte la Castille pour épouser le futur Louis VIII.'], ['1226', 'Veuve, elle devient régente pour son fils de 12 ans.'], ['1229', 'Elle met fin à la guerre contre les Albigeois par le traité de Paris.'], ['1248', 'Louis IX part en croisade : elle gouverne à nouveau.'], ['1252', 'Elle meurt avant le retour de son fils.']],
        facts: ['C’est sa sœur Urraque qui devait venir en France ; Aliénor aurait trouvé que « Blanche » sonnait mieux aux oreilles françaises.', 'Belle-mère redoutable, elle empêchait son fils et sa femme de se voir le jour : ils se retrouvaient en cachette dans un escalier.', 'Le comte Thibaud de Champagne était, disait-on, fou d’elle, et lui dédiait ses chansons.', 'Elle fonda l’abbaye de Maubuisson, où elle fut enterrée.'],
    },
    'Saint Louis (Louis IX)': {
        dates: [['1226', 'Il devient roi à 12 ans.'], ['1242', 'Il bat les Anglais à Taillebourg.'], ['1248', 'La Sainte-Chapelle est consacrée ; il part en croisade.'], ['1250', 'Il est fait prisonnier en Égypte, puis libéré contre rançon.'], ['1270', 'Il meurt devant Tunis.'], ['1297', 'Il est proclamé saint.']],
        facts: ['La couronne d’épines lui coûta bien plus cher que la Sainte-Chapelle construite pour l’abriter.', 'Il interdit le duel judiciaire dans son domaine : il fallait des preuves et des témoins, plus des coups d’épée.', 'Il fonda à Paris l’hôpital des Quinze-Vingts pour 300 aveugles (15 × 20). Il existe toujours.', 'Il lavait les pieds des pauvres et les servait à table.', 'Sa face sombre : c’est aussi sous son règne que l’on brûla à Paris des charretées de livres juifs.', 'La ville américaine de Saint-Louis porte son nom.'],
    },
    'Robert de Sorbon': {
        dates: [['1201', 'Il naît à Sorbon, village des Ardennes, dans une famille de paysans.'], ['Vers 1250', 'Il devient chanoine de Cambrai, puis de Paris.'], ['1257', 'Il fonde son collège sur la montagne Sainte-Geneviève.'], ['1274', 'Il meurt et lègue ses biens au collège.']],
        facts: ['Il se disputa avec Joinville devant le roi : chacun reprochait à l’autre d’être trop bien habillé.', 'Son collège logeait gratuitement une vingtaine d’étudiants au début.', 'La bibliothèque de la Sorbonne prêtait des livres, mais les plus demandés étaient attachés par des chaînes.', 'C’est à la Sorbonne qu’on installa, en 1470, la première imprimerie de France.'],
    },
    'Jean de Joinville': {
        dates: [['Vers 1224', 'Il naît dans une grande famille de Champagne.'], ['1248', 'Il part en croisade à ses frais avec ses chevaliers.'], ['1250', 'Il est capturé en Égypte avec le roi.'], ['1270', 'Il refuse de repartir pour la croisade de Tunis.'], ['1309', 'Il offre son livre au futur Louis X.'], ['1317', 'Il meurt, nonagénaire.']],
        facts: ['En quittant sa maison, il n’osa pas se retourner vers son château, de peur que le cœur ne lui manque.', 'Prisonnier et craignant d’être tué, il jeta dans le fleuve son coffre de bijoux.', 'Le roi lui demanda s’il préférait être lépreux ou en état de péché mortel. Il répondit : trente péchés plutôt que la lèpre !', 'Il avoua au roi qu’il ne laverait jamais les pieds de « ces vilains ».'],
    },
    'Philippe IV le Bel': {
        dates: [['1285', 'Il devient roi à 17 ans.'], ['1302', 'Ses chevaliers sont écrasés par les Flamands à Courtrai.'], ['1303', 'Ses hommes s’en prennent au pape à Anagni.'], ['1307', 'Il fait arrêter les Templiers.'], ['1314', 'Il meurt après un malaise à la chasse.']],
        facts: ['L’évêque Bernard Saisset disait de lui : « Ce n’est ni un homme ni une bête, c’est une statue. »', 'Il modifia si souvent la valeur de l’argent qu’on le traita de « faux-monnayeur ».', 'Ses trois fils régnèrent l’un après l’autre sans laisser d’héritier mâle : la dynastie directe s’éteignit en 14 ans.', 'Sous son règne, un pape français s’installa à Avignon.', 'À Courtrai, les Flamands ramassèrent tant d’éperons dorés qu’on parla de la « bataille des Éperons d’or ».'],
    },
    'Guillaume de Nogaret': {
        dates: [['Vers 1260', 'Il naît dans le Lauragais, près de Toulouse.'], ['1291', 'Il enseigne le droit à Montpellier.'], ['Vers 1295', 'Il entre au service du roi.'], ['7 septembre 1303', 'Il surprend le pape à Anagni.'], ['1307', 'Il devient garde des Sceaux et organise l’arrestation des Templiers.'], ['1313', 'Il meurt, un an avant le roi.']],
        facts: ['La « gifle d’Anagni » qu’aurait reçue le pape est très probablement une légende.', 'On disait que son grand-père avait été condamné comme cathare ; ses ennemis ne se privaient pas de le rappeler.', 'Excommunié, il ne fut pardonné qu’en 1311, avec l’ordre de partir en Terre sainte. Il n’y alla jamais.', 'Dans « Les Rois maudits », il meurt empoisonné par une chandelle ; c’est de la fiction.'],
    },
    'Jacques de Molay': {
        dates: [['1265', 'Il entre dans l’ordre du Temple à Beaune.'], ['1291', 'Les croisés perdent Acre, leur dernière grande ville.'], ['Vers 1292', 'Il est élu grand maître.'], ['1307', 'Il est arrêté avec ses frères.'], ['Mars 1314', 'Il revient sur ses aveux et meurt sur le bûcher.']],
        facts: ['La veille de son arrestation, il était encore invité aux obsèques d’une princesse de la famille royale.', 'Condamné à la prison à vie, il cria son innocence devant Notre-Dame : on le brûla le soir même.', 'En 2001, on a retrouvé au Vatican un parchemin montrant que le pape avait absous les chefs du Temple en 1308.', 'Une petite plaque, au pied du Pont-Neuf, rappelle l’endroit de son supplice.'],
    },
    'Jean II le Bon': {
        dates: [['1350', 'Il devient roi en pleine guerre de Cent Ans.'], ['1351', 'Il crée l’ordre de l’Étoile.'], ['1356', 'Il est capturé à la bataille de Poitiers.'], ['1360', 'Il est libéré contre une rançon de trois millions d’écus.'], ['1364', 'Il meurt à Londres, revenu se constituer prisonnier.']],
        facts: ['Il retourna de lui-même en captivité après la fuite de son fils, laissé en otage : question d’honneur.', 'Son portrait, conservé au Louvre, est l’un des plus anciens tableaux de ce genre en France.', '« Franc » voulait dire « libre » : la pièce montrait le roi à cheval, libéré.', 'Les chevaliers de l’Étoile avaient juré de ne jamais reculer : beaucoup moururent dès la première bataille.', '« Le Bon » veut dire ici brave et généreux, pas gentil.'],
    },
    'Étienne Marcel': {
        dates: [['Vers 1354', 'Riche drapier, il devient prévôt des marchands de Paris.'], ['1357', 'Il impose au dauphin la Grande Ordonnance, qui limite le pouvoir royal.'], ['22 février 1358', 'La foule tue deux maréchaux sous les yeux du dauphin.'], ['Mai 1358', 'Les paysans se soulèvent : c’est la Jacquerie.'], ['31 juillet 1358', 'Il est tué par des Parisiens à la porte Saint-Antoine.']],
        facts: ['Il coiffa le dauphin terrifié de son propre chaperon rouge et bleu pour le protéger de la foule.', 'Le rouge et le bleu, couleurs de Paris, se retrouvent des siècles plus tard dans le drapeau français.', 'Il acheta en 1357 la « Maison aux Piliers » : l’Hôtel de Ville de Paris est toujours au même endroit.', 'On le tua alors qu’il s’apprêtait, dit-on, à ouvrir la ville à Charles le Mauvais, roi de Navarre.'],
    },
    'Charles V le Sage': {
        dates: [['1349', 'Il est le premier héritier du trône à porter le titre de dauphin.'], ['1356', 'Son père est prisonnier : il gouverne à 18 ans.'], ['1364', 'Il est sacré roi.'], ['1370', 'Il nomme Du Guesclin connétable.'], ['1380', 'Il meurt ; les Anglais ne tiennent plus que quelques ports.']],
        facts: ['De santé fragile, il ne pouvait guère porter l’épée : il gagna sa guerre depuis son bureau.', '« Le Sage » signifiait surtout « le savant ».', 'Il fit placer une horloge publique au palais de la Cité ; elle existe encore, plusieurs fois refaite.', 'Il commanda la traduction d’Aristote en français, par Nicolas Oresme.', 'Il fixa à trois le nombre de fleurs de lys des armes de France.'],
    },
    'Bertrand du Guesclin': {
        dates: [['Vers 1320', 'Il naît près de Dinan, aîné de dix enfants.'], ['1357', 'Il se rend célèbre en défendant Rennes.'], ['1364', 'Il gagne à Cocherel, puis est capturé à Auray.'], ['1369', 'Il installe Henri de Trastamare sur le trône de Castille.'], ['1370', 'Il devient connétable de France.'], ['1380', 'Il meurt au siège de Châteauneuf-de-Randon.']],
        facts: ['Un poème dit de lui qu’il n’y eut « si laid de Rennes à Dinan ».', 'Adolescent, il entra masqué dans un tournoi et battit tous ses adversaires, avant de refuser de combattre son père.', 'La légende veut que les clés de Châteauneuf aient été déposées sur son cercueil par le chef anglais, fidèle à sa parole.', 'Son épouse Tiphaine Raguenel était réputée lire l’avenir dans les étoiles ; sa maison se visite au Mont-Saint-Michel.', 'Il eut quatre tombeaux : entrailles au Puy, chairs à Montferrand, os à Saint-Denis, cœur à Dinan.'],
    },
    'Gaston Fébus': {
        dates: [['1343', 'À 12 ans, il devient comte de Foix et vicomte de Béarn.'], ['1347', 'Il déclare ne tenir le Béarn « que de Dieu et de son épée ».'], ['1358', 'Il délivre la dauphine assiégée à Meaux pendant la Jacquerie.'], ['1362', 'Il capture son rival d’Armagnac à Launac et exige une fortune.'], ['1380', 'Son fils unique meurt dans un drame familial.'], ['1391', 'Il meurt au retour d’une chasse à l’ours.']],
        facts: ['Accusant son fils d’avoir voulu l’empoisonner, il le tua, dit Froissart, dans un accès de colère.', 'Il vivait la nuit : il dînait à minuit, à la lumière de douze torches.', 'Selon Froissart, il possédait plus de mille chiens.', 'Sur ses châteaux on lit encore « Febus me fe » : « Fébus m’a fait ».', 'Le chant occitan « Se canta » lui est attribué par la tradition.'],
    },
    'Jean Froissart': {
        dates: [['Vers 1337', 'Il naît à Valenciennes.'], ['1361', 'Il part pour Londres auprès de la reine Philippa, elle aussi du Hainaut.'], ['1369', 'La reine meurt ; il rentre et commence ses « Chroniques ».'], ['1388', 'Il chevauche jusqu’en Béarn pour interroger Gaston Fébus.'], ['Après 1400', 'Il disparaît, sans doute à Chimay.']],
        facts: ['Chez Gaston Fébus, il lisait à voix haute son roman « Méliador » chaque nuit, pendant des semaines.', 'C’est lui qui raconta l’histoire des six bourgeois de Calais, la corde au cou, que Rodin sculpta plus tard.', 'Il parle beaucoup des exploits des chevaliers et assez mal des paysans révoltés.', 'Plus de cent manuscrits de ses Chroniques nous sont parvenus, certains magnifiquement illustrés.'],
    },
    'Nicolas Flamel': {
        dates: [['Vers 1330', 'Il naît, peut-être à Pontoise.'], ['Vers 1370', 'Il épouse Pernelle, veuve et aisée.'], ['1397', 'Pernelle meurt.'], ['1407', 'Il fait bâtir la maison de la rue de Montmorency pour loger des pauvres.'], ['1418', 'Il meurt à Paris.'], ['1612', 'Un livre publié sous son nom lance la légende de l’alchimiste.']],
        facts: ['Sa fortune venait plus simplement de son métier, de son mariage et de ses maisons à louer.', 'Les habitants de sa maison logeaient gratuitement, à condition de prier chaque jour pour les morts.', 'Sa pierre tombale, retrouvée au XIXᵉ siècle, servait de planche à découper chez une marchande de légumes.', 'Elle est aujourd’hui au musée de Cluny, à Paris.', 'Il apparaît dans « Harry Potter à l’école des sorciers », où il a plus de 600 ans.', 'Des chercheurs de trésor ont fouillé et abîmé ses maisons pendant des siècles.'],
    },
    'Christine de Pizan': {
        dates: [['1364', 'Elle naît à Venise.'], ['Vers 1368', 'Son père devient astrologue et médecin de Charles V ; elle grandit à la cour.'], ['Vers 1390', 'Veuve à 25 ans avec trois enfants, elle décide d’écrire pour vivre.'], ['1404', 'Le duc de Bourgogne lui commande la biographie de Charles V.'], ['1405', 'Elle écrit « La Cité des dames ».'], ['1429', 'Elle sort de son silence pour célébrer Jeanne d’Arc.']],
        facts: ['Son poème sur Jeanne d’Arc est l’un des rares écrits du vivant de l’héroïne.', 'Elle dirigeait la copie et la décoration de ses manuscrits, comme une vraie éditrice.', 'Elle lança une grande querelle contre le « Roman de la Rose », qu’elle trouvait insultant pour les femmes.', 'Elle écrivit même un traité sur l’art de la guerre, traduit et imprimé en Angleterre.'],
    },
    'Jean sans Peur': {
        dates: [['1396', 'Capturé à Nicopolis, il est rendu contre une énorme rançon.'], ['1404', 'Il devient duc de Bourgogne.'], ['23 novembre 1407', 'Il fait assassiner son cousin Louis d’Orléans en pleine rue.'], ['1418', 'Ses partisans prennent Paris.'], ['10 septembre 1419', 'Il est tué à Montereau pendant une entrevue avec le dauphin.']],
        facts: ['La tour qu’il fit élever dans son hôtel après le meurtre se visite toujours à Paris, rue Étienne-Marcel.', 'Il avait pour emblème un rabot, réponse au bâton noueux de son rival : il comptait bien l’aplanir.', 'Il avoua le crime en disant y avoir été poussé par le diable, puis paya un savant pour le justifier.', 'Un moine montrant plus tard son crâne à François Ier aurait dit : « C’est par ce trou que les Anglais entrèrent en France. »'],
    },
    'Charles VII': {
        dates: [['1420', 'Le traité de Troyes le déshérite au profit du roi d’Angleterre.'], ['1429', 'Il rencontre Jeanne d’Arc à Chinon ; il est sacré à Reims en juillet.'], ['1435', 'Il fait la paix avec la Bourgogne.'], ['1445', 'Il crée une armée permanente.'], ['1453', 'La victoire de Castillon termine la guerre.'], ['1461', 'Il meurt à Mehun-sur-Yèvre.']],
        facts: ['Ses ennemis l’appelaient par moquerie « le petit roi de Bourges ».', 'À Chinon, il se serait caché parmi les courtisans ; Jeanne serait allée droit vers lui.', 'Il ne tenta guère de sauver Jeanne, mais fit rouvrir son procès : elle fut réhabilitée en 1456.', 'À La Rochelle, en 1422, le plancher d’une salle s’effondra sous lui : il fut l’un des rares à s’en sortir indemne.', 'À la fin, craignant le poison de son propre fils Louis, il ne mangeait presque plus.'],
    },
    'Yolande d’Aragon': {
        dates: [['1381', 'Elle naît à Saragosse, fille du roi d’Aragon.'], ['1400', 'Elle épouse Louis II d’Anjou, qui se dit roi de Naples.'], ['1413', 'Elle fiance sa fille Marie au petit Charles, futur Charles VII, et l’élève comme son fils.'], ['1429', 'Elle aide à préparer l’armée de secours d’Orléans.'], ['1442', 'Elle meurt à Saumur.']],
        facts: ['À la reine Isabeau qui réclamait le jeune Charles, elle aurait répondu : « Venez le chercher si vous l’osez. »', 'Elle présida, avec d’autres dames, l’examen de Jeanne d’Arc à Poitiers.', 'La grande tenture de l’Apocalypse d’Angers appartenait à la famille de son mari ; on la voit toujours au château.', 'Son petit-fils Louis XI la décrivait comme « un cœur d’homme dans un corps de femme ».'],
    },
    'Jeanne d’Arc': {
        dates: [['Vers 1412', 'Elle naît à Domrémy, dans une famille de paysans aisés.'], ['Vers 1425', 'Elle dit entendre pour la première fois des voix.'], ['Mars 1429', 'Elle convainc le dauphin à Chinon.'], ['8 mai 1429', 'Orléans est délivrée.'], ['23 mai 1430', 'Elle est capturée à Compiègne, puis vendue aux Anglais.'], ['30 mai 1431', 'Elle est brûlée à Rouen.']],
        facts: ['Elle s’appelait elle-même « Jeanne la Pucelle », jamais « Jeanne d’Arc ».', 'Elle ne savait pas lire, mais apprit à signer : on conserve trois lettres portant « Jehanne ».', 'Elle disait n’avoir jamais tué personne et préférer « quarante fois » son étendard à son épée.', 'Une question piège des juges : est-elle en état de grâce ? « Si je n’y suis, Dieu m’y mette ; si j’y suis, Dieu m’y garde. »', 'Aucun portrait fait devant elle n’existe : le seul dessin d’époque est un griffonnage de greffier qui ne l’avait jamais vue.', 'Elle ne fut proclamée sainte qu’en 1920.'],
    },
    'Gilles de Rais': {
        dates: [['Vers 1405', 'Il naît à Champtocé, héritier d’une immense fortune.'], ['1429', 'Il combat à Orléans et porte la sainte ampoule au sacre de Reims.'], ['1435', 'Il dépense tant que le roi lui interdit de vendre ses terres.'], ['Septembre 1440', 'Il est arrêté dans son château de Machecoul.'], ['26 octobre 1440', 'Il est pendu, puis brûlé à Nantes.']],
        facts: ['Il finança à Orléans un spectacle géant sur le siège de la ville, avec des centaines d’acteurs.', 'Ruiné, il engagea un alchimiste italien, François Prelati, censé fabriquer de l’or et invoquer un démon.', 'Il se déplaçait avec sa propre chapelle : chanteurs, orgues et chanoines en habits précieux.', 'Quelques auteurs modernes ont plaidé son innocence, mais la plupart des historiens jugent les témoignages accablants.'],
    },
    'La Hire (Étienne de Vignolles)': {
        dates: [['Vers 1390', 'Il naît à Préchacq, dans les Landes.'], ['1418', 'Il rejoint le camp du dauphin.'], ['1427', 'Il aide à délivrer Montargis.'], ['18 juin 1429', 'Il mène la charge victorieuse de Patay.'], ['1431', 'Il est pris par les Bourguignons, peu avant la mort de Jeanne.'], ['1443', 'Il meurt à Montauban.']],
        facts: ['Sa prière avant un combat : « Dieu, fais pour La Hire ce que La Hire ferait pour toi si tu étais capitaine et lui Dieu. »', 'Jeanne d’Arc lui interdit de jurer ; il obtint, dit-on, de pouvoir le faire « par son bâton ».', 'Son surnom viendrait de l’« ire », la colère.', 'Une blessure le faisait boiter : la cheminée d’une auberge lui était tombée sur la jambe.', 'À Patay, les Français auraient repéré les archers anglais grâce à un cerf qui les fit crier.'],
    },
    'Jean de Dunois': {
        dates: [['1402', 'Il naît, fils de Louis d’Orléans et de Mariette d’Enghien.'], ['1407', 'Son père est assassiné ; Valentine Visconti l’élève avec ses propres enfants.'], ['1427', 'Il remporte sa première victoire à Montargis.'], ['1429', 'Il défend Orléans et accueille Jeanne d’Arc.'], ['1451', 'Il reprend Bordeaux et Bayonne.'], ['1468', 'Il meurt, comte et comblé d’honneurs.']],
        facts: ['Il signait fièrement « le Bâtard d’Orléans » : pour un fils de prince, c’était presque un titre.', 'La première parole de Jeanne pour lui fut un reproche : il l’avait fait arriver du mauvais côté de la Loire.', 'Il témoigna longuement au procès qui réhabilita Jeanne, en 1456.', 'Son frère Charles, le poète, resta prisonnier vingt-cinq ans en Angleterre.', 'Son château de Châteaudun se visite toujours.'],
    },
    'Jacques Cœur': {
        dates: [['Vers 1395', 'Il naît à Bourges, fils d’un marchand de fourrures.'], ['1432', 'Il voyage jusqu’à Damas.'], ['1439', 'Il devient argentier du roi, chargé des achats de la cour.'], ['1449', 'Il prête une fortune pour reconquérir la Normandie.'], ['1451', 'Il est arrêté et ses biens saisis.'], ['1454', 'Il s’évade.'], ['1456', 'Il meurt sur l’île de Chios, dans une flotte du pape.']],
        facts: ['Il fut d’abord accusé d’avoir empoisonné Agnès Sorel, accusation vite abandonnée. On trouva autre chose.', 'Il s’évada avec l’aide de ses employés et gagna Rome, où le pape l’accueillit.', 'Son palais est couvert de cœurs et de coquilles Saint-Jacques : un jeu de mots sur son nom.', 'De fausses fenêtres y montrent des personnages sculptés qui guettent dans la rue.', 'Ses galères rapportaient épices, soie et sucre d’Orient, et sa mine d’argent se trouvait près de Lyon.'],
    },
    'Agnès Sorel': {
        dates: [['Vers 1422', 'Elle naît en Touraine ou en Picardie.'], ['Vers 1443', 'Le roi Charles VII tombe amoureux d’elle.'], ['1444', 'Elle paraît officiellement à la cour.'], ['1450', 'Enceinte, elle rejoint le roi en Normandie en plein hiver et meurt près de Jumièges.'], ['2005', 'Ses restes sont étudiés, puis replacés à Loches.']],
        facts: ['On la surnommait « la Dame de Beauté » : le roi lui avait offert le château de Beauté-sur-Marne.', 'Un tableau de Jean Fouquet montre une Vierge au sein découvert qui aurait ses traits.', 'Son gisant de Loches a deux agneaux à ses pieds : « agneau » se dit « agnus », comme Agnès.', 'Le dauphin, futur Louis XI, la détestait ; on raconte qu’il la poursuivit l’épée à la main.', 'Elle passe pour l’une des premières femmes à avoir porté un diamant taillé.'],
    },
    'François Villon': {
        dates: [['1431', 'Il naît à Paris, l’année de la mort de Jeanne d’Arc.'], ['1452', 'Il est reçu maître ès arts à l’université.'], ['1455', 'Il tue un prêtre au cours d’une bagarre, puis obtient sa grâce.'], ['Noël 1456', 'Il participe au vol du collège de Navarre et quitte Paris.'], ['1461', 'Il écrit « Le Testament ».'], ['Janvier 1463', 'Banni de Paris pour dix ans, il disparaît.']],
        facts: ['Son vrai nom était François de Montcorbier ; il prit celui du chanoine Guillaume de Villon, qui l’avait élevé.', 'Il écrivit des ballades en jargon de voleurs, que l’on ne comprend toujours pas entièrement.', 'Dans son « Testament », il lègue pour rire des choses qui ne lui appartiennent pas, comme des enseignes d’auberges.', 'Son quatrain de condamné : « Et de la corde d’une toise / Saura mon col que mon cul poise. »', 'Georges Brassens a mis en musique sa « Ballade des dames du temps jadis ».'],
    },
    'Louis XI': {
        dates: [['1423', 'Il naît à Bourges.'], ['1440', 'À 16 ans, il complote déjà contre son père.'], ['1461', 'Il devient roi après cinq ans d’exil en Bourgogne.'], ['1468', 'À Péronne, il est retenu prisonnier par Charles le Téméraire.'], ['1477', 'Le Téméraire meurt devant Nancy : Louis récupère la Bourgogne.'], ['1483', 'Il meurt à Plessis-lez-Tours.']],
        facts: ['Il s’habillait simplement, avec un vieux chapeau couvert de médailles de plomb.', 'Il créa des relais de chevaux pour faire voyager vite ses messages : l’ancêtre de la poste.', 'Il régla la fin de la guerre avec l’Angleterre à Picquigny, en 1475, à coups d’argent, de vin et de pâtés.', 'Adorant les animaux, il faisait venir des chiens, des oiseaux et même des élans.', 'Malade, il fit venir d’Italie l’ermite François de Paule dans l’espoir d’être guéri.', 'C’est Walter Scott, dans « Quentin Durward », qui a fixé son image de roi sinistre.'],
    },
};

/** The names are written with straight apostrophes in historicalPersonas.ts */
export const lifeOf = (name: string): PersonaLife | undefined => PERSONA_LIVES[name.replace(/'/g, '’')];
