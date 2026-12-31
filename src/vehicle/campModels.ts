import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type P = [number, number, number];
const M = (color: string, o = {}) => new MeshStandardMaterial({ color, roughness: 0.92, side: DoubleSide, ...o });
const steel = M('#2f3336', { roughness: 0.5, metalness: 0.5 }), alu = M('#a9afb0', { roughness: 0.4, metalness: 0.6 }), strap = M('#2b2a28'), wood = M('#a77f55'), ochre = M('#c99a4e'), cream = M('#e9dfc6'), green = M('#5b6f4e'), red = M('#b5533c'), lining = M('#e7c9a0'), black = M('#26282a', { roughness: 0.6 }), blue = M('#3c6e8f');
/** These two shine after dark. */
const canvas = M('#c99a4e', { emissive: '#d9822f', emissiveIntensity: 0 }), flame = M('#ffe3a8', { emissive: '#ffb84d', emissiveIntensity: 0 });
export function glow(on: number) { canvas.emissiveIntensity = on * 0.28; flame.emissiveIntensity = 0.05 + on * 2.8; }

/** Many small parts, drawn as one mesh for each material. */
export class Bits {
  private by = new Map<Material, BufferGeometry[]>();
  put(geo: BufferGeometry, m: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    this.by.set(m, [...(this.by.get(m) ?? []), g]);
  }
  /** From one point to another. */
  bar(a: P, b: P, r: number, m: Material) {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new CylinderGeometry(r, r, d.length(), 8);
    g.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())));
    this.put(g, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  block(w: number, h: number, d: number, m: Material, x: number, y: number, z: number, r = 0.01) { this.put(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z); }
  /** Between four corners, sagging a little in the middle. */
  cloth(a: P, b: P, c: P, d: P, m: Material, sag = 0.03, n = 8) {
    const pos: number[] = [], idx: number[] = [], A = new Vector3(...a), B = new Vector3(...b), C = new Vector3(...c), D = new Vector3(...d), out = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), p = new Vector3(), q = new Vector3();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const s = i / n, t = j / n;
      p.lerpVectors(A, B, s).lerp(q.lerpVectors(D, C, s), t).addScaledVector(out, sag * Math.sin(s * Math.PI) * Math.sin(t * Math.PI)); pos.push(p.x, p.y, p.z);
      if (i < n && j < n) { const o = j * (n + 1) + i; idx.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
    this.put(g, m);
  }
  roll(r: number, l: number, m: Material, x: number, y: number, z: number) {
    this.put(new CylinderGeometry(r, r, l, 20), m, x, y, z, 0, 0, Math.PI / 2);
    for (const k of [1, -1]) { for (const e of [0.35, 0.62, 0.86]) this.put(new TorusGeometry(r * e, 0.005, 4, 18), strap, x + k * (l / 2 + 0.001), y, z, 0, Math.PI / 2); this.put(new TorusGeometry(r + 0.004, 0.011, 5, 22), strap, x + k * l * 0.27, y, z, 0, Math.PI / 2); }
  }
  lantern(x: number, y: number, z: number) {
    this.put(new CylinderGeometry(0.05, 0.055, 0.03, 14), black, x, y + 0.015, z); this.put(new CylinderGeometry(0.038, 0.038, 0.1, 14), flame, x, y + 0.08, z);
    this.put(new CylinderGeometry(0.03, 0.048, 0.03, 14), black, x, y + 0.145, z); this.put(new TorusGeometry(0.04, 0.004, 5, 14, Math.PI), black, x, y + 0.16, z);
  }
  group() {
    const g = new Group();
    for (const [m, parts] of this.by) { const o = new Mesh(mergeGeometries(parts), m); o.castShadow = o.receiveShadow = true; g.add(o); for (const p of parts) p.dispose(); }
    return g;
  }
}

/** Over the cab, and short enough to leave room for a row of lamps in front of it. In the truck's own terms. */
export function campRack(packed: boolean) {
  const b = new Bits(), y = 1.85, z0 = 0.42, z1 = 0.95;
  for (const k of [1, -1]) {
    for (const [h, r] of [[0, 0.013], [0.09, 0.011]]) b.bar([k * 0.55, y + h, z0], [k * 0.55, y + h, z1], r, steel);
    for (const z of [z0 + 0.02, z1 - 0.02]) b.bar([k * 0.55, 1.7, z], [k * 0.55, y + 0.09, z], 0.011, steel);
  }
  for (const z of [z0, z1]) b.bar([-0.55, y + 0.09, z], [0.55, y + 0.09, z], 0.011, steel);
  for (let i = 0; i < 5; i++) { const z = z0 + (i * (z1 - z0)) / 4; b.bar([-0.55, y, z], [0.55, y, z], 0.009, steel); }
  if (packed) {
    b.roll(0.135, 1, ochre, 0, y + 0.145, 0.57); b.roll(0.11, 0.62, red, 0.17, y + 0.12, 0.825);
    b.block(0.22, 0.18, 0.2, green, -0.33, y + 0.1, 0.83, 0.03); b.block(0.225, 0.02, 0.06, strap, -0.33, y + 0.195, 0.83);
  }
  return b.group();
}

/** Half as wide, half as long and as tall as the tent is. */
export const TENT = { w: 0.86, l: 1.15, h: 1.25 };
/** Where the stool goes, from the middle of the tent, with the table beside it on the side away from the tent. */
export const STOOL = { x: 1.55, z: 1.75, top: 0.45, turn: 0.2 };
/** A ridge tent, the open end towards +z, and somewhere to sit outside. `side` is 1 or −1. */
export function campsite(side: number) {
  const b = new Bits(), { w, h, l } = TENT;
  b.block(w * 2 - 0.04, 0.03, l * 2, green, 0, 0.045, 0, 0.005);
  for (const k of [1, -1]) {
    b.cloth([0, h, l], [0, h, -l], [k * w, 0.03, -l], [k * w, 0.03, l], canvas, k * -0.05);
    b.cloth([0, h, -l], [0, h, -l], [k * w, 0.03, -l], [0, 0.02, -l - 0.12], canvas, 0);
    b.cloth([0, h - 0.01, l], [k * 0.3, h * 0.68, l + 0.02], [k * w, 0.03, l], [k * 0.6, 0.03, l + 0.04], canvas, 0.02); // tied back
    b.block(0.05, 0.05, 0.05, cream, k * 0.47, 0.5, l + 0.04, 0.015);
    for (const z of [l, 0, -l]) { b.bar([k * w, 0.07, z], [k * (w + 0.28), 0, z], 0.004, cream); b.bar([k * (w + 0.28), 0.09, z], [k * (w + 0.24), -0.08, z], 0.01, wood); }
  }
  for (const k of [1, -1]) { b.bar([0, h + 0.05, k * l], [0, -0.05, k * l], 0.016, wood); b.bar([0, h, k * l], [0, 0, k * (l + 0.92)], 0.004, cream); }
  b.bar([0, h, l], [0, h, -l], 0.012, wood);
  // The bed
  b.block(0.62, 0.05, 1.85, lining, 0.32, 0.085, -0.02, 0.02); b.block(0.56, 0.11, 1.4, red, 0.32, 0.16, -0.16, 0.05); b.block(0.56, 0.05, 0.26, cream, 0.32, 0.225, 0.43, 0.02); b.block(0.4, 0.11, 0.25, cream, 0.32, 0.17, 0.72, 0.05);
  b.lantern(-0.32, 0.06, 0.35);
  // The stool, and a low table with a stove on it
  const g = b.group(), o = new Bits(), t = STOOL.top, q = side * 0.68;
  o.block(0.4, 0.03, 0.34, blue, 0, t - 0.015, 0);
  for (const k of [1, -1]) { o.bar([k * 0.18, t - 0.03, 0.15], [k * 0.18, -0.04, -0.16], 0.011, wood); o.bar([k * 0.15, t - 0.03, -0.15], [k * 0.15, -0.04, 0.16], 0.011, wood); }
  o.block(0.52, 0.02, 0.36, wood, q, 0.27, 0.16, 0.006); for (const x of [-0.22, 0.22]) for (const z of [0.02, 0.3]) o.bar([q + x, 0.27, z], [q + x, -0.05, z], 0.01, wood);
  const s = q - side * 0.12;
  o.put(new CylinderGeometry(0.075, 0.085, 0.05, 16), blue, s, 0.305, 0.16); o.put(new CylinderGeometry(0.085, 0.08, 0.09, 18), alu, s, 0.38, 0.16); o.put(new SphereGeometry(0.014, 8, 6), black, s, 0.435, 0.16); o.bar([s, 0.4, 0.24], [s, 0.41, 0.38], 0.008, black);
  o.lantern(q + side * 0.15, 0.28, 0.22);
  const seat = o.group(); seat.position.set(side * STOOL.x, 0, STOOL.z); seat.rotation.y = side * STOOL.turn; g.add(seat);
  return g;
}

/** Just the shape of it, for finding somewhere it'll go. */
export function outline(side: number, m: Material) {
  const { w, h, l } = TENT, b = new Bits();
  for (const k of [1, -1]) { b.cloth([0, h, l], [0, h, -l], [k * w, 0.04, -l], [k * w, 0.04, l], m, 0, 1); b.cloth([0, h, k * l], [0, h, k * l], [w, 0.04, k * l], [-w, 0.04, k * l], m, 0, 1); }
  b.block(0.4, 0.42, 0.34, m, side * STOOL.x, 0.23, STOOL.z); b.block(0.52, 0.24, 0.36, m, side * (STOOL.x + 0.66), 0.14, STOOL.z + 0.02);
  const g = b.group(); for (const o of g.children) { o.castShadow = o.receiveShadow = false; o.renderOrder = 5; }
  return g;
}
