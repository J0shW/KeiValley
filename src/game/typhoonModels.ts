import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Kit } from '../world/Kit';

export type LooseLook = 'parasols' | 'skiff' | 'frames' | 'stand' | 'goal' | 'planks';
/** Roughly how much room each takes up: width, height and depth, for getting a rope over. */
const SIZE: Record<LooseLook, [w: number, h: number, d: number]> = { parasols: [1.5, 0.62, 0.6], skiff: [1.3, 0.62, 2.8], frames: [2, 0.42, 1.2], stand: [1.5, 1, 0.8], goal: [2.4, 1.3, 0.9], planks: [1.2, 0.5, 2.6] };
const ROPE = '#d8c28e';

/** A sandbag, laid flat. */
const sandbag = (kit: Kit, x: number, z: number, ry: number, y = 0.09) => kit.geo('plain', '#cbb98c', new SphereGeometry(0.27, 12, 8).scale(1, 0.36, 0.64), x, y, z, { ry });
/** Over the top and down both sides, pegged at the ground. */
function lashing(kit: Kit, [w, h, d]: [number, number, number]) {
  for (const z of [-d * 0.28, d * 0.28]) {
    kit.box('plain', ROPE, w + 0.05, 0.03, 0.035, 0, h + 0.015, z);
    for (const s of [-1, 1]) {
      const run = 0.34, len = Math.hypot(h, run);
      kit.box('plain', ROPE, 0.03, len, 0.035, s * (w / 2 + run / 2), h / 2, z, { rz: s * Math.atan2(run, h) });
      kit.cyl('timber', '#6d5a46', 0.025, 0.02, 0.24, s * (w / 2 + run), 0.07, z, { seg: 6 });
    }
  }
}

/** Something that the wind would like to have. `lost` is after it has had it. */
export function looseModel(kit: Kit, look: LooseLook, tied: boolean, lost: boolean) {
  const size = SIZE[look], [w, h, d] = size, tarp = tied && look !== 'goal';
  const things = () => {
    switch (look) {
      case 'parasols': // two of them: up when there's nobody to mind them, down and stacked once there is
        for (const [i, c] of ['#c8503c', '#3f7f8f'].entries()) {
          if (tied) { kit.cyl('metal', '#c9ccc6', 0.02, 0.02, 1.5, 0, 0.16 + i * 0.2, i * 0.18 - 0.09, { rz: Math.PI / 2, seg: 7 }); kit.cyl('plain', c, 0.05, 0.1, 1.1, 0.1, 0.16 + i * 0.2, i * 0.18 - 0.09, { rz: Math.PI / 2, seg: 10 }); } else kit.at(i * 1.7 - 0.85, 0, 0, 0, () => {
            kit.cyl('metal', '#c9ccc6', 0.022, 0.022, 2.1, 0, 1.05, 0, { seg: 7 }); kit.cyl('concrete', '#b9b2a4', 0.2, 0.24, 0.1, 0, 0.05, 0, { seg: 14 });
            kit.geo('plain', c, new CylinderGeometry(0.03, 0.95, 0.36, 8), 0, 2, 0); kit.geo('plain', '#f1e8d2', new CylinderGeometry(0.955, 0.955, 0.03, 8), 0, 1.82, 0);
          });
        }
        break;
      case 'skiff': // pulled up on two baulks
        for (const z of [-0.8, 0.8]) kit.box('timber', '#6d5a46', 1.1, 0.12, 0.14, 0, 0.06, z);
        kit.geo('plain', '#4b8296', new SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.05, 0.9, 2.7), 0, 0.58, 0);
        kit.geo('plain', '#eee7d5', new TorusGeometry(0.5, 0.04, 6, 26).rotateX(Math.PI / 2).scale(1.05, 1, 2.7), 0, 0.58, 0);
        if (!tarp) { kit.geo('plain', '#9c7f5c', new CylinderGeometry(0.48, 0.48, 0.02, 20).scale(1, 1, 2.6), 0, 0.42, 0); for (const z of [-0.5, 0.35]) kit.box('planks', '#b08a5a', 0.92, 0.04, 0.2, 0, 0.52, z); }
        break;
      case 'frames': // seed trays under glass
        for (const x of [-0.52, 0.52]) {
          kit.box('planks', '#a5845b', 0.96, 0.24, 1.1, x, 0.12, 0); kit.box('plain', '#5b4636', 0.88, 0.02, 1.02, x, 0.245, 0);
          for (let i = 0; i < 12; i++) kit.geo('plain', i % 3 ? '#6f9a48' : '#86ad52', new SphereGeometry(0.075, 7, 5).scale(1, 0.8, 1), x - 0.3 + (i % 4) * 0.2, 0.3, -0.34 + Math.floor(i / 4) * 0.34);
        }
        break;
      case 'stand': // shaved ice, and a flag to say so
        kit.box('planks', '#d9c39a', 1.4, 0.86, 0.66, 0, 0.43, 0); kit.box('timber', '#8a6a48', 1.52, 0.05, 0.78, 0, 0.885, 0);
        for (let i = 0; i < 5; i++) kit.box('plain', i % 2 ? '#f4f1e6' : '#3f93b8', 0.28, 0.2, 0.02, -0.56 + i * 0.28, 0.76, 0.35);
        if (!tied) { kit.cyl('metal', '#c9ccc6', 0.018, 0.018, 2, 0.66, 1, -0.3, { seg: 6 }); kit.box('plain', '#f7f4ea', 0.42, 0.56, 0.015, 0.45, 1.66, -0.3); kit.box('plain', '#c8412e', 0.2, 0.2, 0.02, 0.45, 1.68, -0.3); }
        for (const [i, c] of ['#d9425a', '#4fa0c8', '#7fb24a'].entries()) if (!tied) kit.cyl('plain', c, 0.035, 0.045, 0.2, -0.45 + i * 0.13, 1.01, 0.1, { seg: 8 });
        break;
      case 'goal': // laid on its face once it's tied
        kit.at(0, 0, 0, 0, () => {
          for (const s of [-1, 1]) { kit.cyl('metal', '#eef0ee', 0.035, 0.035, h, (s * w) / 2, h / 2, 0.4, { seg: 8 }); kit.box('metal', '#eef0ee', 0.04, 0.04, 0.9, (s * w) / 2, 0.03, 0); kit.box('metal', '#eef0ee', 0.035, Math.hypot(h, 0.85), 0.035, (s * w) / 2, h / 2, -0.02, { rx: Math.atan2(0.85, h) }); }
          kit.box('metal', '#eef0ee', w, 0.06, 0.06, 0, h, 0.4); kit.box('metal', '#eef0ee', w, 0.04, 0.04, 0, 0.03, -0.44);
          for (let i = 1; i < 12; i++) kit.box('plain', '#f7f7f2', 0.008, Math.hypot(h, 0.85), 0.008, -w / 2 + (i * w) / 12, h / 2, -0.02, { rx: Math.atan2(0.85, h) });
          for (let i = 1; i < 7; i++) kit.box('plain', '#f7f7f2', w, 0.008, 0.008, 0, (i * h) / 7, -0.44 + (i * 0.85) / 7);
        });
        break;
      case 'planks':
        for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) kit.box('planks', ['#d9b27c', '#cda268', '#e2bf8c'][(r * 2 + c) % 3], 0.21, 0.1, 2.5 - ((r * 5 + c * 3) % 4) * 0.08, (c - 2) * 0.225, 0.12 + r * 0.108, 0);
        for (const z of [-0.8, 0.8]) kit.box('timber', '#6d5a46', 1.2, 0.07, 0.1, 0, 0.035, z);
        break;
    }
  };
  if (lost) { // not far, but not how anybody left it
    const flat = look === 'planks' || look === 'frames';
    if (flat) { for (let i = 0; i < 9; i++) kit.box('planks', i % 2 ? '#d9b27c' : '#a5845b', 0.2, 0.05, look === 'planks' ? 2.2 : 0.9, Math.sin(i * 2.4) * (1 + i * 0.22), 0.05 + (i % 3) * 0.05, Math.cos(i * 1.7) * (0.8 + i * 0.2), { ry: i * 1.9 }); }
    if (!flat) kit.at(1.1, 0, -0.8, 0.9, () => tipped(kit, look, size));
    return;
  }
  things();
  kit.solid(w, h, d, 0, h / 2, 0);
  if (!tied) return;
  if (tarp) { // blue sheeting, as on every building site in the country
    kit.box('plain', '#3f78b5', w + 0.06, 0.02, d + 0.06, 0, h + 0.005, 0);
    for (const s of [-1, 1]) { kit.box('plain', '#396ea8', 0.02, h * 0.62, d + 0.06, s * (w / 2 + 0.035), h * 0.7, 0, { rz: s * 0.05 }); kit.box('plain', '#3a72ad', w + 0.06, h * 0.62, 0.02, 0, h * 0.7, s * (d / 2 + 0.035), { rx: -s * 0.05 }); }
  }
  if (look === 'goal') for (const x of [-0.7, 0.7]) { // over the bar and down to a peg behind
    const run = 1.5, len = Math.hypot(h, run);
    kit.box('plain', ROPE, 0.03, len, 0.03, x, h / 2, 0.4 + run / 2, { rx: -Math.atan2(run, h) }); kit.cyl('timber', '#6d5a46', 0.025, 0.02, 0.24, x, 0.07, 0.4 + run, { seg: 6 });
  } else lashing(kit, size);
  sandbag(kit, w / 2 + 0.42, 0, 1.4); sandbag(kit, -w / 2 - 0.42, 0.1, 1.7);
}

/** Over on its side. */
function tipped(kit: Kit, look: LooseLook, [w, h, d]: [number, number, number]) {
  const c = { parasols: '#c8503c', skiff: '#4b8296', stand: '#d9c39a', goal: '#eef0ee', frames: '#a5845b', planks: '#d9b27c' }[look];
  if (look === 'parasols') { // inside out, naturally
    kit.geo('plain', c, new CylinderGeometry(0.95, 0.1, 0.45, 8, 1, true), 0, 0.5, 0, { rx: 1.2 }); kit.geo('plain', '#3f7f8f', new CylinderGeometry(0.9, 0.08, 0.5, 8, 1, true), 1.5, 0.45, -0.9, { rx: -1.1, ry: 1 });
    kit.cyl('metal', '#c9ccc6', 0.022, 0.022, 1.8, -0.4, 0.05, 0.6, { rz: Math.PI / 2, seg: 7 });
  } else if (look === 'skiff') kit.geo('plain', c, new SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.9, 2.7), 0, 0, 0, { rz: 0.12 });
  else if (look === 'goal') { for (const s of [-1, 1]) kit.cyl('metal', c, 0.035, 0.035, h, (s * w) / 2, 0.06, 0, { rx: Math.PI / 2, seg: 8 }); kit.box('metal', c, w, 0.06, 0.06, 0, 0.06, h / 2); kit.box('metal', c, w, 0.04, 0.04, 0, 0.5, -h / 2); for (let i = 1; i < 12; i++) kit.box('plain', '#f7f7f2', 0.008, 0.008, h, -w / 2 + (i * w) / 12, 0.16, 0, { rx: 0.2 }); }
  else { kit.box('planks', c, w, d, h * 0.86, 0, d / 2, 0, { rz: 0.04 }); kit.box('timber', '#8a6a48', w + 0.1, d + 0.1, 0.05, 0, d / 2, h * 0.45, { rz: 0.04 }); }
}
