import {
  Box3, BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, Group, HalfFloatType, LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three';
import { clamp, lerp } from '../core/math';
import { Physics, RAPIER } from '../core/Physics';
import { CELL, CELLS, Land, locate, quayAt, rectDistance, type Patch } from './Land';
import type { Lie } from './Kit';
import { BOUNDS, SITES, TUNNEL_HEIGHT, type Site } from './layout';

import { terrainMaterial } from './materials';
import { Surveyor } from './Surveyor';

/** Plots that are all forecourt. */
const LOTS = SITES.filter((s) => ['petrol', 'konbini', 'depot', 'station'].includes(s.kind));
export type Surface = 'paved' | 'gravel' | 'grass' | 'sand' | 'mud';

/** Metres along one side of the finest tiles. */
const TILE = CELL * CELLS;
/** Each step up covers twice the ground with the same number of points. */
const COARSEST = 5;
/** Split a square into finer ones once it is nearer than this many of its own widths. */
const SPLIT = 1.15;
/** Tiles kept in memory once nothing needs them. */
const KEEP = 340;
/** Tiles along each side of the close-up texture. */
const WINDOW = 5;
const TEXELS = WINDOW * CELLS;
/** Points this near a body need solid ground, and it stays until they are well clear. */
const SUPPORT = 24, RELEASE = 72;

interface Tile { patch: Patch; used: number; texels?: { near: Uint16Array; tint: Uint8Array } }
/** A drawn square of ground, at some scale. */
interface Node { level: number; x: number; z: number; box: Box3; mesh: Mesh | null; asked: boolean; gone?: boolean; kids: Node[] | null }

/** Three textures and where they lie, for shaders that need to know the ground. */
export interface GroundMap {
  /** Close up: R = height, G = grass. */
  uNear: { value: DataTexture };
  uTint: { value: DataTexture };
  /** The whole map, coarsely. */
  uFar: { value: DataTexture };
  /** Corner x, z and size in metres of each. */
  uNearAt: { value: Vector4 };
  uFarAt: { value: Vector4 };
}
/** GLSL for reading a `GroundMap` texture at a place. */
export const GROUND_GLSL = /* glsl */ `
  uniform sampler2D uNear, uTint, uFar; uniform vec4 uNearAt, uFarAt;
  vec2 groundUv(vec2 p, vec4 at) { return ((p - at.xy) / at.z * at.w + 0.5) / at.w; }`;

/**
 * The ground: tiles worked out by `Land` as they're needed, kept for as long as they're useful,
 * drawn finely near the eye and coarsely far away, and solid wherever something might touch it.
 */
export class Terrain {
  readonly land = new Land();
  readonly group = new Group();
  readonly maps: GroundMap;
  private tiles = new Map<number, Tile>();
  private last: Tile | null = null;
  private lastKey = NaN;
  private clock = 0;
  private fetching = new Set<number>();
  private solid = new Map<number, RAPIER.Collider>();
  private roots: Node[] = [];
  private surveyor = new Surveyor(this.land);
  private centre = new Vector2(Infinity, Infinity);

  constructor(private physics: Physics) {
    const size = TILE << COARSEST;
    for (let x = BOUNDS.x0; x < BOUNDS.x1; x += size) for (let z = BOUNDS.z0; z < BOUNDS.z1; z += size) this.roots.push(square(COARSEST, x, z));
    const texture = (side: number, half: boolean) => {
      const t = half ? new DataTexture(new Uint16Array(side * side * 4), side, side, RGBAFormat, HalfFloatType) : new DataTexture(new Uint8Array(side * side * 4), side, side, RGBAFormat, UnsignedByteType);
      t.magFilter = t.minFilter = LinearFilter;
      if (!half) t.colorSpace = SRGBColorSpace;
      return t;
    };
    const wide = Math.max(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0), step = Math.max(CELL * 2, wide / 512), cells = Math.round(wide / step);
    this.maps = {
      uNear: { value: texture(TEXELS, true) }, uTint: { value: texture(TEXELS, false) }, uFar: { value: texture(cells, true) },
      uNearAt: { value: new Vector4(1e6, 1e6, TEXELS * CELL, TEXELS) }, uFarAt: { value: new Vector4(BOUNDS.x0, BOUNDS.z0, wide, cells) },
    };
    this.maps.uFar.value.image.data!.fill(DataUtils.toHalfFloat(-9));
    this.maps.uFar.value.needsUpdate = true;
    // The whole map, a piece at a time, whenever the surveyor has nothing better to do
    const some = CELLS, parts = Math.ceil(cells / some);
    let left = parts * parts;
    for (let k = 0; k < parts * parts; k++) {
      const n = parts - 1 - Math.floor(k / parts), ox = (k % parts) * some, oz = n * some; // the island first
      this.surveyor.ask(BOUNDS.x0 + ox * step, BOUNDS.z0 + oz * step, step, some, (p) => {
        const data = this.maps.uFar.value.image.data as unknown as Uint16Array;
        for (let j = 0; j < some; j++) for (let i = 0; i < some; i++) data[((oz + j) * cells + ox + i) * 4] = DataUtils.toHalfFloat(p.height[(j + 1) * (some + 3) + i + 1]);
        this.charted = left === 1;
        if (--left % 8 === 0) this.maps.uFar.value.needsUpdate = true;
      }, true);
    }
  }

  /** Rough height anywhere at once, from the picture of the whole map. */
  roughAt(x: number, z: number) {
    const { x: x0, y: z0, z: wide, w: cells } = this.maps.uFarAt.value, u = clamp(((x - x0) / wide) * cells, 0, cells - 1.01), v = clamp(((z - z0) / wide) * cells, 0, cells - 1.01), i = Math.floor(u), j = Math.floor(v);
    const data = this.maps.uFar.value.image.data as unknown as Uint16Array, at = (a: number, b: number) => DataUtils.fromHalfFloat(data[(b * cells + a) * 4]);
    return lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
  }
  /** How thick the thickest grass is near here, 0 to 1. */
  lushest(x: number, z: number, r: number) {
    const { x: x0, y: z0 } = this.maps.uNearAt.value, data = this.maps.uNear.value.image.data as unknown as Uint16Array;
    let most = 0;
    for (let j = Math.max(0, Math.floor((z - r - z0) / CELL)); j <= Math.min(TEXELS - 1, Math.ceil((z + r - z0) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((x - r - x0) / CELL)); i <= Math.min(TEXELS - 1, Math.ceil((x + r - x0) / CELL)); i++) most = Math.max(most, data[(j * TEXELS + i) * 4 + 1]);
    return DataUtils.fromHalfFloat(most); // half floats sort the same way as the numbers they stand for
  }
  /** False until the picture of the whole map is finished. */
  charted = false;

  // ---- queries -------------------------------------------------------------

  private tile(ix: number, iz: number): Tile {
    const key = ix * 4096 + iz;
    if (key === this.lastKey) { this.last!.used = this.clock; return this.last!; }
    let t = this.tiles.get(key);
    if (!t) { t = { patch: this.land.patch(ix * TILE, iz * TILE), used: 0 }; this.tiles.set(key, t); }
    t.used = this.clock;
    this.last = t; this.lastKey = key;
    return t;
  }
  /** Have a tile ready for later. True if it already is. */
  fetch(ix: number, iz: number) {
    const key = ix * 4096 + iz, t = this.tiles.get(key);
    if (t) { t.used = this.clock; return true; }
    if (!this.fetching.has(key)) {
      this.fetching.add(key);
      this.surveyor.ask(ix * TILE, iz * TILE, CELL, CELLS, (patch) => { this.fetching.delete(key); if (!this.tiles.has(key)) this.tiles.set(key, { patch, used: this.clock }); });
    }
    return false;
  }
  private patchAt(x: number, z: number) { return this.tile(Math.floor(x / TILE), Math.floor(z / TILE)).patch; }

  /** Height of the rendered/collidable triangle surface. */
  heightAt(x: number, z: number) {
    const p = this.patchAt(x, z), gx = (x - p.x) / CELL, gz = (z - p.z) / CELL, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const W = CELLS + 3, i = (iz + 1) * W + ix + 1, h = p.height;
    // Each cell is split along the (1,0)-(0,1) diagonal, matching Rapier.
    if (fx + fz <= 1) return h[i] + (h[i + 1] - h[i]) * fx + (h[i + W] - h[i]) * fz;
    const d = h[i + W + 1];
    return d + (h[i + W] - d) * (1 - fx) + (h[i + 1] - d) * (1 - fz);
  }

  /** The bridge deck or tunnel floor at a spot, if there is one. */
  deckAt(x: number, z: number) {
    for (const s of this.land.spans) {
      const at = locate(s, x, z, s.out);
      if (at && at.across < s.road.half + 0.9) return { y: at.y, kind: s.kind, in: at.in, out: s.out, on: at.across < s.road.half };
    }
    return null;
  }
  /** What someone at height `y` is standing on: roads can pass over and under each other. Without `y`, the top. */
  groundAt(x: number, z: number, y = Infinity) {
    const deck = this.deckAt(x, z), ground = this.heightAt(x, z);
    if (!deck) return ground;
    if (deck.kind === 'bridge') return y > deck.y - 1.6 ? Math.max(deck.y, ground) : ground;
    return y < deck.y + TUNNEL_HEIGHT + 0.4 ? deck.y : ground;
  }
  /** The surface something at height `y` belongs on top of, even when it has sunk into it. Banks beside a bridge don't count as bridge. */
  topAt(x: number, z: number, y: number) {
    const quay = quayAt(x, z), deck = this.deckAt(x, z);
    if (quay) return quay.y;
    return deck && !deck.on ? (deck.kind === 'bridge' ? this.heightAt(x, z) : -Infinity) : this.groundAt(x, z, y);
  }
  /** Would something `r` across, set down here at height `y`, stick into a tunnel? The hillside at the mouth is cut away, so it would hang in the air. */
  inBore(x: number, y: number, z: number, r: number) {
    return this.land.spans.some((s) => {
      if (s.kind !== 'tunnel') return false;
      const at = locate(s, x, z, s.out + Math.ceil(r));
      return !!at && at.across < s.road.half + 0.7 + r && y - r < at.y + TUNNEL_HEIGHT + 0.4 && y + r > at.y;
    });
  }
  /** Metres in from the nearer mouth of a tunnel, or 0 out in the open. */
  indoors(x: number, y: number, z: number) {
    const deck = this.deckAt(x, z);
    return deck?.kind === 'tunnel' && y < deck.y + TUNNEL_HEIGHT + 0.4 ? Math.max(0, deck.in + deck.out) : 0;
  }

  private sample(field: 'coast' | 'paved' | 'gravel' | 'plot' | 'paddy', x: number, z: number) {
    const p = this.patchAt(x, z), gx = (x - p.x) / CELL, gz = (z - p.z) / CELL, ix = Math.floor(gx), iz = Math.floor(gz), W = CELLS + 3, i = (iz + 1) * W + ix + 1, f = p[field];
    return lerp(lerp(f[i], f[i + 1], gx - ix), lerp(f[i + W], f[i + W + 1], gx - ix), gz - iz);
  }
  coastAt(x: number, z: number) { return this.sample('coast', x, z); }
  roadClearance(x: number, z: number) { return Math.min(this.sample('paved', x, z), this.sample('gravel', x, z)); }
  /** On a road nobody has ever surfaced? */
  unmade(x: number, z: number) { return this.sample('gravel', x, z) < 0.1 && this.sample('paved', x, z) >= 0; }
  /** Free space around a point: distance to the nearest road, plot or paddy. */
  clearance(x: number, z: number) { return Math.min(this.roadClearance(x, z), this.sample('plot', x, z), this.sample('paddy', x, z)); }
  slopeAt(x: number, z: number) {
    return Math.hypot(this.heightAt(x + 1.5, z) - this.heightAt(x - 1.5, z), this.heightAt(x, z + 1.5) - this.heightAt(x, z - 1.5)) / 3;
  }
  get roads() { return this.land.roads; }
  /** What anything being built needs to know about the ground. */
  readonly lie: Lie = { height: (x, z) => quayAt(x, z)?.y ?? this.heightAt(x, z), road: (x, z) => this.roadClearance(x, z) };
  siteHeight(site: Site) { return this.land.siteHeight(site); }
  road(id: string) { return this.land.road(id); }

  surfaceAt(x: number, z: number, y = Infinity): Surface {
    if (quayAt(x, z, 40)) return 'paved';
    const deck = this.deckAt(x, z);
    if (deck && Math.abs(y - deck.y) < 1.6) return 'paved';
    if (this.sample('paved', x, z) < 0) return 'paved';
    if (LOTS.some((s) => Math.abs(s.x - x) < 24 && Math.abs(s.z - z) < 24 && rectDistance(x, z, s) < 0)) return 'paved';
    if (this.sample('gravel', x, z) < 0 || this.sample('plot', x, z) < 0) return 'gravel';
    if (this.sample('paddy', x, z) < 0) return 'mud';
    if (this.coastAt(x, z) < 13 && this.heightAt(x, z) < 2.4) return 'sand';
    return 'grass';
  }

  // ---- solid ground --------------------------------------------------------

  /** Keep the ground solid under everything that moves. Call before stepping the physics. */
  support(bodies: { x: number; z: number }[]) {
    const reach = (r: number, fn: (ix: number, iz: number) => void) => {
      for (const b of bodies) for (let ix = Math.floor((b.x - r) / TILE); ix <= Math.floor((b.x + r) / TILE); ix++) for (let iz = Math.floor((b.z - r) / TILE); iz <= Math.floor((b.z + r) / TILE); iz++) fn(ix, iz);
    };
    reach(SUPPORT, (ix, iz) => { const key = ix * 4096 + iz; if (!this.solid.has(key)) this.solid.set(key, this.harden(this.tile(ix, iz).patch)); });
    if (this.solid.size <= 4) return;
    const wanted = new Set<number>();
    reach(RELEASE, (ix, iz) => wanted.add(ix * 4096 + iz));
    for (const [key, c] of this.solid) if (!wanted.has(key)) { this.physics.world.removeCollider(c, false); this.solid.delete(key); }
  }

  private harden(p: Patch) {
    const S = CELLS + 1, W = CELLS + 3;
    if (p.holes) {
      const pos = new Float32Array(S * S * 3);
      for (let iz = 0; iz < S; iz++) for (let ix = 0; ix < S; ix++) pos.set([p.x + ix * CELL, p.height[(iz + 1) * W + ix + 1], p.z + iz * CELL], (iz * S + ix) * 3);
      return this.physics.addStatic(RAPIER.ColliderDesc.trimesh(pos, new Uint32Array(faces(p)), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
    }
    // Rapier wants column-major heights: x across columns, z down rows.
    const hf = new Float32Array(S * S);
    for (let iz = 0; iz < S; iz++) for (let ix = 0; ix < S; ix++) hf[ix * S + iz] = p.height[(iz + 1) * W + ix + 1];
    return this.physics.addStatic(
      RAPIER.ColliderDesc.heightfield(CELLS, CELLS, hf, { x: TILE, y: 1, z: TILE }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES).setTranslation(p.x + TILE / 2, 0, p.z + TILE / 2));
  }

  // ---- drawing -------------------------------------------------------------

  /** Everything the eye can see from here, straight away. For the start, and after a jump. */
  prepare(eye: Vector3) {
    const walk = (n: Node) => {
      if (this.wantsSplit(n, eye)) { this.split(n).forEach(walk); return; }
      if (!n.mesh && n.level === 0) this.build(n, this.tile(n.x / TILE, n.z / TILE).patch);
    };
    this.roots.forEach(walk);
    this.update(eye);
  }

  update(eye: Vector3) {
    this.clock++;
    this.surveyor.update();
    for (const n of this.roots) this.show(n, eye);
    this.slideWindow(eye);
    if (this.clock % 120 === 0) this.forget(eye);
  }

  private wantsSplit(n: Node, eye: Vector3) { return n.level > 0 && n.box.distanceToPoint(eye) < (TILE << n.level) * SPLIT; }
  private split(n: Node) {
    if (n.kids) return n.kids;
    const half = TILE << (n.level - 1);
    return (n.kids = [0, 1, 2, 3].map((i) => square(n.level - 1, n.x + (i % 2) * half, n.z + (i >> 1) * half)));
  }

  /** Put up the best version there is, and send for a better one. Returns false if there is nothing yet. */
  private show(n: Node, eye: Vector3): boolean {
    if (this.wantsSplit(n, eye)) {
      const kids = this.split(n);
      let ready = true;
      for (const k of kids) if (!this.ready(k, eye)) ready = false;
      if (ready || !n.mesh) { if (n.mesh) n.mesh.visible = false; for (const k of kids) this.show(k, eye); return true; }
      kids.forEach(hide);
      n.mesh.visible = true;
      return true;
    }
    if (!n.mesh) this.send(n);
    if (n.mesh) { n.mesh.visible = true; n.kids?.forEach(hide); return true; }
    // Too near last time we looked: the finer squares will do until this one arrives
    n.kids?.forEach((k) => this.showAny(k));
    return !!n.kids;
  }
  private showAny(n: Node) { if (n.mesh) { n.mesh.visible = true; n.kids?.forEach(hide); } else n.kids?.forEach((k) => this.showAny(k)); }
  /** Whether a square, or the finer ones it should be split into, can be drawn. Sends for what's missing. */
  private ready(n: Node, eye: Vector3): boolean {
    if (this.wantsSplit(n, eye)) { let all = true; for (const k of this.split(n)) if (!this.ready(k, eye)) all = false; return all || !!n.mesh; }
    if (!n.mesh) this.send(n);
    return !!n.mesh;
  }
  private send(n: Node) {
    if (n.level === 0) { if (this.fetch(n.x / TILE, n.z / TILE)) this.build(n, this.tiles.get((n.x / TILE) * 4096 + n.z / TILE)!.patch); return; }
    if (n.asked) return;
    n.asked = true;
    this.surveyor.ask(n.x, n.z, CELL << n.level, CELLS, (p) => {
      n.asked = false;
      if (!n.mesh && !n.gone) this.build(n, p);
    });
  }

  private build(n: Node, p: Patch) {
    const S = CELLS + 1, W = CELLS + 3, rim = CELLS * 4, count = S * S + rim;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), idx = faces(p);
    const put = (to: number, ix: number, iz: number, drop: number) => {
      const i = (iz + 1) * W + ix + 1;
      pos.set([p.x + ix * p.step, p.height[i] - drop, p.z + iz * p.step], to * 3);
      nor.set(p.normal.subarray(i * 3, i * 3 + 3), to * 3); col.set(p.color.subarray(i * 3, i * 3 + 3), to * 3);
    };
    for (let iz = 0; iz < S; iz++) for (let ix = 0; ix < S; ix++) put(iz * S + ix, ix, iz, 0);
    // A skirt hangs from the edge, to hide the join with coarser neighbours
    const edge = (k: number): [number, number] => k < CELLS ? [k, 0] : k < CELLS * 2 ? [CELLS, k - CELLS] : k < CELLS * 3 ? [CELLS * 3 - k, CELLS] : [0, CELLS * 4 - k];
    for (let k = 0; k < rim; k++) {
      const [ix, iz] = edge(k), [jx, jz] = edge((k + 1) % rim), a = iz * S + ix, b = jz * S + jx, c = S * S + k, d = S * S + ((k + 1) % rim);
      put(c, ix, iz, p.step * 1.5);
      idx.push(a, b, c, b, d, c);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingBox();
    n.box.copy(g.boundingBox!);
    n.mesh = new Mesh(g, terrainMaterial());
    n.mesh.receiveShadow = true;
    n.mesh.castShadow = n.level === 0;
    n.mesh.visible = false;
    this.group.add(n.mesh);
  }

  /** Move the close-up textures along with the eye, a tile at a time. */
  private slideWindow(eye: Vector3) {
    const cx = Math.floor(eye.x / TILE), cz = Math.floor(eye.z / TILE);
    // A little stickiness, so pacing about on a boundary costs nothing
    if (Math.abs(eye.x / TILE - this.centre.x - 0.5) < 0.6 && Math.abs(eye.z / TILE - this.centre.y - 0.5) < 0.6) return;
    const x0 = cx - (WINDOW - 1) / 2, z0 = cz - (WINDOW - 1) / 2;
    // Wait for the corners to arrive, unless we've come so far that the old picture is no use
    const old = this.maps.uNearAt.value, inside = eye.x > old.x + 70 && eye.z > old.y + 70 && eye.x < old.x + old.z - 70 && eye.z < old.y + old.z - 70;
    let missing = 0;
    for (let i = 0; i < WINDOW * WINDOW; i++) missing += this.fetch(x0 + (i % WINDOW), z0 + Math.floor(i / WINDOW)) ? 0 : 1;
    if (missing && inside) return;
    this.centre.set(cx, cz);
    const near = this.maps.uNear.value, tint = this.maps.uTint.value;
    const data = near.image.data as unknown as Uint16Array, rgba = tint.image.data as unknown as Uint8Array, row = CELLS * 4;
    for (let tz = 0; tz < WINDOW; tz++) for (let tx = 0; tx < WINDOW; tx++) {
      const t = texels(this.tile(x0 + tx, z0 + tz));
      for (let j = 0; j < CELLS; j++) {
        const to = ((tz * CELLS + j) * TEXELS + tx * CELLS) * 4;
        data.set(t.near.subarray(j * row, (j + 1) * row), to);
        rgba.set(t.tint.subarray(j * row, (j + 1) * row), to);
      }
    }
    near.needsUpdate = tint.needsUpdate = true;
    this.maps.uNearAt.value.set(x0 * TILE, z0 * TILE, TEXELS * CELL, TEXELS);
  }

  /** Let go of ground nobody has asked about for a while. */
  private forget(eye: Vector3) {
    if (this.tiles.size > KEEP) {
      const old = [...this.tiles].filter(([k, t]) => t.used < this.clock - 600 && !this.solid.has(k)).sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - KEEP);
      for (const [k] of old) this.tiles.delete(k);
      this.last = null; this.lastKey = NaN;
    }
    const prune = (n: Node) => {
      if (!n.kids) return;
      if (n.box.distanceToPoint(eye) > (TILE << n.level) * SPLIT * 1.6 && n.mesh) { n.kids.forEach((k) => this.drop(k)); n.kids = null; } else n.kids.forEach(prune);
    };
    this.roots.forEach(prune);
  }
  private drop(n: Node) { n.gone = true; n.kids?.forEach((k) => this.drop(k)); if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; } }
}

/** A tile's share of the close-up textures, kept because the window slides over it several times. */
function texels(t: Tile) {
  if (t.texels) return t.texels;
  const p = t.patch, W = CELLS + 3, near = new Uint16Array(CELLS * CELLS * 4), tint = new Uint8Array(CELLS * CELLS * 4), c = new Color(), one = DataUtils.toHalfFloat(1);
  for (let j = 0, to = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++, to += 4) {
    const from = (j + 1) * W + i + 1;
    // Nothing grows where a tunnel mouth has taken the ground away
    const cut = p.holes && (p.holes[from] || p.holes[from - 1] || p.holes[from - W] || p.holes[from - W - 1]);
    near[to] = DataUtils.toHalfFloat(p.height[from]); near[to + 1] = DataUtils.toHalfFloat(cut ? 0 : p.grass[from]); near[to + 3] = one;
    c.setRGB(p.color[from * 3], p.color[from * 3 + 1], p.color[from * 3 + 2]).convertLinearToSRGB();
    tint[to] = c.r * 255; tint[to + 1] = c.g * 255; tint[to + 2] = c.b * 255; tint[to + 3] = 255;
  }
  return (t.texels = { near, tint });
}

function square(level: number, x: number, z: number): Node {
  const size = TILE << level;
  return { level, x, z, box: new Box3(new Vector3(x, 0, z), new Vector3(x + size, 30, z + size)), mesh: null, asked: false, kids: null };
}
function hide(n: Node) { if (n.mesh) n.mesh.visible = false; n.kids?.forEach(hide); }

/** Two triangles a cell, leaving out any that a tunnel mouth has taken. */
function faces(p: Patch) {
  const S = p.cells + 1, W = p.cells + 3, idx: number[] = [];
  for (let z = 0; z < p.cells; z++) for (let x = 0; x < p.cells; x++) {
    if (p.holes?.[(z + 1) * W + x + 1]) continue;
    const a = z * S + x, b = a + 1, c = a + S, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return idx;
}
