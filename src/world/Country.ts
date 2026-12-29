import { LANE } from './TeaLane';
import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Physics, RAPIER } from '../core/Physics';
import { fbm, seeded } from '../core/math';
import { Kit, type Lamp } from './Kit';
import type { Lamps } from './Lamps';
import { CELL, CELLS } from './Land';
import { onIsland, SITES, type Paddy, type TreeKind } from './layout';
import { isLandmark, raise } from './Landmarks';
import { HARBOURS, PLOT, STANDS } from './mainland';
import { foliageMaterial, type Habit } from './materials';
import { markings, paintMesh, type Marking } from './RoadPaint';
import { junctionMesh, roadRibbon } from './Roadside';
import { spanFeatures, type Feature } from './Spans';
import type { Terrain } from './Terrain';
import { townBuilding } from './TownBuildings';
import { shedding } from './Carpet';
import { bushModel, isCherry, rapeMaterial, rapeseed, rockModel, sheaf, TINTS, trees } from './Vegetation';
import { poles, pullIns, rails, reflectors, roadFeatures, type Run } from './Verge';
import { paddyWaterMaterial } from './Water';
import { seating, type Seat } from './seats';

/** Scenery comes and goes in the same squares as the ground. */
const TILE = CELL * CELLS;

/** What gets built for each square, and how near you have to be for it to be there. */
type LayerName = 'solid' | 'woods' | 'trim' | 'dress' | 'trunks';
const REACH: Record<LayerName, number> = { solid: 640, woods: 900, trim: 300, dress: 62, trunks: 70 };
const NAMES = Object.keys(REACH) as LayerName[];
/** Milliseconds a frame to spend building: gently as a rule, faster when something's nearly here. */
const EASY = 2.2, HURRY = 7;
/** Trees nearer than this get all their leaves, then a third, and beyond that they're just shapes. */
const FULL = 62, SHAPES = 150;

interface Layer { group: Group; work: Generator<void> | null; done: boolean; lamps: Lamp[]; seats: Seat[]; colliders: RAPIER.Collider[]; stands: Stand[]; own: { dispose(): void }[] }
/** One kind of tree in one square, drawn three ways. */
interface Stand { trunk: InstancedMesh | null; leaves: InstancedMesh; shapes: InstancedMesh | null; near: BufferGeometry; far: BufferGeometry; trunkNear?: BufferGeometry; trunkFar?: BufferGeometry }
interface Cell { ix: number; iz: number; runs: Run[]; features: Feature[]; dressing: ((kit: Kit) => void)[]; paint: Marking[]; layers: Map<LayerName, Layer>; bare: boolean }

const keyOf = (ix: number, iz: number) => ix * 4096 + iz;

/**
 * The mainland's scenery. It is far too big to stand all at once, so each square is put up a little
 * at a time while you're still well short of it, and taken down again behind you.
 */
export class Country {
  readonly group = new Group();
  private cells = new Map<number, Cell>();
  private live = new Set<Cell>();
  private eye = new Vector3(Infinity, 0, 0);
  private light = false;
  private busy: { cell: Cell; name: LayerName; layer: Layer } | null = null;
  private river = new Map<number, Run[]>();

  /** Room for whatever stands by the road here. */
  private stops: { x: number; z: number }[] = [];
  /** Somebody keeps the trees down below the viewpoint on the pass, or it would be a view of trees. */
  private view = SITES.find((s) => s.kind === 'passview')!;
  private outlook(x: number, z: number) {
    const { view } = this, dx = x - view.x, dz = z - view.z, s = Math.sin(view.rot), c = Math.cos(view.rot), out = -dx * s - dz * c;
    return out > 0 && out < 230 && Math.abs(dx * c - dz * s) < 12 + out * 0.6;
  }
  private kept(x: number, z: number) { return this.stops.some((s) => Math.abs(s.x - x) < 6.5 && Math.abs(s.z - z) < 6.5); }

  constructor(private terrain: Terrain, private physics: Physics, private lamps: Lamps) {
    const at = (x: number, z: number) => this.cell(Math.floor(x / TILE), Math.floor(z / TILE));
    const cut = (road: Run['road'], put: (x: number, z: number, run: Run) => void) => {
      for (let i = 0; i < road.count - 1;) {
        const p = road.pts[i], ix = Math.floor(p.x / TILE), iz = Math.floor(p.z / TILE);
        let j = i + 1;
        while (j < road.count - 1 && Math.floor(road.pts[j].x / TILE) === ix && Math.floor(road.pts[j].z / TILE) === iz) j++;
        put(p.x, p.z, { road, from: i, to: j });
        i = j;
      }
    };
    for (const road of terrain.roads) if (road.def.mainland) cut(road, (x, z, run) => at(x, z).runs.push(run));
    for (const river of terrain.land.rivers) cut(river, (x, z, run) => { const k = keyOf(Math.floor(x / TILE), Math.floor(z / TILE)), list = this.river.get(k); if (list) list.push(run); else this.river.set(k, [run]); });
    this.stops = pullIns(terrain);
    const add = (f: Feature) => at(f.x, f.z).features.push(f);
    for (const span of terrain.land.spans) if (span.road.def.mainland) spanFeatures(terrain, span).forEach(add);
    for (const s of SITES) if (!onIsland(s) && isLandmark(s.kind)) add({ x: s.x, z: s.z, build: (kit) => raise(kit, s, terrain.siteHeight(s)) });
    for (const s of terrain.land.sites) {
      if (!townKinds.has(s.kind) || onIsland(s)) continue;
      const put = (kit: Kit, which: 'main' | 'fine') => kit.stamp(townBuilding(s.kind, s.style ?? 0)!, s.x, terrain.siteHeight(s), s.z, s.rot, 0.92 + ((s.style ?? 0) % 5) * 0.04, which);
      add({ x: s.x, z: s.z, build: (kit) => put(kit, 'main') });
      at(s.x, s.z).dressing.push((kit) => put(kit, 'fine'));
    }
    roadFeatures(terrain).forEach(add);
    for (const m of markings(terrain)) { const p = m.road.at(m.i); if (m.road.def.mainland) at(p.x, p.z).paint.push(m); }
    for (const q of HARBOURS) quayFeatures(q).forEach(add);
  }

  private cell(ix: number, iz: number) {
    const key = keyOf(ix, iz);
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = { ix, iz, runs: [], features: [], dressing: [], paint: [], layers: new Map(), bare: false }));
    return c;
  }
  private gap(c: Cell, x: number, z: number) { return Math.hypot(Math.max(c.ix * TILE - x, 0, x - (c.ix + 1) * TILE), Math.max(c.iz * TILE - z, 0, z - (c.iz + 1) * TILE)); }

  setDetail(light: boolean) { this.light = light; this.eye.x = Infinity; }

  /** Anything still being built or waited for? For tests and loading screens. */
  get pending() { let n = 0; for (const c of this.live) for (const l of c.layers.values()) if (!l.done) n++; return n; }

  update(eye: Vector3) {
    if (Math.hypot(eye.x - this.eye.x, eye.z - this.eye.z) > 12) { this.eye.copy(eye); this.look(); }
    const until = performance.now() + (this.urgent() ? HURRY : EASY);
    while (performance.now() < until) if (!this.step(until)) break;
  }

  /** Is something unfinished right in front of us? */
  private urgent() { for (const c of this.live) if (this.gap(c, this.eye.x, this.eye.z) < 150) for (const [n, l] of c.layers) if (!l.done && n !== 'trunks' && (n !== 'dress' || this.gap(c, this.eye.x, this.eye.z) < 30)) return true; return false; }

  /** Decide what should exist from here. */
  private look() {
    const { x, z } = this.eye, far = REACH.woods, near = this.light ? FULL * 0.5 : FULL;
    for (let ix = Math.floor((x - far) / TILE); ix <= Math.floor((x + far) / TILE); ix++) for (let iz = Math.floor((z - far) / TILE); iz <= Math.floor((z + far) / TILE); iz++) {
      const known = this.cells.get(keyOf(ix, iz)), c = known ?? this.cell(ix, iz);
      if (!known) c.bare = !this.terrain.land.mainlandNear((ix + 0.5) * TILE, (iz + 0.5) * TILE, TILE);
      if (c.bare) continue;
      const d = this.gap(c, x, z);
      for (const n of NAMES) if (d < REACH[n] && !c.layers.has(n)) { c.layers.set(n, { group: new Group(), work: null, done: false, lamps: [], seats: [], colliders: [], stands: [], own: [] }); this.live.add(c); }
    }
    for (const c of this.live) {
      const d = this.gap(c, x, z);
      for (const [n, l] of c.layers) {
        if (d > REACH[n] * 1.15 + 30) { this.remove(c, n, l); continue; }
        for (const s of l.stands) dress(s, d, near);
      }
      if (!c.layers.size) this.live.delete(c);
    }
  }

  /** Do one small piece of work. False if there's nothing that can be done yet. */
  private step(until: number) {
    if (!this.busy) {
      let best = Infinity;
      for (const c of this.live) {
        const d = this.gap(c, this.eye.x, this.eye.z);
        for (const [name, layer] of c.layers) {
          if (layer.done) continue;
          const wait = d / REACH[name] + (name === 'solid' ? 0 : 0.05);
          if (wait < best && this.groundReady(c)) { best = wait; this.busy = { cell: c, name, layer }; }
        }
      }
      if (!this.busy) return false;
    }
    const { cell, name, layer } = this.busy;
    layer.work ??= this.build(cell, name, layer);
    while (performance.now() < until) if (layer.work.next().done) { this.finish(cell, layer); this.busy = null; break; }
    return true;
  }
  /** The square and everything round it, since fences and trees look over the edge. */
  private groundReady(c: Cell) { let all = true; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!this.terrain.fetch(c.ix + i, c.iz + j)) all = false; return all; }

  private finish(c: Cell, l: Layer) {
    l.work = null; l.done = true;
    l.group.traverse((o) => { o.updateMatrixWorld(); o.matrixAutoUpdate = false; });
    this.group.add(l.group);
    if (l.lamps.length) this.lamps.add(l.lamps);
    seating.add(l.seats);
    const d = this.gap(c, this.eye.x, this.eye.z);
    for (const s of l.stands) dress(s, d, this.light ? FULL * 0.5 : FULL);
  }
  private complete(c: Cell, name: LayerName) {
    const l = c.layers.get(name);
    if (!l || l.done) return;
    l.work ??= this.build(c, name, l);
    while (!l.work.next().done);
    this.finish(c, l);
    if (this.busy?.layer === l) this.busy = null;
  }
  private remove(c: Cell, name: LayerName, l: Layer) {
    if (this.busy?.layer === l) this.busy = null;
    this.group.remove(l.group);
    if (l.lamps.length && l.done) this.lamps.remove(l.lamps);
    seating.remove(l.seats);
    for (const k of l.colliders) this.physics.world.removeCollider(k, false);
    for (const o of l.own) o.dispose();
    c.layers.delete(name);
  }

  /** Never let anything drive on to a bridge that isn't there yet. */
  support(bodies: { x: number; z: number }[]) {
    for (const b of bodies) for (const c of this.live) if (this.gap(c, b.x, b.z) < 40) this.complete(c, 'solid');
  }
  /** Everything close by, straight away. For the start, and after a jump. */
  prepare(eye: Vector3) {
    this.eye.copy(eye); this.look();
    for (const c of this.live) if (this.gap(c, eye.x, eye.z) < 150) for (const n of ['solid', 'trim', 'woods', 'dress'] as const) this.complete(c, n);
  }

  // ---- building one square -------------------------------------------------

  private build(c: Cell, name: LayerName, l: Layer) { return name === 'solid' ? this.solid(c, l) : name === 'woods' ? this.woods(c, l) : name === 'trim' ? this.trim(c, l) : name === 'dress' ? this.dress(c, l) : this.trunks(c, l); }

  private own(l: Layer, g: Group = l.group) { g.traverse((o) => { if (o instanceof InstancedMesh) l.own.push(o); else if (o instanceof Mesh || 'geometry' in o) l.own.push((o as Mesh).geometry); }); }

  /** Roads, bridges, buildings, paddies and rivers. */
  private *solid(c: Cell, l: Layer): Generator<void> {
    const { terrain } = this, kit = new Kit(this.physics, Infinity), first = terrain.roads.findIndex((r) => r.def.mainland);
    l.lamps = kit.lamps; l.seats = kit.seats; l.colliders = kit.colliders;
    for (const run of c.runs) for (let i = run.from; i < run.to; i += 40) { l.group.add(roadRibbon(terrain, run.road, terrain.roads.indexOf(run.road) - first, i, Math.min(run.to, i + 40))); yield; }
    for (const j of terrain.land.junctions) if (Math.floor(j.x / TILE) === c.ix && Math.floor(j.z / TILE) === c.iz && j.arms.some((m) => m.road.def.mainland)) { l.group.add(junctionMesh(terrain, j)); yield; }
    for (const f of c.features) { f.build(kit); yield; }
    const x0 = c.ix * TILE, z0 = c.iz * TILE, wet: BufferGeometry[] = [], field: BufferGeometry[] = [];
    for (const p of terrain.land.paddies) {
      const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2;
      if (z > -460 || x < x0 || x >= x0 + TILE || z < z0 || z >= z0 + TILE) continue;
      kit.stamp((terraceMould ??= Kit.mould(terrace)), x, p.level, z);
      paddyRamps(kit, terrain, p);
      field.push(new PlaneGeometry(PLOT.w + 0.2, PLOT.d + 0.2).rotateX(-Math.PI / 2).translate(x, p.level - 0.14, z));
      yield;
    }
    for (const run of this.river.get(keyOf(c.ix, c.iz)) ?? []) wet.push(ribbon(run));
    if (wet.length) l.group.add(new Mesh(mergeGeometries(wet)!, (water ??= paddyWaterMaterial())));
    if (field.length) l.group.add(new Mesh(mergeGeometries(field)!, (paddy ??= paddyWaterMaterial(true))));
    yield* kit.assemble(l.group);
    this.own(l);
  }

  /** What people have put outside their doors. */
  private *dress(c: Cell, l: Layer): Generator<void> {
    const kit = new Kit(null, Infinity);
    for (const put of c.dressing) put(kit);
    yield* kit.assemble(l.group);
    this.own(l);
  }

  /** Every tree in the square, by kind. The same ones each time. */
  private *grow(c: Cell): Generator<void, Map<string, { m: number[]; c: number[]; r: number[] }>> {
    const { terrain } = this, out = new Map<string, { m: number[]; c: number[]; r: number[] }>(), GAP = 6.1, n = Math.floor(TILE / GAP), at = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), tint = new Color();
    const x0 = c.ix * TILE, z0 = c.iz * TILE, r = seeded(c.ix * 7919 + c.iz * 104729 + 17);
    const stands = STANDS.filter((k) => this.gap(c, k.x, k.z) < k.r);
    // Shuffled, so that drawing only the first few still covers the ground
    const order = Array.from({ length: n * n }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let since = 0;
    for (const k of order) {
      const x = x0 + ((k % n) + 0.5 + (r() - 0.5) * 0.8) * GAP, z = z0 + (Math.floor(k / n) + 0.5 + (r() - 0.5) * 0.8) * GAP, a = r(), b = r(), d = r();
      if (++since % 60 === 0) yield;
      const coast = terrain.coastAt(x, z), wood = terrain.land.wood(x, z, coast);
      if (a > wood * 0.93 || (terrain.clearance(x, z) < 2.6 || this.kept(x, z)) || terrain.slopeAt(x, z) > 1.7 || terrain.land.rivers.some((v) => v.within(x, z, 8))) continue;
      if (this.outlook(x, z)) continue;
      const stand = stands.find((v) => Math.hypot(v.x - x, v.z - z) < v.r * (0.85 + 0.3 * fbm(x * 0.02, z * 0.02, 2))), kinds: TreeKind[] = stand?.kinds ?? (coast < 34 ? ['pine', 'broadleaf', 'broadleaf'] : fbm(x * 0.006 + 30, z * 0.006, 2) > 0.12 ? ['cedar', 'cedar', 'broadleaf'] : ['broadleaf', 'broadleaf', 'broadleaf', 'cedar']);
      const kind = kinds[Math.floor(b * kinds.length)], size = (kind === 'broadleaf' ? 0.95 : 1) * (0.85 + d * 0.55), y = terrain.heightAt(x, z) - 0.05, name = kind === 'broadleaf' ? (isCherry(x, z, terrain.clearance(x, z)) ? 'cherry' : b * 7 % 1 < 0.5 ? 'broad0' : 'broad1') : kind;
      let list = out.get(name);
      if (!list) out.set(name, (list = { m: [], c: [], r: [] }));
      at.compose(p.set(x, y, z), q.setFromAxisAngle(up, kind === 'pine' ? a * 40 : d * 6.28 * 7), s.set(size, size * (0.92 + a * 0.22), size)).toArray(list.m, list.m.length);
      tint.set(TINTS[kind][Math.floor(d * 0.999 * TINTS[kind].length)]).multiplyScalar(1.12 + b * 0.3).toArray(list.c, list.c.length);
      list.r.push({ broadleaf: 0.26, cedar: 0.25, pine: 0.3, bamboo: 0.08 }[kind] * size);
    }
    return out;
  }

  private *woods(c: Cell, l: Layer): Generator<void> {
    const all = yield* this.grow(c), stock = trees();
    for (const [name, list] of all) {
      const model = name === 'broad0' ? stock.broad[0] : name === 'broad1' ? stock.broad[1] : stock[name as 'cedar' | 'pine' | 'bamboo' | 'cherry'], n = list.r.length;
      const m = new InstancedBufferAttribute(new Float32Array(list.m), 16), tint = new InstancedBufferAttribute(new Float32Array(list.c), 3);
      const make = (geo: BufferGeometry, mat: Material, coloured: boolean, count: number) => {
        const mesh = new InstancedMesh(geo, mat, 0);
        mesh.instanceMatrix = m; mesh.count = count;
        if (coloured) mesh.instanceColor = tint;
        mesh.receiveShadow = true; mesh.visible = false;
        l.group.add(mesh); l.own.push(mesh);
        return mesh;
      };
      const trunk = make(model.trunk.near, model.trunk.mat, false, n), leaves = make(model.leaves.near, model.leaves.mat, true, n);
      trunk.castShadow = leaves.castShadow = true;
      if (model.cast) { leaves.customDepthMaterial = model.cast; shedding.set(leaves, name === 'cherry' ? 'cherry' : 'leaf'); l.own.push({ dispose: () => shedding.delete(leaves) }); }
      leaves.computeBoundingSphere(); trunk.boundingSphere = leaves.boundingSphere;
      const shapes = name === 'bamboo' ? null : make(shapeOf(name === 'cedar' ? 'tall' : 'round'), shapeMaterial(name === 'cherry' ? 'cherry' : name.startsWith('broad') ? 'leaf' : 'green'), true, Math.ceil(n * 0.62));
      if (shapes) shapes.boundingSphere = leaves.boundingSphere;
      l.stands.push({ trunk, leaves, shapes, near: model.leaves.near, far: model.leaves.far, trunkNear: model.trunk.near, trunkFar: model.trunk.far });
      yield;
    }
  }

  /** Something to hit. Only for the trees you could actually reach. */
  private *trunks(c: Cell, l: Layer): Generator<void> {
    const all = yield* this.grow(c);
    let k = 0;
    for (const list of all.values()) for (let i = 0; i < list.r.length; i++) {
      l.colliders.push(this.physics.addStatic(RAPIER.ColliderDesc.cylinder(1.6, list.r[i]).setTranslation(list.m[i * 16 + 12], list.m[i * 16 + 13] + 1.4, list.m[i * 16 + 14]), true));
      if (++k % 40 === 0) yield;
    }
  }

  /** Rails, poles, bushes, rocks and rice: things too small to see from far off. */
  private *trim(c: Cell, l: Layer): Generator<void> {
    const { terrain } = this, kit = new Kit(this.physics, Infinity), x0 = c.ix * TILE, z0 = c.iz * TILE, r = seeded(c.ix * 31 + c.iz * 977 + 5);
    l.lamps = kit.lamps; l.seats = kit.seats; l.colliders = kit.colliders;
    for (const run of c.runs) { yield* rails(kit, terrain, run); yield* reflectors(kit, terrain, run); yield* poles(kit, terrain, l.group, run); }
    if (c.paint.length) l.group.add(paintMesh(c.paint));
    yield* kit.assemble(l.group);
    this.own(l);

    const p = new Vector3(), at = new Matrix4(), q = new Quaternion(), s = new Vector3(), up = new Vector3(0, 1, 0);
    const lay = (model: { near: BufferGeometry; far: BufferGeometry; mat: Material }, list: Matrix4[], tints: Color[]) => {
      if (!list.length) return;
      const mesh = new InstancedMesh(model.near, model.mat, list.length);
      list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, tints[i]); });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      l.group.add(mesh); l.own.push(mesh);
      l.stands.push({ trunk: null, leaves: mesh, shapes: null, near: model.near, far: model.far });
    };
    const greens = ['#5f7c3a', '#6e863f', '#4f6b34'].map((h) => new Color(h)), bush: Matrix4[] = [], leaf: Color[] = [], rock: Matrix4[] = [], stone: Color[] = [], greys = ['#c2b9aa', '#aaa196', '#cfc6b6'].map((h) => new Color(h));
    for (const { road, from, to } of c.runs) for (let i = from; i < to; i++) for (const side of [-1, 1]) {
      if (i % 30 === 0 && side > 0) yield;
      const o = road.at(i);
      if (r() > 0.4 || fbm(o.x * 0.045 + side * 9, o.z * 0.045, 2) < 0.02) continue;
      road.side(i, side * (road.half + 1.8 + r() * 2.6), p);
      if (terrain.clearance(p.x, p.z) < 1.3 || terrain.deckAt(p.x, p.z) || terrain.coastAt(p.x, p.z) < 12) continue;
      const k = 0.8 + r() * 0.8;
      at.compose(p.setY(terrain.heightAt(p.x, p.z) - 0.05), q.setFromAxisAngle(up, r() * 6.28), s.setScalar(k));
      const tint = greens[Math.floor(r() * 3)];
      if (road.def.id === 'teahill' && i >= LANE.from - 6) continue; // tea there instead
      if (!terrain.inBore(p.x, p.y, p.z, k * 0.6)) { bush.push(at.clone()); leaf.push(tint); }
    }
    for (let i = 0; i < 260; i++) {
      if (i % 40 === 0) yield;
      const x = x0 + r() * TILE, z = z0 + r() * TILE, coast = terrain.coastAt(x, z), k = 0.35 + r() * r() * 2;
      if (coast < -9 || (terrain.clearance(x, z) < 2.6 || this.kept(x, z))) continue;
      const river = terrain.land.rivers.some((v) => v.within(x, z, 11)), steep = terrain.slopeAt(x, z);
      if (!river && (coast > 6 ? steep < 0.8 : fbm(x * 0.03, z * 0.03, 2) < 0.1)) continue;
      if (river && r() > 0.8) continue;
      at.compose(p.set(x, terrain.heightAt(x, z) + k * 0.1, z), q.setFromAxisAngle(up, r() * 6.28), s.set(k, k * (0.7 + r() * 0.5), k));
      const tint = greys[Math.floor(r() * 3)];
      if (!terrain.inBore(x, p.y, z, k)) { rock.push(at.clone()); stone.push(tint); }
    }
    // Rapeseed along the verges, in drifts
    const rape: Matrix4[] = [], yellow: Color[] = [];
    for (const { road, from, to } of c.runs) for (let i = from; i < to; i++) for (const side of [-1, 1]) {
      const o = road.at(i); if (fbm(o.x * 0.02 + side * 21, o.z * 0.02 + 8, 2) < 0.16) continue;
      if (i % 30 === 0) yield;
      for (let k = 0; k < 3; k++) {
        road.side(i, side * (road.half + 1.1 + r() * 1.5), p);
        if (terrain.clearance(p.x, p.z) < 0.7 || terrain.deckAt(p.x, p.z) || terrain.coastAt(p.x, p.z) < 8) continue;
        rape.push(at.compose(p.setY(terrain.heightAt(p.x, p.z) - 0.04), q.setFromAxisAngle(up, r() * 6.28), s.setScalar(0.75 + r() * 0.5)).clone()); yellow.push(new Color().setScalar(0.92 + r() * 0.14));
      }
    }
    lay({ near: rapeseed(), far: rapeseed(), mat: rapeMaterial() }, rape, yellow);
    lay(bushModel(), bush, leaf); lay(rockModel(), rock, stone);
    yield;
    for (const b of terrain.land.paddies) {
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
      if (z > -460 || x < x0 || x >= x0 + TILE || z < z0 || z >= z0 + TILE) continue;
      const bed = riceBed(), mesh = new InstancedMesh(bed.near, bed.mat, 0);
      // Every bed shares one planting; turning it about hides that
      mesh.instanceMatrix = bed.at; mesh.instanceColor = bed.tint; mesh.count = bed.at.count; mesh.boundingSphere = bed.sphere;
      mesh.position.set(x, b.level - 0.2, z); mesh.rotation.y = Math.round(x + z) % 2 ? Math.PI : 0;
      mesh.receiveShadow = true;
      l.group.add(mesh);
      l.stands.push({ trunk: null, leaves: mesh, shapes: null, near: bed.near, far: bed.far });
    }
  }
}

export const townKinds = new Set(['pocket', 'yard', 'minka', 'cottage', 'machiya', 'zakkyo', 'townhouse', 'store', 'flats', 'warehouse', 'barnyard']);

/** Show a stand of trees the way it should look from this far off. */
function dress(s: Stand, d: number, full: number) {
  const plain = d > SHAPES && !!s.shapes;
  s.leaves.visible = !plain; s.leaves.geometry = d > (s.trunk ? full : full * 0.6) ? s.far : s.near;
  if (s.trunk) { s.trunk.visible = !plain; s.trunk.geometry = d > full ? s.trunkFar! : s.trunkNear!; }
  if (s.shapes) s.shapes.visible = plain;
}

let shapes: { tall: BufferGeometry; round: BufferGeometry } | null = null, shapeMats: Partial<Record<Habit, Material>> = {}, water: Material | null = null, paddy: Material | null = null, terraceMould: ReturnType<typeof Kit.mould> | null = null;
const shapeMaterial = (habit: Habit) => (shapeMats[habit] ??= foliageMaterial(null, 0.035, habit));
/** A tree from a kilometre away. Each stands for two. */
function shapeOf(kind: 'tall' | 'round') {
  if (!shapes) {
    const shade = (g: BufferGeometry, y0: number, y1: number) => {
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.fill(0.2 + 0.42 * Math.min(1, Math.max(0, (g.attributes.position.getY(i) - y0) / (y1 - y0))), i * 3, i * 3 + 3);
      g.setAttribute('color', new BufferAttribute(c, 3)); g.deleteAttribute('uv');
      return g;
    };
    shapes = {
      tall: shade(new ConeGeometry(2.6, 10.5, 6, 2, true).translate(0, 5.9, 0), 1, 10),
      round: shade(new IcosahedronGeometry(1, 1).scale(3.3, 3, 3.3).translate(0, 3.6, 0), 1.5, 6),
    };
  }
  return shapes[kind];
}

/** Turf between the foot of a paddy's bank and the top of it, not drawn, so that a wheel can get up one from either side. Too high a drop on the far side is left alone. */
export function paddyRamps(kit: Kit, terrain: Terrain, p: Paddy) {
  const T = 0.95, RUN = 1.15, top = p.level + 0.1, bed = p.level - 0.38, pts: number[] = [], idx: number[] = [];
  const quad = (...q: [number, number, number][]) => { const n = pts.length / 3; for (const v of q) pts.push(...v); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); };
  const { x0, x1, z0, z1 } = p;
  // Each side from its left-hand corner, seen from the middle of the field looking out
  for (const [ax, az, bx, bz] of [[x1, z1, x0, z1], [x0, z1, x0, z0], [x0, z0, x1, z0], [x1, z0, x1, z1]]) {
    const long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, ox = dz, oz = -dx;
    // `s` along the side, `o` out from the inner edge
    const at = (s: number, o: number, y: number): [number, number, number] => [ax + dx * s + ox * o, y, az + dz * s + oz * o];
    quad(at(0, 0, top), at(long, 0, top), at(long - RUN, -RUN, bed), at(RUN, -RUN, bed));
    const n = Math.max(1, Math.round((long + T * 2) / 3)), step = (long + T * 2) / n, foot = (s: number) => { const [x, , z] = at(s, T + RUN, 0); return terrain.heightAt(x, z) - 0.03; };
    // Whichever paddy is over the way at each point, and where its bank begins
    const over = (s: number) => {
      const [x, , z] = at(s, 2.6, 0), q = terrain.land.paddies.find((o) => o !== p && x > o.x0 - T && x < o.x1 + T && z > o.z0 - T && z < o.z1 + T);
      return q ? { top: q.level + 0.1, far: Math.max(T, (ox > 0.5 ? q.x0 - x1 : ox < -0.5 ? x0 - q.x1 : oz > 0.5 ? q.z0 - z1 : z0 - q.z1) - T) } : null;
    };
    for (let i = 0; i < n; i++) {
      const s0 = -T + i * step, s1 = s0 + step, next = over((s0 + s1) / 2), up = next ? next.top - top : 0;
      if (next && Math.abs(up) < 0.9) {
        // Across from bank to bank. The lower of the two starts early if it has a way to climb
        if (up >= 0) { const from = up > 0.4 ? 0.3 : T; quad(at(s0, next.far + 0.02, next.top), at(s1, next.far + 0.02, next.top), at(s1, from, top), at(s0, from, top)); }
        continue;
      }
      const y0 = foot(s0), y1 = foot(s1);
      if (Math.min(y0, y1) > top - 0.8 && Math.max(y0, y1) < top) quad(at(s0, T + RUN, y0), at(s1, T + RUN, y1), at(s1, T, top), at(s0, T, top));
    }
  }
  kit.mesh(new Float32Array(pts), new Uint32Array(idx));
}

/** One paddy's grassy banks, with a trodden top. */
function terrace(kit: Kit) {
  const { w, d } = PLOT, T = 0.95, H = 2.2, top = 0.1;
  const bank = (bw: number, bd: number, x: number, z: number) => {
    kit.box('turf', '#a3a85e', bw, H, bd, x, top - H / 2, z, { solid: true });
    kit.box('turf', '#c9b884', bw > bd ? bw : bw * 0.5, 0.03, bw > bd ? bd * 0.5 : bd, x, top + 0.01, z);
  };
  for (const s of [-1, 1]) { bank(w + T * 2, T, 0, (s * (d + T)) / 2); bank(T, d, (s * (w + T)) / 2, 0); }
}

let bed: { near: BufferGeometry; far: BufferGeometry; mat: Material; at: InstancedBufferAttribute; tint: InstancedBufferAttribute; sphere: InstancedMesh['boundingSphere'] } | null = null;
/** One paddy's worth of young rice. */
function riceBed() {
  if (bed) return bed;
  const r = seeded(88), m: number[] = [], c: number[] = [], at = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), base = new Color('#86a048'), tint = new Color(), near = sheaf(9, 0.0105), far = sheaf(4, 0.03), mat = foliageMaterial(null, 0.14, 'rice');
  for (let z = -PLOT.d / 2 + 0.7; z < PLOT.d / 2 - 0.4; z += 0.86) for (let x = -PLOT.w / 2 + 0.6; x < PLOT.w / 2 - 0.4; x += 0.68) {
    at.compose(new Vector3(x + (r() - 0.5) * 0.1, 0, z + (r() - 0.5) * 0.1), q.setFromAxisAngle(up, r() * 6.28), new Vector3().setScalar(1.05 + r() * 0.4)).toArray(m, m.length);
    tint.copy(base).multiplyScalar(0.88 + r() * 0.24).toArray(c, c.length);
  }
  const probe = new InstancedMesh(near, mat, m.length / 16);
  probe.instanceMatrix.array.set(m); probe.computeBoundingSphere();
  return (bed = { near, far, mat, at: new InstancedBufferAttribute(new Float32Array(m), 16), tint: new InstancedBufferAttribute(new Float32Array(c), 3), sphere: probe.boundingSphere });
}

/** A strip of river, following it down. */
function ribbon({ road, from, to }: Run) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new Vector3(), half = road.half + 1.2;
  for (let i = from, n = 0; i <= to; i += 4, n += 2) {
    for (const s of [-1, 1]) { road.side(Math.min(i, to), s * half, p); pos.push(p.x, p.y, p.z); uv.push((s + 1) / 2, i); }
    if (i + 4 <= to || i < to) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  road.side(to, -half, p); pos.push(p.x, p.y, p.z); uv.push(0, to); road.side(to, half, p); pos.push(p.x, p.y, p.z); uv.push(1, to);
  const g = new BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx.filter((_, i) => { const t = Math.floor(i / 3) * 3; return idx[t] < n && idx[t + 1] < n && idx[t + 2] < n; }));
  return g;
}

/** Half the gap in the kerb where a boat's ramp comes down. */
const SLIP = 2.2;
/** A concrete harbour front, in lengths. */
function quayFeatures(q: (typeof HARBOURS)[number]): Feature[] {
  const out: Feature[] = [], west = q.sea === 'west', long = west ? q.z1 - q.z0 : q.x1 - q.x0, deep = west ? q.x1 - q.x0 : q.z1 - q.z0, n = Math.round(long / 22), each = long / n;
  for (let k = 0; k < n; k++) {
    const s = -long / 2 + (k + 0.5) * each, x = west ? (q.x0 + q.x1) / 2 : (q.x0 + q.x1) / 2 + s, z = west ? (q.z0 + q.z1) / 2 + s : (q.z0 + q.z1) / 2;
    out.push({ x, z, build: (kit) => kit.at(x, q.y, z, west ? -Math.PI / 2 : 0, () => { // local +z is out to sea
      kit.box('concrete', k % 2 ? '#cbc5b7' : '#cfc9bb', each, 4.5, deep, 0, -2.25, 0, { solid: true });
      // A kerb all along, but for where a ramp comes down
      const mid = q.slip === undefined ? Infinity : q.slip - (west ? z : x), cut = [-each / 2, Math.max(-each / 2, Math.min(each / 2, mid - SLIP)), Math.max(-each / 2, Math.min(each / 2, mid + SLIP)), each / 2];
      for (const [a, b] of mid === Infinity ? [[-each / 2, each / 2]] : [[cut[0], cut[1]], [cut[2], cut[3]]]) if (b - a > 0.05) { kit.box('concrete', '#b9b2a2', b - a, 0.22, 0.4, (a + b) / 2, 0.08, deep / 2 - 0.2); kit.solid(b - a, 0.5, 0.4, (a + b) / 2, 0.1, deep / 2 - 0.2); }
      for (const u of [-each / 4, each / 4]) {
        if (Math.abs(u - mid) < SLIP + 0.6) continue; kit.cyl('plain', '#40484c', 0.17, 0.2, 0.42, u, 0.2, deep / 2 - 1, { seg: 10, thin: true }); kit.cyl('plain', '#40484c', 0.25, 0.25, 0.09, u, 0.44, deep / 2 - 1, { seg: 10 }); }
      if (k % 3 === 1) { kit.cyl('metal', '#8f9693', 0.06, 0.09, 6, 0, 3, -deep / 2 + 1, { seg: 8, thin: true }); kit.box('glow', '#fff3d8', 0.6, 0.08, 0.2, 0, 5.95, -deep / 2 + 1.5); kit.lamp(0, 5.7, -deep / 2 + 1.6, 1.5); }
    }) });
  }
  return out;
}
