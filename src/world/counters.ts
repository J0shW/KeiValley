import { CylinderGeometry, SphereGeometry } from 'three';
import type { Kit } from './Kit';
import type { SiteId } from './layout';

/** What's laid out on it. */
type Laid = 'tiles' | 'fish' | 'greens' | 'timber' | 'paint' | 'tea' | 'nets' | 'seeds' | 'sundries';
export interface Counter {
  /** Where it stands on its plot, its front towards +z before turning. */
  x: number; z: number; yaw: number; w: number;
  laid: Laid;
  /** Stripes of the awning, where there's no roof above already. */
  awning?: [string, string];
  /** A window in the wall of the shop itself, which is built along with the shop. */
  window?: boolean;
}
/** How far behind it somebody stands. */
export const BEHIND = 0.7;

/** Set in front of somebody who already stands there. */
const before = (x: number, z: number, yaw: number, w: number, laid: Laid, awning?: Counter['awning']): Counter => ({ x: x + Math.sin(yaw) * BEHIND, z: z + Math.cos(yaw) * BEHIND, yaw, w, laid, awning });

/** Every shop does its business at the front, so nobody has to go indoors to be served. */
export const COUNTERS: Partial<Record<SiteId, Counter>> = {
  shop: before(-2.967, 6.033, -0.06, 1.8, 'sundries'),
  market: before(1.6, 15.5, -0.271, 2.2, 'fish', ['#f3ede0', '#2f6f96']),
  farm: before(5.5, 11, 0.35, 2, 'seeds', ['#f3ede0', '#7d9a4a']),
  teahouse: before(1.6, 7.4, -0.142, 1.9, 'tea', ['#f3ede0', '#4d6b3c']),
  sawmill: before(0, 6.223, -0.056, 2.2, 'timber', ['#e9dcbc', '#6b4f36']),
  boatyard: before(-9.6, -3.6, -2.842, 2, 'nets', ['#f3ede0', '#27506a']),
  station: { x: -2, z: 0.15, yaw: 0, w: 2.3, laid: 'greens' },
  fishhall: { x: 0, z: 4.7, yaw: 0, w: 2.6, laid: 'fish' },
  depot: { x: -2, z: 0.1, yaw: 0, w: 2.2, laid: 'paint', window: true },
  upstore: { x: -2.15, z: 1.85, yaw: 0, w: 1.9, laid: 'sundries' },
  pit: { x: -7.4, z: 2, yaw: 0, w: 1.9, laid: 'tiles', window: true },
  konbini: { x: 3.9, z: -0.15, yaw: 0, w: 2.4, laid: 'sundries', window: true },
  petrol: { x: 2.4, z: -3.4, yaw: 0, w: 2.3, laid: 'paint', window: true },
  grocer: { x: -0.1, z: 3.3, yaw: 0, w: 1.5, laid: 'greens' },
};

const TOP = 0.92, DEEP = 0.56;
/** Whatever is for sale, a till and a bell, on a top that's already there. */
function dress(kit: Kit, c: Counter) {
  LAY[c.laid](kit, c.w);
  const x = c.w / 2 - 0.26;
  kit.box('plain', '#cfc6b0', 0.3, 0.13, 0.28, x, 0.065, -0.08); kit.box('plain', '#4a4f50', 0.26, 0.03, 0.14, x, 0.145, -0.13, { rx: -0.5 });
  kit.geo('metal', '#d9b45a', new SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x - 0.32, 0.012, 0.12); kit.cyl('metal', '#5a4a32', 0.055, 0.055, 0.012, x - 0.32, 0.006, 0.12, { seg: 14 });
}
const LAY: Record<Laid, (kit: Kit, w: number) => void> = {
  fish: (kit, w) => { for (let i = 0; i < 2; i++) { const x = -w / 2 + 0.42 + i * 0.66; kit.box('plain', '#f1efe8', 0.6, 0.1, 0.4, x, 0.05, 0); for (let k = 0; k < 3; k++) kit.geo('plain', ['#7f98a6', '#d98b80', '#5d7f92'][(i + k) % 3], new SphereGeometry(0.05, 8, 5).scale(1, 0.6, 3), x - 0.17 + k * 0.17, 0.12, 0); } },
  tiles: (kit, w) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) kit.box('plain', ['#56616a', '#a2563c', '#4f7f7a'][i], 0.2, 0.03, 0.26, -w / 2 + 0.24 + i * 0.27, 0.02 + k * 0.034, 0, { ry: (k - 1) * 0.07 }); },
  greens: (kit, w) => { for (let i = 0; i < 2; i++) { const x = -w / 2 + 0.3 + i * 0.44; kit.cyl('planks', '#c8a878', 0.19, 0.15, 0.1, x, 0.05, 0, { seg: 12 }); for (let k = 0; k < 5; k++) kit.geo('plain', i ? '#d5472f' : '#6b9a45', new SphereGeometry(0.065, 7, 5), x + Math.cos(k * 1.26) * 0.09, 0.13, Math.sin(k * 1.26) * 0.09); } },
  timber: (kit, w) => { for (let i = 0; i < 4; i++) kit.box('timber', ['#d3ac78', '#8f5f3c', '#dbb888', '#a8744a'][i], 0.09, 0.035, 0.36, -w / 2 + 0.25 + i * 0.15, 0.02, 0.02, { ry: 0.1 * (i - 1.5) }); kit.cyl('plain', '#d9a23a', 0.06, 0.06, 0.05, -w / 2 + 0.95, 0.025, 0, { seg: 12 }); },
  paint: (kit, w) => { for (let i = 0; i < 4; i++) kit.cyl('plain', ['#c7392c', '#3f7fa0', '#efc23a', '#5d8f3c'][i], 0.075, 0.075, 0.17, -w / 2 + 0.22 + i * 0.2, 0.085, i % 2 ? 0.06 : -0.05, { seg: 14 }); kit.box('timber', '#d3ac78', 0.34, 0.035, 0.12, -w / 2 + 1.1, 0.02, 0.05, { ry: 0.3 }); },
  tea: (kit, w) => { for (let i = 0; i < 3; i++) kit.cyl('plain', ['#3f6b46', '#8a3d2c', '#3f6b46'][i], 0.06, 0.06, 0.16, -w / 2 + 0.22 + i * 0.16, 0.08, -0.06, { seg: 14 }); kit.geo('plain', '#5a463a', new SphereGeometry(0.09, 12, 8).scale(1, 0.8, 1), -w / 2 + 0.82, 0.07, 0.02); for (let i = 0; i < 2; i++) kit.geo('plain', '#e8e2d2', new CylinderGeometry(0.035, 0.026, 0.05, 10), -w / 2 + 0.98 + i * 0.1, 0.025, 0.1); },
  nets: (kit, w) => { for (let i = 0; i < 3; i++) kit.geo('plain', ['#e08a3c', '#3f8a7c', '#d9cfb4'][i], new SphereGeometry(0.085, 10, 8), -w / 2 + 0.24 + i * 0.2, 0.08, i % 2 ? 0.08 : -0.03); kit.cyl('plain', '#d8c79c', 0.12, 0.12, 0.09, -w / 2 + 0.88, 0.045, 0, { seg: 14 }); },
  seeds: (kit, w) => { kit.box('planks', '#8f6c4b', 0.8, 0.06, 0.3, -w / 2 + 0.52, 0.03, 0); for (let i = 0; i < 6; i++) kit.box('plain', ['#c7392c', '#6b9a45', '#e0a63c', '#8c4a86', '#d98b4a', '#4d8a55'][i], 0.1, 0.15, 0.02, -w / 2 + 0.2 + i * 0.13, 0.12, 0, { rx: -0.25 }); },
  sundries: (kit, w) => { for (let i = 0; i < 2; i++) { const x = -w / 2 + 0.2 + i * 0.24; kit.cyl('plain', ['#d98b80', '#e0b84a'][i], 0.075, 0.075, 0.17, x, 0.085, 0, { seg: 14 }); kit.cyl('plain', '#c7392c', 0.08, 0.08, 0.03, x, 0.185, 0, { seg: 14 }); } kit.box('plain', '#4d7a8c', 0.26, 0.09, 0.2, -w / 2 + 0.7, 0.045, 0.02, { ry: 0.2 }); },
};

/** A plank counter with a till, a bell and something laid out on it. */
export function counter(kit: Kit, c: Counter) {
  const { w } = c;
  kit.at(c.x, 0, c.z, c.yaw, () => {
    kit.box('planks', '#8a6544', w, TOP - 0.05, 0.06, 0, (TOP - 0.05) / 2, DEEP / 2 - 0.08); for (const s of [-1, 1]) kit.box('planks', '#7a573a', 0.06, TOP - 0.05, DEEP - 0.12, s * (w / 2 - 0.03), (TOP - 0.05) / 2, 0);
    kit.box('timber', '#b98d60', w + 0.12, 0.06, DEEP + 0.06, 0, TOP - 0.03, 0); kit.solid(w + 0.1, TOP, DEEP, 0, TOP / 2, 0);
    kit.at(0, TOP, 0, 0, () => dress(kit, c));
    if (!c.awning) return;
    // Its own bit of shade, high enough at the front to walk up to
    const back = -BEHIND - 0.42, front = 0.62, n = Math.round((w + 0.5) / 0.26), each = (w + 0.5) / n, deep = front - back + 0.3;
    for (const s of [-1, 1]) for (const [z, h] of [[back, 2.18], [DEEP / 2 - 0.1, 2.36]] as const) kit.box('timber', '#75553b', 0.07, h, 0.07, s * (w / 2 + 0.12), h / 2, z, { thin: true });
    for (let i = 0; i < n; i++) { const x = -(w + 0.5) / 2 + each * (i + 0.5); kit.box('plain', c.awning[i % 2], each, 0.035, deep, x, 2.32, (front + back) / 2, { rx: -0.13 }); kit.box('plain', c.awning[i % 2], each, 0.17, 0.02, x, 2.34, front + 0.14); }
  });
}

/**
 * The office behind a serving window, `w` wide and `deep`, set into a wall whose face is at z = 0. The wall itself
 * leaves a gap from the ground to `high` for it; this fills in below and above the opening, and everything seen through it.
 */
export function office(kit: Kit, c: Counter, deep: number, high: number, wall: string, trim: string, mat: 'corrugated' | 'concrete' | 'plaster' = 'corrugated') {
  const { w } = c, sill = 1.02, head = 2.12, half = w / 2, LINING = '#e6dfca';
  kit.box(mat, wall, w, sill - 0.1, 0.12, 0, (sill - 0.1) / 2 + 0.08, -0.06, { solid: true }); kit.box(mat, wall, w, high - head, 0.12, 0, (high + head) / 2, -0.06);
  kit.solid(w, high - sill, 0.12, 0, (high + sill) / 2, -0.06); // served through, not climbed through
  kit.box('plaster', LINING, w, high, 0.04, 0, high / 2, -deep + 0.03); for (const s of [-1, 1]) kit.box('plaster', LINING, 0.04, high, deep - 0.12, s * (half - 0.02), high / 2, -deep / 2 - 0.05);
  kit.box('plaster', '#d9d2be', w, 0.04, deep - 0.12, 0, high - 0.04, -deep / 2 - 0.05);
  // Frame, sill, and the pane slid out of the way
  kit.box('timber', trim, w + 0.16, 0.09, 0.2, 0, head, 0); for (const s of [-1, 1]) kit.box('timber', trim, 0.09, head - sill, 0.2, s * half, (head + sill) / 2, 0);
  kit.box('timber', '#b98d60', w + 0.24, 0.06, 0.62, 0, sill - 0.03, 0.02); for (const s of [-1, 1]) kit.box('timber', trim, 0.06, 0.2, 0.24, s * (half - 0.2), sill - 0.16, 0.13);
  kit.box('glass', '#5d7f8c', w * 0.3, head - sill - 0.08, 0.02, -half + w * 0.15, (head + sill) / 2, -0.07); kit.box('timber', trim, 0.05, head - sill - 0.04, 0.05, -half + w * 0.3, (head + sill) / 2, -0.07);
  kit.at(0, sill, 0.04, 0, () => dress(kit, c));
  // Shelves of tins, a calendar nobody has turned over, a stool and a light
  for (const y of [1.3, 1.78]) { kit.box('planks', '#9b7a56', w * 0.52, 0.04, 0.26, half - w * 0.28, y, -deep + 0.2); for (let i = 0; i < 6; i++) kit.cyl('plain', ['#c7392c', '#3f7fa0', '#efc23a', '#f3efe4', '#5d8f3c', '#7a5a8c'][(i + (y > 1.5 ? 2 : 0)) % 6], 0.075, 0.075, 0.18, half - w * 0.5 + i * w * 0.088, y + 0.11, -deep + 0.2, { seg: 12 }); }
  kit.box('plain', '#f6f1e2', 0.36, 0.5, 0.015, -half + w * 0.3, 1.72, -deep + 0.06); kit.box('plain', trim, 0.36, 0.14, 0.02, -half + w * 0.3, 1.9, -deep + 0.062);
  kit.cyl('plain', '#6d4a3a', 0.18, 0.18, 0.06, 0, 0.64, -BEHIND - 0.1, { seg: 14 }); kit.cyl('metal', '#8b908d', 0.03, 0.14, 0.62, 0, 0.3, -BEHIND - 0.1, { seg: 10 });
  kit.box('glow', '#fff3d6', 0.7, 0.04, 0.12, 0, high - 0.09, -deep / 2); kit.lamp(0, high - 0.35, -deep / 2, 0.6);
}
