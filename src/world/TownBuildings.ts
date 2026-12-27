import { BufferAttribute, BufferGeometry } from 'three';
import { signFace, TILE, vendingMachine } from './Buildings';
import { Kit, type Mould } from './Kit';
import type { SiteKind } from './layout';
import { registerSign, type BuildMaterial } from './materials';
import { signTexture } from './textures';

/**
 * Plainer buildings for the mainland, light enough to stand in rows of a hundred. Same frame as the
 * others: ground at y = 0, front facing +z, centred on a plot. Each is worked out once and stamped.
 */

const FRAME = '#5f4636', STEEL = '#8f9693';
const WALLS = ['#e9dfca', '#d9ccb0', '#cfd3cc', '#e4d5bd', '#c9bda4', '#dcd8cb'], BOARDS = ['#4f3a2c', '#5e4533', '#3f322b', '#6b5240'], ROOFS = [TILE.blue, TILE.grey, TILE.brown, TILE.grey, TILE.teal, '#5b6570'];

/** Two slopes, a ridge and the walls that close the ends. */
function roof(kit: Kit, w: number, d: number, y: number, rise: number, color: string, wall: string, o: { over?: number; mat?: BuildMaterial; ends?: BuildMaterial } = {}) {
  const over = o.over ?? 0.7, mat = o.mat ?? 'tiles', half = d / 2, run = half + over, drop = (rise / half) * over, len = Math.hypot(run, rise + drop), a = Math.atan2(rise + drop, run);
  for (const s of [1, -1]) {
    kit.box(mat, color, w + over * 1.4, 0.14, len, 0, y + (rise - drop) / 2 + 0.08, (s * run) / 2, { rx: s * a });
    kit.box('timber', FRAME, w + over * 1.4 - 0.1, 0.12, 0.08, 0, y - drop + 0.02, s * (run - 0.06));
    const g = new BufferGeometry(), x = (s * w) / 2;
    g.setAttribute('position', new BufferAttribute(new Float32Array([x, y, half * s, x, y, -half * s, x, y + rise, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, d, 0, half, rise]), 2));
    g.computeVertexNormals();
    kit.geo(o.ends ?? 'plaster', wall, g);
  }
  kit.box(mat === 'tiles' ? 'tiles' : 'plain', color, w + over * 1.4, 0.26, 0.3, 0, y + rise + 0.18, 0);
}

function walls(kit: Kit, w: number, h: number, d: number, y: number, wall: string, board: string | null, z = 0) {
  kit.box('plaster', wall, w, h, d, 0, y + h / 2, z, { solid: true });
  if (board) kit.box('planks', board, w + 0.08, 0.95, d + 0.08, 0, y + 0.475, z);
  for (const s of [-1, 1]) for (const t of [-1, 1]) kit.box('timber', FRAME, 0.14, h, 0.14, (s * w) / 2, y + h / 2, z + (t * d) / 2);
}

function pane(kit: Kit, w: number, h: number, x: number, y: number, z: number, o: { ry?: number; n?: number; frame?: string; paper?: boolean } = {}) {
  kit.at(x, y, z, o.ry ?? 0, () => {
    const f = o.frame ?? FRAME, n = o.n ?? 2;
    kit.box(o.paper ? 'glow' : 'glass', o.paper ? '#f7efd9' : '#5d7f8c', w, h, 0.05, 0, 0, 0.02);
    for (const s of [-1, 1]) kit.box('timber', f, w + 0.14, 0.08, 0.14, 0, (s * h) / 2, 0.03);
    for (let i = 0; i <= n; i++) kit.box('timber', f, 0.07, h, 0.1, -w / 2 + (w * i) / n, 0, 0.035);
  });
}

const canopy = (kit: Kit, w: number, y: number, z: number, depth: number, color: string, mat: BuildMaterial = 'tiles') => kit.box(mat, color, w, 0.1, depth, 0, y, z + depth / 2 - 0.1, { rx: 0.3 });

/** A family house: tiles, boards, paper screens, and more often than not an upstairs. */
function minka(kit: Kit, n: number) {
  const wall = WALLS[n % 6], board = BOARDS[n % 4], tile = ROOFS[(n * 5) % 6], two = n % 3 !== 1, w = 10.4 - (n % 2), d = 7, base = 0.4, h = 2.6, z = -1.4;
  kit.box('concrete', '#c0b8a9', w + 0.3, base + 0.7, d + 0.3, 0, base / 2 - 0.35, z, { solid: true });
  walls(kit, w, h, d, base, wall, board, z);
  const f = z + d / 2 + 0.05, door = (n % 2 ? 1 : -1) * (w / 2 - 1.5);
  pane(kit, 1.7, 2, door, base + 1.02, f);
  pane(kit, w - 4.4, 1.9, -Math.sign(door) * 1.4, base + 1.02, f, { n: 4, paper: n % 2 === 0 });
  if (n % 2 === 0) kit.lamp(-Math.sign(door) * 1.4, base + 1.2, f + 0.9, 0.5);
  kit.box('concrete', '#b2ab9d', 2, 0.24, 1, door, 0.1, f + 0.5, { solid: true });
  kit.box('planks', '#8f6c4b', w - 4, 0.09, 0.9, -Math.sign(door) * 1.4, base - 0.04, f + 0.45, { solid: true });
  for (const s of [-1, 1]) pane(kit, 1.4, 1, s * (w / 2 + 0.03), base + 1.6, z + s, { ry: (s * Math.PI) / 2 });
  kit.box('plain', '#dedcd2', 0.8, 0.56, 0.3, w / 2 - 0.6, 0.6, z - d / 2 - 0.2);
  if (two) {
    const w2 = w - 2, d2 = d - 1.8, y = base + h + 0.35;
    kit.at(0, 0, z, 0, () => {
      for (const [ry, len, off] of [[0, w + 1.4, d / 2], [Math.PI, w + 1.4, d / 2], [Math.PI / 2, d + 1.4, w / 2], [-Math.PI / 2, d + 1.4, w / 2]]) kit.at(0, 0, 0, ry, () => kit.box('tiles', tile, len, 0.12, 1.9, 0, y - 0.02, off - 0.25, { rx: 0.4 }));
      walls(kit, w2, 2.5, d2, y - 0.2, wall, null);
      pane(kit, w2 - 2.4, 1.1, 0, y + 1.3, d2 / 2 + 0.04, { n: 4 });
      for (const s of [-1, 1]) pane(kit, 1.3, 0.9, s * (w2 / 2 + 0.03), y + 1.35, 0, { ry: (s * Math.PI) / 2 });
      roof(kit, w2, d2, y + 2.3, 1.6, tile, wall);
    });
  } else kit.at(0, 0, z, 0, () => roof(kit, w, d, base + h, 2.1, tile, wall, { over: 0.95 }));
  // A wall or a hedge to say where the garden stops
  if (n % 4 < 2) for (const s of [-1, 1]) kit.box('block', '#bdb7a8', w / 2 - 1.4, 1.1, 0.15, s * (w / 4 + 1.6), 0.45, 5.9, { solid: true });
  else for (const s of [-1, 1]) kit.box('turf', '#5f7440', w / 2 - 1.2, 1.15, 0.7, s * (w / 4 + 1.6), 0.45, 5.7, { solid: true });
}

/** Small, single storey, with a tin roof that has seen some weather. */
function cottage(kit: Kit, n: number) {
  const wall = WALLS[(n + 2) % 6], w = 8.6, d = 6, base = 0.3, h = 2.5, z = -1, tin = n % 2 === 0;
  kit.box('concrete', '#b7b0a2', w + 0.3, base + 0.7, d + 0.3, 0, base / 2 - 0.35, z, { solid: true });
  if (n % 3 === 0) { kit.box('planks', BOARDS[n % 4], w, h, d, 0, base + h / 2, z, { solid: true }); } else walls(kit, w, h, d, base, wall, BOARDS[(n + 1) % 4], z);
  const f = z + d / 2 + 0.05, door = n % 2 ? 2.7 : -2.7;
  pane(kit, 1.6, 2, door, base + 1.02, f);
  pane(kit, 3.6, 1.3, -door * 0.45, base + 1.4, f, { n: 3 });
  for (const s of [-1, 1]) pane(kit, 1.2, 0.9, s * (w / 2 + 0.03), base + 1.55, z, { ry: (s * Math.PI) / 2 });
  kit.at(0, 0, z, 0, () => roof(kit, w, d, base + h, 1.7, tin ? ['#6f8a86', '#8a5a46', '#5f6f7d'][n % 3] : ROOFS[n % 6], wall, { over: 0.8, mat: tin ? 'corrugated' : 'tiles', ends: n % 3 === 0 ? 'planks' : 'plaster' }));
  kit.at(door, 0, 0, 0, () => canopy(kit, 2.3, base + 2.4, f, 1.1, '#7d7468', 'corrugated'));
  kit.box('concrete', '#b2ab9d', 1.9, 0.2, 0.9, door, 0.08, f + 0.45, { solid: true });
}

/** What's painted over the shop fronts. Everyday trades, one of each and then round again. */
const TRADES: [string, string, string][] = [
  ['八百屋', '#3f6b46', '#f5efdc'], ['そば処', '#5a3d2b', '#f6eeda'], ['理容室', '#e9e6dc', '#2f4f7c'], ['薬局', '#f1efe6', '#b4372c'], ['文具店', '#37607a', '#f5f1e2'], ['クリーニング', '#dfe8ea', '#35617d'],
  ['喫茶', '#6a3b2c', '#f2e2bd'], ['酒店', '#efe5cb', '#5b2a20'], ['電器', '#d9562f', '#fbf6e6'], ['鮮魚', '#245a78', '#f6f3e8'], ['書店', '#ece7d8', '#33423c'], ['食堂', '#a93a2c', '#fbf3dc'],
];
const trade = (n: number, wide: number) => { const [text, bg, fg] = TRADES[n % TRADES.length]; return registerSign(`trade${n % TRADES.length}-${wide}`, signTexture(text, { bg, fg, w: wide, h: 128 })); };

/** Narrow shop with rooms above, built wall to wall along the street. */
function machiya(kit: Kit, n: number) {
  const w = 7.9, d = 9, h = 2.9, wall = WALLS[(n * 3) % 6], z = -0.9, f = z + d / 2 + 0.05, tall = n % 4 === 3, up = tall ? 5.2 : 2.6;
  kit.box('concrete', '#bdb6a8', w + 0.1, 0.8, d + 0.2, 0, -0.25, z, { solid: true });
  walls(kit, w, h, d, 0.15, wall, null, z);
  walls(kit, w - 0.1, up, d - 0.8, h + 0.15, WALLS[(n * 3 + 1) % 6], null, z - 0.3);
  // Shop front, or a shutter where nobody has taken it on
  if (n % 5 === 4) { kit.box('corrugated', '#a9b0aa', w - 1.2, 2.4, 0.06, 0, 1.4, f + 0.02); kit.box('metal', STEEL, w - 1, 0.24, 0.24, 0, 2.7, f + 0.06); } else {
    pane(kit, w - 3, 2.1, -0.95, 1.25, f, { n: 3, frame: n % 2 ? '#8b8f8c' : '#7a5a41' }); pane(kit, 1.5, 2.2, w / 2 - 1.15, 1.28, f, { frame: n % 2 ? '#8b8f8c' : '#7a5a41' });
    kit.lamp(0, 2, f + 0.9, 0.6);
    for (let i = 0; i < 6; i++) kit.box('plain', i % 2 ? '#efe8d8' : ['#b5503c', '#4d7a68', '#4a6d92', '#b98a3c'][n % 4], (w - 0.6) / 6, 0.05, 1.25, -w / 2 + 0.3 + ((i + 0.5) * (w - 0.6)) / 6, 2.78, f + 0.6, { rx: 0.3 });
  }
  kit.box('plain', TRADES[n % 12][1], w - 0.8, 0.86, 0.12, 0, 3.55, f + 0.06);
  signFace(kit, trade(n, 640), w - 1.2, 0.74, 0, 3.55, f + 0.13);
  for (let k = 0; k < (tall ? 2 : 1); k++) { pane(kit, 2.4, 1.15, -1.7, h + 1.9 + k * 2.6, f - 0.7, { n: 2, frame: '#8b8f8c' }); pane(kit, 2.4, 1.15, 1.7, h + 1.9 + k * 2.6, f - 0.7, { n: 2, frame: '#8b8f8c' }); }
  const rear = z - d / 2 - 0.02;
  pane(kit, 1.3, 1.9, -2.2, 1.15, rear, { ry: Math.PI, n: 1, frame: '#8b8f8c' }); pane(kit, 1.5, 0.8, 1.4, 1.9, rear, { ry: Math.PI, frame: '#8b8f8c' });
  for (let k = 0; k < (tall ? 2 : 1); k++) for (const s of [-1.8, 1.8]) pane(kit, 1.6, 1, s, h + 1.8 + k * 2.6, rear + 0.1, { ry: Math.PI, frame: '#8b8f8c' });
  kit.box('plain', '#dedcd2', 0.8, 0.56, 0.3, 3, 0.45, rear - 0.2); kit.cyl('metal', '#b4bab6', 0.05, 0.05, h + up, 3.7, (h + up) / 2, rear - 0.06, { seg: 6 });
  if (tall || n % 3 === 0) { kit.box('concrete', '#b9b3a6', w + 0.2, 0.36, d - 0.4, 0, h + up + 0.28, z - 0.3); kit.cyl('metal', '#c2c7c3', 0.7, 0.7, 1.3, 1.8, h + up + 1.1, z - 1.5, { seg: 12 }); } else kit.at(0, 0, z - 0.3, 0, () => roof(kit, w - 0.1, d - 0.8, h + up + 0.15, 1.7, ROOFS[n % 6], WALLS[(n * 3 + 1) % 6], { over: 0.35 }));
}

/** Flat-roofed shop with a long window, and drinks machines by the door. */
function store(kit: Kit, n: number) {
  const w = 11, d = 7.4, h = 3.6, z = -1.3, f = z + d / 2 + 0.05, band = ['#3f7d5c', '#c05a35', '#38658c', '#a8903c'][n % 4];
  kit.box('concrete', '#bdb6a8', w + 0.4, 0.8, d + 0.4, 0, -0.25, z, { solid: true });
  kit.box('concrete', WALLS[(n + 5) % 6], w, h, d, 0, 0.15 + h / 2, z, { solid: true });
  pane(kit, w - 3.6, 2.2, -1.2, 1.3, f, { n: 5, frame: '#9aa09c' }); pane(kit, 2, 2.4, w / 2 - 1.5, 1.36, f, { frame: '#9aa09c' });
  kit.box('glow', '#fbf6e8', w - 1, 0.1, 0.5, 0, 2.62, f + 0.3); kit.lamp(-2, 2.2, f + 1.2, 0.9); kit.lamp(3, 2.2, f + 1.2, 0.9);
  kit.box('plain', band, w + 0.3, 1, 0.5, 0, 3.35, f + 0.2);
  signFace(kit, trade(n * 5 + 1, 1024), 6.4, 0.8, 0, 3.35, f + 0.46);
  kit.box('concrete', '#aaa497', w + 0.3, 0.3, d + 0.3, 0, h + 0.3, z);
  kit.box('metal', '#b4bab6', 1.5, 0.9, 1.1, 2.4, h + 0.9, z - 1);
  pane(kit, 1.2, 2, 3.4, 1.2, z - d / 2 - 0.02, { ry: Math.PI, n: 1, frame: '#8b8f8c' }); for (const x of [-3.5, -0.8]) pane(kit, 1.6, 0.7, x, 2.5, z - d / 2 - 0.02, { ry: Math.PI, frame: '#8b8f8c' });
  vendingMachine(kit, -w / 2 + 0.7, f + 0.5, ['#c8372d', '#eef0ee', '#2f5f9a'][n % 3]);
}

/** Four floors of flats, washing on the balconies. */
function flats(kit: Kit, n: number) {
  const w = 12.4, d = 8, fl = 2.7, floors = 3 + (n % 2), h = fl * floors + 0.4, wall = WALLS[(n * 2 + 5) % 6], z = -1.4, f = z + d / 2;
  kit.box('concrete', wall, w, h + 0.6, d, 0, h / 2 - 0.3, z, { solid: true });
  kit.box('concrete', '#a7a194', w + 0.2, 0.7, d + 0.2, 0, h + 0.25, z);
  for (let k = 0; k < floors; k++) {
    const y = 0.4 + k * fl;
    if (!k) { pane(kit, 2.4, 2.2, 0, 1.4, f + 0.03, { frame: '#8b8f8c' }); for (const s of [-1, 1]) pane(kit, 3.2, 1.3, s * 4, 1.6, f + 0.03, { n: 2, frame: '#8b8f8c' }); kit.lamp(0, 2.4, f + 1, 0.6); kit.box('concrete', '#a7a194', 3.2, 0.16, 1.4, 0, 2.75, f + 0.7); continue; }
    kit.box('concrete', '#b7b1a4', w - 0.4, 0.16, 1.2, 0, y, f + 0.55);
    kit.box('concrete', wall, w - 0.4, 0.95, 0.1, 0, y + 0.5, f + 1.1);
    for (const x of [-4, 0, 4]) { pane(kit, 2.6, 1.95, x, y + 1.15, f + 0.03, { n: 2, frame: '#8b8f8c' }); if ((k * 3 + x + n) % 3 === 0) for (let i = 0; i < 3; i++) kit.box('plain', ['#f2efe6', '#8fb0c8', '#d79a88'][i], 0.5, 0.7, 0.03, x - 0.6 + i * 0.6, y + 1.5, f + 1); }
  }
  for (let k = 0; k < floors; k++) for (const x of [-4.6, -1.6, 1.6, 4.6]) pane(kit, 1.3, 0.95, x, 1.9 + k * fl, z - d / 2 - 0.02, { ry: Math.PI, n: 1, frame: '#8b8f8c' });
  for (let k = 0; k < floors; k++) pane(kit, 1.2, 1, w / 2 + 0.02, 1.9 + k * fl, z, { ry: Math.PI / 2, n: 1, frame: '#8b8f8c' });
  kit.cyl('metal', '#c2c7c3', 1, 1, 1.9, 3, h + 1.5, z, { seg: 12 });
}

/** Long tin shed with sliding doors. */
function warehouse(kit: Kit, n: number) {
  const w = 15.4, d = 10, h = 4.4, c = ['#9fb3b0', '#b8a98c', '#8fa3b0'][n % 3], z = -1;
  kit.box('concrete', '#b3ad9f', w + 0.2, 0.8, d + 0.2, 0, -0.25, z, { solid: true });
  kit.box('corrugated', c, w, h, d, 0, 0.15 + h / 2, z, { solid: true });
  kit.at(0, 0, z, 0, () => roof(kit, w, d, h + 0.15, 1.8, ['#6f8a94', '#8a6452', '#6e7f78'][n % 3], c, { over: 0.45, mat: 'corrugated', ends: 'corrugated' }));
  const f = z + d / 2 + 0.05;
  for (const s of [-1, 1]) { kit.box('corrugated', '#7f8f8c', 3.6, 3.4, 0.1, s * 3.8, 1.85, f); kit.box('metal', STEEL, 4, 0.12, 0.16, s * 3.8, 3.62, f + 0.04); }
  for (let i = 0; i < 5; i++) kit.box('glass', '#5d7f8c', 1.6, 0.6, 0.05, -5.6 + i * 2.8, 4, f);
  kit.box('timber', '#a58a63', 1.2, 0.14, 1.2, 0, 0.25, f + 1.1); kit.box('timber', '#b0946b', 1.2, 0.14, 1.2, 0, 0.42, f + 1.1);
  kit.lamp(0, 3.6, f + 0.8, 0.8); kit.box('glow', '#fff3d8', 0.5, 0.1, 0.2, 0, 3.7, f + 0.1);
}

/** Barn, with a lean-to for the tractor. */
function barnyard(kit: Kit, n: number) {
  const w = 7.6, d = 7.4, h = 3.2, c = BOARDS[n % 4], z = -1;
  kit.at(-1.9, 0, z, 0, () => {
    kit.box('concrete', '#b3ad9f', w + 0.2, 0.7, d + 0.2, 0, -0.2, 0, { solid: true });
    kit.box('planks', c, w, h, d, 0, 0.15 + h / 2, 0, { solid: true });
    kit.box('planks', '#7b5a40', 3, 2.6, 0.1, 0, 1.45, d / 2 + 0.05);
    for (const s of [-1, 1]) kit.box('timber', FRAME, 0.14, 2.7, 0.14, s * 1.55, 1.5, d / 2 + 0.08);
    roof(kit, w, d, h + 0.15, 2.2, n % 2 ? '#7d5a48' : ROOFS[n % 6], c, { mat: n % 2 ? 'corrugated' : 'tiles', ends: 'planks' });
  });
  for (const t of [-2.6, 2.6]) kit.box('timber', FRAME, 0.16, 2.4, 0.16, 5.4, 1.2, z + t, { thin: true });
  kit.box('corrugated', '#8b9a94', 4, 0.08, 6.6, 3.9, 2.55, z, { rz: -0.14 });
  // Something under it: a little tractor
  kit.box('plain', '#b8432f', 0.8, 0.7, 1.7, 3.7, 0.95, z + 0.2, { solid: true }); kit.box('plain', '#2b2c2d', 0.6, 0.1, 0.5, 3.7, 1.35, z - 0.7);
  for (const s of [-1, 1]) { kit.cyl('plain', '#26272a', 0.56, 0.56, 0.3, 3.7 + s * 0.62, 0.56, z - 0.5, { rz: Math.PI / 2, seg: 14 }); kit.cyl('plain', '#26272a', 0.32, 0.32, 0.2, 3.7 + s * 0.5, 0.32, z + 0.85, { rz: Math.PI / 2, seg: 12 }); }
}

const MAKERS: Partial<Record<SiteKind, [(kit: Kit, n: number) => void, number]>> = { minka: [minka, 12], cottage: [cottage, 6], machiya: [machiya, 12], store: [store, 4], flats: [flats, 2], warehouse: [warehouse, 3], barnyard: [barnyard, 4] };
const made = new Map<string, Mould>();

/** The mould for a building, worked out the first time it's wanted. */
export function townBuilding(kind: SiteKind, style: number): Mould | null {
  const maker = MAKERS[kind];
  if (!maker) return null;
  const n = style % maker[1], key = `${kind}${n}`;
  let m = made.get(key);
  if (!m) made.set(key, (m = Kit.mould((kit) => maker[0](kit, n))));
  return m;
}
