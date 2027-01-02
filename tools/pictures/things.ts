import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { along, blend, group, hue, leaf, lean, lite, mix, noise, ramp, rough, sheet, skin, step, turned } from './shapes';
import { box, put, wood } from './kit';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z), { sin, cos, PI, abs, pow, sqrt, max } = Math;
/** Half of a rounded outline: nought at both ends. */
const round = (t: number, a = 0.5, b = 0.5) => pow(max(0, sin(PI * t)), a) * (b === 0.5 ? 1 : pow(t, b - 0.5));
/** A fruit standing on its bottom. `dip` is how far the top goes in, and `lobes` how far it's from round. */
export function fruit(o: { r: number; h: number; dip: number; lobes: number; n: number; square?: number; paint: (t: number, a: number, p: Vector3) => Color; clearcoat?: number; roughness?: number; bump?: (a: number, t: number) => number }) {
  return sheet(200, 160, (u, v, out) => {
    const a = u * 2 * PI, f = v * PI, top = pow(max(0, (1 - cos(f)) / 2 * 0 + (v - 0.55) / 0.45), 2), low = pow(max(0, (0.25 - v) / 0.25), 2);
    const k = 1 + o.lobes * cos(a * o.n) * (0.25 + top) + (o.square ?? 0) * cos(a * 4) * 0.5 + noise(cos(a) * 1.3, sin(a) * 1.3, v * 2) * 0.025 + (o.bump?.(a, v) ?? 0), r = o.r * pow(max(0, sin(f)), v < 0.5 ? 0.5 : 0.7) * k;
    out.set(cos(a) * r, o.h * (0.5 - cos(f) / 2) - o.dip * pow(max(0, 1 - r / (o.r * 0.62)), 1.6) * (v > 0.5 ? 1 : 0) + o.dip * 0.35 * low * (1 - r / o.r), sin(a) * r);
  }, (u, v, p) => o.paint(v, u * 2 * PI, p), skin({ roughness: o.roughness ?? 0.32, clearcoat: o.clearcoat ?? 0.7, clearcoatRoughness: 0.16 }));
}
export const green = (t: number, s: number, dark = '#41642a', pale = '#86a64c') => blend(blend(hue(dark), pale, 0.35 + noise(t * 9, s * 5) * 0.35), '#b8cc7e', (1 - step(0, 0.14, abs(s))) * 0.5);

export function tomato() {
  const body = fruit({ r: 1, h: 1.5, dip: 0.26, lobes: 0.03, n: 5, paint: (t, a, p) => blend(blend(hue('#b01508'), '#cf2f14', 0.5 + rough(p.x * 1.4, p.y * 1.4, p.z) * 0.8), '#c98a2a', step(0.8, 1, t) * (0.5 + 0.35 * noise(a * 2, 3))), roughness: 0.27, clearcoat: 0.85 });
  const star = group(...[...Array(6)].map((_, i) => turned(leaf({ long: 0.78 + (i % 3) * 0.12, wide: 0.1, lift: 0.62, droop: 1.5 + (i % 2) * 0.35, fold: 0.5, ruffle: 0.05, shape: (t) => sin(PI * pow(t, 0.42)), paint: (t, s) => green(t, s) }), 0, i * 1.047 + (i % 2) * 0.16, 0)));
  const stem = along((t) => V(t * t * 0.2, t * 0.46, 0), (t) => 0.045 + 0.028 * step(0.7, 1, t) + 0.035 * (1 - step(0, 0.25, t)), (t, a) => green(t * 2, a / 3), skin({ roughness: 0.7 }), 20, 30);
  return group(body, turned(group(star, stem), 0, 0.3, 0.06, [0, 1.27, 0]));
}
export function persimmon() {
  const body = fruit({ r: 1.06, h: 1.3, dip: 0.16, lobes: 0, n: 4, square: 0.07, paint: (t, a, p) => blend(blend(hue('#c9480a'), '#e0761a', 0.5 + rough(p.x * 1.1, p.y * 1.6, p.z) * 0.9), '#8a4a1a', step(0.5, 0.62, rough(p.x * 9, p.y * 9, p.z * 9)) * 0.28), roughness: 0.36, clearcoat: 0.5 });
  const dry = (t: number, s: number) => blend(blend(hue('#7f8450'), '#a98d5c', 0.5 + noise(t * 6, s * 4) * 0.8), '#5e4428', step(0.72, 1, t) * 0.8);
  const cap = group(...[0, 1, 2, 3].map((i) => turned(leaf({ long: 0.66, wide: 0.37, lift: 0.16, droop: 0.34 + (i % 2) * 0.16, fold: -0.05, ruffle: 0.05, shape: (t) => pow(max(0, sin(PI * pow(t * 0.94 + 0.06, 0.62))), 0.6), paint: dry, gloss: 0.9 }), 0, i * PI / 2 + 0.5, 0)));
  const stub = along((t) => V(0, t * 0.24, 0), (t) => 0.085 - 0.02 * t + 0.05 * (1 - step(0, 0.3, t)), (t, a) => blend(hue('#6d5332'), '#3f2d1a', step(0.85, 1, t) + noise(a * 3, t * 5) * 0.3), skin({ roughness: 0.95 }), 20, 24);
  const top = along((t) => V(0, 0.24 + t * 0.002, 0), (t) => 0.065 * (1 - t), () => hue('#a58a5e'), skin({ roughness: 1 }), 20, 4);
  return group(body, turned(group(cap, stub, top), 0, 0, 0, [0, 1.29, 0]));
}
export function aubergine() {
  const line = (t: number) => V(mix(-1.5, 1.3, t), 0.5 + 0.12 * sin(t * PI), 0.4 * sin(t * PI * 0.95) - 0.1), thick = (t: number) => 0.62 * pow(max(0, sin(PI * pow(t, 0.8))), 0.5) * mix(1.04, 0.72, step(0.25, 0.9, t)) + 0.0001;
  const body = along(line, thick, (t, _a, p) => blend(blend(hue('#190a22'), '#341640', 0.5 + rough(p.x * 1.2, p.y * 2, p.z * 2) * 0.7), '#a58aa8', step(0.8, 0.9, t) * 0.6), skin({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }), 120, 200);
  // The cap sits over the end like a hat, and comes down in points
  const edge = (a: number) => 0.9 - 0.2 * pow(0.5 + 0.5 * cos(a * 5 + 0.6), 1.5) * (1 + 0.35 * sin(a * 2)), on = (u: number, v: number) => mix(0.995, edge(u * 2 * PI), v);
  const d = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0);
  const cap = sheet(200, 60, (u, v, out) => { const t = on(u, v), a = u * 2 * PI, k = thick(t) * 1.02 + 0.035 * step(1, 0.7, v) + 0.02 * step(0.9, 1, v) * (1 + sin(a * 5)); d.copy(line(Math.min(1, t + 0.005))).sub(line(t - 0.005)).normalize(); side.set(0, 0, 1).addScaledVector(d, -d.z).normalize(); up.crossVectors(side, d); out.copy(line(t)).addScaledVector(up, cos(a) * k).addScaledVector(side, sin(a) * k); },
    (u, v) => blend(blend(hue('#4c5a30'), '#7c8a4c', 0.45 + noise(u * 26, v * 3) * 0.6), '#43283f', step(0.45, 1, v) * 0.6), skin({ roughness: 0.55 }));
  const end = line(0.985), stem = along((t) => end.clone().add(V(t * 0.58, t * t * 0.1, t * 0.1)), (t) => mix(0.17, 0.085, step(0, 0.45, t)) + 0.03 * step(0.8, 1, t), (t, a) => blend(green(t * 2, a / 4, '#45542e', '#7b8b4e'), '#3d2a3a', 0.2), skin({ roughness: 0.6 }), 24, 30);
  const lid = along((t) => end.clone().add(V(0.58 + t * 0.004, 0.1, 0.1)), (t) => 0.113 * (1 - t), () => hue('#a9a36c'), skin({ roughness: 0.9 }), 24, 4);
  return turned(group(body, cap, stem, lid), 0, 0.5, 0);
}
export function daikon() {
  const line = (t: number) => V(mix(-2.0, 1.5, t), 0.5 - 0.06 * sin(t * 4), 0.16 * sin(t * 3.4)), rings = (t: number, a: number) => step(0.42, 0.7, noise(t * 46, a * 0.7 + sin(t * 30)));
  const body = along(line, (t, a) => (0.52 * pow(step(-0.08, 0.5, t), 0.9) * (1 - pow(step(0.86, 1.06, t), 2)) + 0.004) * (1 + 0.03 * noise(t * 5, a)) - 0.006 * rings(t, a), (t, a) => blend(blend(blend(hue('#f6f3e6'), '#d8d0b4', rings(t, a) * 0.55 + step(0.25, 0, t) * 0.3), '#a9bf6c', step(0.62, 0.95, t + noise(a * 1.4, 2) * 0.05) * 0.8), '#7f9a4a', step(0.9, 1, t) * 0.6), skin({ roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 120, 260);
  const tops = group();
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.06 + (i % 4) * 0.055, long = 0.62 + (i % 3) * 0.17, d = V(1, 0.25 + 0.5 * cos(a), 0.55 * sin(a));
    tops.add(along((t) => V(1.4, 0.52, -0.04).add(V(0, cos(a) * r, sin(a) * r)).addScaledVector(d, t * long).add(V(0, t * t * 0.12, 0)), (t) => mix(0.085, 0.05, t), (t, s) => blend(green(t * 3, s / 3, '#6f9440', '#b5cf7c'), '#f0efd0', step(0.35, 0, t) * 0.5), skin({ roughness: 0.5 }), 14, 20));
    const at = V(1.4, 0.52, -0.04).add(V(0, cos(a) * r, sin(a) * r)).addScaledVector(d, long * 0.97).add(V(0, 0.11, 0));
    const l = leaf({ long: 0.62, wide: 0.17, lift: 0.5 * cos(a) + 0.3, droop: 0.7, fold: 0.3, ruffle: 0.12, shape: (t) => sin(PI * pow(t, 0.6)) * (0.72 + 0.28 * sin(t * 34)), paint: (t, s) => green(t, s, '#3d6b28', '#7ba548') }); l.position.copy(at); l.rotation.y = -Math.atan2(d.z, d.x) * 1.3; tops.add(l);
  }
  return turned(group(body, tops), 0, 0.55, 0);
}
export function mushroom() {
  const one = () => {
    const crack = (x: number, z: number) => { const q = abs(noise(x * 3.1, z * 3.1)), w = abs(noise(x * 5.3 + 4, z * 5.3)); return step(0.11, 0.0, Math.min(q, w * 1.25)); };
    const cap = sheet(190, 120, (u, v, out) => { const a = u * 2 * PI, k = 1 + 0.05 * noise(cos(a) * 1.6, sin(a) * 1.6), f = v * 0.68 * PI, r = (v < 0.82 ? sin(f * 0.8) * 1.02 : mix(sin(0.82 * 0.68 * PI * 0.8) * 1.02, 0.9, (v - 0.82) / 0.18)) * k; out.set(cos(a) * r, 0.58 * cos(f * 0.84) + 0.1 - (v > 0.82 ? (v - 0.82) * 0.25 : 0), sin(a) * r); out.y -= crack(out.x, out.z) * 0.016 * step(0.15, 0.6, v); },
      (u, v, p) => { const c = crack(p.x, p.z) * step(0.1, 0.5, v); return blend(blend(blend(hue('#4e2d17'), '#8a5a30', 0.45 + rough(p.x * 2, p.z * 2) * 0.8 + step(0.45, 0.9, v) * 0.25), '#ddc39a', c * 0.85), '#e6d3b0', step(0.9, 1, v) * 0.7); }, skin({ roughness: 0.66, sheen: 0.4, sheenRoughness: 0.5, sheenColor: hue('#c89a6a') }));
    const gills = sheet(360, 20, (u, v, out) => { const a = u * 2 * PI, r = mix(0.2, 0.9, v); out.set(cos(a) * r, 0.02 + 0.1 * (1 - v) + 0.02 * cos(a * 90), sin(a) * r); }, (u) => blend(hue('#f3e6c8'), '#b9a078', 0.5 + 0.5 * cos(u * 2 * PI * 90 + PI)), skin({ roughness: 0.9 }));
    const stem = along((t) => V(0.1 * t * t, mix(-0.86, 0.14, t), 0), (t, a) => (0.2 + 0.05 * step(0.35, 0, t) + 0.05 * step(0.8, 1, t)) * (1 + 0.05 * noise(a * 2, t * 4)), (t, a) => blend(blend(hue('#ecdcb8'), '#b89768', 0.3 + noise(a * 5, t * 2.4) * 0.8), '#7a5836', step(0.16, 0, t) * 0.8), skin({ roughness: 0.9 }), 60, 50);
    return group(cap, gills, stem);
  };
  return group(turned(one(), 0, 0.4, 0.14, [-0.42, 0.88, -0.25]), turned(one(), -1.42, 0.5, 0.35, [1.0, 0.72, 0.66], 0.78));
}
export function tyre(winter = false) {
  const rubber = skin({ roughness: 0.88 }), R = 1.25, W = 0.46, g = new Group();
  g.add(sheet(200, 60, (u, v, out) => { const a = u * 2 * PI, f = v * 2 * PI, x = cos(f), y = sin(f), r = R - 0.3 + 0.3 * Math.sign(x) * pow(abs(x), 0.55) * (x > 0 ? 1 : 0.9); out.set(cos(a) * r, sin(a) * r, W * Math.sign(y) * pow(abs(y), 0.7)); }, (u, v, p) => blend(hue('#2b2826'), '#6a5d50', 0.3 + rough(p.x * 4, p.y * 4, p.z * 4) * 0.5), rubber));
  const lug = new MeshStandardMaterial({ color: '#37332f', roughness: 0.9 });
  if (winter) { // closer, squarer blocks, cut across with fine slits
    const slit = new MeshStandardMaterial({ color: '#131110', roughness: 1 });
    for (let i = 0; i < 44; i++) for (let j = 0; j < 4; j++) { const a = ((i + (j % 2) * 0.5) / 44) * 2 * PI, h = new Group(), b = new Mesh(new RoundedBoxGeometry(0.155, 0.08, 0.2, 2, 0.02), lug); b.position.set(0, R + 0.015 - (j % 3 ? 0 : 0.04), (j - 1.5) * 0.235); b.castShadow = b.receiveShadow = true; h.add(b); for (const q of [-0.04, 0.04]) { const c = new Mesh(new RoundedBoxGeometry(0.012, 0.085, 0.19, 1, 0.004), slit); c.position.copy(b.position); c.position.x = q; c.position.y += 0.003; h.add(c); } h.rotation.z = a; g.add(h); }
  } else for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const a = ((i + (s > 0 ? 0.5 : 0)) / 26) * 2 * PI, h = new Group(), b = new Mesh(new RoundedBoxGeometry(0.15, 0.13, W * 1.04, 3, 0.025), lug), c = new Mesh(new RoundedBoxGeometry(0.15, 0.3, 0.1, 3, 0.03), lug); b.position.set(0, R + 0.03, s * W * 0.5); b.rotation.y = s * 0.5; c.position.set(-s * 0.02, R - 0.11, s * W * 1.0); for (const m of [b, c]) m.castShadow = m.receiveShadow = true; h.add(b, c); h.rotation.z = a; g.add(h); }
  const steel = skin({ roughness: 0.38, metalness: 0.5 }), dish = (t: number) => t < 0.3 ? 0.16 : t < 0.55 ? mix(0.16, 0.02, step(0.3, 0.55, t)) : t < 0.88 ? mix(0.02, 0.1, (t - 0.55) / 0.33) : mix(0.1, 0.36, step(0.88, 1, t));
  g.add(sheet(200, 90, (u, v, out) => { const a = u * 2 * PI, r = 0.8 * v; out.set(cos(a) * r, sin(a) * r, dish(v)); }, (u, v, p) => { const a = u * 2 * PI, hole = [...Array(8)].some((_, k) => { const q = (k / 8) * 2 * PI; return Math.hypot(p.x - cos(q) * 0.56, p.y - sin(q) * 0.56) < 0.072; }); return hole ? hue('#0b0a09') : blend(blend(hue('#e9e4d6'), '#b9b09c', 0.3 + rough(p.x * 3, p.y * 3) * 0.6), '#8a4a22', step(0.3, 0.55, rough(p.x * 5 + 3, p.y * 5)) * 0.75 * step(0.3, 0.9, v + noise(a * 2, 1) * 0.3)); }, steel));
  const nut = new MeshStandardMaterial({ color: '#8b8a86', metalness: 0.8, roughness: 0.35 });
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.4, m = new Mesh(new CylinderGeometry(0.052, 0.052, 0.09, 6).rotateX(PI / 2), nut); m.position.set(cos(a) * 0.28, sin(a) * 0.28, 0.16); m.castShadow = true; g.add(m); }
  const cap = new Mesh(new SphereGeometry(0.15, 30, 14).scale(1, 1, 0.6), new MeshStandardMaterial({ color: '#77756f', metalness: 0.7, roughness: 0.4 })); cap.position.z = 0.16; cap.castShadow = true; g.add(cap);
  const o = new Group(); g.position.y = R + 0.09; o.add(g); return turned(o, 0, 0.62, 0);
}
/** Words to be painted on, as how much ink there is at a place from 0 to 1 each way. */
function ink(wide: number, high: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = wide; c.height = high; const g = c.getContext('2d')!; draw(g); const d = g.getImageData(0, 0, wide, high).data;
  return (x: number, y: number) => (x < 0 || y < 0 || x >= 1 || y >= 1 ? 0 : d[(Math.floor(y * high) * wide + Math.floor(x * wide)) * 4 + 3] / 255);
}
const JP = "'Noto Serif CJK JP', 'Noto Serif JP', 'Noto Sans CJK JP', serif";
export function rice() {
  const word = ink(300, 420, (g) => { g.textAlign = 'center'; g.font = `700 150px ${JP}`; g.fillText('新', 150, 150); g.fillText('米', 150, 300); g.font = `700 40px ${JP}`; g.fillText('潮見島産 10kg', 150, 385); g.lineWidth = 7; g.strokeRect(8, 8, 284, 404); });
  const H = 2.1, sack = lean(42, 30, () => sheet(420, 360, (u, v, o) => {
    const A = u * 2 * PI, e = 0.42, a = Math.atan2(Math.sign(sin(A)) * pow(abs(sin(A)), 1 / e), Math.sign(cos(A)) * pow(abs(cos(A)), 1 / e)), c = cos(a), q = sin(a), neck = step(0.8, 0.9, v), fat = pow(step(-0.1, 0.13, v), 0.45) * (1 - 0.1 * v), w = mix(0.72 * fat, 0.17, neck), t = mix(0.44 * fat, 0.13, neck), flare = step(0.9, 1, v) * 0.34;
    const pleat = neck * 0.035 * sin(A * 17), crease = 0.05 * rough(c * 1.6, v * 4.5, q * 1.6) * (1 - neck) + 0.02 * noise(c * 4, v * 11, q * 4) + step(0.58, 0.84, v) * (1 - neck) * 0.045 * sin(A * 13 + sin(A * 3) * 2);
    const base = step(0, 0.03, v); o.set(Math.sign(c) * pow(abs(c), e + neck * 0.58) * (w + flare + pleat + crease) * base, v * H - 0.07 * step(0.94, 1, v) * (1 + sin(a * 5)), Math.sign(q) * pow(abs(q), e + neck * 0.58) * (t + flare * 0.5 + pleat + crease) * base);
  }, (_u, v, p) => { const k = p.z > 0 ? word(p.x / 1.02 + 0.5, 1 - (p.y - 0.28) / 1.18) : 0, paper = blend(blend(hue('#a97d4c'), '#c79c68', 0.5 + rough(p.x * 2, p.y * 2, p.z * 2) * 0.7), '#8d6237', step(0.25, 0.6, noise(p.x * 30, p.y * 5, p.z * 30)) * 0.25); return blend(paper, '#9a2216', k * (0.82 + 0.15 * noise(p.x * 20, p.y * 20)) * step(0.8, 0.74, v)); }, skin({ roughness: 0.82 })));
  const cord = group(...[0, 1, 2].map((i) => along((t) => V(cos(t * 2 * PI) * 0.205, H * 0.885 + i * 0.045, sin(t * 2 * PI) * 0.165), () => 0.026, (t, a) => blend(hue('#8f1f16'), '#c94a36', 0.5 + 0.5 * sin(t * 150 + a)), skin({ roughness: 0.85 }), 12, 120)));
  const ends = group(...[-1, 1].map((s) => along((t) => V(0.02 + s * t * 0.2, H * 0.9 - t * t * 0.34, 0.18 + 0.12 * sin(t * 2)), () => 0.026, (t, a) => blend(hue('#8f1f16'), '#c94a36', 0.5 + 0.5 * sin(t * 40 + a)), skin({ roughness: 0.85 }), 12, 30)));
  return turned(group(sack, cord, ends), 0, 0.38, 0);
}
/** A tin of it, with the lid on or off. */
export const tin = (c: string, lid: boolean) => {
    const steel = skin({ roughness: 0.28, metalness: 0.85 }), R = 0.62, H = 1.16, run = (a: number) => lid ? 0 : 0.1 + 0.34 * pow(max(0, noise(a * 2.6, 4)), 0.8) + 0.05 * noise(a * 7, 1);
    const wall = lean(18, 12, () => sheet(240, 200, (u, v, o) => { const a = u * 2 * PI, y = v * H, rim = 0.03 * (step(0.035, 0.02, v) + step(0.955, 0.97, v)), wet = a > 0.4 && a < 2.9 ? step(0, 0.03, run(a) - (1 - v)) * 0.016 : 0; o.set(cos(a) * (R + rim + wet), y, sin(a) * (R + rim + wet)); },
      (u, v, p) => { const a = u * 2 * PI, wet = a > 0.4 && a < 2.9 && run(a) > 1 - v; if (wet) return hue(c); if (v < 0.045 || v > 0.945) return blend(hue('#9b968b'), '#6d675d', 0.5 + rough(p.x * 6, p.y * 20) * 0.6); const band = v > 0.24 && v < 0.62; return blend(blend(hue(band ? c : '#e6dcc2'), '#8a7a5c', 0.12 + step(0.25, 0.55, rough(p.x * 4, p.y * 4, p.z * 4)) * 0.35), '#5d3a20', step(0.45, 0.62, rough(p.x * 7 + 2, p.y * 7, p.z * 7)) * 0.5); }, skin({ roughness: 0.42, metalness: 0.12, clearcoat: 0.25 })));
    const top = lean(18, 5, () => sheet(160, 50, (u, v, o) => { const a = u * 2 * PI, r = v * (R + 0.01); o.set(cos(a) * r, lid ? H - 0.035 + 0.05 * step(0.8, 0.86, v) * step(1, 0.94, v) : H - 0.12 + 0.006 * sin(r * 30 + cos(a) * 3) * (1 - v), sin(a) * r); }, (_u, v, p) => lid ? blend(hue('#a8a398'), '#6f695f', 0.45 + rough(p.x * 5, p.z * 5) * 0.8) : blend(hue(c), '#ffffff', 0.06 * (1 - v)), lid ? steel : skin({ roughness: 0.14, clearcoat: 1 })));
    const wire = lean(4, 12, () => along((t) => { const a = t * PI; return V(cos(a) * (R + 0.05), H * 0.84 - sin(a) * 0.52, sin(a) * 0.42 + 0.32 * sin(a)); }, () => 0.017, () => hue('#8d8980'), steel, 12, 80));
    return group(wall, top, wire);
  };
export function paint() {
  const hairs = lean(10, 4, () => sheet(160, 60, (u, v, o) => { const a = u * 2 * PI, c = cos(a), q = sin(a), k = 1 + 0.1 * v; o.set(Math.sign(c) * pow(abs(c), 0.4) * 0.2 * k, -v * (0.52 + 0.04 * noise(a * 9, 2)), Math.sign(q) * pow(abs(q), 0.5) * mix(0.075, 0.03, step(0.5, 1, v))); }, (u, v) => blend(blend(hue('#d9c08a'), '#8a6a3c', 0.5 + noise(u * 90, v * 2) * 0.8), '#2f6c8c', step(0.35, 0.5, v + noise(u * 14, 1) * 0.1)), skin({ roughness: 0.6 })));
  const ferrule = new Mesh(lite.on ? new BoxGeometry(0.43, 0.24, 0.17) : new RoundedBoxGeometry(0.43, 0.24, 0.17, 3, 0.02), new MeshStandardMaterial({ color: '#b8b2a4', metalness: 0.85, roughness: 0.3 })); ferrule.position.y = 0.1; ferrule.castShadow = true;
  const grip = lean(7, 9, () => along((t) => V(0, 0.2 + t * 0.95, 0), (t, a) => (0.19 * step(0.5, 0, t) + 0.07 + 0.045 * sin(t * PI) * step(0.3, 0.7, t)) * step(1.03, 0.94, t) * (1 - 0.45 * abs(sin(a))), (t, a) => blend(hue('#a05a2a'), '#6f3a1a', 0.5 + noise(a, t * 3, 1) * 0.5), skin({ roughness: 0.35, clearcoat: 0.6 }), 40, 60));
  const brush = group(hairs, ferrule, grip), held = new Group(); held.add(brush); brush.rotation.set(-PI / 2 - 0.03, 0, 0); held.rotation.y = -PI / 2 + 0.1; held.position.set(0.3, 0.34, 0.66);
  // Two tins and a brush, in a low crate to keep them upright
  const pine = wood('#d8b27c', '#7a5128'), crate = [-1, 1].flatMap((s) => [put(box(2.95, 0.3, 0.06, pine), 0, 0.3, s * 0.97), put(box(0.06, 0.3, 1.9, pine), s * 1.45, 0.3, 0), put(box(0.24, 0.14, 1.9, pine), s * 1.05, 0.07, 0)]);
  return turned(group(turned(tin('#2f6c8c', true), 0, 0.15, 0, [0.72, 0.21, -0.24]), turned(tin('#b2452f', true), 0, -0.5, 0, [-0.72, 0.21, -0.24]), held, put(box(2.9, 0.07, 1.9, pine), 0, 0.17, 0), ...crate), 0, 0.35, 0);
}

