import { CircleGeometry, Group, InstancedMesh, Mesh, PlaneGeometry, SphereGeometry, Vector3, MeshStandardMaterial } from 'three';
import type { Physics } from '../core/Physics';
import * as build from './Buildings';
import * as outer from './OuterBuildings';
import { townBuilding } from './TownBuildings';
import { Country, paddyRamps, townKinds } from './Country';
import { CAST } from '../people/cast';
import { DAYS } from '../people/days';
import { edgeLanes } from './Edging';
import { Grass } from './Grass';
import { buildHarbour, createBoat, type Boat } from './Harbour';
import { Kit } from './Kit';
import { Lamps } from './Lamps';
import { shared } from './materials';
import { Rain } from './Rain';
import { Carpet } from './Carpet';
import { Flurry } from './Flurry';
import { Meadow } from '../look/Meadow';
import { film } from '../look/look';
import { crown } from '../look/crown';
import { season, year } from './Season';
import { by, onIsland, PADDIES, SITES } from './layout';
import { raise } from './Landmarks';
import { buildGuardRails, buildPowerLines, buildRoadMeshes, buildSigns } from './Roadside';
import { spanFeatures } from './Spans';
import { Terrain } from './Terrain';
import { buildVegetation, thinOut, leaves, inFlower } from './Vegetation';
import { ValleyMist } from './ValleyMist';
import { createSea, paddyWaterMaterial } from './Water';
import { seating } from './seats';

/** Metres at which the air has swallowed everything but the shape of the land. */
const HAZE = 1250;
/** And at which a flowerpot isn't worth drawing. */
const DOORSTEP = 95;

/** Where people stop, stand and turn round. */
const KEEP = [{ ...by('hall', -3, 8), r: 4.5 }, { x: 62, z: 128, r: 9 }, { ...by('market', 8, 0), r: 11 }, { ...by('restaurant', 0, -6), r: 6 }];

/** Assembles the whole island and animates the few things on it that move. */
export class Island {
  readonly group = new Group();
  readonly terrain: Terrain;
  private grass: Grass;
  private boats: Boat[] = [];
  /** Boats that only tie up here once there's a reason to. */
  private visiting: Group[] = [];
  moor(on: boolean) { for (const b of this.visiting) b.visible = on; }
  private rain: Rain;
  private meadow!: Meadow;
  private flurry = new Flurry();
  private carpet: Carpet;
  readonly lamps: Lamps;
  readonly mist: ValleyMist;
  readonly country: Country;
  private parts: Mesh[] = [];
  /** Small things, by the square. */
  private near: Mesh[] = [];

  constructor(physics: Physics, lights: number) {
    const terrain = (this.terrain = new Terrain(physics));
    this.group.add(terrain.group, createSea(terrain.maps));
    buildRoadMeshes(terrain, this.group);

    const kit = new Kit(physics), tiny = kit.split(), dressing = new Group();
    this.buildSites(kit);
    this.buildPaddies(kit);
    this.buildSteps(kit);
    buildHarbour(kit);
    buildPowerLines(kit, terrain, this.group);
    buildGuardRails(kit, terrain);
    buildSigns(kit, terrain);
    for (const s of terrain.land.spans) if (!s.road.def.mainland) for (const f of spanFeatures(terrain, s)) f.build(kit);
    this.roadsideShelters(kit);
    kit.build(this.group); tiny.build(dressing); this.group.add(dressing);
    this.near = dressing.children as Mesh[];

    buildVegetation(terrain, physics, this.group);
    this.grass = new Grass(terrain);
    this.rain = new Rain(terrain); this.meadow = new Meadow(terrain); this.group.add(this.meadow.mesh); crown(terrain, this.group);
    this.carpet = new Carpet(terrain);
    const tower = SITES.find((s) => s.kind === 'lighthouse')!;
    this.lamps = new Lamps(kit.lamps, new Vector3(tower.x, terrain.siteHeight(tower) + 10.35, tower.z), lights);
    seating.add(kit.seats);
    this.mist = new ValleyMist(terrain);
    this.group.add(this.mist.mesh, this.grass.mesh, this.rain.group, this.flurry.group, this.carpet.mesh, this.lamps.group);

    for (const [x, z, ry, style] of [[50, 152.2, Math.PI / 2, 0], [63, 152.4, Math.PI / 2 + 0.05, 1], [79.5, 163, 0.04, 2], [101, 152.5, -Math.PI / 2, 1], [-20, 246, 0.8, 0], [170, 215, 2.4, 2], [84, -354, 0.4, 1], [110, -362, -0.6, 2], [300, 96, 1.2, 0]]) {
      const group = createBoat(physics, style);
      group.position.set(x, 0, z);
      group.rotation.y = ry;
      this.group.add(group);
      this.boats.push({ group, y: 0.05, phase: x });
    }
    for (const [x, z, ry, style] of [[88.4, 152.3, -Math.PI / 2 + 0.03, 0], [69.4, 166, 3.12, 2]] as const) {
      const group = createBoat(physics, style); group.position.set(x, 0, z); group.rotation.y = ry; group.visible = false;
      this.group.add(group); this.boats.push({ group, y: 0.05, phase: x }); this.visiting.push(group);
    }
    this.country = new Country(terrain, physics, this.lamps);
    this.group.add(this.country.group);
    // What can be left out once the island is only a shape on the horizon
    for (const o of this.group.children) {
      if (o === this.country.group || o === terrain.group || o === dressing) continue;
      o.traverse((m) => { if (!(m instanceof Mesh) || !m.visible || !m.frustumCulled) return; if (m instanceof InstancedMesh) { if (!m.boundingSphere) m.computeBoundingSphere(); } else if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = (m instanceof InstancedMesh ? m.boundingSphere : m.geometry.boundingSphere)!; if (s.radius > 0 && s.radius < 700) this.parts.push(m); });
    }
  }

  private buildSites(kit: Kit) {
    for (const s of SITES) {
      if (!onIsland(s)) continue; // the mainland is put up as you get to it
      if (s.kind === 'pond') kit.at(s.x, this.terrain.siteHeight(s), s.z, s.rot, () => this.buildPool(kit)); else raise(kit, s, this.terrain.siteHeight(s));
    }

    for (const s of this.terrain.land.sites) if (townKinds.has(s.kind) && onIsland(s)) kit.stamp(townBuilding(s.kind, s.style ?? 0)!, s.x, this.terrain.siteHeight(s), s.z, s.rot, 0.94 + ((s.style ?? 0) % 4) * 0.04);

    edgeLanes(kit, this.terrain, [...KEEP, ...this.trodden()]);

    kit.at(98, -0.2, -358, 0.1, () => outer.seaGate(kit));
    const spa = SITES.find((s) => s.kind === 'onsen')!, spring = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(3.3, 1, 2.7), paddyWaterMaterial());
    spring.position.set(7.4, 0.34, -1.6).applyAxisAngle(new Vector3(0, 1, 0), spa.rot).add(new Vector3(spa.x, this.terrain.siteHeight(spa), spa.z));
    // Milky, the way hot springs are: you can't see the bottom, or anybody's knees
    const milk = new Mesh(spring.geometry, new MeshStandardMaterial({ color: '#bcd2cc', roughness: 0.5 })); milk.position.copy(spring.position); milk.position.y -= 0.012; milk.receiveShadow = true;
    this.group.add(milk, spring);

    // Furrows and a scarecrow for the vegetable field
    const f = SITES.find((s) => s.kind === 'field')!, y = this.terrain.siteHeight(f);
    for (let row = 0; row < 12; row++) kit.box('timber', '#7b5a3d', f.w - 1.6, 0.2, 0.75, f.x, y + 0.02, f.z - f.d / 2 + 1.5 + row * 1.75);
    kit.at(f.x + 6, y, f.z + 2.4, 0.4, () => scarecrow(kit));
    kit.at(PADDIES[8].x1 + 0.4, PADDIES[8].level + 0.1, PADDIES[8].z0 + 6, -0.9, () => scarecrow(kit));
  }

  /** Wherever anyone stands about in the course of a day, and the last few steps from the road to there. */
  private trodden() {
    const out: { x: number; z: number; r: number }[] = [];
    for (const v of CAST) for (const s of [v, ...DAYS[v.id].hours.filter((h) => !h.needs)]) {
      let best: Vector3 | null = null, bd = 30;
      for (const r of this.terrain.roads) { const hit = r.within(s.x, s.z, bd); if (hit) { best = hit.p; bd = hit.dist; } }
      const n = best ? Math.ceil(bd / 1.5) : 0; for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; out.push({ x: s.x + ((best?.x ?? s.x) - s.x) * t, z: s.z + ((best?.z ?? s.z) - s.z) * t, r: i ? 1.7 : 2.3 }); }
    }
    return out;
  }

  /** A pool on the mountain stream, with a little fall at the back. */
  private buildPool(kit: Kit) {
    const s = SITES.find((q) => q.kind === 'pond')!, y = this.terrain.siteHeight(s);
    const water = new Mesh(new CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(5.7, 1, 3.95), paddyWaterMaterial());
    water.position.set(s.x, y + 0.06, s.z);
    this.group.add(water);
    kit.cyl('plain', '#3d4a3c', 1, 1, 0.02, 0, 0, 0, { seg: 4 });
    const stone = (x: number, h: number, z: number, r: number, i: number, solid = false) => {
      const g = new SphereGeometry(1, 12, 8), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const a = p.getX(k), b = p.getY(k), c = p.getZ(k), n = 1 + Math.sin(a * 5 + i) * Math.cos(c * 4 + i * 2) * 0.13 + Math.sin(b * 7 + i * 3) * 0.05; p.setXYZ(k, a * n * r, b * n * r * 0.72, c * n * r); }
      g.computeVertexNormals();
      kit.geo('stone', ['#9c998c', '#87877c', '#aaa595', '#7d8272'][i % 4], g, x, h, z, { ry: i * 1.3 });
      if (solid) kit.solid(r * 1.5, r * 1.1, r * 1.5, x, h, z);
    };
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, back = Math.sin(a) < -0.45; stone(Math.cos(a) * 5.75, 0.06, Math.sin(a) * 4, 0.36 + ((i * 7) % 5) * 0.07 + (back ? 0.35 : 0), i, back); }
    for (let i = 0; i < 9; i++) stone(-1.9 + (i % 4) * 1.25, 0.5 + Math.floor(i / 4) * 0.62, -4.7 - Math.floor(i / 4) * 0.45, 0.85 - (i % 3) * 0.1, i + 40, true);
    for (let i = 0; i < 3; i++) kit.box('glass', '#cfe2e4', 0.5 - i * 0.05, 0.75, 0.05, -0.1 + i * 0.05, 0.42 + i * 0.55, -3.82 - i * 0.34, { rx: -0.25 });
  }

  private buildPaddies(kit: Kit) {
    const water = paddyWaterMaterial(true);
    for (const p of PADDIES) {
      const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
      const plane = new Mesh(new PlaneGeometry(w + 0.2, d + 0.2).rotateX(-Math.PI / 2), water);
      plane.position.set(cx, p.level - 0.14, cz);
      this.group.add(plane);
      // Grassy banks with a trodden top
      const T = 0.95, H = 1.3, top = p.level + 0.1;
      const bank = (bw: number, bd: number, x: number, z: number) => {
        kit.box('turf', '#a3a85e', bw, H, bd, x, top - H / 2, z, { solid: true });
        kit.box('turf', '#c9b884', bw > bd ? bw : bw * 0.5, 0.03, bw > bd ? bd * 0.5 : bd, x, top + 0.01, z);
      };
      bank(w + T * 2, T, cx, p.z0 - T / 2); bank(w + T * 2, T, cx, p.z1 + T / 2);
      bank(T, d, p.x0 - T / 2, cz); bank(T, d, p.x1 + T / 2, cz);
      paddyRamps(kit, this.terrain, p);
    }
  }

  /** Every one of them solid, so that feet land on the treads. */
  private buildSteps(kit: Kit) {
    const road = this.terrain.road('shrineSteps'), { foot } = road, last = road.count - 1;
    const rise = 0.17, total = road.at(last).y - road.at(foot).y, n = Math.max(1, Math.round(total / rise)), run = (road.length * (last - foot)) / last / n;
    const p = new Vector3(), q = new Vector3();
    for (let i = 0; i < n; i++) {
      const s = foot + (i / n) * (last - foot), k = Math.floor(s);
      p.lerpVectors(road.at(k), road.at(k + 1), s - k);
      q.copy(road.dir(k));
      p.y = Math.max(p.y, this.terrain.heightAt(p.x, p.z)) + 0.07;
      kit.at(p.x, p.y, p.z, Math.atan2(q.x, q.z), () => {
        kit.box('concrete', i % 2 ? '#bcb6a8' : '#c8c2b3', road.def.width, 0.5, run + 0.12, 0, -0.18, run / 2, { solid: true });
        if (i % 3 === 0) for (const side of [-1, 1]) kit.box('stone', '#a29d90', 0.3, 0.55, run * 3 + 0.1, side * 1.35, -0.02, run * 1.5);
      });
    }
    const gate = foot + 1;
    kit.at(road.at(gate).x, this.terrain.heightAt(road.at(gate).x, road.at(gate).z), road.at(gate).z, Math.atan2(road.dir(gate).x, road.dir(gate).z), () => build.torii(kit, 1.15));
  }

  private roadsideShelters(kit: Kit) {
    const coast = this.terrain.road('coast');
    const beside = (x: number, z: number, off: number, side: number, fn: () => void) => {
      const { i } = coast.nearest(x, z), p = coast.side(i, side * (coast.half + off)), d = coast.dir(i);
      // Face back towards the road.
      kit.at(p.x, this.terrain.heightAt(p.x, p.z), p.z, Math.atan2(d.z * side, -d.x * side), fn);
    };
    beside(-205, 18, 2.1, 1, () => build.busStop(kit));
    beside(20, -206, 2.4, 1, () => build.bench(kit, 0, 0, Math.PI));
    beside(192, 0, 2.6, 1, () => build.bench(kit, 0, 0, Math.PI));
    // Roadside jizo with little red bibs
    beside(-20, 141, 2.4, 1, () => {
      for (let i = 0; i < 3; i++) kit.at((i - 1) * 0.55, 0, 0, 0, () => {
        kit.box('stone', '#a5a196', 0.46, 0.2, 0.4, 0, 0.1, 0);
        kit.cyl('plain', '#b3afa4', 0.12, 0.19, 0.5, 0, 0.44, 0, { seg: 10 });
        kit.cyl('plain', '#b3afa4', 0.13, 0.12, 0.22, 0, 0.8, 0, { seg: 10 });
        kit.cyl('plain', '#cf4434', 0.15, 0.22, 0.2, 0, 0.62, 0.01, { seg: 10 });
        kit.cyl('plain', '#cf4434', 0.1, 0.15, 0.1, 0, 0.95, 0, { seg: 10 });
      });
    });
  }

  /** How much grass and rain, and whether to draw simpler plants from closer by. */
  setDetail(k: number, light: boolean) {
    this.grass.setDensity(k); this.detail = k; this.meadow.setDensity(k);
    this.rain.setDetail(k); this.flurry.setDetail(k);
    this.light = light;
    this.country.setDetail(light);
    this.lastEye.x = Infinity; // sort the plants again
  }
  /** Left out while the speed is being checked. */
  set grassy(on: boolean) { this.grass.mesh.visible = this.meadow.mesh.visible = on; }
  set leafy(on: boolean) { leaves(on); }
  private light = false; private detail = 1;
  /** Keep the rain off someone looking out from under a roof. */
  sheltered = false;
  /** How hard it's snowing, and how many fireflies there are about. */
  snowing = 0; fireflies = 0;
  private lastEye = new Vector3(Infinity, 0, 0);
  private placed = false;

  /** Drop whatever has gone into the haze. */
  private hideFar(eye: Vector3) {
    // The first time, nothing has been drawn yet, so nothing knows where it is
    if (!this.placed) { this.placed = true; this.group.updateMatrixWorld(true); }
    for (const m of this.near) { const s = m.geometry.boundingSphere!; m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius < DOORSTEP; }
    for (const m of this.parts) {
      const s = (m instanceof InstancedMesh ? m.boundingSphere : m.geometry.boundingSphere)!, k = m.matrixWorld.elements;
      const gone = Math.hypot(s.center.x + k[12] - eye.x, s.center.z + k[14] - eye.z) - s.radius > HAZE;
      m.layers.mask = gone ? 0 : 1;
    }
  }

  /** Everything within sight of a spot, straight away. */
  /** Weeds, flowers and the like: tiny, and very many. */
  get small() { return this.parts.filter((o) => o instanceof InstancedMesh && o.count > 1000 && (o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere!)).radius < 0.5); }
  prepare(at: Vector3) { this.terrain.prepare(at); this.country.prepare(at); }
  /** Keep the world solid under whatever moves. */
  support(bodies: { x: number; z: number }[]) { this.terrain.support(bodies); this.country.support(bodies); }

  /** People standing in the grass, nearest first. */
  tread(people: Vector3[]) { this.grass.tread(people); }

  update(time: number, eye: Vector3, look: Vector3, player: Vector3, dark: number, viewportHeight: number) {
    if (eye.distanceTo(this.lastEye) > 4) { this.lastEye.copy(eye); thinOut(eye, this.light ? 45 : this.detail > 0.9 ? 95 : 58, this.light); this.hideFar(eye); }
    this.terrain.update(eye); inFlower();
    this.country.update(eye);
    // Indoors the rain starts at the tunnel mouth
    const roof = this.flurry.covered = this.rain.covered = Math.max(this.sheltered ? 1.1 : 0, this.terrain.indoors(eye.x, eye.y, eye.z));
    this.grass.update(eye.clone().addScaledVector(look, 18), eye);
    this.rain.update(eye, look); this.meadow.update(eye.clone().addScaledVector(look, 24));
    this.carpet.update(eye);
    const a = this.flurry.amount, { petals, leaves } = season.falling, still = roof > 4 ? 0 : 0.35 + Math.min(1, shared.uGust.value) * 0.65;
    a.snow.value = this.snowing; a.petals.value = petals * Math.max(0.12, this.carpet.cherries) * still; a.leaves.value = leaves * this.carpet.leaves * still;
    a.motes.value = film.motes * still;
    a.fireflies.value = Math.min(1, this.fireflies * 1.6) * (1 - Math.min(1, year.uCold.value + shared.uRain.value * 3));
    this.flurry.update(eye, look, a.fireflies.value > 0 ? this.terrain.heightAt(player.x, player.z) : 0);
    this.lamps.update(time, dark, player, look, viewportHeight);
    const swell = 0.6 + shared.uGust.value * 0.5;
    for (const b of this.boats) {
      b.group.position.y = b.y + Math.sin(time * 0.9 + b.phase) * 0.08 * swell;
      b.group.rotation.z = Math.sin(time * 0.75 + b.phase * 2) * 0.035 * swell;
      b.group.rotation.x = Math.sin(time * 0.6 + b.phase) * 0.02 * swell;
    }
  }
}

function scarecrow(kit: Kit) {
  kit.box('timber', '#8a6a48', 0.08, 2, 0.08, 0, 1, 0, { thin: true });
  kit.box('timber', '#8a6a48', 1.7, 0.07, 0.07, 0, 1.35, 0);
  kit.box('plain', '#5a7fa8', 0.55, 0.7, 0.26, 0, 1.2, 0);
  for (const s of [-1, 1]) kit.box('plain', '#5a7fa8', 0.55, 0.2, 0.2, s * 0.5, 1.38, 0);
  kit.cyl('plain', '#f0e6cf', 0.16, 0.15, 0.32, 0, 1.76, 0, { seg: 12 });
  kit.cyl('plain', '#d9bb6c', 0.04, 0.42, 0.24, 0, 1.98, 0, { seg: 14 });
}
