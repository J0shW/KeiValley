import { Color, Group, InstancedMesh, ConeGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { along, blend, group, hue, leaf, lite, mix, noise, ramp, rough, sheet, skin, step, turned } from './shapes';
import { PI, V, abs, all, ball, box, cos, cut, cyl, drawn, glass, lathe, many, max, min, plain, pow, put, sign, sin, some, sqrt, tied, tube, twine, wood } from './kit';
import { fruit, green } from './things';

const lie = (o: Group | Mesh, turn: number, x = 0, y = 0, z = 0, tilt = 0) => put(o, x, y, z, tilt, turn, 0);

export function cucumbers() {
  const one = (k: number) => {
    const line = (t: number) => V(mix(-1.9, 1.9, t), 0.38, (0.3 + k * 0.1) * sin(t * PI)), fat = (t: number) => 0.38 * pow(max(0, sin(PI * mix(0.03, 0.97, t))), 0.32) * mix(0.94, 1.03, sin(t * PI));
    const bump = (t: number, a: number) => pow(max(0, sin(t * 62 + k + sin(a * 3) * 2)) * max(0, sin(a * 7 + t * 24)), 3);
    return group(along(line, (t, a) => fat(t) * (1 + 0.1 * bump(t, a) + 0.022 * cos(a * 7)), (t, a, p) => blend(blend(blend(hue('#1f4a1a'), '#3f7a2c', 0.45 + 0.4 * cos(a * 7) + rough(p.x * 2, p.z * 3, p.y * 3) * 0.5), '#a9c47c', step(0.86, 1, t) * 0.75 * (0.6 + 0.4 * cos(a * 7)) + bump(t, a) * 0.45), '#6f6a3a', step(0.03, 0, t) * 0.6), skin({ roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3 }), 160, 320),
      along((t) => line(0.004).add(V(-t * 0.3, 0.03 * t, 0)), (t) => 0.09 - 0.03 * t, (t, a) => green(t * 3, a / 3), skin({ roughness: 0.8 }), 16, 12));
  };
  return group(lie(one(0), 0.62, -0.1, 0, -0.35), lie(one(1), 0.3, 0.15, 0.1, 0.55));
}
export function carrots() {
  const one = (k: number) => {
    const line = (t: number) => V(mix(-1.9, 0.95, t), 0.4 - 0.1 * (1 - t), 0.1 * sin(t * 4 + k));
    const ringed = (t: number, a: number) => step(0.3, 0.65, noise(t * 40, a * 0.8 + k * 7));
    const body = along(line, (t, a) => (0.44 * pow(step(-0.1, 1.05, t), 0.62) * sqrt(max(0, 1 - pow(step(0.88, 1.03, t), 2))) + 0.004) * (1 + 0.03 * noise(t * 7, a)) - 0.012 * ringed(t, a), (t, a) => blend(blend(blend(hue('#d9600f'), '#ef8a2c', 0.5 + noise(t * 6, a) * 0.5), '#8f3c0c', ringed(t, a) * 0.55), '#7a7030', step(0.94, 1, t) * 0.7), skin({ roughness: 0.5, clearcoat: 0.25 }), 110, 240);
    const tops = group(...[...Array(lite.on ? 5 : 8)].map((_, i) => {
      const a = i * 2.4, long = 0.95 + some(i, k) * 0.5, d = V(1, 0.22 + 0.36 * cos(a), 0.42 * sin(a)), at = (t: number) => V(0.9, 0.4, 0.1 * sin(4 + k)).add(V(0, cos(a) * 0.07, sin(a) * 0.07)).addScaledVector(d, t * long);
      const g = group(along(at, (t) => mix(0.05, 0.016, t), (t, s) => green(t * 3, s / 3, '#4c7a2c', '#8fb454'), skin({ roughness: 0.6 }), 10, 20));
      for (let j = lite.on ? 1 : 0; j < 9; j += lite.on ? 4 : 1) for (const s of [-1, 1]) { const t = 0.36 + j * 0.075, l = leaf({ long: (lite.on ? 0.44 : 0.36) * (1.2 - t * 0.55), wide: lite.on ? 0.2 : 0.1, droop: 0.4, lift: 0.3, ruffle: 0.06, shape: (q) => sin(PI * pow(q, 0.7)) * (0.55 + 0.45 * sin(q * 26)), paint: (q, r) => green(q, r, '#35661f', '#6f9c3c') }); l.position.copy(at(min(1, t))); l.rotation.set(s * 0.5 * cos(a), -s * 0.75, 0.2, 'YXZ'); g.add(l); }
      return g;
    }));
    return group(body, tops);
  };
  return group(lie(one(0), 0.55, -0.2, 0, -0.35), lie(one(3), 0.2, 0.05, 0.02, 0.62));
}
export function negi() {
  const one = (i: number) => {
    const y = 0.17 + (i % 2) * 0.24, z = (i - 2) * 0.27, fan = (i - 2) * 0.1;
    const white = along((t) => V(mix(-2.1, 0.5, t), y, z * (0.9 + t * 0.1) + fan * t), (t, a) => 0.16 * (1 + 0.12 * step(0.1, 0, t)) * (1 + 0.02 * cos(a * 9)), (t, a) => blend(blend(blend(hue('#f8f6ea'), '#dfe0c0', 0.25 + 0.25 * cos(a * 9 + t * 3)), '#b7d07c', step(0.55, 0.85, t)), '#5f8f3c', step(0.82, 1, t)), skin({ roughness: 0.35, clearcoat: 0.4 }), 60, 90);
    const g = group(white);
    for (const s of [-1, 0.2, 1]) { const long = 1.5 + some(i, s + 3) * 0.5; g.add(along((t) => V(0.42 + t * long, y + 0.02 + t * (0.28 + 0.2 * s) - t * t * 0.3 * (1 + some(i, 5)), z + fan + s * 0.05 + t * (fan * 1.6 + s * 0.28)), (t, a) => mix(0.1, 0.075, t) * pow(max(0, 1 - pow(t, 6)), 0.5) * (0.75 + 0.4 * abs(cos(a))) + 0.001, (t, a) => blend(blend(hue('#3f7a34'), '#6fa04c', 0.5 + 0.35 * cos(a * 5) + noise(t * 8, a) * 0.3), '#9dbd62', step(0.25, 0, t) * 0.8), skin({ roughness: 0.5, clearcoat: 0.2 }), 30, 60)); }
    for (let r = 0; r < (lite.on ? 4 : 16); r++) { const a = r * 2.4; g.add(tube([[-2.08, y + cos(a) * 0.07, z * 0.9 + sin(a) * 0.07], [-2.22, y + cos(a) * 0.1, z * 0.9 + sin(a) * 0.1], [-2.34 - some(r, i) * 0.14, y + cos(a) * 0.1 - 0.05, z * 0.9 + sin(a) * 0.17]], 0.009, plain('#d8cba0', 0.9))); }
    return g;
  };
  return turned(group(...[0, 1, 2, 3, 4].map(one), ...[-1.15, 0.1].map((x) => tied(x, 0.34, 0.74, 0.3, 0.035, '#7a4f9a'))), 0, 0.6, 0);
}

// ---- out of the sea ----
interface Swimmer { L: number; tall: number; deep?: number; fat?: number; peak?: number; paint: (t: number, h: number) => Color; fin: string; tail?: string; forked?: number; tailLong?: number; eye?: number; gill?: number; dorsal?: [number, number, number]; spines?: boolean; finlets?: string; metal?: number; side?: number }
function fish(o: Swimmer) {
  const { L, peak = 0.74, fat = 0.5, eye = 0.09, gill = 0.215 } = o, tall = (t: number) => o.tall * pow(max(0, sin(PI * pow(t, peak))), 0.72) * mix(1, 0.5, step(0.6, 1, t)) + 0.045 * step(0.82, 0.95, t) * (o.tall / 0.56), X = (t: number) => mix(L, -L, t), surf = (t: number, h: number) => fat * tall(t) * sqrt(max(0, 1 - h * h));
  const scale = (t: number, h: number) => { const y = h * 15 * (o.tall / 0.56), x = t * L * 24 + (Math.floor(y) % 2) * 0.5; return step(0.34, 0.5, Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5)); };
  const body = along((t) => V(X(t), 0, 0), (t, a) => { const c = cos(a), s = sin(a), h = tall(t) + 0.002, w = h * fat; return 1 / sqrt((c * c) / (h * h) + (s * s) / (w * w)); }, (t, _a, p) => {
    const h = p.y / (tall(t) + 0.002), g = step(0.01, 0, abs(t - gill - 0.035 * (1 - h * h))), mouth = step(0.007, 0, abs(h + 0.12 + t * 2.4)) * step(0.085, 0.07, t);
    let c = o.paint(t, h); if (t > gill + 0.03) c = blend(c, new Color(c).multiplyScalar(0.55), scale(t, h) * 0.3); else c = blend(c, '#5d5148', 0.1);
    return blend(c, '#3a3230', max(g * 0.55, mouth * 0.9));
  }, skin({ roughness: 0.26, metalness: o.metal ?? 0.25, clearcoat: 0.9, clearcoatRoughness: 0.12, iridescence: 0.45, iridescenceIOR: 1.3, iridescenceThicknessRange: [180, 420] }), 180, 460);
  const g = group(body);
  const fin = (long: number, wide: number, c: string, rays = 30) => leaf({ long, wide, fold: 0, shape: (t) => pow(sin(PI * pow(mix(0.12, 1, t), 0.7)), 0.7), paint: (t, s) => blend(hue(c), new Color(c).multiplyScalar(0.35), (0.5 + 0.5 * sin(s * rays)) * 0.45 + t * 0.15), gloss: 0.4 });
  const white = new Mesh(new SphereGeometry(eye, lite.on ? 7 : 30, lite.on ? 4 : 20), new MeshStandardMaterial({ color: '#d9cf9f', metalness: 0.5, roughness: 0.25 })), black = new Mesh(new SphereGeometry(eye * 0.62, lite.on ? 6 : 24, lite.on ? 4 : 16), new MeshStandardMaterial({ color: '#060809', roughness: 0.05 })), et = 0.09 + 0.02 * (o.tall / 0.56), eh = 0.26;
  white.scale.z = black.scale.z = 0.5; white.position.set(X(et), eh * tall(et), surf(et, eh) - eye * 0.12); black.position.copy(white.position); black.position.z += eye * 0.24; g.add(white, black);
  const tail = o.tail ?? o.fin, tl = o.tailLong ?? 0.8, tf = o.forked ?? 0.72;
  for (const s of [-1, 1]) { const m = leaf({ long: tl, wide: tl * 0.23, fold: 0, shape: (t) => pow(1 - t, 0.55) * (0.55 + 0.45 * step(0, 0.25, t)), paint: (t, q) => blend(hue(tail), new Color(tail).multiplyScalar(0.3), (0.5 + 0.5 * sin(q * 26)) * 0.5 + t * 0.2), gloss: 0.4 }); m.rotation.set(PI / 2, 0, PI + s * tf, 'ZYX'); m.position.x = -L + 0.06; g.add(m); }
  const [a, b, high] = o.dorsal ?? [0.34, 0.5, 0.2];
  // A sail along the back: spiny for some, soft for others
  for (const s of [1, -1]) { const [from, to, up] = s > 0 ? [a, b, high] : [0.62, 0.74, high * 0.7]; g.add(sheet(90, 10, (u, v, out) => { const t = mix(from, to, u), rise = up * (o.spines && s > 0 ? (0.55 + 0.45 * abs(sin(u * PI * 11))) * mix(1, 0.6, u) : pow(1 - u, 0.8) * step(-0.02, 0.1, u)); out.set(X(t) - v * up * 0.5, s * (tall(t) * 0.97 + v * rise), 0); }, (u, v) => blend(hue(o.fin), new Color(o.fin).multiplyScalar(0.35), (0.5 + 0.5 * cos(u * PI * 22)) * 0.5 * (0.4 + v * 0.6)), skin({ roughness: 0.4 }))); }
  const side = fin(0.44 * (o.side ?? 1) * (L / 2), 0.11 * (o.side ?? 1), o.fin); side.position.set(X(gill + 0.045), -0.1 * o.tall, surf(gill + 0.045, 0.1) + 0.015); side.rotation.set(1.2, 0.2, PI + 0.25, 'ZYX'); g.add(side);
  const under = fin(0.34, 0.09, o.fin); under.rotation.set(PI / 2, 0, PI + 0.6, 'ZYX'); under.position.set(X(0.36), -tall(0.36) * 0.94, 0.05); g.add(under);
  if (o.finlets) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const m = fin(0.13, 0.045, o.finlets), t = 0.72 + i * 0.038; m.rotation.set(PI / 2, 0, PI - s * 0.5, 'ZYX'); m.position.set(X(t), s * tall(t) * 0.95, 0); g.add(m); }
  return g;
}
/** On its side, facing us. */
const laid = (f: Group, turn = 0.62, x = 0, y = 0.33, z = 0) => turned(f, -PI / 2 + 0.12, turn, 0, [x, y, z]);
const belly = (t: number, h: number, c: string) => blend(hue(c), '#cfc3b4', 0.25 + 0.5 * noise(t * 14, h * 5));
export const mackerel = () => laid(fish({ L: 2, tall: 0.56, fin: '#4d6f74', tail: '#3f5d63', finlets: '#4d6f74', metal: 0.32, paint: (t, h) => {
  const stripe = step(0.02, 0.3, sin(t * 74 + sin(h * 9 + t * 21) * 1.5 + noise(t * 12, h * 3) * 1.5)) * step(0.12, 0.3, h) * step(0.2, 0.27, t), spot = step(0.3, 0.55, noise(t * 46, h * 9)) * step(-0.75, -0.3, h) * step(0.18, 0, h) * step(0.22, 0.3, t);
  let c = ramp(h, [-1, '#e9e2d2'], [-0.4, '#e3e2d8'], [0, '#b4c6bf'], [0.3, '#3f7f86'], [1, '#1d4a5c']); c = blend(c, '#0e2a38', stripe * 0.85); c = blend(c, '#7f9696', spot * 0.55); return blend(c, '#e3bd8c', step(0.3, 0, abs(h + 0.15)) * 0.3);
} }));
export const seabream = () => laid(fish({ L: 1.75, tall: 0.98, fat: 0.38, peak: 0.62, fin: '#d9705a', tail: '#cf5f4c', eye: 0.14, gill: 0.27, dorsal: [0.26, 0.76, 0.34], spines: true, side: 1.5, tailLong: 0.85, forked: 0.62, paint: (t, h) => blend(blend(ramp(h, [-1, '#f4e3da'], [-0.3, '#efb8a8'], [0.3, '#dd6a58'], [1, '#b03a33']), belly(t, h, '#f6e9df'), step(-0.2, -0.9, h) * 0.6), '#7fc8dc', step(0.55, 0.72, noise(t * 52, h * 12)) * step(-0.1, 0.25, h) * step(0.26, 0.32, t) * 0.9) }), 0.5);
export const trout = () => laid(fish({ L: 2, tall: 0.55, fin: '#b08a50', tail: '#9a7440', forked: 0.5, tailLong: 0.62, dorsal: [0.42, 0.54, 0.26], metal: 0.12, paint: (t, h) => {
  const dots = (k: number, n: number, from: number) => { const x = t * 30 + k, y = h * 4.2 + k, i = Math.floor(x), j = Math.floor(y); return step(n, n * 0.6, Math.hypot(x - i - 0.5 + some(i, j) * 0.4 - 0.2, y - j - 0.5 + some(j, i) * 0.4 - 0.2)) * step(from, from + 0.15, h) * (some(i * 3, j + k) > 0.3 ? 1 : 0); };
  let c = ramp(h, [-1, '#f0e4c4'], [-0.35, '#dfbf7c'], [0.25, '#a5803f'], [1, '#4f4a24']); c = blend(c, '#e5d3a4', dots(0.4, 0.42, -0.35) * 0.45); c = blend(c, '#c23a22', dots(0.4, 0.2, -0.35) * 0.95); return blend(c, '#1e1a10', dots(7.1, 0.28, 0.1) * 0.85);
} }));
export const yellowtail = () => laid(fish({ L: 2.1, tall: 0.66, fat: 0.52, fin: '#a8a04a', tail: '#d0ad34', tailLong: 1, forked: 0.66, dorsal: [0.42, 0.78, 0.2], metal: 0.35, paint: (t, h) => blend(ramp(h, [-1, '#eeebe0'], [-0.15, '#d5dbd6'], [0.2, '#8fa9ae'], [0.45, '#3f6a78'], [1, '#1b3f50']), '#dbb437', step(0.13, 0.05, abs(h - 0.12 + t * 0.1)) * step(0.03, 0.12, t) * 0.9) }));
export const tuna = () => laid(fish({ L: 2, tall: 0.86, fat: 0.66, peak: 0.7, fin: '#33455a', tail: '#263648', tailLong: 1, forked: 1.02, dorsal: [0.36, 0.5, 0.34], finlets: '#e0b52f', side: 1.5, metal: 0.4, eye: 0.11, paint: (t, h) => blend(ramp(h, [-1, '#dcdcd8'], [-0.3, '#bcc4c8'], [0.05, '#70828e'], [0.3, '#26384c'], [1, '#101c2c']), '#eef0ee', step(0.2, 0.5, sin(t * 90 + h * 4)) * step(-0.1, -0.5, h) * 0.35) }), 0.55);
export const sardines = () => { const one = () => fish({ L: 2, tall: 0.44, fat: 0.42, fin: '#8d9ba2', tail: '#6f7f86', tailLong: 0.62, dorsal: [0.44, 0.54, 0.22], eye: 0.1, metal: 0.45, paint: (t, h) => { const x = t * 17, i = Math.floor(x), dot = step(0.3, 0.16, Math.hypot(x - i - 0.5, (h - 0.1) * 2.6)) * step(0.26, 0.3, t) * step(0.85, 0.75, t); return blend(ramp(h, [-1, '#f1f0ea'], [0.1, '#cfd8da'], [0.35, '#6f93a6'], [0.6, '#2d566e'], [1, '#183a50']), '#14283a', dot * 0.85); } }); return group(laid(one(), 0.66, -0.1, 0.25, -1.0), laid(one(), 0.6, 0.15, 0.3, 0), laid(one(), 0.5, -0.1, 0.25, 1.0)); };
export function squid() {
  const freckle = (x: number, y: number) => step(0.16, 0.5, noise(x * 13, y * 13)) * 0.6 + step(0.3, 0.5, noise(x * 27, y * 27)) * 0.35, paint = (x: number, y: number, h: number) => blend(blend(hue('#f4e3da'), '#d99a8c', 0.25 + 0.35 * h), '#9c4438', freckle(x, y) * (0.4 + 0.5 * max(0, h)));
  const body = along((t) => V(mix(2.1, -0.45, t), 0.42, 0), (t, a) => 0.52 * pow(step(-0.06, 0.62, t), 0.8) * (sin(a) < 0 ? 1 : 1) + 0.02 * step(0.95, 1, t), (_t, _a, p) => paint(p.x, p.z * 1.3, (p.y - 0.42) * 2), skin({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0.3 }), 120, 200);
  const fin = (s: number) => sheet(40, 60, (u, v, o) => { const x = mix(2.2, 0.85, v), w = 0.95 * sin(PI * pow(v, 0.8)) * (1 - 0.1 * v); o.set(x, 0.45 + 0.05 * sin(v * 9 + u * 3) * u, s * u * w); }, (_u, _v, p) => paint(p.x, p.z, 0.4), skin({ roughness: 0.25, clearcoat: 1 }));
  const head = along((t) => V(mix(-0.35, -1.0, t), 0.38, 0), (t) => 0.36 * mix(1, 0.85, t), (_t, _a, p) => paint(p.x, p.z * 1.3, (p.y - 0.4) * 2), skin({ roughness: 0.22, clearcoat: 1 }), 80, 40), g = group(body, fin(1), fin(-1), head);
  for (const s of [-1, 1]) g.add(put(ball(0.17, plain('#e9ddc0', 0.15, { clearcoat: 1 })), -0.72, 0.47, s * 0.26), put(ball(0.11, plain('#0b0b0d', 0.05)), -0.72, 0.54, s * 0.335));
  for (let i = 0; i < 10; i++) { const s = (i - 4.5) / 4.5, far = i === 2 || i === 7, long = far ? 2.1 : 1.15 + some(i) * 0.35, curl = (some(i, 4) - 0.5) * 1.1; g.add(along((t) => V(-0.95 - t * long, 0.32 - 0.22 * step(0, 0.4, t) + (i % 2) * 0.08, s * 0.25 + s * t * 0.75 + curl * sin(t * 4) * 0.28), (t) => (far && t > 0.8 ? 0.11 * sin(PI * mix(0.45, 1, (t - 0.8) / 0.2)) : mix(far ? 0.07 : 0.125, far ? 0.045 : 0.012, t)) + 0.002, (_t, a, p) => blend(paint(p.x, p.z * 2, 0.4), '#f8efe6', step(0.3, -0.2, cos(a)) * 0.6), skin({ roughness: 0.25, clearcoat: 1 }), 24, 90)); }
  return turned(g, 0, 0.55, 0);
}

// ---- out of the woods ----
const twig = (p: [number, number, number][], r = 0.04) => tube(p, r, wood('#7a5a3a', '#35230f', 0.9));
const bigLeaf = (long: number, wide: number, dark = '#2c5522', pale = '#6c9440') => leaf({ long, wide, lift: 0.3, droop: 0.9, fold: 0.22, ruffle: 0.05, gloss: 0.42, shape: (t) => pow(max(0, sin(PI * pow(t, 0.78))), 0.8), paint: (t, s) => blend(green(t, s, dark, pale), '#c6d68c', step(0.1, 0, abs(((t * 11 - abs(s) * 1.6) % 1) - 0.5) - 0.02) * 0.25) });
export function loquats() {
  const one = (k: number) => group(along((t) => V(0, t * 1.4, 0), (t) => 0.66 * pow(max(0, sin(PI * mix(0.04, 1, pow(t, 0.9)))), 0.55) * mix(1.03, 0.9, step(0.5, 1, t)) + 0.001, (t, a, p) => blend(blend(hue('#dc7a14'), '#f2a636', 0.5 + rough(p.x * 1.8 + k, p.y * 2, p.z * 2) * 0.8), '#a2622a', step(0.42, 0.6, rough(p.x * 8, p.y * 8 + k, p.z * 8)) * 0.5 + step(0.07, 0.02, t) * 0.8 + 0 * a), skin({ roughness: 0.5, sheen: 0.6, sheenColor: hue('#ffe2b0'), sheenRoughness: 0.5, clearcoat: 0.15 }), 100, 120), put(ball(0.1, plain('#6f6038', 0.9), 1, 0.4, 1), 0, 1.38, 0));
  // Hanging together off one twig, that somebody has just put down
  return group(turned(one(0), 0.12, 0.2, 0.16, [-0.68, 0.03, 0.34]), turned(one(4), 0.12, -0.5, -0.16, [0.68, 0.03, 0.42]), turned(one(9), -0.1, 0, 0, [0.02, 0.1, -0.62]), twig([[-0.86, 1.38, 0.42], [-0.6, 1.75, 0.2], [0, 1.95, -0.3]], 0.05), twig([[0.86, 1.38, 0.5], [0.5, 1.8, 0.1], [0, 1.95, -0.3]], 0.05), twig([[0.02, 1.42, -0.7], [0, 1.7, -0.6], [0, 1.95, -0.3], [0.25, 2.3, -0.5], [0.35, 2.55, -0.6]], 0.075), turned(bigLeaf(1.7, 0.42), 0.1, 0.25, 0.1, [0.1, 2.05, -0.35]), turned(bigLeaf(1.6, 0.4), 0.2, 2.8, 0.05, [0, 2.02, -0.3]));
}
export function yuzu() {
  const pores = (p: Vector3) => step(0.25, 0.6, noise(p.x * 15, p.y * 15, p.z * 15)), paint = (_t: number, _a: number, p: Vector3) => blend(blend(blend(hue('#e0a912'), '#f6d443', 0.5 + rough(p.x * 1.6, p.y * 1.6, p.z * 1.6) * 0.8), '#9a8a20', step(0.3, 0.6, rough(p.x * 3 + 5, p.y * 3, p.z * 3)) * 0.45), '#a67812', pores(p) * 0.5);
  const whole = group(fruit({ r: 1, h: 1.55, dip: 0.14, lobes: 0.02, n: 7, paint, roughness: 0.42, clearcoat: 0.45, bump: (a, v) => 0.045 * rough(cos(a) * 3.2, sin(a) * 3.2, v * 5) + 0.012 * noise(cos(a) * 14, sin(a) * 14, v * 14) }), put(cyl(0.07, 0.11, 0.16, plain('#6f7c3c', 0.8)), 0, 1.5, 0), turned(bigLeaf(1.2, 0.34), 0, -0.3, 0.1, [0.02, 1.52, 0.02]));
  const half = sheet(220, 90, (u, v, o) => { const a = u * 2 * PI, f = mix(0.5, 1, v) * PI, k = 1 + 0.045 * rough(cos(a) * 3.2, sin(a) * 3.2, v * 3); o.set(cos(a) * sin(f) * k, cos(f) * 0.8 * k, sin(a) * sin(f) * k); }, (u, v, p) => paint(v, u, p), skin({ roughness: 0.42, clearcoat: 0.4 }));
  const face = sheet(260, 90, (u, v, o) => { const a = u * 2 * PI, k = 1 + 0.045 * rough(cos(a) * 3.2, sin(a) * 3.2, 0); o.set(cos(a) * v * k, 0.012 * noise(cos(a) * v * 9, sin(a) * v * 9), sin(a) * v * k); }, (u, v) => { const q = (u * 10) % 1, wall = step(0.07, 0.03, min(q, 1 - q) * v); if (v > 0.95) return hue('#e8b81e'); if (v > 0.8) return blend(hue('#fbf3d6'), '#f0dca0', step(0.9, 0.95, v)); return blend(blend(hue('#f0c24a'), '#fbe396', 0.5 + noise(u * 70, v * 5) * 0.9), '#fdf6de', max(wall, step(0.12, 0.05, v), step(0.75, 0.8, v))); }, skin({ roughness: 0.2, clearcoat: 1 }));
  return group(put(whole, -0.62, 0, -0.4), turned(group(half, face), 1.02, 0.5, 0, [1.05, 0.72, 0.75], 0.86), ...[[0.55, 1.6], [0.1, 1.55]].map(([x, z]) => put(ball(0.11, plain('#efe2b4', 0.4), 0.7, 0.5, 1.1), x, 0.05, z, 0, x * 3, 0)));
}
/** The island's own, in its thin loose skin. */
export function mikan() {
  const body = fruit({ r: 1, h: 1.42, dip: 0.1, lobes: 0.012, n: 9, paint: (_t, _a, p) => blend(blend(blend(hue('#e0690c'), '#f7982a', 0.5 + rough(p.x * 1.5, p.y * 1.5, p.z * 1.5) * 0.8), '#c4a12c', step(0.35, 0.65, rough(p.x * 2 + 5, p.y * 2, p.z * 2)) * 0.5), '#b4560c', step(0.25, 0.6, noise(p.x * 15, p.y * 15, p.z * 15)) * 0.45), roughness: 0.4, clearcoat: 0.5 });
  return group(body, put(cyl(0.09, 0.15, 0.07, plain('#5f7a34', 0.8), 7), 0, 1.35, 0), ...[0, 1].map((i) => turned(bigLeaf(0.95, 0.3), 0, i * 2.3, 0.05, [0.02, 1.38, 0.02])));
}
export function chestnuts() {
  const nut = (k: number) => sheet(120, 100, (u, v, o) => { const a = u * 2 * PI, f = v * PI, r = pow(sin(f), 0.75); o.set(cos(a) * r * 0.78, 0.62 - cos(f) * 0.62 + 0.16 * pow(v, 7), sin(a) * r * 0.5 * (sin(a) > 0 ? 1 : 0.6)); }, (u, v, p) => blend(blend(blend(hue('#4a1f0e'), '#8a4420', 0.4 + 0.16 * sin(p.x * 34 + noise(p.y * 3, k) * 3) + rough(p.x * 2, p.y, k) * 0.5), '#c9a070', step(0.26, 0.2, v + noise(u * 9, k) * 0.02)), '#d9c49a', step(0.94, 0.99, v) * 0.7), skin({ roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }));
  const R = 0.95, n = 1500, burr = new InstancedMesh(new ConeGeometry(0.014, 0.5, 5).translate(0, 0.25, 0), plain('#a9a04a', 0.7), n), m = new Matrix4(), q = new Quaternion(), up = V(0, 1, 0), d = V(0, 0, 0), c = new Color(), open = V(0.25, 0.75, 0.6).normalize();
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = sqrt(1 - y * y), a = i * 2.39996; d.set(cos(a) * r, y, sin(a) * r); const inside = d.dot(open) > 0.72; const p = d.clone().multiplyScalar(R); d.add(V(some(i) - 0.5, some(i, 2) - 0.5, some(i, 3) - 0.5).multiplyScalar(0.9)).normalize(); q.setFromUnitVectors(up, d); m.compose(p, q, V(1, 1, 1).multiplyScalar(inside ? 0.0001 : 0.75 + some(i, 5) * 0.45)); burr.setMatrixAt(i, m); burr.setColorAt(i, c.set('#8f8a3a').lerp(hue('#d8cf86'), some(i, 7))); }
  burr.castShadow = burr.receiveShadow = true;
  const shell = sheet(100, 80, (u, v, o) => { const a = u * 2 * PI, f = v * PI; d.set(sin(f) * cos(a), cos(f), sin(f) * sin(a)); const k = step(0.68, 0.76, d.dot(open)); o.copy(d).multiplyScalar(R * (1 - 0.28 * k)); }, (_u, _v, p) => blend(hue('#7d7a34'), '#efe3bc', step(0.68, 0.74, p.clone().normalize().dot(open))), skin({ roughness: 0.9 })), sat = nut(3); q.setFromUnitVectors(up, open); sat.quaternion.copy(q); sat.position.copy(open).multiplyScalar(0.15); sat.scale.setScalar(0.85);
  return group(put(group(burr as unknown as Mesh, shell, sat), -0.55, 1.05, -0.5), turned(nut(0), 0.25, -0.35, 0.12, [0.95, 0, 0.55], 1.05), turned(nut(7), -1.2, 0.5, 0.2, [-0.1, 0.35, 1.55], 1));
}
export function shoots() {
  const one = (k: number) => {
    const H = 2.7, R = (t: number) => 0.72 * pow(max(0, 1 - pow(t, 1.7)), 0.8) * (0.9 + 0.1 * step(0, 0.2, t)), g = group();
    g.add(along((t) => V(0, t * H, 0), (t) => R(t) * 0.9 + 0.002, (t) => blend(hue('#efe2bb'), '#a8793c', step(0.1, 0.2, t)), skin({ roughness: 0.7 }), 60, 60), put(cyl(0.63, 0.55, 0.14, plain('#f2e6c4', 0.7)), 0, 0, 0));
    if (!lite.on) for (let i = 0; i < 34; i++) { const a = i * 2.4; g.add(put(ball(0.045, plain('#8a4a5c', 0.6)), cos(a) * 0.62, 0.05 + (i % 3) * 0.055, sin(a) * 0.62)); }
    // Sheaths, each wrapped round and over the last
    for (let i = 0; i < 13; i++) { const from = 0.05 + i * 0.066, face = i * 2.6 + k, up = 0.4 + i * 0.012; g.add(sheet(60, 46, (u, v, o) => { const s = u * 2 - 1, w = 1.75 * pow(max(0, 1 - pow(v, 2.2)), 0.75), a = face + s * w, t = from + v * up, r = R(min(0.995, t)) * 1.03 + 0.05 * (1 - v * 0.5) * (1 - 0.5 * s * s) + 0.1 * step(0.9, 1, v) * (1 - abs(s)) + i * 0.0015; o.set(cos(a) * r, min(t, 1.06) * H + (t > 1.06 ? (t - 1.06) * 1.2 : 0), sin(a) * r); }, (u, v, p) => { const s = u * 2 - 1; return blend(blend(blend(hue('#5a3718'), '#a87440', 0.45 + 0.3 * sin(s * 46) + rough(p.x * 3, p.y * 2, p.z * 3) * 0.5), '#dcc08a', step(0.35, 0, v) * 0.55), '#6c7a34', step(0.8, 1, v) * 0.75); }, skin({ roughness: 0.85, sheen: 0.5, sheenColor: hue('#d8a86a') }))); }
    return g;
  };
  return group(turned(one(0), 0, 0.3, 0.1, [-0.55, 0, -0.1]), turned(one(2), 0, -0.4, -1.32, [0.55, 0.66, 0.75], 0.82));
}
export function flowers() {
  // Balloon flowers, and one still shut
  const bloom = (k: number) => { const g = group(sheet(200, 50, (u, v, o) => { const a = u * 2 * PI, q = abs(((u * 5) % 1) - 0.5) * 2, r = v * mix(0.52, 1, pow(q, 1.5)) * 0.82; o.set(cos(a) * r, 0.34 * pow(v, 1.4) - 0.2 * pow(v, 4) * q + 0.02 * noise(a * 3, v * 4), sin(a) * r); }, (u, v) => { const q = abs(((u * 5) % 1) - 0.5) * 2, vein = step(0.16, 0.02, abs(((u * 45) % 1) - 0.5)); return blend(blend(blend(hue('#3f3f9c'), '#8288d8', step(0.1, 0.9, v) * 0.8 + noise(u * 9, k) * 0.2), '#2c2878', vein * 0.4), '#dfe0f4', step(0.2, 0.05, v) * 0.7 + 0 * q); }, skin({ roughness: 0.6, sheen: 0.4, sheenColor: hue('#b8bcf4') })), put(ball(0.07, plain('#ece4f4', 0.6), 1, 1.4, 1), 0, 0.14, 0)); for (let i = 0; i < 5; i++) g.add(put(ball(0.06, plain('#e9cf6a', 0.8), 1.9, 0.5, 0.7), cos(i * 1.257) * 0.15, 0.12, sin(i * 1.257) * 0.15, 0, -i * 1.257, 0.3)); return g; };
  const g = group(), foot: [number, number, number] = [0, 0.05, 0];
  ([[-0.75, 2.45, 0.25, 0.55, -0.45], [0.6, 2.8, 0.05, 0.6, 0.35], [0.1, 2.0, 0.62, 0.95, 0.05], [1.15, 1.95, 0.35, 0.75, 0.7]] as const).forEach(([x, y, z, tip, lean], i) => { g.add(tube([foot, [x * 0.25, y * 0.4, z * 0.3], [x * 0.75, y * 0.8, z * 0.7], [x, y, z]], 0.032, plain('#5d8040', 0.7)), turned(bloom(i), tip, lean, 0, [x, y, z], 0.95)); });
  g.add(tube([foot, [-0.4, 1, -0.1], [-1.1, 1.75, 0]], 0.028, plain('#5d8040', 0.7)), turned(sheet(80, 50, (u, v, o) => { const a = u * 2 * PI, f = v * PI, r = 0.3 * sin(f) * (1 + 0.1 * cos(a * 5)); o.set(cos(a) * r, -0.3 * cos(f) + 0.3, sin(a) * r); }, (u, v) => blend(hue('#6a70c4'), '#b8c8a0', step(0.5, 0, v) + 0.2 * cos(u * PI * 10)), skin({ roughness: 0.6 })), 0, 0, 0.5, [-1.1, 1.75, 0]));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.35 + i * 0.16; g.add(turned(leaf({ long: 0.85 - i * 0.03, wide: 0.17, lift: 0.5, droop: 0.9, paint: (t, s) => green(t, s, '#3f6a30', '#7fa050') }), 0, a, 0, [cos(a) * 0.07 * y, y, sin(a) * 0.07 * y])); }
  return g;
}
export function herbs() {
  const g = group();
  for (let i = 0; i < 13; i += lite.on ? 3 : 1) { const a = (i - 6) * 0.145, up = 1.9 + some(i) * 0.75, z = (some(i, 2) - 0.5) * 0.7, top = V(sin(a) * up * 1.15, cos(a) * up, z + 0.25); g.add(tube([[sin(a) * -0.55, -0.75 + some(i, 6) * 0.15, z * 0.3], [0.02 * i - 0.12, 0, z * 0.25], [top.x * 0.55, top.y * 0.5, z * 0.7], [top.x, top.y, top.z]], 0.034, plain(i % 3 ? '#9db86c' : '#8a5a4c', 0.55)));
    for (const s of [-1, 0, 1]) g.add(turned(leaf({ long: 0.72 + some(i, s + 8) * 0.16, wide: 0.3, lift: 0.25, droop: 0.8, fold: 0.2, ruffle: 0.07, shape: (t) => pow(max(0, sin(PI * pow(t, 0.72))), 0.8) * (0.86 + 0.14 * sin(t * 52)), paint: (t, q) => blend(green(t, q, '#35682a', '#7fae4c'), '#c0d890', step(0.08, 0, abs(((t * 9 - abs(q) * 1.8 + 9) % 1) - 0.5) - 0.02) * 0.3) }), 0.5, -PI / 2 + s * 1.05 - a * 0.5, 0.15, [top.x, top.y, top.z])); }
  for (const k of [0, 0.07, 0.14]) g.add(put(twine([...Array(12)].map((_, j) => [cos((j / 12) * 2 * PI) * 0.27, 0, sin((j / 12) * 2 * PI) * 0.2]), 0.03, '#d0b477', true), 0, k - 0.05, 0));
  return turned(g, -0.95, 0.35, 0);
}
export function shell() {
  const ribs = 15, one = (s: number, tint: string) => sheet(360, 120, (u, v, o) => { const w = (u - 0.5) * 2.45, q = cos((u - 0.5) * ribs * 2 * PI), edge = 1 + 0.035 * q - 0.06 * pow(abs(u - 0.5) * 2, 3), r = v * 1.9 * edge; o.set(sin(w) * r, cos(w) * r - 0.75, s * (0.55 * sin(PI * pow(v, 0.62)) * cos(w * 0.72) + 0.045 * q * v)); }, (u, v) => { const q = cos((u - 0.5) * ribs * 2 * PI); return blend(blend(ramp(v, [0, '#fff3e4'], [0.35, '#f3c9ae'], [0.6, tint], [0.8, '#f2cbb2'], [1, '#fbe6d6']), '#a8584a', step(0.25, 0.6, sin(v * 34 + noise(u * 3, 1) * 3)) * 0.28), '#8d5146', step(-0.3, -1, q) * 0.38); }, skin({ roughness: 0.42, clearcoat: 0.4, side: 2 }));
  const ears = [-1, 1].map((s) => cut([[0, -0.78], [s * 0.72, -0.72], [s * 0.62, -0.22], [s * 0.2, -0.3]], 0.05, plain('#eebfa6', 0.5), 0.03));
  const spiral = along((t) => { const a = t * 24, r = 0.5 * pow(1 - t, 1.25); return V(cos(a) * r, 1.45 * pow(t, 0.85) + 0.42, sin(a) * r); }, (t) => 0.42 * pow(1 - t, 1.1) + 0.006, (t, a) => blend(blend(hue('#f0dcc0'), '#b8805a', 0.3 + 0.5 * sin(t * 130) * 0.5), '#7a4a34', step(0.5, 0.9, sin(a * 3 + t * 60)) * 0.35), skin({ roughness: 0.38, clearcoat: 0.5 }), 50, 500);
  return group(turned(group(one(1, '#dd8f78'), ...ears), -0.62, 0.15, 0.12, [-0.2, 1.1, -0.2]), turned(spiral, 1.25, -0.9, 0.3, [1.35, 0.3, 1.05], 0.8));
}

// ---- and things to eat there and then ----
export function bun() {
  const dough = sheet(240, 130, (u, v, o) => { const a = u * 2 * PI, f = v * PI, top = step(0.5, 0.06, v), r = 1.15 * pow(sin(f), 0.62) * (1 + top * 0.075 * sin(a * 13 + v * 9) * step(0.01, 0.1, v)); o.set(cos(a) * r, 0.62 + cos(f) * 0.62 - 0.13 * step(0.09, 0, v) + top * 0.05 * sin(a * 13 + v * 9), sin(a) * r); }, (u, v, p) => blend(blend(hue('#f8f0de'), '#e4cfa6', 0.25 + rough(p.x * 1.5, p.y * 1.5, p.z * 1.5) * 0.5), '#b98d58', step(0.4, 0.04, v) * 0.34 * (0.5 - 0.5 * sin(u * 2 * PI * 13 + v * 9))), skin({ roughness: 0.55, sheen: 0.6, sheenColor: hue('#fff4dc'), clearcoat: 0.12 }));
  return group(put(dough, 0, 0.07, 0), put(box(1.9, 0.025, 1.9, plain('#d8c8a0', 0.9), 0.01), 0, 0.015, 0, 0, 0.35, 0), put(ball(0.11, plain('#c23a2c', 0.8), 1, 0.05, 1), 0, 1.205, 0));
}
export function chicken() {
  const lump = (k: number) => sheet(150, 110, (u, v, o) => { const a = u * 2 * PI, f = v * PI, x = sin(f) * cos(a), y = cos(f), z = sin(f) * sin(a), r = 0.6 * (1 + 0.28 * rough(x * 1.7 + k, y * 1.7, z * 1.7) + 0.16 * abs(noise(x * 6, y * 6 + k, z * 6)) + 0.06 * noise(x * 15, y * 15, z * 15 + k)); o.set(x * r * 1.2, y * r * 0.85, z * r); }, (_u, _v, p) => { const c = noise(p.x * 9, p.y * 9 + k, p.z * 9); return blend(blend(hue('#a8581c'), '#dd9a42', 0.5 + rough(p.x * 3, p.y * 3, p.z * 3 + k) * 1.1), c > 0 ? '#f0cf8c' : '#5c2a0c', step(0.15, 0.6, abs(c)) * 0.6); }, skin({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
  const red = drawn(512, 256, (g) => { g.fillStyle = '#f4ead2'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#b8392a'; for (let i = 0; i < 16; i += 2) g.fillRect(i * 32, 0, 32, 256); }, { roughness: 0.75 });
  const tray = sheet(160, 20, (u, v, o) => { const a = u * 2 * PI, k = mix(0.92, 1.32, v), c = cos(a), s = sin(a); o.set(sign(c) * pow(abs(c), 0.35) * k * 1.15, v * 0.72, sign(s) * pow(abs(s), 0.35) * k * 0.82); }, () => new Color('#fff'), red); tray.material = red; { const q = tray.geometry.attributes.position, uv = new Float32Array(q.count * 2); for (let j = 0, k = 0; j <= 20; j++) for (let i = 0; i <= 160; i++, k++) { uv[k * 2] = i / 160; uv[k * 2 + 1] = j / 20; } tray.geometry.setAttribute('uv', new (q.constructor as never as new (a: Float32Array, n: number) => typeof q)(uv, 2)); }
  return group(tray, put(box(2, 0.03, 1.4, plain('#e8dcc0', 0.9)), 0, 0.03, 0), ...([[-0.62, 0.62, 0.2, 0], [0.55, 0.6, 0.28, 1.4], [0, 0.66, -0.35, 2.2], [-0.15, 1.05, 0.05, 3.9], [0.7, 0.95, -0.2, 5.2]] as const).map(([x, y, z, k]) => put(lump(k * 3), x, y, z, k, k * 2, 0)), turned(sheet(60, 20, (u, v, o) => { const a = (u - 0.5) * 1.5; o.set(sin(a) * v * 0.6, cos(a) * v * 0.6, 0.06 * (1 - v)); }, (_u, v) => blend(hue('#f6e27a'), '#e3b81e', step(0.84, 0.9, v)), skin({ roughness: 0.3, clearcoat: 1 })), -0.6, 0.4, 0.2, [0.95, 0.75, 0.62]));
}
export function riceball() {
  const n = 300, side = (a: number) => { const k = a * 1.5 / PI, q = abs(k - Math.round(k)) * (PI / 1.5); return 1 / pow(pow(cos(PI / 3 - q), 5) + 0.06, 0.2) * 0.72; }; // a triangle with soft corners
  const at = (a: number, v: number, out: Vector3, fat = 1) => { const f = v * PI, r = side(a - PI / 2) * pow(sin(f), 0.32) * fat, z = -cos(f); out.set(cos(a) * r * 1.25, sin(a) * r * 1.25, sign(z) * pow(abs(z), 0.6) * 0.46 * fat); };
  const grain = (x: number, y: number, z: number) => abs(noise(x * 10, y * 10, z * 10));
  const rice = sheet(n, 180, (u, v, o) => { at(u * 2 * PI, v, o); o.multiplyScalar(1 + 0.05 * (0.5 - grain(o.x, o.y, o.z))); }, (_u, _v, p) => blend(blend(hue('#fbf8ec'), '#e7e0c6', 0.4 + rough(p.x * 3, p.y * 3, p.z * 3) * 0.3), '#b5aa84', step(0.1, 0, grain(p.x, p.y, p.z)) * 0.6), skin({ roughness: 0.45, clearcoat: 0.25, sheen: 0.3 }));
  const nori = sheet(200, 120, (u, v, o) => { const x = mix(-0.56, 0.56, u), b = v * 2 - 1, s = sign(b) * step(0, 0.35, abs(b)), y = mix(-0.84, 0.16, step(0.28, 1, abs(b))); o.set(x, abs(b) < 0.3 ? -0.9 + 0.01 * noise(x * 9, b * 9) : y, s * 0.5 * (1 - 0.1 * abs(x)) + 0.006 * noise(x * 12, y * 12, s)); }, (u, v) => blend(hue('#12201a'), '#31483a', 0.4 + rough(u * 14, v * 30) * 0.9), skin({ roughness: 0.38, clearcoat: 0.35 }));
  return turned(group(rice, nori), -0.12, 0.5, 0, [0, 0.95, 0]);
}
export const ice = (...c: string[]) => () => {
  const bump = (a: number, v: number) => 0.13 * rough(cos(a) * 2.6, sin(a) * 2.6, v * 4) + 0.07 * noise(cos(a) * 9, sin(a) * 9, v * 11) + 0.03 * noise(cos(a) * 24, sin(a) * 24, v * 24), pour = (a: number) => 0.76 + 0.2 * noise(cos(a) * 2, sin(a) * 2, 3) + 0.08 * sin(a * 7);
  const hill = sheet(300, 200, (u, v, o) => { const a = u * 2 * PI, r = 1.0 * pow(v, 0.62) * (1 + bump(a, v)); o.set(cos(a) * r, 1.15 + 1.45 * (1 - pow(v, 1.5)) + bump(a + 2, v) * 0.5, sin(a) * r); }, (u, v, p) => { const a = u * 2 * PI, k = c.length > 1 ? c[Math.floor(((u + 0.06 * noise(v * 5, u * 8) + 1) % 1) * c.length)] : c[0], frost = blend(hue('#f4f9fb'), '#cfe2ea', 0.4 + rough(p.x * 4, p.y * 4, p.z * 4)); return blend(frost, k, step(pour(a) + 0.07, pour(a) - 0.07, v) * (0.78 + 0.35 * noise(p.x * 7, p.y * 7, p.z * 7))); }, skin({ roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.5 }));
  const dish = lathe([[0, 0], [0.7, 0.02], [0.74, 0.07], [0.3, 0.13], [0.13, 0.26], [0.13, 0.42], [0.35, 0.55], [0.85, 0.78], [1.08, 1.1], [1.16, 1.34], [1.13, 1.35], [1.04, 1.1], [0.8, 0.84], [0, 0.66]], glass), syrup = put(ball(0.9, plain(c[c.length - 1], 0.15, { transparent: true, opacity: 0.75 }), 1, 0.3, 1), 0, 0.94, 0);
  const spoon = group(tube([[0.55, 1.9, 0.5], [1.1, 2.6, 0.7], [1.45, 3.0, 0.8]], 0.045, plain('#d9d4c8', 0.25, { metalness: 0.9 })), put(ball(0.2, plain('#d9d4c8', 0.25, { metalness: 0.9 }), 1, 0.35, 1.3), 0.5, 1.84, 0.48, 0, 0, 0.8));
  return group(dish, syrup, hill, spoon);
};
void MeshPhysicalMaterial; void many; void all;
