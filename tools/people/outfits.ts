import { YOU } from '../../src/people/cast';
import type { Look } from '../../src/player/rig';

/** Clothes on trial for the player: drawn on the bench, not in the game. */
const on = (l: Partial<Look>): Look => ({ ...YOU, hands: 'loose', ...l });
const COAT: Partial<Look> = { layer: 'puffer', sleeves: 'long', outfit: 'trousers', cut: 'straight', hat: 'beanie', boots: false };
export const OUTFITS: Record<string, Look> = {
  'fit-winter': on({ ...COAT, layerColor: '#8f3226', layerTrim: '#2b2a2e', top: '#e9e2d0', bottoms: '#39465c', hatColor: '#e2d3b0', shoes: '#6b4730' }),
  'fit-winter-navy': on({ ...COAT, layerColor: '#2d3f5e', layerTrim: '#c98a2e', top: '#e9e2d0', bottoms: '#5b5148', hatColor: '#c98a2e', shoes: '#6b4730' }),
  'fit-winter-moss': on({ ...COAT, layerColor: '#5f6b42', layerTrim: '#33301f', top: '#e9e2d0', bottoms: '#6e4630', hatColor: '#a8432f', shoes: '#6b4730' }),
  'fit-today': on({ hands: 'pockets' }),
  'fit-rain': on({ layer: 'raincoat', layerColor: '#e0a92e', layerTrim: '#4a3a22', sleeves: 'long', outfit: 'trousers', cut: 'straight', bottoms: '#3d4657', hat: 'none', boots: true, shoes: '#2f4a3c' }),
  'fit-farm': on({ hat: 'straw', hatColor: '#d9b469', accent: '#a8402f', top: '#6f8aa6', pattern: 'check', sleeves: 'long', outfit: 'trousers', cut: 'straight', bottoms: '#4c4a44', boots: true, shoes: '#3c5247', towel: '#9db7c0' }),
  'fit-summer': on({ hat: 'none', top: '#7fa9a3', sleeves: 'short', outfit: 'trousers', cut: 'shorts', bottoms: '#c9b48a', shoes: '#f0eadc', socks: ['#f1eee6', '#f1eee6'] }),
  'fit-workshop': on({ hat: 'band', hatColor: '#f1ece0', top: '#f3f0ea', sleeves: 'elbow', outfit: 'trousers', layer: 'tied', bottoms: '#3f5a78', boots: false, shoes: '#3a322c' }),
  'fit-town': on({ hat: 'ballcap', hatColor: '#2f3d4f', peak: '#2f3d4f', layer: 'jacket', layerColor: '#5d7a9a', layerTrim: '#4a6484', sleeves: 'long', top: '#f3f0ea', pattern: 'stripe', outfit: 'trousers', cut: 'straight', bottoms: '#2f2d2f', shoes: '#f0eadc' }),
  'fit-evening': on({ hat: 'none', layer: 'hanten', layerColor: '#34466b', layerTrim: '#1d2230', sleeves: 'long', top: '#e9e2d0', outfit: 'trousers', cut: 'wide', bottoms: '#6b6259', shoes: '#7a5638' }),
};
