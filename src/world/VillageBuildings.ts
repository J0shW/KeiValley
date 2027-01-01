import { SphereGeometry, TorusGeometry } from 'three';
import { bench, body, gable, pent, pottedPlants, sash, signFace, TILE, WOOD } from './Buildings';
import { behind, ribbed } from './backs';
import { bicycle, doorway, downpipe, gasBottles, letterbox, meter, tapAndHose, weeds, woodpile } from './Details';
import type { Kit } from './Kit';
import { registerSign } from './materials';
import { signTexture } from './textures';

/** Where things are used, in each building's own frame. Kept beside the models they belong to. */
export const BOARD_AT = { x: -3.4, z: 5.4 };

export function noren(kit: Kit, name: string, text: string, color: string, w: number, x: number, y: number, z: number) {
  const m = registerSign(name, signTexture(text, { bg: color, fg: '#f6f0e0', w: 512, h: 160 }));
  kit.cyl('timber', '#8a6a48', 0.02, 0.02, w + 0.3, x, y + 0.27, z, { rz: Math.PI / 2, seg: 6 });
  signFace(kit, m, w, 0.52, x, y, z);
  signFace(kit, m, w, 0.52, x, y, z - 0.01, Math.PI);
}

/** Round paper lantern that lights up after dark. */
export function lantern(kit: Kit, x: number, y: number, z: number, r = 0.17, color = '#ffd9a0', power = 0.45) {
  kit.geo('glow', color, new SphereGeometry(r, 12, 9).scale(1, 1.2, 1), x, y, z);
  for (const s of [-1, 1]) kit.cyl('plain', '#2b2624', r * 0.5, r * 0.5, 0.04, x, y + s * r * 1.2, z, { seg: 10 });
  kit.lamp(x, y, z, power);
}

/** Community hall: wide porch, noticeboard out front, post box and bicycle rack. */
export function hall(kit: Kit) {
  const w = 11, d = 6.6, h = 3, base = 0.3;
  kit.at(0, 0, -1.6, 0, () => {
    kit.box('concrete', '#c9c1b2', w + 0.4, base + 0.7, d + 0.4, 0, base / 2 - 0.35, 0, { solid: true });
    body(kit, w, h, d, base, { wall: '#efe8d6', board: '#5f4a3a' });
    const f = d / 2 + 0.06;
    sash(kit, 2.6, 2.1, 0, base + 1.06, f, { panes: 2, frame: '#6b4a34' });
    for (const s of [-1, 1]) sash(kit, 2.4, 1.2, s * 3.6, base + 1.65, f, { panes: 3 });
    for (const s of [-1, 1]) sash(kit, 1.8, 1.1, s * (w / 2 + 0.05), base + 1.7, 0, { ry: (s * Math.PI) / 2, panes: 3 });
    gable(kit, { w, d, y: base + h, rise: 2.1, over: 1, tile: TILE.teal, wallColor: '#efe8d6' });
    behind(kit, w, -d / 2, base, h, 4);
    // Porch with its own little gable
    kit.box('concrete', '#beb6a7', 4.4, 0.3, 2.2, 0, 0.12, f + 1.1, { solid: true });
    for (const x of [-1.9, 1.9]) kit.box('timber', WOOD, 0.18, 2.7, 0.18, x, 1.6, f + 1.9, { thin: true });
    kit.box('timber', WOOD, 4.2, 0.2, 0.2, 0, 2.86, f + 1.9);
    pent(kit, 4.7, base + 2.95, d / 2 - 0.1, 2.5, TILE.teal);
    const s = registerSign('hall', signTexture('港村公民館', { bg: '#6b4a34', fg: '#f6eeda', w: 512, h: 110 }));
    kit.box('planks', '#5a3d2b', 2.9, 0.62, 0.08, 0, 2.62, f + 2.5);
    signFace(kit, s, 2.75, 0.52, 0, 2.62, f + 2.55);
    lantern(kit, -1.5, 2.35, f + 1.6); lantern(kit, 1.5, 2.35, f + 1.6);
  });
  bicycle(kit, 5.6, 4.6, 0.15, '#8c3b34'); bicycle(kit, 5.5, 5.3, 0.1);
  kit.at(0, 0, 1.8, 0, () => { doorway(kit, 1.75); letterbox(kit, -1.7, 1.5); weeds(kit, -5.4, -2.3, 0.3, 4); weeds(kit, 2.6, 5.4, 0.3, 9); for (const s of [-1, 1]) downpipe(kit, s * 5.45, 2.75, 0.02, 0.85); });
  noticeBoard(kit, BOARD_AT.x, BOARD_AT.z);
  bench(kit, 4.5, 3.1, 0);
  // Loudspeaker pole: chimes at five o'clock on every island like this one
  kit.cyl('metal', '#c9ccc6', 0.05, 0.07, 6, 6.6, 3, 2.6, { thin: true, seg: 8 });
  for (const a of [0, 1.6, 3.2]) kit.at(6.6, 5.7, 2.6, a, () => kit.cyl('metal', '#dfe0da', 0.05, 0.22, 0.4, 0, 0, 0.26, { rx: -Math.PI / 2, seg: 12 }));
}

function noticeBoard(kit: Kit, x: number, z: number) {
  kit.at(x, 0, z, 0, () => {
    for (const s of [-1.35, 1.35]) kit.box('timber', WOOD, 0.13, 2.15, 0.13, s, 1.07, 0, { thin: true });
    kit.box('planks', '#7a5a3e', 2.7, 1.3, 0.07, 0, 1.35, 0);
    kit.box('plain', '#b08a5c', 2.5, 1.12, 0.03, 0, 1.35, 0.04);
    kit.solid(2.7, 1.5, 0.14, 0, 1.2, 0);
    for (const s of [1, -1]) kit.box('corrugated', '#5a7f78', 3.2, 0.05, 0.5, 0, 2.24, s * 0.2, { rx: s * 0.42 });
    // Notes, pinned by people in a hurry
    const paper = ['#fbf6e6', '#f4e6b8', '#dfeaf0', '#f6d9cc', '#e6efd4'];
    for (let i = 0; i < 11; i++) {
      const px = -1.02 + (i % 6) * 0.41 + (i > 5 ? 0.18 : 0), py = i > 5 ? 1.08 : 1.6, tilt = (((i * 53) % 9) - 4) * 0.025;
      kit.box('plain', paper[i % 5], 0.3, 0.38 - (i % 3) * 0.05, 0.008, px, py, 0.062, { rz: tilt });
      for (let l = 0; l < 3; l++) kit.box('plain', '#8a8a88', 0.2 - l * 0.03, 0.012, 0.004, px, py + 0.06 - l * 0.06, 0.068, { rz: tilt });
      kit.geo('plain', i % 2 ? '#c8412e' : '#3c78a8', new SphereGeometry(0.016, 6, 5), px, py + 0.15, 0.075);
    }
    const s = registerSign('board', signTexture('配達板', { bg: '#7a5a3e', fg: '#f7efd9', w: 256, h: 64, size: 44 }));
    signFace(kit, s, 0.9, 0.22, 0, 2.02, 0.075);
  });
}

/** Café: big windows, a deck with tables, warm light. */
export function cafe(kit: Kit) {
  const w = 9, d = 6.6, h = 2.9, base = 0.36;
  kit.at(0.4, 0, -2.4, 0, () => {
    kit.box('concrete', '#bdb5a6', w + 0.3, base + 0.6, d + 0.3, 0, base / 2 - 0.3, 0, { solid: true });
    body(kit, w, h, d, base, { wall: '#e6dcc4', board: '#3f5a4c', boards: 1.05 });
    const f = d / 2 + 0.07;
    sash(kit, 4, 1.9, -1.9, base + 1.45, f, { panes: 4, frame: '#3f5a4c' });
    sash(kit, 1.5, 2.1, 1.7, base + 1.06, f, { panes: 1, frame: '#3f5a4c' });
    sash(kit, 1, 1.1, 3.4, base + 1.65, f, { panes: 1, frame: '#3f5a4c' });
    kit.lamp(-1.9, base + 1.7, f + 0.6, 0.8);
    for (const s of [-1, 1]) for (const z of [-1.5, 1.3]) sash(kit, 1.4, 1.1, s * (w / 2 + 0.05), base + 1.65, z, { ry: (s * Math.PI) / 2, frame: '#3f5a4c' });
    gable(kit, { w, d, y: base + h, rise: 2, over: 0.9, tile: TILE.brown, wallColor: '#e6dcc4' });
    behind(kit, w, -d / 2, base, h, 5);
    kit.box('plain', '#4a4a48', 0.36, 1.5, 0.36, 3, base + h + 1.9, -1.2);
    // Green canvas awning
    for (let i = 0; i < 10; i++) kit.box('plain', i % 2 ? '#f1ead8' : '#4c7a64', 0.62, 0.04, 1.5, -4.05 + i * 0.62, 2.95, f + 0.7, { rx: 0.3 });
    for (let i = 0; i < 10; i++) kit.geo('plain', i % 2 ? '#f1ead8' : '#4c7a64', new SphereGeometry(0.31, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 0.06), -4.05 + i * 0.62, 2.73, f + 1.41);
    const s = registerSign('cafe', signTexture('珈琲 なみうち', { bg: '#efe6cf', fg: '#3f5a4c', w: 640, h: 128 }));
    kit.box('plain', '#3f5a4c', 3.6, 0.76, 0.08, -1.4, 3.3, f + 1.12); signFace(kit, s, 3.45, 0.64, -1.4, 3.3, f + 1.17);
    // Deck
    kit.box('planks', '#a58058', 8.6, 0.16, 2.7, 0, base - 0.1, f + 1.35, { solid: true });
    kit.box('planks', '#8d6a48', 2, 0.18, 0.5, 1.7, 0.09, f + 2.95, { solid: true });
    for (const x of [-3.1, -0.9]) kit.at(x, base - 0.02, f + 1.5, x * 0.4, () => {
      kit.cyl('metal', '#3a3d3c', 0.03, 0.03, 0.7, 0, 0.35, 0, { seg: 8 }); kit.cyl('metal', '#3a3d3c', 0.2, 0.24, 0.03, 0, 0.02, 0, { seg: 14 });
      kit.cyl('planks', '#b88d5e', 0.4, 0.4, 0.04, 0, 0.72, 0, { seg: 20 }); kit.solid(0.6, 0.74, 0.6, 0, 0.37, 0);
      for (const s of [-1, 1]) { // chairs
        kit.seat(s * 0.66, 0.46, 0, -s * Math.PI / 2);
        kit.box('planks', '#7a5a40', 0.38, 0.04, 0.38, s * 0.68, 0.44, 0); kit.box('planks', '#7a5a40', 0.04, 0.42, 0.36, s * 0.87, 0.68, 0, { rz: -s * 0.12 });
        for (const a of [-0.15, 0.15]) for (const b of [-0.15, 0.15]) kit.cyl('plain', '#5a4230', 0.015, 0.015, 0.44, s * 0.68 + a, 0.22, b, { seg: 5 });
      }
      kit.cyl('plain', '#f3efe4', 0.04, 0.03, 0.06, 0.12, 0.77, 0.08, { seg: 10 }); kit.cyl('plain', '#f3efe4', 0.07, 0.05, 0.012, 0.12, 0.745, 0.08, { seg: 12 });
      kit.cyl('plain', '#7fa0a0', 0.03, 0.035, 0.11, -0.06, 0.79, -0.1, { seg: 8 });
    });
    pottedPlants(kit, 3, f + 1.9, 3);
    kit.at(w / 2 + 0.05, 0, 0, Math.PI / 2, () => { gasBottles(kit, 2.3); meter(kit, 0, 1.7); });
    kit.at(0, 0, f, 0, () => { for (const s of [-1, 1]) downpipe(kit, s * (w / 2 - 0.05), 2.7, 0.02, 0.8); });
    bicycle(kit, 5.6, f + 1.4, 1.75, '#c9b68a'); woodpile(kit, -w / 2 - 0.45, 0.2, Math.PI / 2, 8);
    for (let i = 0; i < 6; i++) lantern(kit, -3.9 + i * 1.56, 2.42 - Math.sin((i / 5) * Math.PI) * 0.1, f + 1.5, 0.09, '#ffe6b4');
  });
  // Chalkboard on the path
  kit.at(3.6, 0, 5.4, -0.3, () => {
    const m = registerSign('menu', signTexture('本日のケーキ', { bg: '#2f3b36', fg: '#f3efe0', w: 256, h: 320, vertical: true, size: 44 }));
    for (const s of [1, -1]) { kit.box('timber', '#8a6a48', 0.6, 0.95, 0.03, 0, 0.46, s * 0.16, { rx: s * -0.3 }); }
    kit.at(0, 0.47, 0.19, 0, () => signFace(kit, m, 0.5, 0.72, 0, 0, 0));
  });
}

/** Seafood restaurant on the quay. */
export function restaurant(kit: Kit) {
  const w = 9, d = 6, h = 3;
  kit.at(0, 0, -0.6, 0, () => {
    body(kit, w, h, d, 0, { wall: '#e9e2d0', board: '#26415c', boards: 1.1 });
    const f = d / 2 + 0.07;
    sash(kit, 2.4, 2.1, 0, 1.12, f, { panes: 2, shoji: true, frame: '#5b3626' });
    for (const s of [-1, 1]) sash(kit, 2.2, 1.25, s * 3, 1.75, f, { panes: 3 });
    for (const s of [-1, 1]) sash(kit, 1.8, 1.1, s * (w / 2 + 0.05), 1.75, 0, { ry: (s * Math.PI) / 2 });
    gable(kit, { w, d, y: h, rise: 1.9, over: 0.9, tile: TILE.blue, wallColor: '#e9e2d0' });
    behind(kit, w, -d / 2, 0, h, 6);
    pent(kit, w + 0.6, 2.9, d / 2 - 0.05, 1.3, TILE.blue);
    noren(kit, 'noren', '潮 風', '#26415c', 2.3, 0, 2.02, f + 0.4);
    const s = registerSign('restaurant', signTexture('海鮮 しおかぜ', { bg: '#f3ead0', fg: '#26415c', w: 768, h: 128 }));
    kit.box('planks', '#5b3626', 4.6, 0.84, 0.1, 0, 3.5, f + 0.62); signFace(kit, s, 4.4, 0.7, 0, 3.5, f + 0.68);
    for (const x of [-3.9, -1.7, 1.7, 3.9]) lantern(kit, x, 2.18, f + 1, 0.2, '#ff8d62');
    // Fish tank by the door
    kit.box('glass', '#6fb0bd', 1.3, 0.7, 0.55, -2.9, 0.75, f + 0.5, { solid: true }); kit.box('plain', '#5b6a70', 1.36, 0.4, 0.6, -2.9, 0.2, f + 0.5, { solid: true });
    kit.box('plain', '#dfe6e4', 1.36, 0.05, 0.6, -2.9, 1.12, f + 0.5);
    pottedPlants(kit, 2.3, f + 0.45, 3);
    kit.at(-w / 2 - 0.05, 0, 0, -Math.PI / 2, () => { gasBottles(kit, -1.9); meter(kit, 1.8, 1.7); tapAndHose(kit, 2.3); });
    // Glass floats in a net on the wall
    for (let i = 0; i < 5; i++) kit.geo('glass', i % 2 ? '#6fa89a' : '#5f93a8', new SphereGeometry(0.13, 10, 8), 4.1 + (i % 2) * 0.12, 1.2 + i * 0.22, f + 0.12);
  });
}

/** Daigo's garage: half boat, half truck, all of it in pieces. */
export function garage(kit: Kit) {
  const w = 9, d = 7, h = 3.5;
  kit.at(0, 0, -2, 0, () => {
    kit.box('concrete', '#b3ada0', w + 0.2, 0.6, d + 0.2, 0, -0.26, 0, { solid: true });
    kit.box('corrugated', '#93a5a0', w, h, 0.1, 0, h / 2, -d / 2, { solid: true });
    for (const s of [-1, 1]) kit.box('corrugated', '#93a5a0', 0.1, h, d, (s * w) / 2, h / 2, 0, { solid: true });
    for (const x of [-w / 2, 1.2, w / 2]) kit.box('metal', '#5f6f70', 0.18, h, 0.18, x, h / 2, d / 2, { solid: true });
    kit.box('corrugated', '#93a5a0', w / 2 - 1.3, h, 0.08, 2.9, h / 2, d / 2 - 0.05, { solid: true });
    sash(kit, 1.6, 1, 2.9, 1.8, d / 2 + 0.02, { panes: 2, frame: '#5f6f70' });
    // Roller shutter, wound up
    kit.cyl('metal', '#c3c8c2', 0.22, 0.22, 5.5, -1.65, h - 0.32, d / 2 - 0.2, { rz: Math.PI / 2, seg: 14 });
    kit.box('corrugated', '#c3c8c2', 5.5, 0.5, 0.04, -1.65, h - 0.7, d / 2 - 0.02);
    gable(kit, { w, d, y: h, rise: 1.4, over: 0.5, tile: '#8d5a45', mat: 'corrugated', wall: 'corrugated', wallColor: '#93a5a0' });
    ribbed(kit, w, h, d, '#5f6f70');
    const s = registerSign('garage', signTexture('大吾モータース', { bg: '#f1e7cc', fg: '#a2402c', w: 1024, h: 128 }));
    kit.box('metal', '#6a3a2c', 5.6, 0.8, 0.1, -1.4, h + 0.3, d / 2 + 0.7); signFace(kit, s, 5.4, 0.66, -1.4, h + 0.3, d / 2 + 0.76);
    // Workbench with tools on a pegboard
    kit.box('planks', '#8a6a48', 3.6, 0.08, 0.7, -2.2, 0.92, -d / 2 + 0.5, { solid: true });
    for (const x of [-3.8, -0.6]) kit.box('timber', WOOD, 0.1, 0.9, 0.6, x, 0.46, -d / 2 + 0.5);
    kit.box('plain', '#b49a72', 3.4, 1.1, 0.03, -2.2, 1.75, -d / 2 + 0.08);
    for (let i = 0; i < 9; i++) kit.box('metal', i % 3 ? '#aab0b0' : '#b8432e', 0.05, 0.3 + (i % 4) * 0.08, 0.03, -3.6 + i * 0.35, 1.75 + (i % 2) * 0.12, -d / 2 + 0.12, { rz: ((i * 7) % 5) * 0.04 - 0.08 });
    kit.box('metal', '#b03a2c', 0.8, 0.95, 0.5, 0.6, 0.5, -d / 2 + 0.5, { solid: true });
    for (let i = 0; i < 4; i++) kit.box('metal', '#d6d6d0', 0.4, 0.03, 0.03, 0.6, 0.2 + i * 0.22, -d / 2 + 0.77);
    // An outboard motor on a stand, and an engine waiting for its boat
    kit.box('plain', '#3d6f8f', 0.4, 0.5, 0.55, 3.2, 1.35, -1.6); kit.box('metal', '#c9ccc8', 0.16, 1, 0.24, 3.2, 0.7, -1.6); kit.box('timber', WOOD, 0.9, 0.08, 0.6, 3.2, 1.06, -1.7); kit.solid(0.8, 1.5, 0.6, 3.2, 0.75, -1.6);
    kit.lamp(-1.6, h - 0.6, 0.5, 0.9);
    kit.box('glow', '#fff6e0', 1.3, 0.07, 0.14, -1.6, h - 0.4, 0.4);
  });
  tyres(kit, -4.1, 2.7, 4); tyres(kit, -4.2, 3.5, 2);
  for (let i = 0; i < 3; i++) kit.cyl('metal', ['#3f6f8a', '#b0572e', '#5a6a52'][i], 0.29, 0.29, 0.86, 3.1 + (i % 2) * 0.62, 0.43, 2.2 + Math.floor(i / 2) * 0.6, { seg: 18, solid: true });
}
function tyres(kit: Kit, x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) kit.geo('plain', '#2a2b2c', new TorusGeometry(0.21, 0.085, 9, 20).rotateX(Math.PI / 2), x + (i % 2) * 0.03, 0.09 + i * 0.165, z);
  kit.solid(0.56, n * 0.17, 0.56, x, n * 0.085, z);
}

/** Steel garden shed by the back wall: shelves for whatever you bring home. */
export function storeShed(kit: Kit) {
  kit.box('concrete', '#bdb6a8', 2.2, 0.12, 1.4, 0, 0.04, 0);
  kit.box('metal', '#b9c4bb', 2, 1.95, 1.2, 0, 1.06, 0, { solid: true });
  for (let i = 0; i < 9; i++) kit.box('metal', '#a9b5ac', 0.05, 1.8, 0.03, -0.92 + i * 0.23, 1.04, 0.61);
  kit.box('metal', '#7d8c84', 2.2, 0.08, 1.45, 0, 2.08, 0.03, { rx: 0.05 });
  for (const x of [-0.04, 0.04]) kit.box('metal', '#6a7570', 0.02, 0.24, 0.03, x, 1, 0.65);
}

/** Soil, edging and a tool rack; the beds themselves belong to the garden. */
export function garden(kit: Kit) {
  // Old sleepers laid end to end, none of them quite level, pegged where they meet; canes and netting down one side
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -5.25 + i * 2.1; kit.box('timber', ['#8a6c4c', '#7c6046', '#967656'][(i + s + 1) % 3], 0.2, 0.27, 2.06, s * 2.9 + Math.sin(i * 3.1 + s) * 0.03, 0.07 + Math.sin(i * 2.3) * 0.015, z, { ry: Math.sin(i * 5 + s) * 0.012, rz: Math.sin(i * 3) * 0.05 }); kit.cyl('timber', '#6d543d', 0.035, 0.035, 0.5, s * 3.04, 0.1, z - 1.04, { seg: 6 }); }
  for (let i = 0; i < 3; i++) kit.box('timber', i % 2 ? '#8a6c4c' : '#7c6046', 1.95, 0.27, 0.2, -1.97 + i * 1.97, 0.07, -6.38, { rz: (i - 1) * 0.008 });
  kit.fine(() => { for (let i = 0; i < 6; i++) for (const q of [-1, 1]) kit.cyl('timber', '#a9a060', 0.014, 0.017, 1.9, -2 + i * 0.8 + q * 0.13, 0.92, -6.05 + q * 0.16, { rx: -q * 0.17, rz: q * 0.1, seg: 6 }); kit.cyl('timber', '#b3a866', 0.016, 0.018, 4.5, 0, 1.72, -6.05, { rz: Math.PI / 2, seg: 6 }); for (let i = 0; i < 5; i++) { const x = -2.45 + i * 0.03, z = -4 + i * 2; kit.box('timber', '#c6a878', 0.07, 0.42, 0.02, x, 0.2, z, { ry: 0.5, rz: 0.06 }); kit.box('plain', '#efe6d0', 0.16, 0.1, 0.025, x, 0.4, z + 0.01, { ry: 0.5, rz: 0.06 }); } });
  // Rain barrel, watering can, tools
  kit.cyl('planks', '#6f5238', 0.34, 0.3, 0.85, 2.2, 0.42, 5.9, { seg: 14, solid: true });
  for (const y of [0.2, 0.62]) kit.geo('metal', '#6b6f6e', new TorusGeometry(0.335, 0.014, 5, 20).rotateX(Math.PI / 2), 2.2, y, 5.9);
  kit.cyl('glass', '#4a6a74', 0.3, 0.3, 0.02, 2.2, 0.82, 5.9, { seg: 14 });
  kit.at(1.45, 0, 5.95, 0.7, () => {
    kit.cyl('metal', '#7fa39a', 0.13, 0.14, 0.24, 0, 0.12, 0, { seg: 14 }); kit.cyl('metal', '#7fa39a', 0.022, 0.03, 0.36, 0, 0.2, 0.24, { rx: 0.95, seg: 7 }); kit.cyl('metal', '#7fa39a', 0.055, 0.025, 0.05, 0, 0.31, 0.4, { rx: 0.95, seg: 9 });
    kit.geo('metal', '#7fa39a', new TorusGeometry(0.11, 0.012, 5, 14, Math.PI).rotateY(Math.PI / 2), 0, 0.23, 0);
  });
  for (let i = 0; i < 3; i++) { kit.cyl('plain', '#a07c54', 0.016, 0.016, 1.4, -2.5 + i * 0.22, 0.7, 6.05, { rx: -0.13, seg: 6 }); kit.box('metal', '#7d8482', 0.16, 0.2, 0.02, -2.5 + i * 0.22, 0.1, 6.14, { rx: -0.13 }); }
}
