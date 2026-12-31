import { dayOfSeason, season, SEASON_DAYS, seasonOf, type SeasonId } from '../world/Season';
import type { State } from './State';

/**
 * Things that happen in one far-off place, on set days, whether or not you turn up.
 * Announced the evening before, so there's time to plan a trip.
 */
export type EventId = 'auction' | 'stars' | 'snow' | 'logs' | 'tea' | 'race';
interface Happening { on: number[]; /** Only at this time of year. */ in?: SeasonId; place: 'fishhall' | 'observatory' | 'upstore' | 'sawmill' | 'teahouse' | 'shop'; /** What follows it in the notebook. */ when: string;
  /** Its stamp, what it's called there and on the day, and what it's about. */
  stamp: string; name: string; title: string; about: string;
  /** Said the evening before, on the radio as well with a word of advice, and again in the morning if there's something to do by day. */
  eve: string; hint: string; morning?: string }
export const EVENTS: Record<EventId, Happening> = {
  auction: { on: [2, 5], place: 'fishhall', when: 'from five until eight in the morning', stamp: '魚', name: 'Fish auction', title: 'The fish auction', about: 'Sell what you have caught, or bid for what they have. There is always one very large tuna.',
    eve: 'Fish auction in Hamasaki at dawn tomorrow', hint: 'Bring fish, or bring money' },
  stars: { on: [4], place: 'observatory', when: 'from half past seven, until late', stamp: '星', name: 'Meteor shower', title: 'tonight', about: 'There are chairs to lie back in. If you have benches on the truck, people will want a lift home.',
    eve: 'tomorrow night, best from the observatory', hint: 'Bring something warm to wear', morning: 'are tonight. Everybody will be up at the observatory' },
  snow: { on: [3], in: 'winter', place: 'upstore', when: 'all day, and lit from half past six', stamp: '灯', name: 'Snow lantern night', title: 'The snow lanterns', about: 'Make lanterns out of snow, then help to light the whole street. Bring candles if you can, and something to eat.',
    eve: 'Okuyama lights its street with snow lanterns tomorrow night', hint: 'They need help making them during the day, and candles', morning: 'The snow lanterns are tonight, up in Okuyama. They need help making them today' },
  logs: { on: [3], in: 'autumn', place: 'sawmill', when: 'from seven in the morning until six', stamp: '杉', name: 'Log hauling day', title: 'The log haul', about: 'The cedars are coming down off the hill, and Kanbe needs a truck to move them. Bring yours with the bed empty. The crew would like some lunch, too.',
    eve: 'Kanbe is bringing the cedars down tomorrow, and he needs a truck', hint: 'Go up with an empty bed, and take the bends slowly', morning: 'The cedars are coming down today, above Kanbe\'s sawmill. There are twelve logs to move' },
  tea: { on: [1, 2], in: 'summer', place: 'teahouse', when: 'from six in the morning until noon', stamp: '茶', name: 'Tea picking', title: 'The tea harvest', about: 'The whole hill is picked in two mornings. Collect the baskets along the lane, and get them to Kiyo while the leaves are still cool. Come with an empty bed.',
    eve: 'They are picking the tea hills tomorrow, and somebody needs to fetch the baskets', hint: 'Before noon, with an empty bed', morning: 'They are picking the tea hills this morning. There are seven baskets to bring in before noon' },
  race: { on: [2], in: 'summer', place: 'shop', when: 'from two in the afternoon until six', stamp: '泥', name: 'Mud race', title: 'The mud race', about: 'One lap of the island by the dirt roads, starting and finishing in Minato. Anything with wheels can enter. The first three home are paid.',
    eve: 'The mud race is tomorrow afternoon, starting on Minato\'s main street', hint: 'From two o\'clock. Mud tyres help, and so does an empty bed', morning: 'It rained all night, so the mud race is on. It starts in Minato, any time from two until six' },
};
/** When each is going on. The stars go past midnight. */
export const BELL = 5, HAMMER = 8, DARK = 19.5, LATE = 2.5, DUSK = 18.5;
/** Every season has its own, and they really do come back every year. */
export const SHOWERS: Record<SeasonId, { name: string; about: string; tint: string }> = {
  spring: { name: 'The Lyrids', about: 'There aren\'t many, but they\'re quick, and some leave a trail that lasts a few seconds', tint: '#dff2ff' },
  summer: { name: 'The Perseids', about: 'The famous ones. There are lots of them, and it\'s warm enough to stay out', tint: '#fff3d8' },
  autumn: { name: 'The Orionids', about: 'These are dust from Halley\'s comet, which comes back in 2061', tint: '#d8fbe9' },
  winter: { name: 'The Geminids', about: 'The best of the year. They\'re slow and bright, but it\'s a very cold night, so wrap up', tint: '#ffe9c4' },
};

const count = (s: State, days: number) => s.s.day + (s.s.shift ?? 0) + days;
/** Is it on today, or in so many days? */
export const falls = (id: EventId, s: State, days = 0) => { const { on, in: when } = EVENTS[id], day = count(s, days); return on.includes(dayOfSeason(day)) && (!when || (season.held ?? seasonOf(day)) === when); };
export const daysTo = (id: EventId, s: State) => { for (let n = 0; n < SEASON_DAYS * 4; n++) if (falls(id, s, n)) return n; return Infinity; };
/** The day of this season's, gone or still to come. */
export const dayOf = (id: EventId, s: State) => s.s.day + EVENTS[id].on[0] - dayOfSeason(count(s, 0));
/** The stars are called something different every season. */
const named = (id: EventId, text: string) => (id === 'stars' ? `${SHOWERS[season.id].name} ${text}` : text);
export const titleOf = (id: EventId) => named(id, EVENTS[id].title), eveOf = (id: EventId) => named(id, EVENTS[id].eve), morningOf = (id: EventId) => (EVENTS[id].morning ? named(id, EVENTS[id].morning!) : null);
export const eventIds = Object.keys(EVENTS) as EventId[];
