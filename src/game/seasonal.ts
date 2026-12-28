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
  spring: { lines: ['The cherries have come out overnight, all of them at once, as if somebody had rung a bell.', 'Bamboo shoots are up behind the farm, and the sea bream have come in close. Carrots and green onions like it now.', 'Everybody wants to go and look at something. Daigo has a pair of benches that fold down in the back of a truck.'], news: 'Bamboo shoots, sea bream, and blossom to sit under' },
  summer: { lines: ['The rains, and then the heat. The cicadas start at five in the morning and do not take breaks.', 'Tomatoes, cucumbers and aubergines will do well. Look along the lanes for loquats, and by the paddies after dark.', 'Everybody wants ice. There is some, in the old ice house in the north, and Daigo has a tray for carrying it.', 'And there is a typhoon most years, about the middle of it. The radio gives a day\'s warning.'], news: 'Tomatoes and cucumbers do best. Daigo has a tray for hauling ice' },
  autumn: { lines: ['The hills have turned. The rice is in, and hung up in rows to dry.', 'Mushrooms and chestnuts in the woods, persimmons on the bare trees, and mackerel off the quay. Time to put daikon in.', 'It is moving season, too. There are four empty houses on the island, and people asking after them.'], news: 'Chestnuts, mushrooms and mackerel. Time for daikon' },
  winter: { lines: ['It snowed in the night. Nobody has driven anywhere yet.', 'Snow is slippery, so leave room to stop. The store up in Okuyama has the tyres for it, and Daigo has a plough blade at the back of the garage. The hall pays for cleared roads. Under a sheet behind that, there is a sweet potato oven.', 'Yuzu are ripe. Tomatoes will grow, slowly, and fetch a silly price.'], news: 'Slippery roads. Okuyama has winter tyres, Daigo a plough blade and a sweet potato oven' },
};

/** Something anybody might say about it. */
export const TALK: Record<SeasonId, string[]> = {
  spring: ['Have you been under the cherries yet? They will be gone by the end of the week. They always are.', 'Pollen. Do not talk to me about pollen.', 'If you see a bamboo shoot, dig. Tomorrow it will be a bamboo.', 'They are filling the paddies. You can see the whole sky twice.', 'Petals in the gutter, petals in the tea. I am not complaining.'],
  summer: ['Too hot to talk. Good morning.', 'You can hear the cicadas over the truck now. That is something.', 'Have you seen the fireflies? Down by the rice, once it is properly dark.', 'It is not the heat. No, it is the heat.', 'The sunflowers are taller than Kenta. He is taking it badly.'],
  autumn: ['Look at that hill. You would think somebody had painted it.', 'New rice! It does taste different. It does.', 'There are chestnuts up in the woods, if you are quicker than the boar.', 'I swept the leaves this morning. I will sweep them again now.', 'Good sleeping weather. Good eating weather. Good weather.'],
  winter: ['Mind the road by the bridge. It freezes first and thaws last.', 'I have not left the kotatsu since Sunday. This does not count.', 'You leave tracks all the way home, you know. We can tell where you have been.', 'Put a yuzu in the bath. Do not ask why. Just do it.', 'So quiet, with the snow. I heard you coming from the other bay.'],
};
