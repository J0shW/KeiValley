import type { Mesh, Scene } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { howMany, type CargoKind } from '../cargo/CrateModels';
import { seeded, type Rng } from '../core/math';
import type { VillagerId } from '../people/cast';
import type { Truck } from '../vehicle/Truck';
import { chalkRing, setDown } from './drops';
import { boxValue, isGood } from './goods';
import { season, type SeasonId } from '../world/Season';
import { about } from './seasonal';
import { dayOf, falls } from './events';
import { tidy, type Fares } from './fares';
import { PLACE, type PlaceId } from './places';
import { GROWTH, type ChangeId } from './growth';
import type { State } from './State';

export type JobKind = 'standing' | 'personal' | 'parcel';
/** A delivery. Plain data, so accepted jobs survive in the save as they are. */
export interface Job {
  id: string;
  kind: JobKind;
  title: string;
  note: string;
  need: Partial<Record<CargoKind, number>>;
  /** Where the goods are waiting. Without one, finding them is up to you. */
  from?: PlaceId;
  to: PlaceId;
  /** Personal requests are finished by telling this person. */
  who?: VillagerId;
  thanks?: string;
  reward: number;
  /** Extra for being quick. There's never a penalty for taking your time. */
  tip?: { by: number; yen: number };
}

const VEG: CargoKind[] = ['tomato', 'cucumber', 'eggplant', 'carrot', 'daikon', 'negi'];
const SEA: CargoKind[] = ['mackerel', 'seabream', 'sardine', 'squid'];

type Draft = Omit<Job, 'id' | 'reward' | 'tip'> & { fee?: number };
type Template = (r: Rng) => Draft | null;
const pick = <T>(r: Rng, from: readonly T[]) => from[Math.floor(r() * from.length)];
/** One of these, as long as it's the time of year for it. */
const now = (r: Rng, from: readonly CargoKind[]) => pick(r, from.filter((k) => about(k, season.id)));

/** Standing orders from local businesses. */
const STANDING: Template[] = [
  (r) => ({ kind: 'standing', title: 'Café vegetables', note: 'We\'re out for the lunch menu. Anything you picked this morning would be perfect.', need: { [now(r, VEG)]: 1 }, to: 'cafe' }),
  (r) => ({ kind: 'standing', title: 'Catch of the day', note: 'I\'ll write tonight\'s menu when I see what you\'ve got. Fresh, please!', need: { [pick(r, SEA)]: 1 }, to: 'restaurant' }),
  () => ({ kind: 'standing', title: 'Stock for the shop', note: 'The county van leaves it at the quay, and I can\'t push it up the hill. Two crates, please.', need: { crate: 2 }, from: 'market', to: 'shop' }),
  (r) => ({ kind: 'standing', title: 'Vegetables for the shop', note: 'I\'ve nearly sold out, and people ask for these first.', need: { [now(r, VEG)]: 1 }, to: 'shop' }),
  () => ({ kind: 'standing', title: 'Rice for the café', note: 'One sack from Tomoe\'s farm. It\'s heavy, so park close.', need: { rice: 1 }, from: 'farm', to: 'cafe' }),
  () => ({ kind: 'standing', title: 'Rice for the restaurant', note: 'We\'ve got one day\'s worth left. One sack from the farm, please.', need: { rice: 1 }, from: 'farm', to: 'restaurant' }),
  (r) => ({ kind: 'standing', title: 'Vegetables for the inn', note: 'I\'m planning this week\'s dinners, and I\'d like to use what\'s in season.', need: { [now(r, VEG)]: 1 }, to: 'onsen' }),
  () => ({ kind: 'standing', title: 'Rice for the inn', note: 'I like to have enough in, in case guests come. One sack from the farm, please.', need: { rice: 1 }, from: 'farm', to: 'onsen' }),
  (r) => ({ kind: 'standing', title: 'School lunch', note: 'Lunch for nine children. Eight of them eat vegetables.', need: { [now(r, VEG)]: 1 }, to: 'school' }),
  (r) => { const wild = now(r, ['mushroom', 'herb', 'shoot', 'chestnut', 'yuzu']); return { kind: 'standing', title: 'Mountain garnish', note: 'I need something from the woods for tonight\'s dish. Look along the lanes.', need: { [wild]: 1 }, to: 'restaurant' }; },
];

/** Parcels: the goods are waiting, you bring the truck. */
const PARCELS: Template[] = [
  (r) => { const to = pick(r, ['lighthouse', 'farm', 'beach', 'lookout'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'It came over the bridge this morning. I can only take it as far as the hall.', need: { [pick(r, ['parcel', 'parcelSmall'] as const)]: 1 }, from: 'hall', to }; },
  (r) => { const to = pick(r, ['haru', 'northhouse', 'easthouse'] as const); return { kind: 'parcel', title: 'Round the village', note: `Two parcels for ${PLACE[to].name}.`, need: { parcel: 1, parcelSmall: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Parts for the garage', note: 'I\'m waiting for these to finish a job. They\'re heavy, and the crate leaks oil.', need: { crate: 1 }, from: 'market', to: 'garage' }),
  () => ({ kind: 'parcel', title: 'Timber for the farm', note: 'A long crate. Lay it across the bed, right up against the cab.', need: { longCrate: 1 }, from: 'market', to: 'farm' }),
  () => ({ kind: 'parcel', title: 'Supplies for the cape', note: 'A crate and a parcel for Mr. Shimizu. The road\'s rough after the turning, so go slowly there.', need: { crate: 1, parcel: 1 }, from: 'shop', to: 'lighthouse' }),
  (r) => { const to = pick(r, ['school', 'observatory', 'boatyard', 'sawmill'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'This one\'s a long drive. Leave plenty of time, and check your load at the top of the hill.', need: { [pick(r, ['parcel', 'parcelSmall'] as const)]: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Cedar for the boatyard', note: 'Two long ones. ...They\'re straight. Tie them down.', need: { longCrate: 2 }, from: 'sawmill', to: 'boatyard' }),
  () => ({ kind: 'parcel', title: 'Tea for the valley', note: 'Two crates of Kiyo\'s tea, for the roadside station at Nogawa. They sell out by the weekend.', need: { crate: 2 }, from: 'teahouse', to: 'station' }),
  () => ({ kind: 'parcel', title: 'Laundry for the inn', note: 'Forty clean towels for the bath. Please keep them dry.', need: { parcel: 2 }, from: 'market', to: 'onsen' }),
  () => ({ kind: 'parcel', title: 'School supplies', note: 'Chalk, paper and a football. The football is from me, so don\'t tell Aoi until she opens it.', need: { crate: 1, parcelSmall: 1 }, from: 'shop', to: 'school' }),
  () => ({ kind: 'parcel', title: 'Rice for the market', note: 'Two sacks from Tomoe, for the market in Hamasaki. They\'re down to their last bag.', need: { rice: 2 }, from: 'farm', to: 'fishhall' }),
  () => ({ kind: 'parcel', title: 'Ice boxes for the mountains', note: 'The store in Okuyama can\'t get fresh fish in the mountains. Two boxes, and keep them level.', need: { fish: 2 }, from: 'fishhall', to: 'upstore' }),
  () => ({ kind: 'parcel', title: 'Timber for the valley', note: 'It\'s for a new barn roof in Nogawa. Lay it across the bed.', need: { longCrate: 1 }, from: 'depot', to: 'station' }),
  (r) => { const to = pick(r, ['upstore', 'station', 'fishhall'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'It\'s over the bridge. I\'ve written the directions on the back.', need: { parcel: 1, parcelSmall: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Shrine offerings', note: 'Something for Father Asahi from the café. You\'ll have to carry it up the steps.', need: { parcelSmall: 1 }, from: 'cafe', to: 'shrine' }),
];

/** Things that hang over the sides or off the back. Pays for the trouble. */
const BIG: Partial<Record<CargoKind, number>> = { beam: 2.5, tank: 2.5, dinghy: 3.5 };
const OUTSIZE: Template[] = [
  (r) => { const to = pick(r, ['onsen', 'boatyard', 'farm'] as const); return { kind: 'parcel', title: { onsen: 'A new beam for the inn', boatyard: 'A keel for Nagi', farm: 'A beam for the barn' }[to], note: 'One cedar beam, two metres seventy. ...Tailgate down. It lies along the bed.', need: { beam: 1 }, from: 'sawmill', to }; },
  (r) => { const to = pick(r, ['farm', 'school', 'observatory'] as const); return { kind: 'parcel', title: `A water tank for ${PLACE[to].name}`, note: 'A water tank. It isn\'t heavy, but it\'s wider than your truck. Let one side down before you load it.', need: { tank: 1 }, from: 'depot', to }; },
  () => ({ kind: 'parcel', title: 'A rowing boat for West Beach', note: 'Ono\'s bought a rowing boat, so he can see the beach from the water. Let one side and the tailgate down to load it.', need: { dinghy: 1 }, from: 'boatyard', to: 'beach' }),
];

/** Work there wasn't, before there was anybody to want it. */
const GROWN: { needs: ChangeId; make: Template }[] = [
  { needs: 'boats', make: () => ({ kind: 'parcel', title: 'Nets for Captain Mori', note: 'Nagi\'s made us new nets. We can\'t go out again until they\'re here.', need: { net: 1 }, from: 'boatyard', to: 'quay' }) },
  { needs: 'kubo', make: () => ({ kind: 'parcel', title: 'A desk for Mr. Kubo', note: 'It\'s flat-packed, with one parcel of fittings. I\'d like it up before Monday, when I start work.', need: { longCrate: 1, parcel: 1 }, from: 'depot', to: 'kubo' }) },
  { needs: 'kubo', make: () => ({ kind: 'parcel', title: 'Books for Yui', note: 'Two boxes. I\'ve read all of mine, and Miss Aoi says I can borrow these.', need: { parcel: 2 }, from: 'school', to: 'kubo' }) },
  { needs: 'morning', make: () => ({ kind: 'parcel', title: 'Pickles for the market', note: 'Two crates of pickles from my cousin in Nogawa. They smell strong, so keep a window open.', need: { crate: 2 }, from: 'station', to: 'morning' }) },
  { needs: 'bus', make: () => ({ kind: 'parcel', title: 'Left on the bus', note: 'A visitor left these on the bus. They\'re staying at the inn, and there\'s a concert tonight.', need: { crate: 1, parcelSmall: 1 }, from: 'hall', to: 'onsen' }) },
  { needs: 'noodles', make: () => ({ kind: 'parcel', title: 'Flour for the noodle cart', note: 'Two sacks of flour. I make the noodles before dawn, so I need them today.', need: { rice: 2 }, from: 'station', to: 'noodles' }) },
];

/** Work that only comes round once a year. */
const SEASONAL: Record<SeasonId, Template[]> = {
  spring: [
    () => ({ kind: 'parcel', title: 'Lunch under the blossom', note: 'Packed lunches for everybody at the lookout. We\'re all going up to see the blossom.', need: { parcel: 2 }, from: 'cafe', to: 'lookout' }),
    () => ({ kind: 'parcel', title: 'The new school year', note: 'It\'s the first day of school. Nine yellow hats, and all the new books.', need: { parcelSmall: 1, crate: 1 }, from: 'hall', to: 'school' }),
    () => ({ kind: 'parcel', title: 'Planting week', note: 'The whole of Nogawa\'s out planting rice this week, and I promised to feed them. Two sacks.', need: { rice: 2 }, from: 'farm', to: 'station' }),
  ],
  summer: [
    () => ({ kind: 'parcel', title: 'Syrup for the beach', note: 'Syrup for the shaved ice. Strawberry and melon. It\'ll be hot by noon.', need: { parcelSmall: 2 }, from: 'market', to: 'beach' }),
    () => ({ kind: 'parcel', title: 'Fireworks for the harbour', note: 'It says STATIONERY on the crate. It\'s fireworks. Keep it level, and don\'t park in the sun.', need: { crate: 1, parcel: 1 }, from: 'fishhall', to: 'market' }),
    () => ({ kind: 'parcel', title: 'Fans for the inn', note: 'The rooms get very hot in the afternoon. I\'ve bought every fan they had in Hamasaki.', need: { crate: 2 }, from: 'depot', to: 'onsen' }),
  ],
  autumn: [
    () => ({ kind: 'parcel', title: 'New rice', note: 'The first of this year\'s rice. There\'s a queue at the market already, so don\'t hang about.', need: { rice: 3 }, from: 'farm', to: 'fishhall' }),
    () => ({ kind: 'parcel', title: 'New rice for the pass', note: 'They can\'t grow rice up at Okuyama. I send them two sacks of the new harvest every year.', need: { rice: 2 }, from: 'farm', to: 'upstore' }),
    () => ({ kind: 'parcel', title: 'Moon viewing', note: 'Dumplings for Dr. Hoshino, for the full moon. He won\'t come down tonight, so they\'ll have to go up.', need: { parcelSmall: 2 }, from: 'cafe', to: 'observatory' }),
  ],
  winter: [
    () => ({ kind: 'parcel', title: 'Paraffin for the cape', note: 'Paraffin for the lighthouse stove. Mr. Shimizu\'s nearly out, and it\'s bitter up there.', need: { crate: 2 }, from: 'shop', to: 'lighthouse' }),
    () => ({ kind: 'parcel', title: 'New Year noodles', note: 'Buckwheat noodles from Okuyama, for New Year\'s Eve. We cook them for the whole village at the hall.', need: { parcel: 2 }, from: 'upstore', to: 'hall' }),
    () => ({ kind: 'parcel', title: 'Blankets for the school', note: 'The classroom\'s freezing first thing. These are for the children to put over their knees.', need: { parcel: 2 }, from: 'shop', to: 'school' }),
  ],
};

interface Ask { /** Only at this time of year. */ when?: SeasonId[]; who: VillagerId; to: PlaceId; need: CargoKind; note: string; thanks: string }
/** Personal requests: less money, more friendship. */
const ASKS: Ask[] = [
  { who: 'haru', to: 'haru', need: 'daikon', note: 'I\'m making pickles for the winter, and mine haven\'t come up. Could you spare a box?', thanks: 'Oh, these are lovely and firm. Come back in a month and you can try them.' },
  { who: 'haru', to: 'haru', need: 'flower', note: 'It\'s my wedding anniversary. I like to have flowers in the house for it.', thanks: 'He always brought me the blue ones. Thank you, dear. Will you stay for tea?' },
  { who: 'genzo', to: 'market', need: 'tomato', note: 'I\'ve had fish every day this month. Bring me tomatoes.', thanks: 'Hm. Good. I\'ll have one now.' },
  { who: 'genzo', to: 'market', need: 'negi', note: 'Green onions. I\'ve got mackerel on the grill, and it\'s no good without.', thanks: 'That\'s what it needed. Pull up a crate, there\'s enough for two.' },
  { who: 'mika', to: 'lookout', need: 'flower', note: 'I want to paint something close up for a change. I\'ve been getting the sea wrong all week.', thanks: 'Oh, look at the shadows on them. Sorry. Thank you! I need to start before they move.' },
  { when: ['summer'], who: 'mika', to: 'lookout', need: 'loquat', note: 'Could you bring some loquats? I need to see that orange next to the blue.', thanks: 'That\'s it! That\'s the orange! I\'ve been mixing the wrong yellow since May.' },
  { who: 'tomoe', to: 'farm', need: 'sardine', note: 'Sardines for the cat. She\'s earned them. She\'s kept the mice out of the seed store.', thanks: 'She\'s eaten one already. I\'d better hide the box.' },
  { who: 'keeper', to: 'lighthouse', need: 'mackerel', note: 'I should like some mackerel, if you are coming this way. I can see the boats from here, but they don\'t stop.', thanks: 'Thank you. I\'ll grill one tonight, before I go up. That will be a proper supper.' },
  { when: ['summer'], who: 'ono', to: 'beach', need: 'cucumber', note: 'Cucumbers, if you\'ve got any cold ones. It\'s a long wait in this heat.', thanks: 'Lovely. Have one before you go. The bus isn\'t due yet.' },
  { who: 'priest', to: 'shrine', need: 'herb', note: 'I give visitors herb tea when they reach the top. A hundred and sixty cups last month. I\'ve run out of herbs.', thanks: 'That should last until the end of the month. I\'ll put a cup aside for you.' },
  { who: 'sachiko', to: 'cafe', need: 'loquat', note: 'I\'ve promised everybody loquat cake for Saturday, and I haven\'t got any loquats! Can you help?', thanks: 'You\'ve saved me! I\'ll keep you a slice. Come early, or Genzo will have it.' },
  { who: 'umeda', to: 'restaurant', need: 'seabream', note: 'A wedding party! Forty people! They want sea bream, and I have none. Not one! Please!', thanks: 'Look at the eyes. Look how clear! These are perfect. Tell Genzo I love him. No, don\'t.' },
  { who: 'daigo', to: 'garage', need: 'eggplant', note: 'I can cook one thing, and it\'s aubergine. I\'ve been working late, and I\'m starving.', thanks: 'Brilliant. I\'ll do them on the welding bench. Don\'t tell Mrs. Hayashi.' },
  { who: 'hayashi', to: 'shop', need: 'mushroom', note: 'I only get dried mushrooms in packets, and people are asking for fresh. Bring me whatever you find.', thanks: 'These will be gone by lunch. I know exactly who\'ll be in first.' },
  { who: 'kiyo', to: 'teahouse', need: 'mackerel', note: 'I\'ve lived on a hill all my life, and I still miss fish. A box of mackerel would be very welcome.', thanks: 'I\'ll grill these over charcoal. There\'s tea ready, if you can wait.' },
  { who: 'nagi', to: 'boatyard', need: 'squid', note: 'I\'ve been eating sandwiches for a month, so I don\'t have to stop work. Could I have some squid?', thanks: 'Thank you. I\'ll light the stove. You can sit there. Not there, that\'s varnished.' },
  { who: 'setsu', to: 'onsen', need: 'flower', note: 'Could you bring me some blue flowers? They\'re for the entrance hall. Guests see it first, and it\'s been bare all week.', thanks: 'Oh, these are lovely. I\'ll put them in water straight away. Thank you.' },
  { who: 'hoshino', to: 'observatory', need: 'loquat', note: 'I\'ve been looking at Jupiter\'s moons all night, and now I really want some fruit!', thanks: 'Wonderful! Look, if this one\'s Jupiter, then the little one\'s Io. And now I\'m going to eat Io.' },
  { who: 'kanbe', to: 'sawmill', need: 'eggplant', note: '...Aubergines. If you\'ve got some.', thanks: '...Good ones. Thanks.' },
  { when: ['summer'], who: 'aoi', to: 'school', need: 'cucumber', note: 'It\'s thirty-one degrees in here, and I\'ve got the whole school in one room. Could you bring something cold for them to eat?', thanks: 'Oh, thank you. Listen. That\'s the first time it\'s been quiet since nine o\'clock.' },
  { who: 'haru', to: 'haru', need: 'shoot', note: 'Could you find me some bamboo shoots? It has to be today\'s. They go bitter by tomorrow.', thanks: 'These are just right. I\'ll cook them with rice, and I\'ll leave a bowl on your step.' },
  { who: 'umeda', to: 'restaurant', need: 'shoot', note: 'Bamboo shoots! There are four good days in the whole year, and this is one! Hurry!', thanks: 'Still wet from the ground! I\'ll grill them whole. No sauce. Nothing. You\'ll see.' },
  { who: 'hayashi', to: 'shop', need: 'persimmon', note: 'I dry persimmons under the eaves every year. People start asking for them in November.', thanks: 'I\'ll peel these tonight. They take forty days. I\'ll put two by for you.' },
  { who: 'aoi', to: 'school', need: 'chestnut', note: 'We\'re counting to a hundred this week, and I\'ve run out of things to count.', thanks: 'Perfect. We\'ll count them first, and then we\'ll roast them. That\'ll keep everybody honest.' },
  { who: 'tomoe', to: 'farm', need: 'chestnut', note: 'Chestnuts. I want to make chestnut rice, and the boar\'s had every one on my side of the hill.', thanks: 'Good. I\'ll cook these tonight, with the door shut.' },
  { who: 'setsu', to: 'onsen', need: 'yuzu', note: 'We float yuzu in the bath at midwinter. Guests come back for it, so I\'d hate to go without.', thanks: 'They smell wonderful. Come up this evening, if you can. You should have the first bath.' },
  { who: 'ono', to: 'beach', need: 'yuzu', note: 'Could you get me some yuzu? My wife used to put it in hot water with honey, for a cold.', thanks: 'That\'s the smell. Thank you. I\'ll make two cups. You\'ve got time.' },
  { when: ['winter'], who: 'keeper', to: 'lighthouse', need: 'daikon', note: 'I should like a daikon for a stew. It is a long night at this time of year, and it\'s good to have something on the stove.', thanks: 'Thank you. It will be ready at about four in the morning. You are welcome, if you happen to be up.' },
  { who: 'riku', to: 'hall', need: 'carrot', note: 'The school\'s having curry on Friday, and I said I\'d get the carrots. I\'ve told all the children now, so I can\'t let them down.', thanks: 'That\'s the last thing on my list! Thank you. I\'m going to go and tick it off.' },
];

/** The school had nine children until the Kubos came. */
const TENTH = GROWTH.findIndex((c) => c.id === 'kubo');
const ten = (note: string) => note.replace(/\bnine (children|yellow)/, 'ten $1').replace(/\bNine (children|yellow)/, 'Ten $1').replace('Eight of them', 'Nine of them');

const FIRST: Draft = { kind: 'parcel', title: 'Out past the paddies', note: 'A parcel for Tomoe\'s farm. Go west along the coast, then up between the paddies. If you carry on past the farm, the road brings you back home.', need: { parcel: 1 }, from: 'hall', to: 'farm' };
/** For the snow lanterns. */
export const CANDLES = 'Candles for Okuyama';
const LIGHTS: Draft = { kind: 'parcel', title: CANDLES, note: 'All the candles we have, for the snow lanterns. The more they get, the more of the street they can light. They need them before dark.', need: { parcelSmall: 2 }, from: 'shop', to: 'upstore' };
/** For the crew above the sawmill. */
export const LUNCHES = 'Lunch for the woodcutters';
const LUNCH: Draft = { kind: 'parcel', title: LUNCHES, note: 'Lunch for the men bringing the cedars down. They\'ll work faster once they\'ve eaten.', need: { parcelSmall: 2 }, from: 'shop', to: 'sawmill' };
/** For firing the tea. */
export const CHARCOAL = 'Charcoal for the tea';
const COAL: Draft = { kind: 'parcel', title: CHARCOAL, note: 'Charcoal from Kanbe\'s kiln. Kiyo dries the new leaf over it, and it has to be his.', need: { crate: 2 }, from: 'sawmill', to: 'teahouse' };
const MAX_JOBS = 4;
/** Somewhere you're going anyway, for something of your own. Nobody should have to drive there with an empty bed. */
const ERRANDS: Partial<Record<PlaceId, Omit<Draft, 'kind' | 'to'>[]>> = {
  depot: [
    { title: 'Broken shutters', note: 'A crate of hinges and one old shutter from the hall. Mr. Hamada says he can mend them if he can see them.', need: { crate: 1, parcel: 1 }, from: 'hall' },
    { title: 'Lunch for Mr. Hamada', note: 'Two lunches from the café. He built my counter in 1994, and I\'ve fed him ever since.', need: { parcel: 2 }, from: 'cafe' },
  ],
  boatyard: [
    { title: 'Genzo\'s spare anchor', note: 'Nagi needs an anchor for her boat. This was my spare. I\'ve cleaned it up.', need: { crate: 1 }, from: 'market' },
    { title: 'Paper for Nagi', note: 'Drawing paper and pencils. I\'ve put some sweets in, because she forgets to stop.', need: { parcel: 1, parcelSmall: 1 }, from: 'shop' },
  ],
  teahouse: [
    { title: 'Cups for the tea hills', note: 'Kiyo\'s order. Twelve cups, and I\'ve added two in case any break on the way.', need: { parcelSmall: 2 }, from: 'shop' },
    { title: 'Kiyo\'s kettle', note: 'Daigo\'s mended the kettle. It only needed a new seal, so there\'s no charge.', need: { crate: 1 }, from: 'garage' },
  ],
  sawmill: [
    { title: 'Kanbe\'s saw blades', note: 'Sharpened and wrapped. Lay them flat, and don\'t put anything on top.', need: { longCrate: 1 }, from: 'garage' },
    { title: 'Dried fish for the mill', note: 'Two boxes of dried fish, for Kanbe. He won\'t ask, so I just send it.', need: { parcel: 2 }, from: 'market' },
  ],
  pit: [
    { title: 'Tea for the earth yard', note: 'Tea for the Iwatas. They were in last week, and they both forgot to buy any.', need: { parcelSmall: 2 }, from: 'shop' },
    { title: 'Broken pots', note: 'A crate of broken cups. Mrs. Iwata grinds them up and mixes them into her clay.', need: { crate: 1 }, from: 'cafe' },
  ],
};
/** Close enough to be the same trip. */
export const sameTrip = (a: PlaceId, b: PlaceId) => a === b || Math.hypot(PLACE[a].drop.x - PLACE[b].drop.x, PLACE[a].drop.z - PLACE[b].drop.z) < 450;

/**
 * The delivery board. Jobs are offered each morning and finished by physically setting the right
 * goods down in the right place. Nothing expires while it's yours.
 */
export class Deliveries {
  readonly rings = new Map<string, Mesh>();
  private settle = new Map<string, number>();
  onDone: (job: Job, earned: number) => void = () => {};
  onAccept: () => void = () => {};
  /** Does it go back somewhere other than the board? */
  onBack: (job: Job) => boolean = () => false;
  /** Who has run out of what, emptiest first. */
  short: () => { to: PlaceId; kind: CargoKind; note: string; title: string }[] = () => [];

  constructor(private state: State, private scene: Scene, private cargo: Cargo, private truck: Truck, private ground: (x: number, z: number) => number, private fares: Fares) {}

  /** The roads have changed, so distances have too. */
  reckon() { this.fares.forget(); }

  get full() { return this.state.s.jobs.length >= MAX_JOBS; }

  /** Pin up today's offers. The same day always gets the same board. */
  post(day: number) {
    const s = this.state.s, r = seeded(day * 7919 + 13), taken = new Set(s.jobs.map((j) => j.title)), out: Job[] = [];
    const push = (d: Draft | null) => {
      if (!d || taken.has(d.title)) return false;
      taken.add(d.title);
      const value = (Object.entries(d.need) as [CargoKind, number][]).reduce((n, [k, c]) => n + (isGood(k) ? boxValue(k) * c : 0), 0);
      const base = d.from ? this.fares.haul(d.from, d.to, (Object.entries(d.need) as [CargoKind, number][]).reduce((n, [k, c]) => n + c * (BIG[k] ?? 1), 0)) : value * (d.kind === 'personal' ? 1.15 : 1.3) + this.fares.effort('home', d.to) * 0.2;
      const quick = d.kind !== 'personal' && r() < 0.55;
      out.push({ ...d, note: (s.town ?? 0) > TENTH ? ten(d.note) : d.note, id: `${day}-${out.length}`, reward: tidy(base), ...(quick ? { tip: { by: Math.floor(day) + (d.from ? 0 : 3), yen: tidy(base * 0.25) } } : {}) });
      return true;
    };
    const some = (from: Template[], n: number) => { for (let tries = 0; n > 0 && tries < 20; tries++) if (push(pick(r, from)(r))) n--; };
    if (day === 1) push(FIRST); // somewhere new, and a different way home
    if ((falls('snow', this.state) || falls('snow', this.state, 1)) && !s.snow?.candles) push(LIGHTS);
    if ((falls('logs', this.state) || falls('logs', this.state, 1)) && !(s.logs?.fed && s.logs.day === dayOf('logs', this.state))) push(LUNCH);
    if (falls('tea', this.state, 1) && !falls('tea', this.state)) push(COAL);
    if (day > 1) some(SEASONAL[season.id], 1);
    some(PARCELS, 1);
    if (day >= 2 && Math.floor(day) % 2 === 0) some(OUTSIZE, 1);
    // More people, more notes
    const town = s.town ?? 0, fresh = GROWN.filter((g) => GROWTH.findIndex((c) => c.id === g.needs) < town).map((g) => g.make);
    if (fresh.length) some(fresh, town >= 6 ? 2 : 1);
    // Whatever is really missing from the shelves comes first; there's always something else
    for (const q of this.short().slice(0, 6).sort(() => r() - 0.5).slice(0, 2)) push({ kind: 'standing', title: q.title, note: q.note, need: { [q.kind]: 1 }, to: q.to });
    some(STANDING, 1);
    for (let tries = 0, n = day === 1 ? 1 : 2; n > 0 && tries < 20; tries++) {
      const a = pick(r, ASKS.filter((q) => about(q.need, season.id) && (!q.when || q.when.includes(season.id)))), title = `A request from ${NAMES[a.who]}`;
      if (push({ kind: 'personal', title, note: a.note, need: { [a.need]: 1 }, to: a.to, who: a.who, thanks: a.thanks })) n--;
    }
    s.board = out;
  }

  /** Something going each of these ways, unless there already is. Once a day each. Returns where to. */
  errands(places: PlaceId[]) {
    const s = this.state.s, day = Math.floor(s.day), out: PlaceId[] = [];
    if (s.sent?.day !== day) s.sent = { day, to: [] };
    for (const to of places) {
      const list = ERRANDS[to];
      if (!list || s.sent!.to.includes(to) || [...s.board, ...s.jobs].some((j) => j.from && !sameTrip(j.from, to) && sameTrip(j.to, to))) continue;
      const draft = list[day % list.length], n = (Object.values(draft.need) as number[]).reduce((a, b) => a + b, 0);
      s.board.unshift({ ...draft, kind: 'parcel', to, id: `${day}-to-${to}`, reward: tidy(this.fares.haul(draft.from!, to, n)) });
      s.sent!.to.push(to); out.push(to);
    }
    return out;
  }

  /** A few more go up in the evening, for anyone who has worked through the morning's. */
  topUp(day: number) {
    const s = this.state.s, left = s.board;
    if (left.length > 4) return 0;
    this.post(day + 0.5);
    const have = new Set(left.map((j) => j.title)), more = s.board.filter((j) => !have.has(j.title)).slice(0, 6 - left.length);
    s.board = [...left, ...more];
    return more.length;
  }

  accept(id: string) {
    const s = this.state.s, i = s.board.findIndex((j) => j.id === id);
    if (i < 0 || this.full) return;
    const [job] = s.board.splice(i, 1);
    s.jobs.push(job);
    this.lay(job);
    this.onAccept();
  }
  /** One that never went up on the board. */
  take(draft: Omit<Job, 'reward'>) {
    const job: Job = { ...draft, reward: tidy(draft.from ? this.fares.haul(draft.from, draft.to, 3) : 500) };
    this.state.s.jobs.push(job); this.lay(job);
    return job;
  }
  /** Changed your mind: it goes back on the board. */
  handBack(id: string) {
    const s = this.state.s, i = s.jobs.findIndex((j) => j.id === id);
    if (i < 0) return;
    const [job] = s.jobs.splice(i, 1);
    if (!this.onBack(job)) s.board.push(job);
    this.cargo.recall(id);
    this.lift(id);
  }

  /** Put out the goods and the chalk for a job in hand (also after loading a save). */
  private lay(job: Job, goods = true) {
    if (!this.rings.has(job.id)) {
      const ring = chalkRing(PLACE[job.to].drop, this.ground);
      this.scene.add(ring);
      this.rings.set(job.id, ring);
    }
    const at = job.from && PLACE[job.from].pickup;
    if (goods && at) this.cargo.supply(job.id, job.need, at, PLACE[job.to].drop, this.ground);
  }
  private lift(id: string) {
    const ring = this.rings.get(id);
    if (ring) { this.scene.remove(ring); ring.geometry.dispose(); }
    this.rings.delete(id);
    this.settle.delete(id);
  }
  restore() {
    for (const id of [...this.rings.keys()]) this.lift(id);
    for (const j of this.state.s.jobs) this.lay(j, false);
  }

  /** People ask in person, too. There's only one truck, so they keep an eye out for it. */
  askFrom(who: VillagerId) { return this.full ? undefined : this.state.s.board.find((j) => j.who === who); }

  /** What's still to come, and the boxes that count so far. */
  progress(job: Job) {
    // Goods put out for a job are the ones it wants; otherwise anything you packed will do
    const mine = job.from ? job.id : undefined, here = setDown(this.cargo, this.truck, PLACE[job.to].drop).filter((i) => i.job === mine), use: CargoItem[] = [], missing: { kind: CargoKind; n: number }[] = [];
    for (const [kind, n] of Object.entries(job.need) as [CargoKind, number][]) {
      const got = here.filter((i) => i.kind === kind).slice(0, n);
      use.push(...got);
      if (got.length < n) missing.push({ kind, n: n - got.length });
    }
    return { use, missing };
  }

  /** A personal request ready to be handed over to this person. */
  readyFor(who: VillagerId) { return this.state.s.jobs.find((j) => j.who === who && !this.progress(j).missing.length); }

  finish(job: Job) {
    const s = this.state.s, i = s.jobs.indexOf(job);
    if (i < 0) return;
    const { use, missing } = this.progress(job);
    if (missing.length) return;
    s.jobs.splice(i, 1);
    for (const item of use) this.cargo.retire(item);
    const earned = tidy((job.reward + (job.tip && s.day <= job.tip.by ? job.tip.yen : 0)) * this.bonus());
    s.money += earned;
    s.delivered++;
    this.lift(job.id);
    this.onDone(job, earned);
  }

  /** More than usual, for the lucky. */
  bonus = () => 1;

  update(dt: number) {
    for (const job of [...this.state.s.jobs]) {
      if (job.who) continue; // these are finished in person
      const ready = !this.cargo.busy && !this.progress(job).missing.length, t = ready ? (this.settle.get(job.id) ?? 0) + dt : 0;
      this.settle.set(job.id, t);
      if (t > 0.9) this.finish(job);
    }
  }

  static list(need: { kind: CargoKind; n: number }[]) { return need.map((m) => howMany(m.kind, m.n)).join(' and '); }
  static needs(job: Job) { return Deliveries.list((Object.entries(job.need) as [CargoKind, number][]).map(([kind, n]) => ({ kind, n }))); }

  /** Notes for the corner of the screen. */
  tasks(where: (who: VillagerId) => { x: number; z: number }) {
    return this.state.s.jobs.map((j) => {
      const { missing } = this.progress(j), drop = PLACE[j.to].drop, title = j.title;
      if (!missing.length) return j.who ? { title, detail: `Tell ${NAMES[j.who]}`, ready: true, ...where(j.who) } : { title, detail: 'Set down', ready: true, x: drop.x, z: drop.z };
      const left = j.from ? this.cargo.astray(j.id, drop) : null;
      return { title, detail: left ? `Fetch ${Deliveries.list(missing)}` : `Take ${Deliveries.list(missing)} to ${PLACE[j.to].name}`, ready: false, x: left?.x ?? drop.x, z: left?.z ?? drop.z };
    });
  }
}

/** Short names, kept here so jobs don't need the whole cast. */
export const NAMES: Record<VillagerId, string> = {
  haru: 'Haru', hayashi: 'Mrs. Hayashi', genzo: 'Genzo', tomoe: 'Tomoe', priest: 'Father Asahi', keeper: 'Mr. Shimizu', mika: 'Mika', ono: 'Old Ono',
  sachiko: 'Sachiko', umeda: 'Chef Umeda', daigo: 'Daigo', riku: 'Riku',
  kiyo: 'Kiyo', nagi: 'Nagi', setsu: 'Setsu', hoshino: 'Dr. Hoshino', kanbe: 'Kanbe', aoi: 'Aoi', kenta: 'Kenta',
};
