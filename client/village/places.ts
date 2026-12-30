/**
 * The cards that are places: the place itself is raised in the village, rather than someone sent there.
 * One line each: card, what is built (lots.ts), colour, what its sign shows (a thing of cast.ts), then what else there is to see.
 */
export interface Place { kind: string; colour: string; sign: string; more: string[] }
const LINES = `
village hamlet red -
border_village hamlet green flag
mining_village hamlet grey pick
native_village huts sand spear
fishing_village huts teal fish
harbor_village huts navy anchor
workers_village hamlet orange hammer
farming_village hamlet straw fork
walled_village hamlet red shield wall
wealthy_village hamlet gold coin
bustling_village hamlet purple basket
settlers_bustling_village_pile hamlet brown shovel
blessed_village hamlet white cross
cursed_village hamlet black skull dead
ghost_town hamlet navy skull dead
snowy_village hamlet blue - snow
mountain_village hamlet slate staff rocks
rustic_village hamlet straw flower
village_green garden green flower pond
hamlet hamlet straw -
shanty_town huts brown -
poor_house shop grey bowl
ruined_village ruin sand -
ruined_market ruin red basket
ruined_library ruin blue book
ruins ruin grey -
abandoned_mine mine black lantern dead
hovel huts brown -
town hamlet blue bell
city hamlet slate key wall
capital_city hamlet gold crown wall
city_quarter hamlet orange -
lost_city temple sand lantern moss
villa manor white flower
plaza square red -
forum hall white scroll
market_square stalls red basket
market stalls blue -
grand_market stalls gold coin flag
farmers_market stalls green turnip
bazaar stalls purple jar
souk stalls orange cloth
black_market stalls black gem night
merchant_camp camp orange sack
emporium stalls teal jar flag
patrician_emporium_pile stalls gold jar flag
galleria hall orange gem
shop shop blue coin
trading_post shop brown sack
alley shop black lantern
inn shop red mug
hostelry shop green mug
tea_house pagoda green mug
den_of_sin shop purple mug night
infirmary shop white potion
bank hall gold coin
treasury hall gold chest
mint shop grey coin
vault fort steel key
merchant_guild hall blue coin
university hall wine scroll dome
library hall blue book
archive hall brown scroll
council_room hall red scroll
embassy manor purple flag
throne_room hall purple crown dome
courtyard garden red flower wall
kings_court manor red crown
chapel church blue -
church church red cross
monastery church brown book
temple temple white candle
altar shrine grey candle
sacred_grove grove green candle
sanctuary temple green flower
mountain_shrine torii red candle rocks
river_shrine torii blue candle pond
secluded_shrine torii green candle
laboratory shop teal potion smoke
witchs_hut huts purple cauldron dead
crypt graves black skull
cemetery graves green cross
catacombs graves grey torch
necropolis graves purple skull
haunted_woods grove black skull dead
haunted_castle castle navy skull dead
dungeon fort black key
hideout cave brown dagger
secret_cave cave teal gem
grotto cave blue fish pond
secret_passage cave black key
bandit_camp camp black sword
nomad_camp camp sand mug
encampment camp green sack
encampment_plunder_pile camp gold chest
tent camp red lantern
fairgrounds camp purple mask flag
outpost tower brown lantern
watchtower tower grey horn
lighthouse lighthouse red lantern
fortress fort steel shield flag
stronghold fort brown axe
hill_fort fort green spear rocks
garrison fort blue flag
forts_pile fort red shield
armory shop steel sword
castles_pile castle red crown
humble_castle castle brown -
small_castle castle blue -
crumbling_castle ruin blue - tall
opulent_castle castle gold coin
sprawling_castle castle green - wide
grand_castle castle purple - wide
kings_castle castle red crown wide
workshop shop orange hammer
forge shop black hammer smoke
ironworks shop slate gear smoke
kiln shop orange jar smoke
devils_workshop shop red fork smoke
warehouse barn brown chest
storeroom barn grey barrel
stockpile barn green sack
cellar cave wine barrel
root_cellar cave brown turnip
stash barn black chest
mill mill white -
farm barn red fork
farmland field gold scythe
harvest field gold scythe
rice field green basket pond
vineyard field purple barrel
gardens garden green flower
pasture garden green - sheep
paddock stable brown - horse
stables stable red - horse
livery stable green boot horse
hunting_grounds grove green bow
hunting_lodge shop green bow
swamp_shacks huts olive frog pond
oasis garden sand - pond palm
moat fort blue - pond
wishing_well well brown coin
scrying_pool well purple orb
tide_pools garden sand fish pond
haven harbour green net
port harbour navy anchor
wharf harbour brown barrel
island garden sand rope pond palm
distant_shore garden sand map pond palm
distant_lands garden gold map pond palm
bridge bridge grey -
bridge_troll bridge green club
highway road brown wheel
crossroads road blue staff
trail road green lantern
mining_road road grey pick
marchland road red flag
tunnel cave grey torch
mine mine grey pick
gold_mine mine gold coin
silver_mine mine steel coin
quarry mine sand rock
monument statue grey medal
sauna shop white - smoke
sauna_avanto_pile shop white fish smoke snow
avanto garden blue fish pond snow
feodum manor green coin
demesne manor gold basket
territory road purple flag
royal_galley harbour red oar
menagerie stable gold whip
animal_fair stable purple - cow
`;
const PLACE = new Map<string, Place>();
for (const l of LINES.split('\n')) {
    const [id, kind, colour, sign = '-', ...more] = l.trim().split(/\s+/);
    if (id) PLACE.set(id, { kind, colour, sign, more });
}
/** A place standing somewhere; pop: 1 when it has just been raised, then down to 0 */
export interface Lot { card: string; name: string; place: Place; x: number; y: number; pop: number }
export const placeOf = (card: string): Place | undefined => PLACE.get(card);
export const placeIds = () => [...PLACE.keys()];
