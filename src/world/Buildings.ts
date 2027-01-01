import { BufferAttribute, BufferGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { bicycle, doorway, downpipe, eaves, gasBottles, gutter, letterbox, meter, tapAndHose, waterButt, weeds, woodpile } from './Details';
import { behind, braced, logRail, ribbed } from './backs';
import { bloom, leafy } from './greenery';
import { netPile } from './lumps';
import type { Kit } from './Kit';
import type { Site } from './layout';
import { registerSign, type BuildMaterial } from './materials';
import { signTexture } from './textures';

/** All builders work in the site's local frame: ground at y = 0, front facing +z. */

export const WOOD = '#5a4030', FRAME = '#6b4a33';
const DARK = '#3c2c24', CREAM = '#efe4cb', PAPER = '#f7efd9';
export const TILE = { blue: '#6e7f92', grey: '#7c8086', brown: '#93614a', teal: '#5f8580' };

interface RoofOptions { w: number; d: number; y: number; rise: number; over?: number; tile: string; mat?: BuildMaterial; wall?: BuildMaterial; wallColor?: string }

/** Gable roof with the ridge along x and a gentle upward sweep at the eaves. */
export function gable(kit: Kit, o: RoofOptions) {
  const over = o.over ?? 0.75, mat = o.mat ?? 'tiles', w = o.w + over * 1.5;
  const half = o.d / 2, pitch = o.rise / half;
  // Two planes per side: steep above, flatter towards the eaves.
  const midZ = half * 0.55, midY = o.rise - midZ * pitch * 1.12, eaveZ = half + over, eaveY = midY - (eaveZ - midZ) * pitch * 0.78;
  for (const s of [1, -1]) {
    const slab = (z0: number, y0: number, z1: number, y1: number) => {
      const len = Math.hypot(z1 - z0, y1 - y0) + 0.06, a = Math.atan2(y0 - y1, z1 - z0);
      kit.box(mat, o.tile, w, 0.13, len, 0, o.y + (y0 + y1) / 2 + 0.1, (s * (z0 + z1)) / 2, { rx: s * a });
      kit.box('timber', FRAME, w - 0.16, 0.07, len, 0, o.y + (y0 + y1) / 2, (s * (z0 + z1)) / 2, { rx: s * a });
    };
    slab(0, o.rise, midZ, midY);
    slab(midZ, midY, eaveZ, eaveY);
    if (mat !== 'thatch') eaves(kit, w, o.y + eaveY + 0.03, eaveZ, s, mat === 'tiles', o.tile, FRAME);
    if (mat === 'tiles') for (const e of [1, -1]) for (const [z0, y0, z1, y1] of [[0, o.rise, midZ, midY], [midZ, midY, eaveZ, eaveY]]) { // barge boards and verge tiles
      const len = Math.hypot(z1 - z0, y1 - y0) + 0.05, a = Math.atan2(y0 - y1, z1 - z0);
      kit.box('timber', FRAME, 0.05, 0.2, len, e * (w / 2 - 0.03), o.y + (y0 + y1) / 2 - 0.03, (s * (z0 + z1)) / 2, { rx: s * a });
      kit.cyl('tiles', o.tile, 0.075, 0.075, len, e * (w / 2 - 0.05), o.y + (y0 + y1) / 2 + 0.19, (s * (z0 + z1)) / 2, { rx: s * a + Math.PI / 2, seg: 9 });
    }
  }
  if (mat === 'tiles') {
    kit.box('tiles', o.tile, w + 0.04, 0.3, 0.3, 0, o.y + o.rise + 0.24, 0);
    kit.cyl('plain', o.tile, 0.12, 0.12, w + 0.1, 0, o.y + o.rise + 0.42, 0, { rz: Math.PI / 2, seg: 8 });
    for (const s of [1, -1]) { // onigawara end tiles
      kit.box('plain', o.tile, 0.16, 0.5, 0.52, (s * w) / 2, o.y + o.rise + 0.3, 0);
      kit.box('plain', o.tile, 0.14, 0.3, 0.2, (s * w) / 2, o.y + o.rise + 0.62, 0);
    }
  } else kit.box('plain', o.tile, w, 0.08, 0.5, 0, o.y + o.rise + 0.14, 0);

  // Gable end walls
  for (const s of [1, -1]) {
    const x = (s * o.w) / 2, g = new BufferGeometry();
    const p = [[x, o.y, half * s], [x, o.y, -half * s], [x, o.y + midY, -midZ * s], [x, o.y + o.rise, 0], [x, o.y + midY, midZ * s]];
    g.setAttribute('position', new BufferAttribute(new Float32Array(p.flat()), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(p.flatMap((v) => [v[2], v[1]])), 2));
    g.setIndex([0, 1, 2, 0, 2, 4, 4, 2, 3]);
    g.computeVertexNormals();
    kit.geo(o.wall ?? 'plaster', o.wallColor ?? CREAM, g);
    kit.box('timber', FRAME, 0.08, 0.14, o.d, x + s * 0.02, o.y + 0.02, 0);
    kit.box('timber', FRAME, 0.08, o.rise * 0.9, 0.14, x + s * 0.02, o.y + o.rise * 0.45, 0);
  }
}

/** Lean-to roof along the front, used over porches and shop fronts. */
export function pent(kit: Kit, w: number, y: number, z: number, depth: number, tile: string, mat: BuildMaterial = 'tiles') {
  const drop = depth * 0.36, len = Math.hypot(depth, drop), a = Math.atan2(drop, depth);
  kit.box(mat, tile, w, 0.12, len, 0, y - drop / 2, z + depth / 2, { rx: a });
  kit.box('timber', FRAME, w - 0.1, 0.06, len - 0.05, 0, y - drop / 2 - 0.09, z + depth / 2, { rx: a });
  if (mat === 'tiles') eaves(kit, w, y - drop + 0.02, z + depth, 1, true, tile, FRAME); else gutter(kit, w, y - drop, z + depth + 0.08);
}

/** Sliding window/door: frame, glass and glazing bars. */
export function sash(kit: Kit, w: number, h: number, x: number, y: number, z: number, o: { panes?: number; ry?: number; shoji?: boolean; frame?: string; /** Nobody has put a light on behind it. */ dark?: boolean } = {}) {
  kit.at(x, y, z, o.ry ?? 0, () => {
    const f = o.frame ?? FRAME, panes = o.panes ?? 2;
    kit.box(o.shoji ? 'glow' : 'glass', o.shoji ? PAPER : '#5d7f8c', w, h, 0.05, 0, 0, 0.02);
    if (o.shoji && w > 2 && !o.dark) kit.lamp(0, 0, 0.9, 0.5);
    kit.box('timber', f, w + 0.14, 0.09, 0.13, 0, h / 2, 0.03);
    kit.box('timber', f, w + 0.2, 0.09, 0.18, 0, -h / 2, 0.05);
    kit.box('metal', '#9aa19e', w, 0.018, 0.045, 0, -h / 2 + 0.05, 0.075);
    for (let i = 1; i < panes; i++) kit.box('metal', '#3a3d3c', 0.022, 0.11, 0.012, -w / 2 + (w * i) / panes + 0.055, -0.02 * h, 0.052);
    for (let i = 0; i <= panes; i++) kit.box('timber', f, 0.07, h, 0.11, -w / 2 + (w * i) / panes, 0, 0.035);
    if (o.shoji) for (let i = 1; i < 4; i++) kit.box('timber', f, w, 0.025, 0.07, 0, -h / 2 + (h * i) / 4, 0.025);
    else kit.box('timber', f, w, 0.035, 0.07, 0, -h * 0.08, 0.025);
  });
}

/** Timber-framed body: dark boards below, plaster above, exposed posts. */
export function body(kit: Kit, w: number, h: number, d: number, y: number, o: { boards?: number; board?: string; wall?: string } = {}) {
  const b = o.boards ?? 0.95;
  kit.box('plaster', o.wall ?? CREAM, w, h, d, 0, y + h / 2, 0, { solid: true });
  if (b > 0) kit.box('planks', o.board ?? WOOD, w + 0.08, b, d + 0.08, 0, y + b / 2, 0);
  const nx = Math.round(w / 1.9), nz = Math.round(d / 1.9);
  for (const s of [1, -1]) {
    for (let i = 0; i <= nx; i++) kit.box('timber', FRAME, 0.13, h, 0.1, -w / 2 + (w * i) / nx, y + h / 2, (s * d) / 2 + s * 0.03);
    for (let i = 0; i <= nz; i++) kit.box('timber', FRAME, 0.1, h, 0.13, (s * w) / 2 + s * 0.03, y + h / 2, -d / 2 + (d * i) / nz);
  }
  kit.box('timber', FRAME, w + 0.14, 0.12, d + 0.14, 0, y + b, 0);
  kit.box('timber', FRAME, w + 0.14, 0.16, d + 0.14, 0, y + h - 0.08, 0);
}

function airConditioner(kit: Kit, x: number, z: number, ry: number) {
  kit.at(x, 0.32, z, ry, () => {
    kit.box('plain', '#e9e7de', 0.8, 0.56, 0.3, 0, 0.12, 0.2, { solid: true });
    kit.geo('plain', '#8b8d8a', new TorusGeometry(0.2, 0.02, 6, 18), -0.12, 0.12, 0.36);
    kit.cyl('plain', '#74777a', 0.19, 0.19, 0.02, -0.12, 0.12, 0.35, { rx: Math.PI / 2, seg: 16 });
    kit.cyl('plain', '#e2ddcd', 0.035, 0.035, 2.2, 0.32, 1.4, 0.1, { seg: 6 });
  });
}

export function pottedPlants(kit: Kit, x: number, z: number, n: number) {
  const flowers = ['#e8778f', '#f2b84b', '#f4f0e4', '#9c7bd0', '#e2604a'];
  for (let i = 0; i < n; i++) {
    const px = x + i * 0.42, pz = z + (i % 2) * 0.16, h = 0.24 + (i % 3) * 0.05;
    kit.cyl('plain', i % 2 ? '#a9603f' : '#c9c4b4', 0.15, 0.11, h, px, h / 2, pz, { seg: 10 });
    leafy(kit, px, h + 0.13, pz, 0.21, i);
    for (let k = 0; k < 5; k++) bloom(kit, flowers[(i + k * (i % 2)) % 5], 0.065, px + Math.cos(k * 1.3 + i) * 0.14, h + 0.24 + (k % 2) * 0.05, pz + Math.sin(k * 1.3 + i) * 0.14);
  }
}

export const STYLES = [
  { tile: TILE.blue, wall: CREAM, board: WOOD, floors: 2, w: 9, d: 7 },
  { tile: TILE.grey, wall: '#f0e9da', board: '#4a3a30', floors: 1, w: 9.4, d: 7 },
  { tile: TILE.brown, wall: '#ecdcb8', board: '#6d4c36', floors: 2, w: 8.4, d: 6.6 },
  { tile: TILE.teal, wall: '#efe8d8', board: '#57463a', floors: 1, w: 8.6, d: 6.6 },
  { tile: TILE.blue, wall: '#e4d8c0', board: '#3f322b', floors: 2, w: 7.8, d: 6.4 },
  { tile: TILE.grey, wall: '#f2ead6', board: '#7a5a40', floors: 1, w: 8.4, d: 6.6 },
];

/** Village house. Style 0 is the player's home. */
export function house(kit: Kit, site: Site, styleIndex = site.style ?? 0) {
  const s = STYLES[styleIndex];
  const base = 0.42, h1 = 2.7;
  const back = -(site.d - s.d) / 2 + 0.6; // sit towards the back of the plot
  kit.at(site.kind === 'home' ? -3.6 : 0, 0, back, 0, () => {
    kit.box('concrete', '#c9c1b2', s.w + 0.3, base + 0.6, s.d + 0.3, 0, base / 2 - 0.3, 0, { solid: true });
    body(kit, s.w, h1, s.d, base, { wall: s.wall, board: s.board });
    const front = s.d / 2 + 0.06;

    // Entrance on the right, engawa veranda with paper screens on the left.
    const doorX = s.w / 2 - 1.4;
    sash(kit, 1.7, 2.05, doorX, base + 1.04, front, { panes: 2 });
    kit.box('concrete', '#b9b2a4', 2.2, 0.22, 1.1, doorX, 0.11, front + 0.55, { solid: true });
    const ew = s.w - 3.4, ex = -s.w / 2 + ew / 2 + 0.3;
    sash(kit, ew, 1.95, ex, base + 1.05, front, { panes: 4, shoji: true, dark: site.empty });
    kit.box('planks', '#a97d55', ew + 0.4, 0.1, 1, ex, base - 0.03, front + 0.5, { solid: true });
    for (let i = 0; i < 4; i++) kit.box('timber', FRAME, 0.11, base, 0.11, ex - ew / 2 + (ew * i) / 3, base / 2 - 0.05, front + 0.9);
    kit.box('stone', '#a8a49a', 0.9, 0.22, 0.45, ex, 0.1, front + 1.3);

    // Side and back windows
    for (const side of [1, -1]) for (const z of [-1.5, 1.4]) sash(kit, 1.4, 1, side * (s.w / 2 + 0.05), base + 1.7, z, { ry: (side * Math.PI) / 2 });
    for (const x of [-2.2, 1.6]) sash(kit, 1.5, 0.9, x, base + 1.75, -s.d / 2 - 0.05, { ry: Math.PI });
    airConditioner(kit, -s.w / 2 - 0.1, -1.2, -Math.PI / 2);
    // The working side of the house
    kit.at(s.w / 2 + 0.05, 0, 0, Math.PI / 2, () => { gasBottles(kit, 2.1); meter(kit, 0.35, 1.75); tapAndHose(kit, -1.5); });
    kit.at(0, 0, front, 0, () => { doorway(kit, doorX + 1.05); if (site.kind !== 'home') letterbox(kit, doorX - 1.15, 1.5); });
    if (s.floors === 1) for (const x of [-1, 1]) downpipe(kit, x * (s.w / 2 - 0.05), base + 2.45, front + 0.02, 0.85);
    waterButt(kit, -s.w / 2 + 0.2, front + 0.42);
    if (site.empty) woodpile(kit, -s.w / 2 - 0.4, 1.4, Math.PI / 2);
    else if (styleIndex % 3 !== 1) bicycle(kit, doorX + 0.1, front + 2.5, 0.35 + styleIndex, ['#3e6f7e', '#8c3b34', '#5c6e4a'][styleIndex % 3]);
    else woodpile(kit, -s.w / 2 - 0.4, 1.4, Math.PI / 2);
    weeds(kit, -s.w / 2, s.w / 2, -s.d / 2 - 0.2, styleIndex); weeds(kit, -s.w / 2, -s.w / 2 + 1.2, front + 0.22, styleIndex + 3);
    for (const x of [-0.12, 0.12]) kit.geo('plain', '#6d5540', new SphereGeometry(0.06, 8, 5).scale(0.75, 0.4, 1.9), doorX + x + 0.3, 0.25, front + 0.35); // shoes left on the step

    if (s.floors === 2) {
      const w2 = s.w - 1.6, d2 = s.d - 1.5, y2 = base + h1;
      // Skirt roof all the way round the first floor
      for (const [ry, len, off] of [[0, s.w + 1.5, d2 / 2], [Math.PI, s.w + 1.5, d2 / 2], [Math.PI / 2, s.d + 1.5, w2 / 2], [-Math.PI / 2, s.d + 1.5, w2 / 2]]) {
        kit.at(0, 0, 0, ry, () => pent(kit, len, y2 + 0.62, off, 1.55, s.tile));
      }
      body(kit, w2, 2.75, d2, y2, { boards: 0, wall: s.wall });
      const f2 = d2 / 2 + 0.05;
      sash(kit, 2.6, 1.15, -w2 / 4 - 0.1, y2 + 1.65, f2, { panes: 3 });
      sash(kit, 1.8, 1.15, w2 / 4 + 0.2, y2 + 1.65, f2, { panes: 2 });
      sash(kit, 1.6, 1, w2 / 2 + 0.05, y2 + 1.65, 0, { ry: Math.PI / 2 });
      sash(kit, 1.6, 1, -w2 / 2 - 0.05, y2 + 1.65, 0, { ry: -Math.PI / 2 });
      gable(kit, { w: w2, d: d2, y: y2 + 2.75, rise: 1.7, tile: s.tile, wallColor: s.wall });
      // TV antenna
      const top = y2 + 2.75 + 1.7;
      kit.cyl('metal', '#9aa0a2', 0.025, 0.025, 2.2, w2 / 4, top + 1.2, 0, { seg: 5 });
      for (let i = 0; i < 6; i++) kit.box('metal', '#9aa0a2', 0.9 - i * 0.08, 0.02, 0.02, w2 / 4, top + 2.1, -0.5 + i * 0.2);
      kit.box('metal', '#9aa0a2', 0.025, 0.025, 1.3, w2 / 4, top + 2.1, 0);
    } else {
      gable(kit, { w: s.w, d: s.d, y: base + h1, rise: 2.2, over: 1, tile: s.tile, wallColor: s.wall });
      kit.at(doorX, 0, 0, 0, () => pent(kit, 2.6, base + 2.75, s.d / 2 - 0.1, 1.5, s.tile));
    }
    if (!site.empty) pottedPlants(kit, doorX + 1.05 - 2.9, front + 1.5, 3);
  });

  // Yard: block wall round the back, laundry, hedge in front
  const hw = site.w / 2 - 0.2, hd = site.d / 2 - 0.2;
  const wall = (x: number, z: number, len: number, ry: number) => {
    kit.box('block', '#cbc5b6', len, 1.25, 0.16, x, 0.45, z, { ry, solid: true });
    kit.box('concrete', '#d8d2c4', len + 0.06, 0.08, 0.24, x, 1.1, z, { ry });
  };
  wall(0, -hd, hw * 2, 0);
  wall(-hw, -hd * 0.3, hd * 1.4, Math.PI / 2);
  weeds(kit, -hw, hw, -hd + 0.14, styleIndex + 7);
  if (styleIndex % 2 === 0) wall(hw, -hd * 0.3, hd * 1.4, Math.PI / 2);
  if (styleIndex !== 1 && !site.empty) laundry(kit, -hw + 2.6, hd - 1.8);
}

const CLOTH = ['#f5f2ea', '#8db4cf', '#e59a8b', '#f0d58c', '#f5f2ea', '#7e9b7c'];
export function laundry(kit: Kit, x: number, z: number) {
  for (const s of [-1, 1]) kit.cyl('metal', '#c5c9c6', 0.03, 0.03, 1.8, x + s * 1.6, 0.9, z, { seg: 6 });
  kit.cyl('plain', '#7fae9b', 0.025, 0.025, 3.5, x, 1.76, z, { rz: Math.PI / 2, seg: 6 });
  for (let i = 0; i < 5; i++) {
    const w = 0.4 + (i % 3) * 0.1, h = 0.55 + ((i * 7) % 4) * 0.12;
    kit.box('plain', CLOTH[(i + Math.round(Math.abs(x))) % 6], w, h, 0.025, x - 1.25 + i * 0.62, 1.74 - h / 2, z, { rx: 0.05 });
  }
}

export function vendingMachine(kit: Kit, x: number, z: number, color: string, ry = 0) {
  kit.stand(x, z, ry, () => {
    kit.box('plain', color, 1, 1.85, 0.72, 0, 0.98, 0, { solid: true });
    kit.box('plain', '#3a3a3c', 0.96, 0.08, 0.66, 0, 0.04, 0);
    kit.box('glow', '#fbfaf2', 0.84, 0.92, 0.03, 0, 1.36, 0.36);
    kit.lamp(0, 1.4, 0.9, 0.45);
    const cans = ['#d8483c', '#3c78b8', '#e9b53a', '#4c9a5c', '#f3efe4', '#7a4a2e'];
    kit.fine(() => { for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) kit.cyl('plain', cans[(i * 5 + r * 2) % 6], 0.036, 0.036, 0.15, -0.33 + i * 0.11, 1.05 + r * 0.29, 0.41, { seg: 6 }); });
    kit.box('plain', '#2c2d30', 0.6, 0.17, 0.03, -0.08, 0.42, 0.36);
    kit.box('plain', '#d9d9d4', 0.16, 0.3, 0.03, 0.32, 0.72, 0.36);
  });
}

export function shop(kit: Kit) {
  const w = 8, d = 5.6, h = 2.9;
  kit.at(0, 0, -1.2, 0, () => {
    kit.box('concrete', '#c4bcad', w + 0.2, 0.7, d + 0.2, 0, -0.17, 0, { solid: true });
    body(kit, w, h, d, 0.15, { wall: '#efe0be', board: '#6a4a35' });
    sash(kit, 4.6, 2.2, -0.9, 1.3, d / 2 + 0.07, { panes: 4, frame: '#8b6a4a' });
    sash(kit, 1.4, 1, w / 2 + 0.05, 1.8, 0, { ry: Math.PI / 2 });
    gable(kit, { w, d, y: h + 0.15, rise: 1.9, tile: TILE.brown, wallColor: '#efe0be' });
    behind(kit, w, -d / 2, 0.15, h, 1);
    // Striped awning
    for (let i = 0; i < 12; i++) kit.box('plain', i % 2 ? '#f5efe0' : '#c9543f', 0.5, 0.05, 1.7, -3.65 + i * 0.5, 2.62, d / 2 + 0.8, { rx: 0.32 });
    for (let i = 0; i < 12; i++) kit.box('plain', i % 2 ? '#f5efe0' : '#c9543f', 0.5, 0.22, 0.03, -3.65 + i * 0.5, 2.24, d / 2 + 1.6);
    const board = registerSign('shop', signTexture('みなと商店', { bg: '#f3e7c8', fg: '#7b2d20', border: '#7b2d20', w: 640, h: 128 }));
    kit.box('plain', '#7b2d20', 4.6, 0.96, 0.08, -0.9, 3.5, d / 2 + 1.0);
    signFace(kit, board, 4.5, 0.86, -0.9, 3.5, d / 2 + 1.05);
    const ice = registerSign('ice', signTexture('氷', { bg: '#f7fbfb', fg: '#d5402f', border: '#3a86b8', w: 256, h: 320, size: 190 }));
    kit.cyl('plain', '#d8cdb0', 0.02, 0.02, 0.8, 2.35, 2.42, d / 2 + 1.25, { rz: Math.PI / 2, seg: 5 });
    signFace(kit, ice, 0.6, 0.76, 2.35, 2.02, d / 2 + 1.25);
    signFace(kit, ice, 0.6, 0.76, 2.35, 2.02, d / 2 + 1.24, Math.PI);
    // Produce stand
    kit.box('planks', '#a97d55', 2.6, 0.6, 0.8, -2.3, 0.3, d / 2 + 0.75, { solid: true });
    const veg = ['#e2583e', '#f0a33a', '#6f9c46', '#8c4a86', '#efd35c'];
    for (let i = 0; i < 5; i++) {
      kit.box('plain', '#c8a878', 0.46, 0.1, 0.66, -3.32 + i * 0.51, 0.66, d / 2 + 0.75);
      for (let k = 0; k < 12; k++) kit.geo('plain', veg[i], new SphereGeometry(0.075, 7, 6), -3.47 + i * 0.51 + (k % 3) * 0.14, 0.74 + (k % 2) * 0.02, d / 2 + 0.52 + Math.floor(k / 3) * 0.15);
    }
  });
  vendingMachine(kit, 2.6, 2.05, '#c8372d');
  vendingMachine(kit, 3.75, 2.05, '#eef0ee');
  bicycle(kit, 4.9, 3.5, 1.2, '#b8b4a2');
  // Bench and a round red post box
  bench(kit, 0.5, 2.35, 0);
  kit.cyl('plain', '#c7392c', 0.21, 0.21, 1.15, -4.1, 0.66, 3.2, { solid: true });
  kit.cyl('plain', '#8f281f', 0.25, 0.25, 0.14, -4.1, 0.07, 3.2);
  kit.geo('plain', '#c7392c', new SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), -4.1, 1.23, 3.2);
  kit.box('plain', '#2b2020', 0.2, 0.035, 0.05, -4.1, 1.06, 3.4);
}

export function signFace(kit: Kit, mat: BuildMaterial, w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  kit.geo(mat, '#ffffff', g, x, y, z, { ry });
}

export function bench(kit: Kit, x: number, z: number, ry: number) {
  kit.stand(x, z, ry, () => {
    kit.box('plain', '#5f9bb0', 1.7, 0.05, 0.42, 0, 0.44, 0);
    kit.box('plain', '#5f9bb0', 1.7, 0.34, 0.05, 0, 0.74, -0.22, { rx: -0.12 });
    for (const s of [-0.7, 0.7]) kit.box('metal', '#c9ccc8', 0.05, 0.44, 0.38, s, 0.22, 0);
    kit.solid(1.7, 0.47, 0.42, 0, 0.235, 0); kit.seat(0, 0.465, 0.02, 0, 1.7);
  });
}

/** Fishing co-op: open-fronted steel shed on the quay. */
export function coop(kit: Kit) {
  const w = 12, d = 9, h = 3.6;
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) for (const z of [-d / 2, d / 2]) kit.box('metal', '#8aa0a4', 0.2, h, 0.2, x, h / 2, z, { solid: true });
  kit.box('corrugated', '#a8c0bf', w, h, 0.1, 0, h / 2, -d / 2, { solid: true });
  for (const s of [-1, 1]) kit.box('corrugated', '#a8c0bf', 0.1, h, d, (s * w) / 2, h / 2, 0, { solid: true });
  gable(kit, { w, d, y: h, rise: 1.7, over: 0.7, tile: '#7f9aa3', mat: 'corrugated', wall: 'corrugated', wallColor: '#a8c0bf' });
  ribbed(kit, w, h, d, '#6f8a90');
  const s = registerSign('coop', signTexture('港漁業協同組合', { bg: '#2f5f7c', fg: '#f6f1e2', w: 1024, h: 128 }));
  kit.box('plain', '#24485e', 8.2, 1.05, 0.08, 0, h - 0.35, d / 2 + 0.14);
  signFace(kit, s, 8, 0.95, 0, h - 0.35, d / 2 + 0.19);
  // Steel sorting table, ice bin, nets with floats
  kit.box('metal', '#c3cac9', 2.9, 0.06, 0.95, -3.7, 0.86, -3.3); for (const x of [-5, -2.4]) for (const z of [-3.68, -2.92]) kit.cyl('metal', '#9aa3a2', 0.03, 0.03, 0.85, x, 0.42, z, { seg: 8 });
  for (const s of [-1, 1]) kit.box('metal', '#c3cac9', 2.9, 0.09, 0.03, -3.7, 0.92, -3.3 + s * 0.46);
  kit.solid(2.9, 0.9, 0.95, -3.7, 0.45, -3.3);
  kit.box('plain', '#e08a3c', 1.5, 0.8, 1.1, 3.9, 0.4, -3.3, { solid: true });
  netPile(kit, 0.6, -3, 1.1);
  for (const s of [-1, 1]) downpipe(kit, s * (w / 2 - 0.2), h - 0.1, d / 2 + 0.14, 0.4);
}

/** Rolled up by machine: wound straw at the ends, and tied round with twine. */
function strawBale(kit: Kit, x: number, y: number, z: number, n: number) {
  const g = new LatheGeometry([[0, 0.43], [0.1, 0.45], [0.38, 0.46], [0.445, 0.42], [0.46, 0.3], [0.455, 0], [0.46, -0.3], [0.445, -0.42], [0.38, -0.46], [0.1, -0.45], [0, -0.43]].map(([a, b]) => new Vector2(a, b)).reverse(), 26), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), h = p.getY(i), k = 1 + Math.sin(a * 9 + h * 11 + n) * 0.012 + Math.sin(a * 2 + n) * 0.02; p.setXYZ(i, p.getX(i) * k, h, p.getZ(i) * k); uv.setXY(i, (a / Math.PI) * 1.4, Math.abs(h) > 0.4 ? r * 3 : h * 1.2); }
  const shade = new Float32Array(p.count); for (let i = 0; i < p.count; i++) shade[i] = 0.84 + 0.16 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 23 + p.getY(i) * 31 + n); g.setAttribute('shade', new BufferAttribute(shade, 1)); g.computeVertexNormals(); kit.geo('plain', ['#d9bd78', '#cfae66', '#dcc486'][n % 3], g, x, y, z, { rx: Math.PI / 2, ry: n * 0.07 });
  kit.fine(() => { for (const s of [-0.24, 0, 0.24]) kit.geo('plain', '#e9e2cc', new TorusGeometry(0.463, 0.006, 4, 26), x, y, z + s); for (let t = 0; t < 3; t++) kit.geo('plain', '#a98a4c', new TorusGeometry(0.11 + t * 0.11, 0.008, 4, 22), x, y, z + 0.455); });
}

/** Big old thatched farmhouse with a mossy, steep roof. */
export function farmhouse(kit: Kit) {
  const w = 12, d = 7.6, base = 0.45, h = 2.7;
  kit.at(-1.5, 0, -2.6, 0, () => {
    kit.box('stone', '#b2ab9c', w + 0.4, base + 0.6, d + 0.4, 0, base / 2 - 0.3, 0, { solid: true });
    body(kit, w, h, d, base, { board: '#4a3426', boards: 1.1 });
    const f = d / 2 + 0.06;
    sash(kit, 6.4, 2, -2.2, base + 1.05, f, { panes: 6, shoji: true });
    sash(kit, 2, 2.1, 4, base + 1.06, f, { panes: 2 });
    kit.box('planks', '#9b714c', 7, 0.1, 1.15, -2.2, base - 0.03, f + 0.55, { solid: true });
    for (let i = 0; i < 5; i++) kit.box('timber', DARK, 0.13, h + base, 0.13, -5.6 + i * 1.7, (h + base) / 2, f + 1.05);
    for (const s of [1, -1]) sash(kit, 1.5, 1, s * (w / 2 + 0.05), base + 1.7, 0.6, { ry: (s * Math.PI) / 2 });
    // Thatch: thick, steep, softened by a tiled skirt beneath
    for (const [ry, len, off] of [[0, w + 2.6, d / 2 - 0.5], [Math.PI, w + 2.6, d / 2 - 0.5], [Math.PI / 2, d + 2.6, w / 2 - 0.5], [-Math.PI / 2, d + 2.6, w / 2 - 0.5]])
      kit.at(0, 0, 0, ry, () => pent(kit, len, base + h + 0.5, off, 1.8, TILE.grey));
    const y = base + h + 0.2, rise = 4, half = d / 2 + 0.25, len = Math.hypot(half, rise), a = Math.atan2(rise, half);
    for (const s of [1, -1]) {
      kit.box('thatch', '#b89f6c', w + 0.9, 0.5, len + 0.3, 0, y + rise / 2 + 0.1, (s * half) / 2, { rx: s * a });
      kit.box('plain', '#7f8a4c', w * 0.5, 0.06, len * 0.45, s * 1.6, y + rise * 0.62 + 0.38, s * half * 0.32 + s * 0.12, { rx: s * a });
    }
    for (const s of [1, -1]) {
      const g = new BufferGeometry(), x = (s * (w - 0.2)) / 2;
      g.setAttribute('position', new BufferAttribute(new Float32Array([x, y, half * s, x, y, -half * s, x, y + rise, 0]), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, d, 0, d / 2, rise]), 2));
      g.computeVertexNormals();
      kit.geo('planks', '#6b5138', g);
    }
    kit.box('thatch', '#7f6a48', w + 1.1, 0.4, 0.95, 0, y + rise + 0.32, 0);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) kit.cyl('timber', '#5a4630', 0.07, 0.07, 1.5, -4.6 + i * 1.84, y + rise + 0.35, s * 0.32, { rx: s * 0.75, seg: 6 });
    pottedPlants(kit, 1.2, f + 1.6, 4);
  });
  woodpile(kit, -8.4, -2.4, Math.PI / 2, 12); bicycle(kit, 4.6, 3.6, 2.6, '#5c6e4a');
  // Well and drying persimmon rack
  kit.cyl('stone', '#aaa598', 0.7, 0.75, 0.8, 7.2, 0.4, 2.4, { solid: true, seg: 14 });
  kit.cyl('plain', '#20303a', 0.55, 0.55, 0.02, 7.2, 0.81, 2.4, { seg: 14 });
  for (const s of [-1, 1]) kit.box('timber', WOOD, 0.12, 2.2, 0.12, 7.2 + s * 0.8, 1.1, 2.4);
  gableMini(kit, 7.2, 2.2, 2.4, 2.1, 1.5);
}

function gableMini(kit: Kit, x: number, y: number, z: number, w: number, d: number, tile = '#6b5138') {
  for (const s of [1, -1]) kit.box('planks', tile, w, 0.07, d * 0.6, x, y + 0.14, z + s * d * 0.25, { rx: s * 0.55 });
}

export function barn(kit: Kit) {
  const w = 8, d = 6, h = 3;
  kit.at(0, 0, -1.4, 0, () => {
    kit.box('corrugated', '#b98f72', w, h, 0.1, 0, h / 2, -d / 2, { solid: true });
    for (const s of [-1, 1]) kit.box('planks', '#7d5b42', 0.12, h, d, (s * w) / 2, h / 2, 0, { solid: true });
    for (const x of [-w / 2, 0, w / 2]) kit.box('timber', DARK, 0.18, h, 0.18, x, h / 2, d / 2, { solid: true });
    gable(kit, { w, d, y: h, rise: 1.5, over: 0.7, tile: '#a9583f', mat: 'corrugated', wall: 'planks', wallColor: '#7d5b42' });
    braced(kit, w, h, d);
    for (let i = 0; i < 6; i++) strawBale(kit, -3 + (i % 3) * 0.95 + Math.floor(i / 3) * 0.05, 0.46 + Math.floor(i / 3) * 0.84, -2.1, i);
    kit.solid(2.9, 1.6, 0.9, -2, 0.8, -2.1);
    for (let i = 0; i < 4; i++) kit.cyl('timber', '#8a6a48', 0.025, 0.025, 1.7, 2 + i * 0.35, 0.9, -2.8, { rx: 0.12, seg: 5 });
  });
}

export function greenhouse(kit: Kit) {
  const r = 2.7, len = 15;
  for (let i = 0; i <= 10; i++) {
    kit.geo('metal', '#d9dedb', new TorusGeometry(r, 0.035, 5, 16, Math.PI).scale(1, 0.95, 1), 0, 0, -len / 2 + (len * i) / 10);
  }
  for (const a of [0.35, 0.9, Math.PI / 2, Math.PI - 0.9, Math.PI - 0.35])
    kit.cyl('metal', '#d9dedb', 0.025, 0.025, len, Math.cos(a) * r, Math.sin(a) * r * 0.95, 0, { rx: Math.PI / 2, seg: 5 });
  for (const s of [-1, 1]) {
    kit.box('plain', '#e6ebe4', 0.05, 0.7, len, s * r, 0.35, 0);
    kit.solid(0.2, 2, len, s * r, 1, 0);
  }
  for (let row = -1; row <= 1; row++) { // tomatoes on canes
    kit.box('plain', '#6f5236', 0.8, 0.2, len - 1.5, row * 1.6, 0.08, 0);
    for (let i = 0; i < 12; i++) {
      const z = -6 + i * 1.1;
      for (const [y, r] of [[0.48, 0.3], [0.92, 0.34], [1.3, 0.25]]) leafy(kit, row * 1.6, y, z, r, i + Math.round(y * 9), '#6a9a48'); kit.cyl('timber', '#a58d55', 0.012, 0.012, 1.7, row * 1.6, 0.85, z, { seg: 5 });
      for (let k = 0; k < 3; k++) kit.geo('plain', '#dc4a34', new SphereGeometry(0.07, 6, 5), row * 1.6 + Math.cos(k * 2.3 + i) * 0.32, 0.5 + k * 0.28, z + Math.sin(k * 2.3 + i) * 0.3);
    }
  }
}

export function lighthouse(kit: Kit) {
  const y = 9.4;
  kit.cyl('concrete', '#d5cfc2', 2.7, 2.9, 1, 0, 0.4, 0, { seg: 24, solid: true });
  kit.cyl('plaster', '#fbf8ef', 1.35, 2.05, 8.4, 0, 5, 0, { seg: 28, solid: true });
  kit.cyl('plain', '#c94a38', 1.63, 1.76, 1.5, 0, 5.2, 0, { seg: 28 });
  kit.cyl('concrete', '#e8e3d6', 2, 1.5, 0.35, 0, y, 0, { seg: 24 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; kit.cyl('plain', '#f7f4ea', 0.025, 0.025, 0.9, Math.cos(a) * 1.85, y + 0.6, Math.sin(a) * 1.85, { seg: 5 }); }
  for (const k of [0.6, 1.05]) kit.geo('plain', '#f7f4ea', new TorusGeometry(1.85, 0.03, 5, 28).rotateX(Math.PI / 2), 0, y + k, 0);
  // The lens: a barrel of glass rings with the lamp inside it. You can stand right next to this one
  kit.cyl('metal', '#6d7674', 0.5, 0.62, 0.34, 0, y + 0.34, 0, { seg: 20 });
  for (let i = 0; i < 7; i++) { const k = (i - 3) / 3; kit.cyl('glow', '#ffeeb8', 0.6 - k * k * 0.2, 0.6 - k * k * 0.2, 0.1, 0, y + 1 + i * 0.13 - 0.39, 0, { seg: 24 }); kit.cyl('metal', '#c9a25a', 0.62 - k * k * 0.2, 0.62 - k * k * 0.2, 0.02, 0, y + 1.065 + i * 0.13 - 0.39, 0, { seg: 24 }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; kit.box('plain', '#f7f4ea', 0.07, 1.5, 0.07, Math.cos(a) * 0.96, y + 0.95, Math.sin(a) * 0.96); }
  kit.geo('plain', '#c94a38', new SphereGeometry(1.15, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), 0, y + 1.7, 0);
  kit.cyl('metal', '#d9dedb', 0.03, 0.03, 1.2, 0, y + 3, 0, { seg: 5 });
  kit.box('planks', '#4b7285', 1, 1.9, 0.12, 0, 1.8, 1.95, { rx: -0.08 });
  for (let i = 0; i < 4; i++) kit.box('concrete', '#c9c2b3', 1.6, 0.25, 0.4, 0, 0.75 - i * 0.24, 2.9 + i * 0.36, { solid: true });
  for (const h of [3.6, 6.8]) kit.box('glass', '#48636e', 0.5, 0.7, 0.1, 0, h, 1.88 - (h - 2.5) * 0.085, { rx: -0.08 });
}

/** A beam that bends upwards towards both ends, which are cut on the slant. */
function swept(half: number, h: number, d: number, lift: number) {
  const pos: number[] = [], idx: number[] = [], N = 14, ring = (x: number, y: number, lean: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, t]) => [x + lean * t, y + (t * h) / 2, (q * d) / 2]);
  const rows = Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * 2 - 1; return ring(t * half, lift * Math.abs(t) ** 2.6, t * h * 0.16); });
  const face = (...c: number[][]) => { const n = pos.length / 3; c.forEach((p) => pos.push(...p)); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  // Side by side, so that the edges stay crisp
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) face(rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k]);
  face(rows[0][3], rows[0][2], rows[0][1], rows[0][0]); face(rows[N][0], rows[N][1], rows[N][2], rows[N][3]);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function torii(kit: Kit, scale = 1, color = '#c8412e') {
  const s = scale;
  for (const x of [-1.35, 1.35]) {
    kit.cyl('plain', color, 0.13 * s, 0.17 * s, 3.3 * s, x * s, 1.65 * s, 0, { rz: x > 0 ? 0.045 : -0.045, thin: true });
    kit.cyl('plain', '#2e2a28', 0.2 * s, 0.22 * s, 0.4 * s, x * 1.05 * s, 0.2 * s, 0);
  }
  kit.box('plain', color, 3.3 * s, 0.2 * s, 0.17 * s, 0, 2.6 * s, 0);
  kit.box('plain', color, 0.26 * s, 0.5 * s, 0.14 * s, 0, 2.95 * s, 0);
  // The top beams, in one sweep that lifts at the ends
  kit.geo('plain', color, swept(1.98 * s, 0.24 * s, 0.24 * s, 0.17 * s), 0, 3.3 * s, 0); kit.geo('plain', '#2e2a28', swept(2.1 * s, 0.11 * s, 0.34 * s, 0.2 * s), 0, 3.47 * s, 0);
}

export function stoneLantern(kit: Kit, x: number, z: number) {
  kit.at(x, 0, z, 0, () => {
    const c = '#a9a79d';
    kit.cyl('stone', c, 0.3, 0.36, 0.2, 0, 0.1, 0, { seg: 6 });
    kit.cyl('stone', c, 0.13, 0.16, 0.8, 0, 0.6, 0, { seg: 8, thin: true });
    kit.cyl('stone', c, 0.3, 0.2, 0.14, 0, 1.06, 0, { seg: 6 });
    kit.box('glow', '#ffe9b0', 0.26, 0.26, 0.26, 0, 1.26, 0);
    kit.lamp(0, 1.3, 0.35, 0.35);
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box('stone', c, 0.07, 0.27, 0.07, a * 0.14, 1.26, b * 0.14);
    kit.cyl('stone', c, 0.06, 0.44, 0.26, 0, 1.52, 0, { seg: 6 });
    kit.geo('stone', c, new SphereGeometry(0.08, 7, 6), 0, 1.7, 0);
  });
}

export function shrine(kit: Kit) {
  kit.at(0, 0, -3.6, 0, () => {
    kit.box('stone', '#aaa699', 7.4, 1.1, 6.2, 0, 0.05, 0, { solid: true });
    for (let i = 0; i < 3; i++) kit.box('stone', '#b8b3a5', 2.4, 0.2, 0.42, 0, 0.5 - i * 0.2, 3.3 + i * 0.4, { solid: true });
    kit.at(0, 0.6, -0.4, 0, () => {
      kit.box('planks', '#8d5a3c', 4.8, 0.14, 4.4, 0, 0.35, 0.2, { solid: true });
      kit.box('planks', '#7c4a33', 3.8, 2.3, 2.8, 0, 1.55, -0.4, { solid: true });
      for (const x of [-2, -0.75, 0.75, 2]) kit.cyl('plain', '#b8442f', 0.1, 0.1, 2.5, x, 1.6, 1.7, { seg: 10, thin: true });
      kit.box('plain', '#b8442f', 4.4, 0.16, 0.16, 0, 2.7, 1.7);
      sash(kit, 2.2, 1.8, 0, 1.35, 1.03, { panes: 4, shoji: true, frame: '#5b3626' });
      gable(kit, { w: 4.4, d: 5, y: 2.75, rise: 2.1, over: 0.9, tile: '#5d7d74', wall: 'planks', wallColor: '#7c4a33' });
      for (const s of [-1, 1]) for (const r of [-1, 1]) kit.box('timber', '#5b3626', 0.1, 1.5, 0.12, s * 2.75, 5.5, r * 0.42, { rx: r * 0.65 }); // chigi
      // Shimenawa rope with paper streamers
      kit.cyl('plain', '#d8c07c', 0.09, 0.09, 3.4, 0, 2.42, 1.86, { rz: Math.PI / 2, seg: 8 });
      for (const x of [-1.1, -0.35, 0.35, 1.1]) for (let i = 0; i < 3; i++) kit.box('plain', '#fbfaf4', 0.13, 0.16, 0.02, x + (i % 2) * 0.07, 2.25 - i * 0.14, 1.88);
      kit.box('planks', '#6b432e', 1.1, 0.5, 0.55, 0, 0.66, 2.05, { solid: true }); // offering box
    });
  });
  // Torii marks the top of the steps
  kit.at(0, 0, 7.6, 0, () => torii(kit, 1.05));
  for (const s of [-1, 1]) { stoneLantern(kit, s * 2.7, 4.6); stoneLantern(kit, s * 2.7, 1.8); }
  for (let i = 0; i < 9; i++) kit.box('stone', '#bdb8ab', 1.3 - (i % 2) * 0.15, 0.08, 0.72, (i % 3) * 0.06 - 0.06, 0.02, 1.4 + i * 0.8, { ry: (i % 2) * 0.08 });
}

/** Timber viewing shelter on the summit. */
export function lookout(kit: Kit) {
  kit.at(-4.4, 0, -1.8, 0, () => {
    kit.box('planks', '#a37a55', 4.6, 0.16, 4, 0, 0.12, 0, { solid: true });
    for (const x of [-1.9, 1.9]) for (const z of [-1.6, 1.6]) kit.box('timber', WOOD, 0.16, 2.6, 0.16, x, 1.4, z, { thin: true });
    for (let i = 0; i < 4; i++) { // pyramid roof, one slope per side
      kit.at(0, 0, 0, (i * Math.PI) / 2, () => {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array([-2.8, 2.6, 2.8, 2.8, 2.6, 2.8, 0, 4.2, 0]), 3));
        g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 5.6, 0, 2.8, 3.2]), 2));
        g.computeVertexNormals();
        kit.geo('planks', '#7a5a44', g);
        kit.box('timber', WOOD, 5.6, 0.12, 0.1, 0, 2.58, 2.76);
      });
    }
    kit.box('planks', '#b08a62', 2.6, 0.08, 0.5, 0, 0.62, -1.2);
    kit.solid(2.6, 0.5, 0.5, 0, 0.4, -1.2); kit.seat(0, 0.66, -1.16, 0, 2.6);
    for (const x of [-1.1, 1.1]) kit.box('timber', WOOD, 0.1, 0.45, 0.45, x, 0.4, -1.2);
  });
  const s = registerSign('lookout', signTexture('潮見山 展望台', { bg: '#7a5a3c', fg: '#f7efd9', w: 512, h: 110 }));
  kit.at(-4.6, 0, 4.6, 0.35, () => {
    for (const x of [-1, 1]) kit.box('timber', WOOD, 0.12, 1.7, 0.12, x, 0.85, 0, { thin: true });
    kit.box('planks', '#7a5a3c', 2.4, 0.56, 0.08, 0, 1.4, 0);
    signFace(kit, s, 2.3, 0.5, 0, 1.4, 0.05);
  });
  // Rail along the drop, with coin binoculars
  const front = 6.9;
  logRail(kit, 8, 1.76, 0, front, Math.PI);
  kit.solid(14, 1.1, 0.15, 0, 0.55, front);
  kit.cyl('metal', '#5f93a8', 0.07, 0.1, 1.2, 0, 0.6, front - 0.8, { thin: true });
  kit.box('metal', '#5f93a8', 0.3, 0.24, 0.45, 0, 1.3, front - 0.8);
}

/** Bus stop shed: one for the beach road, handed the site frame. */
export function busStop(kit: Kit, name = '西浜') {
  kit.box('planks', '#8a6a50', 3.4, 2.2, 0.1, 0, 1.1, -0.9, { solid: true });
  for (const s of [-1, 1]) {
    kit.box('planks', '#8a6a50', 0.1, 1, 1.7, s * 1.7, 0.5, -0.1, { solid: true });
    kit.box('timber', DARK, 0.12, 2.35, 0.12, s * 1.7, 1.17, 0.75);
  }
  kit.box('corrugated', '#5f8f9b', 4, 0.07, 2.4, 0, 2.38, -0.05, { rx: 0.1, solid: true });
  kit.box('planks', '#b08a62', 3, 0.07, 0.45, 0, 0.46, -0.6); kit.seat(0, 0.495, -0.5, 0, 3);
  kit.solid(3, 0.48, 0.45, 0, 0.24, -0.6);
  const t = registerSign('timetable', signTexture('時刻表', { bg: '#f4efdf', fg: '#40566a', w: 256, h: 320, vertical: true, size: 78 }));
  signFace(kit, t, 0.55, 0.7, -0.9, 1.5, -0.84);
  kit.at(2.6, 0, 0.9, 0, () => {
    const s = registerSign(`busstop${name}`, signTexture(name, { bg: '#f7f3e6', fg: '#c8412e', border: '#c8412e', w: 256, h: 256, size: 104 }));
    kit.cyl('concrete', '#c9c4b8', 0.25, 0.3, 0.2, 0, 0.1, 0);
    kit.cyl('plain', '#e2e2da', 0.035, 0.035, 2.3, 0, 1.2, 0, { seg: 7, thin: true });
    kit.cyl('plain', '#c8412e', 0.36, 0.36, 0.04, 0, 2.3, 0, { rx: Math.PI / 2, seg: 24 });
    signFace(kit, s, 0.5, 0.5, 0, 2.3, 0.03);
    signFace(kit, s, 0.5, 0.5, 0, 2.3, -0.03, Math.PI);
  });
}

export function shed(kit: Kit) {
  kit.box('planks', '#6d5a4a', 4.4, 2.3, 3.4, 0, 1.15, 0, { solid: true });
  kit.box('planks', '#4b6b78', 1.6, 1.9, 0.08, 0.6, 0.95, 1.72);
  braced(kit, 4.4, 2.3, 3.4, { front: true }); for (const y of [0.3, 1.6]) kit.box('timber', '#3f5b66', 1.6, 0.12, 0.05, 0.6, y, 1.78); kit.box('timber', '#3f5b66', 1.9, 0.1, 0.04, 0.6, 0.95, 1.775, { rz: 0.72 }); kit.box('metal', '#2c2f30', 0.05, 0.22, 0.06, -0.05, 1, 1.8);
  gable(kit, { w: 4.4, d: 3.4, y: 2.3, rise: 1, over: 0.5, tile: '#7f9aa3', mat: 'corrugated', wall: 'planks', wallColor: '#6d5a4a' });
}
