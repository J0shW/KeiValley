import { ENGINE } from '../vehicle/Engine';
import { TOYS } from './specials';
import { HANDLING } from '../vehicle/Truck';

export interface Upgrade { id: string; name: string; note: string; cost: number }
/** Things that change how the truck works, and that Daigo can do himself. The rest are made elsewhere: see `SPECIALS`. */
export const UPGRADES: Upgrade[] = [
  { id: 'camp', name: 'Camping set', note: 'A tent, a sleeping bag and a stove, on a rack over the cab. The bed stays free. Park anywhere, find some flat ground, and wake up there', cost: 1600 },
  { id: 'tyres', name: 'Mud tyres', note: 'Deep, chunky tread. Dirt roads after rain hardly slow you down, and you go where you point', cost: 2400 },
  { id: 'plough', name: 'Snow plough', note: 'Goes on by itself when it snows. The hall pays for every road you clear', cost: 4800 },
  { id: 'icebed', name: 'Ice tray and straw quilts', note: 'Goes on in summer. Haul ice from the old ice house in the north before it melts', cost: 3800 },
  { id: 'oven', name: 'Sweet potato oven', note: 'Goes on in winter. Play the song and drive at walking pace, and people come out to buy', cost: 5600 },
  { id: 'benches', name: 'Folding benches', note: 'Goes on in spring, and on meteor nights. Drive gently, or your passengers will get off', cost: 3200 },
  { id: 'removal', name: 'Removal quilts and rails', note: 'Goes on in autumn, for moving families and their furniture into the empty houses', cost: 4400 },
  { id: 'tipper', name: 'Tipping bed', note: 'Haul earth from Iwata\'s yard, over the bridge. Stop where it\'s wanted, and tip it out', cost: 5800 },
  { id: 'springs', name: 'New springs', note: 'Soaks up rough roads. The load stays calmer', cost: 2800 },
  { id: 'brakes', name: 'Fresh brakes', note: 'Stops a good deal shorter', cost: 1800 },
  { id: 'engine', name: 'Engine rebuild', note: 'Pulls harder uphill and runs a little faster', cost: 6500 },
  { id: 'bag', name: 'Canvas satchel', note: 'Your bag holds twice as much', cost: 1500 },
];

/** What can come off again, and what of that is in the bed or over it. The rest is bolted in for good. */
export const REMOVABLE = ['boards', 'net', 'tipper', 'icebed', 'oven', 'benches', 'removal', 'plough', 'spots', 'camp', 'tyres', 'winter'];
export const BED_PARTS = ['boards', 'net', 'tipper', 'icebed', 'oven', 'benches', 'removal'];
/** When the ones that come and go do. */
export const WHEN: Record<string, string> = { plough: 'winter', oven: 'winter', icebed: 'summer', removal: 'autumn', benches: 'spring' };

export type Slot = 'paint' | 'side' | 'extra';
export interface Cosmetic { id: string; name: string; note: string; slot: Slot; color?: string; cost?: number; from?: string }
export const COSMETICS: Cosmetic[] = [
  { id: 'paint-white', name: 'Farm white', note: 'The original', slot: 'paint', color: '#eceae2', cost: 300 },
  { id: 'paint-sky', name: 'Harbour blue', note: 'Paint', slot: 'paint', color: '#7fa9bf', cost: 900 },
  { id: 'paint-moss', name: 'Moss green', note: 'Paint', slot: 'paint', color: '#7c8f62', cost: 900 },
  { id: 'paint-cream', name: 'Café cream', note: 'Paint', slot: 'paint', color: '#e8d6a8', cost: 900 },
  { id: 'paint-brick', name: 'Shrine red', note: 'Paint', slot: 'paint', color: '#b2503d', cost: 1100 },
  { id: 'bodywork', name: 'Body repair', note: 'Cuts out the rust. You can take it off again if you miss it', slot: 'extra', cost: 3800 },
  { id: 'rack', name: 'Roof rack', note: 'With a spare tyre and a rolled tarp', slot: 'extra', cost: 1400 },
  { id: 'covers', name: 'Woven seat covers', note: 'A bit scratchy in summer', slot: 'extra', cost: 700 },
  { id: 'lucky-cat', name: 'Lucky cat', note: 'Waves from the dashboard', slot: 'extra', from: 'Haru' },
  { id: 'fox-bell', name: 'Fox bell', note: 'Very old, with toothmarks', slot: 'extra', from: 'the fox on the pass' },
  { id: 'mirrors', name: 'Chrome mirrors', note: 'Off a nicer truck, on the mainland', slot: 'extra', from: 'Daigo' },
  { id: 'bed-lanterns', name: 'Festival lanterns', note: 'Strung across the guard frame', slot: 'extra', from: 'Father Asahi' },
  { id: 'cab-stars', name: 'Stars on the ceiling', note: 'They glow after dark, in the right places for the real stars', slot: 'extra', from: 'Dr. Hoshino' },
  { id: 'star-stone', name: 'A piece of one', note: 'Small, black, and very heavy for its size', slot: 'extra', from: 'Dr. Hoshino' },
  { id: 'snow-light', name: 'A snow lantern that keeps', note: 'Glass, and it glows a little after dark', slot: 'extra', from: 'Mrs. Sugi' },
  { id: 'cedar-bed', name: 'Cedar boards for the bed', note: 'Cut from the big one you brought down together', slot: 'extra', from: 'Kanbe' },
  { id: 'tea-tin', name: 'A tin of the new tea', note: 'From the year you gave it its name', slot: 'extra', from: 'Kiyo' },
  { id: 'race-plate', name: 'Number six', note: 'A painted board for each door, from the mud race', slot: 'extra', from: 'Mr. Shimizu' },
  { id: 'race-cup', name: 'The mud cup', note: 'It\'s brass, and about as big as an egg cup', slot: 'extra', from: 'winning the mud race' },
  ...TOYS.map((t): Cosmetic => ({ ...t, slot: 'extra', from: 'the machine outside the convenience store' })),
  { id: 'sticker-wave', name: 'Wave stripe', note: 'Leftover boat paint', slot: 'side', from: 'Genzo' },
  { id: 'sticker-sakura', name: 'Cherry blossoms', note: 'Painted by hand', slot: 'side', from: 'Mika' },
  { id: 'sticker-stamps', name: 'Stamped all over', note: 'A label from every place in the stamp book, down both sides', slot: 'side', from: 'Grandpa\'s stamp book' },
];

export const HOME: Upgrade[] = [
  { id: 'shelves', name: 'Storage shelves', note: 'Room for 120 more at home', cost: 1200 },
  { id: 'beds', name: 'Four more garden beds', note: 'The far end of the plot, dug over', cost: 1500 },
  { id: 'furniture', name: 'Garden table and parasol', note: 'Somewhere to sit and look at the truck', cost: 1100 },
  { id: 'sprinkler', name: 'Garden sprinkler', note: 'Waters every bed, every morning', cost: 2800 },
  { id: 'greenhouse', name: 'Greenhouse cover', note: 'Everything is ready a day sooner', cost: 5800 },
];

const stock = structuredClone(HANDLING), worn = ENGINE.condition;
/** Rebuild the handling from stock plus whatever has been fitted. */
export function tune(fitted: string[]) {
  const has = (id: string) => fitted.includes(id), H = structuredClone(stock);
  if (has('tyres')) for (const k of ['gravel', 'grass', 'sand', 'mud'] as const) { H.surfaces[k].grip += 0.17; H.surfaces[k].drag *= 0.6; }
  if (has('springs')) { for (const s of Object.values(H.surfaces)) s.rough *= 0.4; H.suspension.damping *= 1.2; }
  if (has('brakes')) H.braking *= 1.28;
  ENGINE.condition = worn * (has('engine') ? 1.2 : 1);
  if (has('engine')) H.maxSpeed *= 1.12;
  Object.assign(HANDLING, H);
}
