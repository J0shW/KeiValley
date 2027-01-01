import { BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry } from 'three';
import { TILE } from './Buildings';
import { behind, pane } from './backs';
import { downpipe } from './Details';
import { hedge } from './greenery';
import { Kit, type Mould } from './Kit';
import type { SiteKind } from './layout';
import type { BuildMaterial } from './materials';
import { pocket, yard } from './Pockets';
import * as street from './StreetBuildings';

/**
 * Plainer buildings for the mainland, light enough to stand in rows of a hundred. Same frame as the
 * others: ground at y = 0, front facing +z, centred on a plot. Each is worked out once and stamped.
 */

export const FRAME = '#5f4636';
const STEEL = '#8f9693';
export const WALLS = ['#e9dfca', '#d9ccb0', '#cfd3cc', '#e4d5bd', '#c9bda4', '#dcd8cb'], ROOFS = [TILE.blue, TILE.grey, TILE.brown, TILE.grey, TILE.teal, '#5b6570'];

const BOARDS = ['#4f3a2c', '#5e4533', '#3f322b', '#6b5240'];

/** Two slopes, a ridge and the walls that close the ends. */
export function roof(kit: Kit, w: number, d: number, y: number, rise: number, color: string, wall: string, o: { over?: number; mat?: BuildMaterial; ends?: BuildMaterial } = {}) {
  const over = o.over ?? 0.7, mat = o.mat ?? 'tiles', half = d / 2, run = half + over, drop = (rise / half) * over, len = Math.hypot(run, rise + drop), a = Math.atan2(rise + drop, run);
  for (const s of [1, -1]) {
    kit.box(mat, color, w + over * 1.4, 0.14, len, 0, y + (rise - drop) / 2 + 0.08, (s * run) / 2, { rx: s * a });
    kit.box('timber', FRAME, w + over * 1.4 - 0.1, 0.12, 0.08, 0, y - drop + 0.02, s * (run - 0.06));
    const g = new BufferGeometry(), x = (s * w) / 2;
    g.setAttribute('position', new BufferAttribute(new Float32Array([x, y, half * s, x, y, -half * s, x, y + rise, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, d, 0, half, rise]), 2));
    g.computeVertexNormals();
    kit.geo(o.ends ?? 'plaster', wall, g);
    // Gutter along the eaves, a board down each side of the gable, and a beam across it
    kit.geo('metal', '#7b6b58', new CylinderGeometry(0.065, 0.065, w + over * 1.3, 6, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), 0, y - drop - 0.01, s * (run + 0.03));
    for (const e of [-1, 1]) kit.box('timber', FRAME, 0.06, 0.24, len - 0.04, e * (w / 2 + over * 0.7 - 0.05), y + (rise - drop) / 2 - 0.02, (s * run) / 2, { rx: s * a });
    const X = s * (w / 2 + 0.03); kit.box('timber', FRAME, 0.1, 0.16, d - 0.2, X, y + 0.06, 0); kit.box('timber', FRAME, 0.1, rise * 0.78, 0.13, X, y + rise * 0.42, 0);
    kit.fine(() => {
      const n = Math.round((w + over * 1.2) / 0.46); for (let i = 0; i <= n; i++) kit.box('timber', '#7a5d47', 0.07, 0.09, over + 0.12, -(w + over * 1.1) / 2 + ((w + over * 1.1) * i) / n, y - drop * 0.5 - 0.035, s * (half + over / 2 - 0.04), { rx: s * a });
      kit.box('plain', '#33291f', 0.03, 0.34, 0.56, X + s * 0.02, y + rise * 0.5, half * 0.24); for (let i = 0; i < 4; i++) kit.box('timber', '#8a6a50', 0.05, 0.03, 0.58, X + s * 0.04, y + rise * 0.5 - 0.13 + i * 0.09, half * 0.24, { rz: -s * 0.5 });
    });
  }
  const long = w + over * 1.4;
  if (mat !== 'tiles') { for (const s of [-1, 1]) kit.box('metal', color, long + 0.04, 0.05, 0.34, 0, y + rise + 0.17, s * 0.15, { rx: s * a }); return; }
  // Tiles laid flat in courses, a round one on top, and a big one stood up at each end
  kit.box('tiles', color, long, 0.13, 0.36, 0, y + rise + 0.15, 0); kit.box('tiles', color, long + 0.02, 0.11, 0.27, 0, y + rise + 0.27, 0);
  kit.geo('tiles', color, new CylinderGeometry(0.11, 0.11, long + 0.04, 7, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0), 0, y + rise + 0.31, 0);
  for (const e of [-1, 1]) { kit.box('tiles', color, 0.12, 0.38, 0.46, e * (long / 2), y + rise + 0.25, 0); kit.box('tiles', color, 0.13, 0.1, 0.2, e * (long / 2), y + rise + 0.5, 0); kit.fine(() => kit.cyl('tiles', color, 0.14, 0.14, 0.05, e * (long / 2 + 0.07), y + rise + 0.26, 0, { rz: Math.PI / 2, seg: 14 })); }
}

function walls(kit: Kit, w: number, h: number, d: number, y: number, wall: string, board: string | null, z = 0) {
  kit.box('plaster', wall, w, h, d, 0, y + h / 2, z, { solid: true });
  if (board) kit.box('planks', board, w + 0.08, 0.95, d + 0.08, 0, y + 0.475, z);
  for (const s of [-1, 1]) for (const t of [-1, 1]) kit.box('timber', FRAME, 0.14, h, 0.14, (s * w) / 2, y + h / 2, z + (t * d) / 2);
  // The frame it hangs on: a beam under the roof, a rail over the boards, posts where the rooms meet
  for (const t of [-1, 1]) { kit.box('timber', FRAME, w, 0.16, 0.1, 0, y + h - 0.1, z + t * (d / 2 + 0.02)); if (board && t < 0) kit.box('timber', FRAME, w + 0.1, 0.07, 0.13, 0, y + 0.97, z - d / 2 - 0.03); }
  for (const s of [-1, 1]) { kit.box('timber', FRAME, 0.1, 0.16, d, s * (w / 2 + 0.02), y + h - 0.1, z); if (board) kit.box('timber', FRAME, 0.13, 0.07, d + 0.1, s * (w / 2 + 0.03), y + 0.97, z); for (const u of [-0.2, 0.2]) kit.box('timber', FRAME, 0.07, h, 0.11, s * (w / 2 + 0.025), y + h / 2, z + u * d); }
  for (const u of [-0.25, 0, 0.25]) kit.box('timber', FRAME, 0.11, h, 0.07, u * w, y + h / 2, z - d / 2 - 0.025);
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
  behind(kit, w, z - d / 2, base, h, n);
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
  if (n % 4 < 2) for (const s of [-1, 1]) { const W = w / 2 - 1.4, X = s * (w / 4 + 1.6); kit.stand(X, 5.9, 0, () => { kit.box('block', '#bdb7a8', W, 1.3, 0.15, 0, 0.35, 0, { solid: true }); kit.box('concrete', '#c9c3b5', W + 0.06, 0.07, 0.24, 0, 1.03, 0); kit.box('block', '#a9a394', 0.32, 1.7, 0.32, -s * (W / 2 - 0.1), 0.5, 0); kit.box('concrete', '#c9c3b5', 0.42, 0.09, 0.42, -s * (W / 2 - 0.1), 1.39, 0); }); }
  else for (const s of [-1, 1]) { hedge(kit, w / 2 - 1.2, 1.15, 0.7, s * (w / 4 + 1.6), 0.45, 5.7, '#5f7f3c'); kit.solid(w / 2 - 1.2, 1.15, 0.7, s * (w / 4 + 1.6), 0.45, 5.7); }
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
  behind(kit, w, z - d / 2, base, h, n);
  kit.at(door, 0, 0, 0, () => canopy(kit, 2.3, base + 2.4, f, 1.1, '#7d7468', 'corrugated'));
  kit.box('concrete', '#b2ab9d', 1.9, 0.2, 0.9, door, 0.08, f + 0.45, { solid: true });
}

/** Long tin shed: a steel frame you can see the ribs of, doors on rails, and a loading step. */
function warehouse(kit: Kit, n: number) {
  const w = 15.4, d = 10, h = 4.4, c = ['#9fb3b0', '#b8a98c', '#8fa3b0'][n % 3], z = -1, f = z + d / 2, trim = ['#5f7a7c', '#7d5a44', '#54687a'][n % 3], base = 0.9;
  kit.box('concrete', '#b3ad9f', w + 0.3, base + 0.7, d + 0.3, 0, base / 2 - 0.35, z, { solid: true });
  kit.box('corrugated', c, w, h + 0.15 - base, d, 0, (h + 0.15 + base) / 2, z, { solid: true });
  for (const s of [-1, 1]) { // ribs up the outside, and the rails the sheets are bolted to
    for (let i = 0; i <= 5; i++) kit.box('metal', trim, 0.16, h + 0.1, 0.16, -w / 2 + (w * i) / 5, h / 2 + 0.1, z + s * (d / 2 + 0.05)); for (let i = 1; i < 3; i++) kit.box('metal', trim, 0.16, h + 0.1, 0.16, s * (w / 2 + 0.05), h / 2 + 0.1, z - d / 2 + (d * i) / 3);
    for (const y of [1, h - 0.02]) { kit.box('metal', trim, w + 0.2, 0.1, 0.12, 0, y, z + s * (d / 2 + 0.03)); kit.box('metal', trim, 0.12, 0.1, d + 0.2, s * (w / 2 + 0.03), y, z); }
  }
  kit.at(0, 0, z, 0, () => {
    roof(kit, w, d, h + 0.15, 1.8, ['#6f8a94', '#8a6452', '#6e7f78'][n % 3], c, { over: 0.5, mat: 'corrugated', ends: 'corrugated' });
    const a = Math.atan2(1.8, d / 2); for (const x of [-4.6, 0, 4.6]) for (const s of [-1, 1]) kit.box('plain', '#dfe4d8', 1.5, 0.05, 3.2, x, h + 0.36 + 0.9, s * d / 4, { rx: s * a }); // sheets that let the light in
    for (const x of [-3, 3]) { kit.cyl('metal', '#a9aeab', 0.24, 0.24, 0.5, x, h + 2.35, 0, { seg: 14 }); kit.geo('metal', '#c3c8c4', new SphereGeometry(0.36, 14, 8).scale(1, 0.78, 1), x, h + 2.75, 0); kit.fine(() => { for (let i = 0; i < 14; i++) kit.box('metal', '#8b918e', 0.02, 0.4, 0.05, x + Math.cos(i * 0.449) * 0.34, h + 2.75, Math.sin(i * 0.449) * 0.34, { ry: -i * 0.449 }); }); }
  });
  for (const s of [-1, 1]) for (const e of [-1, 1]) downpipe(kit, s * (w / 2 - 0.25), h, z + e * (d / 2 + 0.2) - (e > 0 ? 0 : 0.2), 0.2);
  // One door shut, one left open a bit
  for (const s of [-1, 1]) kit.at(s * 3.8, 0, f, 0, () => {
    kit.box('plain', '#1d2022', 3.4, 3.2, 0.04, 0, base + 1.3, 0.06); kit.box('metal', STEEL, 5.6, 0.14, 0.2, s * 0.6, 3.72, 0.2); kit.box('metal', '#6b716e', 5.7, 0.05, 0.3, s * 0.6, 3.82, 0.22);
    for (const e of [-1, 1]) { const x = e * 0.88 + (s > 0 && e > 0 ? 1.35 : 0); kit.box('corrugated', '#7f8f8c', 1.72, 2.7, 0.05, x, 2.28, 0.17 + (e > 0 ? 0.07 : 0)); const Z = 0.21 + (e > 0 ? 0.07 : 0); for (const q of [-0.84, 0.84]) kit.box('metal', trim, 0.07, 2.74, 0.05, x + q, 2.28, Z); for (const y of [0.95, 2.28, 3.62]) kit.box('metal', trim, 1.72, 0.07, 0.05, x, y, Z); kit.box('metal', trim, 2.05, 0.05, 0.03, x, 1.62, Z, { rz: 0.66 }); kit.fine(() => { for (const q of [-0.6, 0.6]) kit.cyl('metal', '#3a3d3e', 0.07, 0.07, 0.05, x + q, 3.72, Z, { rx: Math.PI / 2, seg: 10 }); kit.box('metal', '#2c2f30', 0.05, 0.3, 0.06, x - e * 0.66, 2.1, Z + 0.03); }); }
    for (let i = 0; i < 2; i++) kit.box('plain', i % 2 ? '#26282a' : '#d9b23a', 3.4, 0.14, 0.03, 0, base - 0.18 - i * 0.14, 0.17);
  });
  for (let i = 0; i < 5; i++) pane(kit, 1.5, 0.5, -5.6 + i * 2.8, 4.18, f + 0.02, { frame: STEEL }); for (const s of [-1, 1]) for (const u of [-1, 1]) pane(kit, 1.7, 0.85, s * (w / 2 + 0.02), 2.9, z + u * 3.2, { ry: (s * Math.PI) / 2, frame: STEEL });
  // A platform along the front at the height of a lorry's bed, with steps and rubber to bump against
  kit.box('concrete', '#b9b3a6', 12.4, base + 0.5, 1.5, 0, base / 2 - 0.25, f + 0.85, { solid: true }); kit.box('metal', '#d9b23a', 12.4, 0.06, 0.06, 0, base - 0.02, f + 1.6);
  for (const x of [-4.8, -2.8, 2.8, 4.8]) kit.box('plain', '#232527', 0.24, 0.5, 0.14, x, base - 0.34, f + 1.66); for (let i = 0; i < 3; i++) kit.box('concrete', '#b2ab9d', 0.3, base + 0.3 - i * 0.28, 1.1, 6.35 + i * 0.3, (base - i * 0.28) / 2 - 0.15, f + 0.85, { solid: true });
  kit.box('corrugated', trim, 12.8, 0.05, 1.9, 0, 4.02 - 0.02, f + 1, { rx: 0.12 }); for (const x of [-6, -2, 2, 6]) kit.box('metal', trim, 0.07, 0.07, 1.7, x, 3.86, f + 0.9, { rx: -0.35 });
  kit.fine(() => {
    for (let k = 0; k < 3; k++) { const y = base + k * 0.15; for (const q of [-0.48, 0, 0.48]) kit.box('timber', '#a58a63', 0.12, 0.09, 1, q, y + 0.05, f + 0.85); for (let i = 0; i < 6; i++) kit.box('timber', ['#b0946b', '#a58a63', '#bda07a'][(i + k) % 3], 1.1, 0.025, 0.13, 0, y + 0.11, f + 0.42 + i * 0.172); }
    for (const [x, y, c2] of [[-0.25, 0, '#c8a878'], [0.3, 0, '#b8956a'], [0, 0.42, '#d0b080']] as const) { kit.box('plain', c2, 0.5, 0.4, 0.5, x, base + 0.66 + y, f + 0.85, { ry: x }); kit.box('plain', '#e6ddc8', 0.07, 0.402, 0.502, x, base + 0.661 + y, f + 0.85, { ry: x }); }
    for (let i = 0; i < 3; i++) kit.cyl('metal', ['#3f6f9a', '#3f6f9a', '#a8432e'][i], 0.28, 0.28, 0.86, -6.9 + (i % 2) * 0.6, 0.43, f + 0.6 + (i > 1 ? 0.6 : 0), { seg: 16 });
    kit.box('plain', '#c0392b', 0.2, 0.5, 0.16, 1.55, base + 1.15, f + 0.13);
  });
  kit.lamp(0, 3.6, f + 0.8, 0.8); kit.cyl('metal', '#3f4a4c', 0.06, 0.24, 0.2, 0, 3.55, f + 0.6, { seg: 14 }); kit.cyl('glow', '#fff3d8', 0.1, 0.1, 0.05, 0, 3.45, f + 0.6, { seg: 12 });
}

/** Barn, with a lean-to for the tractor. */
function barnyard(kit: Kit, n: number) {
  const w = 7.6, d = 7.4, h = 3.2, c = BOARDS[n % 4], z = -1;
  kit.at(-1.9, 0, z, 0, () => {
    kit.box('stone', '#a8a294', w + 0.24, 1, d + 0.24, 0, -0.2, 0, { solid: true });
    kit.box('planks', c, w, h, d, 0, 0.15 + h / 2, 0, { solid: true });
    const P = '#6e523e'; for (const s of [-1, 1]) { // posts, rails and a brace or two
      for (const u of [-0.5, -0.2, 0.2, 0.5]) { kit.box('timber', P, 0.16, h, 0.14, u * w, 0.15 + h / 2, s * (d / 2 + 0.03)); kit.box('timber', P, 0.14, h, 0.16, s * (w / 2 + 0.03), 0.15 + h / 2, u * d); }
      for (const y of [0.4, 1.9, h + 0.05]) { kit.box('timber', P, 0.1, 0.13, d, s * (w / 2 + 0.03), y, 0); if (s < 0 || y > 3) kit.box('timber', P, w, 0.13, 0.1, 0, y, s * (d / 2 + 0.03)); }
    }
    const F = d / 2 + 0.05; kit.box('plain', '#1c1815', 2.9, 2.65, 0.04, 0, 1.6, F); kit.box('timber', P, 4.9, 0.18, 0.18, 0.5, 3.02, F + 0.08); kit.box('metal', '#4a4644', 4.7, 0.05, 0.05, 0.5, 2.92, F + 0.14);
    for (const s of [-1, 1]) { const x = s * 0.74 + (s > 0 ? 0.55 : 0); kit.box('planks', '#7b5a40', 1.46, 2.5, 0.05, x, 1.6, F + 0.1 + (s > 0 ? 0.05 : 0)); for (const y of [0.5, 1.6, 2.7]) kit.box('timber', '#64493a', 1.46, 0.13, 0.04, x, y, F + 0.14 + (s > 0 ? 0.05 : 0)); kit.box('timber', '#64493a', 2.3, 0.1, 0.03, x, 1.6, F + 0.14 + (s > 0 ? 0.05 : 0), { rz: s * 0.98 }); }
    pane(kit, 1, 0.6, -w / 2 - 0.02, 2.35, -1.2, { ry: -Math.PI / 2 }); pane(kit, 1.2, 0.6, 1.4, 2.35, -d / 2 - 0.02, { ry: Math.PI }); kit.box('concrete', '#b2ab9d', 3.4, 0.5, 1, 0, 0.02, F + 0.45);
    roof(kit, w, d, h + 0.15, 2.2, n % 2 ? '#7d5a48' : ROOFS[n % 6], c, { mat: n % 2 ? 'corrugated' : 'tiles', ends: 'planks' });
    kit.fine(() => { // hung along the wall: a ladder, onions, tools
      kit.at(-w / 2 - 0.12, 2.1, 1.4, -Math.PI / 2, () => { for (const y of [-0.17, 0.17]) kit.box('timber', '#a58a63', 2.6, 0.07, 0.05, 0, y, 0); for (let i = 0; i < 8; i++) kit.box('timber', '#a58a63', 0.04, 0.34, 0.04, -1.15 + i * 0.33, 0, 0); });
      for (let i = 0; i < 3; i++) { kit.cyl('timber', '#a98a62', 0.016, 0.016, 1.4, -3 + i * 0.2, 0.9, F + 0.14, { rx: -0.1, seg: 6 }); kit.box('metal', '#6e7476', 0.2, 0.24, 0.025, -3 + i * 0.2, 0.3, F + 0.2); }
      for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) kit.geo('plain', i % 2 ? '#c98a4c' : '#b87338', new SphereGeometry(0.05, 7, 5), 2.9 + k * 0.28 + (i % 3 - 1) * 0.05, 2.7 - i * 0.08, F + 0.16);
    });
  });
  for (const t of [-2.6, 0, 2.6]) { kit.box('timber', FRAME, 0.16, 2.6, 0.16, 5.4, 1, z + t, { thin: true }); kit.cyl('concrete', '#a9a498', 0.17, 0.2, 0.3, 5.4, 0.04, z + t, { seg: 10 }); kit.box('timber', FRAME, 0.07, 0.11, 0.75, 5.4, 2.05, z + t + (t > 0 ? -0.28 : 0.28), { rx: t > 0 ? 0.78 : -0.78 }); kit.box('timber', FRAME, 3.9, 0.12, 0.1, 3.9, 2.45, z + t, { rz: -0.14 }); }
  for (const x of [5.4, 4, 2.5]) kit.box('timber', FRAME, 0.1, 0.1, 6.4, x, 2.55 - (x - 3.9) * 0.14 - 0.04, z); kit.box('corrugated', '#8b9a94', 4, 0.05, 6.7, 3.9, 2.58, z, { rz: -0.14 });
  kit.at(3.75, 0, z + 0.1, 0, () => tractor(kit, n));
  kit.fine(() => { for (let i = 0; i < 4; i++) kit.box('plain', ['#d8b23c', '#4f8fb5', '#d8b23c', '#c8452f'][i], 0.5, 0.26, 0.34, 4.9, 0.14 + (i % 2) * 0.27, z - 2.6 + Math.floor(i / 2) * 0.5); });
}
const SQUARE: [number, number][] = [[-1, 0.42], [-0.95, 0.66], [-0.6, 0.76], [0.6, 0.76], [0.95, 0.66], [1, 0.42], [1, 0], [-1, 0]];
/** A small red one, older than the barn. Nose towards +z. */
export function tractor(kit: Kit, n: number) {
  const red = ['#b8432f', '#b8432f', '#3f6f9a', '#c77a2c'][n % 4], dark = '#2a2b2c', s = new Shape(); SQUARE.forEach(([x, y], i) => (i ? s.lineTo(x * 0.3, y * 0.72) : s.moveTo(x * 0.3, y * 0.72))); s.closePath();
  kit.geo('plain', red, new ExtrudeGeometry(s, { depth: 1.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }).translate(0, 0.62, 0.1)); kit.box('plain', dark, 0.46, 0.4, 0.03, 0, 0.86, 1.2); kit.box('metal', '#4a4d4e', 0.34, 0.32, 1.7, 0, 0.5, 0.15);
  for (const q of [-1, 1]) {
    for (const [r, W, Z, X] of [[0.56, 0.3, -0.5, 0.6], [0.32, 0.18, 0.95, 0.46]] as const) {
      kit.geo('plain', dark, new TorusGeometry(r - W * 0.42, W * 0.42, 7, 20).rotateY(Math.PI / 2).scale(1.15, 1, 1), q * X, r, Z); kit.cyl('plain', '#e0c04a', r * 0.56, r * 0.56, W * 0.5, q * X, r, Z, { rz: Math.PI / 2, seg: 16 }); kit.cyl('metal', '#8b8f8c', 0.07, 0.07, W * 0.8, q * X, r, Z, { rz: Math.PI / 2, seg: 10 });
      if (r > 0.5) kit.fine(() => { for (let i = 0; i < 16; i++) for (const e of [-1, 1]) { const a = (i + (e > 0 ? 0.5 : 0)) * 0.3927; kit.box('plain', '#1f2021', 0.17, 0.06, 0.05, q * X + e * 0.075, r + Math.cos(a) * r * 0.985, Z + Math.sin(a) * r * 0.985, { rx: a, ry: e * 0.5 }); } });
    }
    const g = new CylinderGeometry(0.64, 0.64, 0.36, 12, 1, true, -0.5, 2.1).rotateZ(Math.PI / 2); kit.geo('plain', red, g, q * 0.6, 0.56, -0.5, { rx: -0.2 }); kit.box('plain', red, 0.03, 0.34, 0.8, q * 0.42, 0.98, -0.5); kit.cyl('plain', '#fff3d0', 0.07, 0.07, 0.04, q * 0.19, 1.02, 1.23, { rx: Math.PI / 2, seg: 14 });
  }
  kit.box('plain', dark, 0.42, 0.07, 0.38, 0, 1, -0.55); kit.box('plain', dark, 0.42, 0.28, 0.06, 0, 1.15, -0.76, { rx: -0.2 }); kit.cyl('metal', '#3a3d3e', 0.02, 0.02, 0.5, 0, 1.25, -0.02, { rx: -0.6, seg: 7 }); kit.geo('plain', dark, new TorusGeometry(0.19, 0.018, 6, 18), 0, 1.43, -0.17, { rx: -1.05 });
  kit.cyl('metal', '#4a4644', 0.035, 0.035, 0.7, 0.2, 1.5, 0.75, { seg: 9 }); kit.cyl('metal', '#3a3634', 0.06, 0.06, 0.34, 0.2, 1.42, 0.75, { seg: 10 }); kit.box('metal', '#5a5e5f', 1.1, 0.3, 0.5, 0, 0.42, -1.25); kit.cyl('metal', '#6e7476', 0.22, 0.22, 1, 0, 0.3, -1.35, { rz: Math.PI / 2, seg: 9 });
  kit.solid(1.4, 1.1, 2.6, 0, 0.55, 0);
}

const MAKERS: Partial<Record<SiteKind, [(kit: Kit, n: number) => void, number]>> = { minka: [minka, 12], cottage: [cottage, 6], machiya: [street.machiya, 12], zakkyo: [street.zakkyo, 12], pocket: [pocket, 12], yard: [yard, 16], townhouse: [street.townhouse, 12], store: [street.store, 4], flats: [street.flats, 2], warehouse: [warehouse, 3], barnyard: [barnyard, 4] };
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
