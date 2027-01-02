import { BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material, type MeshPhysicalMaterialParameters, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blend, few, hue, lite, noise, rough, segs, step } from './shapes';

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const { sin, cos, PI, abs, pow, sqrt, max, min, sign } = Math;
export const JP = "'Noto Serif CJK JP', 'Noto Serif JP', 'Noto Sans CJK JP', serif";

// ---- stuff to make things of ----
const kept = new Map<string, Material>();
const keep = <T extends Material>(key: string, make: () => T) => { let m = kept.get(key) as T; if (!m) kept.set(key, (m = make())); return m; };
/** Grain and wear that repeats, rather than something drawn to fit. */
const grain = (t: CanvasTexture) => { t.userData.grain = true; return t; };
/** A little picture, worked out a dot at a time. */
export function woven(w: number, h: number, at: (x: number, y: number) => Color) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!, im = g.createImageData(w, h), q = new Color();
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { q.copy(at(i / w, j / h)).convertLinearToSRGB(); im.data[k] = q.r * 255; im.data[k + 1] = q.g * 255; im.data[k + 2] = q.b * 255; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); return grain(sheen(c));
}
const sheen = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
/** Or drawn with a pen. */
export function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, o: MeshPhysicalMaterialParameters = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); return new MeshPhysicalMaterial({ map: sheen(c), roughness: 0.8, side: DoubleSide, ...o }); }
export const plain = (c: string, roughness = 0.5, o: MeshPhysicalMaterialParameters = {}) => keep(`p${c}${roughness}${JSON.stringify(o)}`, () => new MeshPhysicalMaterial({ color: c, roughness, side: DoubleSide, ...o }));
/** Wood, with the grain along the longer side of whatever it's on. */
export const wood = (c: string, dark = '#3a2413', o = 0.75) => keep(`w${c}${dark}${o}`, () => new MeshPhysicalMaterial({ roughness: o, map: woven(512, 128, (x, y) => { const g = rough(x * 2.2, y * 11), f = noise(x * 7, y * 60), ring = 0.5 + 0.5 * sin((y * 9 + rough(x * 1.5, y * 3) * 2.2) * 5); return blend(blend(hue(c), dark, 0.13 + g * 0.3 + ring * 0.16), dark, max(0, f) * 0.35); }) }));
export const cloth = (c: string, c2 = c, n = 46) => keep(`c${c}${c2}${n}`, () => { const q = new Color(c).multiplyScalar(0.5); return new MeshPhysicalMaterial({ roughness: 0.95, side: DoubleSide, map: woven(256, 256, (x, y) => { const a = sin(x * n * 2 * PI), b = sin(y * n * 2 * PI), over = (Math.floor(x * n * 2) + Math.floor(y * n * 2)) % 2; return blend(blend(hue(over ? c : c2), q, 0.28 * (over ? abs(b) : abs(a))), q, 0.12 + 0.3 * rough(x * 5, y * 5)); }) }); });
/** Paint or bare metal that has been about a bit. */
export const worn = (c: string, o: { under?: string; much?: number; metal?: number; rough?: number } = {}) => keep(`m${c}${JSON.stringify(o)}`, () => new MeshPhysicalMaterial({ roughness: o.rough ?? 0.42, metalness: o.metal ?? 0.2, side: DoubleSide, clearcoat: o.metal ? 0 : 0.35, map: woven(256, 256, (x, y) => blend(blend(hue(c), new Color(c).multiplyScalar(0.55), 0.18 + rough(x * 4, y * 4) * 0.45), o.under ?? '#5c3a22', step(0.34, 0.5, rough(x * 9 + 3, y * 9)) * (o.much ?? 0.5))) }));
export const steel = worn('#b4b4b0', { under: '#77756e', metal: 0.8, rough: 0.34 }), iron = worn('#3a3b3c', { under: '#70513a', metal: 0.5, rough: 0.55 }), brass = worn('#c8973c', { under: '#7c5a22', metal: 0.85, rough: 0.3 }), rubber = plain('#232120', 0.85);
export const chrome = new MeshPhysicalMaterial({ color: '#d9dadb', metalness: 1, roughness: 0.1 }), glass = new MeshPhysicalMaterial({ color: '#e4f0ee', roughness: 0.05, transparent: true, opacity: 0.28, side: DoubleSide, clearcoat: 1, depthWrite: false });

// ---- and ways to make them ----
export const mesh = (g: BufferGeometry, m: Material) => { const q = new Mesh(g, m); q.castShadow = m !== glass; q.receiveShadow = true; return q; };
export const box = (w: number, h: number, d: number, m: Material, r = 0.02) => { const s = Math.min(w, h, d) * 0.49; if (lite.on && s < 0.16) { const b = new BoxGeometry(w, h, d); if (lite.load) fit(b, w, h, d); const q = mesh(b, m); q.userData.grained = true; return q; } const b = new RoundedBoxGeometry(w, h, d, few(3, 0.3) > 2 && lite.on ? 1 : 3, Math.min(r, s)); fit(b, w, h, d); const q = mesh(b, m); q.userData.grained = true; return q; };
/** So that grain runs the long way on every face, at the same size. */
function fit(b: BufferGeometry, w: number, h: number, d: number) { const p = b.attributes.position, n = b.attributes.normal, t = b.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = abs(n.getX(i)), ay = abs(n.getY(i)), az = abs(n.getZ(i)); let a: number, c: number, la: number, lc: number; if (ax >= ay && ax >= az) { a = z; c = y; la = d; lc = h; } else if (ay >= az) { a = x; c = z; la = w; lc = d; } else { a = x; c = y; la = w; lc = h; } if (lc > la) [a, c] = [c, a]; if (lite.load) t.setXY(i, a / Math.max(la, lc) + 0.5, 0.05 + ((w * 3.7 + h * 7.1 + d) % 0.4) + (c / Math.min(la, lc) + 0.5) * Math.min(0.5, Math.min(la, lc) * 0.8)); else t.setXY(i, a * 0.42 + w * 0.37 + y * 0.013, c * 0.8 + h * 0.71); } }
export const cyl = (a: number, b: number, h: number, m: Material, n = 48, open = false) => mesh(new CylinderGeometry(a, b, h, lite.on ? Math.min(n, segs(a < 0.12 ? 8 : 20)) : n, 1, open), m);
export const ball = (r: number, m: Material, x = 1, y = 1, z = 1) => mesh(new SphereGeometry(r, lite.on ? segs(r < 0.15 ? 8 : 16) : 48, lite.on ? segs(r < 0.15 ? 5 : 12) - (r < 0.15 && lite.share < 0.7 ? 1 : 0) : 32).scale(x, y, z), m);
export const ring = (r: number, t: number, m: Material, arc = PI * 2) => mesh(new TorusGeometry(r, t, lite.on ? 5 : 20, lite.on ? 24 : 90, arc), m);
export const tube = (p: [number, number, number][], r: number, m: Material, closed = false) => mesh(new TubeGeometry(new CatmullRomCurve3(p.map((q) => V(...q)), closed), p.length * (lite.on ? (lite.share < 0.8 ? 1 : 3) : 12), r, lite.on ? (lite.share < 0.8 ? 4 : 6) : 14, closed), m);
export const lathe = (p: [number, number][], m: Material, n = lite.on ? 22 : 72) => mesh(new LatheGeometry(p.map(([x, y]) => new Vector2(x, y)), n), m);
export const cut = (p: [number, number][], d: number, m: Material, bevel = 0.02) => { const s = new Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return mesh(new ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: lite.on ? 1 : 3, curveSegments: 24 }), m); };
export const put = <T extends Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); return o; };
export const all = (...m: Object3D[]) => { const g = new Group(); for (const o of m) g.add(o); return g; };
export const many = (n: number, f: (i: number) => Object3D) => all(...[...Array(n)].map((_, i) => f(i)));
/** The same twine with its twist painted on: a picture of one short length, used over and over. */
function laid(p: [number, number, number][], r: number, c: string, closed: boolean) {
  const k = new CatmullRomCurve3(p.map((q) => V(...q)), closed), thick = r > 0.1, lays = thick ? 1 : 3, n = Math.max(20, Math.round(k.getLength() / (r * 4.5 * lays))), sides = thick ? 6 : 4, g = new TubeGeometry(k, n, r * 1.05, sides, closed).toNonIndexed(), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 6) { let low = 9; for (let j = 0; j < 6; j++) low = Math.min(low, uv.getX(i + j)); for (let j = 0; j < 6; j++) uv.setXY(i + j, uv.getY(i + j), uv.getX(i + j) > low + 1e-6 ? 1 : 0); }
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return mesh(g, keep(`laid${c}${lays}`, () => { const one = new Color(c), deep = one.clone().multiplyScalar(0.34), m = new MeshPhysicalMaterial({ roughness: 0.95, side: DoubleSide, map: woven(48, 48, (x, y) => { const q = (((x * 3 + y * lays) % 1) + 1) % 1; return deep.clone().lerp(one, pow(sin(q * PI), 0.45)); }) }); m.map!.userData.grain = false; return m; }));
}
/** Twine, twisted, along a line. */
export const twine = (p: [number, number, number][], r: number, c = '#c2a56c', closed = false) => { if (lite.load) return laid(p, r, c, closed); if (lite.on) return tube(p, r, plain(c, 0.95), closed); const k = new CatmullRomCurve3(p.map((q) => V(...q)), closed), n = Math.ceil(k.getLength() / r / 1.6), f = k.computeFrenetFrames(n, closed); return all(...[0, 1, 2].map((s) => { const q = [...Array(n + (closed ? 0 : 1))].map((_, i) => { const a = i * 0.75 + s * 2.094, v = k.getPointAt(i / n); return v.addScaledVector(f.normals[i], cos(a) * r * 0.5).addScaledVector(f.binormals[i], sin(a) * r * 0.5); }); return mesh(new TubeGeometry(new CatmullRomCurve3(q, closed), n * 2, r * 0.56, 7, closed), plain(c, 0.95)); })); };
/** Twine round a bundle that lies along x. */
export const tied = (x: number, h: number, d: number, y: number, r = 0.03, c?: string) => twine([...Array(20)].map((_, i) => { const a = (i / 20) * 2 * PI, k = 0.35; return [x + 0.01 * sin(i), y + sign(sin(a)) * pow(abs(sin(a)), k) * h, sign(cos(a)) * pow(abs(cos(a)), k) * d]; }), r, c, true);
export const some = (i: number, k = 1) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
