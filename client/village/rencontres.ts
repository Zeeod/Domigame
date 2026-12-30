/** What happens by itself on the other bank when two people who have something to say to each other both live there */
export type Meeting = 'voleur' | 'serenade' | 'chat_souris' | 'exorcisme' | 'recette' | 'course';
const list = (s: string) => new Set(s.trim().split(/\s+/));
const THIEVES = list('bandit rogue highwayman cutpurse footpad cutthroat swindler skulk minion villain bandit_camp pirate corsair marauder raider pillage');
const GUARDS = list('militia soldier sentry sentinel patrol guardian border_guard night_watchman knights sir_bailey sir_destry sir_martin sir_michael sir_vander dame_anna dame_josephine dame_molly dame_natalie dame_sylvia squire garrison gatekeeper hero champion warrior caravan_guard watchtower walled_village');
const MUSIC = list('bard wandering_minstrel festival jester fool acting_troupe carnival trickster');
const COURT = list('princess duchess prince duke baron count marquis nobles kings_court throne_room crown coronet tiara diadem courtier courtyard overlord governor mandarin aristocrat');
const CATS = list('black_cat familiar'), MICE = list('rats ratcatcher magpie');
const PRIESTS = list('exorcist priest bishop cardinal monastery chapel church temple acolyte procession');
const GHOSTS = list('ghost haunted_mirror ghost_town possession necropolis haunted_woods haunted_castle will_o_wisp vampire zombie_apprentice zombie_mason zombie_spy lich death_cart');
const WITCHES = list('witch young_witch old_witch swamp_hag snake_witch sea_witch coven cauldron witchs_hut');
const COOKS = list('alchemist apothecary herbalist herb_gatherer doctor laboratory experiment potion baker druid');
const RIDERS = list('cavalry courser chariot_race horse destrier trusty_steed');
const OTHERS = list('werewolf bat cultist necromancer graverobber black_cat familiar imp devils_workshop conspirator lurker madman raider barbarian berserker');
/** Those who stay out at night: the ones who prowl, and the guards who look for them */
export const prowls = (card: string) => [THIEVES, GHOSTS, WITCHES, OTHERS].some(s => s.has(card));
export const guards = (card: string) => GUARDS.has(card);
export const upAtNight = (card: string) => prowls(card) || guards(card);
export const steals = (card: string) => THIEVES.has(card);
/** chase: the first runs away from the second. Otherwise they meet and stay a while */
export const MEETINGS: Record<Meeting, { a: Set<string>; b: Set<string>; chase: boolean; icon: 'heart' | 'note' }> = {
    voleur: { a: THIEVES, b: GUARDS, chase: true, icon: 'note' }, chat_souris: { a: MICE, b: CATS, chase: true, icon: 'note' }, exorcisme: { a: GHOSTS, b: PRIESTS, chase: true, icon: 'note' },
    course: { a: RIDERS, b: RIDERS, chase: true, icon: 'heart' }, serenade: { a: MUSIC, b: COURT, chase: false, icon: 'heart' }, recette: { a: WITCHES, b: COOKS, chase: false, icon: 'note' },
};
