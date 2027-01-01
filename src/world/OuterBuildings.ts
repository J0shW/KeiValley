import { SphereGeometry, TorusGeometry } from 'three';
import { behind, braced, logRail, pane, ribbed } from './backs';
import { tea } from './greenery';
import { bench, body, gable, pent, pottedPlants, sash, signFace, TILE, torii, WOOD } from './Buildings';
import { bicycle, doorway, downpipe, gasBottles, letterbox, meter, waterButt, weeds, woodpile } from './Details';
import type { Kit } from './Kit';
import { boulder } from './lumps';
import { registerSign } from './materials';
import { signTexture } from './textures';
import { lantern, noren } from './VillageBuildings';

/** The far side of the island. Same rules as everywhere: ground at y = 0, front facing +z. */

const board = (kit: Kit, key: string, text: string, x: number, y: number, z: number, w = 2.6, bg = '#6b4a34') => {
  const s = registerSign(key, signTexture(text, { bg, fg: '#f6eeda', w: 512, h: 110 }));
  kit.box('planks', '#5a3d2b', w + 0.15, w * 0.24, 0.07, x, y, z);
  signFace(kit, s, w, w * 0.2, x, y, z + 0.045);
};

/** Tea farmer's house, with a deep porch and drying trays. */
export function teahouse(kit: Kit) {
  const w = 8.6, d = 5.8, h = 2.7, base = 0.4;
  kit.at(0, 0, -2, 0, () => {
    kit.box('concrete', '#beb6a7', w + 0.4, base + 0.7, d + 0.4, 0, base / 2 - 0.35, 0, { solid: true });
    body(kit, w, h, d, base, { wall: '#eee3c8', board: '#5f4634' });
    const f = d / 2 + 0.06;
    sash(kit, 3.4, 1.9, -1.5, base + 0.98, f, { panes: 4, shoji: true });
    sash(kit, 1.7, 1.95, 2.6, base + 1, f, { panes: 2 });
    kit.box('planks', '#8a6544', w - 0.2, 0.12, 1.3, 0, base - 0.06, d / 2 + 0.7, { solid: true });
    gable(kit, { w, d, y: base + h, rise: 2.6, over: 1.2, tile: '#8a7350', mat: 'thatch', wall: 'plaster', wallColor: '#eee3c8' });
    behind(kit, w, -d / 2, base, h, 3);
    pent(kit, w, base + 2.6, d / 2 - 0.05, 1.7, TILE.grey);
    noren(kit, 'tea', '霞 茶', '#4d6b3c', 1.9, 2.6, base + 1.85, f + 0.12);
    board(kit, 'teasign', '霞茶園', -1.4, base + 2.32, f + 0.1, 2.2);
    lantern(kit, 4, 2.2, f + 1.2);
  });
  kit.at(0, 0, 1, 0, () => { meter(kit, 3.7, 1.6); downpipe(kit, -4.2, 2.6, 0.1, 0.8); });
  // Leaves drying on round trays
  for (let i = 0; i < 4; i++) {
    const x = -5.6 + (i % 2) * 1.35, z = 3.6 + Math.floor(i / 2) * 1.3;
    kit.cyl('timber', '#b8935c', 0.56, 0.5, 0.07, x, 0.66, z, { seg: 20 }); kit.cyl('turf', '#5d7434', 0.5, 0.5, 0.03, x, 0.71, z, { seg: 18 });
    for (const a of [0, 2.1, 4.2]) kit.cyl('timber', '#7a5a3e', 0.025, 0.025, 0.65, x + Math.cos(a) * 0.4, 0.32, z + Math.sin(a) * 0.4, { seg: 5 });
  }
  bench(kit, 4.6, 3.6, -0.3); waterButt(kit, -5.4, -1); pottedPlants(kit, 1.2, 2.2, 3);
}

/** Clipped hedges of tea in long curved rows. */
export function teaRows(kit: Kit, w: number, d: number) {
  for (let r = 0; r * 1.75 < d - 1.5; r++) {
    const z = -d / 2 + 1.1 + r * 1.75, long = w - 1.6;
    tea(kit, long, 0, z, r, Math.PI / 2);
    kit.solid(long, 1, 0.8, 0, 0.3, z);
  }
  // Frost fans keep the cold off in spring
  for (const s of [-1, 1]) {
    kit.cyl('metal', '#cfd3cc', 0.06, 0.08, 5, s * w * 0.3, 2.5, 0.25, { thin: true, seg: 8 });
    kit.at(s * w * 0.3, 4.9, 0.25, 0.6, () => { kit.cyl('metal', '#d9dcd4', 0.1, 0.13, 0.4, 0, 0, 0.1, { rx: Math.PI / 2 + 0.25 }); for (let k = 0; k < 3; k++) kit.box('metal', '#e8eae2', 0.09, 1, 0.025, 0, 0, 0.32, { rz: (k * Math.PI) / 3 }); });
  }
}

/** Boat shed open to the front, with a hull on the stocks. */
export function boatyard(kit: Kit) {
  const w = 11, d = 8, h = 4;
  kit.at(-2.5, 0, -1.5, 0, () => {
    kit.box('concrete', '#b3aca0', w + 0.6, 0.5, d + 0.6, 0, -0.18, 0, { solid: true });
    kit.box('corrugated', '#7f9aa3', w, h, 0.12, 0, h / 2, -d / 2, { solid: true });
    for (const s of [-1, 1]) { kit.box('corrugated', '#7f9aa3', 0.12, h, d, (s * w) / 2, h / 2, 0, { solid: true }); kit.box('timber', WOOD, 0.24, h, 0.24, (s * w) / 2, h / 2, d / 2, { solid: true }); }
    kit.box('timber', WOOD, w + 0.3, 0.3, 0.26, 0, h, d / 2);
    gable(kit, { w, d, y: h, rise: 1.7, over: 0.7, tile: '#8f5a44', mat: 'corrugated', wall: 'corrugated', wallColor: '#7f9aa3' });
    ribbed(kit, w, h, d, '#5b7480');
    board(kit, 'boatyard', '北浦造船', 0, h + 0.42, d / 2 + 0.2, 4.2, '#27506a');
    // The hull she's been building for eleven years
    for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5, half = Math.cos(t * 2.7) * 0.95 + 0.12; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) kit.box('timber', k === 3 ? '#a77f52' : '#c49a68', 0.06, 0.3, 0.82, s * half * (0.42 + k * 0.19), 0.95 + k * 0.27 + t * t * 0.9, t * 6, { rz: -s * (0.62 - k * 0.16), ry: s * t * 0.42 }); }
    kit.box('timber', '#8a6238', 0.16, 0.2, 6.2, 0, 0.78, 0); kit.solid(2, 1.5, 6.2, 0, 0.95, 0);
    for (const z of [-2, 0, 2]) kit.box('timber', '#6e5138', 1.9, 0.22, 0.24, 0, 0.55, z);
    for (let i = 0; i < 5; i++) kit.box('timber', '#c8a270', 0.2, 0.05, 3.4, -4.7 + i * 0.05, 0.2 + i * 0.07, -1, { rx: 0 });
    lantern(kit, -4.6, 3.2, d / 2 + 0.3, 0.15);
  });
  kit.at(6.6, 0, -0.5, -0.2, () => { // net racks
    for (const x of [-1.6, 1.6]) kit.box('timber', '#7a5a3e', 0.1, 2, 0.1, x, 1, 0, { thin: true });
    kit.box('timber', '#7a5a3e', 3.5, 0.08, 0.08, 0, 1.95, 0);
    for (let i = 0; i < 12; i++) kit.box('plain', i % 3 ? '#4f7f86' : '#2f6b76', 0.2, 1.3 - (i % 4) * 0.12, 0.035, -1.5 + i * 0.27, 1.25, (i % 2) * 0.05);
    for (let i = 0; i < 5; i++) kit.geo('plain', i % 2 ? '#e2762e' : '#e9e2cf', new SphereGeometry(0.17, 12, 9), -1.2 + i * 0.6, 0.16, 0.5 + (i % 2) * 0.2);
  });
  weeds(kit, -8, 3, -5.8, 21); gasBottles(kit, 3.8);
}

/** Hot spring inn: a long low front, a steaming open-air pool to the side. */
export function onsen(kit: Kit) {
  const w = 13, d = 7, h = 2.9, base = 0.45;
  kit.at(-4.5, 0, -4, 0, () => {
    kit.box('stone', '#a49d8f', w + 0.6, base + 0.7, d + 0.6, 0, base / 2 - 0.35, 0, { solid: true });
    body(kit, w, h, d, base, { wall: '#f1e6cc', board: '#4d392c' });
    const f = d / 2 + 0.06;
    for (const x of [-4.6, 4.6]) sash(kit, 3, 1.7, x, base + 1.35, f, { panes: 3, shoji: true });
    sash(kit, 2.6, 2.1, 0, base + 1.07, f, { panes: 2, shoji: true });
    gable(kit, { w, d, y: base + h, rise: 2.5, over: 1.2, tile: TILE.grey, wallColor: '#f1e6cc' });
    behind(kit, w, -d / 2, base, h, 2);
    pent(kit, w + 0.6, base + 2.95, d / 2 - 0.1, 2, TILE.grey);
    kit.at(0, base + h - 0.1, 0.4, 0, () => { body(kit, 7, 2.3, 4.6, 0, { wall: '#f1e6cc', board: '#4d392c', boards: 0.4 }); sash(kit, 4.6, 1.2, 0, 1.3, 2.36, { panes: 4, shoji: true }); gable(kit, { w: 7, d: 4.6, y: 2.3, rise: 1.8, over: 1, tile: TILE.grey, wallColor: '#f1e6cc' }); });
    noren(kit, 'yu', 'ゆ', '#8c2f3b', 2.4, 0, base + 1.98, f + 0.16);
    board(kit, 'onsen', '湯の花温泉', 0, base + 2.62, f + 1.75, 3.4);
    for (const x of [-2.1, 2.1, -5.8, 5.8]) lantern(kit, x, 2.35, f + 1.6, 0.19, '#ffcf96');
    kit.box('stone', '#b2ab9c', 3, 0.22, 1.3, 0, 0.12, f + 0.8, { solid: true });
  });
  // Pool walled with boulders and a bamboo screen
  kit.at(7.4, 0, -1.6, 0, () => {
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = 0.55 + ((i * 7) % 5) * 0.09; boulder(kit, ['#a7a298', '#b6b0a2', '#938f86'][i % 3], r * 2.3, r * 1.7, r * 2, Math.cos(a) * 3.5, 0.16, Math.sin(a) * 2.9, i, i, 0, 2); }
    kit.cyl('glass', '#a9d3cf', 1, 1, 0.03, 0, 0, 0, { seg: 4 });
    for (const s of [-1, 1]) kit.solid(7.4, 0.9, 0.9, 0, 0.3, s * 2.9);
    for (const s of [-1, 1]) kit.solid(0.9, 0.9, 5.4, s * 3.5, 0.3, 0);
    for (let i = 0; i < 40; i++) kit.cyl('timber', i % 2 ? '#b9a062' : '#a8904f', 0.05, 0.05, 1.9, -4.2 + i * 0.215, 0.95, -4.1, { seg: 6 });
    kit.solid(8.6, 1.9, 0.16, 0, 0.95, -4.1);
    kit.cyl('timber', '#8f7a45', 0.07, 0.07, 1.6, 0, 1, -3.1, { rx: 1.2, seg: 8 }); kit.box('stone', '#8f897e', 1, 1, 0.8, 0, 0.4, -3.6);
    for (const x of [-3.4, 3.4]) lantern(kit, x, 1.5, -3.7, 0.15, '#ffcf96');
  });
  bench(kit, 1, 5.6, 0); pottedPlants(kit, -10, 1.6, 4); bicycle(kit, -10.6, 4.4, 0.3, '#5a7a58');
}

/** The top of Mt. Kasumi: two benches and a stone to say how high you are. */
export function starTop(kit: Kit) {
  bench(kit, -2, -3, 0); bench(kit, 1.4, -3, 0);
  kit.box('stone', '#9b978b', 1, 1.5, 0.5, 4.6, 0.7, -3.4, { solid: true }); kit.box('stone', '#a8a498', 1.7, 0.3, 1.1, 4.6, 0.1, -3.4);
  logRail(kit, 8, 1.77, 0, -6.6); kit.solid(14.2, 1.1, 0.16, 0, 0.5, -6.6);
}

/** White dome on a squat drum, with a deck for looking up. */
export function observatory(kit: Kit) {
  kit.cyl('concrete', '#d9d5c8', 3.4, 3.5, 3.4, 0, 1.7, -2, { solid: true, seg: 36 });
  kit.cyl('metal', '#b9c0be', 3.55, 3.55, 0.22, 0, 3.45, -2, { seg: 36 });
  kit.geo('metal', '#eef0ea', new SphereGeometry(3.35, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), 0, 3.5, -2);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; for (let i = 0; i < 6; i++) { const e = ((i + 0.5) / 6) * 1.45, q = Math.cos(e) * 3.37; if (Math.cos(a) > 0.96) continue; kit.at(0, 0, -2, a, () => kit.box('metal', '#c6cbc6', 0.055, 0.86, 0.035, 0, 3.5 + Math.sin(e) * 3.37, q, { rx: -e })); } }
  for (const e of [0.42, 0.86]) kit.geo('metal', '#c6cbc6', new TorusGeometry(Math.cos(e) * 3.36, 0.025, 4, 48).rotateX(Math.PI / 2), 0, 3.5 + Math.sin(e) * 3.36, -2);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = 0.2 + i * 0.135; kit.box('metal', '#aab1ae', 0.1, 0.5, 0.16, s * 0.56, 3.5 + Math.sin(a) * 3.36, -2 + Math.cos(a) * 3.36, { rx: -a }); } // rails the shutter runs on
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (Math.cos(a) < 0.93) kit.at(0, 0, -2, a, () => { kit.box('concrete', '#bdb8aa', 0.16, 3.3, 0.12, 0, 1.68, 3.46); }); kit.at(0, 0, -2, a, () => kit.cyl('metal', '#7d8583', 0.05, 0.05, 0.1, 0, 3.3, 3.5, { rx: Math.PI / 2, seg: 8 })); }
  kit.cyl('concrete', '#a9a396', 3.62, 3.66, 0.5, 0, 0.12, -2, { seg: 36 }); kit.cyl('metal', '#9aa19e', 3.62, 3.62, 0.06, 0, 3.58, -2, { seg: 36 });
  kit.at(0, 0, -2, 2.5, () => { for (const s of [-1, 1]) kit.cyl('metal', '#8b918e', 0.025, 0.025, 4.2, s * 0.22, 2.2, 3.78, { seg: 7 }); for (let i = 0; i < 12; i++) kit.cyl('metal', '#8b918e', 0.016, 0.016, 0.44, 0, 0.4 + i * 0.33, 3.78, { rz: Math.PI / 2, seg: 6 }); pane(kit, 0.8, 0.7, -1.3, 2.2, 3.28, { ry: -0.38, n: 1, frame: '#4a5a62' }); });
  // The slit, with the end of the telescope showing
  for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.135; kit.box('plain', '#20272c', 1, 0.5, 0.08, 0, 3.5 + Math.sin(a) * 3.36, -2 + Math.cos(a) * 3.36, { rx: -a }); }
  kit.cyl('metal', '#3a4a58', 0.3, 0.36, 1.6, 0, 5.8, 0.2, { rx: 0.75, seg: 18 }); kit.cyl('glass', '#a8c4d6', 0.27, 0.27, 0.03, 0, 6.4, 0.76, { rx: 0.75, seg: 18 });
  kit.at(0, 0, 1.4, 0, () => { sash(kit, 1.5, 2.1, 0, 1.15, 0.05, { panes: 2, frame: '#4a5a62' }); board(kit, 'star', '星見台', 0, 2.65, 0.14, 1.9, '#26384f'); });
  for (const s of [-1, 1]) kit.geo('glass', '#7fa0b0', new TorusGeometry(0.28, 0.05, 8, 20), s * 2.2, 2, 0.6, { ry: s * 0.68 });
  kit.box('planks', '#8a6a4c', 9, 0.16, 3.2, 0, 0.1, 4.6, { solid: true });
  bench(kit, -3, 4.2, 0); bench(kit, 3, 4.2, 0); lantern(kit, 1.6, 2.4, 1.8, 0.13);
  // Someone's portable telescope
  kit.at(1.2, 0.18, 5.3, 0.5, () => { for (const a of [0, 2.1, 4.2]) kit.cyl('metal', '#5b6168', 0.02, 0.02, 1.25, Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24, { rx: Math.sin(a) * 0.38, rz: -Math.cos(a) * 0.38, seg: 6 }); kit.cyl('metal', '#e9e6dc', 0.08, 0.07, 1.05, 0, 1.3, 0, { rx: 0.9, seg: 14 }); });
  waterButt(kit, -4.4, -2.4); weeds(kit, -3, 3, -5.8, 31);
}

/** Open mill with a saw bench, stacks of cedar, and logs waiting outside. */
export function sawmill(kit: Kit) {
  const w = 12, d = 7, h = 4.2;
  kit.at(-3, 0, -3.5, 0, () => {
    kit.box('concrete', '#a89f90', w + 0.4, 0.5, d + 0.4, 0, -0.17, 0, { solid: true });
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) kit.box('timber', '#75553b', 0.3, h, 0.3, (x * w) / 2, h / 2, (z * d) / 2, { solid: true });
    kit.box('planks', '#7d5e42', w, h, 0.1, 0, h / 2, -d / 2, { solid: true });
    kit.box('planks', '#7d5e42', 0.1, h, d, -w / 2, h / 2, 0, { solid: true });
    kit.box('timber', '#75553b', w + 0.4, 0.32, 0.3, 0, h, d / 2);
    gable(kit, { w, d, y: h, rise: 1.8, over: 1, tile: '#6d7f78', mat: 'corrugated', wall: 'planks', wallColor: '#7d5e42' });
    braced(kit, w, h, d, { open: true });
    board(kit, 'mill', '神戸製材所', 0, h + 0.4, d / 2 + 0.24, 4, '#4a5a3c');
    // Saw bench
    kit.box('metal', '#6f8a7c', 1.3, 0.85, 3, 1.4, 0.45, 0, { solid: true }); kit.cyl('metal', '#d8dcd8', 0.42, 0.42, 0.02, 1.4, 1, 0, { rz: Math.PI / 2, seg: 30 });
    kit.box('planks', '#d2ab76', 0.3, 0.12, 4.4, 1.12, 0.94, 0.4);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) kit.box('timber', ['#d3ac78', '#c79c66', '#dbb888'][(r + c) % 3], 0.34, 0.13, 4.6, -4.9 + c * 0.42, 0.18 + r * 0.17, -0.2);
    kit.solid(1.8, 1.1, 4.6, -4.2, 0.6, -0.2);
    kit.geo('turf', '#d9bd86', new SphereGeometry(1.3, 16, 8, 0, 6.3, 0, 1.57).scale(1, 0.5, 0.9), 3.6, 0.05, -1.9);
  });
  // Logs, bark on
  const log = (x: number, y: number, z: number, i: number) => { kit.cyl('timber', '#6a4f3a', 0.3, 0.33, 5.4, x, y, z, { rx: Math.PI / 2, rz: 0, seg: 14 }); for (const s of [-1, 1]) kit.cyl('plain', '#d2aa74', 0.27, 0.27, 0.02, x, y, z + s * 2.71, { rx: Math.PI / 2, seg: 14 }); void i; };
  let i = 0;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) log(6.4 + c * 0.68 + r * 0.34, 0.33 + r * 0.56, -2.4, i++);
  kit.solid(2.9, 1.7, 5.4, 7.4, 0.8, -2.4);
  woodpile(kit, 4.6, 3, 0.2, 12); bench(kit, -8, 3.6, 0.3); weeds(kit, -9, 2, -7.6, 41);
  // Skids for rolling logs down off a truck, with posts at the bottom to stop them
  for (const z of [-1, 1]) {
    const { x, z: mid, high, low, long } = DECK; kit.cyl('timber', '#7d6048', 0.1, 0.1, long + 0.3, x + long / 2, (high + low) / 2 - 0.1, mid + z, { rz: Math.PI / 2 - Math.atan2(high - low, long), seg: 12 });
    kit.box('timber', '#5f4835', 0.2, high - 0.1, 0.2, x + 0.25, (high - 0.1) / 2 - 0.06, mid + z, { solid: true }); kit.box('timber', '#5f4835', 0.2, 0.9, 0.2, x + long * 0.62, -0.2, mid + z);
    kit.cyl('timber', '#6a4f3a', 0.09, 0.1, 3, x + long + 0.05, 0.4, mid + z, { seg: 12, solid: true });
  }
  kit.solid(DECK.long, 0.5, 2.4, DECK.x + DECK.long / 2 + 0.2, 0.2, DECK.z);
}
/** The log deck at the mill, in the plot's own metres: where the skids start, how high at each end, and how far they run. */
export const DECK = { x: 8.1, z: 5.6, high: 0.66, low: 0.36, long: 3.7 };

/** Where the cedars come down: a level place cut into the hill, some of last week's work, and somewhere to boil a kettle. */
export function felling(kit: Kit) {
  const log = (x: number, y: number, z: number, long: number, r: number) => { kit.cyl('timber', '#6a4f3a', r, r * 1.06, long, x, y, z, { rx: Math.PI / 2, seg: 14 }); for (const s of [-1, 1]) kit.cyl('plain', '#d2aa74', r * 0.9, r * 0.9, 0.02, x, y, z + s * (long / 2 + 0.01), { rx: Math.PI / 2, seg: 14 }); };
  for (const z of [-1.1, 1.1]) kit.cyl('timber', '#7d6048', 0.09, 0.09, 2.7, -8.9, 0.04, -4.6 + z, { rz: Math.PI / 2, seg: 10 });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) log(-9.9 + c * 0.6 + r * 0.3, 0.4 + r * 0.52, -4.6 + ((c * 3 + r) % 3 - 1) * 0.08, 4, 0.29); kit.solid(2.5, 1.5, 4, -8.95, 0.75, -4.6);
  // A tarpaulin on poles, with a bench under it
  kit.at(8.1, 0, -4.2, -0.5, () => {
    for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) kit.cyl('timber', '#8a6a4c', 0.05, 0.06, z > 0 ? 2.3 : 1.8, x, z > 0 ? 1.1 : 0.86, z, { seg: 9, thin: true });
    kit.box('plain', '#3f6f9a', 3.7, 0.03, 2.8, 0, 2.03, 0, { rx: -0.22 });
    kit.box('planks', '#8a6544', 2.2, 0.06, 0.36, 0, 0.44, -0.6); for (const x of [-0.9, 0.9]) kit.box('planks', '#7a573a', 0.07, 0.42, 0.32, x, 0.2, -0.6); kit.seat(0, 0.47, -0.6, 0, 1.6);
    kit.cyl('metal', '#5a5048', 0.24, 0.2, 0.4, 0.9, 0.3, 0.75, { seg: 16 }); kit.cyl('glow', '#ff8a3c', 0.19, 0.19, 0.02, 0.9, 0.5, 0.75, { seg: 14 }); kit.geo('metal', '#8d9694', new SphereGeometry(0.13, 14, 10).scale(1, 0.8, 1), 0.9, 0.62, 0.75);
    for (let i = 0; i < 3; i++) kit.box('metal', ['#d9782f', '#d9782f', '#c9402f'][i], 0.2, 0.22, 0.42, -1.1 + i * 0.32, 0.13, 0.3, { ry: 0.2 * i }); // chainsaws, near enough
  });
  kit.at(9.6, 0, 3.4, -0.7, () => { for (const x of [-0.75, 0.75]) kit.cyl('timber', '#75553b', 0.05, 0.06, 1.9, x, 0.95, 0, { seg: 9, thin: true }); board(kit, 'felling', '神戸土場', 0, 1.55, 0.06, 1.7, '#4a5a3c'); });
  for (const [x, z, r] of [[-10.6, 1.6, 0.36], [-5.4, -8.4, 0.42], [10.8, -8.2, 0.4], [10.9, 6.6, 0.32]] as const) { kit.cyl('timber', '#6a4f3a', r, r * 1.25, 0.34, x, 0.14, z, { seg: 16, solid: true }); kit.cyl('plain', '#d2aa74', r * 0.93, r * 0.93, 0.02, x, 0.315, z, { seg: 16 }); }
  woodpile(kit, 5.4, -7.4, 0.12, 9);
}

/** Two-room wooden school with a clock and a bell. */
export function school(kit: Kit) {
  const w = 18, d = 6.4, h = 3.2, base = 0.4;
  kit.at(0, 0, -2.4, 0, () => {
    kit.box('concrete', '#c9c1b2', w + 0.4, base + 0.7, d + 0.4, 0, base / 2 - 0.35, 0, { solid: true });
    body(kit, w, h, d, base, { wall: '#efe5cb', board: '#7d5a42', boards: 1.15 });
    const f = d / 2 + 0.06;
    for (const x of [-7, -4.2, 4.2, 7]) sash(kit, 2.3, 1.5, x, base + 1.95, f, { panes: 3, frame: '#efe9dc' });
    sash(kit, 2.6, 2.2, 0, base + 1.1, f, { panes: 2, frame: '#7d5a42' });
    gable(kit, { w, d, y: base + h, rise: 2.2, over: 0.9, tile: TILE.brown, wallColor: '#efe5cb' });
    for (let i = 0; i < 6; i++) pane(kit, 1.5, 1.2, -7.1 + i * 2.84, base + 2.05, -d / 2 - 0.05, { ry: Math.PI, frame: '#efe9dc', n: 2 }); for (const s of [-1, 1]) pane(kit, 1.3, 1.2, s * (w / 2 + 0.05), base + 2.05, 1.1, { ry: (s * Math.PI) / 2, frame: '#efe9dc' });
    // Clock gable over the porch
    kit.box('concrete', '#beb6a7', 4.2, 0.3, 2.1, 0, 0.12, f + 1.05, { solid: true });
    for (const x of [-1.8, 1.8]) kit.box('timber', '#7d5a42', 0.2, 2.9, 0.2, x, 1.7, f + 1.85, { thin: true });
    kit.at(0, base + h - 0.1, f + 0.9, 0, () => { kit.box('plaster', '#efe5cb', 4.2, 1.7, 2, 0, 0.85, 0); gable(kit, { w: 4.2, d: 2, y: 1.7, rise: 1, over: 0.35, tile: TILE.brown, wallColor: '#efe5cb' }); kit.cyl('plain', '#f7f3e6', 0.55, 0.55, 0.06, 0, 0.95, 1.04, { rx: Math.PI / 2, seg: 30 }); kit.geo('timber', '#5a4030', new TorusGeometry(0.56, 0.05, 8, 30), 0, 0.95, 1.06); kit.box('plain', '#2d2a28', 0.05, 0.4, 0.02, 0.0, 1.1, 1.09); kit.box('plain', '#2d2a28', 0.3, 0.05, 0.02, 0.13, 0.95, 1.09); });
    board(kit, 'school', '潮見島小学校', 0, base + 2.7, f + 2, 3.2);
  });
  kit.at(0, 0, 0.9, 0, () => { doorway(kit, 1.7); letterbox(kit, -1.7, 1.4); for (const s of [-1, 1]) downpipe(kit, s * 8.9, 2.9, 0.02, 0.8); });
  pottedPlants(kit, -8.6, 1.5, 9); bicycle(kit, 5.6, 2.4, 0.15, '#c25a44'); bicycle(kit, 6.8, 2.5, 0.05, '#4a8a7c');
}

/** Swings, bars, a tyre row and a sandpit. */
export function playground(kit: Kit) {
  const RED = '#c9523f', BLUE = '#3f7fa8', YEL = '#e2b23c';
  kit.at(-5, 0, -4, 0, () => {
    for (const x of [-2.4, 2.4]) for (const s of [-1, 1]) kit.cyl('metal', BLUE, 0.05, 0.05, 2.7, x, 1.25, s * 0.55, { rx: -s * 0.42, seg: 8, thin: true });
    kit.cyl('metal', BLUE, 0.05, 0.05, 5, 0, 2.45, 0, { rz: Math.PI / 2, seg: 8 });
    for (const x of [-1.1, 1.1]) { for (const s of [-0.24, 0.24]) kit.cyl('metal', '#8b8f90', 0.012, 0.012, 1.95, x + s, 1.48, 0, { seg: 5 }); kit.box('timber', '#a97f52', 0.6, 0.05, 0.24, x, 0.5, 0); kit.seat(x, 0.525, 0); }
  });
  kit.at(4.5, 0, -4.5, 0, () => [0, 1, 2].forEach((i) => { for (const s of [-0.75, 0.75]) kit.cyl('metal', [RED, YEL, BLUE][i], 0.04, 0.04, 1.1 + i * 0.4, i * 1.6 - 1.6 + s, 0.55 + i * 0.2, 0, { seg: 8, thin: true }); kit.cyl('metal', '#c3c7c6', 0.03, 0.03, 1.5, i * 1.6 - 1.6, 1.05 + i * 0.4, 0, { rz: Math.PI / 2, seg: 8 }); }));
  for (let i = 0; i < 7; i++) kit.geo('plain', [RED, YEL, BLUE, '#5b9a5a'][i % 4], new TorusGeometry(0.3, 0.12, 10, 20), -8 + i * 0.95, 0.12, 5.6, { ry: 0 });
  kit.at(5.4, 0, 3, 0, () => { for (const s of [-1, 1]) { kit.box('timber', '#a07c58', 4, 0.24, 0.2, 0, 0.1, s * 1.7); kit.box('timber', '#a07c58', 0.2, 0.24, 3.4, s * 2, 0.1, 0); } kit.box('plain', '#dcc897', 3.9, 0.1, 3.3, 0, 0.06, 0); kit.geo('plain', '#d9c38e', new SphereGeometry(0.6, 14, 7, 0, 6.3, 0, 1.57).scale(1, 0.55, 1), 0.6, 0.08, -0.3); });
  kit.cyl('metal', '#d5d8d3', 0.05, 0.07, 6.5, -9.6, 3.25, -6.6, { thin: true, seg: 8 });
}

/** Rail, bench and a weathervane shaped like a whale. */
export function whalePoint(kit: Kit) {
  logRail(kit, 6, 1.73, 0, -5);
  kit.solid(10.4, 1.2, 0.2, 0, 0.6, -5);
  bench(kit, -2.4, -2.6, Math.PI); bench(kit, 2.4, -2.6, Math.PI);
  kit.cyl('timber', '#7a5a3e', 0.07, 0.09, 3.4, 0, 1.7, -3.9, { thin: true, seg: 8 });
  kit.at(0, 3.5, -3.9, 0.7, () => { kit.geo('metal', '#3f6277', new SphereGeometry(0.42, 18, 12).scale(1.5, 0.72, 0.34), 0, 0, 0); kit.geo('metal', '#3f6277', new SphereGeometry(0.2, 10, 8).scale(1.6, 0.5, 0.25), -0.78, 0.2, 0, { rz: -0.7 }); kit.geo('metal', '#3f6277', new SphereGeometry(0.16, 10, 8).scale(1.4, 0.5, 0.25), -0.98, 0.42, 0, { rz: 0.4 }); });
  board(kit, 'whale', '鯨ヶ岬', 3.8, 1.5, 2.6, 1.6, '#27506a'); for (const x of [3.2, 4.4]) kit.cyl('timber', '#7a5a3e', 0.05, 0.05, 1.7, x, 0.8, 2.55, { seg: 7, thin: true });
}

/** A gate standing in the shallows off Kitaura. */
export function seaGate(kit: Kit) { torii(kit, 2.1); for (const s of [-1, 1]) kit.cyl('stone', '#a29d90', 0.8, 1, 3, s * 2.6, -1.5, 0, { seg: 14 }); }
