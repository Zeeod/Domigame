/**
 * Who comes with each card: its character, dressed for what the card is (drawn by cast.ts).
 * One line each: card, hat, thing in the hand, colour, then what else there is to see (robe, beard, mask, +dog…).
 * For an object, someone carries it. A card missing here (a place, mostly) sends an inhabitant of its world (monuments.ts).
 */
export interface Cast { hat: string; hand: string; colour: string; more: string[] }
const LINES = `
bandit hood sword brown mask +sack
rogue hood dagger olive mask
highwayman tricorne sword black mask cape
cutpurse hood purse grey mask
footpad hood dagger navy mask
cutthroat bandana dagger wine mask
swindler cap cards purple beard
charlatan turban potion purple beard
conspirator hood dagger black cape
villain tricorne dagger wine cape beard
minion cap sack olive
lurker hood lantern black mask
skulk hood - navy mask cape
madman wild spoon white
trickster jester cards orange
sycophant beret flower pink
band_of_misfits bandana axe brown beard +dog
fortune_hunter feather map olive
treasure_hunter feather shovel sand long
ninja ninja shuriken black
counterfeit cap coin grey mask
marauder horns axe wine beard
raider horns torch black beard
pillage horns torch red beard
barbarian horns axe brown beard big
berserker horns axe red beard bare
housecarl horns shield blue beard
longship horns spear teal beard
giant bald club brown big beard
golem golem - grey big
imp imp fork red
pixie fairy wand green
leprechaun tophat pot green beard
pooka rabbit - brown
siren mermaid lute teal
sea_witch witchhat orb teal robe long
snake_witch witchhat snake green robe long
witch witchhat broom black robe green
young_witch witchhat broom purple robe long
old_witch witchhat staff grey robe green
swamp_hag hood potion olive robe green
coven witchhat cauldron wine robe long
cauldron witchhat cauldron black robe
familiar =cat
black_cat =cat
cultist hood candle wine robe mask
vampire slick - black cape pale
bat =bat
werewolf =wolf
necromancer hood skull black robe pale
lich crown skull navy robe skeleton
exorcist monk cross black robe
graverobber cap shovel grey beard
death_cart hood scythe black robe skeleton
ghost =ghost
zombie_apprentice wild hammer green zombie
zombie_mason wild pick grey zombie
zombie_spy hood lantern black zombie
haunted_mirror =ghost
will_o_wisp =wisp
possession =ghost
hermit wild staff brown robe whitebeard
mystic hood orb purple robe
oracle veil orb teal robe long
seer hood orb navy robe whitebeard
sibyl veil scroll purple robe long
soothsayer turban orb wine robe whitebeard
fortune_teller veil cards wine robe long
harbinger hood staff grey robe
conjurer wizard wand navy robe
sorceress wizard wand wine robe long
sorcerer_wizard wizard staff blue robe whitebeard
wizards_pile wizard staff purple robe whitebeard
enchantress long wand pink robe
changeling fairy mask olive
transmogrify wizard frog green robe
experiment goggles potion teal robe
alchemist goggles potion green robe
apothecary cap potion teal robe
herbalist straw herbs green long
herb_gatherer straw herbs olive long
doctor plague potion black robe
potion cap potion blue
acolyte monk candle white robe
priest monk cross black robe
bishop mitre crozier white robe
cardinal cardinal cross red robe
procession mitre cross purple robe
pilgrim straw staff brown robe beard
druid hood herbs green robe whitebeard
shaman antlers staff brown robe
sage scholar scroll blue robe whitebeard
elder bald staff grey robe whitebeard
scholar scholar book navy robe
student scholar book green
teacher scholar book brown robe beard
disciple topknot scroll sand robe
clerk beret quill grey
bureaucrat scholar quill black robe
advisor beret scroll blue robe beard
taxman tophat purse black
tactician feather map navy
cartographer beret map teal
mapmaker beret map sand
treasure_map bandana map sand
sea_chart bandana map blue
old_map cap map brown
research goggles book teal
contract tophat scroll navy
investment tophat coin green
scheme hood scroll purple
spell_scroll wizard scroll purple robe
poet beret quill wine
artist beret brush blue
apprentice cap broom sand
kings_cache crown chest red robe beard
crown crown cushion wine robe
coronet tiara cushion pink robe long
tiara tiara sceptre white robe long
diadem tiara gem blue robe long
prince crown sword blue cape
princess tiara flower pink robe long
duke feather sword navy cape beard
duchess tiara fan teal robe long
duchy feather scroll green cape
baron tophat cane wine beard
count feather coin black cape beard
margrave horns sword navy cape
marquis feather cane purple cape
mandarin kasa fan red robe whitebeard
patrician slick scroll white robe
nobles feather fan purple cape
aristocrat topknot fan navy robe
governor feather scroll wine beard
overlord crown sword black cape armour
magnate tophat purse green
capital tophat chest navy beard
courtier feather flower pink
insignia feather medal blue
patron feather purse wine
knights plume sword steel armour cape
sir_bailey plume sword blue armour
sir_destry plume axe red armour
sir_martin plume shield green armour
sir_michael plume spear gold armour
sir_vander plume sword black armour
dame_anna plume sword pink armour long
dame_josephine plume shield white armour long
dame_molly plume axe purple armour long
dame_natalie plume spear teal armour long
dame_sylvia plume bow orange armour long
militia helm fork brown
soldier helm spear red armour
mercenary bandana axe olive armour beard
warrior plume axe red armour long
hero plume sword gold armour long cape
champion crown sword gold armour long cape
tragic_hero plume dagger wine armour cape
page cap flag red
squire cap shield blue
flag_bearer helm flag red armour
guardian helm shield blue armour
sentry helm spear blue armour
sentinel helm spear green armour
patrol helm lantern blue armour
border_guard helm spear olive armour
caravan_guard turban spear sand
gatekeeper helm key grey armour
lookout cap spyglass navy
night_watchman hood lantern navy
archer feather bow green
hunter feather bow brown
ranger feather bow olive
poacher cap bow brown +rabbit
hunting_party feather bow green +dog
bounty_hunter hood bow black
tracker feather lantern olive +dog
skirmisher bandana bow red
swashbuckler tricorne sword red
gladiator plume net gold bare
gladiator_fortune_pile plume net gold bare
legionary plume shield red armour cape
warlord plume flag black armour cape
mastermind slick scroll black beard
taskmaster bald whip brown beard
torturer hood whip black bare
tormentor hood fork wine bare
samurai kabuto katana red armour
ronin topknot katana grey
daimyo kabuto fan navy armour
battle_plan helm map navy armour
pawn cap spear white
tournament plume spear red armour
joust plume spear blue armour
captain tricorne spyglass navy
pirate tricorne sword wine beard eyepatch
corsair tricorne pistol navy beard
sailor bandana rope stripes long
crew bandana rope stripes beard
cabin_boy cap mop stripes
first_mate bandana telescope stripes beard
quartermaster tricorne scroll brown beard
smugglers bandana barrel black
stowaway cap sack grey
maroon wild fish sand beard bare
landing_party bandana sword stripes
flagship tricorne flag red
frigate tricorne flag navy
blockade tricorne spyglass wine
cargo_ship cap barrel stripes
merchant_ship turban chest teal
barge cap oar brown
gondola straw oar stripes
ferryman straw oar teal beard
riverboat kasa oar blue
fisherman straw rod blue beard
fishmonger veil fish white long
salvager bandana hook teal
buried_treasure bandana chest wine beard
sunken_treasure bandana chest teal
search bandana lantern stripes
voyage tricorne map green
rope bandana rope sand
figurehead mermaid - gold
merchant turban sack green beard
trader veil basket orange long
haggler cap coin orange beard
peddler hood sack brown beard
vassal cap basket olive
steward slick key black
importer turban barrel wine
broker tophat scroll brown
spice_merchant turban basket orange beard
silk_merchant turban cloth pink
wine_merchant beret barrel wine beard
rice_broker kasa basket green
junk_dealer cap wheel grey beard
moneylender hat2 coin black beard
miser wild purse grey beard
treasurer scholar key wine robe
butcher chef cleaver white beard
baker chef bread white
candlestick_maker cap candle sand
miller cap sack white
farmhands straw fork blue
peasant straw fork brown
forager hood basket olive
fugitive wild - grey bare
groundskeeper straw shovel green
huge_turnip straw turnip green
shepherd hood crook white +sheep
goatherd straw crook brown +goat
falconer feather glove wine +falcon
sheepdog =dog
faithful_hound =dog
guard_dog =dog
goat =goat
prize_goat =goat
groom cap brush green +foal
horse_traders turban rope wine +foal
monkey =monkey
rats =rat
ratcatcher feather flute brown +rat
magpie =magpie
scavenger hood sack black +magpie
kitsune =fox
tanuki =tanuki
horse =horse
destrier =horse
trusty_steed =horse
cavalry =rider
courser =rider
chariot_race =rider
camel_train =camel
caravan =camel
hoard =dragon
smithy bald hammer brown beard apron
farrier cap hammer grey apron
royal_blacksmith crown hammer red apron
town_blacksmith bald hammer navy beard apron
ironmonger bald pick grey apron
artisan cap hammer orange apron
craftsman cap brush sand apron
carpenter cap saw brown apron
cobbler cap boot wine apron
weaver veil cloth purple long
sculptor beret hammer white apron
stonemason cap pick grey apron
wheelwright cap wheel brown apron
artificer goggles gear orange apron
inventor goggles gear teal
engineer goggles map orange
specialist goggles hammer blue
journeyman cap sack blue
jack_of_all_trades cap saw red
underling cap sack brown
remodel cap saw teal
upgrade cap hammer blue
expand cap shovel orange
modify cap saw olive
tools cap hammer red
masterpiece beret gem wine
masquerade slick mask purple cape
jester jester sceptre red
fool jester - green
carnival jester mask orange
festival jester lute blue
bard feather lute green
wandering_minstrel feather lute wine
acting_troupe jester mask pink
herald feather horn red
town_crier tricorne bell red
storyteller hood book wine robe long
beggar wild bowl grey beard
urchin cap - brown small
vagrant hood stick2 olive beard
hireling bandana sack blue
recruiter feather scroll red
innkeeper veil mug orange long
guide hood lantern green
wayfarer hood staff brown cape
nomads turban staff sand
settlers straw shovel brown
survivors wild sack olive
followers hood candle blue
lackeys slick cushion black
emissary feather scroll blue cape
envoy feather scroll green cape
imperial_envoy kasa scroll red robe
diplomat slick scroll wine cape
messenger cap letter red
courier cap letter blue
rabble bandana fork wine
guildmaster beret medal gold beard
catapult helm rock brown
sleigh hood sack red beard
curse hood skull purple robe
relic monk skull gold robe
idol hood idol green robe
amulet hood gem teal
charm veil gem purple long
bauble cap gem pink
pendant slick gem white
jewels turban gem red
jewelled_egg feather egg green
crystal_ball veil orb blue long
orb hood orb green
magic_lamp turban lamp blue
staff wizard staff green robe
sword plume sword blue armour
shield helm shield red armour
hammer bald hammer orange beard
pickaxe helmet2 pick orange
horn feather horn brown
lantern hood lantern orange
philosophers_stone goggles gem wine robe
fools_gold jester coin gold
bag_of_gold turban sack gold
sack_of_loot bandana sack wine
loot_pile bandana chest black
spoils bandana chest red
plunder horns chest brown
treasure_trove feather chest olive
treasure_chest cap chest brown
war_chest helm chest blue armour
doubloons tricorne coin gold
ducat slick coin blue
coin_of_the_realm crown coin olive
lucky_coin cap coin green
endless_chalice monk mug gold robe
puzzle_box turban gem orange
astrolabe scholar gear navy robe
sextant tricorne gear teal
gear goggles gear grey
crucible goggles cauldron grey
anvil bald hammer steel beard
wish turban lamp purple
cache hood chest brown
kintsugi topknot bowl gold robe
amphora slick jar orange
cage cap net green
clashes_pile helm sword red armour
augurs_pile veil orb wine robe long
odysseys_pile feather map orange
townsfolk_pile straw basket red
catapult_rocks_pile helm rock grey
wild_hunt antlers bow black
transmute goggles coin wine robe
improve cap brush blue
scepter crown sceptre purple cape
pouch cap purse brown
cursed_gold hood coin green
figurine topknot idol gold robe
horn_of_plenty straw basket orange
collection beret gem purple
spices turban basket red
supplies cap basket brown
scrap goggles gear brown
royal_carriage crown whip red +foal
conclave wizard book blue robe whitebeard
rocks cap rock brown
raze helm rock red
dismantle helm hammer grey
renown plume medal wine cape
remake cap saw blue
rebuild cap hammer navy
develop straw shovel navy
sacrifice hood dagger red robe
duplicate wizard mask blue robe
enlarge wizard wand gold robe
litter kasa cushion wine
abundance straw basket wine
change turban coin purple
remplacement cap shovel teal
fortune turban coin gold robe
displace cap sack orange
swap jester basket green
`;
const CAST = new Map<string, Cast>();
for (const l of LINES.split('\n')) {
    const [id, hat, hand = '-', colour = 'brown', ...more] = l.trim().split(/\s+/);
    if (id) CAST.set(id, { hat, hand, colour, more });
}
export const castOf = (card: string): Cast | undefined => CAST.get(card);
export const castIds = () => [...CAST.keys()];
