import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Physics, RAPIER } from '../core/Physics';
import { fbm, seeded, type Rng } from '../core/math';
import { GROVES, PADDIES, SITES, type TreeKind } from './layout';
import { year } from './Season';
import { shedding } from './Carpet';
import { foliageMaterial, foliageShadow, mute } from './materials';
import type { Terrain } from './Terrain';
import { bark as barkTexture, floretCard, heightOf, leafCard, rockFace } from './textures';

const CHUNK = 64;

/** Everything scattered about, so distant patches can be drawn more simply. */
const patches: { mesh: InstancedMesh; near: BufferGeometry; far: BufferGeometry; small: boolean; sooner: number }[] = [];
/** Too small to make out from any distance: these are only drawn this close. */
export const upClose: { mesh: InstancedMesh; reach: number }[] = [];
/**
 * Swap patches further off than `range` for their simple shapes. With `sparse`, small things a
 * long way away aren't drawn at all.
 */
export function thinOut(eye: Vector3, range: number, sparse: boolean) {
  for (const { mesh, near, far, small, sooner } of patches) {
    const s = mesh.boundingSphere!, d = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius;
    mesh.geometry = d > (range < 90 ? range * sooner : range) ? far : near;
    mesh.visible = !(sparse && small && d > range * 2.4);
  }
  for (const { mesh, reach } of upClose) { const s = mesh.boundingSphere!; mesh.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius < reach; }
}

/** What's only there for part of the year. The rest of it, there's nothing to draw. */
const flowers: { mesh: InstancedMesh; when: { value: number } }[] = [];
export const inFlower = () => { for (const { mesh, when } of flowers) mesh.visible = when.value > 0; };

/** Every tree, bush and crop, there or not. */
export const leaves = (on: boolean) => { for (const { mesh } of patches) mesh.layers.mask = on ? 1 : 0; };

/** Collects placements of one model and emits an InstancedMesh per map chunk for culling. */
class Scatter {
  private cells = new Map<string, { m: Matrix4[]; c: Color[] }>();
  constructor(private parts: { geo: BufferGeometry; far?: BufferGeometry; mat: Material; tinted: boolean; shadow?: boolean; cast?: Material; sheds?: 'leaf' | 'cherry'; when?: { value: number }; /** Simple shapes from nearer than the rest. */ sooner?: number }[], private small = false) {}
  add(x: number, y: number, z: number, scale: Vector3 | number, ry: number, tint: Color) {
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = { m: [], c: [] }));
    const s = typeof scale === 'number' ? new Vector3(scale, scale, scale) : scale;
    cell.m.push(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry), s));
    cell.c.push(tint);
  }
  build(parent: Group) {
    for (const { m, c } of this.cells.values()) for (const part of this.parts) {
      const mesh = new InstancedMesh(part.geo, part.mat, m.length);
      m.forEach((v, i) => { mesh.setMatrixAt(i, v); if (part.tinted) mesh.setColorAt(i, c[i]); });
      mesh.castShadow = part.shadow !== false;
      mesh.receiveShadow = true;
      if (part.cast) mesh.customDepthMaterial = part.cast;
      mesh.computeBoundingSphere();
      if (part.sheds) shedding.set(mesh, part.sheds);
      if (part.when) flowers.push({ mesh, when: part.when });
      if (part.far) patches.push({ mesh, near: part.geo, far: part.far, small: this.small, sooner: part.sooner ?? 1 });
      parent.add(mesh);
    }
  }
}

/** Builds crossed leaf cards around blobs, lit as if each blob were a soft sphere. */
class CardBuilder {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = []; private idx: number[] = [];
  constructor(private r: Rng) {}
  card(at: Vector3, size: number, facing: Vector3, normal: Vector3, shade: number) {
    const z = facing.clone().normalize(), up = Math.abs(z.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const x = new Vector3().crossVectors(up, z).normalize(), y = new Vector3().crossVectors(z, x);
    const spin = this.r() * Math.PI * 2, c = Math.cos(spin) * size * 0.5, s = Math.sin(spin) * size * 0.5;
    const n = this.pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = u * c - v * s, b = u * s + v * c;
      this.pos.push(at.x + x.x * a + y.x * b, at.y + x.y * a + y.y * b, at.z + x.z * a + y.z * b);
      this.nor.push(normal.x, normal.y, normal.z);
      this.uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5);
      this.col.push(shade, shade, shade);
    }
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  blob(c: Vector3, rx: number, ry: number, count: number, size: number, crown?: { y: number; h: number }) {
    for (let i = 0; i < count; i++) {
      // Fibonacci sphere keeps coverage even; jitter keeps it organic.
      const t = (i + 0.5) / count, y = 1 - 2 * t, a = i * 2.39996 + this.r() * 0.5, q = Math.sqrt(1 - y * y);
      const d = new Vector3(Math.cos(a) * q, y, Math.sin(a) * q), k = 0.72 + this.r() * 0.3;
      const p = new Vector3(c.x + d.x * rx * k, c.y + d.y * ry * k, c.z + d.z * rx * k);
      const n = new Vector3(d.x, d.y * 0.8 + 0.45, d.z).normalize();
      const face = d.clone().add(new Vector3(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5).multiplyScalar(1.1));
      const hy = crown ? (p.y - crown.y) / crown.h : (y + 1) / 2;
      this.card(p, size * (0.8 + this.r() * 0.45), face, n, 0.38 + 0.62 * Math.min(1, Math.max(0, hy)));
    }
  }
  /** With `every` above one, only every nth card, each grown to cover for the others. */
  build(every = 1) {
    const g = new BufferGeometry(), keep = (from: number[], size: number) => from.filter((_, i) => Math.floor(i / (size * 4)) % every === 0);
    const pos = keep(this.pos, 3), grow = Math.sqrt(every) * 0.96;
    if (every > 1) for (let i = 0; i < pos.length; i += 12) for (let a = 0; a < 3; a++) {
      const mid = (pos[i + a] + pos[i + a + 3] + pos[i + a + 6] + pos[i + a + 9]) / 4;
      for (let k = 0; k < 4; k++) pos[i + a + k * 3] = mid + (pos[i + a + k * 3] - mid) * grow;
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(keep(this.nor, 3)), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(keep(this.uv, 2)), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(keep(this.col, 3)), 3));
    g.setIndex(this.idx.slice(0, (pos.length / 12) * 6));
    return g;
  }
}

function paintGeo(g: BufferGeometry, color: string) {
  const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  return g;
}

/** Trunk through a list of points. */
function limb(points: [number, number, number][], r0: number, r1: number, color: string, sides = 7) {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = new Vector3(...points[i]), b = new Vector3(...points[i + 1]), d = b.clone().sub(a), n = points.length - 1;
    const g = new CylinderGeometry(r0 + ((r1 - r0) * (i + 1)) / n, r0 + ((r1 - r0) * i) / n, d.length() * 1.04, sides, 1, true);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g);
  }
  return paintGeo(mergeGeometries(parts)!, color);
}

function treeModels() {
  const round = leafCard('round'), needle = leafCard('needle'), bambooLeaf = leafCard('bamboo');
  const barkMap = barkTexture();
  const bark = new MeshStandardMaterial({ vertexColors: true, map: barkMap, bumpMap: heightOf(barkMap), bumpScale: 6, roughness: 1, envMapIntensity: 0.3 });
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  /**
   * A tree grown from the ground up: limbs fork and wander, and leaves go on the last of them, so there are
   * gaps to see sky and branches through. `reach` flattens or lifts, `droop` lets the ends hang.
   */
  const grow = (seed: number, o: { stem: number; girth: number; forks: number; levels: number; long: number; reach: number; droop: number; lift: number; card: number; per: number; flat?: number; color: string; lean?: number }) => {
    const r = seeded(seed), limbs: [[number, number, number][], number, number][] = [], ends: { p: Vector3; k: number }[] = [];
    const branch = (at: Vector3, d: Vector3, len: number, r0: number, level: number) => {
      const pts: [number, number, number][] = [[at.x, at.y, at.z]], n = level ? 4 : 3, p = at.clone(), w = d.clone().normalize(), r1 = Math.max(0.012, r0 * (level ? 0.5 : 0.74));
      for (let i = 1; i <= n; i++) {
        w.x += (r() - 0.5) * 0.42; w.z += (r() - 0.5) * 0.42; w.y += (r() - 0.5) * 0.22 + (level < 2 ? o.lift : -o.droop) * 0.5; w.normalize();
        p.addScaledVector(w, len / n); pts.push([p.x, p.y, p.z]);
        if (level >= o.levels - 1) ends.push({ p: p.clone(), k: i / n });
        // Side shoots all the way along
        if (level && level < o.levels && i < n + 1) { const a = r() * 6.283, s = new Vector3(Math.cos(a), o.reach * (r() - 0.25), Math.sin(a)).addScaledVector(w, 0.85); branch(p.clone(), s, len * (0.5 + r() * 0.24), r1 * 0.75 + (r0 - r1) * (1 - i / n) * 0.4, level + 1); }
      }
      limbs.push([pts, r0, r1]);
      if (!level) for (let f = 0; f < o.forks; f++) { const a = (f / o.forks) * 6.283 + r() * 0.8, up = 0.35 + r() * 0.5 + o.reach; branch(p.clone().add(new Vector3(0, -r() * o.stem * 0.16, 0)), new Vector3(Math.cos(a), up, Math.sin(a)), o.long * (0.8 + r() * 0.45), r1 * 0.72, 1); }
    };
    branch(new Vector3(0, -0.35, 0), new Vector3(o.lean ?? 0.06, 1, 0), o.stem + 0.35, o.girth, 0);
    const mid = ends.reduce((m, e) => m.add(e.p), new Vector3()).divideScalar(ends.length); let low = 1e9, high = -1e9, wide = 0; for (const { p } of ends) { low = Math.min(low, p.y); high = Math.max(high, p.y); wide = Math.max(wide, Math.hypot(p.x - mid.x, p.z - mid.z)); }
    const cards = new CardBuilder(r);
    for (const { p } of ends) for (let i = 0; i < o.per; i++) {
      const at = p.clone().add(new Vector3(r() - 0.5, (r() - 0.5) * (o.flat ?? 0.8), r() - 0.5).multiplyScalar(o.card * 0.95)), out = at.clone().sub(mid); out.y *= 1.3;
      const deep = Math.min(1, Math.hypot(out.x / wide, out.y / Math.max(0.5, high - low) * 1.5, out.z / wide)), h = (at.y - low) / Math.max(0.5, high - low);
      const nor = out.normalize().multiplyScalar(0.8).add(new Vector3(0, 0.55, 0)).normalize(), face = new Vector3(r() - 0.5, (r() - 0.1) * (o.flat ? 1.6 : 0.9), r() - 0.5);
      cards.card(at, o.card * (0.75 + r() * 0.5), face, nor, 0.3 + 0.42 * deep + 0.3 * Math.min(1, Math.max(0, h)));
    }
    const thick = (sides: number) => mergeGeometries(limbs.filter(([, a]) => sides > 4 || a > 0.05).map(([pts, a, b]) => limb(a > 0.035 ? pts : [pts[0], pts[pts.length >> 1], pts[pts.length - 1]], a, b, o.color, a > 0.1 ? sides : a > 0.035 ? Math.min(sides, 4) : 3)))!;
    return { trunk: thick, cards };
  };
  const broad = [101, 102].map((seed, k) => grow(seed + 40, { stem: 2.1, girth: 0.24, forks: 4, levels: 3, long: 2.25, reach: 0.55 + k * 0.2, droop: 0.02, lift: 0.12, card: 0.82, per: 2, color: '#6d5f52' }));
  const cherryTree = grow(1127, { stem: 1.55, girth: 0.27, forks: 4, levels: 3, long: 2.5, reach: 0.28, droop: 0.16, lift: 0.07, card: 0.62, per: 4, flat: 0.6, color: '#4a3f3c' });
  const pine = grow(214, { stem: 2.9, girth: 0.25, forks: 5, levels: 2, long: 2.0, reach: 0.12, droop: 0.02, lift: -0.02, card: 0.95, per: 5, flat: 0.3, color: '#66524a', lean: 0.34 });

  const cedarB = new CardBuilder(seeded(103)), cr = seeded(1031);
  for (let t = 0; t < 24; t++) {
    const k = t / 23, y = 1.7 + k * 9.1, rad = 1.75 * (1 - k * 0.9) * (0.85 + cr() * 0.3), n = Math.max(4, Math.round(11 * (1 - k * 0.66)));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + t * 1.1 + cr() * 0.4, d = v(Math.cos(a), 0, Math.sin(a)), q = 0.5 + cr() * 0.45; cedarB.card(v(d.x * rad * q, y - q * 0.5, d.z * rad * q), 1.25 * (1 - k * 0.45), v(d.x + (cr() - 0.5) * 0.9, 0.55 + cr() * 0.5, d.z + (cr() - 0.5) * 0.9), v(d.x, 0.6, d.z).normalize(), 0.3 + q * 0.35 + k * 0.35); }
  }
  const cedar = { trunk: (sides: number) => limb([[0, -0.4, 0], [0, 4, 0], [0, 10.6, 0]], 0.26, 0.03, '#7a5a48', sides), cards: cedarB };

  const bamB = new CardBuilder(seeded(105)), r = seeded(106);
  for (let i = 0; i < 44; i++) {
    const y = 3.0 + (i / 44) * 6.0, a = i * 2.4, q = 0.3 + r() * 0.75;
    bamB.card(v(Math.cos(a) * q + (y / 9) ** 2 * 0.8, y, Math.sin(a) * q), 1.0, v(Math.cos(a) + r() - 0.5, 0.4, Math.sin(a) + r() - 0.5), v(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6).normalize(), 0.5 + (i / 44) * 0.5);
  }
  const bamboo = { trunk: (sides: number) => limb([[0, -0.3, 0], [0.05, 3, 0], [0.3, 6, 0], [0.8, 9, 0]], 0.06, 0.02, '#8fa955', sides), cards: bamB };

  const leaf = foliageMaterial(round, 0.02, 'leaf'), cherry = foliageMaterial(round, 0.02, 'cherry'), bush = foliageMaterial(round, 0.02, 'bush'), needles = foliageMaterial(needle, 0.012), bam = foliageMaterial(bambooLeaf, 0.045);
  const make = (m: { trunk: (sides: number) => BufferGeometry; cards: CardBuilder }, mat: Material, cast?: Material): TreeModel =>
    ({ cast, trunk: { near: m.trunk(7), far: m.trunk(3), mat: bark }, leaves: { near: m.cards.build(), far: m.cards.build(3), mat } });
  return { broad: broad.map((b) => make(b, leaf, foliageShadow(round, 'leaf'))), cherry: make(cherryTree, cherry, foliageShadow(round, 'cherry')), cedar: make(cedar, needles), pine: make(pine, needles), bamboo: make(bamboo, bam), bush };
}
interface Part { near: BufferGeometry; far: BufferGeometry; mat: Material }
export interface TreeModel { trunk: Part; leaves: Part; /** Shadows of bare branches, once they are. */ cast?: Material }
let grown: ReturnType<typeof treeModels> | null = null;
/** The trees themselves, shared by everywhere they grow. */
export const trees = () => (grown ??= treeModels());

let bushes: { near: BufferGeometry; far: BufferGeometry; mat: Material } | null = null;
export function bushModel() {
  if (bushes) return bushes;
  const c = new CardBuilder(seeded(107));
  c.blob(new Vector3(0, 0.42, 0), 0.6, 0.46, 46, 0.46); c.blob(new Vector3(0.24, 0.62, 0.1), 0.34, 0.28, 16, 0.4); c.blob(new Vector3(-0.3, 0.5, -0.16), 0.32, 0.3, 16, 0.4);
  return (bushes = { near: c.build(), far: c.build(3), mat: trees().bush });
}

/** Is this broadleaf a cherry? Often by a road, where somebody planted it, and now and then up a hillside. */
export const isCherry = (x: number, z: number, clearance: number) => {
  const h = Math.sin(Math.round(x * 10) * 7.13 + Math.round(z * 10) * 3.71) * 9301.7;
  return h - Math.floor(h) < (clearance < 11 ? 0.42 : 0.05) + Math.max(0, fbm(x * 0.012 + 70, z * 0.012, 2) - 0.2) * 1.1;
};

export const TINTS: Record<TreeKind | 'cherry', string[]> = {
  cherry: ['#6d8544', '#7a8a48', '#5f7a40'],
  broadleaf: ['#77904a', '#64803f', '#869453', '#56703c', '#94985a'],
  cedar: ['#4f6a42', '#5b7345', '#46603d'],
  pine: ['#566f3c', '#4c653a'],
  bamboo: ['#96a654', '#84984b', '#a5ac60'],
};

/** Every tree on the island, for working out what is in the shade of what. */
export const TREES: { x: number; y: number; z: number; r: number; h: number }[] = [];

export function buildVegetation(terrain: Terrain, physics: Physics, parent: Group) {
  const stock = trees(), scatter = (m: TreeModel, sheds?: 'leaf' | 'cherry') => new Scatter([{ geo: m.trunk.near, far: m.trunk.far, mat: m.trunk.mat, tinted: false, sooner: 0.2 }, { geo: m.leaves.near, far: m.leaves.far, mat: m.leaves.mat, tinted: true, cast: m.cast, sheds }]);
  const models = { broad: stock.broad.map((m) => scatter(m, 'leaf')), cherry: scatter(stock.cherry, 'cherry'), cedar: scatter(stock.cedar), pine: scatter(stock.pine), bamboo: scatter(stock.bamboo) };
  let r = seeded(2024);
  const placed: { x: number; z: number; gap: number }[] = [];
  const lookout = SITES.find((s) => s.kind === 'lookout')!;

  const plant = (as: TreeKind | 'cherry', x: number, z: number, size = 1) => {
    const kind = as === 'cherry' ? 'broadleaf' : as, cherry = as === 'cherry' || (kind === 'broadleaf' && size === 1 && isCherry(x, z, terrain.clearance(x, z)));
    const y = terrain.heightAt(x, z) - 0.05;
    const tint = new Color(TINTS[kind][Math.floor(r() * TINTS[kind].length)]);
    tint.multiplyScalar(1.15 + r() * 0.3);
    const s = size * (0.8 + r() * 0.5), ry = kind === 'pine' ? Math.atan2(-z, x) + (r() - 0.5) : r() * 6.28; // pines lean inland
    const scale = new Vector3(s, s * (0.9 + r() * 0.25), s);
    if (cherry) { r(); models.cherry.add(x, y, z, scale, ry, tint); }
    else if (kind === 'broadleaf') models.broad[r() < 0.5 ? 0 : 1].add(x, y, z, scale, ry, tint);
    else models[kind].add(x, y, z, scale, ry, tint);
    TREES.push({ x, y, z, r: { broadleaf: 3, cedar: 2, pine: 2.6, bamboo: 1.3 }[kind] * s, h: { broadleaf: 6.4, cedar: 10, pine: 6, bamboo: 7 }[kind] * s });
    const rad = { broadleaf: 0.26, cedar: 0.25, pine: 0.3, bamboo: 0.08 }[kind] * s;
    physics.addStatic(RAPIER.ColliderDesc.cylinder(2.3, rad).setTranslation(x, y + 2.1, z), true);
  };

  for (const g of GROVES) {
    const tries = Math.round(((g.r * g.r) / (g.gap * g.gap)) * 14);
    for (let i = 0; i < tries; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()) * g.r, x = g.x + Math.cos(a) * q, z = g.z + Math.sin(a) * q;
      const kind = g.kinds[Math.floor(r() * g.kinds.length)];
      const need = kind === 'broadleaf' ? 2.9 : kind === 'bamboo' ? 1.2 : 2.2;
      if (terrain.clearance(x, z) < need || terrain.coastAt(x, z) < 9 || terrain.slopeAt(x, z) > 0.95) continue;
      if (q > g.r * 0.7 && fbm(x * 0.09, z * 0.09, 2) < 0) continue; // ragged edges
      // Keep the lookout's view over the village and harbour open.
      if (z > lookout.z - 8 && z < lookout.z + 34 && Math.abs(x - lookout.x) < 12 + (z - lookout.z) * 0.5) continue;
      if (placed.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < Math.max(p.gap, g.gap) ** 2 * (0.75 + r() * 0.3))) continue;
      placed.push({ x, z, gap: g.gap });
      plant(kind, x, z);
    }
  }
  // Specimen trees: shade by the house, the big camphor at the crossroads, the shrine's guardian
  for (const [k, x, z, s] of [
    ['cherry', 57.5, 100.4, 1.05], ['broadleaf', 80.5, 102.5, 0.8], ['broadleaf', -48.5, 24, 1.15], ['broadleaf', -67.5, 24, 1.1], ['cherry', 19, 103, 0.85],
    ['broadleaf', 59.5, 72, 1.3], ['cherry', 103, 88, 1.05], ['broadleaf', -7, 60, 1.2], ['pine', -106.5, 210.5, 0.9], ['broadleaf', 143, 104, 0.9], ['pine', 14, 141, 1], ['pine', -194, 20, 1], ['pine', -196, 58, 1.1],
  ] as [TreeKind | 'cherry', number, number, number][]) plant(k, x, z, s);
  // Rows of cherries along the roads people walk, planted by somebody's great-grandparents
  for (const [id, from, to, side, gap] of [['coast', [-60, 156], [-12, 128], 1, 9], ['coast', [-12, 128], [-60, 156], -1, 9], ['farm', [-150, 52], [-90, 49], -1, 10], ['farm', [-30, 47], [0, 52], 1, 9], ['lane', [112, 104], [70, 94], -1, 9], ['paddy', [-81, 140], [-80, 70], 1, 11], ['coast', [-190, 90], [-180, 132], -1, 10]] as [string, [number, number], [number, number], number, number][]) {
    const road = terrain.road(id), a = road.nearest(...from).i, b = road.nearest(...to).i, lo = Math.min(a, b), hi = Math.max(a, b);
    for (let i = lo; i <= hi; i += Math.round(gap / road.step)) {
      const p = road.side(i, side * (road.half + 3.3 + r() * 0.5));
      if (terrain.clearance(p.x, p.z) < 2.3 || terrain.coastAt(p.x, p.z) < 7 || terrain.slopeAt(p.x, p.z) > 0.7 || placed.some((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 22)) continue;
      placed.push({ x: p.x, z: p.z, gap }); plant('cherry', p.x, p.z, 0.95);
    }
  }

  // The long way round by the east shore, where the woods have closed over the road: cool all day, with the sea between the trunks
  {
    const rest = r, road = terrain.road('coast'), [a, b] = road.between([40, -206], [205, 20]), lo = Math.min(a, b), n = Math.abs(b - a);
    r = seeded(515);
    for (const side of [-1, 1]) for (let i = side > 0 ? 0 : 3; i < n; i += Math.round((4.6 + r() * 1.8) / road.step)) {
      const p = road.side(lo + i, side * (road.half + 2.9 + r() * 0.8)), size = 1.25 + r() * 0.3;
      if (terrain.clearance(p.x, p.z) < 2.6 || terrain.coastAt(p.x, p.z) < 7 || terrain.slopeAt(p.x, p.z) > 0.9) continue;
      if (placed.some((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 11)) continue;
      placed.push({ x: p.x, z: p.z, gap: 4 }); plant('broadleaf', p.x, p.z, size);
    }
    r = rest;
  }

  for (const s of [...models.broad, models.cherry, models.cedar, models.pine, models.bamboo]) s.build(parent);
  buildShrubs(terrain, parent, stock.bush, r);
  buildCrops(terrain, parent, r);
}

/** Low fruit trees, planted wherever they're asked for. */
export function smallTree(parent: Group, at: Matrix4[], habit: 'green' | 'leaf' = 'green') {
  const c = new CardBuilder(seeded(131));
  for (const [x, y, z, s] of [[0, 1.75, 0, 0.62], [0.42, 1.45, 0.1, 0.45], [-0.36, 1.5, 0.26, 0.46], [0.02, 1.42, -0.42, 0.45]]) c.blob(new Vector3(x, y, z), s, s * 0.8, 30, 0.52);
  const trunk = paintGeo(new CylinderGeometry(0.05, 0.09, 1.5, 8).translate(0, 0.72, 0), '#7a6650');
  const leaves = new InstancedMesh(c.build(), foliageMaterial(leafCard('round'), 0.02, habit), at.length), trunks = new InstancedMesh(trunk, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), at.length);
  at.forEach((m, i) => { leaves.setMatrixAt(i, m); trunks.setMatrixAt(i, m); leaves.setColorAt(i, new Color('#6d8a45').multiplyScalar(1 + (i % 3) * 0.08)); });
  for (const m of [leaves, trunks]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); }
}

function boulder(w: number, h: number) {
  const rock = new SphereGeometry(1, w, h), p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + fbm(x * 1.7 + 5, y * 1.7 + z * 1.9, 3) * 0.55;
    p.setXYZ(i, x * k, y * k * 0.72, z * k);
  }
  rock.computeVertexNormals();
  return paintGeo(rock, '#ffffff');
}
let stones: { near: BufferGeometry; far: BufferGeometry; mat: Material } | null = null;
export function rockModel() {
  if (stones) return stones;
  const map = rockFace();
  return (stones = { near: boulder(14, 10), far: boulder(7, 5), mat: new MeshStandardMaterial({ vertexColors: true, map, bumpMap: heightOf(map), bumpScale: 8, roughness: 1, envMapIntensity: 0.3 }) });
}

/** Where Minato's bus will stop one day. Nothing grows in front of it. */
const STOP = { x: 62.5, z: 124 };
/** And nothing in front of the ice house, where the blocks are put out. */
const ICE_YARD = { x: 6.6, z: -213, r: 9 };
/** Hydrangeas, roadside bushes and boulders. */
function buildShrubs(terrain: Terrain, parent: Group, leaf: Material, r: Rng) {
  const bush = new Scatter([{ geo: bushModel().near, far: bushModel().far, mat: leaf, tinted: true }], true);
  const heads = new CardBuilder(seeded(111)), hr = seeded(108);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, q = 0.12 + hr() * 0.54;
    heads.blob(new Vector3(Math.cos(a) * q, 0.9 - q * q * 0.8, Math.sin(a) * q), 0.07 + hr() * 0.03, 0.06, 6, 0.19);
  }
  const bloom = new Scatter([{ geo: heads.build(), far: heads.build(4), mat: foliageMaterial(floretCard(), 0.02, 'uHydrangea'), tinted: true }], true);
  const greens = ['#5f7c3a', '#6e863f', '#4f6b34'].map((h) => new Color(h));
  const blooms = ['#7f9be0', '#a98be0', '#e39ac8', '#8fb6ec', '#d5dcf0'].map((h) => mute(new Color(h), 0.3));

  for (const road of terrain.roads) {
    if (road.def.kind === 'steps' || road.def.mainland) continue;
    for (let i = 6; i < road.count - 6; i++) for (const side of [-1, 1]) {
      const p0 = road.at(i);
      const cluster = fbm(p0.x * 0.045 + side * 9, p0.z * 0.045, 2);
      if (cluster < 0.1 || r() > 0.34) continue;
      const p = road.side(i, side * (road.half + 1.7 + r() * 2.3));
      if (terrain.clearance(p.x, p.z) < 1.2 || terrain.coastAt(p.x, p.z) < 14) continue;
      const s = 0.8 + r() * 0.7, y = terrain.heightAt(p.x, p.z) - 0.05, ry = r() * 6.28;
      const tint = greens[Math.floor(r() * 3)];
      if (terrain.inBore(p.x, y, p.z, s * 0.6)) continue;
      if (Math.abs(p.x - STOP.x) < 6 && Math.abs(p.z - STOP.z) < 5) continue;
      if (Math.hypot(p.x - ICE_YARD.x, p.z - ICE_YARD.z) < ICE_YARD.r) continue;
      bush.add(p.x, y, p.z, s, ry, tint);
      if (cluster > 0.2) bloom.add(p.x, y, p.z, s, ry, blooms[Math.floor(Math.abs(Math.sin(p0.x * 0.04)) * 5) % 5]);
    }
  }
  // Undergrowth softens the forest floor
  for (const g of GROVES) if (g.gap > 3) for (let i = 0; i < g.r * 1.6; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * g.r, x = g.x + Math.cos(a) * q, z = g.z + Math.sin(a) * q;
    if (terrain.clearance(x, z) < 1.6 || terrain.coastAt(x, z) < 12 || terrain.slopeAt(x, z) > 0.8) continue;
    const y = terrain.heightAt(x, z) - 0.05, s = 0.7 + r() * 0.8, ry = r() * 6.28, tint = greens[Math.floor(r() * 3)];
    if (!terrain.inBore(x, y, z, s)) bush.add(x, y, z, s, ry, tint);
  }
  bush.build(parent);
  bloom.build(parent);

  // Boulders along the shore and on steep ground
  const rocks = new Scatter([{ geo: rockModel().near, far: rockModel().far, mat: rockModel().mat, tinted: true }]);
  const stone = ['#c2b9aa', '#aaa196', '#cfc6b6'].map((h) => new Color(h));
  for (let i = 0; i < 9800; i++) {
    const x = 78 + (r() - 0.5) * 700, z = -84 + (r() - 0.5) * 680, d = terrain.coastAt(x, z);
    const cliffy = terrain.slopeAt(x, z);
    if (d < -9 || (d > 6 && cliffy < 0.75) || terrain.clearance(x, z) < 2.5 || Math.hypot(x - 70, z - 165) < 55) continue;
    if (d <= 6 && fbm(x * 0.03, z * 0.03, 2) < (cliffy > 0.35 ? -0.1 : 0.2)) continue;
    const s = 0.35 + r() * r() * 1.9;
    const y = terrain.heightAt(x, z) + s * 0.1, size = new Vector3(s, s * (0.7 + r() * 0.5), s), ry = r() * 6.28, tint = stone[Math.floor(r() * 3)];
    if (!terrain.inBore(x, y, z, s)) rocks.add(x, y, z, size, ry, tint);
  }
  rocks.build(parent);
}

/** One planting of rice. */
export function sheaf(blades: number, wide: number) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], br = seeded(109);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.283 + br(), h = 0.4 + br() * 0.3, l = 0.1 + br() * 0.17, px = Math.cos(a + 1.57) * wide, pz = Math.sin(a + 1.57) * wide, x = Math.cos(a), z = Math.sin(a);
    const pts = [[x * 0.04 - px, 0, z * 0.04 - pz, 0.55], [x * 0.04 + px, 0, z * 0.04 + pz, 0.55], [x * l * 0.5 + px, h * 0.65, z * l * 0.5 + pz, 0.95], [x * 0.04 - px, 0, z * 0.04 - pz, 0.55], [x * l * 0.5 + px, h * 0.65, z * l * 0.5 + pz, 0.95], [x * l * 0.5 - px, h * 0.65, z * l * 0.5 - pz, 0.95], [x * l * 0.5 - px, h * 0.65, z * l * 0.5 - pz, 0.95], [x * l * 0.5 + px, h * 0.65, z * l * 0.5 + pz, 0.95], [x * l * 1.25, h, z * l * 1.25, 1.15]];
    for (const p of pts) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); col.push(p[3], p[3], p[3] * 0.9); }
  }
  const tuft = new BufferGeometry();
  tuft.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  tuft.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  tuft.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return tuft;
}

/** Rice, vegetable rows and the sunflower field. */
function buildCrops(terrain: Terrain, parent: Group, r: Rng) {
  const rice = new Scatter([{ geo: sheaf(11, 0.0085), far: sheaf(4, 0.024), mat: foliageMaterial(null, 0.14, 'rice'), tinted: true, shadow: false }]);
  PADDIES.forEach((p, k) => {
    const base = new Color(['#8ba04a', '#7a9443', '#9ba551', '#849c47'][k % 4]);
    for (let z = p.z0 + 0.7; z < p.z1 - 0.4; z += 0.72) for (let x = p.x0 + 0.6; x < p.x1 - 0.4; x += 0.56) {
      rice.add(x + (r() - 0.5) * 0.1, p.level - 0.2, z + (r() - 0.5) * 0.1, 0.9 + r() * 0.35, r() * 6.28, base.clone().multiplyScalar(0.9 + r() * 0.22));
    }
  });
  rice.build(parent);

  const field = SITES.find((s) => s.kind === 'field')!, fy = terrain.siteHeight(field);
  const cab = new CardBuilder(seeded(110));
  cab.blob(new Vector3(0, 0.16, 0), 0.24, 0.17, 9, 0.36);
  const cabbage = new Scatter([{ geo: cab.build(), mat: foliageMaterial(leafCard('round'), 0.01), tinted: true }]);
  const rowTint = ['#87a35c', '#5f8344', '#9fb078', '#4e7546'].map((h) => new Color(h));
  for (let row = 0; row < 12; row++) for (let i = 0; i < 40; i++) {
    const x = field.x - field.w / 2 + 1.4 + i * 0.8, z = field.z - field.d / 2 + 1.5 + row * 1.75;
    if (r() < 0.04) continue;
    cabbage.add(x, fy + 0.05, z, 0.8 + (row % 3) * 0.22 + r() * 0.2, r() * 6, rowTint[Math.floor(row / 3) % 4]);
  }
  cabbage.build(parent);

  const stem = paintGeo(new CylinderGeometry(0.022, 0.03, 1.7, 5).translate(0, 0.85, 0), '#6b9a3e');
  const leaves = [0.5, 0.8, 1.1, 1.35].map((y, i) => paintGeo(new SphereGeometry(0.2, 6, 4).scale(1, 0.12, 0.6).rotateZ(-0.35).translate(0.2, y, 0).rotateY(i * 2.2), '#6b9a3e'));
  const petals = [...Array(12)].map((_, i) => paintGeo(new SphereGeometry(0.13, 5, 3).scale(1, 0.45, 0.2).translate(0.24, 0, 0).rotateZ((i / 12) * 6.283).rotateX(-0.35).translate(0, 1.72, 0.05), '#f6bf26'));
  const eye = paintGeo(new SphereGeometry(0.16, 9, 6).scale(1, 1, 0.4).rotateX(-0.35).translate(0, 1.72, 0.05), '#6b4424');
  const sunflower = new Scatter([{ geo: mergeGeometries([stem, ...leaves, ...petals, eye])!, mat: foliageMaterial(null, 0.035, 'uSunflower'), tinted: true, when: year.uSunflower }]), rape = new Scatter([{ geo: rapeseed(), far: rapeseed(3), sooner: 0.2, mat: rapeMaterial(), tinted: true, shadow: false, when: year.uRape }]);
  const sf = SITES.find((s) => s.kind === 'sunflowers')!, sy = terrain.siteHeight(sf);
  for (let row = 0; row < 11; row++) for (let i = 0; i < 24; i++) {
    const x = sf.x - sf.w / 2 + 0.8 + i * 0.88 + (r() - 0.5) * 0.3, z = sf.z - sf.d / 2 + 1 + row * 1.2 + (r() - 0.5) * 0.3;
    sunflower.add(x, sy, z, 0.85 + r() * 0.35, (r() - 0.5) * 0.6, new Color().setScalar(0.92 + r() * 0.12));
  }
  sunflower.build(parent);
  // The same field in spring
  for (let row = 0; row < 26; row++) for (let i = 0; i < 46; i++) rape.add(sf.x - sf.w / 2 + 0.6 + i * 0.46 + (r() - 0.5) * 0.25, sy, sf.z - sf.d / 2 + 0.7 + row * 0.52 + (r() - 0.5) * 0.25, 0.8 + r() * 0.45, r() * 6.28, new Color().setScalar(0.92 + r() * 0.14));
  rape.build(parent);
  // Spider lilies come up along the paddy banks at the equinox, all at once
  const lily = new Scatter([{ geo: spiderLily(), mat: foliageMaterial(null, 0.03, 'uLily'), tinted: true, shadow: false, when: year.uLily }], true);
  for (const p of PADDIES) for (let i = 0; i < 26; i++) {
    const along = r(), end = r() < 0.5, x = end ? p.x0 + along * (p.x1 - p.x0) : r() < 0.5 ? p.x0 - 0.55 : p.x1 + 0.55, z = end ? (r() < 0.5 ? p.z0 - 0.55 : p.z1 + 0.55) : p.z0 + along * (p.z1 - p.z0);
    if (fbm(x * 0.15, z * 0.15, 2) > -0.05) lily.add(x + (r() - 0.5) * 0.3, p.level + 0.1, z + (r() - 0.5) * 0.3, 0.85 + r() * 0.35, r() * 6.28, new Color().setScalar(0.9 + r() * 0.2));
  }
  lily.build(parent);
}

let rapeMat: Material | null = null;
export const rapeMaterial = () => (rapeMat ??= foliageMaterial(null, 0.07, 'uRape'));
const rapeGeo: Record<number, BufferGeometry> = {}; let lilyGeo: BufferGeometry | null = null;
/** Rapeseed in flower: a knee-high stem and a head of yellow. */
export function rapeseed(every = 1) {
  if (rapeGeo[every]) return rapeGeo[every];
  const parts: BufferGeometry[] = [], q = seeded(121);
  for (let s = 0; s < 3; s++) {
    const a = s * 2.1, lean = 0.09, h = 0.62 + q() * 0.2, x = Math.cos(a) * lean, z = Math.sin(a) * lean;
    parts.push(limb([[0, 0, 0], [x, h * 0.6, z], [x * 1.4, h, z * 1.4]], 0.008, 0.005, '#7d9c46', 3), paintGeo(new SphereGeometry(0.07, 4, 2).scale(1.3, 0.12, 0.6).translate(x + 0.06, h * 0.35, z), '#7d9c46'));
    for (let i = 0; i < 9; i += every) { const b = i * 2.4, w = 0.018 + (i / 9) * 0.04; parts.push(paintGeo(new SphereGeometry(0.021 * Math.sqrt(every), 4, 2).scale(1.2, 0.7, 1.2).translate(x * 1.4 + Math.cos(b) * w, h + 0.05 - i * 0.016, z * 1.4 + Math.sin(b) * w), i % 3 ? '#f3d01f' : '#fbe04a')); }
  }
  return (rapeGeo[every] = mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }))!);
}
/** A red spider lily: petals curled right back, and stamens longer than all of it. */
export function spiderLily() {
  if (lilyGeo) return lilyGeo;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], red = new Color('#c8201c'), dark = new Color('#e2564a'), green = new Color('#6d8a45'), q = seeded(122);
  const strip = (pts: number[][], w: number, side: [number, number], c: Color) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], s = [side[0] * w, side[1] * w], A = [a[0] - s[0], a[1], a[2] - s[1]], B = [a[0] + s[0], a[1], a[2] + s[1]], C = [b[0] + s[0], b[1], b[2] + s[1]], D = [b[0] - s[0], b[1], b[2] - s[1]];
      for (const p of [A, B, C, A, C, D]) { pos.push(...p); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
    }
  };
  for (let f = 0; f < 3; f++) {
    const ox = (q() - 0.5) * 0.3, oz = (q() - 0.5) * 0.3, h = 0.4 + q() * 0.14;
    strip([[ox, 0, oz], [ox, h, oz]], 0.006, [1, 0], green); strip([[ox, 0, oz], [ox, h, oz]], 0.006, [0, 1], green);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, x = Math.cos(a), z = Math.sin(a), side: [number, number] = [-z, x]; strip([[ox, h, oz], [ox + x * 0.05, h + 0.045, oz + z * 0.05], [ox + x * 0.095, h + 0.02, oz + z * 0.095], [ox + x * 0.085, h - 0.02, oz + z * 0.085]], 0.007, side, red); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2, x = Math.cos(a), z = Math.sin(a); strip([[ox, h, oz], [ox + x * 0.08, h + 0.02, oz + z * 0.08], [ox + x * 0.14, h + 0.075, oz + z * 0.14]], 0.0022, [-z, x], dark); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return (lilyGeo = g);
}
