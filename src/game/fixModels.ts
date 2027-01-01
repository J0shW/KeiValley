import { COUNTERS, counter } from '../world/counters';
import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { STONE } from './Fox';
import { bench, signFace, torii, WOOD } from '../world/Buildings';
import type { Kit } from '../world/Kit';
import { onTheSlip } from '../world/Ferry';
import { CAFE_TABLES, GARDEN, inGarden, PADDY_BENCH, SHELTER, site, type SiteId } from '../world/layout';
import { board, crates } from '../world/MainlandBuildings';
import { registerSign } from '../world/materials';
import { signTexture } from '../world/textures';
import { lantern } from '../world/VillageBuildings';

type Ground = (x: number, z: number) => number;
/** Draws a job as it stands: `built` rounds finished, and whether that's all of them. */
type Model = (kit: Kit, built: number, done: boolean, ground: Ground) => void;

/** With the origin and facing of a building. */
const on = (kit: Kit, id: SiteId, ground: Ground, fn: () => void) => { const s = site(id); kit.at(s.x, ground(s.x, s.z), s.z, s.rot, fn); };
/** Along the paddy road, on the water side. */
const PADDY_ROAD: [number, number][] = [[172.3, -1206.6], [156.8, -1210.7], [141.2, -1214.6], [125.7, -1218.5], [110.3, -1222.7], [95.2, -1227.4], [80.4, -1233], [66.1, -1239.7], [52.4, -1247.6], [38.9, -1256], [25.7, -1264.9], [12.9, -1274.4], [0.7, -1284.5], [-10.8, -1295.3], [-21.5, -1306.9], [-30.9, -1319.5], [-38.5, -1333.1], [-44.4, -1347.7], [-48.8, -1362.8], [-51.9, -1378.3], [-53.9, -1394], [-54.6, -1409.8], [-54, -1425.5], [-52, -1441.1], [-48.3, -1456.4], [-42.6, -1470.9], [-35.1, -1484.6], [-26.1, -1497.6], [-16.1, -1509.8], [-5.3, -1521.4], [6.3, -1532.1], [18.6, -1542.2], [31.4, -1551.4], [44.9, -1559.6], [59.1, -1566.1], [74.1, -1570.8], [89.5, -1574.4], [105.2, -1577.1], [121, -1579.3], [136.9, -1581.5], [152.8, -1584]];
const PETALS = ['#e2574c', '#f2c14e', '#efe9f4', '#8f6fc0', '#ee8fae'];

/** A piece of paper pinned to a stake. */
function note(kit: Kit, x: number, z: number, ry = 0) {
  kit.at(x, 0, z, ry, () => {
    kit.box('timber', WOOD, 0.07, 1.3, 0.05, 0, 0.62, 0, { thin: true }); kit.box('planks', '#b08a62', 0.62, 0.46, 0.04, 0, 1.24, 0.04);
    signFace(kit, registerSign('fixnote', signTexture('お願い', { bg: '#fbf6e6', fg: '#3b4a4a', w: 256, h: 192 })), 0.44, 0.33, 0, 1.24, 0.066);
    kit.geo('plain', '#c8412e', new SphereGeometry(0.02, 8, 6), 0, 1.39, 0.07);
  });
}
/** Part of the front slope of a gabled roof: under a tarpaulin, or freshly tiled. Same figures as the roof itself. */
function roofPatch(kit: Kit, o: { d: number; y: number; rise: number; over: number }, x: number, w: number, tile: string | null) {
  const half = o.d / 2, pitch = o.rise / half, z0 = half * 0.55, y0 = o.rise - z0 * pitch * 1.12, z1 = half + o.over, y1 = y0 - (z1 - z0) * pitch * 0.78, a = Math.atan2(y0 - y1, z1 - z0), len = Math.hypot(z1 - z0, y1 - y0);
  kit.at(x, o.y + (y0 + y1) / 2 + 0.2, (z0 + z1) / 2, 0, () => {
    if (tile) { kit.box('tiles', tile, w, 0.05, len, 0, 0, 0, { rx: a }); return; }
    kit.box('plain', '#3a78b0', w + 0.4, 0.04, len * 1.02, 0, 0.02, 0, { rx: a });
    for (const s of [-1, 1]) kit.box('plain', '#e4e2d4', 0.03, 0.03, len * 1.06, s * w * 0.32, 0.06, 0, { rx: a });
    for (const s of [-1, 1]) for (const e of [-0.42, 0.42]) kit.geo('plain', '#c9bd98', new SphereGeometry(0.17, 9, 6).scale(1.2, 0.6, 0.9), s * w * 0.42, 0.12 - Math.sin(a) * e * len, Math.cos(a) * e * len);
  });
}
/** A raised bed of boards: two to a side, held by posts, with a rim round the top and earth inside. `down` is how far it goes into the ground. */
function trough(kit: Kit, w: number, h: number, d: number, down = 0.06, wood = ['#b98d60', '#ab8055', '#c29a6c'], post = '#8d6a48') {
  const T = 0.045, rows = h > 0.3 ? 2 : 1, each = h / rows, long = Math.max(1, Math.round(w / 1.7));
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) {
    const low = r ? 0 : down, y = r * each + (each - low) / 2, c = (k: number) => wood[(r * 2 + k + (s > 0 ? 1 : 0)) % wood.length];
    kit.box('planks', c(0), w - 0.04, each + low - 0.012, T, 0, y, s * (d / 2 - T / 2)); kit.box('planks', c(1), T, each + low - 0.012, d - T * 2, s * (w / 2 - T / 2 - 0.02), y, 0);
  }
  for (const s of [-1, 1]) for (let i = 0; i <= long; i++) kit.box('timber', post, 0.07, h + down + 0.02, 0.05, (i / long - 0.5) * (w - 0.07), (h - down) / 2, s * (d / 2 + 0.015));
  for (const s of [-1, 1]) { kit.box('planks', wood[2], w + 0.06, 0.03, 0.1, 0, h + 0.015, s * (d / 2 - 0.02)); kit.box('planks', wood[2], 0.1, 0.03, d - 0.14, s * (w / 2 - 0.02), h + 0.015, 0); }
  kit.box('plain', '#4a3728', w - 0.1, 0.05, d - 0.1, 0, h - 0.07, 0); kit.solid(w, h + down, d, 0, (h - down) / 2, 0);
}
/** Boxes of flowers, or what was in them last year. */
function planter(kit: Kit, x: number, z: number, w: number, full: boolean, seed = 0, ry = 0, reeds = false) {
  const D = 0.48, H = 0.4;
  kit.at(x, 0, z, ry, () => {
    if (full) trough(kit, w, H, D); else trough(kit, w, H, D, 0.06, ['#85735c', '#7a6852', '#8f7d66'], '#6b5a47');
    if (!full) {
      for (let i = 0; i < 9; i++) kit.cyl('plain', i % 2 ? '#a08a62' : '#8a764f', 0.004, 0.008, 0.2 + (i % 4) * 0.06, ((i * 0.618) % 1 - 0.5) * (w - 0.3), 0.44, ((i * 0.367) % 1 - 0.5) * 0.26, { rx: Math.sin(i * 2.3) * 0.5, rz: Math.cos(i * 1.7) * 0.6, seg: 5 });
      return;
    }
    if (reeds) { // split bamboo down the front, tied on
      const n = Math.round(w / 0.072); for (let i = 0; i < n; i++) kit.cyl('plain', ['#a8ad5c', '#bdb870', '#98a052'][i % 3], 0.033, 0.035, H + 0.02 + (i % 3) * 0.014, ((i + 0.5) / n - 0.5) * w, H / 2, D / 2 + 0.055, { seg: 7 });
      for (const y of [0.1, 0.31]) kit.cyl('plain', '#d8c79c', 0.013, 0.013, w + 0.04, 0, y, D / 2 + 0.096, { rz: Math.PI / 2, seg: 6 });
    }
    // Close together and all different, with a few leaning out over the edge
    const n = Math.round(w / 0.15);
    for (let i = 0; i < n; i++) { const k = i * 3 + seed; kit.at(((i + 0.5) / n - 0.5) * (w - 0.16), H - 0.05, (i % 2 ? 1 : -1) * 0.09 + ((k * 7) % 5 - 2) * 0.012, k, () => plant(kit, k, i % 4 !== 3, 0.95 + ((k * 5) % 7) * 0.07)); }
  });
}
/** A handful of leaves with flowers standing up out of them. */
export function plant(kit: Kit, k: number, flowers: boolean, size: number) {
  for (let j = 0; j < 6; j++) kit.at(0, 0, 0, j * 1.05 + k, () => kit.geo('plain', ['#5e8f45', '#4e7d3a', '#6f9e4d'][(j + k) % 3], new SphereGeometry(1, 6, 4).scale(0.17 * size, 0.012, 0.05), 0.12 * size, 0.09 * size, 0, { rz: 0.55 + (j % 3) * 0.2 }));
  if (flowers) for (let j = 0; j < 3; j++) {
    const a = k + j * 2.1, h = (0.24 + ((k + j) % 4) * 0.06) * size, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09;
    kit.box('plain', '#5e8f45', 0.012, h, 0.012, x, h / 2, z); kit.geo('plain', PETALS[k % 5], new SphereGeometry(0.052, 7, 4).scale(1, 0.5, 1), x, h, z); kit.geo('plain', '#f2d060', new SphereGeometry(0.018, 5, 4), x, h + 0.022, z);
  }
}
function table(kit: Kit, x: number, z: number, cloth: string, shade?: string) {
  kit.at(x, 0, z, 0, () => {
    kit.cyl('planks', '#c69a6a', 0.55, 0.55, 0.05, 0, 0.74, 0, { seg: 22 }); kit.cyl('metal', '#4a5150', 0.04, 0.05, 0.72, 0, 0.36, 0, { seg: 8 }); kit.cyl('metal', '#4a5150', 0.24, 0.28, 0.04, 0, 0.03, 0, { seg: 16 }); kit.solid(0.7, 0.78, 0.7, 0, 0.39, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.6; kit.at(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, -a, () => { kit.seat(-0.02, 0.475, 0, -Math.PI / 2); kit.box('plain', cloth, 0.4, 0.05, 0.4, 0, 0.45, 0); kit.box('plain', cloth, 0.05, 0.42, 0.38, 0.19, 0.7, 0, { rz: -0.12 }); for (const u of [-0.16, 0.16]) for (const v of [-0.16, 0.16]) kit.cyl('metal', '#4a5150', 0.014, 0.014, 0.44, u, 0.22, v, { seg: 5 }); }); }
    kit.cyl('plain', '#f3ede0', 0.045, 0.035, 0.08, 0.2, 0.81, 0.1, { seg: 12 }); kit.cyl('plain', '#f3ede0', 0.045, 0.035, 0.08, -0.22, 0.81, -0.08, { seg: 12 });
    if (shade) { kit.cyl('timber', '#c6a273', 0.025, 0.025, 2.5, 0, 1.3, 0, { seg: 8, thin: true }); kit.geo('plain', shade, new CylinderGeometry(0.06, 1.5, 0.5, 8), 0, 2.45, 0); kit.geo('plain', '#f4eedd', new CylinderGeometry(0.05, 0.42, 0.16, 8), 0, 2.66, 0); }
  });
}
const fenceRun = (kit: Kit, x0: number, x1: number, z: number, whole: boolean) => {
  const n = Math.round((x1 - x0) / 1.6), each = (x1 - x0) / n;
  if (whole) { // Bamboo: posts, three rails, and uprights lashed close enough to disappoint a boar
    for (let i = 0; i <= n; i++) { const x = x0 + each * i; kit.cyl('plain', '#9c9a52', 0.055, 0.06, 1.2, x, 0.56, z, { seg: 9, thin: true }); for (const y of [0.3, 0.62, 0.94]) kit.cyl('plain', '#5a4632', 0.066, 0.066, 0.05, x, y, z + 0.02, { seg: 9 }); }
    for (const y of [0.3, 0.62, 0.94]) kit.cyl('plain', '#b5b265', 0.036, 0.036, x1 - x0 + 0.3, (x0 + x1) / 2, y, z + 0.07, { rz: Math.PI / 2, seg: 8 });
    for (let i = 0; i < n * 5; i++) if (i % 5) kit.cyl('plain', ['#a8ad5c', '#bdb870', '#98a052'][i % 3], 0.024, 0.024, 1 + (i % 3) * 0.05, x0 + (each * i) / 5, 0.54, z + 0.12, { seg: 7 });
  }
  for (let i = 0; i <= n; i++) {
    if (whole) break;
    const x = x0 + ((x1 - x0) * i) / n, down = !whole && i > 1 && i < n - 1;
    if (!down || i % 2) kit.box('timber', whole ? '#b98d60' : '#7d6a55', 0.12, 1.1, 0.12, x, 0.5, z, { rz: down ? 0.5 * (i % 3 ? 1 : -1) : 0, thin: whole });
    if (i < n && (!down && !(!whole && i === 1))) for (const y of [0.42, 0.86]) kit.box('planks', whole ? '#c69a6a' : '#8a745c', (x1 - x0) / n, 0.13, 0.05, x + (x1 - x0) / n / 2, y, z + 0.07);
    else if (i < n && i % 2 === 0) kit.box('planks', '#8a745c', 1.5, 0.12, 0.05, x + 0.8, 0.1, z + 0.3 * (i % 4 ? 1 : -1), { ry: 0.5, rz: 0.06 });
  }
  if (whole) kit.solid(x1 - x0, 1.1, 0.14, (x0 + x1) / 2, 0.5, z);
};
function lampPost(kit: Kit, x: number, z: number, y: number, on: boolean, i: number) {
  kit.at(x, y, z, 0, () => {
    kit.cyl('metal', '#5d6a6c', 0.05, 0.08, 3.1, 0, 1.55, 0, { seg: 10, thin: true }); kit.cyl('metal', '#5d6a6c', 0.14, 0.17, 0.3, 0, 0.15, 0, { seg: 12 });
    kit.box('metal', '#5d6a6c', 0.06, 0.06, 0.7, 0, 3.05, 0.3); kit.geo('metal', on ? '#4d7a80' : '#66706c', new CylinderGeometry(0.08, 0.27, 0.16, 16), 0, 2.98, 0.6, { rz: on ? 0 : (i % 3) * 0.16 });
    kit.geo(on ? 'glow' : 'plain', on ? '#ffe2ae' : '#4b4f4c', new SphereGeometry(0.11, 12, 8), 0, 2.87, 0.6);
    if (on) kit.lamp(0, 2.8, 0.6, 1);
  });
}
function goal(kit: Kit, x: number, z: number, ry: number) {
  kit.at(x, 0, z, ry, () => {
    for (const s of [-1.5, 1.5]) { kit.cyl('plain', '#b5b265', 0.05, 0.05, 1.9, s, 0.95, 0, { seg: 8, solid: true }); for (const y of [0.4, 0.85, 1.3, 1.75]) kit.cyl('plain', '#d9d3a0', 0.054, 0.054, 0.02, s, y, 0, { seg: 8 }); kit.box('timber', '#f4f1e6', 0.05, 0.05, 1, s, 0.05, -0.5); }
    kit.cyl('plain', '#b5b265', 0.05, 0.05, 3.1, 0, 1.9, 0, { seg: 8, rz: Math.PI / 2 });
    for (let i = 0; i <= 14; i++) kit.box('plain', '#dfe5e0', 0.012, 2.12, 0.012, -1.5 + (i * 3) / 14, 0.95, -0.5, { rx: 0.49 });
    for (let i = 0; i <= 9; i++) kit.box('plain', '#dfe5e0', 3, 0.012, 0.012, 0, 1.88 - i * 0.205, -0.02 - i * 0.108);
  });
}

export const FIX_MODELS: Record<string, Model> = {
  coastboat: (kit, built, done) => kit.at(-1166.4, 1.8, -1233, 0, () => onTheSlip(kit, built, done)),
  seagarden: (kit, built, done, g) => {
    const at = (x: number, z: number, fn: () => void, ry = 0) => { const p = inGarden(x, z, ry); kit.at(p.x, g(p.x, p.z), p.z, p.yaw, fn); }, BEDS: [number, number][] = [[5.2, -2.2], [-5.2, -2.2], [5.2, 2.2], [-5.2, 2.2]], WIDE = 8.2, DEEP = 4;
    // You come in from the quay, at the +x end
    if (!built) {
      for (const [x, z] of BEDS) { for (const u of [-2.5, 2.5]) for (const v of [-1.1, 1.1]) at(x + u, z + v, () => kit.box('timber', '#b98d60', 0.05, 0.6, 0.05, 0, 0.25, 0, { thin: true }));
        for (const v of [-1.1, 1.1]) { const a = inGarden(x - 2.5, z + v), b = inGarden(x + 2.5, z + v), ya = g(a.x, a.z) + 0.46, yb = g(b.x, b.z) + 0.46; kit.at((a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2, GARDEN.yaw, () => kit.box('plain', '#f3ede0', Math.hypot(5, yb - ya), 0.015, 0.015, 0, 0, 0, { rz: Math.atan2(yb - ya, 5) })); } }
      at(8.9, 1.7, () => note(kit, 0, 0), Math.PI / 2); return;
    }
    // Four beds about a stone path, fuller each time. The ground falls away to the sea, so the boards go down to meet it
    for (const [i, [x, z]] of BEDS.entries()) at(x, z, () => {
      const full = built > 1 || i === 0;
      trough(kit, 5, 0.36, 2.2, 0.7);
      for (let k = 0; k < (full ? 60 : 9); k++) {
        const u = (((k * 0.618) % 1) - 0.5) * 4.5, v = (((k * 0.367 + 0.2) % 1) - 0.5) * 1.8;
        kit.at(u, 0.31, v, k, () => plant(kit, k + i * 11, full, built > 2 ? 1.25 : 1));
      }
    });
    for (let i = 0; i < 15; i++) at(8.4 - i * 1.15, ((i * 5) % 3 - 1) * 0.16, () => kit.cyl('stone', i % 2 ? '#a9a497' : '#b6b1a3', 0.5, 0.52, 0.1, 0, 0.03, 0, { seg: 9 }), i);
    for (let i = 0; i < 3; i++) at(((i * 2) % 3 - 1) * 0.16, 1.15 * (i + 1), () => kit.cyl('stone', i % 2 ? '#a9a497' : '#b6b1a3', 0.5, 0.52, 0.1, 0, 0.03, 0, { seg: 9 }), i);
    if (built < 2) return;
    for (const x of [-1.75, 1.75]) at(x, 3.4, () => bench(kit, 0, 0, 0));
    at(WIDE + 0.4, 0, () => {
      for (const s of [-1, 1]) { kit.box('timber', '#f4f1e6', 0.12, 2.5, 0.12, s * 1.1, 1.2, 0, { solid: true }); for (let k = 0; k < 15; k++) kit.at(s * 1.1 + Math.cos(k * 2.4) * 0.08, 0.25 + k * 0.155, Math.sin(k * 2.4) * 0.08, k * 2.4, () => plant(kit, k, k % 2 === 0, 0.8)); }
      kit.box('timber', '#f4f1e6', 2.7, 0.12, 0.16, 0, 2.45, 0); for (let k = 0; k < 16; k++) kit.at(-1.25 + k * 0.166, 2.5, ((k % 3) - 1) * 0.06, k * 1.9, () => plant(kit, k, true, 0.9));
    }, Math.PI / 2);
    // Strings of lights from corner to corner, all level, however far down the post has to go
    const top = g(GARDEN.x, GARDEN.z) + 3.1;
    for (const x of [-WIDE, WIDE]) for (const z of [-DEEP, DEEP]) { const p = inGarden(x, z), tall = top - g(p.x, p.z) + 0.1; at(x, z, () => kit.cyl('timber', '#6d5340', 0.05, 0.07, tall, 0, tall / 2 - 0.05, 0, { seg: 8, thin: true })); }
    if (!done) return;
    for (const [ax, az, bx, bz] of [[-WIDE, -DEEP, WIDE, -DEEP], [-WIDE, DEEP, WIDE, DEEP], [-WIDE, -DEEP, WIDE, DEEP], [-WIDE, DEEP, WIDE, -DEEP]]) for (let k = 0; k <= 14; k++) {
      const spot = (t: number) => { const p = inGarden(ax + (bx - ax) * t, az + (bz - az) * t); return { x: p.x, z: p.z, y: top - Math.sin(t * Math.PI) * 0.6 }; }, a = spot(k / 14), b = spot((k + 1) / 14), far = Math.hypot(b.x - a.x, b.z - a.z);
      kit.at(a.x, a.y, a.z, 0, () => { kit.geo('glow', '#ffdf9e', new SphereGeometry(0.075, 9, 7), 0, 0, 0); if (k % 5 === 2) kit.lamp(0, 0, 0, 0.5); });
      if (k < 14) kit.at((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.07, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x), () => kit.box('plain', '#3a3734', Math.hypot(far, b.y - a.y), 0.015, 0.015, 0, 0, 0, { rz: Math.atan2(b.y - a.y, far) }));
    }
  },
  landslip: (kit, built, done, g) => {
    // Facing up the road from the middle of it: the hill is on the +x side
    const X = 541.4, Z = -1364.9, ry = 1.256, y0 = g(X, Z);
    kit.at(X, y0, Z, ry, () => {
      const rock = (x: number, z: number, r: number, k: number) => { kit.geo('stone', ['#8d877a', '#7c776c', '#9a9486'][k % 3], new SphereGeometry(r, 9, 7).scale(1.15, 0.78, 0.95).rotateY(k * 1.7), x, r * 0.42, z); kit.solid(r * 1.8, r * 1.5, r * 1.6, x, r * 0.4, z); };
      if (built < 2) {
        // Earth and rocks, right across at first and then only on the hill side
        const spread: [number, number, number][] = built ? [[3.4, -2, 1.3], [4.6, 1, 1.7], [2.6, 2.2, 0.9], [1.2, -1.6, 1], [0.4, 1, 1.2], [-1.4, -0.4, 0.95], [-2.8, 1.2, 0.8]] : [[3.4, -3, 1.6], [4.6, 1, 2], [2.4, 2.6, 1.3], [1, -2.2, 1.5], [0.3, 1, 1.7], [-1.6, -0.6, 1.4], [-3, 1.8, 1.1], [-3.6, -2.2, 1], [-1.2, 3.4, 0.8], [2.2, -4.6, 0.7], [-0.4, -4.4, 0.6]];
        spread.forEach(([x, z, r], k) => rock(x, z, r, k));
        kit.geo('stone', '#6f5d47', new SphereGeometry(1, 18, 10).scale(built ? 4.4 : 6.6, built ? 0.9 : 1.5, built ? 3.6 : 5), built ? 2.2 : 1.4, -0.2, 0); kit.solid(built ? 7 : 11, 1.3, 3.4, 0.6, 0.4, 0);
        for (const s of [-1, 1]) for (const x of [-1.6, 1.6]) kit.at(x, 0, s * 15, s < 0 ? Math.PI : 0, () => {
          for (const u of [-1.1, 1.1]) kit.box('metal', '#6b7271', 0.06, 1.05, 0.5, u, 0.45, 0);
          for (let k = 0; k < 8; k++) kit.box('plain', k % 2 ? '#26282a' : '#f2c230', 0.34, 0.26, 0.05, -1.2 + k * 0.343, 0.92, 0.02);
          kit.geo('glow', '#ff9a2e', new SphereGeometry(0.1, 10, 8), 0, 1.16, 0); kit.lamp(0, 1.2, 0.3, 0.4); kit.solid(2.7, 1.2, 0.3, 0, 0.6, 0);
        });
        kit.at(-3.6, 0, 15.4, 0, () => note(kit, 0, 0));
      }
      // A crib of logs holding the bank back
      for (let k = 0; k < (built > 1 ? 5 : built ? 2 : 0); k++) for (let j = 0; j < 5; j++) kit.cyl('timber', (k + j) % 2 ? '#b98d60' : '#a87c52', 0.17, 0.17, 3.3, 4.7 + k * 0.12, 0.17 + k * 0.33, -6.6 + j * 3.3, { rx: Math.PI / 2, seg: 9 });
      if (built) for (let j = 0; j < 6; j++) kit.cyl('timber', '#8a6a4c', 0.14, 0.16, 2.1, 4.45, 0.8, -8.2 + j * 3.3, { seg: 9, thin: true });
      if (built > 1) kit.solid(0.6, 1.8, 16.6, 4.8, 0.8, 0);
      if (!done) return;
      for (let j = 0; j < 8; j++) { kit.box('plain', '#f1efe6', 0.1, 0.9, 0.1, -3.7, 0.4, -10.5 + j * 3); if (j < 7) kit.box('plain', j % 2 ? '#f1efe6' : '#c8412e', 0.07, 0.28, 3, -3.66, 0.72, -9 + j * 3); }
      kit.solid(0.2, 1, 21, -3.7, 0.4, 0);
      for (const z of [-7, 0, 7]) lampPost(kit, -4.2, z, 0, true, 0);
    });
  },
  paddylights: (kit, built, done, g) => { if (done) kit.at(PADDY_BENCH.x, g(PADDY_BENCH.x, PADDY_BENCH.z), PADDY_BENCH.z, PADDY_BENCH.yaw, () => bench(kit, 0, 0, 0)); PADDY_ROAD.forEach(([x, z], i) => kit.at(x, g(x, z), z, i * 0.4, () => {
    if (!built) { kit.box('timber', '#7d6a55', 0.1, 0.35, 0.1, 0, 0.12, 0, { rz: (i % 3) * 0.12 }); if (i === 15) note(kit, 0.5, 0.2); return; }
    kit.cyl('plain', '#a3a557', 0.045, 0.055, 2.3, 0, 1.1, 0, { seg: 8, thin: true }); kit.cyl('plain', '#b5b265', 0.028, 0.028, 0.66, 0.22, 2.12, 0, { rz: Math.PI / 2, seg: 7 }); kit.cyl('plain', '#5a4632', 0.06, 0.06, 0.1, 0, 2.12, 0, { seg: 8 });
    if (built < 2) return;
    if (done) { lantern(kit, 0.44, 1.74, 0, 0.25, ['#ffd08a', '#ffb98a', '#ffe2ae'][i % 3], 1.15); return; }
    kit.geo('plain', '#e9dfc8', new SphereGeometry(0.25, 12, 9).scale(1, 1.2, 1), 0.44, 1.74, 0); for (const s of [-1, 1]) kit.cyl('plain', '#2b2624', 0.1, 0.1, 0.04, 0.44, 1.74 + s * 0.3, 0, { seg: 10 });
  })); },
  cafeseats: (kit, _b, done, g) => on(kit, 'cafe', g, () => { if (!done) return; CAFE_TABLES.forEach(([x, z], i) => table(kit, x, z, i ? '#3f7a6a' : '#d9674e', i ? undefined : '#d9674e')); planter(kit, 6.1, 6.05, 2.1, true, 2); planter(kit, -5.5, 6.25, 2.1, true, 5); }),
  hallroof: (kit, _b, done, g) => on(kit, 'hall', g, () => kit.at(0, 0, -1.6, 0, () => roofPatch(kit, { d: 6.6, y: 3.3, rise: 2.1, over: 1 }, 2.9, 3.4, done ? '#4f7f7a' : null))),
  quaylight: (kit, _b, done, g) => { for (let i = 0; i < 5; i++) { const x = 46 + i * 9; lampPost(kit, x, 134.4, g(x, 134.4), done, i); } },
  farmfence: (kit, _b, done, g) => on(kit, 'farm', g, () => { fenceRun(kit, -8.6, 3.8, 14.6, done); }),
  // Against the ends of the shelter, in behind the sign
  busstop: (kit, _b, done, g) => { for (const s of [-1, 1]) { const n = Math.sin(SHELTER.rot), c = Math.cos(SHELTER.rot), x = SHELTER.x + s * 2.78 * c - 0.15 * n, z = SHELTER.z - s * 2.78 * n - 0.15 * c; kit.at(x, g(x, z), z, SHELTER.rot, () => planter(kit, 0, 0, 1.7, done, s + 2, 0, done)); } },
  goals: (kit, _b, done, g) => on(kit, 'playground', g, () => {
    if (done) { goal(kit, 0.5, 12.6, Math.PI); goal(kit, 0.5, -0.4, 0); return; }
    for (const [x, z] of [[-0.8, 7], [1.8, 7]]) for (const s of [-0.09, 0.09]) kit.geo('plain', x > 0 ? '#c9523f' : '#3f6f9a', new SphereGeometry(0.1, 9, 6).scale(0.55, 0.5, 1.35), x + s, 0.08, z);
  }),
  shrinelights: (kit, _b, done, g) => on(kit, 'shrine', g, () => {
    // In line with the stone lanterns, and between them
    for (const z of [6.2, 3.2, 0.5]) for (const s of [-1, 1]) kit.at(s * 2.7, 0, z, 0, () => {
      kit.box('timber', done ? '#7a4a34' : '#74675a', 0.09, 2.1, 0.09, 0, 1.05, 0, { thin: true });
      if (!done) return;
      kit.cyl('plain', '#b5b265', 0.028, 0.028, 0.56, -s * 0.18, 2.05, 0, { rz: Math.PI / 2, seg: 7 }); lantern(kit, -s * 0.36, 1.72, 0, 0.17, '#ffd7a0');
    });
    if (done) kit.at(5.5, 0, 2.6, -Math.PI / 2, () => { // paper fortunes: a box to draw from, and strings to leave the bad ones on
      for (const x of [-1.25, 1.25]) kit.box('timber', '#7a4a34', 0.09, 1.7, 0.09, x, 0.85, -0.25, { thin: true });
      kit.box('timber', '#7a4a34', 2.8, 0.08, 0.1, 0, 1.68, -0.25);
      for (let r = 0; r < 4; r++) {
        kit.box('plain', '#c8412e', 2.45, 0.012, 0.012, 0, 1.45 - r * 0.24, -0.25);
        for (let i = 0; i < 15; i++) if ((i * 5 + r * 3) % 7) kit.box('plain', (i + r) % 4 ? '#fbfaf4' : '#efe9da', 0.05, 0.13 + ((i * 3 + r) % 3) * 0.02, 0.018, -1.12 + i * 0.16, 1.4 - r * 0.24, -0.25, { rz: ((i * 7 + r * 5) % 5 - 2) * 0.09 });
      }
      kit.box('planks', '#8d5a3c', 0.6, 0.78, 0.42, 0, 0.39, 0.25, { solid: true }); kit.box('plain', '#b8442f', 0.3, 0.24, 0.3, 0, 0.9, 0.25); kit.cyl('plain', '#2e2a28', 0.035, 0.035, 0.01, 0, 1.025, 0.25, { seg: 10 });
      lantern(kit, 0, 1.94, -0.1, 0.13, '#ffd7a0');
    });
  }),
  // The lamp itself is up in the tower; this is only the crate it came in
  lamp: (kit, _b, done, g) => on(kit, 'lighthouse', g, () => { if (!done) note(kit, 1.5, 3.9, 0.3); }),
  skiff: (kit, _b, done, g) => on(kit, 'boatyard', g, () => kit.at(-11.8, 0, -0.6, 0.35, () => {
    for (const z of [-0.9, 0.9]) kit.box('timber', '#6e5138', 1.5, 0.34, 0.16, 0, 0.17, z);
    const shell = (r: number, up: boolean) => new SphereGeometry(r, 22, 9, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2).scale(0.68, 0.56, 1.85);
    if (done) { // she's in the water: only the trestles are left, and the paint
      for (const [i, c] of ['#3b7f8f', '#f4efe0'].entries()) { kit.cyl('metal', '#d3d7d6', 0.11, 0.11, 0.2, 0.35 + i * 0.3, 0.1, 0.1, { seg: 16 }); kit.cyl('plain', c, 0.1, 0.1, 0.012, 0.35 + i * 0.3, 0.2, 0.1, { seg: 16 }); }
      for (let i = 0; i < 5; i++) kit.geo('plain', '#c9b98e', new TorusGeometry(0.22 - i * 0.014, 0.024, 6, 20).rotateX(Math.PI / 2), -0.4, 0.03 + i * 0.04, 0.1);
    } else {
      kit.geo('planks', '#8f8168', shell(1, true), 0, 0.36, 0); kit.box('timber', '#6e6350', 0.07, 0.08, 2.9, 0, 0.9, 0);
      for (const [x, y, z, r] of [[0.42, 0.72, 0.5, 0.17], [-0.5, 0.62, -0.4, 0.14], [0.36, 0.74, -0.8, 0.12]]) kit.geo('plain', '#2b2622', new SphereGeometry(r, 9, 6).scale(0.7, 0.5, 1.2), x, y, z);
    }
    if (!done) kit.solid(1.4, 0.9, 3.3, 0, 0.6, 0);
  })),
  upstoreroof: (kit, _b, done, g) => on(kit, 'upstore', g, () => { kit.at(-1, 0, -2.4, 0, () => roofPatch(kit, { d: 6, y: 3.1, rise: 2.9, over: 1.2 }, 2.6, 3.2, done ? '#6b5b50' : null)); if (!done) note(kit, 5.2, 4.4, -0.2); }),
  stationseats: (kit, _b, done, g) => on(kit, 'station', g, () => {
    if (!done) { note(kit, -7, 5.4); return; }
    for (const [i, x] of [-11, -7.6, -4.2].entries()) table(kit, x, 5 + (i % 2) * 1.2, ['#3f7a6a', '#d9674e', '#d3a23c'][i], ['#f0e6cc', '#3f7a6a', '#d9674e'][i]);
    planter(kit, -13.4, 4.6, 1.8, true, 1, Math.PI / 2); planter(kit, -2, 7, 1.8, true, 4, Math.PI / 2);
  }),
  foxgate: (kit, _b, done, g) => on(kit, 'foxshrine', g, () => { if (done) kit.at(STONE.x, 0, STONE.z, 0.3, () => { kit.box('stone', '#99948a', 0.8, 0.24, 0.62, 0, 0.1, 0, { solid: true }); kit.box('stone', '#aaa59a', 0.92, 0.07, 0.74, 0, 0.23, 0); }); for (let i = 0; i < 9; i++) kit.at(Math.sin(i * 0.5) * 0.25, 0, 5.6 - i * 1.05, Math.sin(i * 0.8) * 0.04, () => { if (done || i % 4 !== 1) torii(kit, 0.86, done ? (i % 3 === 1 ? '#a93a28' : '#c8412e') : ['#a08a78', '#94796a', '#a88f80'][i % 3]); else for (const s of [-1, 1]) kit.cyl('plain', '#94796a', 0.11, 0.14, 2.4, s * 1.18, 1.2, 0, { rz: s * -0.045, thin: true }); }); }),
  passrail: (kit, _b, done, g) => on(kit, 'passview', g, () => {
    if (done) { for (const x of [4.3, 6, 7.7]) kit.cyl('timber', '#b98d60', 0.08, 0.09, 1.1, x, 0.5, -4.8, { seg: 7 }); for (const y of [0.5, 0.95]) kit.box('timber', '#c69a6a', 4.4, 0.11, 0.08, 5.7, y, -4.8); planter(kit, 6.4, -3.2, 1.6, true, 3); return; }
    for (let i = 0; i < 12; i++) { const t = i / 11; kit.box('plain', '#d8c9a0', 0.4, 0.035, 0.035, 3.9 + t * 3.9, 0.92 - Math.sin(t * Math.PI) * 0.28, -4.8, { rz: Math.cos(t * Math.PI) * -0.22 }); }
    for (const t of [0.3, 0.6]) kit.box('plain', '#d9563f', 0.03, 0.3, 0.12, 3.9 + t * 3.9, 0.52, -4.8);
    for (const x of [3.9, 7.8]) kit.cyl('timber', '#8a6a4c', 0.08, 0.09, 1.1, x, 0.5, -4.8, { seg: 7 });
  }),
  beachhut: (kit, _b, done, g) => { on(kit, 'beachstop', g, () => kit.at(-5.6, 0, 1.2, 0.15, () => {
    const wall = done ? '#5fa3b5' : '#8d8f86';
    for (const x of [-1.4, 1.4]) for (const z of [-1, 1]) kit.box('timber', done ? '#f4f1e6' : '#7d6a55', 0.12, 2.3, 0.12, x, 1.15, z, { thin: true });
    kit.box('planks', wall, 2.8, done ? 2.2 : 1.5, 0.08, 0, done ? 1.1 : 0.75, -1, { solid: true }); for (const s of [-1, 1]) kit.box('planks', wall, 0.08, done ? 2.2 : 1.1, 2, s * 1.4, done ? 1.1 : 0.55, 0, { solid: true });
    kit.box('planks', done ? '#f4f1e6' : '#8a745c', 2.8, 0.95, 0.08, 0, 0.48, 1, { solid: true }); kit.box('planks', done ? '#c69a6a' : '#8a745c', 3, 0.07, 0.5, 0, 0.98, 1.1);
    if (!done) { kit.box('planks', '#8a745c', 2.6, 0.06, 0.5, 0.3, 0.2, 0.1, { rz: 0.2 }); kit.at(0, 0, 0, 0, () => note(kit, 2, 1.8)); return; }
    for (let i = 0; i < 8; i++) kit.box('plain', i % 2 ? '#f4f1e6' : '#d9563f', 0.42, 0.06, 2.9, -1.47 + i * 0.42, 2.42, 0.2, { rx: 0.09 });
    board(kit, 'icehut', '氷', 0, 1.95, 1.12, 0.7, '#f7fafa', '#c8412e', 0.6);
    for (let i = 0; i < 4; i++) kit.cyl('plain', ['#e2574c', '#6fbf5a', '#f2c14e', '#5aa0d8'][i], 0.05, 0.05, 0.26, -0.9 + i * 0.16, 1.14, 1.05, { seg: 10 });
    lantern(kit, -1.2, 2, 1.25, 0.15); lantern(kit, 1.2, 2, 1.25, 0.15);
    // The machine: a wheel to turn, and a block under it
    kit.box('metal', '#3f6f7a', 0.3, 0.05, 0.3, 0.75, 1.04, 1.05); kit.box('metal', '#3f6f7a', 0.05, 0.5, 0.08, 0.75, 1.28, 0.95); kit.box('metal', '#3f6f7a', 0.22, 0.06, 0.24, 0.75, 1.52, 1.03); kit.box('plain', '#dff0f4', 0.15, 0.13, 0.15, 0.75, 1.42, 1.05);
    kit.geo('metal', '#c8412e', new TorusGeometry(0.13, 0.014, 6, 20), 0.89, 1.42, 1.02, { ry: Math.PI / 2 });
  }));
    if (done) on(kit, 'beachstop', g, () => kit.at(-0.6, 0, -5.2, 0, () => {
    // A bench in a red cloth, under a paper parasol, looking at the sea
    kit.box('timber', '#8f6c4b', 1.9, 0.06, 0.62, 0, 0.38, 0, { solid: true }); for (const x of [-0.8, 0.8]) for (const z of [-0.23, 0.23]) kit.box('timber', '#7a5a3e', 0.07, 0.36, 0.07, x, 0.18, z);
    kit.seat(0, 0.435, 0.05, 0, 1.9, true); kit.box('plain', '#b8372c', 1.7, 0.025, 0.66, 0, 0.42, 0); for (const s of [-1, 1]) kit.box('plain', '#b8372c', 1.7, 0.2, 0.02, 0, 0.33, s * 0.33);
    kit.cyl('timber', '#5b4334', 0.025, 0.03, 2.5, 1.25, 1.25, 0.45, { seg: 8, thin: true }); kit.cyl('plain', '#c8412e', 0.05, 1.45, 0.42, 1.0, 2.42, 0.25, { seg: 24, rx: -0.12, rz: 0.12 });
    }));
  },
  grocer: (kit, _b, done, g) => on(kit, 'grocer', g, () => {
    const f = 2.45;
    if (!done) {
      kit.box('corrugated', '#9aa09a', 7.9, 3, 0.07, 0, 1.65, f + 0.05, { solid: true });
      signFace(kit, registerSign('fixnote2', signTexture('当分休業', { bg: '#fbf6e6', fg: '#3b4a4a', w: 384, h: 192 })), 0.9, 0.45, 1.2, 1.5, f + 0.1);
      return;
    }
    // A long table with legs to it, and shelves against the back wall with something on them
    kit.box('planks', '#b98d60', 7.4, 0.06, 1, 0, 1, f - 1.6); for (let i = 0; i < 5; i++) for (const e of [-0.42, 0.42]) kit.box('timber', '#8d6a48', 0.08, 0.84, 0.08, -3.55 + i * 1.775, 0.56, f - 1.6 + e);
    const back = f - 6.42;
    for (let k = 0; k < 3; k++) kit.box('planks', '#b98d60', 7.4, 0.05, 0.4, 0, 0.6 + k * 0.6, back); for (let i = 0; i < 5; i++) kit.box('timber', '#8d6a48', 0.06, 1.95, 0.38, -3.6 + i * 1.8, 1.12, back);
    for (let i = 0; i < 39; i++) { const k = i % 3, x = -3.3 + Math.floor(i / 3) * 0.55, y = 0.63 + k * 0.6; if (Math.abs(((x + 3.6) % 1.8) - 0.9) > 0.68) continue; if ((i * 5) % 7 < 4) { kit.cyl('plain', ['#e6dcc0', '#b5573f', '#7d9a5c', '#d8a840'][(i * 3) % 4], 0.085, 0.085, 0.22, x, y + 0.11, back + 0.02, { seg: 12 }); kit.cyl('plain', '#f3ede0', 0.088, 0.088, 0.03, x, y + 0.235, back + 0.02, { seg: 12 }); } else kit.box('plain', ['#c9b58a', '#a98c62', '#dcd3bd'][i % 3], 0.34, 0.24, 0.28, x, y + 0.12, back + 0.02); }
    for (let i = 0; i < 9; i++) kit.box('plain', i % 2 ? '#f3ede0' : '#4d8a55', 0.88, 0.05, 1.9, -3.52 + i * 0.88, 2.76, f + 0.9, { rx: 0.22 });
    crates(kit, -2.3, f + 0.9, 4); crates(kit, 2.1, f + 0.9, 4); crates(kit, 0, f - 1.2, 5);
    for (const x of [-2.4, 0, 2.4]) { kit.geo('glow', '#ffe6b8', new SphereGeometry(0.12, 12, 8), x, 2.3, f + 0.5); kit.geo('metal', '#3f4a4a', new CylinderGeometry(0.05, 0.22, 0.12, 14), x, 2.43, f + 0.5); kit.lamp(x, 2.2, f + 0.6, 0.8); }
    planter(kit, 3.6, f + 2, 1.3, true, 2); counter(kit, COUNTERS.grocer!);
    kit.geo('plain', '#c8412e', new TorusGeometry(0.12, 0.03, 6, 14), -3.7, 2.1, f + 0.12);
  }),
};
export { bench, note, planter, lampPost };
