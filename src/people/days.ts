import type { Doing } from '../player/CharacterModel';
import { by, CAFE_TABLES, inGarden, SHELTER, type SiteId } from '../world/layout';
import type { Hours } from './bonds';
import type { VillagerId } from './cast';

/** Somewhere to be, measured from a building (see `by`) or straight off the map. */
const at = (from: number, to: number, place: SiteId | 'map', x: number, z: number, yaw: number, ...doing: Doing[]): Hours => ({ from, to, ...(place === 'map' ? { x, z, yaw } : by(place, x, z, yaw)), doing });

/** One of the three chairs at either of the café's tables, once there are any. */
const chair = (from: number, to: number, table: 0 | 1, i: number, ...doing: Doing[]): Hours => {
  const a = i * 2.09 + 0.6, [x, z] = CAFE_TABLES[table];
  return { ...at(from, to, 'cafe', x + Math.cos(a) * 0.93, z + Math.sin(a) * 0.93, Math.atan2(-Math.cos(a), -Math.sin(a)), ...doing), needs: 'cafeseats', seat: 0.475 };
};
/** On a bench in the garden by the harbour, looking at the sea. `x` is how far along. */
const bench = (from: number, to: number, x: number, ...doing: Doing[]): Hours => ({ from, to, ...inGarden(x, 3.42), doing, needs: 'seagarden', seat: 0.465 });

/** On the bench in the shelter at West Beach, on the side with the short plank. */
const stop = (from: number, to: number, x: number, ...doing: Doing[]): Hours => ({ ...at(from, to, 'map', SHELTER.x + x * Math.cos(SHELTER.rot) - 0.5 * Math.sin(SHELTER.rot), SHELTER.z - x * Math.sin(SHELTER.rot) - 0.5 * Math.cos(SHELTER.rot), SHELTER.rot, ...doing), needs: 'busstop', seat: 0.495 });

/** Everyone's timetable. Whatever comes first in the list wins. Gaps are spent at their usual spot; people walk between them. */
export const DAYS: Record<VillagerId, { hours: Hours[]; bed?: [number, number] }> = {
  haru: { bed: [22, 5], hours: [at(5, 6.4, 'haru', -5.4, 8.6, 0.1, 'sweep'), at(11, 12.2, 'haru', -9.6, 7.4, 2.6, 'lookOut'), at(16, 17.5, 'shop', -7.77, 5.945, 0.54, 'idle'), chair(17.5, 19, 0, 0, 'drink', 'sit'), bench(19, 20.8, 2.17, 'sit'), at(17.5, 19, 'cafe', 2.4, 8.4, -0.9, 'drink')] },
  hayashi: { bed: [22, 6], hours: [at(6, 7.2, 'shop', -1.853, 7.502, 0.04, 'sweep'), at(20.5, 21.8, 'restaurant', 3.6, 6.8, -0.9, 'drink')] },
  genzo: { bed: [22, 4.5], hours: [{ ...at(0, 24, 'map', 74, 176, 0, 'lookOut', 'stretch'), needs: 'quest:line', firm: true }, at(4.5, 7, 'map', 74, 176, 0, 'lookOut', 'stretch'), at(12, 13, 'map', 62, 141.5, 0.2, 'lookOut', 'drink'), at(18, 21.8, 'restaurant', -3.4, 8.8, 1.4, 'drink')] },
  tomoe: { bed: [21.8, 4.8], hours: [at(4.8, 7.5, 'farm', 2, 17.5, 0.3, 'dig', 'stretch'), at(13, 15, 'farm', -5, 18, 0.4, 'dig', 'lookOut'), chair(18.5, 20.8, 0, 1, 'drink', 'sit'), at(18.5, 20.8, 'cafe', 3.2, 8.4, -1, 'drink')] },
  priest: { bed: [22.5, 5], hours: [at(5, 8, 'shrine', 0.718, 8.902, 0.075, 'sweep'), at(15.5, 17, 'shrine', 1.874, 8.746, -0.125, 'sweep'), bench(17.4, 19.6, 1.33, 'sit')] },
  keeper: { hours: [at(12.8, 14.4, 'lighthouse', -3.4, 7.6, 0.5, 'drink')] },
  mika: { bed: [22.4, 7], hours: [at(16.5, 19.6, 'map', 77.4, 145.6, 0.2, 'write', 'lookOut'), chair(19.6, 22, 1, 0, 'drink', 'write', 'sit'), at(19.6, 22, 'cafe', 1.4, 9.2, -0.6, 'drink', 'write')] },
  ono: { bed: [21.6, 5.6], hours: [stop(12, 18.5, 0.75, 'sit', 'drink'), at(10, 11.4, 'map', -207, 29, -1.5, 'lookOut', 'stretch')] },
  sachiko: { bed: [21.6, 6], hours: [at(6, 7.4, 'cafe', -1.6, 9.4, 0, 'sweep'), at(19.6, 21.2, 'hall', 2.832, 7.799, -0.72, 'idle')] },
  umeda: { bed: [23, 6.4], hours: [at(6.5, 9, 'market', -1.4, 12.4, -2.771, 'write', 'idle'), at(14.5, 16, 'restaurant', 8.4, 7.2, 0.4, 'stretch', 'lookOut')] },
  daigo: { bed: [22.4, 6.6], hours: [chair(12, 13, 0, 1, 'drink', 'sit'), at(12, 13, 'cafe', 4, 9, -0.8, 'drink'), at(18.5, 21.4, 'restaurant', 3.2, 9.2, -1.4, 'drink')] },
  riku: { bed: [22, 6.5], hours: [at(9.5, 10.6, 'home', -6, 12, 0.2, 'write'), bench(17.6, 19.8, -1.33, 'sit', 'drink'), at(17.6, 19.8, 'map', 71.6, 147, 0, 'lookOut', 'drink')] },
  kiyo: { bed: [21, 4.5], hours: [at(5, 9, 'teahouse', -15, 7.4, -3.142, 'dig', 'stretch'), at(14, 16.5, 'teahouse', -7, 6.6, -0.242, 'lookOut', 'drink')] },
  nagi: { bed: [23, 6], hours: [at(16.5, 18, 'boatyard', 0, 9.5, -0.042, 'lookOut', 'stretch'), at(18.5, 21, 'boatyard', 3, 8.6, 0.4, 'drink')] },
  setsu: { bed: [23, 5.5], hours: [at(6, 8, 'onsen', -4.737, 8.807, 0.15, 'sweep')] },
  hoshino: { bed: [6, 13], hours: [at(20, 24, 'observatory', -2, 6, 0.4, 'lookOut', 'write'), at(0, 6, 'observatory', -2, 6, 0.4, 'lookOut', 'write')] },
  kanbe: { bed: [21.5, 5], hours: [at(12, 13.2, 'sawmill', -6.1, 4.7, 0.2, 'drink'), at(18, 20.5, 'sawmill', -8, 4.6, 0.3, 'drink', 'idle')] },
  aoi: { bed: [22.6, 6], hours: [at(12, 13, 'playground', -8, 6.4, 2.071, 'lookOut'), at(17, 19, 'schoolhouse', -0.569, 7.258, -1.071, 'write', 'drink')] },
  kenta: { bed: [20.6, 6.4], hours: [at(8.6, 12, 'school', 3.4, 6.6, 0.171, 'stretch', 'write'), at(16, 18.4, 'whale', 5.657, 4.243, -3.098, 'lookOut', 'wave')] },
};
