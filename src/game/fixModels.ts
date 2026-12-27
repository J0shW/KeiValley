import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { bench, signFace, torii, WOOD } from '../world/Buildings';
import type { Kit } from '../world/Kit';
import { site, type SiteId } from '../world/layout';
import { board, crates } from '../world/MainlandBuildings';
import { registerSign } from '../world/materials';
import { signTexture } from '../world/textures';
import { lantern } from '../world/VillageBuildings';

type Ground = (x: number, z: number) => number;
/** Draws a job as it stands: `built` rounds finished, and whether that's all of them. */
type Model = (kit: Kit, built: number, done: boolean, ground: Ground) => void;

/** With the origin and facing of a building. */
const on = (kit: Kit, id: SiteId, ground: Ground, fn: () => void) => { const s = site(id); kit.at(s.x, ground(s.x, s.z), s.z, s.rot, fn); };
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
function planter(kit: Kit, x: number, z: number, w: number, full: boolean, seed = 0, ry = 0) {
  kit.at(x, 0, z, ry, () => {
    kit.box('planks', full ? '#b98d60' : '#7d6a55', w, 0.42, 0.5, 0, 0.21, 0, { solid: true }); kit.box('plain', '#5a4330', w - 0.08, 0.04, 0.42, 0, 0.42, 0);
    if (!full) { for (let i = 0; i < 3; i++) kit.box('timber', '#8f7a5c', 0.02, 0.2, 0.02, (i - 1) * w * 0.3, 0.5, 0, { rz: (i - 1) * 0.4 }); return; }
    const n = Math.round(w / 0.16);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const k = i * 2 + (s > 0 ? 1 : 0) + seed, u = ((i + 0.5) / n - 0.5) * (w - 0.1), h = 0.2 + ((k * 7) % 5) * 0.03;
      kit.geo('plain', k % 3 ? '#5e8f45' : '#4e7d3a', new SphereGeometry(0.1, 7, 5).scale(1, 0.9, 1), u, 0.48, s * 0.1);
      kit.geo('plain', PETALS[k % 5], new SphereGeometry(0.055, 7, 5).scale(1, 0.7, 1), u, 0.42 + h, s * 0.12);
    }
  });
}
function table(kit: Kit, x: number, z: number, cloth: string, shade?: string) {
  kit.at(x, 0, z, 0, () => {
    kit.cyl('planks', '#c69a6a', 0.55, 0.55, 0.05, 0, 0.74, 0, { seg: 22 }); kit.cyl('metal', '#4a5150', 0.04, 0.05, 0.72, 0, 0.36, 0, { seg: 8 }); kit.cyl('metal', '#4a5150', 0.24, 0.28, 0.04, 0, 0.03, 0, { seg: 16 }); kit.solid(0.7, 0.78, 0.7, 0, 0.39, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.6; kit.at(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, -a, () => { kit.box('plain', cloth, 0.4, 0.05, 0.4, 0, 0.45, 0); kit.box('plain', cloth, 0.05, 0.42, 0.38, 0.19, 0.7, 0, { rz: -0.12 }); for (const u of [-0.16, 0.16]) for (const v of [-0.16, 0.16]) kit.cyl('metal', '#4a5150', 0.014, 0.014, 0.44, u, 0.22, v, { seg: 5 }); }); }
    kit.cyl('plain', '#f3ede0', 0.045, 0.035, 0.08, 0.2, 0.81, 0.1, { seg: 12 }); kit.cyl('plain', '#f3ede0', 0.045, 0.035, 0.08, -0.22, 0.81, -0.08, { seg: 12 });
    if (shade) { kit.cyl('timber', '#c6a273', 0.025, 0.025, 2.5, 0, 1.3, 0, { seg: 8, thin: true }); kit.geo('plain', shade, new CylinderGeometry(0.06, 1.5, 0.5, 8), 0, 2.45, 0); kit.geo('plain', '#f4eedd', new CylinderGeometry(0.05, 0.42, 0.16, 8), 0, 2.66, 0); }
  });
}
const fenceRun = (kit: Kit, x0: number, x1: number, z: number, whole: boolean) => {
  const n = Math.round((x1 - x0) / 1.6);
  for (let i = 0; i <= n; i++) {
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
    for (const s of [-1.5, 1.5]) { kit.cyl('timber', '#f4f1e6', 0.05, 0.05, 1.9, s, 0.95, 0, { seg: 8, solid: true }); kit.box('timber', '#f4f1e6', 0.05, 0.05, 1, s, 0.05, -0.5); }
    kit.cyl('timber', '#f4f1e6', 0.05, 0.05, 3.1, 0, 1.9, 0, { seg: 8, rz: Math.PI / 2 });
    for (let i = 0; i <= 14; i++) kit.box('plain', '#dfe5e0', 0.012, 2.12, 0.012, -1.5 + (i * 3) / 14, 0.95, -0.5, { rx: 0.49 });
    for (let i = 0; i <= 9; i++) kit.box('plain', '#dfe5e0', 3, 0.012, 0.012, 0, 1.88 - i * 0.205, -0.02 - i * 0.108);
  });
}

export const FIX_MODELS: Record<string, Model> = {
  cafeseats: (kit, _b, done, g) => on(kit, 'cafe', g, () => { if (!done) return; table(kit, 4.6, 4.2, '#d9674e', '#d9674e'); table(kit, 6.1, 6.6, '#3f7a6a'); planter(kit, 6.6, 2.4, 1.6, true, 2); }),
  hallroof: (kit, _b, done, g) => on(kit, 'hall', g, () => kit.at(0, 0, -1.6, 0, () => roofPatch(kit, { d: 6.6, y: 3.3, rise: 2.1, over: 1 }, 2.9, 3.4, done ? '#4f7f7a' : null))),
  quaylight: (kit, _b, done, g) => { for (let i = 0; i < 5; i++) { const x = 46 + i * 9; lampPost(kit, x, 134.4, g(x, 134.4), done, i); } },
  farmfence: (kit, _b, done, g) => on(kit, 'farm', g, () => { fenceRun(kit, -8.6, 3.8, 14.6, done); }),
  busstop: (kit, _b, done, g) => { for (const s of [-1, 1]) { const x = -204.5 - Math.cos(2.02) * s * 2.9, z = 18.2 + Math.sin(2.02) * s * 2.9; kit.at(x, g(x, z), z, 2.02, () => planter(kit, 0, 0.3, 1.7, done, s + 2)); } },
  goals: (kit, _b, done, g) => on(kit, 'playground', g, () => {
    if (done) { goal(kit, 0.5, 12.6, Math.PI); goal(kit, 0.5, -0.4, 0); kit.geo('plain', '#f4f1e6', new SphereGeometry(0.11, 14, 10), 1.6, 0.14, 7); return; }
    for (const [x, z] of [[-0.8, 7], [1.8, 7]]) for (const s of [-0.09, 0.09]) kit.geo('plain', x > 0 ? '#c9523f' : '#3f6f9a', new SphereGeometry(0.1, 9, 6).scale(0.55, 0.5, 1.35), x + s, 0.08, z);
  }),
  shrinelights: (kit, _b, done, g) => on(kit, 'shrine', g, () => {
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) kit.at(s * 2.5, 0, 8.6 - i * 2.3, 0, () => {
      kit.box('timber', done ? '#7a4a34' : '#74675a', 0.09, 2.1, 0.09, 0, 1.05, 0, { thin: true });
      if (!done) return;
      kit.box('timber', '#7a4a34', 0.5, 0.06, 0.06, -s * 0.18, 2.05, 0); lantern(kit, -s * 0.36, 1.72, 0, 0.17, '#ffd7a0');
    });
  }),
  // The lamp itself is up in the tower; this is only the crate it came in
  lamp: (kit, _b, done, g) => on(kit, 'lighthouse', g, () => { if (!done) note(kit, 1.5, 3.9, 0.3); }),
  skiff: (kit, _b, done, g) => on(kit, 'boatyard', g, () => kit.at(-11.8, 0, -0.6, 0.35, () => {
    for (const z of [-0.9, 0.9]) kit.box('timber', '#6e5138', 1.5, 0.34, 0.16, 0, 0.17, z);
    const shell = (r: number, up: boolean) => new SphereGeometry(r, 22, 9, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2).scale(0.68, 0.56, 1.85);
    if (done) { // the right way up
      kit.geo('plain', '#3b7f8f', shell(1, false), 0, 0.88, 0); kit.geo('plain', '#f4efe0', shell(1.015, false).scale(1, 0.32, 1), 0, 0.89, 0);
      kit.geo('planks', '#b98d60', new CylinderGeometry(1, 1, 0.03, 26).scale(0.64, 1, 1.78), 0, 0.72, 0); kit.geo('timber', '#c69a6a', new TorusGeometry(1, 0.045, 6, 30).rotateX(Math.PI / 2).scale(0.68, 1, 1.85), 0, 0.89, 0);
      for (const z of [-0.8, 0.1, 0.9]) kit.box('timber', '#c69a6a', 1.12 - Math.abs(z) * 0.18, 0.05, 0.24, 0, 0.85, z); for (const s of [-1, 1]) kit.box('timber', '#d8b98a', 0.05, 0.05, 2.3, s * 0.2, 0.92, 0.1, { ry: s * 0.05 });
    } else {
      kit.geo('planks', '#8f8168', shell(1, true), 0, 0.36, 0); kit.box('timber', '#6e6350', 0.07, 0.08, 2.9, 0, 0.9, 0);
      for (const [x, y, z, r] of [[0.42, 0.72, 0.5, 0.17], [-0.5, 0.62, -0.4, 0.14], [0.36, 0.74, -0.8, 0.12]]) kit.geo('plain', '#2b2622', new SphereGeometry(r, 9, 6).scale(0.7, 0.5, 1.2), x, y, z);
    }
    kit.solid(1.4, 0.9, 3.3, 0, 0.6, 0);
  })),
  upstoreroof: (kit, _b, done, g) => on(kit, 'upstore', g, () => { kit.at(-1, 0, -2.4, 0, () => roofPatch(kit, { d: 6, y: 3.1, rise: 2.9, over: 1.2 }, 2.6, 3.2, done ? '#6b5b50' : null)); if (!done) note(kit, 5.2, 4.4, -0.2); }),
  stationseats: (kit, _b, done, g) => on(kit, 'station', g, () => {
    if (!done) { note(kit, -7, 5.4); return; }
    for (const [i, x] of [-11, -7.6, -4.2].entries()) table(kit, x, 5 + (i % 2) * 1.2, ['#3f7a6a', '#d9674e', '#d3a23c'][i], ['#f0e6cc', '#3f7a6a', '#d9674e'][i]);
    planter(kit, -13.4, 4.6, 1.8, true, 1, Math.PI / 2); planter(kit, -2, 7, 1.8, true, 4, Math.PI / 2);
  }),
  foxgate: (kit, _b, done, g) => on(kit, 'foxshrine', g, () => { for (let i = 0; i < 9; i++) kit.at(Math.sin(i * 0.5) * 0.25, 0, 5.6 - i * 1.05, Math.sin(i * 0.8) * 0.04, () => { if (done || i % 4 !== 1) torii(kit, 0.86, done ? (i % 3 === 1 ? '#a93a28' : '#c8412e') : ['#a08a78', '#94796a', '#a88f80'][i % 3]); else for (const s of [-1, 1]) kit.cyl('plain', '#94796a', 0.11, 0.14, 2.4, s * 1.18, 1.2, 0, { rz: s * -0.045, thin: true }); }); }),
  passrail: (kit, _b, done, g) => on(kit, 'passview', g, () => {
    if (done) { for (const x of [4.3, 6, 7.7]) kit.cyl('timber', '#b98d60', 0.08, 0.09, 1.1, x, 0.5, -4.8, { seg: 7 }); for (const y of [0.5, 0.95]) kit.box('timber', '#c69a6a', 4.4, 0.11, 0.08, 5.7, y, -4.8); planter(kit, 6.4, -3.2, 1.6, true, 3); return; }
    for (let i = 0; i < 12; i++) { const t = i / 11; kit.box('plain', '#d8c9a0', 0.4, 0.035, 0.035, 3.9 + t * 3.9, 0.92 - Math.sin(t * Math.PI) * 0.28, -4.8, { rz: Math.cos(t * Math.PI) * -0.22 }); }
    for (const t of [0.3, 0.6]) kit.box('plain', '#d9563f', 0.03, 0.3, 0.12, 3.9 + t * 3.9, 0.52, -4.8);
    for (const x of [3.9, 7.8]) kit.cyl('timber', '#8a6a4c', 0.08, 0.09, 1.1, x, 0.5, -4.8, { seg: 7 });
  }),
  beachhut: (kit, _b, done, g) => on(kit, 'beachstop', g, () => kit.at(-5.6, 0, 1.2, 0.15, () => {
    const wall = done ? '#5fa3b5' : '#8d8f86';
    for (const x of [-1.4, 1.4]) for (const z of [-1, 1]) kit.box('timber', done ? '#f4f1e6' : '#7d6a55', 0.12, 2.3, 0.12, x, 1.15, z, { thin: true });
    kit.box('planks', wall, 2.8, done ? 2.2 : 1.5, 0.08, 0, done ? 1.1 : 0.75, -1, { solid: true }); for (const s of [-1, 1]) kit.box('planks', wall, 0.08, done ? 2.2 : 1.1, 2, s * 1.4, done ? 1.1 : 0.55, 0, { solid: true });
    kit.box('planks', done ? '#f4f1e6' : '#8a745c', 2.8, 0.95, 0.08, 0, 0.48, 1, { solid: true }); kit.box('planks', done ? '#c69a6a' : '#8a745c', 3, 0.07, 0.5, 0, 0.98, 1.1);
    if (!done) { kit.box('planks', '#8a745c', 2.6, 0.06, 0.5, 0.3, 0.2, 0.1, { rz: 0.2 }); kit.at(0, 0, 0, 0, () => note(kit, 2, 1.8)); return; }
    for (let i = 0; i < 8; i++) kit.box('plain', i % 2 ? '#f4f1e6' : '#d9563f', 0.42, 0.06, 2.9, -1.47 + i * 0.42, 2.42, 0.2, { rx: 0.09 });
    board(kit, 'icehut', '氷', 0, 1.95, 1.12, 0.7, '#f7fafa', '#c8412e', 0.6);
    for (let i = 0; i < 4; i++) kit.cyl('plain', ['#e2574c', '#6fbf5a', '#f2c14e', '#5aa0d8'][i], 0.05, 0.05, 0.26, -0.9 + i * 0.16, 1.14, 1.05, { seg: 10 });
    lantern(kit, -1.2, 2, 1.25, 0.15); lantern(kit, 1.2, 2, 1.25, 0.15);
  })),
  grocer: (kit, _b, done, g) => on(kit, 'grocer', g, () => {
    const f = 2.45;
    if (!done) {
      kit.box('corrugated', '#9aa09a', 7.9, 3, 0.07, 0, 1.65, f + 0.05, { solid: true });
      signFace(kit, registerSign('fixnote2', signTexture('当分休業', { bg: '#fbf6e6', fg: '#3b4a4a', w: 384, h: 192 })), 0.9, 0.45, 1.2, 1.5, f + 0.1);
      return;
    }
    kit.box('planks', '#b98d60', 7.4, 0.06, 1, 0, 1, f - 1.6); for (let k = 0; k < 3; k++) kit.box('planks', '#b98d60', 7.4, 0.05, 0.4, 0, 0.6 + k * 0.6, f - 2.6);
    for (let i = 0; i < 9; i++) kit.box('plain', i % 2 ? '#f3ede0' : '#4d8a55', 0.88, 0.05, 1.9, -3.52 + i * 0.88, 2.76, f + 0.9, { rx: 0.22 });
    crates(kit, -2.3, f + 0.9, 4); crates(kit, 2.1, f + 0.9, 4); crates(kit, 0, f - 1.2, 5);
    for (const x of [-2.4, 0, 2.4]) { kit.geo('glow', '#ffe6b8', new SphereGeometry(0.12, 12, 8), x, 2.3, f + 0.5); kit.geo('metal', '#3f4a4a', new CylinderGeometry(0.05, 0.22, 0.12, 14), x, 2.43, f + 0.5); kit.lamp(x, 2.2, f + 0.6, 0.8); }
    planter(kit, 3.6, f + 2, 1.3, true, 2);
    kit.geo('plain', '#c8412e', new TorusGeometry(0.12, 0.03, 6, 14), -3.7, 2.1, f + 0.12);
  }),
};
export { bench, note, planter, lampPost };
