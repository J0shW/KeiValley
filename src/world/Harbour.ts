import { CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import type { Physics } from '../core/Physics';
import { seeded } from '../core/math';
import { netPile, signFace } from './Buildings';
import { Kit, metreBox } from './Kit';
import { PIER, QUAY } from './layout';
import { registerSign } from './materials';
import { signTexture } from './textures';

/** Four stubby legs: the wave breakers found on every Japanese shoreline. */
function tetrapod(kit: Kit, x: number, y: number, z: number, s: number, ry: number, rx: number) {
  kit.at(x, y, z, ry, () => {
    kit.geo('concrete', '#c6c1b5', new SphereGeometry(0.42 * s, 8, 6), 0, 0, 0);
    kit.geo('concrete', '#c6c1b5', new CylinderGeometry(0.27 * s, 0.4 * s, 1.1 * s, 9).translate(0, 0.62 * s, 0), 0, 0, 0, { rx });
    for (let i = 0; i < 3; i++) {
      const g = new CylinderGeometry(0.27 * s, 0.4 * s, 1.1 * s, 9).translate(0, 0.62 * s, 0).rotateX(1.91).rotateY((i * Math.PI * 2) / 3);
      kit.geo('concrete', '#c6c1b5', g, 0, 0, 0, { rx });
    }
  });
}

export function buildHarbour(kit: Kit) {
  const w = QUAY.x1 - QUAY.x0, d = QUAY.z1 - QUAY.z0, cx = (QUAY.x0 + QUAY.x1) / 2, cz = (QUAY.z0 + QUAY.z1) / 2;
  kit.box('concrete', '#cfc9bb', w, 4.5, d, cx, QUAY.y - 2.25, cz, { solid: true });
  kit.box('concrete', '#b9b2a2', w, 0.22, 0.4, cx, QUAY.y + 0.08, QUAY.z1 - 0.2);
  // Low kerb keeps trucks out of the water, with a gap at the pier
  const gap = PIER.width / 2 + 0.4;
  for (const [a, b] of [[QUAY.x0, PIER.x - gap], [PIER.x + gap, QUAY.x1]]) kit.solid(b - a, 0.5, 0.4, (a + b) / 2, QUAY.y + 0.1, QUAY.z1 - 0.2);
  for (let x = QUAY.x0 + 6; x < QUAY.x1; x += 9) {
    if (Math.abs(x - PIER.x) < 3) continue;
    kit.cyl('plain', '#40484c', 0.17, 0.2, 0.42, x, QUAY.y + 0.2, QUAY.z1 - 1, { seg: 10, thin: true });
    kit.cyl('plain', '#40484c', 0.25, 0.25, 0.09, x, QUAY.y + 0.44, QUAY.z1 - 1, { seg: 10 });
    kit.geo('plain', '#2b2c2d', new TorusGeometry(0.34, 0.13, 7, 14), x + 3, QUAY.y - 0.7, QUAY.z1 + 0.13); // tyre fenders
  }

  const pl = PIER.z1 - PIER.z0;
  kit.box('concrete', '#cbc5b6', PIER.width, 0.45, pl, PIER.x, QUAY.y - 0.225, (PIER.z0 + PIER.z1) / 2, { solid: true });
  for (const s of [-1, 1]) {
    kit.box('concrete', '#b9b2a2', 0.28, 0.2, pl, PIER.x + s * (PIER.width / 2 - 0.14), QUAY.y + 0.1, (PIER.z0 + PIER.z1) / 2, { solid: true });
    for (let z = PIER.z0 + 4; z < PIER.z1; z += 6) kit.cyl('concrete', '#a9a294', 0.32, 0.32, 9, PIER.x + s * 1.5, QUAY.y - 4.7, z, { seg: 10 });
  }
  kit.box('concrete', '#b9b2a2', PIER.width, 0.2, 0.28, PIER.x, QUAY.y + 0.1, PIER.z1 - 0.14, { solid: true });
  kit.cyl('metal', '#e6e4da', 0.06, 0.08, 3.2, PIER.x - 1.7, QUAY.y + 1.6, PIER.z1 - 1, { thin: true });
  kit.cyl('glow', '#ff8d6a', 0.16, 0.16, 0.34, PIER.x - 1.7, QUAY.y + 3.35, PIER.z1 - 1);

  // Breakwater curling round the bay
  const r = seeded(91);
  const path = [[119, 154], [124, 168], [121, 182], [111, 194]];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    kit.box('concrete', '#c4beb0', 3.2, 8, len + 1.4, (ax + bx) / 2, -2.4, (az + bz) / 2, { ry, solid: true });
    kit.box('concrete', '#d2ccbe', 0.7, 1, len + 0.5, (ax + bx) / 2 + Math.cos(ry) * 1.2, 2, (az + bz) / 2 - Math.sin(ry) * 1.2, { ry, solid: true });
    for (let k = 0; k < len; k += 1.25) for (let row = 0; row < 3; row++) {
      const off = 2.7 + row * 1.35 + r() * 0.5, t = k / len;
      tetrapod(kit, ax + (bx - ax) * t + Math.cos(ry) * off, 1.15 - row * 0.85 + r() * 0.3, az + (bz - az) * t - Math.sin(ry) * off, 1.25, r() * 6.28, r() * 1.3 - 0.3);
    }
  }
  kit.cyl('plain', '#d3483a', 0.55, 0.75, 3.4, 111, 3.2, 194, { seg: 14, solid: true });
  kit.cyl('glow', '#ff9a78', 0.28, 0.28, 0.6, 111, 5.2, 194);
  kit.geo('plain', '#d3483a', new SphereGeometry(0.42, 12, 6, 0, 6.3, 0, 1.57), 111, 5.5, 194);
  for (let i = 0; i < 26; i++) tetrapod(kit, 17 - (i % 9) * 1.5 + r() * 0.6, 0.5 + (i % 3) * 0.1, 151 + Math.floor(i / 9) * 1.6 + r() * 0.5 + (i % 9) * 0.5, 1.15, r() * 6.3, r());

  // Working clutter
  const y = QUAY.y;
  kit.at(0, y, 0, 0, () => {
    netPile(kit, 56, 145.6, 1.3); netPile(kit, 59.2, 146, 0.9); netPile(kit, 98, 145.5, 1.2);
    for (let i = 0; i < 6; i++) kit.cyl('plain', ['#d8703a', '#e9e4d4', '#4a86a0'][i % 3], 0.3, 0.26, 0.55, 88 + (i % 3) * 0.75, 0.28, 146 + Math.floor(i / 3) * 0.7, { seg: 12, thin: true });
    // Squid drying racks
    for (let k = 0; k < 2; k++) kit.at(103 + k * 3.6, 0, 139, 0.1, () => {
      for (const x of [-1.4, 1.4]) { kit.box('timber', '#8a6a4c', 0.07, 1.8, 0.07, x, 0.9, 0); kit.box('timber', '#8a6a4c', 0.07, 0.07, 1, x, 0.04, 0); }
      for (const h of [1.1, 1.7]) {
        kit.box('timber', '#8a6a4c', 3, 0.04, 0.04, 0, h, 0);
        for (let i = 0; i < 9; i++) kit.box('plain', '#f0d9b8', 0.2, 0.38, 0.02, -1.2 + i * 0.3, h - 0.23, 0, { rz: ((i * 37) % 5) * 0.03 - 0.06 });
      }
      kit.solid(3, 1.8, 0.3, 0, 0.9, 0);
    });
  });
}

export interface Boat { group: Group; y: number; phase: number }

const HULLS = [
  { hull: '#f4f1e8', trim: '#2f6f9a', cabin: '#fbf9f2' },
  { hull: '#e9f0ee', trim: '#c4513a', cabin: '#f6f2e6' },
  { hull: '#f4f1e8', trim: '#3f8a72', cabin: '#fbf9f2' },
];

export function createBoat(physics: Physics, style: number): Group {
  const kit = new Kit(physics), c = HULLS[style % 3], group = new Group();
  // Hull: a box pinched into a raised prow
  const hull = (w: number, h: number, l: number, y: number, color: string) => {
    const g = metreBox(w, h, l);
    const subdivided = new CylinderGeometry(1, 0.72, h, 24, 1).rotateY(Math.PI / 2);
    g.dispose();
    const p = subdivided.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      const k = Math.max(0, z);
      x = Math.sign(x) * Math.min(1, Math.abs(x) * 1.6) * (1 - k * k * 0.9);
      z = z < 0 ? -Math.min(1, -z * 1.7) : z;
      p.setXYZ(i, (x * w) / 2, p.getY(i) + k * k * k * 0.7 * (p.getY(i) > 0 ? 1 : 0.5), (z * l) / 2);
    }
    subdivided.computeVertexNormals();
    kit.geo('plain', color, subdivided, 0, y, 0);
  };
  hull(2.3, 1, 7.6, 0.25, c.hull);
  hull(2.36, 0.16, 7.75, 0.72, c.trim);
  hull(1.9, 0.06, 6.9, 0.8, '#b9a27c');
  kit.box('plain', c.cabin, 1.4, 1.5, 1.9, 0, 1.5, -0.7);
  kit.box('plain', c.trim, 1.65, 0.1, 2.3, 0, 2.3, -0.65);
  kit.box('glass', '#567a88', 1.2, 0.55, 0.05, 0, 1.8, 0.27);
  for (const s of [-1, 1]) kit.box('glass', '#567a88', 0.05, 0.5, 1.2, s * 0.71, 1.8, -0.7);
  kit.cyl('metal', '#e3e1d8', 0.035, 0.045, 2.6, 0, 3.4, -1.1, { seg: 6 });
  for (const s of [-1, 1]) kit.cyl('metal', '#e3e1d8', 0.02, 0.03, 3.6, s * 1.1, 2.4, -1.4, { seg: 5, rz: -s * 0.35 });
  for (let i = 0; i < 6; i++) { // squid lamps
    kit.geo('glow', '#fff4d6', new SphereGeometry(0.12, 8, 7), 0, 2.7, 0.9 - i * 0.8 + 0.6);
  }
  kit.cyl('metal', '#8f9693', 0.02, 0.02, 5, 0, 2.86, -0.5, { rx: Math.PI / 2, seg: 5 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) kit.geo('plain', '#e8743b', new SphereGeometry(0.17, 8, 7), s * 1.2, 0.45, -2.2 + i * 1.8);
  // Wheelhouse fittings: window surrounds, a door, a radar and a lamp
  for (const s of [-1, 1]) { kit.box('plain', c.trim, 1.3, 0.05, 0.04, 0, 1.8 + s * 0.3, 0.29); kit.box('plain', c.trim, 0.05, 0.62, 0.04, s * 0.63, 1.8, 0.29); for (const t of [-1, 1]) kit.box('plain', c.trim, 0.04, 0.045, 1.3, s * 0.73, 1.8 + t * 0.27, -0.7); }
  kit.box('plain', c.trim, 0.045, 0.6, 0.04, 0, 1.8, 0.3);
  kit.box('planks', '#9a7450', 0.62, 1.2, 0.04, 0.2, 1.42, -1.67); kit.cyl('metal', '#b49a58', 0.02, 0.02, 0.05, -0.02, 1.42, -1.7, { rx: Math.PI / 2 });
  kit.cyl('plain', '#eceae2', 0.24, 0.26, 0.14, 0.35, 2.52, -0.2, { seg: 20 }); kit.cyl('metal', '#c9ccc6', 0.04, 0.05, 0.12, 0.35, 2.4, -0.2);
  kit.cyl('metal', '#c9ccc6', 0.1, 0.07, 0.16, -0.4, 2.45, 0.3, { rx: Math.PI / 2, seg: 14 }); kit.cyl('glow', '#fff4d6', 0.09, 0.09, 0.012, -0.4, 2.45, 0.385, { rx: Math.PI / 2, seg: 14 });
  kit.cyl('metal', '#59605f', 0.05, 0.05, 0.9, 0.5, 2.7, -1.4, { seg: 10 });
  // Lifebuoy, old tyres over the side, and the boat's name
  for (let i = 0; i < 8; i++) kit.geo('plain', i % 2 ? '#e8743b' : '#f4f1e8', new TorusGeometry(0.2, 0.05, 8, 5, Math.PI / 4).rotateZ((i * Math.PI) / 4), -0.42, 1.35, -1.7);
  for (const s of [-1, 1]) for (const z of [-2.4, 0.3]) { kit.geo('plain', '#262728', new TorusGeometry(0.2, 0.08, 8, 18).rotateY(Math.PI / 2), s * 1.24, 0.42, z); kit.cyl('plain', '#c9b98e', 0.012, 0.012, 0.35, s * 1.2, 0.72, z, { seg: 5 }); }
  const name = registerSign(`boat${style % 3}`, signTexture(['第三 潮丸', '第八 海燕', '若 波'][style % 3], { bg: c.cabin, fg: '#26313a', w: 512, h: 128, size: 82 }));
  for (const s of [-1, 1]) signFace(kit, name, 1.1, 0.27, s * 0.708, 1.2, -0.7, (s * Math.PI) / 2);
  // Deck: hatch, rope, crates and a pile of net
  kit.box('planks', '#a98a62', 0.9, 0.16, 0.9, 0, 0.98, 1.4); for (const x of [-0.25, 0.25]) kit.box('metal', '#8f9693', 0.03, 0.03, 0.8, x, 1.07, 1.4);
  for (let i = 0; i < 5; i++) kit.geo('plain', '#c9b98e', new TorusGeometry(0.2 - i * 0.012, 0.022, 6, 20).rotateX(Math.PI / 2), 0.55, 0.88 + i * 0.036, 2.2);
  kit.box('plain', '#5f93a8', 0.62, 0.26, 0.42, -0.5, 1.0, -2.5, { ry: 0.1 }); kit.box('plain', '#eef1ee', 0.62, 0.26, 0.42, -0.48, 1.27, -2.5, { ry: 0.04 });
  kit.geo('stone', '#4f8a80', new SphereGeometry(0.5, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 0.8), 0.45, 0.84, -2.7);
  // Bow rail
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) kit.cyl('metal', '#d5d8d2', 0.014, 0.014, 0.5, s * (1 - i * 0.2), 1.05 + i * 0.1, 0.9 + i * 0.6, { seg: 7 }); kit.cyl('metal', '#d5d8d2', 0.014, 0.014, 2.0, s * 0.7, 1.45, 1.8, { seg: 7, rx: Math.PI / 2 - 0.165, ry: s * -0.32 }); }
  kit.build(group);
  return group;
}
