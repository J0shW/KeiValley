import { dayOfSeason, season, type SeasonId } from '../world/Season';
import type { State } from './State';

/**
 * Things that happen in one far-off place, on set days, whether or not you turn up.
 * Announced the evening before, so there's time to plan a trip.
 */
export type EventId = 'auction' | 'stars';
interface Happening { on: number[]; place: 'fishhall' | 'observatory'; /** What follows it in the notebook. */ when: string }
export const EVENTS: Record<EventId, Happening> = {
  auction: { on: [2, 5], place: 'fishhall', when: 'from five until eight in the morning' },
  stars: { on: [4], place: 'observatory', when: 'from half past seven, until late' },
};
/** When each is going on. The stars go past midnight. */
export const BELL = 5, HAMMER = 8, DARK = 19.5, LATE = 2.5;
/** Every season has its own, and they really do come back every year. */
export const SHOWERS: Record<SeasonId, { name: string; about: string; tint: string }> = {
  spring: { name: 'The Lyrids', about: 'Not many, but quick, and some of them leave a line behind that you can still see when you have stopped pointing', tint: '#dff2ff' },
  summer: { name: 'The Perseids', about: 'The famous ones. Warm enough to stay out for, and more than anybody can count', tint: '#fff3d8' },
  autumn: { name: 'The Orionids', about: 'Crumbs off Halley\'s comet, which will not be back itself until 2061', tint: '#d8fbe9' },
  winter: { name: 'The Geminids', about: 'The best of the year, on the coldest night of it. Slow, bright, and in no hurry', tint: '#ffe9c4' },
};

const at = (s: State, days: number) => dayOfSeason(s.s.day + (s.s.shift ?? 0) + days);
/** Is it on today, or in so many days? */
export const falls = (id: EventId, s: State, days = 0) => EVENTS[id].on.includes(at(s, days));
export const daysTo = (id: EventId, s: State) => { for (let n = 0; ; n++) if (falls(id, s, n)) return n; };
export const titleOf = (id: EventId) => (id === 'auction' ? 'The fish auction' : `${SHOWERS[season.id].name} tonight`);
