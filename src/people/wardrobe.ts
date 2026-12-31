import type { Look } from '../player/rig';
import { YOU } from './cast';

export type Tailor = 'shop' | 'farm' | 'fishhall' | 'garage' | 'station';
export interface Outfit {
  id: string; name: string; note: string;
  /** Where it's sold, and for how much. Without these it was yours to begin with. */
  at?: Tailor; where?: string; cost?: number;
  /** One, or the same cut in several colours. The first word of a wear's id is always the outfit's. */
  wears: { id: string; name: string; look: Look; /** What it looks like on a hanger: the cloth, and what sets it off. */ hung: [string, string] }[];
}

const on = (l: Partial<Look>): Look => ({ ...YOU, hands: 'loose', ...l });
const winter = (id: string, name: string, coat: string, trim: string, bottoms: string, hat: string): Outfit['wears'][0] =>
  ({ id, name, hung: [coat, trim], look: on({ layer: 'puffer', layerColor: coat, layerTrim: trim, sleeves: 'long', top: '#e9e2d0', outfit: 'trousers', cut: 'straight', bottoms, hat: 'beanie', hatColor: hat, boots: false, shoes: '#6b4730' }) });
const one = (id: string, hung: [string, string], look: Look): Outfit['wears'] => [{ id, name: '', hung, look }];

/**
 * Everything you can wear, a whole outfit at a time: each is one sculpted body. After changing a look run
 * `npm run people -- fit-<wear>`, and draw its picture for the wardrobe again (see tools/people/look.ts).
 */
export const WARDROBE: Outfit[] = [
  { id: 'today', name: 'Overalls', note: 'What you arrived in, with your cap from Tokyo', wears: one('today', ['#6e4630', '#f3f0ea'], YOU) },
  { id: 'evening', name: "Grandpa's hanten", note: 'Padded, and older than you. It was on the hook by the door', wears: one('evening', ['#34466b', '#1d2230'], on({ hat: 'none', layer: 'hanten', layerColor: '#34466b', layerTrim: '#1d2230', sleeves: 'long', top: '#e9e2d0', outfit: 'trousers', cut: 'wide', bottoms: '#6b6259', shoes: '#7a5638' })) },
  { id: 'winter', name: 'Winter jacket', note: 'Keeps you warm, so you can walk at full speed in snow', at: 'shop', where: 'the Minato shop', cost: 1800, wears: [winter('winter-red', 'Red', '#8f3226', '#2b2a2e', '#39465c', '#e2d3b0'), winter('winter-navy', 'Navy', '#2d3f5e', '#c98a2e', '#5b5148', '#c98a2e'), winter('winter-moss', 'Moss', '#5f6b42', '#33301f', '#6e4630', '#a8432f')] },
  { id: 'summer', name: 'Summer shirt and shorts', note: 'Cool enough for the middle of summer', at: 'shop', where: 'the Minato shop', cost: 800, wears: one('summer', ['#7fa9a3', '#c9b48a'], on({ hat: 'none', top: '#7fa9a3', sleeves: 'short', outfit: 'trousers', cut: 'shorts', bottoms: '#c9b48a', shoes: '#f0eadc' })) },
  { id: 'farm', name: 'Field clothes', note: 'A check shirt, a towel and a proper straw hat', at: 'farm', where: "Tomoe's farm", cost: 900, wears: one('farm', ['#6f8aa6', '#d9b469'], on({ hat: 'straw', hatColor: '#d9b469', accent: '#a8402f', top: '#6f8aa6', pattern: 'check', sleeves: 'long', outfit: 'trousers', cut: 'straight', bottoms: '#4c4a44', boots: true, shoes: '#3c5247', towel: '#9db7c0' })) },
  { id: 'rain', name: 'Raincoat and boots', note: 'Waterproof, and bright enough to be seen from the lighthouse', at: 'fishhall', where: 'Hamasaki market', cost: 1400, wears: one('rain', ['#e0a92e', '#4a3a22'], on({ hat: 'none', layer: 'raincoat', layerColor: '#e0a92e', layerTrim: '#4a3a22', sleeves: 'long', outfit: 'trousers', cut: 'straight', bottoms: '#3d4657', boots: true, shoes: '#2f4a3c' })) },
  { id: 'workshop', name: 'Boiler suit', note: "Worn the way Daigo wears it, which is halfway", at: 'garage', where: 'Daigo Motors', cost: 1100, wears: one('workshop', ['#3f5a78', '#f3f0ea'], on({ hat: 'band', hatColor: '#f1ece0', layer: 'tied', outfit: 'trousers', bottoms: '#3f5a78', shoes: '#3a322c' })) },
  { id: 'town', name: 'Denim jacket', note: 'With a striped shirt. The smartest thing you\'ve got', at: 'station', where: 'Nogawa roadside station', cost: 1600, wears: one('town', ['#5d7a9a', '#4a6484'], on({ hatColor: '#2f3d4f', peak: '#2f3d4f', layer: 'jacket', layerColor: '#5d7a9a', layerTrim: '#4a6484', sleeves: 'long', pattern: 'stripe', outfit: 'trousers', cut: 'straight', bottoms: '#2f2d2f', shoes: '#f0eadc' })) },
];
export const YOURS = ['today', 'evening'];
export const WEARS = WARDROBE.flatMap((o) => o.wears);
export const outfitOf = (wear: string) => WARDROBE.find((o) => o.wears.some((w) => w.id === wear));
/** The sculpted body for something you're wearing. */
export const bodyFor = (wear: string) => (wear === 'today' ? 'you' : `fit-${wear}`);

