import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShapeUtils, Vector2, Vector3, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, noise, seeded } from '../core/math';
import { Kit } from './Kit';
import { foliageMaterial } from './materials';
import type { Terrain } from './Terrain';
import { offset, paddyDistance, type Paddy } from './terraces';
import { sheaf } from './Vegetation';
import { paddyWaterMaterial, RICE_TO } from './Water';

/** Everything that makes a terrace out of a levelled shape: banks, water, rice, and something solid to drive on. */

/** The bank in section, from in the water to the foot of the far side: metres out from the water's edge, and up from the field's own level. */
const SECTION = [[-0.3, -0.5], [-0.05, -0.02], [0.1, 0.07], [0.45, 0.12], [0.78, 0.08], [0.98, -0.1], [1.45, -2.9]];
/** The same for wheels and feet. Gentle enough on the inside that a truck can always get out. */
const RUN = 1.15, TOP = 0.11, BED = 0.38, WIDE = 0.86;
const PATH = '#d8c690', TURF = ['#a9b45c', '#a0ad54', '#b0b766'];

interface Bed { edge: Float32Array; tris: number[] }
const beds = new WeakMap<Paddy, Bed>();
/** The shape as triangles, worked out the first time it's needed. */
function bedOf(p: Paddy) {
  let b = beds.get(p);
  if (!b) {
    const edge = offset(p.edge, 0.12), pts: Vector2[] = [];
    for (let i = 0; i < edge.length; i += 2) pts.push(new Vector2(edge[i], edge[i + 1]));
    beds.set(p, (b = { edge, tris: ShapeUtils.triangulateShape(pts, []).flatMap(([a, b, c]) => [a, c, b]) }));
  }
  return b;
}

/** Rings of points round a field, joined into a surface. `at` gives x, y, z for a point `k` along ring `r`. */
function skin(n: number, rings: number, at: (k: number, r: number, out: number[]) => void, uv: (k: number, r: number) => [number, number]) {
  const pos: number[] = [], tex: number[] = [], idx: number[] = [];
  for (let k = 0; k <= n; k++) for (let r = 0; r < rings; r++) { at(k % n, r, pos); tex.push(...uv(k, r)); }
  for (let k = 0; k < n; k++) for (let r = 0; r < rings - 1; r++) { const a = k * rings + r, b = a + rings; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(tex), 2)); g.setIndex(idx);
  g.computeVertexNormals();
  // The last of the loop lies on the first, and should be lit the same
  const N = g.attributes.normal;
  for (let r = 0; r < rings; r++) { const a = r, b = n * rings + r, v = new Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

/** Turf banks with a trodden top, and what they and the bed are solid with. */
export function bank(kit: Kit, terrain: Terrain, p: Paddy) {
  const n = p.edge.length / 2, rings = SECTION.map(([o]) => offset(p.edge, o)), lumps = [...Array(n)].map((_, k) => noise(p.edge[k * 2] * 0.6, p.edge[k * 2 + 1] * 0.6));
  let long = 0; const along = [0];
  for (let k = 0; k < n; k++) { const j = ((k + 1) % n) * 2; along.push((long += Math.hypot(p.edge[j] - p.edge[k * 2], p.edge[j + 1] - p.edge[k * 2 + 1]))); }
  const turf = skin(n, SECTION.length, (k, r, out) => out.push(rings[r][k * 2] - p.x, SECTION[r][1] + (r > 0 && r < 6 ? lumps[k] * 0.06 : 0), rings[r][k * 2 + 1] - p.z), (k, r) => [along[k], SECTION[r][0] - Math.max(0, r - 5) * 2.6]);
  const tint = TURF[Math.abs(Math.round(p.x + p.z)) % 3];
  kit.geo('turf', tint, turf, p.x, p.level, p.z);
  const path = [offset(p.edge, 0.3), offset(p.edge, 0.6)];
  // Worn through in places, where people stop to look
  kit.geo('turf', PATH, skin(n, 2, (k, r, out) => { const w = lumps[k] > -0.25 ? 1 : 0.15, i = k * 2; out.push((path[0][i] + path[1][i]) / 2 + ((r ? 1 : -1) * w * (path[1][i] - path[0][i])) / 2 - p.x, 0.14 + lumps[k] * 0.06, (path[0][i + 1] + path[1][i + 1]) / 2 + ((r ? 1 : -1) * w * (path[1][i + 1] - path[0][i + 1])) / 2 - p.z); }, (k, r) => [along[k], r * 0.4]), p.x, p.level, p.z);

  const { edge, tris } = bedOf(p), foot = offset(p.edge, -RUN), out = offset(p.edge, WIDE), far = offset(p.edge, WIDE + RUN), pts: number[] = [], idx: number[] = [...tris], bed = p.level - BED, top = p.level + TOP;
  for (let k = 0; k < n; k++) pts.push(edge[k * 2], bed, edge[k * 2 + 1]);
  // Down to whatever is outside, if it's near enough to climb up from; otherwise it's a drop
  const beyond = [...Array(n)].map((_, k) => terrain.heightAt(far[k * 2], far[k * 2 + 1]) - 0.03);
  for (const [ring, y] of [[foot, () => bed], [p.edge, () => top], [out, () => top], [far, (k: number) => (beyond[k] > top - 0.95 ? Math.min(beyond[k], top) : top - 2.2)]] as const) for (let k = 0; k < n; k++) pts.push(ring[k * 2], y(k), ring[k * 2 + 1]);
  for (let r = 1; r < 4; r++) for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + ((k + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
  kit.mesh(new Float32Array(pts), new Uint32Array(idx));
}

/** Water standing in some fields, or whatever is there when it's been let out. */
export function flood(fields: Paddy[]) {
  return new Mesh(mergeGeometries(fields.map((p) => {
    const { edge, tris } = bedOf(p), n = edge.length / 2, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { pos[k * 3] = edge[k * 2]; pos[k * 3 + 1] = p.level - 0.14; pos[k * 3 + 2] = edge[k * 2 + 1]; }
    // Every field has been planted on a day of its own, and its rows run its own way
    const g = new BufferGeometry(), { dx, dz } = lie(p), row = new Float32Array(n * 3), day = seeded(Math.round(p.x * 7 + p.z * 13) >>> 0)();
    for (let k = 0; k < n; k++) row.set([dx, dz, day], k * 3);
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aRow', new BufferAttribute(row, 3)); g.setIndex(tris);
    return g;
  }))!, (water ??= paddyWaterMaterial(true)));
}
let water: Material | null = null;

/** Which way a field is longest. */
export function lie(p: Paddy) {
  let xx = 0, zz = 0, xz = 0;
  for (let i = 0; i < p.edge.length; i += 2) { const x = p.edge[i] - p.x, z = p.edge[i + 1] - p.z; xx += x * x; zz += z * z; xz += x * z; }
  const a = 0.5 * Math.atan2(2 * xz, xx - zz);
  return { dx: Math.cos(a), dz: Math.sin(a) };
}

/** Metres across one piece of a field's rice. */
const PIECE = 30;
/** Rice is drawn leaf by leaf to here, then more simply, and past that the water is coloured in to match. */
const CLOSE = 24, SIMPLE = 118;
interface Piece { mesh: InstancedMesh; x: number; z: number; r: number; /** Grass along the banks, rather than rice. */ weeds: boolean }
/** Rice in all the fields anywhere near. */
class Rice {
  private pieces = new Set<Piece>();
  private made: { near: BufferGeometry; far: BufferGeometry; mat: Material; weed: BufferGeometry; wild: Material } | null = null;
  private get kind() { return (this.made ??= { near: sheaf(10, 0.0095), far: sheaf(4, 0.03), mat: foliageMaterial(null, 0.14, 'rice'), weed: sheaf(5, 0.012), wild: foliageMaterial(null, 0.11, 'green') }); }

  /** Plant some fields. Gives back what was planted, to be pulled up again with `clear`. */
  *plant(fields: Paddy[], parent: Group): Generator<void, Piece[]> {
    const cells = new Map<string, { m: number[]; c: number[]; x: number; z: number; weeds: boolean }>(), at = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pos = new Vector3(), size = new Vector3(), tint = new Color(), out: Piece[] = [];
    const bin = (x: number, z: number, weeds: boolean) => {
      const ix = Math.floor(x / PIECE), iz = Math.floor(z / PIECE), key = `${ix},${iz},${weeds}`; let c = cells.get(key);
      if (!c) cells.set(key, (c = { m: [], c: [], x: (ix + 0.5) * PIECE, z: (iz + 0.5) * PIECE, weeds }));
      return c;
    };
    for (const p of fields) {
      const r = seeded(Math.round(p.x * 7 + p.z * 13) >>> 0), { dx, dz } = lie(p), half = Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2, base = new Color(['#8ba04a', '#7a9443', '#9ba551', '#849c47'][Math.floor(r() * 4)]);
      for (let v = -half; v < half; v += 0.84) for (let u = -half; u < half; u += 0.62) {
        const x = p.x + u * dx - v * dz + (r() - 0.5) * 0.1, z = p.z + u * dz + v * dx + (r() - 0.5) * 0.1;
        if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1 || paddyDistance(p, x, z) > -0.42) continue;
        const c = bin(x, z, false);
        at.compose(pos.set(x, p.level - 0.2, z), q.setFromAxisAngle(up, r() * 6.28), size.setScalar(0.95 + r() * 0.4)).toArray(c.m, c.m.length);
        tint.copy(base).multiplyScalar((0.9 + r() * 0.2) * (1 + fbm(x * 0.08, z * 0.08, 2) * 0.22)).toArray(c.c, c.c.length);
      }
      for (const [off, gap, y] of [[0.1, 0.24, 0.02], [0.72, 0.22, 0.03], [0.98, 0.2, -0.18], [1.14, 0.26, -0.6]]) for (const { x, z } of alongBank(p, gap, r, off)) {
        const c = bin(x, z, true), s = 0.45 + r() * 0.55;
        at.compose(pos.set(x + (r() - 0.5) * 0.1, p.level + y, z + (r() - 0.5) * 0.1), q.setFromAxisAngle(up, r() * 6.28), size.set(s * 1.15, s * (y < -0.1 ? 1.2 : 0.85), s * 1.15)).toArray(c.m, c.m.length);
        tint.set(r() < 0.3 ? '#b3a95c' : '#8ea04a').multiplyScalar(0.85 + r() * 0.3).toArray(c.c, c.c.length);
      }
      yield;
    }
    for (const c of cells.values()) {
      const mesh = new InstancedMesh(c.weeds ? this.kind.weed : this.kind.far, c.weeds ? this.kind.wild : this.kind.mat, c.m.length / 16);
      mesh.instanceMatrix.array.set(c.m); mesh.setColorAt(0, tint); mesh.instanceColor!.array.set(c.c);
      mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.visible = false;
      parent.add(mesh); const piece = { mesh, x: c.x, z: c.z, r: PIECE * 0.6, weeds: c.weeds }; out.push(piece); this.pieces.add(piece);
      yield;
    }
    return out;
  }
  clear(piece: Piece) { this.pieces.delete(piece); }

  /** Left out of pictures of the map, and such. */
  show(on: boolean) { for (const p of this.pieces) p.mesh.layers.mask = on ? 1 : 0; }
  update(eye: Vector3, light: boolean) {
    const most = light ? SIMPLE * 0.72 : SIMPLE, close = light ? CLOSE * 0.5 : CLOSE;
    RICE_TO.value = most;
    for (const p of this.pieces) { const d = Math.hypot(p.x - eye.x, p.z - eye.z) - p.r; p.mesh.visible = d < (p.weeds ? most * 0.55 : most); if (!p.weeds) p.mesh.geometry = d < close ? this.kind.near : this.kind.far; }
  }
}
export const rice = new Rice();

/** Evenly spaced spots along the top of a field's bank. */
export function* alongBank(p: Paddy, gap: number, r: () => number, off = 0.44): Generator<{ x: number; z: number }> {
  const top = offset(p.edge, off), n = top.length;
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, l = Math.hypot(top[j] - top[i], top[j + 1] - top[i + 1]); for (let k = l / gap; k > r(); k--) { const t = r(); yield { x: top[i] + (top[j] - top[i]) * t, z: top[i + 1] + (top[j + 1] - top[i + 1]) * t }; } }
}
