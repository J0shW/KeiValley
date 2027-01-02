import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshPhysicalMaterial, Quaternion, Vector3, type MeshPhysicalMaterialParameters } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const noise3 = new ImprovedNoise();
/** -1 to 1, or near enough. */
export const noise = (x: number, y: number, z = 0) => noise3.noise(x + 31.7, y + 11.3, z + 5.9);
export const rough = (x: number, y: number, z = 0) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.27 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.13;
export const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cache = new Map<string, Color>();
export const hue = (c: string) => { let k = cache.get(c); if (!k) cache.set(c, (k = new Color(c))); return k; };
export const blend = (a: Color, b: Color | string, t: number) => a.clone().lerp(typeof b === 'string' ? hue(b) : b, Math.min(1, Math.max(0, t)));
/** Something between the colours listed, by how far along. */
export const ramp = (t: number, ...stops: [number, string][]) => { let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++; return blend(hue(stops[i][1]), stops[i + 1][1], (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0])); };

export const skin = (o: MeshPhysicalMaterialParameters = {}) => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, side: DoubleSide, ...o });

/** Turned on to make the same things with as few points as will do. `n` is how many there would have been. */
export const lite: { on: boolean; /** For the truck bed rather than the dashboard: wood keeps its grain and rope its twist. */ load: boolean; as: [number, number] | null; /** How many of the usual points, for the smallest things. */ share: number } = { on: false, load: false, as: null, share: 1 };
/** For round things made in the kit. */
export const segs = (n: number) => Math.max(4, Math.round(n * lite.share));
/** For when just so many points are wanted in the light copy. The paint's as fine as ever. */
export const lean = <T>(nu: number, nv: number, make: () => T) => { lite.as = [nu, nv]; const m = make(); lite.as = null; return m; };
export const few = (n: number, k = 2.2) => (lite.on ? Math.max(3, Math.min(n, Math.round(k * Math.pow(n, 0.43) * lite.share))) : n);

/** A sheet of points, u across and v along, each with a place and a colour. Fine enough that the colour can carry the detail. */
export function sheet(nu: number, nv: number, at: (u: number, v: number, out: Vector3) => void, paint: (u: number, v: number, p: Vector3) => Color, material = skin()) {
  const full = { nu, nv, at, paint }; [nu, nv] = lite.on && lite.as ? lite.as : [few(nu), few(nv)];
  const p = new Float32Array((nu + 1) * (nv + 1) * 3), c = new Float32Array(p.length), index: number[] = [], V = new Vector3();
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) { at(i / nu, j / nv, V); V.toArray(p, k); paint(i / nu, j / nv, V).toArray(c, k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; index.push(a, d, b, b, d, e); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('color', new BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
  // No seam where the two edges meet
  const n = g.attributes.normal as BufferAttribute, A = new Vector3(), B = new Vector3();
  for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; if (new Vector3().fromArray(p, a * 3).distanceTo(new Vector3().fromArray(p, b * 3)) < 1e-4) { A.fromBufferAttribute(n, a).add(B.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, A.x, A.y, A.z); n.setXYZ(b, A.x, A.y, A.z); } }
  const m = new Mesh(g, material); m.castShadow = m.receiveShadow = true; m.userData.full = full; g.userData.nu = nu; return m;
}

/** Something round, along a line: `line` is where the middle goes, `r` how thick it is there and in which direction. */
export function along(line: (t: number) => Vector3, r: (t: number, a: number) => number, paint: (t: number, a: number, p: Vector3) => Color, material = skin(), nu = 120, nv = 160) {
  const q = new Quaternion(), up = new Vector3(0, 1, 0), d = new Vector3(), c = new Vector3();
  let last = -1;
  return sheet(nu, nv, (u, v, out) => {
    if (v !== last) { c.copy(line(v)); d.copy(line(Math.min(1, v + 0.005))).sub(line(Math.max(0, v - 0.005))).normalize(); q.setFromUnitVectors(up, d); last = v; }
    const a = u * Math.PI * 2, k = r(v, a); out.set(Math.cos(a) * k, 0, Math.sin(a) * k).applyQuaternion(q).add(c);
  }, (u, v, p) => paint(v, u * Math.PI * 2, p), material);
}

/** A leaf or a petal from the origin, out along +x and bending as it goes. */
export function leaf(o: { long: number; wide: number; shape?: (t: number) => number; lift?: number; droop?: number; fold?: number; ruffle?: number; paint: (t: number, s: number) => Color; gloss?: number }) {
  const { long, wide, shape = (t) => Math.sin(Math.PI * Math.pow(t, 0.7)), lift = 0, droop = 0, fold = 0.15, ruffle = 0 } = o;
  return sheet(18, 50, (u, v, out) => {
    const s = u * 2 - 1, w = wide * shape(v); let x = 0, y = 0; const n = 12; for (let i = 0; i < n; i++) { const a = lift - droop * ((i + 0.5) / n) * v; x += Math.cos(a) * (long * v) / n; y += Math.sin(a) * (long * v) / n; }
    out.set(x, y + Math.abs(s) * w * fold + noise(v * 7, s * 2) * ruffle * Math.abs(s), s * w);
  }, (u, v) => o.paint(v, u * 2 - 1), skin({ roughness: o.gloss ?? 0.65 }));
}
export const group = (...m: (Mesh | Group)[]) => { const g = new Group(); for (const o of m) g.add(o); return g; };
export const turned = <T extends Mesh | Group>(m: T, x: number, y: number, z: number, at: [number, number, number] = [0, 0, 0], s = 1) => { m.rotation.set(x, y, z, 'YXZ'); m.position.set(...at); m.scale.setScalar(s); return m; };
