/**
 * The world of each card: what is seen (client/fx/effects.ts) and heard (tools/sound/mix.json) when it
 * is played. A card missing here gets a world from its types (themeFor).
 */
import { CardRegistry } from '../../shared/cards';

export type Theme =
    | 'forge' | 'steel' | 'fire' | 'siege' | 'sea' | 'ride' | 'nature' | 'village' | 'festive' | 'build' | 'stone'
    | 'scholar' | 'craft' | 'beast' | 'ghost' | 'shadow' | 'royal' | 'holy' | 'magic' | 'dark' | 'brew' | 'gold' | 'ice';

export const THEME_COLOR: Record<Theme, number> = {
    forge: 0xff9a3d, steel: 0xcfe0f2, fire: 0xff6a1f, siege: 0xffa24d, sea: 0x4db8ff, ride: 0xe0c68f, nature: 0x7ed957,
    village: 0xffc873, festive: 0xff7ab8, build: 0xd9a05b, stone: 0xb9b2a6, scholar: 0xf0dfb4, craft: 0xd8b26a,
    beast: 0xff5a4d, ghost: 0x9fe8e0, shadow: 0x8f86c9, royal: 0xffd45e, holy: 0xfff0b8, magic: 0x7cc7ff, dark: 0xa855f7,
    brew: 0x5fe08a, gold: 0xffd45e, ice: 0xbfeaff,
};

const CARDS: Record<Theme, string> = {
    forge: `smithy anvil forge royal_blacksmith town_blacksmith ironworks ironmonger crucible farrier mint hammer kiln
        devils_workshop`,
    steel: `archer armory soldier militia mercenary knights sir_bailey sir_destry sir_martin sir_michael sir_vander
        dame_anna dame_josephine dame_molly dame_natalie dame_sylvia berserker housecarl gladiator
        gladiator_fortune_pile guardian legionary samurai ronin warrior warlord champion hero clashes_pile
        battle_plan skirmisher swashbuckler sentry sentinel sword shield garrison guard_dog mastermind daimyo
        flag_bearer squire margrave tragic_hero cutthroat first_mate hunter hunting_party tournament joust
        caravan_guard page border_guard patrol pickaxe bounty_hunter hill_fort fortress forts_pile stronghold tent
        encampment pawn territory taskmaster`,
    fire: `raider pillage marauder candlestick_maker night_watchman torturer tormentor imp bandit_camp sauna
        sauna_avanto_pile rabble rebuild transmute spoils hermit wild_hunt cemetery`,
    siege: `catapult catapult_rocks_pile giant barbarian raze dismantle golem frigate overlord blockade`,
    sea: `barge cabin_boy cargo_ship corsair crew distant_lands distant_shore ferryman figurehead fisherman
        fishing_village fishmonger flagship gondola grotto harbor_village haven island landing_party lighthouse
        longship merchant_ship native_village pirate port quartermaster riverboat river_shrine royal_galley sailor
        salvager sea_chart sea_witch search secret_cave siren smugglers stowaway sunken_treasure tide_pools voyage
        wharf odysseys_pile maroon moat bridge outpost warehouse secluded_shrine rope amphora avanto swamp_shacks
        cage oasis scrying_pool wishing_well buried_treasure mapmaker`,
    ride: `animal_fair bandit camel_train caravan cavalry chariot_race courier courser crossroads destrier highway
        highwayman horse horse_traders groom hostelry livery messenger nomad_camp nomads paddock pilgrim
        royal_carriage settlers settlers_bustling_village_pile stables trail peasant tracker trusty_steed wayfarer
        fugitive guide importer peddler hireling ranger litter embassy envoy diplomat emissary imperial_envoy
        supplies wheelwright remplacement displace survivors followers marchland lackeys`,
    nature: `border_village demesne druid falconer farm farmers_market farmhands farmland farming_village forager gardens
        goatherd goat groundskeeper hamlet harvest herb_gatherer hunting_grounds hunting_lodge huge_turnip mill
        miller mountain_village mountain_shrine overgrown_estate pasture poacher root_cellar rice rice_broker
        sacred_grove sanctuary shepherd vineyard village_green pixie estate lost_city sheepdog faithful_hound
        menagerie develop wine_merchant horn_of_plenty baker feodum leprechaun`,
    village: `village alley bazaar blessed_village broker bustling_village capital_city city city_quarter emporium
        patrician_emporium_pile galleria haggler innkeeper inn market market_square grand_market merchant_camp
        merchant_guild mining_village plaza poor_house shanty_town shop souk spice_merchant spices swap town
        town_crier townsfolk_pile trader trading_post vassal villa walled_village wealthy_village workers_village
        rustic_village ruined_village ruined_market butcher junk_dealer silk_merchant recruiter storyteller beggar
        den_of_sin tea_house council_room forum governor steward guildmaster black_market hovel infirmary urchin
        vagrant hideout encampment_plunder_pile`,
    festive: `acting_troupe abundance bard carnival fairgrounds festival fool jester masquerade wandering_minstrel
        prize_goat renown herald lucky_coin fortune patron university`,
    build: `artisan carpenter cobbler craftsman engineer expand improve journeyman modify remake remodel upgrade
        workshop weaver tools jack_of_all_trades inventor specialist underling scrap storeroom stockpile cellar`,
    stone: `crumbling_castle quarry rocks ruins sculptor stonemason tunnel monument mine mining_road dungeon catacombs
        watchtower zombie_mason gold_mine silver_mine abandoned_mine`,
    scholar: `advisor archive aristocrat artist augurs_pile bureaucrat cartographer clerk contract courtier library
        old_map poet research ruined_library sage scholar scheme student teacher taxman tactician treasure_map
        marquis disciple elder spell_scroll investment apprentice`,
    craft: `artificer astrolabe puzzle_box sextant gear gatekeeper secret_passage collection cache stash vault war_chest
        treasurer lookout masterpiece figurine lantern horn`,
    beast: `bat black_cat bridge_troll hoard magpie monkey ratcatcher rats tanuki kitsune werewolf scavenger`,
    ghost: `crypt exorcist ghost ghost_town haunted_castle haunted_mirror haunted_woods necromancer necropolis
        possession graverobber zombie_apprentice zombie_spy pooka death_cart lich will_o_wisp`,
    shadow: `band_of_misfits charlatan conspirator counterfeit cutpurse footpad fortune_hunter lurker madman minion ninja
        rogue skulk swindler trickster villain sycophant treasure_hunter`,
    royal: `baron capital count crown coronet castles_pile grand_castle opulent_castle kings_castle humble_castle
        small_castle sprawling_castle captain courtyard diadem duchess duchy duke insignia kings_court kings_cache
        magnate mandarin nobles patrician prince princess scepter throne_room tiara province colony`,
    holy: `acolyte altar bishop cardinal chapel church idol monastery mystic priest procession relic sacrifice temple
        shaman`,
    magic: `amulet charm bauble conclave conjurer crystal_ball duplicate enchantress endless_chalice enlarge
        jewelled_egg jewels magic_lamp orb pendant sorceress staff sorcerer_wizard transmogrify wish wizards_pile
        changeling fortune_teller oracle seer sibyl soothsayer harbinger experiment philosophers_stone`,
    dark: `cauldron coven cultist curse cursed_gold cursed_village familiar old_witch snake_witch swamp_hag vampire
        witch witchs_hut young_witch`,
    brew: `alchemist apothecary laboratory potion herbalist doctor`,
    gold: `bag_of_gold bank change coin_of_the_realm copper silver gold platinum doubloons ducat fools_gold loot_pile
        merchant miser moneylender plunder pouch sack_of_loot treasure_trove treasury`,
    ice: `snowy_village sleigh`,
};

const THEME_OF = new Map<string, Theme>();
for (const [theme, ids] of Object.entries(CARDS)) for (const id of ids.split(/\s+/)) if (id && !THEME_OF.has(id)) THEME_OF.set(id, theme as Theme);

/** For the test: names given here that no card has */
export const themedCards = () => [...THEME_OF.keys()];
export const hasOwnTheme = (cardId: string) => THEME_OF.has(cardId);

export function themeFor(cardId: string): Theme {
    const own = THEME_OF.get(cardId);
    if (own) return own;
    const types: string[] = CardRegistry.get(cardId)?.types ?? [];
    if (types.includes('ATTACK')) return 'steel';
    if (types.includes('TREASURE')) return 'gold';
    if (types.includes('NIGHT')) return 'dark';
    if (types.includes('VICTORY')) return 'royal';
    if (types.includes('DURATION')) return 'ride';
    return 'village';
}

/** Some animals have a voice of their own */
const VOICE: Record<string, string> = { sheepdog: 'dog', faithful_hound: 'dog', guard_dog: 'dog', hunting_party: 'dog', swamp_hag: 'frog', witchs_hut: 'frog' };
export const soundFor = (cardId: string): string => (Object.hasOwn(VOICE, cardId) ? VOICE[cardId] : themeFor(cardId));

/** Shown big before being slammed on the table: attacks and the most expensive cards, not the plain Treasures */
export function isBigPlay(cardId: string): boolean {
    const def = CardRegistry.get(cardId);
    if (!def) return false;
    const types: string[] = def.types ?? [];
    return types.includes('ATTACK') || (def.cost >= 6 && !['gold', 'platinum'].includes(cardId));
}
