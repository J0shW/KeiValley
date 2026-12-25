import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Kit } from './Kit';

/**
 * The small things that make a building look lived in. Everything is drawn in the caller's frame:
 * pieces that hang on a wall sit at z = 0 facing +z, so wrap them in `kit.at` to turn them.
 */

const STEEL = '#b4b9b5', PIPE = '#cfc9b9', IRON = '#4a4f50';

/** Rafter tails, a gutter with brackets and, on tiled roofs, the round end tiles. `x` runs along the eave. */
export function eaves(kit: Kit, w: number, y: number, z: number, side: number, tiled: boolean, tile: string, wood: string) {
  for (let i = 0, n = Math.round(w / 0.46); i <= n; i++) kit.box('timber', wood, 0.055, 0.075, 0.62, -w / 2 + 0.12 + ((w - 0.24) * i) / n, y - 0.03, side * (z - 0.34), { rx: side * 0.32 });
  if (tiled) for (let i = 0, n = Math.round(w / 0.27); i <= n; i++) {
    kit.geo('tiles', tile, new CylinderGeometry(0.066, 0.066, 0.05, 9).rotateX(Math.PI / 2), -w / 2 + 0.05 + ((w - 0.1) * i) / n, y + 0.1, side * (z + 0.03));
  }
  gutter(kit, w - 0.1, y - 0.06, side * (z + 0.1));
}

export function gutter(kit: Kit, w: number, y: number, z: number) {
  kit.geo('metal', '#8b7b66', new CylinderGeometry(0.06, 0.06, w, 9, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0), 0, y, z);
  kit.box('metal', '#8b7b66', w, 0.016, 0.02, 0, y, z + 0.055); kit.box('metal', '#8b7b66', w, 0.016, 0.02, 0, y, z - 0.055);
}

/** Pipe from the gutter to the ground, with an elbow at the top and straps down the wall. */
export function downpipe(kit: Kit, x: number, top: number, z: number, reach: number) {
  const L = Math.hypot(reach, 0.34);
  kit.cyl('plain', PIPE, 0.032, 0.032, top - 0.3, x, (top - 0.3) / 2, z, { seg: 9 });
  kit.cyl('plain', PIPE, 0.032, 0.032, L, x, top - 0.15, z + reach / 2, { seg: 9, rx: Math.atan2(reach, 0.34) });
  kit.cyl('plain', PIPE, 0.034, 0.034, 0.22, x, 0.1, z + 0.08, { seg: 9, rx: 1.1 });
  for (const h of [0.5, top * 0.62]) kit.box('metal', STEEL, 0.1, 0.03, 0.045, x, h, z - 0.01);
}

/** Electricity meter with its conduit and a coil of cable. */
export function meter(kit: Kit, x: number, y: number) {
  kit.box('plain', '#d6d3c6', 0.2, 0.3, 0.1, x, y, 0.05);
  kit.cyl('plain', '#e9ecea', 0.075, 0.075, 0.07, x, y + 0.04, 0.12, { rx: Math.PI / 2, seg: 16 });
  kit.box('plain', '#33383a', 0.09, 0.022, 0.012, x, y + 0.05, 0.158);
  kit.cyl('plain', '#8d9290', 0.016, 0.016, 1.3, x + 0.05, y + 0.78, 0.03, { seg: 7 });
  kit.cyl('plain', '#8d9290', 0.016, 0.016, y - 0.2, x - 0.05, (y - 0.1) / 2, 0.03, { seg: 7 });
}

/** Two propane bottles chained to the wall, with a regulator and pigtails. */
export function gasBottles(kit: Kit, x: number, solid = true) {
  kit.box('concrete', '#b7b1a3', 0.95, 0.08, 0.45, x, 0.02, 0.26);
  for (const s of [-1, 1]) {
    const c = x + s * 0.21;
    kit.cyl('plain', '#a9b1ae', 0.165, 0.165, 0.92, c, 0.54, 0.26, { seg: 18, solid });
    kit.geo('plain', '#a9b1ae', new SphereGeometry(0.165, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), c, 1, 0.26);
    kit.cyl('plain', '#8a938f', 0.17, 0.17, 0.03, c, 0.62, 0.26, { seg: 18 });
    kit.geo('metal', IRON, new TorusGeometry(0.085, 0.012, 6, 16).rotateX(Math.PI / 2), c, 1.19, 0.26);
    for (const a of [0, 2.1, 4.2]) kit.cyl('metal', IRON, 0.009, 0.009, 0.12, c + Math.cos(a) * 0.085, 1.13, 0.26 + Math.sin(a) * 0.085, { seg: 5 });
    kit.cyl('metal', '#b08d4a', 0.022, 0.026, 0.08, c, 1.13, 0.26, { seg: 8 });
    kit.geo('plain', '#c0702e', new TorusGeometry(0.1, 0.009, 5, 12, Math.PI), c - s * 0.1, 1.16, 0.2);
  }
  kit.box('metal', '#9aa29d', 0.12, 0.09, 0.08, x, 1.2, 0.08); kit.box('metal', IRON, 0.82, 0.016, 0.012, x, 0.8, 0.43);
  kit.cyl('metal', '#9aa29d', 0.014, 0.014, 0.8, x, 1.62, 0.04, { seg: 6 });
}

/** Coiled garden hose on a wall hook, over a tap and a bucket. */
export function tapAndHose(kit: Kit, x: number) {
  kit.cyl('metal', '#9fa6a2', 0.018, 0.018, 0.75, x, 0.38, 0.05, { seg: 8 }); kit.cyl('metal', '#b49a58', 0.016, 0.02, 0.1, x, 0.72, 0.1, { rx: 1.4, seg: 8 });
  kit.box('metal', '#b49a58', 0.07, 0.012, 0.02, x, 0.79, 0.07);
  for (let i = 0; i < 4; i++) kit.geo('plain', '#3f7f56', new TorusGeometry(0.17 - i * 0.012, 0.013, 6, 22), x + 0.36, 0.95 - i * 0.008, 0.05 + i * 0.026);
  kit.cyl('metal', STEEL, 0.15, 0.115, 0.24, x, 0.14, 0.25, { seg: 16 }); kit.geo('metal', STEEL, new TorusGeometry(0.15, 0.007, 5, 18).rotateX(Math.PI / 2), x, 0.26, 0.25);
  kit.cyl('plain', '#26343a', 0.135, 0.135, 0.01, x, 0.235, 0.25, { seg: 16 });
}

/** Broom, dustpan and an umbrella stand by a front door. */
export function doorway(kit: Kit, x: number) {
  kit.cyl('timber', '#b89561', 0.012, 0.014, 1.15, x, 0.78, 0.1, { rx: -0.1, seg: 7 });
  kit.geo('thatch', '#b98d4f', new CylinderGeometry(0.035, 0.13, 0.34, 10).scale(1, 1, 0.42), x, 0.17, 0.16, { rx: -0.1 });
  kit.cyl('metal', IRON, 0.11, 0.1, 0.42, x + 0.4, 0.21, 0.18, { seg: 14 });
  for (const [k, c] of [[0, '#33485e'], [1, '#a94a3a'], [2, '#d9d5c6']] as const) {
    kit.cyl('plain', c, 0.012, 0.03, 0.62, x + 0.36 + k * 0.04, 0.46, 0.15 + k * 0.03, { rz: (k - 1) * 0.12, seg: 7 });
    kit.geo('timber', '#6b4a33', new TorusGeometry(0.035, 0.009, 5, 10, Math.PI), x + 0.36 + k * 0.04 - (k - 1) * 0.055, 0.84, 0.15 + k * 0.03);
  }
}

/** Letterbox and a name in brushed ink. */
export function letterbox(kit: Kit, x: number, y: number, color = '#a93d30') {
  kit.box('plain', color, 0.26, 0.34, 0.12, x, y, 0.06); kit.box('plain', '#20201f', 0.19, 0.022, 0.01, x, y + 0.09, 0.122); kit.box('plain', color, 0.29, 0.03, 0.16, x, y + 0.18, 0.07);
  kit.box('timber', '#c9a878', 0.1, 0.26, 0.025, x + 0.34, y + 0.06, 0.012);
  for (let i = 0; i < 3; i++) kit.box('plain', '#26221f', 0.045, 0.012, 0.004, x + 0.34, y + 0.13 - i * 0.06, 0.027);
}

/** A mamachari: the bicycle every household has. Stands along x, propped on its rear stand. */
export function bicycle(kit: Kit, x: number, z: number, ry: number, color = '#3e6f7e') {
  kit.at(x, 0, z, ry, () => {
    const R = 0.3, bar = (ax: number, ay: number, bx: number, by: number, r: number, c = color, dz = 0) => {
      const l = Math.hypot(bx - ax, by - ay); kit.cyl('plain', c, r, r, l, (ax + bx) / 2, (ay + by) / 2, dz, { rz: Math.atan2(-(bx - ax), by - ay), seg: 7 });
    };
    for (const s of [-0.52, 0.52]) {
      kit.geo('plain', '#222325', new TorusGeometry(R, 0.02, 7, 26), s, R, 0); kit.geo('metal', STEEL, new TorusGeometry(R - 0.025, 0.009, 5, 26), s, R, 0);
      for (let i = 0; i < 9; i++) kit.cyl('metal', STEEL, 0.0025, 0.0025, R * 2 - 0.05, s, R, 0, { rz: (i * Math.PI) / 9, seg: 4 });
      kit.geo('metal', STEEL, new TorusGeometry(R + 0.035, 0.018, 5, 14, 2.3).rotateZ(s > 0 ? 0.45 : 0.5), s, R, 0);
      kit.cyl('metal', IRON, 0.025, 0.025, 0.09, s, R, 0, { rx: Math.PI / 2, seg: 9 });
    }
    bar(0.52, R, 0.36, 0.78, 0.014); bar(0.4, 0.66, 0.02, 0.33, 0.019); bar(0.38, 0.55, 0.0, 0.26, 0.015); bar(0, 0.27, -0.16, 0.78, 0.016); bar(0, 0.27, -0.52, R, 0.01, color, 0.045); bar(-0.12, 0.62, -0.52, R, 0.009, color, 0.045);
    bar(0.36, 0.78, 0.33, 0.98, 0.012, STEEL);
    kit.geo('metal', STEEL, new TorusGeometry(0.23, 0.011, 6, 14, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), 0.32, 0.98, 0);
    for (const s of [-1, 1]) kit.cyl('plain', '#2a2624', 0.017, 0.017, 0.11, 0.22, 0.98, s * 0.23, { rz: Math.PI / 2, seg: 8 });
    kit.geo('plain', '#2b2725', new SphereGeometry(0.12, 12, 8).scale(1.15, 0.38, 0.8), -0.19, 0.82, 0);
    // Wicker basket, carrier and stand
    kit.at(0.58, 0.8, 0, 0, () => { for (let i = 0; i < 4; i++) kit.box('metal', '#8f877a', 0.24 + i * 0.012, 0.012, 0.32 + i * 0.012, 0, i * 0.07, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { kit.box('metal', '#8f877a', 0.01, 0.23, 0.01, -0.12 + i * 0.048, 0.1, s * 0.17); kit.box('metal', '#8f877a', 0.01, 0.23, 0.01, s * 0.13, 0.1, -0.15 + i * 0.06); } });
    kit.box('metal', STEEL, 0.4, 0.014, 0.14, -0.56, 0.66, 0); for (const s of [-1, 1]) kit.cyl('metal', STEEL, 0.008, 0.008, 0.36, -0.56, 0.48, s * 0.07, { seg: 5 });
    for (const s of [-1, 1]) kit.cyl('metal', IRON, 0.01, 0.01, 0.34, -0.56, 0.15, s * 0.1, { rx: s * -0.2, seg: 6 });
    kit.cyl('metal', IRON, 0.075, 0.075, 0.012, 0, 0.27, 0.05, { rx: Math.PI / 2, seg: 16 });
    for (const s of [-1, 1]) { bar(0, 0.27, s * 0.09, 0.27 - s * 0.13, 0.009, STEEL, s * 0.08); kit.box('plain', '#2a2a2a', 0.1, 0.02, 0.06, s * 0.1, 0.27 - s * 0.13, s * 0.12); }
    kit.solid(1.4, 0.85, 0.25, 0, 0.43, 0);
  });
}

/** Slatted fruit crate, open topped. */
export function openCrate(kit: Kit, x: number, y: number, z: number, ry = 0, color = '#c19a66') {
  kit.at(x, y, z, ry, () => {
    kit.box('planks', color, 0.5, 0.02, 0.34, 0, 0.02, 0);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { kit.box('timber', color, 0.52, 0.072, 0.014, 0, 0.055 + i * 0.09, s * 0.17); kit.box('timber', color, 0.014, 0.072, 0.34, s * 0.255, 0.055 + i * 0.09, 0); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) kit.box('timber', color, 0.03, 0.28, 0.03, s * 0.235, 0.15, t * 0.15);
  });
}

/** Split logs stacked under a scrap of corrugated tin. */
export function woodpile(kit: Kit, x: number, z: number, ry: number, n = 9) {
  kit.at(x, 0, z, ry, () => {
    for (let row = 0; row < 5; row++) for (let i = 0; i < n - (row % 2); i++) {
      const r = 0.075 + ((i * 7 + row * 3) % 5) * 0.007;
      kit.geo('timber', ['#8f6c49', '#a07d56', '#7b5a3e'][(i + row) % 3], new CylinderGeometry(r, r * 0.94, 0.42, 7).rotateX(Math.PI / 2), -((n - 1) * 0.17) / 2 + i * 0.17 + (row % 2) * 0.085, 0.09 + row * 0.148, ((i * 5 + row) % 3) * 0.02);
    }
    kit.box('corrugated', '#9aa6a0', n * 0.18 + 0.15, 0.03, 0.62, 0, 0.83, 0, { rx: 0.08 }); kit.solid(n * 0.17, 0.85, 0.45, 0, 0.42, 0);
  });
}

/** Plastic water butt under a pipe. */
export function waterButt(kit: Kit, x: number, z: number) {
  kit.cyl('plain', '#4a7f96', 0.3, 0.27, 0.86, x, 0.45, z, { seg: 22, solid: true });
  for (const h of [0.2, 0.5, 0.86]) kit.geo('plain', '#437389', new TorusGeometry(0.293, 0.016, 6, 24).rotateX(Math.PI / 2), x, h, z);
  kit.cyl('plain', '#2b3d44', 0.27, 0.27, 0.012, x, 0.84, z, { seg: 22 });
}

/** Weeds and moss along the foot of a wall. */
export function weeds(kit: Kit, x0: number, x1: number, z: number, seed: number) {
  for (let x = x0, i = 0; x < x1; i++) {
    const k = Math.abs(Math.sin(seed * 12.9 + i * 78.2)) , n = 3 + Math.floor(k * 4);
    for (let b = 0; b < n; b++) {
      const h = 0.09 + ((b * 7 + i) % 5) * 0.035;
      kit.geo('plain', ['#6e8a3c', '#83994a', '#567534'][(b + i) % 3], new CylinderGeometry(0.0015, 0.011, h, 3).translate(0, h / 2, 0).scale(1, 1, 0.5), x + (b - n / 2) * 0.03, 0, z + (b % 2) * 0.03, { rz: (b - n / 2) * -0.17, ry: b * 1.9 });
    }
    x += 0.28 + k * 0.8;
  }
}
