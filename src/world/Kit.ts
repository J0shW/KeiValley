import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Group, Matrix4, Mesh, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Physics, RAPIER } from '../core/Physics';
import { buildMaterial, mute, type BuildMaterial } from './materials';
import type { Seat } from './seats';

const CHUNK = 80;

/** Somewhere that shines: after dark, or always. */
export interface Lamp {
  at: Vector3; power: number; always: boolean;
  /** Metres above whatever it shines on. */
  up?: number;
  /** Part of a bridge or a tunnel: lights the road there, and nothing above or below. */
  deck?: boolean;
}

export interface Place {
  rx?: number; ry?: number; rz?: number;
  /** Also create a matching collider. */
  solid?: boolean;
  /** Collider that the camera should see straight through (poles, posts). */
  thin?: boolean;
  /** A different colour for some of it, by where it is on the part. */
  tone?: (x: number, y: number, z: number) => string | undefined;
}

/** Box whose UVs are measured in metres, so textures keep their real-world scale. */
export function metreBox(w: number, h: number, d: number) {
  const g = new BoxGeometry(w, h, d);
  const uv = g.attributes.uv as BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}

/** The same, with enough corners along it to bend over the ground. */
function longBox(w: number, h: number, d: number) {
  const n = (l: number) => Math.max(1, Math.min(40, Math.ceil(l / 0.8))), nw = n(w), nd = n(d), g = new BoxGeometry(w, h, d, nw, 1, nd), uv = g.attributes.uv as BufferAttribute, dims = [[d, h, nd, 1], [d, h, nd, 1], [w, d, nw, nd], [w, d, nw, nd], [w, h, nw, 1], [w, h, nw, 1]];
  let i = 0; for (const [a, b, p, q] of dims) for (let k = (p + 1) * (q + 1); k > 0; k--, i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b);
  return g;
}

/** Which way each of a box's 24 corners faces: axis, then the two axes across it. */
const AXES = [[0, 2, 1], [1, 0, 2], [2, 0, 1]];

/**
 * The same box with its edges planed off. It has no more corners than a plain one: the bevels are
 * strips joining neighbouring faces, so light rolls over the edge as it does on the truck.
 */
export function bevelBox(w: number, h: number, d: number, b: number) {
  const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const at = (axis: number, s: number, su: number, sv: number) => axis * 8 + (s > 0 ? 4 : 0) + (su > 0 ? 2 : 0) + (sv > 0 ? 1 : 0);
  for (const [n, u, v] of AXES) for (const s of [-1, 1]) for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const p = [0, 0, 0], q = [0, 0, 0];
    p[n] = s * half[n]; p[u] = su * (half[u] - b); p[v] = sv * (half[v] - b); q[n] = s;
    pos.push(...p); nor.push(...q);
    // Same directions as three's own box, so textures lie the way they always did
    const du = n === 1 ? p[u] : n === 0 ? -s * p[u] : s * p[u], dv = n === 1 ? -s * p[v] : p[v];
    uv.push(half[u] + du, half[v] + dv);
  }
  const tri = (a: number, c: number, e: number) => {
    const P = (i: number) => pos.slice(i * 3, i * 3 + 3), [A, B, C] = [P(a), P(c), P(e)], x = B.map((k, i) => k - A[i]), y = C.map((k, i) => k - A[i]);
    const out = (x[1] * y[2] - x[2] * y[1]) * (A[0] + B[0] + C[0]) + (x[2] * y[0] - x[0] * y[2]) * (A[1] + B[1] + C[1]) + (x[0] * y[1] - x[1] * y[0]) * (A[2] + B[2] + C[2]);
    if (out > 0) idx.push(a, c, e); else idx.push(a, e, c);
  };
  // A corner of the box (one sign per axis) as seen by one of its three faces
  const corner = (n: number, s: number[]) => at(n, s[n], s[AXES[n][1]], s[AXES[n][2]]);
  for (let n = 0; n < 3; n++) for (const s of [-1, 1]) {
    const [a, c, e, f] = [at(n, s, -1, -1), at(n, s, 1, -1), at(n, s, 1, 1), at(n, s, -1, 1)];
    tri(a, c, e); tri(a, e, f);
    const m = (n + 1) % 3, k = (n + 2) % 3;
    for (const t of [-1, 1]) {
      const lo = [0, 0, 0], hi = [0, 0, 0];
      lo[n] = hi[n] = s; lo[m] = hi[m] = t; lo[k] = -1; hi[k] = 1;
      tri(corner(n, lo), corner(n, hi), corner(m, hi)); tri(corner(n, lo), corner(m, hi), corner(m, lo));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z]));
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

/** Something solid, remembered so that copies of it can be put down elsewhere. */
interface Solid { desc: RAPIER.ColliderDesc; at: Matrix4; kind: SolidKind; foot?: Foot }
/** Where something touches the ground, as [x, z] on the plot. */
type Foot = [number, number] | null;
/** What the land does around a building. */
export interface Lie { /** Height of whatever you'd stand on. */ height(x: number, z: number): number; /** Metres to the edge of the nearest road; less than nothing on it. */ road(x: number, z: number): number }
/** `sight` is a roof, an awning or a sign: nothing bumps into it, but the camera has to keep out from behind it. */
type SolidKind = 'wall' | 'thin' | 'sight';
/** How high something has to come, and how broad it has to be, to hide anybody; and how big a lump can be, in metres. */
const TALL = 1.15, BROAD = 0.45, LONG = 1, LUMP = 2.4;
/** One building, sign or post, worked out once and then stamped wherever it's wanted. */
export interface Mould { parts: Part[]; /** Things too small to be worth drawing from down the street. */ fine: Part[]; solids: Solid[]; lamps: (Lamp & { foot?: Foot })[]; seats: (Seat & { foot?: Foot })[] }
interface Part { mat: BuildMaterial; geo: BufferGeometry }

/** Geometry already in place, or a stamp still to be moved to where it goes. */
interface Piece { geo: BufferGeometry; at?: Matrix4; base?: number; shade?: number }

const BEVELLED = new Set<BuildMaterial>(['plain', 'timber', 'planks', 'plaster', 'concrete', 'block', 'stone', 'metal']);

/**
 * Builds static scenery out of simple parts. Parts are positioned relative to a nestable
 * local frame, then merged per material and map chunk so hundreds of details cost few draw calls.
 */
export class Kit {
  private buckets = new Map<string, { mat: BuildMaterial; geos: Piece[] }>();
  private frame = new Matrix4();
  private depth = 0;
  /** Ground level of the plot being built, so dirt knows where to splash. */
  private floor = -1e3;
  private col = new Color();
  private parts = 0;
  /** Places that shine after dark. */
  readonly lamps: Lamp[] = [];
  /** Places to sit down. */
  readonly seats: Seat[] = [];

  /** Everything solid put down so far, so it can be taken up again. */
  readonly colliders: RAPIER.Collider[] = [];
  private solids: Solid[] | null = null;
  /** While making a mould: where the thing being made will touch the ground, or 'all' for something that lies along it. */
  private foot: Foot | 'all' = null;
  private lying = false;

  /** How far the ground here is above (or below) the level of the plot. */
  private rise(x: number, z: number, level: number) { if (!this.land) return 0; const d = this.land.height(x, z) - level; return Math.abs(d) < 1.6 ? d : 0; }
  /** Like `at`, for something that stands on the ground by itself: it goes wherever the ground is, not the building's floor. */
  stand(x: number, z: number, ry: number, fn: () => void) {
    const o = this.toWorld(x, 0, z), loose = !this.foot && !this.lying && this.floor > -1e3 && Math.abs(o.y - this.floor) < 0.02;
    if (!loose) { this.at(x, 0, z, ry, fn); return; }
    if (this.solids) { this.foot = [o.x, o.z]; this.at(x, 0, z, ry, fn); this.foot = null; return; }
    const up = this.rise(o.x, o.z, this.floor), was = this.floor; this.floor += up; this.foot = [o.x, o.z]; this.at(x, up, z, ry, fn); this.foot = null; this.floor = was;
  }
  /** Everything `fn` makes lies along the ground and bends with it: paving, gutters, paint. Heights are above the ground. */
  lie(fn: () => void) { const was = this.lying, foot = this.foot; this.lying = true; this.foot = 'all'; fn(); this.lying = was; this.foot = foot; }
  /** Paving: `w` by `d` metres of it, `lift` above the ground. `reach` carries the front on until it meets a road, if there's one within so many metres. */
  lay(mat: BuildMaterial, color: string, w: number, d: number, x: number, z: number, o: { lift?: number; deep?: number; reach?: number; tone?: Place['tone'] } = {}) {
    const lift = o.lift ?? 0.035, deep = o.deep ?? 0.3, nx = Math.max(2, Math.ceil(w / 0.75)), nz = Math.max(2, Math.ceil(d / 0.75)), ahead = o.reach && this.land ? Math.ceil(o.reach / 0.4) : 0, rows = nz + ahead, W = nx + 1;
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], level = this.floor;
    for (let i = 0; i <= nx; i++) { // how far this strip goes before it's on the road
      const u = x - w / 2 + (w * i) / nx; let end = 0;
      for (let k = 1; k <= ahead; k++) { const p = this.toWorld(u, 0, z + d / 2 + k * 0.4); if (this.land!.road(p.x, p.z) < -0.35) { end = k * 0.4; break; } }
      for (let j = 0; j <= rows; j++) {
        const v = z - d / 2 + (j <= nz ? (d * j) / nz : d + (end * (j - nz)) / ahead), p = this.toWorld(u, 0, v), on = this.land && !this.solids ? this.land.road(p.x, p.z) : 9;
        pos[(j * W + i) * 3] = u; pos[(j * W + i) * 3 + 1] = on < -0.3 ? -0.12 : lift; pos[(j * W + i) * 3 + 2] = v; uv[(j * W + i) * 2] = u; uv[(j * W + i) * 2 + 1] = -v;
      }
    }
    for (let k = 0; k < pos.length; k += 3) nor.push(0, 1, 0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) { const q = j * W + i; if (pos[q * 3 + 1] + pos[q * 3 + 4] + pos[(q + W) * 3 + 1] + pos[(q + W) * 3 + 4] < -0.4) continue; idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); }
    // The cut edge, going down into the ground
    const side = (a: number, b: number, nX: number, nZ: number) => { const o = pos.length / 3; for (const [k, y] of [[a, 0], [b, 0], [a, -deep], [b, -deep]]) { pos.push(pos[k * 3], pos[k * 3 + 1] + y, pos[k * 3 + 2]); nor.push(nX, 0, nZ); uv.push(pos[k * 3] + pos[k * 3 + 2], y); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); };
    for (let i = 0; i < nx; i++) { side(i + 1, i, 0, -1); side(rows * W + i, rows * W + i + 1, 0, 1); } for (let j = 0; j < rows; j++) { side(j * W, (j + 1) * W, -1, 0); side((j + 1) * W + nx, j * W + nx, 1, 0); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    this.lie(() => this.geo(mat, color, g, 0, 0, 0, { tone: o.tone })); this.floor = level;
  }

  /** `chunk` is how wide a piece of map goes into one mesh. Anything that has to fit the `land` does, if it's given; without it the ground is flat. */
  constructor(private physics: Physics | null, private chunk = CHUNK, private land: Lie | null = null) {}

  /** Build something once, at the origin, to make copies of. */
  static mould(fn: (kit: Kit) => void): Mould {
    const kit = new Kit(null, Infinity);
    kit.solids = [];
    kit.floor = 0; kit.depth = 1;
    const tiny = kit.split();
    fn(kit);
    const merge = (k: Kit) => [...k.buckets.values()].map(({ mat, geos }): Part => { const geo = mergeGeometries(geos.map((g) => g.geo))!; geos.forEach((g) => g.geo.dispose()); return { mat, geo }; });
    return { parts: merge(kit), fine: merge(tiny), solids: kit.solids, lamps: kit.lamps, seats: kit.seats };
  }
  /** Where small things go, if they are being kept apart to be drawn only from close by. */
  private tiny: Kit | null = null;
  private small = false;
  split() { const t = (this.tiny ??= new Kit(null, this.chunk, this.land)); return t; }
  /** Everything `fn` makes is small: pots, bottles, bicycles. */
  fine(fn: () => void) { const was = this.small; this.small = true; fn(); this.small = was; }
  /** Put down a copy, or only its large or small parts. `shade` lightens or darkens it a little. */
  stamp(m: Mould, x = 0, y = 0, z = 0, ry = 0, shade = 1, which: 'all' | 'main' | 'fine' = 'all') {
    const at = new Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(this.frame), base = at.elements[13];
    if (which !== 'main') this.fine(() => { for (const p of m.fine) this.bucket(p.mat, at).geos.push({ geo: p.geo, at, base, shade }); });
    if (which === 'fine') return;
    for (const p of m.parts) this.bucket(p.mat, at).geos.push({ geo: p.geo, at, base, shade });
    const up = (f?: Foot) => { if (!f || !this.land) return 0; const p = new Vector3(f[0], 0, f[1]).applyMatrix4(at); return this.rise(p.x, p.z, base); }, put = (v: Vector3, f?: Foot) => { const p = v.clone().applyMatrix4(at); p.y += up(f); return p; };
    for (const s of m.solids) { const to = at.clone().multiply(s.at); to.elements[13] += up(s.foot); this.settle(s.desc, to, s.kind); }
    for (const { foot, ...l } of m.lamps) this.lamps.push({ ...l, at: put(l.at, foot) });
    for (const { foot, ...s } of m.seats) this.seats.push({ ...s, at: put(s.at, foot), yaw: s.yaw + turn(at) });
  }
  private bucket(mat: BuildMaterial, m: Matrix4, loose = false): { mat: BuildMaterial; geos: Piece[] } {
    if (this.small && this.tiny) return this.tiny.bucket(mat, m, loose);
    const key: string = this.chunk === Infinity ? mat + (loose ? '~' : '') : `${mat}|${Math.floor(m.elements[12] / this.chunk)}|${Math.floor(m.elements[14] / this.chunk)}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { mat, geos: [] }));
    return b;
  }

  /** Run `fn` with the local origin moved to x,y,z and turned by ry. */
  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    const saved = this.frame.clone(), floor = this.floor;
    if (!this.depth++) this.floor = y;
    this.frame.multiply(new Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.frame.copy(saved);
    this.floor = floor; this.depth--;
  }

  lamp(x: number, y: number, z: number, power = 1, always = false, deck = false) { const at = this.toWorld(x, y, z); this.lamps.push({ at, power, always, up: this.floor > -1e3 && !deck ? at.y - this.floor : y, deck, ...this.mark() }); }

  /** Something that can be sat on, with its top at `y`, facing along `ry`. */
  seat(x: number, y: number, z: number, ry = 0, wide = 0.4, open = false) { this.seats.push({ at: this.toWorld(x, y, z), yaw: ry + turn(this.frame), wide, open, ...this.mark() }); }
  private mark() { return this.solids && this.foot && this.foot !== 'all' ? { foot: this.foot } : {}; }

  toWorld(x: number, y: number, z: number) { return new Vector3(x, y, z).applyMatrix4(this.frame); }

  private matrix(x: number, y: number, z: number, p: Place) {
    return new Matrix4()
      .compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ')), new Vector3(1, 1, 1))
      .premultiply(this.frame);
  }

  geo(mat: BuildMaterial, color: string, g: BufferGeometry, x = 0, y = 0, z = 0, p: Place = {}) {
    const m = this.matrix(x, y, z, p);
    if (!p.solid && !p.thin && !this.lying) this.screen(mat, g, m);
    const raw = p.tone ? Float32Array.from(g.attributes.position.array) : null;
    g.applyMatrix4(m);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const n = g.attributes.position.count, lit = g.attributes.shade;
    if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
    mute(this.col.set(color)).multiplyScalar(0.96 + ((this.parts++ * 37) % 17) / 200); // no two parts quite alike
    const c = new Float32Array(n * 3), P = p.tone && g.attributes.position, shade = 0.96 + (((this.parts - 1) * 37) % 17) / 200, other = new Color();
    for (let i = 0; i < n; i++) { const t = P && p.tone!(raw![i * 3], raw![i * 3 + 1], raw![i * 3 + 2]); (t ? mute(other.set(t)).multiplyScalar(shade) : this.col).toArray(c, i * 3); if (lit) for (let k = 0; k < 3; k++) c[i * 3 + k] *= lit.getX(i); }
    g.setAttribute('color', new BufferAttribute(c, 3));
    g.setAttribute('aBase', new BufferAttribute(new Float32Array(n).fill(this.floor), 1));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aBase'].includes(k)) g.deleteAttribute(k);
    const at = g.attributes.position as BufferAttribute;
    if (this.solids && this.foot) { // worked out later, wherever the copies end up
      const f = new Float32Array(n * 2); for (let i = 0; i < n; i++) { f[i * 2] = this.foot === 'all' ? at.getX(i) : this.foot[0]; f[i * 2 + 1] = this.foot === 'all' ? at.getZ(i) : this.foot[1]; }
      g.setAttribute('foot', new BufferAttribute(f, 2));
    } else if (this.lying && this.land) { const b = g.attributes.aBase as BufferAttribute; for (let i = 0; i < n; i++) { const up = this.rise(at.getX(i), at.getZ(i), this.floor); at.setY(i, at.getY(i) + up); b.setX(i, this.floor + up); } }
    this.bucket(mat, m, !!g.attributes.foot).geos.push({ geo: g });
  }

  box(mat: BuildMaterial, color: string, w: number, h: number, d: number, x: number, y: number, z: number, p: Place = {}) {
    const least = Math.min(w, h, d), most = Math.max(w, h, d);
    const g = this.lying ? longBox(w, h, d) : BEVELLED.has(mat) && least > (this.solids ? 0.085 : 0.028) ? bevelBox(w, h, d, Math.min(least * 0.2, 0.004 + most * 0.012, 0.03)) : metreBox(w, h, d);
    if (mat === 'timber') { // grain runs along the longest side
      const uv = g.attributes.uv as BufferAttribute, pos = g.attributes.position, long = most === w ? 0 : most === h ? 1 : 2, off = (this.parts * 0.37) % 7;
      for (let i = 0; i < uv.count; i++) { const v = [pos.getX(i), pos.getY(i), pos.getZ(i)], l = v[long]; v[long] = 0; uv.setXY(i, v[0] + v[1] + v[2] + off, l + off * 3); }
    }
    this.geo(mat, color, g, x, y, z, p);
    if (p.solid || p.thin) this.solid(w, h, d, x, y, z, p);
  }

  cyl(mat: BuildMaterial, color: string, top: number, bottom: number, h: number, x: number, y: number, z: number, p: Place & { seg?: number } = {}) {
    const g = new CylinderGeometry(top, bottom, h, p.seg ?? (Math.max(top, bottom) > 0.12 ? 18 : 10)), uv = g.attributes.uv as BufferAttribute, side = ((p.seg ?? (Math.max(top, bottom) > 0.12 ? 18 : 10)) + 1) * 2, around = Math.PI * 2 * Math.max(top, bottom);
    for (let i = 0; i < side; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * h); // metres here too
    this.geo(mat, color, g, x, y, z, p);
    if (p.solid || p.thin) this.collide(RAPIER.ColliderDesc.cylinder(h / 2, Math.max(top, bottom)), x, y, z, p);
  }

  /** Invisible box collider. */
  solid(w: number, h: number, d: number, x: number, y: number, z: number, p: Place = {}) {
    this.collide(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y, z, p);
  }

  /** A solid of any shape, given in world coordinates. */
  mesh(points: Float32Array, index: Uint32Array) {
    this.colliders.push(this.physics!.addStatic(RAPIER.ColliderDesc.trimesh(points, index, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)));
  }

  private collide(desc: RAPIER.ColliderDesc, x: number, y: number, z: number, p: Place) {
    const at = this.matrix(x, y, z, p);
    if (this.solids) this.solids.push({ desc, at, kind: p.thin ? 'thin' : 'wall', foot: this.foot === 'all' ? null : this.foot }); else this.settle(desc, at, p.thin ? 'thin' : 'wall');
  }
  /** Work out whether a shape would hide somebody standing behind it, and if so let the camera know. */
  private screen(mat: BuildMaterial, g: BufferGeometry, at: Matrix4) {
    if (this.small || (!this.solids && !this.physics) || mat === 'glass' || mat === 'clear' || mat === 'glow' || mat === 'lit' || mat === 'leaves' || mat === 'needles' || mat === 'florets') return;
    g.computeBoundingBox(); const { min, max } = g.boundingBox!, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z, least = Math.min(w, h, d), most = Math.max(w, h, d), e = at.elements;
    // Flat and broad, like a roof or a sign, or a lump, like a clipped bush. Never an arch: there's a way through those
    if (w + h + d - least - most < BROAD || (least < 0.35 ? most < LONG : most > LUMP)) return;
    const c = new Vector3().addVectors(min, max).multiplyScalar(0.5).applyMatrix4(at); if (c.y + (Math.abs(e[1]) * w + Math.abs(e[5]) * h + Math.abs(e[9]) * d) / 2 - this.floor < TALL) return;
    const q = new Quaternion().setFromRotationMatrix(at), desc = RAPIER.ColliderDesc.cuboid(Math.max(w, 0.02) / 2, Math.max(h, 0.02) / 2, Math.max(d, 0.02) / 2), to = new Matrix4().compose(c, q, new Vector3(1, 1, 1));
    if (this.solids) this.solids.push({ desc, at: to, kind: 'sight', foot: this.foot === 'all' ? null : this.foot }); else this.settle(desc, to, 'sight');
  }
  private settle(desc: RAPIER.ColliderDesc, at: Matrix4, kind: SolidKind) {
    const pos = new Vector3(), q = new Quaternion();
    at.decompose(pos, q, new Vector3());
    desc.setTranslation(pos.x, pos.y, pos.z).setRotation(q);
    this.colliders.push(kind === 'sight' ? this.physics!.addSight(desc) : this.physics!.addStatic(desc, kind === 'thin'));
  }

  build(parent: Group) { for (const _ of this.assemble(parent)); }

  /** The same, stopping for breath every so often. */
  *assemble(parent: Group): Generator<void> {
    for (const { mat, geos } of this.buckets.values()) {
      const merged = geos.every((g) => !g.at) ? mergeGeometries(geos.map((g) => g.geo))! : yield* join(geos, this.land);
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, buildMaterial(mat));
      mesh.castShadow = mat !== 'glow' && mat !== 'lit' && mat !== 'clear';
      mesh.receiveShadow = true;
      parent.add(mesh);
      for (const g of geos) if (!g.at) g.geo.dispose();
      yield;
    }
    this.buckets.clear();
  }
}

/** How far round something has been turned, on the level. */
const turn = (m: Matrix4) => Math.atan2(m.elements[8], m.elements[10]);

/** Copy pieces into one geometry, moving the stamps into place on the way. */
function* join(pieces: Piece[], land: Lie | null): Generator<void, BufferGeometry> {
  let verts = 0, tris = 0;
  for (const { geo } of pieces) { verts += geo.attributes.position.count; tris += geo.index!.count; }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), col = new Float32Array(verts * 3), base = new Float32Array(verts), idx = new Uint32Array(tris);
  let v = 0, t = 0, since = 0;
  for (const { geo, at, base: floor, shade } of pieces) {
    const A = geo.attributes, n = A.position.count, P = A.position.array, N = A.normal.array, C = A.color.array, I = geo.index!.array;
    if (at) {
      const e = at.elements, k = shade ?? 1;
      for (let i = 0, a = 0, o = v * 3; i < n; i++, a += 3, o += 3) {
        const x = P[a], y = P[a + 1], z = P[a + 2], p = N[a], q = N[a + 1], r = N[a + 2];
        pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        nor[o] = e[0] * p + e[4] * q + e[8] * r; nor[o + 1] = e[1] * p + e[5] * q + e[9] * r; nor[o + 2] = e[2] * p + e[6] * q + e[10] * r;
        col[o] = C[a] * k; col[o + 1] = C[a + 1] * k; col[o + 2] = C[a + 2] * k;
        base[v + i] = A.aBase.array[i] + floor!;
      }
      if (A.foot && land) { // goes where the ground is, which for most of these is one spot each
        const F = A.foot.array; let fx = NaN, fz = NaN, up = 0;
        for (let i = 0; i < n; i++) {
          if (F[i * 2] !== fx || F[i * 2 + 1] !== fz) { fx = F[i * 2]; fz = F[i * 2 + 1]; const d = land.height(e[0] * fx + e[8] * fz + e[12], e[2] * fx + e[10] * fz + e[14]) - floor!; up = Math.abs(d) < 1.6 ? d : 0; }
          pos[(v + i) * 3 + 1] += up; base[v + i] += up;
        }
      }
    } else { pos.set(P, v * 3); nor.set(N, v * 3); col.set(C, v * 3); base.set(A.aBase.array, v); }
    uv.set(A.uv.array, v * 2);
    for (let i = 0; i < I.length; i++) idx[t + i] = I[i] + v;
    v += n; t += I.length;
    if ((since += n) > 6000) { since = 0; yield; }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aBase', new BufferAttribute(base, 1));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}
