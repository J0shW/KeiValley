import type { Doing } from '../player/CharacterModel';
import type { Hours } from './bonds';
import type { VillagerId } from './cast';

const at = (from: number, to: number, x: number, z: number, yaw: number, ...doing: Doing[]): Hours => ({ from, to, x, z, yaw, doing });

/** Everyone's timetable. Gaps are spent at their usual spot; people walk between them. */
export const DAYS: Record<VillagerId, { hours: Hours[]; bed?: [number, number] }> = {
  haru: { bed: [22, 5], hours: [at(5, 6.4, 84.6, 116.6, 0.1, 'sweep'), at(11, 12.2, 80.4, 115.4, 2.6, 'lookOut'), at(16, 17.5, 98.6, 120.4, 0.6, 'idle'), at(17.5, 19, 30.4, 116.4, -0.9, 'drink')] },
  hayashi: { bed: [22, 6], hours: [at(6, 7.2, 104.6, 121.6, 0.1, 'sweep'), at(20.5, 21.8, 99.2, 143, -0.9, 'drink')] },
  genzo: { bed: [22, 4.5], hours: [at(4.5, 7, 74, 176, 0, 'lookOut', 'stretch'), at(12, 13, 62, 141.5, 0.2, 'lookOut', 'drink'), at(18, 21.8, 92.2, 145, 1.4, 'drink')] },
  tomoe: { bed: [21.8, 4.8], hours: [at(4.8, 7.5, -56, 47.5, 0.3, 'dig', 'stretch'), at(13, 15, -63, 48, 0.4, 'dig', 'lookOut'), at(18.5, 20.8, 31.2, 116.4, -1, 'drink')] },
  priest: { bed: [22.5, 5], hours: [at(5, 8, 133, 69.4, -0.6, 'sweep'), at(15.5, 17, 134, 70, -0.8, 'sweep')] },
  keeper: { hours: [at(12.8, 14.4, 22.4, 117, 0.4, 'drink')] },
  mika: { bed: [22.4, 7], hours: [at(16.5, 19.6, 77.4, 145.6, 0.2, 'write', 'lookOut'), at(19.6, 22, 29.4, 117.2, -0.6, 'drink', 'write')] },
  ono: { bed: [21.6, 5.6], hours: [at(10, 11.4, -207, 29, -1.5, 'lookOut', 'stretch')] },
  sachiko: { bed: [21.6, 6], hours: [at(6, 7.4, 26.4, 117.4, 0, 'sweep'), at(19.6, 21.2, 8.2, 119, -0.8, 'idle')] },
  umeda: { bed: [23, 6.4], hours: [at(6.5, 9, 44.4, 141.4, -1.2, 'write', 'idle'), at(14.5, 16, 104, 143.4, 0.4, 'stretch', 'lookOut')] },
  daigo: { bed: [22.4, 6.6], hours: [at(12, 13, 32, 117, -0.8, 'drink'), at(18.5, 21.4, 98.8, 145.4, -1.4, 'drink')] },
  riku: { bed: [22, 6.5], hours: [at(9.5, 10.6, 60, 119, 0.2, 'write'), at(17.6, 19.8, 71.6, 147, 0, 'lookOut', 'drink')] },
  kiyo: { bed: [21, 4.5], hours: [at(5, 9, -30, -343.4, 0, 'dig', 'stretch'), at(14, 16.5, -38, -342.6, 2.9, 'lookOut', 'drink')] },
  nagi: { bed: [23, 6], hours: [at(16.5, 18, 92, -338.5, 3.1, 'lookOut', 'stretch'), at(18.5, 21, 171, -278.6, 0, 'drink')] },
  setsu: { bed: [23, 5.5], hours: [at(6, 8, 172, -277, 0, 'sweep')] },
  hoshino: { bed: [6, 13], hours: [at(20, 24, 238, -188, 0.4, 'lookOut', 'write'), at(0, 6, 238, -188, 0.4, 'lookOut', 'write')] },
  kanbe: { bed: [21.5, 5], hours: [at(12, 13.2, 325, -226, 2.4, 'drink'), at(18, 20.5, 181, -276.8, 0, 'drink', 'idle')] },
  aoi: { bed: [22.6, 6], hours: [at(12, 13, 319.6, 24, 0.5, 'lookOut'), at(17, 19, 291, 16, 0.3, 'write', 'drink')] },
  kenta: { bed: [20.6, 6.4], hours: [at(8.6, 12, 323.4, 9.4, -1.4, 'stretch', 'write'), at(16, 18.4, 291, -338, 2.4, 'lookOut', 'wave')] },
};
