import { CylinderGeometry, SphereGeometry } from 'three';
import type { Kit } from './Kit';
import type { SiteId } from './layout';

/** What's laid out on it. */
type Laid = 'fish' | 'greens' | 'timber' | 'paint' | 'tea' | 'nets' | 'seeds' | 'sundries';
export interface Counter {
  /** Where it stands on its plot, its front towards +z before turning. */
  x: number; z: number; yaw: number; w: number;
  laid: Laid;
  /** Stripes of the awning, where there's no roof above already. */
  awning?: [string, string];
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
  depot: { x: -2, z: 1.6, yaw: 0, w: 2.4, laid: 'paint', awning: ['#f3ede0', '#a2402c'] },
  upstore: { x: -2.15, z: 1.85, yaw: 0, w: 1.9, laid: 'sundries' },
  grocer: { x: -0.1, z: 3.3, yaw: 0, w: 1.5, laid: 'greens' },
};

const TOP = 0.92, DEEP = 0.56;
const LAY: Record<Laid, (kit: Kit, w: number) => void> = {
  fish: (kit, w) => { for (let i = 0; i < 2; i++) { const x = -w / 2 + 0.42 + i * 0.66; kit.box('plain', '#f1efe8', 0.6, 0.1, 0.4, x, 0.05, 0); for (let k = 0; k < 3; k++) kit.geo('plain', ['#7f98a6', '#d98b80', '#5d7f92'][(i + k) % 3], new SphereGeometry(0.05, 8, 5).scale(1, 0.6, 3), x - 0.17 + k * 0.17, 0.12, 0); } },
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
    kit.at(0, TOP, 0, 0, () => {
      LAY[c.laid](kit, w);
      const x = w / 2 - 0.26;
      kit.box('plain', '#cfc6b0', 0.3, 0.13, 0.28, x, 0.065, -0.08); kit.box('plain', '#4a4f50', 0.26, 0.03, 0.14, x, 0.145, -0.13, { rx: -0.5 });
      kit.geo('metal', '#d9b45a', new SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x - 0.32, 0.012, 0.12); kit.cyl('metal', '#5a4a32', 0.055, 0.055, 0.012, x - 0.32, 0.006, 0.12, { seg: 14 });
    });
    if (!c.awning) return;
    // Its own bit of shade, high enough at the front to walk up to
    const back = -BEHIND - 0.42, front = 0.62, n = Math.round((w + 0.5) / 0.26), each = (w + 0.5) / n, deep = front - back + 0.3;
    for (const s of [-1, 1]) for (const [z, h] of [[back, 2.18], [DEEP / 2 - 0.1, 2.36]] as const) kit.box('timber', '#75553b', 0.07, h, 0.07, s * (w / 2 + 0.12), h / 2, z, { thin: true });
    for (let i = 0; i < n; i++) { const x = -(w + 0.5) / 2 + each * (i + 0.5); kit.box('plain', c.awning[i % 2], each, 0.035, deep, x, 2.32, (front + back) / 2, { rx: -0.13 }); kit.box('plain', c.awning[i % 2], each, 0.17, 0.02, x, 2.34, front + 0.14); }
  });
}
