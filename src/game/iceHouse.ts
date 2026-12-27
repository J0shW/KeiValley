import { SphereGeometry } from 'three';
import { seeded } from '../core/math';
import { signFace } from '../world/Buildings';
import type { Kit } from '../world/Kit';
import { registerSign } from '../world/materials';
import { signTexture } from '../world/textures';

/**
 * A himuro: thick stone sunk in the ground, a deep thatched roof, and last winter's snow still
 * inside it, packed in straw. The front is +z.
 */
export function iceHouse(kit: Kit) {
  const r = seeded(63), W = 4.4, D = 3.6, H = 1.75, stone = ['#8d8a80', '#7f7d75', '#9a968a', '#86847a'];
  // Rough courses, with a doorway left in the front
  for (let row = 0; row < 4; row++) {
    const y = -0.18 + row * 0.5, h = 0.49;
    for (const [len, x, z, ry] of [[W, 0, -D / 2, 0], [D, -W / 2, 0, Math.PI / 2], [D, W / 2, 0, Math.PI / 2]]) {
      let at = -len / 2;
      while (at < len / 2 - 0.05) { const w = Math.min(0.55 + r() * 0.5, len / 2 - at), m = at + w / 2; kit.box('stone', stone[Math.floor(r() * 4)], w - 0.02, h, 0.44 + r() * 0.07, x + Math.cos(ry) * m, y, z - Math.sin(ry) * m, { ry }); at += w; }
    }
    for (const s of [-1, 1]) for (const k of [0, 1]) kit.box('stone', stone[Math.floor(r() * 4)], 0.77, h, 0.44 + r() * 0.07, s * (0.98 + k * 0.79), y, D / 2);
  }
  kit.solid(W + 0.4, H + 0.6, 0.5, 0, 0.7, -D / 2); kit.solid(0.5, H + 0.6, D, -W / 2, 0.7, 0); kit.solid(0.5, H + 0.6, D, W / 2, 0.7, 0); kit.solid(W + 0.4, H + 0.6, 0.5, 0, 0.7, D / 2);
  kit.box('timber', '#4f4033', 1.7, 0.16, 0.6, 0, H - 0.02, D / 2);
  // One door shut, one pulled back, and cold dark straw behind
  kit.box('plain', '#1b2226', 1.2, 1.7, 0.05, 0, 0.8, D / 2 - 0.12);
  kit.box('planks', '#6d5741', 0.62, 1.66, 0.06, -0.3, 0.8, D / 2 + 0.06); kit.box('planks', '#67523d', 0.62, 1.66, 0.06, 0.82, 0.8, D / 2 + 0.26);
  for (const y of [0.35, 1.25]) { kit.box('metal', '#3c3a38', 0.56, 0.06, 0.02, -0.3, y, D / 2 + 0.1); kit.box('metal', '#3c3a38', 0.56, 0.06, 0.02, 0.82, y, D / 2 + 0.3); }
  for (let i = 0; i < 3; i++) kit.box('plain', ['#dfeff4', '#cfe5ee', '#e8f4f7'][i], 0.5, 0.28, 0.12, 0.3, 0.16 + i * 0.3, D / 2 - 0.06);
  // Thatch, almost to the ground at the back
  const rise = 1.9, eave = 0.75, half = W / 2 + eave, slope = Math.hypot(half, rise), a = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    kit.box('thatch', '#a08d63', slope + 0.1, 0.4, D + 1.7, s * half / 2, H + 0.1 + rise / 2, 0.2, { rz: -s * a, solid: true });
    kit.box('thatch', '#8a7852', 0.2, 0.42, D + 1.74, s * (half - 0.04), H + 0.06, 0.2, { rz: -s * a });
  }
  kit.cyl('thatch', '#7d6c49', 0.24, 0.24, D + 1.8, 0, H + rise + 0.24, 0.2, { rx: Math.PI / 2, seg: 10 });
  for (let i = 0; i < 5; i++) kit.box('timber', '#5a4938', 0.95, 0.08, 0.08, 0, H + rise + 0.42, -1.7 + i * 0.95, { ry: 0.25 * (i % 2 ? 1 : -1) });
  for (const z of [D / 2 + 0.25, -D / 2 + 0.1]) for (let i = 0; i < 6; i++) { const y = i * 0.3, w = (1 - y / rise) * W; kit.box('planks', i % 2 ? '#6b5a47' : '#625240', w, 0.3, 0.08, 0, H + 0.1 + y, z); }
  // The name over the door, and the flag that means there is some
  signFace(kit, registerSign('himuro', signTexture('氷室', { bg: '#5c4836', fg: '#f3ead2', w: 384, h: 160, size: 118 })), 1.15, 0.48, 0, H + 0.42, D / 2 + 0.31);
  const flag = registerSign('ice', signTexture('氷', { bg: '#f7fbfb', fg: '#d5402f', border: '#3a86b8', w: 256, h: 320, size: 190 }));
  kit.cyl('timber', '#7a6248', 0.035, 0.045, 3, 2.7, 1.5, 3.4, { thin: true }); kit.cyl('timber', '#7a6248', 0.018, 0.018, 0.8, 2.98, 2.86, 3.4, { rz: Math.PI / 2, seg: 6 });
  for (const s of [0, Math.PI]) signFace(kit, flag, 0.6, 0.76, 3.02, 2.44, 3.4 + (s ? -0.006 : 0.006), s);
  // Sawdust, straw, saws and tongs
  kit.fine(() => {
    for (let i = 0; i < 4; i++) kit.cyl('thatch', ['#c9b071', '#bda364'][i % 2], 0.2, 0.2, 0.9, -1.75 + (i % 2) * 0.44 + (i > 2 ? 0.2 : 0), 0.2 + Math.floor(i / 2) * 0.36, D / 2 + 0.75, { rz: Math.PI / 2, ry: Math.PI / 2 });
    kit.geo('thatch', '#cdb57a', new SphereGeometry(0.55, 12, 7).scale(1.3, 0.3, 1), 1.75, 0, D / 2 + 0.9);
    kit.box('metal', '#8b9092', 0.05, 1.05, 0.012, 1.5, 0.85, D / 2 + 0.29, { rz: 0.08 }); kit.box('timber', '#8a6a48', 0.3, 0.05, 0.04, 1.54, 1.4, D / 2 + 0.29, { rz: 0.08 });
    for (const s of [-1, 1]) kit.box('metal', '#4c4a48', 0.02, 0.44, 0.02, 1.95 + s * 0.07, 1.15, D / 2 + 0.28, { rz: s * 0.3 });
    // The day's orders, chalked up
    kit.box('plain', '#2f3d38', 0.7, 0.5, 0.03, -1.55, 1.25, D / 2 + 0.27); for (let i = 0; i < 3; i++) kit.box('plain', '#e9ebe2', 0.34 + (i % 2) * 0.12, 0.025, 0.006, -1.6, 1.38 - i * 0.12, D / 2 + 0.29);
  });
}
