import { SphereGeometry, type Vector3 } from 'three';
import { seeded } from '../core/math';
import { Kit, type Mould } from './Kit';
import { rectDistance } from './Land';
import type { XZ } from './layout';
import { clippedPine } from './Pockets';
import { upright } from './signs';
import { cat, crateStack, GREENS, leafy, pots, pushbike, stool } from './streetThings';
import type { Terrain } from './Terrain';

/** What lines the lanes of the old village: walls, hedges, nets, and whatever nobody has moved since spring. */

const LONG = 2.6, pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];
/** Every piece is LONG across, back to the houses, front (+z) to the road. */
const PIECES: Record<string, (kit: Kit, n: number) => void> = {
  wall(k, n) { // dry stone, with the garden leaning over it
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) k.box('stone', pick(['#9d998c', '#8b877a', '#aaa595'], i * 3 + r + n), 0.5, 0.26, 0.42 - r * 0.04, -1.04 + i * 0.52 + (r % 2) * 0.12, 0.12 + r * 0.24, 0, { ry: ((i + r) % 3 - 1) * 0.05 });
    for (let i = 0; i < 4; i++) leafy(k, -1 + i * 0.66, 0.86, -0.12, 0.34, n + i, pick(GREENS, i + n)); k.solid(LONG, 0.8, 0.4, 0, 0.4, 0);
  },
  plaster(k, n) { k.box('stone', '#918c80', LONG, 0.4, 0.34, 0, 0.18, 0); k.box('plaster', '#dcd2bb', LONG, 0.95, 0.24, 0, 0.82, 0, { solid: true }); k.box('planks', '#4a382c', LONG, 0.42, 0.27, 0, 0.58, 0); for (const s of [-1, 1]) k.box('tiles', pick(['#5b6570', '#6f7376'], n), LONG, 0.07, 0.36, 0, 1.36, s * 0.13, { rx: s * 0.48 }); k.box('tiles', '#5b6570', LONG, 0.1, 0.13, 0, 1.45, 0); },
  slats(k, n) { for (let i = 0; i < 16; i++) k.box('timber', pick(['#5d4836', '#6a523f', '#54402f'], i + n), 0.145, 1.35 + (i % 5 === 2 ? 0.05 : 0), 0.026, -1.22 + i * 0.163, 0.7, 0); for (const y of [0.35, 1.1]) k.box('timber', '#54402f', LONG, 0.08, 0.05, 0, y, -0.04); k.solid(LONG, 1.4, 0.12, 0, 0.7, 0); if (n % 2) leafy(k, 0.6, 1.4, -0.35, 0.5, n); },
  bamboo(k, n) { for (let i = 0; i < 11; i++) k.cyl('timber', pick(['#b7a468', '#a8945a', '#c2b077'], i), 0.028, 0.03, 1.1, -1.2 + i * 0.24, 0.55, 0, { seg: 6 }); for (const y of [0.25, 0.62, 0.98]) k.cyl('timber', '#a08c54', 0.03, 0.03, LONG, 0, y, 0.05, { rz: Math.PI / 2, seg: 6 }); k.solid(LONG, 1.1, 0.12, 0, 0.55, 0); for (let i = 0; i < 3; i++) leafy(k, -0.8 + i * 0.8, 0.42, -0.45, 0.42, n + i); },
  hedge(k, n) { for (let i = 0; i < 6; i++) leafy(k, -1.1 + i * 0.44, 0.5, 0, 0.5, n + i, pick(['#54743a', '#5f8240', '#4b6a35'], i)); k.solid(LONG, 0.9, 0.6, 0, 0.45, 0); },
  hydrangea(k, n) { for (let i = 0; i < 4; i++) { const x = -0.95 + i * 0.64; leafy(k, x, 0.42, 0, 0.46, n + i); k.fine(() => { for (let j = 0; j < 9; j++) { const a = j * 2.4, r = 0.36; k.geo('plain', pick(['#7f95cf', '#a084c4', '#c98fb4', '#8fb0d8'], i + n), new SphereGeometry(0.115, 6, 5).scale(1, 0.8, 1), x + Math.cos(a) * r, 0.62 + Math.sin(j * 1.7) * 0.18, Math.sin(a) * r); } }); } },
  flowers(k, n) { for (let i = 0; i < 2; i++) k.box('timber', '#7d5f42', LONG - i * 0.2, 0.05, 0.3, 0, 0.62 - i * 0.32, i * 0.3); for (const s of [-1.1, 1.1]) k.box('timber', '#6d5340', 0.06, 0.62, 0.5, s, 0.31, 0.12); k.at(0, 0.64, 0, 0, () => pots(k, -1.05, 0, 5, n)); k.at(0, 0.32, 0.3, 0, () => pots(k, -0.95, 0, 5, n + 3)); },
  nets(k, n) { for (let i = 0; i < 4; i++) leafy(k, -0.8 + i * 0.5, 0.16, (i % 2) * 0.14, 0.42, i + n, pick(['#4a7f8c', '#3f6a5a', '#7a5a4a'], n)); for (let i = 0; i < 6; i++) k.geo('plain', pick(['#d97a35', '#e3b83c', '#3f8f86', '#c9402f'], i + n), new SphereGeometry(0.15, 9, 7), -1 + i * 0.36, 0.34 + (i % 3) * 0.05, 0.22 - (i % 2) * 0.3); crateStack(k, 1.05, 0, 3, '#5f8fa3'); },
  crates(k, n) { crateStack(k, -0.9, 0, 4, '#e2ddcf'); crateStack(k, -0.4, 0.1, 2, '#5f8fa3'); crateStack(k, 0.15, 0, 3); k.cyl('plain', '#4a7f96', 0.3, 0.27, 0.86, 0.85, 0.43, 0, { seg: 14, solid: true }); if (n % 2) cat(k, -0.38, 0.58, 0.1, 0.3, n); },
  bench(k, n) { k.box('timber', '#8f6c4b', 1.9, 0.08, 0.44, 0, 0.46, 0, { solid: true }); k.seat(0, 0.5, 0, 0, 1.9); k.box('timber', '#8f6c4b', 1.9, 0.3, 0.05, 0, 0.8, -0.24, { rx: -0.12 }); for (const s of [-0.75, 0.75]) k.box('timber', '#6d5340', 0.08, 0.46, 0.4, s, 0.22, 0); if (n % 3 === 0) cat(k, 0.5, 0.5, 0, 0.6, n, true); pots(k, 1.12, 0, 1, n); },
  bikes(k, n) { pushbike(k, -0.5, 0, 0.12, pick(['#3e6f7e', '#8c3b34', '#b8b4a2'], n)); pushbike(k, 0.6, 0.12, 0.05, '#4d6a4a'); stool(k, 1.15, -0.2); },
  pine(k, n) { clippedPine(k, 0, -0.5, 3.1, n); for (let i = 0; i < 5; i++) k.geo('stone', pick(['#9d998c', '#8b877a'], i), new SphereGeometry(0.24, 7, 5).scale(1.2, 0.8, 1), -1 + i * 0.5, 0.08, 0.2); },
  flags(k, n) { // hoisted when the boats come home full
    k.cyl('timber', '#b9a784', 0.035, 0.05, 6, 0, 3, 0, { seg: 7, thin: true });
    for (let i = 0; i < 2; i++) for (const s of [-1, 1]) upright(k, pick([25, 12, 23, 24], n + i), 0.95, 2.1, 0.52, 4.75 - i * 2.2, s * 0.012, { ry: s < 0 ? Math.PI : 0 }); pots(k, -0.9, 0.1, 3, n);
  },
  gap() {},
};
/** One word per run, picked in turn. Landward, then on the side with the view. */
const LANDWARD = ['wall', 'hydrangea', 'plaster', 'pine', 'slats', 'flowers', 'hedge', 'wall', 'bench', 'bamboo', 'gap', 'bikes', 'plaster', 'hydrangea'], SEAWARD = ['hydrangea', 'nets', 'wall', 'crates', 'flags', 'bench', 'hydrangea', 'nets', 'gap', 'flowers', 'pine', 'flags', 'crates'];
const LENGTH: Record<string, number> = { wall: 4, plaster: 4, slats: 3, bamboo: 3, hedge: 3, hydrangea: 3, gap: 1, flowers: 1 };
const LANES: { road: string; from: XZ; to: XZ; sea?: 1 | -1 }[] = [{ road: 'coast', from: [-70, 159], to: [190, 84], sea: 1 }, { road: 'lane', from: [119, 126], to: [53, 96] }, { road: 'mountain', from: [48, 117], to: [44, 60] }, { road: 'north', from: [30, -351], to: [150, -340] }];

/** Where the truck comes out from beside the house. */
const DRIVE = { x: 72.4, z: 118, along: 5.4 };

export function edgeLanes(kit: Kit, terrain: Terrain, clear: { x: number; z: number; r: number }[]) {
  const moulds = new Map<string, Mould>(), get = (name: string, n: number) => { const key = name + n; let m = moulds.get(key); if (!m) moulds.set(key, (m = Kit.mould((k) => PIECES[name](k, n)))); return m; };
  const channel = Kit.mould((k) => { k.box('concrete', '#aaa598', LONG + 0.02, 0.16, 0.11, 0, 0.02, -0.17); k.box('concrete', '#aaa598', LONG + 0.02, 0.16, 0.11, 0, 0.02, 0.17); k.box('plain', '#25292a', LONG + 0.02, 0.026, 0.24, 0, -0.005, 0); k.fine(() => { for (const x of [-0.8, 0.35]) k.box('concrete', '#b7b2a6', 0.6, 0.05, 0.4, x, 0.1, 0); }); });
  const r = seeded(311), homes = terrain.land.sites.filter((s) => s.kind !== 'pond');
  for (const lane of LANES) {
    const road = terrain.road(lane.road), [a, b] = road.between(lane.from, lane.to), n = Math.abs(b - a), way = Math.sign(b - a);
    for (const side of [1, -1]) {
      const words = lane.sea === side * way ? SEAWARD : LANDWARD; let word = Math.floor(r() * words.length), left = 0;
      for (let k = 0; k + LONG < n; k += LONG) {
        const i = Math.round(a + way * (k + LONG / 2)), d = road.dir(i), ry = Math.atan2(d.z * side, -d.x * side), lay = (off: number) => { const p = road.side(i, side * (road.half + off)); p.y = terrain.heightAt(p.x, p.z); return p; };
        if (left-- <= 0) { word = (word + 1) % words.length; left = (LENGTH[words[word]] ?? 1) - 1; }
        const g = lay(0.36), p = lay(1.25); if (terrain.roadClearance(g.x, g.z) < 0.2 || terrain.deckAt(p.x, p.z)) continue;
        // The corners of a junction are rounded off: does either end of a piece stick out into one?
        const meets = terrain.land.junctions.filter((j) => Math.hypot(j.x - g.x, j.z - g.z) < j.reach + 2), room = (q: Vector3) => Math.min(9, ...meets.flatMap((j) => [-1, 1].map((e) => j.edge(q.x + d.x * e * LONG / 2, q.z + d.z * e * LONG / 2))));
        if (room(g) < 0.18) continue;
        if (road.paved(i) && Math.abs(g.y - road.at(i).y) < 0.3) kit.stamp(channel, g.x, g.y, g.z, ry);
        if (room(p) < 0.85 || terrain.roadClearance(p.x, p.z) < 1.0 || Math.abs(p.y - road.at(i).y) > 0.9 || terrain.coastAt(p.x, p.z) < 7) continue;
        // Doors, drives and anywhere people stop
        if (clear.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r)) continue;
        if (homes.some((s) => { const dx = p.x - s.x, dz = p.z - s.z; if (Math.hypot(dx, dz) > 24) return false; const c = Math.cos(s.rot), m = Math.sin(s.rot), u = dx * c - dz * m, v = dx * m + dz * c; return rectDistance(p.x, p.z, s) < 0.9 || (v > 0 && v < 20 && Math.abs(u) < (s.kind === 'home' || s.kind === 'garage' ? 7 : s.id ? 3.4 : 2.2)); })) continue;
        // Whatever would stand across your own drive goes further along
        if (Math.hypot(p.x - DRIVE.x, p.z - DRIVE.z) < 4.6) { p.x += d.x * DRIVE.along; p.z += d.z * DRIVE.along; p.y = terrain.heightAt(p.x, p.z); }
        kit.stamp(get(words[word], Math.floor(r() * 4)), p.x, p.y - 0.03, p.z, ry, 0.94 + r() * 0.12);
      }
    }
  }
}
