import { COUNTERS, office, type Counter } from './counters';
import { SphereGeometry } from 'three';
import { bench, body, gable, pent, pottedPlants, sash, signFace, TILE, vendingMachine, WOOD } from './Buildings';
import { bicycle, downpipe, gasBottles, weeds, woodpile } from './Details';
import type { Kit } from './Kit';
import { heapShape, heapSize } from '../vehicle/earth';
import { registerSign } from './materials';
import { signTexture } from './textures';
import { lantern, noren } from './VillageBuildings';

/** The mainland's landmarks. Ground at y = 0, front facing +z, centred on the plot. */

const STEEL = '#8f9693';
export function board(kit: Kit, name: string, text: string, x: number, y: number, z: number, w: number, bg: string, fg = '#f6f1e2', h = w * 0.16) {
  const s = registerSign(name, signTexture(text, { bg, fg, w: 1024, h: Math.round((1024 * h) / w) }));
  kit.box('plain', bg, w + 0.2, h + 0.14, 0.08, x, y, z);
  signFace(kit, s, w, h, x, y, z + 0.05);
}
const VEG = ['#d8452f', '#5d8f3c', '#5a3a6e', '#e2812f', '#efeee2', '#efc23a'];
export function crates(kit: Kit, x: number, z: number, n: number, ry = 0) {
  kit.at(x, 0, z, ry, () => {
    kit.box('planks', '#a97d55', n * 0.62 + 0.2, 0.62, 0.86, 0, 0.31, 0, { solid: true });
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.62;
      kit.box('plain', '#c8a878', 0.54, 0.12, 0.74, u, 0.68, 0, { rx: 0.12 });
      for (let k = 0; k < 9; k++) kit.geo('plain', VEG[(i * 2 + n) % 6], new SphereGeometry(0.085, 7, 5), u + ((k % 3) - 1) * 0.16, 0.77 - Math.floor(k / 3) * 0.025, (Math.floor(k / 3) - 1) * 0.2);
    }
  });
}
/** White lines on the forecourt. */
function bays(kit: Kit, x: number, z: number, n: number, depth = 4.6) { for (let i = 0; i <= n; i++) kit.box('plain', '#e4e2d8', 0.1, 0.015, depth, x + (i - n / 2) * 2.7, 0.045, z); }

/** Nogawa's roadside station: a long tiled hall, an open market under the eaves, and somewhere to sit. */
export function station(kit: Kit) {
  const w = 19, d = 7.4, h = 3.3;
  kit.box('concrete', '#a9a69c', 32, 0.3, 11, 0, -0.12, 6.2, { solid: true });
  bays(kit, 6, 8.6, 6);
  kit.at(-2, 0, -5.4, 0, () => {
    kit.box('concrete', '#bdb6a8', w + 0.6, 0.6, d + 0.6, 0, -0.14, 0, { solid: true });
    body(kit, w, h, d, 0.16, { wall: '#ece3cc', board: '#5a4232', boards: 1.1 });
    const f = d / 2 + 0.06;
    for (const x of [-7, -3.4, 3.4, 7]) sash(kit, 3, 2, x, 1.35, f, { panes: 4 });
    sash(kit, 2.8, 2.3, 0, 1.4, f, { panes: 2, frame: '#7a5a41' });
    for (const s of [-1, 1]) sash(kit, 2.2, 1.2, s * (w / 2 + 0.05), 1.8, 0, { ry: (s * Math.PI) / 2, panes: 3 });
    gable(kit, { w, d, y: h + 0.16, rise: 2.8, over: 1.3, tile: TILE.grey, wallColor: '#ece3cc' });
    kit.at(0, 0, 0, 0, () => pent(kit, w + 1.4, h + 0.1, d / 2 - 0.1, 3, TILE.grey));
    for (let i = 0; i < 6; i++) kit.box('timber', WOOD, 0.2, 2.5, 0.2, -9 + i * 3.6, 1.25, f + 2.5, { solid: true });
    board(kit, 'station', '道の駅 野川', 0, 4.15, f + 1.6, 6.2, '#3f6b46');
    noren(kit, 'stationNoren', '産直市場', '#7a3b2c', 2.6, 0, 2.55, f + 0.3);
    for (const x of [-7.4, -4.6, 4.6]) crates(kit, x, f + 1.1, 4);
    for (const x of [-6, 0, 6]) { lantern(kit, x, 2.3, f + 2.2, 0.16); }
    pottedPlants(kit, 6.6, f + 1.3, 4);
  });
  // Your own stall, waiting by the end of the hall
  kit.at(11.6, 0, -3, -0.12, () => {
    for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.8]) kit.box('timber', WOOD, 0.12, 2.3 + (z > 0 ? 0.15 : 0), 0.12, x, 1.15, z, { thin: true });
    for (let i = 0; i < 7; i++) kit.box('plain', i % 2 ? '#f3ede0' : '#4f7d5a', 0.52, 0.05, 2.4, -1.56 + i * 0.52, 2.42, 0.1, { rx: -0.08 });
    kit.box('planks', '#a97d55', 3, 0.08, 1, 0, 0.82, 0.1, { solid: true }); kit.box('planks', '#8f6c4b', 3, 0.7, 0.08, 0, 0.42, 0.56);
    board(kit, 'stall', '軽トラ市', 0, 2.02, 0.98, 1.7, '#7a3b2c');
  });
  vendingMachine(kit, -13.2, -3.4, '#c8372d'); vendingMachine(kit, -14.4, -3.4, '#2f5f9a');
  bench(kit, -13, 1, 0.2); bench(kit, 9.6, -0.4, 0);
  kit.box('concrete', '#d8d2c4', 4.4, 2.9, 3.6, 14.2, 1.45, -8.4, { solid: true }); kit.box('tiles', TILE.grey, 5.2, 0.14, 4.4, 14.2, 3, -8.4, { rx: 0.05 });
  for (const s of [-1, 1]) kit.box('plain', s < 0 ? '#3c6f9a' : '#b8432f', 0.9, 2, 0.05, 14.2 + s * 1.1, 1.1, -6.57);
  // The tall sign you see from the road
  kit.cyl('metal', '#c9ccc6', 0.12, 0.16, 6.4, -14.6, 3.2, 9.6, { seg: 10, solid: true });
  kit.at(-14.6, 0, 9.6, Math.PI / 2, () => { for (const r of [0, Math.PI]) kit.at(0, 0, 0, r, () => { board(kit, 'stationTall', '道の駅', 0, 5.8, 0.14, 2.6, '#1f4f86', '#fff', 1); board(kit, 'stationTall2', '野川', 0, 4.7, 0.14, 2.6, '#3f6b46', '#fff', 0.9); }); });
}

/** Hamasaki's fish hall: a big open shed with its back to the water. */
export function fishHall(kit: Kit) {
  const w = 22, d = 10, h = 4.6;
  kit.box('concrete', '#c3beb1', w + 1, 0.2, d + 1.4, 0, -0.02, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) kit.box('metal', '#6f8790', 0.26, h, 0.26, -w / 2 + (i * w) / 5, h / 2, (s * d) / 2, { solid: true });
  kit.box('corrugated', '#9db4ba', w, h - 1.4, 0.1, 0, h / 2 + 0.7, -d / 2); kit.box('concrete', '#c9c4b7', w, 1.4, 0.2, 0, 0.7, -d / 2, { solid: true });
  for (const s of [-1, 1]) kit.box('corrugated', '#9db4ba', 0.1, h, d, (s * w) / 2, h / 2, 0, { solid: true });
  gable(kit, { w, d, y: h, rise: 2.2, over: 0.9, tile: '#5f7f8c', mat: 'corrugated', wall: 'corrugated', wallColor: '#9db4ba' });
  board(kit, 'fishhall', '浜崎魚市場', 0, h - 0.75, d / 2 + 1, 9, '#245a78');
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    kit.box('metal', '#c3cac9', 3.4, 0.08, 1.3, x, 0.82, -1.4, { solid: true }); for (const u of [-1.5, 1.5]) kit.box('metal', '#9aa3a2', 0.08, 0.8, 1.1, x + u, 0.4, -1.4);
    for (let i = 0; i < 4; i++) { kit.box('plain', '#f1efe8', 0.7, 0.16, 1, x - 1.2 + i * 0.8, 0.94, -1.4); for (let k = 0; k < 3; k++) kit.geo('plain', ['#7f98a6', '#d98b80', '#5d7f92'][(i + k) % 3], new SphereGeometry(0.08, 8, 5).scale(1, 0.6, 2.9), x - 1.4 + i * 0.8 + k * 0.2, 1.04, -1.4); }
  }
  for (let i = 0; i < 7; i++) kit.box('plain', i % 2 ? '#e08a3c' : '#3f7fa0', 0.95, 0.5, 0.7, 8.6 - (i % 2) * 1.05, 0.25 + Math.floor(i / 2) * 0.5, -3.7);
  kit.solid(2.1, 2, 0.8, 8.1, 1, -3.7);
  for (const x of [-6, 0, 6]) { kit.box('glow', '#fff6e0', 1.6, 0.08, 0.18, x, h - 0.4, 0); kit.lamp(x, h - 0.8, 0.6, 1.1); }
  for (const s of [-1, 1]) downpipe(kit, s * (w / 2 - 0.2), h - 0.1, d / 2 + 0.14, 0.4);
}

/** Timber, tools, tiles and paint, stacked where you can back a truck up to it. */
export function depot(kit: Kit) {
  const w = 15, d = 8, h = 4.2;
  kit.box('concrete', '#a9a69c', 25, 0.3, 9, 0, -0.12, 4.6, { solid: true }); bays(kit, 6, 6.2, 3);
  kit.at(-3.6, 0, -4, 0, () => {
    kit.box('concrete', '#b3ad9f', w + 0.3, 0.6, d + 0.3, 0, -0.14, 0, { solid: true });
    // The front is in pieces, round a little office that serves through a window
    const c = COUNTERS.depot!, at = c.x + 3.6, deep = 1.9, high = 2.5, WALL = '#d9c9a0', y = h / 2 + 0.15, l = at - c.w / 2 + w / 2, r = w / 2 - at - c.w / 2, z = (d - deep) / 2;
    kit.box('corrugated', WALL, w, h, d - deep, 0, y, -deep / 2, { solid: true });
    kit.box('corrugated', WALL, l, h, deep, -w / 2 + l / 2, y, z, { solid: true }); kit.box('corrugated', WALL, r, h, deep, w / 2 - r / 2, y, z, { solid: true });
    kit.box('corrugated', WALL, c.w, h + 0.15 - high, deep, at, (h + 0.15 + high) / 2, z);
    kit.at(at, 0, d / 2, 0, () => office(kit, c, deep, high, WALL, '#a2402c'));
    gable(kit, { w, d, y: h + 0.15, rise: 1.5, over: 0.5, tile: '#7d5a48', mat: 'corrugated', wall: 'corrugated', wallColor: '#d9c9a0' });
    const f = d / 2 + 0.05;
    sash(kit, 5, 2.4, -3, 1.45, f, { panes: 5, frame: STEEL });
    board(kit, 'depot', '浜崎建材', -1, 3.6, f + 0.1, 8, '#a2402c');
    kit.box('corrugated', '#7f8f8c', 3.2, 3.3, 0.1, 5.4, 1.8, f); kit.box('glow', '#fff6e0', 4, 0.08, 0.3, -1, 3, f + 0.3); kit.lamp(-1, 2.8, f + 1.2, 1);
    // Paint tins and brooms by the door
    for (let i = 0; i < 6; i++) kit.cyl('plain', ['#3f7fa0', '#c7392c', '#efc23a', '#f3efe4', '#5d8f3c', '#8c4a86'][i], 0.17, 0.17, 0.34, -5.8 + (i % 3) * 0.4, 0.33 + Math.floor(i / 3) * 0.36, f + 0.5, { seg: 14 });
  });
  // Racks of cedar boards, tiles on pallets, bags of cement
  kit.at(8.8, 0, -4.6, 0, () => {
    for (const x of [-2.2, 0, 2.2]) for (const z of [-1.2, 1.2]) kit.box('metal', '#4f6f7c', 0.12, 3.4, 0.12, x, 1.7, z, { thin: true });
    for (let r = 0; r < 3; r++) { for (const x of [-2.2, 0, 2.2]) kit.box('metal', '#4f6f7c', 0.1, 0.1, 2.4, x, 0.4 + r * 1.05, 0); for (let i = 0; i < 6; i++) kit.box('timber', ['#d3ac78', '#c79c66', '#dbb888'][(i + r) % 3], 4.9, 0.12, 0.34, 0, 0.52 + r * 1.05 + (i % 2) * 0.13, -0.8 + Math.floor(i / 2) * 0.7); }
    kit.solid(4.8, 3.3, 2.5, 0, 1.6, 0); kit.box('corrugated', '#8b9a94', 5.4, 0.08, 3.4, 0, 3.5, 0, { rx: 0.08 });
  });
  for (const [x, c] of [[-10.6, '#d3ac78'], [-9, '#c79c66'], [-7.4, '#dbb888']] as const) { kit.box('timber', '#a58a63', 1.2, 0.14, 1.2, x, 0.12, 1.6); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) kit.box('timber', c, i % 2 ? 1.05 : 0.23, 0.09, i % 2 ? 0.23 : 1.05, x + (i % 2 ? 0 : (j - 1.5) * 0.26), 0.24 + i * 0.1, 1.6 + (i % 2 ? (j - 1.5) * 0.26 : 0)); kit.solid(1.2, 0.8, 1.2, x, 0.4, 1.6); }
}

/** Somewhere to dig: a cut in the hill behind, a heap of good earth, and a hut to keep the kettle in. */
export function earthYard(kit: Kit) {
  // Banks of earth round the back, where the digging has been going on for years
  const mound = (x: number, z: number, r: number, h: number) => { const g = heapShape(1, Math.round(r * 90), () => 0), k = heapSize(1); g.scale(r / k.r, h / k.h, (r * 0.86) / k.r); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r / k.r, uv.getY(i) * r / k.r); kit.geo('soil', '#efe4d6', g, x, -0.02, z); };
  mound(-6.4, -4.7, 2.9, 1.8); mound(-8.7, -6.2, 2.6, 1.4); mound(-4, -7, 2.4, 1.05);
  kit.solid(3.4, 1.6, 2.8, -6.6, 0.5, -5); kit.solid(3, 1.2, 2.4, -8.7, 0.3, -6.3); kit.solid(2.6, 0.9, 2, -4, 0.2, -7.1);
  kit.geo('stone', '#b9b0a0', new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.9, 0.8, 1.65), 9, -0.06, -6.2); kit.solid(2.2, 0.9, 1.8, 9, 0.2, -6.2);
  // Old sleepers along the sides
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box('timber', i % 2 ? '#5a4636' : '#665040', 0.24, 0.24, 2.4, s * 11.8, 0.1, -7 + i * 2.6, { solid: true, ry: 0.03 * (i % 3 - 1) });
  kit.at(7.4, 0, -4, -0.22, () => {
    kit.box('corrugated', '#7d8f86', 3, 2.3, 2.3, 0, 1.2, 0, { solid: true }); kit.box('corrugated', '#6f5a48', 3.5, 0.07, 2.9, 0, 2.46, 0.1, { rx: 0.09 });
    kit.box('planks', '#6b4f38', 0.85, 1.85, 0.06, -0.75, 0.98, 1.17); sash(kit, 1.05, 0.8, 0.62, 1.1, 1.17, { panes: 2, frame: STEEL }); kit.lamp(0, 2.1, 1.6, 0.8);
    board(kit, 'pit', '岩田土場', 0, 2.72, 1.32, 2.6, '#4f6a4a');
    kit.box('planks', '#8a6544', 1.3, 0.05, 0.34, 0.6, 0.43, 1.6); for (const x of [0.1, 1.1]) kit.box('planks', '#7a573a', 0.06, 0.4, 0.3, x, 0.2, 1.6); kit.seat(0.6, 0.46, 1.6, 0, 0.5);
    for (let i = 0; i < 3; i++) kit.cyl('timber', '#a58a63', 0.017, 0.017, 1.45, -1.2 - i * 0.1, 0.74, 1.24, { rx: -0.09 }); for (let i = 0; i < 3; i++) kit.box('metal', '#6e7476', 0.2, 0.26, 0.03, -1.2 - i * 0.1, 0.14, 1.3, { rx: -0.2 });
  });
  // The other half of the business: a little shop with a window, and the kiln beside it
  kit.at(-7.4, 0, 0.6, 0, () => {
    around(kit, COUNTERS.pit!, -7.4, { w: 3.7, h: 2.9, d: 2.8, y: 1.45 }, 'corrugated', '#a9a08a', '#7d4632'); kit.box('corrugated', '#7d4632', 4.2, 0.07, 3.5, 0, 2.98, 0.1, { rx: 0.07 });
    board(kit, 'kiln', '岩田瓦', 0, 2.76, 1.55, 1.9, '#7d4632'); kit.lamp(0, 2.3, 2, 0.8);
  });
  kit.at(-10.55, 0, 0.7, 0, () => {
    kit.cyl('concrete', '#a5674a', 1.02, 1.1, 1.1, 0, 0.5, 0, { seg: 20 }); kit.geo('concrete', '#ad6f50', new SphereGeometry(1.03, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), 0, 1.04, 0); kit.solid(1.9, 1.8, 1.9, 0, 0.9, 0);
    for (let r = 0; r < 5; r++) kit.cyl('plain', '#8a5540', 1.075 - r * 0.014, 1.078 - r * 0.014, 0.018, 0, 0.14 + r * 0.21, 0, { seg: 20 });
    for (const y of [0.32, 0.95]) kit.cyl('metal', '#5b5650', 1.09, 1.1, 0.06, 0, y, 0, { seg: 20 });
    kit.cyl('concrete', '#8f5a42', 0.17, 0.21, 1.5, 0, 2.3, -0.35, { seg: 12 }); kit.box('concrete', '#7b4c38', 0.86, 0.95, 0.2, 0, 0.46, 1.02); kit.box('plain', '#241a17', 0.56, 0.62, 0.05, 0, 0.42, 1.12); kit.box('glow', '#ff9a4a', 0.44, 0.13, 0.03, 0, 0.2, 1.14);
  });
  // Tiles on a pallet, cooling, clear of whoever pulls in off the road
  kit.box('timber', '#a58a63', 1.5, 0.14, 1.1, -10.5, 0.08, 3); for (const [x, c, n] of [[-10.86, TILE.grey, 5], [-10.14, TILE.brown, 4]] as const) for (let i = 0; i < n; i++) kit.box('tiles', c, 0.68, 0.09, 0.95, x, 0.2 + i * 0.1, 3); kit.solid(1.5, 0.7, 1.1, -10.5, 0.35, 3);
  // Two cones and a rope of flags, so people know which way in
  for (const x of [-4.6, 6]) { kit.cyl('plain', '#d9562f', 0.03, 0.16, 0.55, x, 0.29, 7.4, { seg: 14 }); kit.box('plain', '#c94c28', 0.38, 0.04, 0.38, x, 0.03, 7.4); kit.cyl('plain', '#f3efe4', 0.085, 0.108, 0.11, x, 0.34, 7.4, { seg: 14 }); }
}

/** A small petrol station with its canopy lit after dark. */
export function petrol(kit: Kit) {
  kit.box('concrete', '#aaa79d', 21, 0.3, 15.5, 0, -0.12, 0.4, { solid: true });
  kit.at(0, 0, -5.4, 0, () => {
    around(kit, COUNTERS.petrol!, 0, { w: 8.4, h: 3, d: 4, y: 1.5 }, 'concrete', '#ece8dc', '#2f6b8c'); kit.box('plain', '#2f6b8c', 8.8, 0.5, 4.4, 0, 3.1, 0);
    sash(kit, 2.5, 1.5, -2.7, 1.6, 2.05, { panes: 2, frame: STEEL }); sash(kit, 1.15, 2.1, -0.55, 1.15, 2.05, { panes: 1, frame: STEEL }); kit.lamp(0, 2, 3, 0.8);
  });
  for (const x of [-4.6, 4.6]) kit.cyl('metal', '#e8e6dc', 0.17, 0.17, 4.6, x, 2.3, 2, { seg: 12, solid: true });
  kit.box('plain', '#f0ede2', 13, 0.7, 7, 0, 4.9, 2); kit.box('plain', '#d9562f', 13.1, 0.28, 7.1, 0, 4.82, 2);
  for (const x of [-3, 3]) { kit.box('glow', '#fffaf0', 2.6, 0.05, 0.6, x, 4.53, 2); kit.lamp(x, 4.3, 2, 1.3); }
  board(kit, 'petrol', 'はまさき石油', 0, 4.95, 5.52, 5, '#f0ede2', '#2f6b8c');
  for (const x of [-2.4, 2.4]) {
    kit.box('concrete', '#c9c4b7', 1.2, 0.18, 2.6, x, 0.12, 2, { solid: true });
    kit.box('plain', '#d9562f', 0.7, 1.7, 0.5, x, 1.02, 2, { solid: true }); kit.box('plain', '#24272a', 0.5, 0.3, 0.52, x, 1.55, 2); kit.box('plain', '#f3efe4', 0.72, 0.3, 0.52, x, 1.1, 2);
    kit.cyl('plain', '#26272a', 0.03, 0.03, 0.9, x + 0.38, 0.9, 2, { seg: 6 });
  }
  for (let i = 0; i < 5; i++) kit.cyl('plain', '#26272a', 0.3, 0.3, 0.2, 7.4 + (i > 2 ? 0.7 : 0), 0.12 + (i % 3) * 0.2, -4.2, { seg: 16 });
  kit.cyl('metal', '#c9ccc6', 0.1, 0.12, 6.6, -9.4, 3.3, 6.6, { seg: 10, solid: true }); kit.at(-9.4, 0, 6.6, Math.PI / 2, () => { for (const r of [0, Math.PI]) kit.at(0, 0, 0, r, () => board(kit, 'petrolTall', '給油', 0, 6, 0.14, 2, '#d9562f', '#fff', 1.2)); });
}

/** The walls of a shop with an office let into the front of it, `at` off the plot's middle. */
function around(kit: Kit, c: Counter, at: number, b: { w: number; h: number; d: number; y: number }, mat: 'concrete' | 'corrugated', wall: string, trim: string) {
  const deep = 1.9, high = 2.5, x = c.x - at, top = b.y + b.h / 2, l = x - c.w / 2 + b.w / 2, r = b.w / 2 - x - c.w / 2, z = (b.d - deep) / 2;
  kit.box(mat, wall, b.w, b.h, b.d - deep, 0, b.y, -deep / 2, { solid: true });
  kit.box(mat, wall, l, b.h, deep, -b.w / 2 + l / 2, b.y, z, { solid: true }); kit.box(mat, wall, r, b.h, deep, b.w / 2 - r / 2, b.y, z, { solid: true });
  kit.box(mat, wall, c.w, top - high, deep, x, (top + high) / 2, z);
  kit.at(x, 0, b.d / 2, 0, () => office(kit, c, deep, high, wall, trim, mat));
}

/** Two of them, one on top of the other, full of little plastic eggs. */
function capsules(kit: Kit, x: number, z: number) {
  kit.at(x, 0, z, 0, () => {
    kit.solid(0.62, 1.45, 0.5, 0, 0.75, 0);
    for (const [k, color] of [[0, '#d5402f'], [1, '#e0a63c']] as const) kit.at(0, 0.06 + k * 0.7, 0, 0, () => {
      kit.box('plain', color, 0.58, 0.3, 0.46, 0, 0.15, 0); kit.box('plain', color, 0.58, 0.05, 0.46, 0, 0.67, 0); kit.box('plain', color, 0.56, 0.36, 0.03, 0, 0.47, -0.21);
      for (const s of [-1, 1]) for (const t of [-1, 1]) kit.box('plain', color, 0.03, 0.4, 0.03, s * 0.275, 0.47, t * 0.215);
      kit.fine(() => { for (let i = 0; i < 24; i++) kit.geo('plain', ['#f3efe4', '#3c78b8', '#d5402f', '#4c9a5c', '#e9b53a', '#d98b80'][(i * 5 + k) % 6], new SphereGeometry(0.052, 8, 6), -0.21 + (i % 5) * 0.105, 0.355 + Math.floor(i / 10) * 0.085, i % 10 < 5 ? 0.12 : 0.01); });
      kit.cyl('metal', '#d6d9d4', 0.075, 0.075, 0.03, 0.02, 0.17, 0.24, { rx: Math.PI / 2, seg: 18 }); kit.box('metal', '#b9bdb8', 0.12, 0.025, 0.03, 0.02, 0.17, 0.265); kit.box('plain', '#2c2d30', 0.13, 0.1, 0.02, -0.19, 0.1, 0.232); kit.box('plain', '#f6f1e2', 0.12, 0.13, 0.012, 0.2, 0.16, 0.232);
    });
    kit.lamp(0, 1.2, 0.8, 0.35);
  });
}

/** Open all hours. The brightest thing on the coast after dark. */
export function konbini(kit: Kit) {
  const w = 13, d = 7.6, h = 3.5;
  kit.box('concrete', '#a5a299', 19.5, 0.3, 8.6, 0, -0.12, 3.6, { solid: true }); bays(kit, 0, 5.4, 6, 4);
  kit.at(0, 0, -4, 0, () => {
    // Served through a window at the end, so nobody has to park, get out and go in
    around(kit, COUNTERS.konbini!, 0, { w, h, d, y: h / 2 + 0.1 }, 'concrete', '#e8e5da', '#2f7d5c');
    const f = d / 2 + 0.05;
    kit.box('glow', '#fdf8ea', 8.5, 2.1, 0.04, -1.75, 1.35, f); kit.box('glow', '#fdf8ea', 0.75, 2.1, 0.04, 5.65, 1.35, f); for (let i = 0; i <= 5; i++) kit.box('metal', '#c9cdc9', 0.08, 2.3, 0.1, -6 + i * 1.7, 1.35, f + 0.03);
    capsules(kit, 1.5, f + 0.42);
    for (let i = 0; i < 6; i++) kit.box('plain', ['#c8574a', '#4d7a8c', '#e0b04a', '#6b8f5a'][i % 4], 0.8, 0.75, 0.03, -5.4 + i * 1.02, 0.7, f + 0.02);
    kit.box('plain', '#f4f1e6', w + 0.3, 0.95, 0.4, 0, 3.1, f + 0.12); kit.box('plain', '#2f7d5c', w + 0.32, 0.18, 0.42, 0, 3.3, f + 0.12); kit.box('plain', '#d9782f', w + 0.32, 0.12, 0.42, 0, 2.82, f + 0.12);
    board(kit, 'konbini', 'マルハマ', 0, 3.06, f + 0.34, 3.6, '#f4f1e6', '#2f7d5c', 0.42);
    for (const x of [-4, 0, 4]) kit.lamp(x, 2, f + 1.6, 1.1);
    kit.box('metal', '#b4bab6', 2, 0.9, 1.4, 3, h + 0.6, -1);
    for (let i = 0; i < 3; i++) kit.box('plain', ['#4d7a8c', '#c8574a', '#6b8f5a'][i], 0.55, 0.95, 0.5, -5.5 + i * 0.6, 0.55, f + 0.5);
  });
  bicycle(kit, -7.2, 1.4, 0.2, '#b8b4a2'); bench(kit, 7.6, 0.4, 0);
}

/** Okuyama's one shop: everything from rice crackers to roof nails, and a stove in the corner. */
export function upStore(kit: Kit) {
  const w = 9.6, d = 6, h = 2.9;
  kit.at(-1, 0, -2.4, 0, () => {
    kit.box('stone', '#a8a294', w + 0.4, 0.8, d + 0.4, 0, -0.2, 0, { solid: true });
    body(kit, w, h, d, 0.2, { wall: '#d9cba8', board: '#4a3426', boards: 1.5 });
    const f = d / 2 + 0.06;
    sash(kit, 5.4, 2.1, -1.2, 1.35, f, { panes: 5 }); sash(kit, 1.8, 1.1, 3.4, 1.8, f, { panes: 2, shoji: true }); kit.lamp(-1, 1.9, f + 1, 0.8);
    gable(kit, { w, d, y: h + 0.2, rise: 2.9, over: 1.2, tile: '#6d5a4c', mat: 'corrugated', wall: 'planks', wallColor: '#5b4433' });
    kit.at(0, 0, 0, 0, () => pent(kit, w, 2.9, d / 2 - 0.1, 1.8, '#6d5a4c', 'corrugated'));
    board(kit, 'upstore', '奥山商店', -0.8, 3.5, f + 1.1, 3.8, '#e6d8b4', '#4a3426');
    crates(kit, -3.4, f + 0.9, 3); noren(kit, 'tofu', 'とうふ', '#33557a', 1.4, 2.9, 2.4, f + 0.4);
    kit.cyl('metal', '#5a5f60', 0.1, 0.1, 2.6, 3.6, h + 2.6, -1.4, { seg: 10 }); kit.cyl('metal', '#5a5f60', 0.2, 0.2, 0.16, 3.6, h + 3.9, -1.4, { seg: 10 });
  });
  woodpile(kit, 5.4, -1.6, 0.05, 14); vendingMachine(kit, 5.4, 2.2, '#2f5f9a', -0.2); bench(kit, 1.2, 2.5, 0); gasBottles(kit, -6.2); weeds(kit, -5.6, 4, -5.8, 77);
}

/** Two foxes in the cedars. The row of gates in front of them is something to mend, so it's drawn with the rest of those. */
export function foxShrine(kit: Kit) {
  for (let i = 0; i < 9; i++) kit.box('stone', i % 2 ? '#a29d90' : '#8f8b80', 1.3, 0.12, 0.8, Math.sin(i) * 0.12, 0.02, 5.6 - i * 1.1);
  kit.at(0, 0, -5.2, 0, () => {
    kit.box('stone', '#98948a', 3, 0.7, 2.2, 0, 0.3, 0, { solid: true }); kit.box('planks', '#7a4a34', 1.7, 1.4, 1.2, 0, 1.35, -0.1, { solid: true }); sash(kit, 0.9, 0.8, 0, 1.4, 0.52, { panes: 2, shoji: true });
    gable(kit, { w: 1.9, d: 1.6, y: 2.05, rise: 0.8, over: 0.5, tile: '#5d4a3c', mat: 'corrugated', wall: 'planks', wallColor: '#7a4a34' });
    for (const s of [-1, 1]) { // foxes
      const g = (r: number, sx: number, sy: number, sz: number, y: number, z: number, color = '#ded9cb') => kit.geo('plain', color, new SphereGeometry(r, 10, 8).scale(sx, sy, sz), s * 1.75, y, z);
      kit.box('stone', '#8f8b80', 0.6, 0.6, 0.7, s * 1.75, 0.3, 1.1, { solid: true });
      g(0.2, 0.85, 1.5, 1, 0.88, 1.05); g(0.14, 0.9, 1, 1.25, 1.28, 1.2); g(0.05, 0.6, 1.8, 0.5, 1.45, 1.12); g(0.11, 0.8, 2.6, 0.8, 0.95, 0.72); g(0.16, 0.95, 0.35, 0.95, 1.12, 1.12, '#cf4434');
    }
    lantern(kit, -1, 1.9, 0.9, 0.13, '#ffc890'); lantern(kit, 1, 1.9, 0.9, 0.13, '#ffc890');
  });
}

/** A lay-by on the way up to the pass, where the hill drops away: a rail, a map board and the whole valley. */
export function passView(kit: Kit) {
  kit.box('concrete', '#b1ab9d', 16, 0.3, 6, 0, -0.12, 2.6, { solid: true }); bays(kit, 2.4, 3, 3, 4.4);
  // Most of the rail. The far end is somebody's job, some day
  for (let i = -4; i <= 2; i++) kit.cyl('timber', '#8a6a4c', 0.08, 0.09, 1.1, i * 1.9, 0.5, -4.8, { seg: 7 });
  for (const y of [0.5, 0.95]) kit.box('timber', '#a07c58', 11.6, 0.11, 0.08, -2, y, -4.8); kit.solid(15.6, 1.2, 0.2, 0, 0.6, -4.8);
  bench(kit, -3.4, -2.6, Math.PI); bench(kit, 3.4, -2.6, Math.PI);
  kit.at(-6.4, 0, 1.2, 0.5, () => { for (const x of [-1, 1]) kit.box('timber', WOOD, 0.12, 2, 0.12, x, 1, 0, { thin: true }); board(kit, 'passview', '奥山峠 展望台', 0, 1.6, 0.06, 2.1, '#4a5a3c'); });
  vendingMachine(kit, 7, -0.4, '#c8372d', -0.3);
}

/** Two benches, a shower tap and the smell of somebody's sunscreen. */
export function beachStop(kit: Kit) {
  kit.box('concrete', '#c4bca8', 16, 0.3, 5.4, 0, -0.12, 3.6, { solid: true });
  for (const s of [-1, 1]) kit.at(s * 4.2, 0, -2.6, 0, () => {
    for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) kit.box('timber', WOOD, 0.13, 2.4, 0.13, x, 1.2, z, { thin: true });
    kit.box('thatch', '#b89f6c', 3.9, 0.22, 3.1, 0, 2.5, 0); kit.box('timber', '#a07c58', 2.2, 0.07, 0.8, 0, 0.72, 0, { solid: true }); for (const z of [-0.8, 0.8]) kit.box('timber', '#8f6c4b', 2.2, 0.06, 0.34, 0, 0.42, z, { solid: true }); for (const s of [-1, 1]) kit.seat(0, 0.45, s * 0.84, s > 0 ? Math.PI : 0, 2.2, true);
  });
  vendingMachine(kit, 0, -0.4, '#2f7d9a'); kit.cyl('metal', '#c9ccc6', 0.05, 0.05, 2.2, 7, 1.1, -1, { seg: 8, thin: true });
  for (let i = 0; i < 3; i++) kit.geo('plain', ['#e8743b', '#3f9bb0', '#f2ede0'][i], new SphereGeometry(1, 14, 8).scale(0.26, 1.3, 0.05), -7 + i * 0.6, 1.25, -2.4, { rx: -0.12 });
}

/** A greengrocer's on the shopping street. Whether it's open is up to you. */
export function grocer(kit: Kit) {
  const w = 8.4, d = 7, h = 3, z = -1;
  kit.box('concrete', '#bdb6a8', w + 0.2, 0.7, d + 0.4, 0, -0.2, z, { solid: true });
  kit.box('plaster', '#d8cfba', w, h, 0.2, 0, 0.15 + h / 2, z - d / 2 + 0.1, { solid: true }); for (const s of [-1, 1]) kit.box('plaster', '#d8cfba', 0.2, h, d, (s * w) / 2, 0.15 + h / 2, z, { solid: true });
  kit.box('plain', '#4b423a', w - 0.4, h, 0.04, 0, 0.15 + h / 2, z - d / 2 + 0.23); kit.box('concrete', '#a7a194', w + 0.1, 0.2, d, 0, h + 0.2, z, { solid: true });
  kit.box('plaster', '#cfc4a8', w - 0.2, 2.5, d - 1, 0, h + 1.5, z - 0.3); for (const x of [-2, 2]) sash(kit, 2.2, 1.15, x, h + 1.7, z + d / 2 - 0.76, { panes: 2 });
  kit.at(0, 0, z - 0.3, 0, () => gable(kit, { w: w - 0.2, d: d - 1, y: h + 2.75, rise: 1.6, over: 0.5, tile: TILE.brown, wallColor: '#cfc4a8' }));
  board(kit, 'grocer', '八百屋 まる新', 0, h + 0.62, z + d / 2 + 0.06, 6.4, '#3f6b46', '#f6f1e2', 0.7);
}

/** The old harbour light: a stone lantern as tall as a house, from before there was a lighthouse. */
export function stoneLight(kit: Kit) {
  for (let i = 0; i < 3; i++) kit.box('stone', ['#8f8b80', '#98948a', '#a29d90'][i], 4 - i * 0.8, 0.45, 4 - i * 0.8, 0, 0.2 + i * 0.42, 0, { solid: true });
  kit.box('stone', '#a29d90', 1.1, 1.7, 1.1, 0, 2.05, 0, { solid: true }); kit.box('stone', '#8f8b80', 1.9, 0.25, 1.9, 0, 3, 0);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) kit.box('timber', WOOD, 0.14, 1.1, 0.14, x, 3.65, z);
  kit.box('glow', '#ffd9a0', 0.8, 0.8, 0.8, 0, 3.6, 0); kit.lamp(0, 3.6, 0, 1.2);
  gable(kit, { w: 1.7, d: 1.7, y: 4.2, rise: 0.8, over: 0.45, tile: TILE.grey, wall: 'planks', wallColor: WOOD });
  bench(kit, -3.6, 2.6, 0.3); bench(kit, 3.6, 2.6, -0.3);
  board(kit, 'cape', '灯籠岬', 0, 1.5, 4.4, 1.6, '#4a4238'); for (const x of [-0.6, 0.6]) kit.cyl('timber', WOOD, 0.05, 0.05, 1.7, x, 0.8, 4.35, { seg: 7, thin: true });
}
