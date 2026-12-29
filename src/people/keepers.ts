import type { Look } from '../player/rig';
import { CROWD } from './crowd';

const like = (body: string, look: Partial<Look>): { look: Look } => ({ look: { ...CROWD[body].look, ...look } });
/** Whoever stands behind the counters. Built like people you might pass, and dressed for work. */
export const KEEPERS: Record<string, { look: Look }> = {
  's-depot': like('p-builder', { layerColor: '#a2402c', layerTrim: '#e9e4d0', top: '#d8d2c2', hat: 'cap', hatColor: '#a2402c', towel: null }),
  's-pit': like('p-builder', { layerColor: '#4f6a4a', layerTrim: '#3c5238', top: '#d9c9a4', hat: 'cap', hatColor: '#4f6a4a' }),
  's-kiln': like('p-mother', { outfit: 'trousers', longSkirt: false, hair: '#6f665e', hairStyle: 'bun', age: 0.6, top: '#8f4a34', layer: 'vest', layerColor: '#5b6b72', layerTrim: '#46545a', bottoms: '#4a4a44', towel: '#efe9da', wears: [] }),
  's-station': like('p-mother', { outfit: 'trousers', longSkirt: false, top: '#efe9da', layer: 'vest', layerColor: '#3f6b46', layerTrim: '#2f5236', hairStyle: 'bun', wears: [] }),
  's-fishhall': like('p-fisher', { hat: 'band', hatColor: '#f0ede2', beard: undefined, hair: '#1f1b19', age: 0.4, accent: '#245a78', bottoms: '#2f6b8c' }),
  's-auction': like('p-gramps', { hat: 'cap', hatColor: '#e9e4d0', hair: '#8d877d', beard: undefined, age: 0.7, top: '#e4ddca', layer: 'vest', layerColor: '#a83a2e', layerTrim: '#f0e6cf', bottoms: '#33434f' }),
  's-upstore': like('p-gramps', { hat: 'none', top: '#8a7f9a', layerColor: '#4a4238', layerTrim: '#3a332b', bottoms: '#5a5348', beard: '#d8d4cc' }),
  's-grocer': like('p-grocer', { top: '#c9d2bd', accent: '#7a3b2c', hatColor: '#3f6b46', age: 0.35 }),
  's-konbini': like('p-beanie', { hat: 'none', hairStyle: 'short', hair: '#241d1b', skin: '#ecc6a6', top: '#f1ece0', layer: 'vest', layerColor: '#2f7d5c', layerTrim: '#d9782f', bottoms: '#3a3f47' }),
  's-petrol': like('p-fisher', { hat: 'cap', hatColor: '#d9562f', beard: undefined, hair: '#4a4038', age: 0.55, top: '#e9e4d0', accent: '#2f6b8c', bottoms: '#2f4a5c' }),
};
