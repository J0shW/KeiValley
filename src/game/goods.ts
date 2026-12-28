import type { CargoKind } from '../cargo/CrateModels';

/**
 * Everything that can be grown, caught or picked. Loose goods live in your bag; packed into a
 * box they become real cargo you carry, stack and drive around.
 */
export type CropId = 'tomato' | 'cucumber' | 'eggplant' | 'carrot' | 'daikon' | 'negi';
export type FishId = 'mackerel' | 'seabream' | 'sardine' | 'squid' | 'trout' | 'yellowtail';
export type WildId = 'mushroom' | 'loquat' | 'flower' | 'shell' | 'herb' | 'shoot' | 'chestnut' | 'persimmon' | 'yuzu';
export type GoodId = CropId | FishId | WildId;

export interface Good {
  name: string;
  many: string;
  color: string;
  /** Yen for one, sold loose. */
  value: number;
  group: 'veg' | 'fish' | 'wild';
  /** How many fill a box. Goods without this stay in the bag. */
  box?: number;
}

export const GOODS: Record<GoodId, Good> = {
  tomato: { name: 'tomato', many: 'tomatoes', color: '#d8452f', value: 80, group: 'veg', box: 6 },
  cucumber: { name: 'cucumber', many: 'cucumbers', color: '#5d8f3c', value: 60, group: 'veg', box: 6 },
  eggplant: { name: 'aubergine', many: 'aubergines', color: '#5a3a6e', value: 85, group: 'veg', box: 6 },
  carrot: { name: 'carrot', many: 'carrots', color: '#e2812f', value: 75, group: 'veg', box: 6 },
  daikon: { name: 'daikon', many: 'daikon', color: '#efeee2', value: 120, group: 'veg', box: 4 },
  negi: { name: 'green onion', many: 'green onions', color: '#8db25a', value: 55, group: 'veg', box: 6 },
  mackerel: { name: 'mackerel', many: 'mackerel', color: '#4f7d92', value: 155, group: 'fish', box: 3 },
  seabream: { name: 'sea bream', many: 'sea bream', color: '#e08a7d', value: 280, group: 'fish', box: 2 },
  sardine: { name: 'sardine', many: 'sardines', color: '#93a9b4', value: 90, group: 'fish', box: 5 },
  squid: { name: 'squid', many: 'squid', color: '#ead3c6', value: 205, group: 'fish', box: 3 },
  trout: { name: 'trout', many: 'trout', color: '#a58a5c', value: 210, group: 'fish', box: 3 },
  yellowtail: { name: 'yellowtail', many: 'yellowtail', color: '#5f7f86', value: 460, group: 'fish', box: 2 },
  mushroom: { name: 'mushroom', many: 'mushrooms', color: '#a8794c', value: 85, group: 'wild', box: 5 },
  loquat: { name: 'loquat', many: 'loquats', color: '#efa73a', value: 70, group: 'wild', box: 6 },
  flower: { name: 'wildflower', many: 'wildflowers', color: '#7c86cf', value: 60, group: 'wild', box: 5 },
  herb: { name: 'wild herb', many: 'wild herbs', color: '#6fa05a', value: 55, group: 'wild', box: 5 },
  shoot: { name: 'bamboo shoot', many: 'bamboo shoots', color: '#b08a54', value: 95, group: 'wild', box: 4 },
  chestnut: { name: 'chestnut', many: 'chestnuts', color: '#6b3a1f', value: 60, group: 'wild', box: 8 },
  persimmon: { name: 'persimmon', many: 'persimmons', color: '#e0762a', value: 80, group: 'wild', box: 6 },
  yuzu: { name: 'yuzu', many: 'yuzu', color: '#ecc632', value: 90, group: 'wild', box: 6 },
  shell: { name: 'shell', many: 'shells', color: '#f0d3bd', value: 65, group: 'wild' },
};
export const goodIds = Object.keys(GOODS) as GoodId[];
export const isGood = (kind: string): kind is GoodId => kind in GOODS;
/** What a full box fetches. Boxes are worth a little more than the same goods loose. */
export const boxValue = (kind: CargoKind) => (isGood(kind) ? Math.round((GOODS[kind].value * (GOODS[kind].box ?? 0) * 1.15) / 10) * 10 : 0);

/** Hours of growing in a crop's day. One good watering lasts two. */
export const GROWING = 9;
export interface Crop { seed: number; days: number; yield: number }
export const CROPS: Record<CropId, Crop> = {
  negi: { seed: 30, days: 2, yield: 3 },
  cucumber: { seed: 40, days: 2, yield: 3 },
  tomato: { seed: 50, days: 3, yield: 4 },
  carrot: { seed: 45, days: 3, yield: 4 },
  eggplant: { seed: 60, days: 3, yield: 4 },
  daikon: { seed: 70, days: 4, yield: 4 },
};
export const cropIds = Object.keys(CROPS) as CropId[];

export const yen = (n: number) => `¥${Math.round(n).toLocaleString('en-US')}`;
export const count = (n: number, id: GoodId) => `${n} ${n === 1 ? GOODS[id].name : GOODS[id].many}`;
