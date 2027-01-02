import { PlaneGeometry } from 'three';
import { PI, V, abs, all, box, cos, drawn, many, mesh, plain, pow, put, sign, sin, some, twine, wood, JP } from './kit';
import { blend, hue, lean, noise, sheet, skin, step } from './shapes';
import { photo } from './studio';

/** What crops and fish are packed in. Sizes are in metres, drawn five times over, with the rim at the top and the middle at nought. */
const BIG = 5;
const size = (w: number, h: number, d: number) => [w * BIG, h * BIG, d * BIG];

/** Two boards a side and a post at every corner, with a slot each end for your hands. */
export function crate() {
  const [w, h, d] = size(0.6, 0.3, 0.42), a = wood('#dcb684', '#7a5128'), b = wood('#cda26a', '#6c4420'), t = 0.09, deep = h / 2 - 0.06, g = all(put(box(w - 0.2, 0.08, d - 0.2, b), 0, -h / 2 + 0.06, 0));
  for (const s of [-1, 1]) for (const i of [0, 1]) { const y = -h / 2 + 0.03 + (i + 0.5) * (h / 2 - 0.015); g.add(put(box(w - 0.1, deep, t, i ? a : b), 0, y, s * (d / 2 - t)), put(box(t, deep, d - 0.24, i ? b : a), s * (w / 2 - t), y, 0)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(put(box(0.3, h, 0.05, a), x * (w / 2 - 0.15), 0, z * (d / 2 - 0.025)), put(box(0.16, h - 0.04, 0.16, b), x * (w / 2 - 0.22), 0, z * (d / 2 - 0.22)));
  for (const s of [-1, 1]) g.add(put(box(0.02, 0.13, 0.5, plain('#2a1a0e', 1)), s * (w / 2 - t / 2 + 0.004), h / 4 + 0.06, 0));
  return g;
}
/** Split bamboo, over and under, with a bound rim. */
export function basket() {
  const [w, h, d] = size(0.5, 0.26, 0.38), at = (u: number, v: number, k = 1) => { const a = u * 2 * PI, c = cos(a), s = sin(a), e = 0.42, out = (0.9 + 0.1 * v) * k; return V(sign(c) * pow(abs(c), e) * (w / 2 - 0.08) * out, (v - 0.5) * (h - 0.08), sign(s) * pow(abs(s), e) * (d / 2 - 0.08) * out); };
  const weave = (u: number, v: number) => { const x = u * 44, y = v * 9, over = (Math.floor(x) + Math.floor(y)) % 2, p = x % 1, q = y % 1, edge = over ? step(0, 0.2, Math.min(q, 1 - q)) : step(0, 0.25, Math.min(p, 1 - p)), round = over ? sin(p * PI) : sin(q * PI); return blend(blend(hue('#b98d50'), '#dcb87c', 0.3 + 0.5 * noise(Math.floor(over ? y : x) * 3.1, (over ? u : v) * 9) + 0.25 * over), '#63401f', 1 - edge * (0.45 + 0.55 * round)); };
  const hoop = (v: number, r: number, k: number) => twine([...Array(28)].map((_, i) => at(i / 28, v, k).toArray() as [number, number, number]), r, '#a87c42', true);
  return all(lean(28, 2, () => sheet(440, 320, (u, v, o) => o.copy(at(u, v)), weave, skin({ roughness: 0.8 }))), put(box(w * 0.7, 0.04, d * 0.66, plain('#8f6b38', 0.9)), 0, -h / 2 + 0.04, 0), hoop(1, 0.065, 1), hoop(0.04, 0.05, 1.01));
}
/** Whatever's further down, in one flat colour, cut to go inside a basket. */
export const bed = () => all(lean(20, 1, () => sheet(40, 4, (u, v, o) => { const a = u * 2 * PI, c = cos(a), s = sin(a); o.set(sign(c) * pow(abs(c), 0.42) * v * BIG * 0.5, 0, sign(s) * pow(abs(s), 0.42) * v * BIG * 0.5); }, () => hue('#ffffff'))));
/** White foam, half full of crushed ice. */
const foam = (x: number, y: number, z: number, lumps: number) => () => {
  const [w, h, d] = size(x, y, z), white = plain('#eef2f0', 0.9), t = 0.15, top = h / 2 - 0.42, g = all(put(box(w, 0.15, d, white), 0, -h / 2 + 0.075, 0));
  for (const s of [-1, 1]) g.add(put(box(w, h, t, white, 0.05), 0, 0, s * (d / 2 - t / 2)), put(box(t, h - 0.01, d - t, white, 0.05), s * (w / 2 - t / 2), 0, 0), put(box(w * 0.995, 0.09, 0.01, plain('#3f7fae', 0.8)), 0, -h / 2 + 0.3, s * (d / 2 + 0.003)));
  g.add(lean(16, 10, () => sheet(300, 200, (u, v, o) => { const px = (u - 0.5) * (w - t), pz = (v - 0.5) * (d - t); o.set(px, top + 0.13 * noise(px * 3, pz * 3), pz); }, (_u, _v, p) => { const k = Math.min(abs(noise(p.x * 9, p.z * 9)), abs(noise(p.x * 9 + 7, p.z * 9))); return blend(blend(hue('#c9dde6'), '#fbfeff', 0.5 + noise(p.x * 14, p.z * 14)), '#8fb2c2', step(0.1, 0, k) * 0.55); }, skin({ roughness: 0.4 }))));
  g.add(many(lumps, (i) => put(box(0.17, 0.15, 0.16, plain(i % 2 ? '#f6fcfe' : '#dcebf2', 0.3)), (some(i) - 0.5) * (w - 0.7), top + 0.08, (some(i, 2) - 0.5) * (d - 0.5), some(i, 3) * 3, some(i, 4) * 3, 0)));
  return g;
};
export const fishbox = foam(0.66, 0.26, 0.42, 22), tunabox = foam(1.34, 0.36, 0.52, 44);

/** The slip pasted on the side, with the same picture on it as the menus have. */
export const slip = (jp: string, c: string, kind?: string) => () => {
  const m = drawn(300, 160, (g) => {
    g.fillStyle = '#f4ead2'; g.fillRect(0, 0, 300, 160); g.fillStyle = c; g.fillRect(0, 0, 300, 15); g.fillRect(0, 145, 300, 15); if (kind) g.drawImage(photo(kind), 4, 14, 132, 132);
    const wide = kind ? 160 : 270, big = Math.min(84, wide / jp.length); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${big}px ${JP}`; g.fillText(jp, kind ? 212 : 150, 84);
  });
  return all(mesh(new PlaneGeometry(0.225 * BIG, 0.12 * BIG), m));
};
