import type { SeasonId } from '../world/Season';
import type { CropId, FishId, GoodId, WildId } from './goods';

/** What the time of year does to the work. Nothing is ever impossible; some things are just better now. */

/** When each crop does best: an extra one to every bed. The summer ones sulk in winter, and take a day longer. */
export const BEST: Record<CropId, SeasonId[]> = {
  negi: ['spring', 'winter'], cucumber: ['summer'], tomato: ['summer'], carrot: ['spring', 'autumn'], eggplant: ['summer', 'autumn'], daikon: ['autumn', 'winter'],
};
const TENDER: CropId[] = ['tomato', 'cucumber', 'eggplant'];
export const thrives = (c: CropId, s: SeasonId) => BEST[c].includes(s);
export const sulks = (c: CropId, s: SeasonId) => s === 'winter' && TENDER.includes(c);

/** When each wild thing is there to be found. Shells don't mind. */
export const FOUND: Record<WildId, SeasonId[]> = {
  shoot: ['spring'], herb: ['spring', 'summer'], flower: ['spring', 'summer', 'autumn'], loquat: ['summer'], mushroom: ['summer', 'autumn'], chestnut: ['autumn'], persimmon: ['autumn', 'winter'], yuzu: ['winter'],
  shell: ['spring', 'summer', 'autumn', 'winter'],
};
/** Who's running. Multiplies how often each fish bites. */
export const RUN: Record<SeasonId, Partial<Record<FishId, number>>> = {
  spring: { seabream: 2.4, squid: 0.7 }, summer: { squid: 1.7, sardine: 1.5 }, autumn: { mackerel: 2.2, sardine: 1.3 }, winter: { yellowtail: 2, seabream: 1.4, squid: 1.3, sardine: 0.5 },
};
/** Vegetables nobody else has just now are worth a good deal more. */
export const dearness = (id: GoodId, s: SeasonId) => (id in BEST && sulks(id as CropId, s) ? 1.6 : 1);
/** Can people reasonably ask for this at the moment? */
export const about = (id: string, s: SeasonId) => !(id in FOUND && !FOUND[id as WildId].includes(s)) && !(id in BEST && sulks(id as CropId, s));

/** A page for each turn of the year. */
export const TURNS: Record<SeasonId, { lines: string[]; news: string }> = {
  spring: { lines: ['The cherry trees came out overnight, all at once.', 'There are bamboo shoots behind the farm, and the sea bream have come in close. It\'s a good time to plant carrots and green onions.', 'Everybody wants to go and see the blossom. Daigo sells folding benches for the truck, so you can take them.'], news: 'Bamboo shoots, sea bream, and blossom to sit under' },
  summer: { lines: ['It rains at the start of summer, and then it gets very hot. The cicadas start at five in the morning.', 'Tomatoes, cucumbers and aubergines grow well now. Look for loquats along the lanes, and fireflies by the paddies after dark.', 'Everybody wants ice. There\'s plenty in the old ice house in the north, and Daigo sells a tray for carrying it.', 'A typhoon usually comes through halfway through summer. You\'ll hear about it on the radio the day before.'], news: 'Tomatoes and cucumbers do best. Daigo has a tray for hauling ice' },
  autumn: { lines: ['The leaves have turned. The rice is in, and hanging up to dry.', 'There are mushrooms and chestnuts in the woods, persimmons on the trees, and mackerel off the quay. It\'s time to plant daikon.', 'People move house in autumn. Four houses on the island are empty, and families have been asking about them.'], news: 'Chestnuts, mushrooms and mackerel. Time for daikon' },
  winter: { lines: ['It snowed in the night, and the roads are still white.', 'Snow is slippery, so brake early. The store in Okuyama sells winter tyres. Daigo has a plough blade, and the hall pays for every road you clear. He also has a sweet potato oven that fits on the truck.', 'The yuzu are ripe. Tomatoes grow slowly now, but they sell for a lot more.'], news: 'Slippery roads. Okuyama has winter tyres, Daigo a plough blade and a sweet potato oven' },
};

/** Something anybody might say about it. */
export const TALK: Record<SeasonId, string[]> = {
  spring: ['Have you been to see the cherry trees yet? You\'ve only got a few days.', 'Don\'t mind me, it\'s the pollen. I\'m fine once it rains.', 'I found three bamboo shoots this morning. You have to get them before they come up.', 'They\'re filling the paddies this week. Go and look when there\'s no wind. It\'s like a mirror.', 'I left my washing out, and it\'s covered in petals.'],
  summer: ['It\'s too hot to do anything after ten. I start at five.', 'Those cicadas woke me up again. I couldn\'t even hear your truck.', 'Have you seen the fireflies? They\'re down by the paddies, once it\'s really dark.', 'I\'ve had cold noodles every day this week, and I\'m not tired of them yet.', 'The sunflowers are taller than Kenta now. He measures himself every morning.'],
  autumn: ['Look at that hill. It was green on Monday.', 'The new rice is in! Have some while it\'s fresh. It really does taste different.', 'There are chestnuts up in the woods, if you get there before the boar.', 'I swept these leaves this morning, and look at them.', 'I got the thick blanket out last night. I slept like a stone.'],
  winter: ['Be careful by the bridge. The road freezes there first.', 'I\'ve been under the heated table since Sunday. I only came out for milk.', 'I can see where you\'ve been by your tracks. You went to the farm this morning, didn\'t you?', 'Put a yuzu in your bath tonight. It keeps you warm for hours.', 'It\'s so quiet with the snow. I heard you coming from the other side of the bay.'],
};
