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
  (r) => ({ kind: 'standing', title: 'Café vegetables', note: 'For the lunch menu. Whatever is freshest, so long as it is this.', need: { [now(r, VEG)]: 1 }, to: 'cafe' }),
  (r) => ({ kind: 'standing', title: 'Catch of the day', note: 'Chef Umeda writes the menu after the box arrives.', need: { [pick(r, SEA)]: 1 }, to: 'restaurant' }),
  () => ({ kind: 'standing', title: 'Stock for the shop', note: 'The county van got as far as the quay and gave up. The shop is up the hill. Someone has to.', need: { crate: 2 }, from: 'market', to: 'shop' }),
  (r) => ({ kind: 'standing', title: 'Vegetables for the shop', note: 'The stand out front is looking thin.', need: { [now(r, VEG)]: 1 }, to: 'shop' }),
  () => ({ kind: 'standing', title: 'Rice for the café', note: 'One sack from the farm. Lift with your knees.', need: { rice: 1 }, from: 'farm', to: 'cafe' }),
  () => ({ kind: 'standing', title: 'Rice for the restaurant', note: 'They get through a sack in a week.', need: { rice: 1 }, from: 'farm', to: 'restaurant' }),
  (r) => ({ kind: 'standing', title: 'Vegetables for the inn', note: 'Setsu cooks what the season says. The season says this.', need: { [now(r, VEG)]: 1 }, to: 'onsen' }),
  () => ({ kind: 'standing', title: 'Rice for the inn', note: 'For guests. There may even be guests.', need: { rice: 1 }, from: 'farm', to: 'onsen' }),
  (r) => ({ kind: 'standing', title: 'School lunch', note: 'Nine children. Eight of them eat vegetables.', need: { [now(r, VEG)]: 1 }, to: 'school' }),
  (r) => { const wild = now(r, ['mushroom', 'herb', 'shoot', 'chestnut', 'yuzu']); return { kind: 'standing', title: 'Mountain garnish', note: 'Wild things from the woods, for the kitchen.', need: { [wild]: 1 }, to: 'restaurant' }; },
];

/** Parcels: the goods are waiting, you bring the truck. */
const PARCELS: Template[] = [
  (r) => { const to = pick(r, ['lighthouse', 'farm', 'beach', 'lookout'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'Came over the bridge this morning, as far as the hall.', need: { [pick(r, ['parcel', 'parcelSmall'] as const)]: 1 }, from: 'hall', to }; },
  (r) => { const to = pick(r, ['haru', 'northhouse', 'easthouse'] as const); return { kind: 'parcel', title: 'Round the village', note: `Two parcels for ${PLACE[to].name}.`, need: { parcel: 1, parcelSmall: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Parts for the garage', note: 'Heavy, oily and overdue, says Daigo.', need: { crate: 1 }, from: 'market', to: 'garage' }),
  () => ({ kind: 'parcel', title: 'Timber for the farm', note: 'Long crate. Sits best across the bed, against the cab.', need: { longCrate: 1 }, from: 'market', to: 'farm' }),
  () => ({ kind: 'parcel', title: 'Supplies for the cape', note: 'A crate and a parcel for Mr. Shimizu. The gravel is rough past the turning.', need: { crate: 1, parcel: 1 }, from: 'shop', to: 'lighthouse' }),
  (r) => { const to = pick(r, ['school', 'observatory', 'boatyard', 'sawmill'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'A long way round. Take a drink with you.', need: { [pick(r, ['parcel', 'parcelSmall'] as const)]: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Cedar for the boatyard', note: 'Two long ones. Kanbe says they are straight. Kanbe says that is all.', need: { longCrate: 2 }, from: 'sawmill', to: 'boatyard' }),
  () => ({ kind: 'parcel', title: 'Tea for the valley', note: 'Kiyo\'s best, for the roadside station at Nogawa. They keep it by the till and pretend it is for customers.', need: { crate: 2 }, from: 'teahouse', to: 'station' }),
  () => ({ kind: 'parcel', title: 'Laundry for the inn', note: 'Forty towels. They weigh nothing until you stack them.', need: { parcel: 2 }, from: 'market', to: 'onsen' }),
  () => ({ kind: 'parcel', title: 'School supplies', note: 'Chalk, paper, and one football. The football is not on the invoice.', need: { crate: 1, parcelSmall: 1 }, from: 'shop', to: 'school' }),
  () => ({ kind: 'parcel', title: 'Rice for the market', note: 'Two sacks from Tomoe, for Hamasaki. They sell it by the cup.', need: { rice: 2 }, from: 'farm', to: 'fishhall' }),
  () => ({ kind: 'parcel', title: 'Ice boxes for the mountains', note: 'Okuyama is a long way from the sea and would like to be reminded of it.', need: { fish: 2 }, from: 'fishhall', to: 'upstore' }),
  () => ({ kind: 'parcel', title: 'Timber for the valley', note: 'A new roof on somebody\'s barn. Lay it across the bed.', need: { longCrate: 1 }, from: 'depot', to: 'station' }),
  (r) => { const to = pick(r, ['upstore', 'station', 'fishhall'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'Across the bridge. Riku has written the way on the back.', need: { parcel: 1, parcelSmall: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Shrine offerings', note: 'Small parcel. Large number of steps.', need: { parcelSmall: 1 }, from: 'cafe', to: 'shrine' }),
];

/** Things that hang over the sides or off the back. Pays for the trouble. */
const BIG: Partial<Record<CargoKind, number>> = { beam: 2.5, tank: 2.5, dinghy: 3.5 };
const OUTSIZE: Template[] = [
  (r) => { const to = pick(r, ['onsen', 'boatyard', 'farm'] as const); return { kind: 'parcel', title: { onsen: 'A new beam for the inn', boatyard: 'A keel for Nagi', farm: 'A beam for the barn' }[to], note: 'One piece of cedar, two metres seventy. Kanbe will not cut it. Let the tailgate down and it will lie along the bed.', need: { beam: 1 }, from: 'sawmill', to }; },
  (r) => { const to = pick(r, ['farm', 'school', 'observatory'] as const); return { kind: 'parcel', title: `A water tank for ${PLACE[to].name}`, note: 'It is mostly air. It is also wider than the truck. Let a side down before you load it.', need: { tank: 1 }, from: 'depot', to }; },
  () => ({ kind: 'parcel', title: 'A rowing boat for West Beach', note: 'Ono has bought a boat. He has not told his wife it is a boat. A side and the tailgate will have to come down.', need: { dinghy: 1 }, from: 'boatyard', to: 'beach' }),
];

/** Work there wasn't, before there was anybody to want it. */
const GROWN: { needs: ChangeId; make: Template }[] = [
  { needs: 'boats', make: () => ({ kind: 'parcel', title: 'Nets for Captain Mori', note: 'New ones, from Nagi. The old ones have more hole than net, he says, and it was the net he was paying for.', need: { net: 1 }, from: 'boatyard', to: 'quay' }) },
  { needs: 'kubo', make: () => ({ kind: 'parcel', title: 'A desk for Mr. Kubo', note: 'It comes flat. He says he can put it together. His wife has asked for the number of somebody else.', need: { longCrate: 1, parcel: 1 }, from: 'depot', to: 'kubo' }) },
  { needs: 'kubo', make: () => ({ kind: 'parcel', title: 'Books for Yui', note: 'Two boxes. She has finished the ones she brought, and the ones at the school, and the ones about engines at the garage.', need: { parcel: 2 }, from: 'school', to: 'kubo' }) },
  { needs: 'morning', make: () => ({ kind: 'parcel', title: 'Pickles for the market', note: 'Mrs. Doi\'s cousin makes them in Nogawa. You will know the crate. Everybody downwind will know the crate.', need: { crate: 2 }, from: 'station', to: 'morning' }) },
  { needs: 'bus', make: () => ({ kind: 'parcel', title: 'Left on the bus', note: 'One suitcase, one umbrella, one tuba. The visitor is at the inn, and would like the tuba first.', need: { crate: 1, parcelSmall: 1 }, from: 'hall', to: 'onsen' }) },
  { needs: 'noodles', make: () => ({ kind: 'parcel', title: 'Flour for the noodle cart', note: 'Two sacks. Ren will tell you it is all in the kneading. Do not offer to help. It is two hours of kneading.', need: { rice: 2 }, from: 'station', to: 'noodles' }) },
];

/** Work that only comes round once a year. */
const SEASONAL: Record<SeasonId, Template[]> = {
  spring: [
    () => ({ kind: 'parcel', title: 'Lunch under the blossom', note: 'Boxes for the whole neighbourhood, up at the lookout. They will be singing. Do not stay for the singing.', need: { parcel: 2 }, from: 'cafe', to: 'lookout' }),
    () => ({ kind: 'parcel', title: 'The new school year', note: 'Nine yellow hats, and one spare for Kenta.', need: { parcelSmall: 1, crate: 1 }, from: 'hall', to: 'school' }),
    () => ({ kind: 'parcel', title: 'Planting week', note: 'The whole of Nogawa is planting rice. Forty people in the mud, all of them hungry.', need: { rice: 2 }, from: 'farm', to: 'station' }),
  ],
  summer: [
    () => ({ kind: 'parcel', title: 'Syrup for the beach', note: 'Ono has a shaved ice machine now. Nobody knows how. Red, green, and a blue one nobody asked for.', need: { parcelSmall: 2 }, from: 'market', to: 'beach' }),
    () => ({ kind: 'parcel', title: 'Fireworks, probably', note: 'It says STATIONERY on the side in Genzo\'s handwriting. Keep it level.', need: { crate: 1, parcel: 1 }, from: 'fishhall', to: 'market' }),
    () => ({ kind: 'parcel', title: 'Fans for the inn', note: 'Every one they have at Hamasaki. Setsu says the guests are melting into the good cushions.', need: { crate: 2 }, from: 'depot', to: 'onsen' }),
  ],
  autumn: [
    () => ({ kind: 'parcel', title: 'New rice', note: 'This year\'s. Everybody at the market has been told, so there will be a queue.', need: { rice: 3 }, from: 'farm', to: 'fishhall' }),
    () => ({ kind: 'parcel', title: 'New rice for the pass', note: 'It does not grow up there. They would like to be reminded what they are missing.', need: { rice: 2 }, from: 'farm', to: 'upstore' }),
    () => ({ kind: 'parcel', title: 'Moon viewing', note: 'Dumplings for the observatory. Dr. Hoshino will explain that it is not a rabbit. Let them.', need: { parcelSmall: 2 }, from: 'cafe', to: 'observatory' }),
  ],
  winter: [
    () => ({ kind: 'parcel', title: 'Paraffin for the cape', note: 'It is very cold in a lighthouse. Gently round the corners.', need: { crate: 2 }, from: 'shop', to: 'lighthouse' }),
    () => ({ kind: 'parcel', title: 'New Year noodles', note: 'Buckwheat, from the pass. Long noodles, long life. Short notice.', need: { parcel: 2 }, from: 'upstore', to: 'hall' }),
    () => ({ kind: 'parcel', title: 'Blankets for the school', note: 'The stove is on, and nine children are sitting on it.', need: { parcel: 2 }, from: 'shop', to: 'school' }),
  ],
};

interface Ask { /** Only at this time of year. */ when?: SeasonId[]; who: VillagerId; to: PlaceId; need: CargoKind; note: string; thanks: string }
/** Personal requests: less money, more friendship. */
const ASKS: Ask[] = [
  { who: 'haru', to: 'haru', need: 'daikon', note: 'I want to pickle something. Anything that holds still long enough.', thanks: 'Look at these! Come back in a month. Bring rice.' },
  { who: 'haru', to: 'haru', need: 'flower', note: 'It is an anniversary. Not a sad one. Just one that likes flowers.', thanks: 'He always brought the blue ones. Thank you, dear.' },
  { who: 'genzo', to: 'market', need: 'tomato', note: 'Fish every day. Every day. Bring me a tomato.', thanks: 'Now that is a tomato. Do not tell the fish.' },
  { who: 'genzo', to: 'market', need: 'negi', note: 'Mackerel without green onion is just an argument.', thanks: 'Good. Now it is dinner.' },
  { who: 'mika', to: 'lookout', need: 'flower', note: 'I need something to paint that is not the sea. The sea is getting smug.', thanks: 'Oh, these are perfect. Hold still. No, not you.' },
  { when: ['summer'], who: 'mika', to: 'lookout', need: 'loquat', note: 'Still life. It will be a still life for about an hour, then lunch.', thanks: 'That orange! I have been trying to mix that orange since May.' },
  { who: 'tomoe', to: 'farm', need: 'sardine', note: 'My cat has opinions about the last delivery. She would like to give it another chance.', thanks: 'She approves. You have no idea how rare that is.' },
  { who: 'keeper', to: 'lighthouse', need: 'mackerel', note: 'I can see the whole sea from here and not one fish will come up the stairs.', thanks: 'Grilled, with salt, at the top, at sunset. That is the plan.' },
  { when: ['summer'], who: 'ono', to: 'beach', need: 'cucumber', note: 'Cold cucumber, warm bench. That is a summer.', thanks: 'There. Now I have everything. Sit down, you are blocking the sea.' },
  { who: 'priest', to: 'shrine', need: 'herb', note: 'For tea. The kind you drink slowly on purpose.', thanks: 'I will brew it this evening. The cedar may have a little too.' },
  { who: 'sachiko', to: 'cafe', need: 'loquat', note: 'Loquat cake. I have told people already, so now it has to happen.', thanks: 'You have saved my reputation. There will be a slice with your name on it.' },
  { who: 'umeda', to: 'restaurant', need: 'seabream', note: 'A wedding party, driving over from Hamasaki. They asked for bream. I said of course. I do not have bream.', thanks: 'Beautiful. Look at the eye on it. You have a talent for this.' },
  { who: 'daigo', to: 'garage', need: 'eggplant', note: 'I can fix anything on wheels and cook one thing. It needs aubergines.', thanks: 'Great. If you smell smoke later, that is on purpose.' },
  { who: 'hayashi', to: 'shop', need: 'mushroom', note: 'The dried ones come in a packet with a picture of a forest. I would like some from the forest.', thanks: 'Smell that! You cannot put that in a packet.' },
  { who: 'kiyo', to: 'teahouse', need: 'mackerel', note: 'I live on a hill. A beautiful hill. There are no mackerel on it.', thanks: 'Salt, charcoal, second flush. You may stay for that.' },
  { who: 'nagi', to: 'boatyard', need: 'squid', note: 'Launch day is coming and I would like to eat something that is not a sandwich.', thanks: 'Perfect. Sit on the good sawhorse.' },
  { who: 'setsu', to: 'onsen', need: 'flower', note: 'Could you bring me some blue flowers? They\'re for the entrance hall. Guests see it first, and it\'s been bare all week.', thanks: 'Oh, these are lovely. I\'ll put them in water straight away. Thank you.' },
  { who: 'hoshino', to: 'observatory', need: 'loquat', note: 'I have been looking at small round orange things all night and they have made me hungry.', thanks: 'Io, Europa, Ganymede. And this one is lunch.' },
  { who: 'kanbe', to: 'sawmill', need: 'eggplant', note: '...Aubergines. If you see any.', thanks: '...Good.' },
  { when: ['summer'], who: 'aoi', to: 'school', need: 'cucumber', note: 'It is thirty-one degrees and I have nine children. Please send anything cold.', thanks: 'Silence. Crunching, and silence. You are a miracle.' },
  { who: 'haru', to: 'haru', need: 'shoot', note: 'Bamboo shoots. Dug this morning, please, not yesterday morning. They know.', thanks: 'Still cold from the ground! Rice and shoots tonight, then. There is always too much.' },
  { who: 'umeda', to: 'restaurant', need: 'shoot', note: 'Four days a year I can put this on the menu. This is one of the days.', thanks: 'Look at the size of it. I am going to grill it whole and say nothing.' },
  { who: 'hayashi', to: 'shop', need: 'persimmon', note: 'I hang them under the eaves and wait. It is the only thing I am patient about.', thanks: 'Forty days. I will count them on the calendar in the shop.' },
  { who: 'aoi', to: 'school', need: 'chestnut', note: 'We are learning to count to a hundred. I would like something to count.', thanks: 'We got to sixty-one. Somebody ate the evidence.' },
  { who: 'tomoe', to: 'farm', need: 'chestnut', note: 'Chestnut rice. The boar has been getting them all, and he does not even cook.', thanks: 'One for the pot, one for the pot, one for the boar. Fair is fair.' },
  { who: 'setsu', to: 'onsen', need: 'yuzu', note: 'For the bath, at midwinter. One each, floating. It keeps colds away, and gives people something to talk to.', thanks: 'Come at dusk. You will smell it from the bridge.' },
  { who: 'ono', to: 'beach', need: 'yuzu', note: 'Hot water, honey, yuzu. My wife\'s cure for everything, including me.', thanks: 'That is it. That is exactly the smell.' },
  { when: ['winter'], who: 'keeper', to: 'lighthouse', need: 'daikon', note: 'I have a pot, a stove and nine hours of darkness. I am missing a daikon.', thanks: 'It will be ready at about four in the morning. So will I.' },
  { who: 'riku', to: 'hall', need: 'carrot', note: 'The school is making curry on Friday. There are nine children. They count the carrots.', thanks: 'Nine happy children. Well, eight. Kenta does not like carrots.' },
];

/** The school had nine children until the Kubos came. */
const TENTH = GROWTH.findIndex((c) => c.id === 'kubo');
const ten = (note: string) => note.replace(/\bnine (children|yellow)/, 'ten $1').replace(/\bNine (children|yellow)/, 'Ten $1').replace('Eight of them', 'Nine of them');

const FIRST: Draft = { kind: 'parcel', title: 'Out past the paddies', note: 'A parcel for Tomoe\'s farm. West along the coast, then up between the rice. The farm road brings you home round the back.', need: { parcel: 1 }, from: 'hall', to: 'farm' };
/** For the snow lanterns. */
export const CANDLES = 'Candles for Okuyama';
const LIGHTS: Draft = { kind: 'parcel', title: CANDLES, note: 'Every candle in the shop, for the snow lanterns. The more there are, the more of the street gets lit. Before dark on the night, or it is only wax.', need: { parcelSmall: 2 }, from: 'shop', to: 'upstore' };
/** For the crew above the sawmill. */
export const LUNCHES = 'Lunch for the woodcutters';
const LUNCH: Draft = { kind: 'parcel', title: LUNCHES, note: 'Rice balls, pickles, and something fried, for the men bringing the cedars down. They work a good deal faster with it than without.', need: { parcelSmall: 2 }, from: 'shop', to: 'sawmill' };
/** For firing the tea. */
export const CHARCOAL = 'Charcoal for the tea';
const COAL: Draft = { kind: 'parcel', title: CHARCOAL, note: 'From Kanbe\'s kiln, for Kiyo to dry the new leaf over. It makes all the difference, she says, and he says "...Hm", which is the same thing.', need: { crate: 2 }, from: 'sawmill', to: 'teahouse' };
const MAX_JOBS = 4;
/** Somewhere you're going anyway, for something of your own. Nobody should have to drive there with an empty bed. */
const ERRANDS: Partial<Record<PlaceId, Omit<Draft, 'kind' | 'to'>[]>> = {
  depot: [
    { title: 'Broken shutters', note: 'A crate of hinges and one very old shutter. Mr. Hamada will know what they are. He always knows.', need: { crate: 1, parcel: 1 }, from: 'hall' },
    { title: 'Lunch for Mr. Hamada', note: 'Two parcels from Sachiko. He built her counter in 1994 and has eaten free ever since.', need: { parcel: 2 }, from: 'cafe' },
  ],
  boatyard: [
    { title: 'Genzo\'s spare anchor', note: 'In a crate, for the boatyard. He says Nagi may have it. He says it as if it were nothing. He polished it.', need: { crate: 1 }, from: 'market' },
    { title: 'Paper for Nagi', note: 'Drawing paper, and pencils, and a bag of sweets not on the list. For the boatyard.', need: { parcel: 1, parcelSmall: 1 }, from: 'shop' },
  ],
  teahouse: [
    { title: 'Cups for the tea hills', note: 'Two small boxes, and all of it rattles already. Kiyo asked for twelve cups. There are fourteen, to be realistic.', need: { parcelSmall: 2 }, from: 'shop' },
    { title: 'Kiyo\'s kettle', note: 'Daigo has had it since spring. It whistles again. It whistles rather a lot.', need: { crate: 1 }, from: 'garage' },
  ],
  sawmill: [
    { title: 'Kanbe\'s saw blades', note: 'Sharpened, wrapped, and wrapped again. All the way up to the mill, flat on the bed.', need: { longCrate: 1 }, from: 'garage' },
    { title: 'Dried fish for the mill', note: 'Kanbe never asks. Genzo never says why he sends it. Two boxes, every few months.', need: { parcel: 2 }, from: 'market' },
  ],
  pit: [
    { title: 'Tea for the earth yard', note: 'Mrs. Iwata bakes tiles and Iwata digs, and neither of them ever remembers to buy tea.', need: { parcelSmall: 2 }, from: 'shop' },
    { title: 'Broken pots', note: 'A crate of them. Mrs. Iwata grinds them up and puts them back in the clay. Nothing is wasted but the crate.', need: { crate: 1 }, from: 'cafe' },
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
