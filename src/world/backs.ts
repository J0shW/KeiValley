import { SphereGeometry, TorusGeometry } from 'three';
import { downpipe, gasBottles } from './Details';
import type { Kit } from './Kit';
import { cooler } from './streetThings';

/** The sides and backs of things, which are most of what you see of a building from a road. */
const STEEL = '#8f9693', FRAME = '#5b4636';

export function pane(kit: Kit, w: number, h: number, x: number, y: number, z: number, o: { ry?: number; n?: number; frame?: string; paper?: boolean } = {}) {
  kit.at(x, y, z, o.ry ?? 0, () => {
    const f = o.frame ?? FRAME, n = o.n ?? 2;
    kit.box(o.paper ? 'glow' : 'glass', o.paper ? '#f7efd9' : '#5d7f8c', w, h, 0.05, 0, 0, 0.02);
    for (const s of [-1, 1]) kit.box('timber', f, w + 0.14, 0.08, 0.14, 0, (s * h) / 2, 0.03);
    for (let i = 0; i <= n; i++) kit.box('timber', f, 0.07, h, 0.1, -w / 2 + (w * i) / n, 0, 0.035);
  });
}

/** The side nobody tidies: kitchen and bathroom windows, the boiler, the gas, and whatever's been leant there. */
export function behind(kit: Kit, w: number, z: number, base: number, h: number, n: number) {
  kit.at(0, 0, z, Math.PI, () => {
    const m = n % 2 ? -1 : 1;
    pane(kit, 1.7, 0.85, m * w * 0.27, base + 1.62, 0.04, { frame: STEEL }); pane(kit, 0.9, 0.6, -m * w * 0.1, base + 1.75, 0.04, { frame: STEEL, n: 1 }); pane(kit, 0.85, 1.95, -m * w * 0.36, base + 1, 0.04, { n: 1 });
    kit.box('concrete', '#b2ab9d', 1.2, 0.5, 0.7, -m * w * 0.36, base - 0.36, 0.4, { solid: true }); kit.box('corrugated', '#8b9a94', 1.5, 0.05, 0.85, -m * w * 0.36, base + 2.25, 0.4, { rx: 0.22 });
    for (const s of [-1, 1]) downpipe(kit, s * (w / 2 - 0.2), base + h - 0.1, 0.06, 0.5);
    kit.fine(() => {
      const gx = m * w * 0.27 + m * 1.5; kit.at(0, 0, 0, 0, () => gasBottles(kit, gx, false)); cooler(kit, m * w * 0.12, 0.05, 0);
      // Bars on the bathroom, a hood over the cooker, the water heater
      for (let i = 0; i < 6; i++) kit.cyl('metal', '#a9aeab', 0.009, 0.009, 0.62, -m * w * 0.1 - 0.38 + i * 0.152, base + 1.75, 0.13, { seg: 5 }); for (const y of [1.48, 2.02]) kit.box('metal', '#a9aeab', 0.96, 0.02, 0.02, -m * w * 0.1, base + y, 0.13);
      kit.box('metal', '#b9beba', 0.42, 0.36, 0.3, m * w * 0.27 - m * 1.2, base + 2.05, 0.18); kit.box('metal', '#8b918e', 0.46, 0.04, 0.36, m * w * 0.27 - m * 1.2, base + 2.25, 0.2, { rx: 0.2 });
      kit.box('plain', '#dedcd2', 0.44, 0.62, 0.22, -m * 0.02 * w, base + 0.95, 0.14); for (const q of [-0.1, 0, 0.1]) kit.cyl('metal', '#b08d5a', 0.014, 0.014, 0.6, -m * 0.02 * w + q, base + 0.38, 0.08, { seg: 5 });
      if (n % 3 === 0) for (let r = 0; r < 4; r++) for (let i = 0; i < 8 - r % 2; i++) kit.cyl('timber', ['#8f7355', '#a58a66', '#7a6148'][(i + r) % 3], 0.07, 0.075, 0.42, -m * w * 0.2 + (i - 3.5 + (r % 2) * 0.5) * 0.15, 0.1 + r * 0.13, 0.3, { rx: Math.PI / 2, seg: 7 });
      else { kit.box('timber', '#a58a63', 0.9, 1.7, 0.04, -m * w * 0.21, 0.84, 0.3, { rx: -0.16 }); kit.cyl('plain', '#4f7f9a', 0.17, 0.13, 0.28, -m * w * 0.14, 0.14, 0.5, { seg: 12 }); }
    });
  });
}

/** The steel a tin shed hangs on: ribs, rails, high windows and a fan, round three sides of a shed standing at 0, 0. */
export function ribbed(kit: Kit, w: number, h: number, d: number, trim: string, o: { from?: number; back?: boolean } = {}) {
  const y0 = o.from ?? 0, H = h - y0, nx = Math.max(2, Math.round(w / 2.6)), nz = Math.max(2, Math.round(d / 2.6)), B = -d / 2 - 0.09;
  for (let i = 0; i <= nx; i++) kit.box('metal', trim, 0.14, H, 0.13, -w / 2 + (w * i) / nx, y0 + H / 2, B);
  for (const s of [-1, 1]) { for (let i = 0; i < nz; i++) kit.box('metal', trim, 0.13, H, 0.14, s * (w / 2 + 0.09), y0 + H / 2, -d / 2 + (d * i) / nz); for (const y of [y0 + 0.12, h * 0.56, h - 0.07]) kit.box('metal', trim, 0.08, 0.1, d + 0.2, s * (w / 2 + 0.08), y, -0.02); downpipe(kit, s * (w / 2 - 0.16), h - 0.05, B - 0.07, 0.4); }
  for (const y of [y0 + 0.12, h * 0.56, h - 0.07]) kit.box('metal', trim, w + 0.24, 0.1, 0.08, 0, y, B);
  if (!y0) { kit.box('concrete', '#aaa396', w + 0.3, 0.34, 0.16, 0, 0.1, -d / 2 - 0.06); for (const s of [-1, 1]) kit.box('concrete', '#aaa396', 0.16, 0.34, d + 0.1, s * (w / 2 + 0.06), 0.1, 0); }
  const high = h * 0.78; for (const s of [-1, 1]) for (let i = 0; i < nz; i += 2) pane(kit, Math.min(1.7, d / nz - 0.45), h * 0.24, s * (w / 2 + 0.07), high, -d / 2 + (d * (i + 0.5)) / nz, { ry: (s * Math.PI) / 2, frame: STEEL });
  if (o.back === false) return;
  for (let i = 0; i < nx; i++) if (i !== 1) pane(kit, Math.min(1.7, w / nx - 0.45), h * 0.24, -w / 2 + (w * (i + 0.5)) / nx, high, -d / 2 - 0.07, { ry: Math.PI, frame: STEEL });
  const X = -w / 2 + (w * 1.5) / nx; kit.cyl('metal', '#8b918e', 0.42, 0.42, 0.26, X, high, B, { rx: Math.PI / 2, seg: 18 }); kit.cyl('plain', '#2a2d2e', 0.35, 0.35, 0.02, X, high, B - 0.13, { rx: Math.PI / 2, seg: 18 });
  kit.fine(() => {
    for (let i = 0; i < 5; i++) kit.box('metal', '#b4b9b5', 0.14, 0.34, 0.015, X + Math.sin(i * 1.257) * 0.17, high + Math.cos(i * 1.257) * 0.17, B - 0.145, { rz: -i * 1.257, rx: 0.3 }); kit.geo('metal', '#b4b9b5', new SphereGeometry(0.07, 10, 6), X, high, B - 0.15);
    kit.at(w / 2 - 1.1, 0, B, Math.PI, () => { cooler(kit, 0, 0.05, 0); }); // and the odds and ends that collect round the back
    for (let i = 0; i < 4; i++) kit.box('timber', ['#a58a63', '#8f7355', '#b39a72', '#7f6a50'][i], 0.16, 2 - i * 0.14, 0.04, -w / 2 + 0.55 + i * 0.2, 0.96 - i * 0.07, B - 0.3 - i * 0.02, { rx: 0.2 });
    for (let i = 0; i < 2; i++) kit.cyl('metal', i ? '#3f6f9a' : '#9a4a32', 0.28, 0.28, 0.86, -w / 2 + 1.8 + i * 0.62, 0.43, B - 0.45, { seg: 16 });
  });
}

/** The same for a shed made of wood: posts, rails, a brace at each corner, and stones under it. */
export function braced(kit: Kit, w: number, h: number, d: number, o: { open?: boolean; front?: boolean } = {}) {
  const c = FRAME, nx = Math.max(2, Math.round(w / 1.9)), nz = Math.max(2, Math.round(d / 1.9)), X = w / 2 + 0.07, Z = d / 2 + 0.07;
  for (const t of o.front ? [-1, 1] : [-1]) { for (let i = 0; i <= nx; i++) kit.box('timber', c, 0.14, h, 0.12, -w / 2 + (w * i) / nx, h / 2, t * Z); for (const y of t < 0 ? [0.16, h * 0.55, h - 0.08] : [h - 0.08]) kit.box('timber', c, w + 0.2, 0.13, 0.1, 0, y, t * Z); }
  const r = Math.atan2(h * 0.45, d / nz), long = Math.hypot(h * 0.45, d / nz);
  for (const s of [-1, 1]) { if (o.open && s > 0) continue; for (let i = 0; i <= nz; i++) kit.box('timber', c, 0.12, h, 0.14, s * X, h / 2, -d / 2 + (d * i) / nz); for (const y of [0.16, h * 0.55, h - 0.08]) kit.box('timber', c, 0.1, 0.13, d + 0.1, s * X, y, 0); for (const u of [-1, 1]) kit.box('timber', c, 0.06, 0.1, long, s * X, h * 0.33, u * (d / 2 - d / nz / 2), { rx: u * r }); }
  kit.box('stone', '#a29c8e', w + 0.3, 0.3, 0.2, 0, 0.02, -d / 2 - 0.05); for (const s of [-1, 1]) kit.box('stone', '#a29c8e', 0.2, 0.3, d + 0.2, s * (w / 2 + 0.05), 0.02, 0);
  pane(kit, Math.min(1.3, w / nx - 0.35), 0.6, w / 2 - (w * 1.5) / nx, h * 0.76, -d / 2 - 0.06, { ry: Math.PI });
}

/** Round posts with a cap on, two poles between, and rope round the joints: what goes along the edge of anything high. */
export function logRail(kit: Kit, n: number, gap: number, x: number, z: number, ry = 0) {
  kit.at(x, 0, z, ry, () => { for (let i = 0; i <= n; i++) kit.stand((i - n / 2) * gap, 0, 0, () => {
    kit.cyl('timber', '#84644a', 0.095, 0.11, 1.5, 0, 0.45, 0, { seg: 10 }); kit.cyl('timber', '#b99a70', 0.06, 0.097, 0.05, 0, 1.225, 0, { seg: 10 }); kit.cyl('stone', '#9d978a', 0.2, 0.26, 0.2, 0, 0.02, 0, { seg: 9 });
    kit.fine(() => { for (const y of [0.52, 0.98]) for (let k = 0; k < 3; k++) kit.geo('plain', '#c9b184', new TorusGeometry(0.108, 0.016, 5, 12).rotateX(Math.PI / 2 + (k - 1) * 0.3), 0, y + (k - 1) * 0.02, 0); });
  }); kit.lie(() => { for (const y of [0.52, 0.98]) for (let i = 0; i < n; i++) kit.cyl('timber', i % 2 ? '#a07c58' : '#947150', 0.055, 0.065, gap + 0.14, (i - n / 2 + 0.5) * gap, y, 0.1, { rz: Math.PI / 2, seg: 8 }); }); });
}
