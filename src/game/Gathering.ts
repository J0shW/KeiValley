import { BufferAttribute, Color, CylinderGeometry, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../core/math';
import type { Spots } from '../interaction/Spots';
import { GROVES } from '../world/layout';
import { foliageMaterial } from '../world/materials';
import type { Terrain } from '../world/Terrain';
import { smallTree } from '../world/Vegetation';
import { count, GOODS, type WildId } from './goods';
import type { State } from './State';
import { season } from '../world/Season';
import { FOUND } from './seasonal';

const paint = (g: BufferGeometry, color: string) => {
  const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};

/** What each kind looks like where it grows. */
function shape(kind: WildId) {
  const p: BufferGeometry[] = [];
  if (kind === 'mushroom') for (let i = 0; i < 5; i++) {
    const a = i * 2.2, q = i ? 0.13 + (i % 2) * 0.05 : 0, s = i ? 0.6 + (i % 3) * 0.16 : 1.1, x = Math.cos(a) * q, z = Math.sin(a) * q;
    p.push(paint(new SphereGeometry(0.075 * s, 12, 7, 0, 6.29, 0, 1.65).scale(1, 0.72, 1).translate(x, 0.1 * s, z), i % 2 ? '#a06a3c' : '#8a5530'), paint(new CylinderGeometry(0.02 * s, 0.028 * s, 0.12 * s, 8).translate(x, 0.05 * s, z), '#ece0c8'));
  }
  if (kind === 'shell') for (let i = 0; i < 4; i++) {
    const a = i * 1.9, x = Math.cos(a) * 0.14 * (i ? 1 : 0), z = Math.sin(a) * 0.14 * (i ? 1 : 0);
    if (i % 2) p.push(paint(new CylinderGeometry(0.004, 0.032, 0.09, 9, 5).rotateZ(1.3).rotateY(a).translate(x, 0.03, z), '#d9b08c'));
    else p.push(paint(new SphereGeometry(0.055, 12, 6, 0, 6.29, 0, 1.4).scale(1, 0.42, 0.85).rotateY(a).translate(x, 0.004, z), i ? '#f3e3d6' : '#eebfa8'));
  }
  if (kind === 'flower') for (let i = 0; i < 9; i++) {
    const a = i * 2.4, q = 0.05 * Math.sqrt(i) * 1.6, h = 0.34 + ((i * 7) % 5) * 0.04, x = Math.cos(a) * q, z = Math.sin(a) * q;
    p.push(paint(new CylinderGeometry(0.004, 0.006, h, 4).translate(x, h / 2, z), '#6a8a45'));
    for (let k = 0; k < 6; k++) p.push(paint(new SphereGeometry(0.026, 6, 4).scale(1, 0.35, 0.62).translate(0.03, 0, 0).rotateZ(0.35).rotateY(k * 1.047 + i).translate(x, h, z), i % 3 ? '#6f7ed0' : '#9a86d8'));
    p.push(paint(new SphereGeometry(0.013, 6, 5).translate(x, h + 0.008, z), '#f0d060'));
  }
  if (kind === 'herb') for (let i = 0; i < 16; i++) {
    const a = i * 2.4, l = 0.24 - (i / 16) * 0.1;
    p.push(paint(new SphereGeometry(1, 6, 4).scale(l / 2, 0.006, 0.042).translate(l / 2, 0, 0).rotateZ(0.35 + (i / 16) * 0.8).rotateY(a).translate(0, 0.02 + i * 0.006, 0), i % 4 ? '#5f9a4c' : '#8dbb62'));
  }
  if (kind === 'loquat') for (let i = 0; i < 26; i++) { // clusters round the outside of the crown
    const c = Math.floor(i / 4), a = c * 0.95, y = 1.25 + (c % 3) * 0.3, k = i % 4;
    p.push(paint(new SphereGeometry(0.045, 8, 6).scale(1, 1.15, 1).translate(Math.cos(a) * 0.72 + (k % 2) * 0.07, y - (k >> 1) * 0.08, Math.sin(a) * 0.72 + (k === 2 ? 0.05 : 0)), k % 3 ? '#efa636' : '#e5922c'));
  }
  if (kind === 'shoot') for (let i = 0; i < 3; i++) {
    const a = i * 2.3, q = i ? 0.24 : 0, h = [0.42, 0.26, 0.17][i], x = Math.cos(a) * q, z = Math.sin(a) * q;
    for (let k = 0; k < 4; k++) p.push(paint(new CylinderGeometry(0.004, 0.062 - k * 0.011, h * (0.62 - k * 0.09), 8).translate(x, h * (0.24 + k * 0.19), z), ['#7a5a34', '#93703f', '#a9854c', '#b9a05c'][k]));
  }
  if (kind === 'chestnut') for (let i = 0; i < 9; i++) {
    const a = i * 2.4, q = 0.09 * Math.sqrt(i) * 1.3, x = Math.cos(a) * q, z = Math.sin(a) * q;
    if (i % 3) p.push(paint(new SphereGeometry(0.03, 8, 6).scale(1.05, 0.75, 1).translate(x, 0.022, z), '#5e2c13'));
    else for (let k = 0; k < 12; k++) p.push(paint(new CylinderGeometry(0.0004, 0.012, 0.062, 3).translate(0, 0.031, 0).rotateZ((k % 4) * 0.5).rotateY(k * 2.4).translate(x, 0.02, z), k % 2 ? '#a8a24a' : '#8c8a3c'));
  }
  if (kind === 'persimmon' || kind === 'yuzu') for (let i = 0; i < 22; i++) {
    const a = i * 2.4, y = 1.22 + ((i * 7) % 11) * 0.085, q = 0.87 - Math.abs(y - 1.55) * 0.7, yellow = kind === 'yuzu';
    p.push(paint(new SphereGeometry(yellow ? 0.05 : 0.056, 9, 7).scale(1, yellow ? 0.88 : 0.82, 1).translate(Math.cos(a) * q, y, Math.sin(a) * q), yellow ? (i % 3 ? '#ecc430' : '#dcb226') : i % 3 ? '#e2742a' : '#d3601f'));
  }
  return mergeGeometries(p)!;
}
const YIELD: Record<WildId, [number, number]> = { mushroom: [2, 3], shell: [1, 3], flower: [2, 3], herb: [2, 3], loquat: [3, 4], shoot: [1, 2], chestnut: [3, 5], persimmon: [3, 4], yuzu: [2, 4] };
const ON_TREES: WildId[] = ['loquat', 'persimmon', 'yuzu'], FEWER: Partial<Record<WildId, number>> = { shoot: 16, chestnut: 18, persimmon: 16, yuzu: 12 };
const PER_KIND = 24;
/** Small enough that nobody can see them from further off than this, in metres. */
const SIGHT = 110;

/** Wild things to pick. Everything grows back overnight. */
export class Gathering {
  private nodes: { kind: WildId; at: Matrix4 }[] = [];
  private meshes = {} as Record<WildId, InstancedMesh>;
  private shown = '';
  private from = new Vector3(Infinity, 0, 0);
  say: (text: string) => void = () => {};
  onPick: () => void = () => {};

  constructor(private state: State, parent: Group, terrain: Terrain, spots: Spots) {
    const r = seeded(4242), taken: Vector3[] = [], trees = { loquat: [], persimmon: [], yuzu: [] } as unknown as Record<WildId, Matrix4[]>;
    const find = (kind: WildId, propose: () => [number, number], ok: (x: number, z: number) => boolean) => {
      let made = 0;
      for (let tries = 0; made < (FEWER[kind] ?? PER_KIND) && tries < 6000; tries++) {
        const [x, z] = propose();
        if (!ok(x, z) || terrain.slopeAt(x, z) > 0.55 || taken.some((t) => Math.hypot(t.x - x, t.z - z) < (kind === 'shoot' ? 5 : 13))) continue;
        const y = terrain.heightAt(x, z), at = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.28), new Vector3(1, 1, 1).multiplyScalar(0.95 + r() * 0.35));
        taken.push(new Vector3(x, y, z));
        if (ON_TREES.includes(kind)) trees[kind].push(at);
        const id = this.nodes.length;
        this.nodes.push({ kind, at }); made++;
        spots.add({
          x, z, y, r: ON_TREES.includes(kind) ? 2.1 : 1.5,
          prompt: () => (this.state.s.picked.includes(id) || !FOUND[kind].includes(season.id) ? null : `Pick ${GOODS[kind].many}`),
          use: () => this.pick(id),
        });
      }
    };
    const anywhere = (): [number, number] => [78 + (r() - 0.5) * 660, -84 + (r() - 0.5) * 650];
    const nearRoad = (): [number, number] => { const road = terrain.roads[Math.floor(r() * terrain.roads.length)], p = road.side(Math.floor(r() * road.count), (r() < 0.5 ? -1 : 1) * (road.half + 2 + r() * 10)); return [p.x, p.z]; };
    const island = terrain.roads.filter((q) => !q.def.mainland && q.def.kind !== 'steps'), eitherSide = (): [number, number] => { if (r() < 0.45) return nearRoad(); const road = island[Math.floor(r() * island.length)], p = road.side(Math.floor(r() * road.count), (r() < 0.5 ? -1 : 1) * (road.half + 2.5 + r() * 9)); return [p.x, p.z]; };
    const inWoods = (): [number, number] => { const g = GROVES[Math.floor(r() * GROVES.length)], a = r() * 6.28, q = Math.sqrt(r()) * g.r; return [g.x + Math.cos(a) * q, g.z + Math.sin(a) * q]; };
    const open = (x: number, z: number) => terrain.clearance(x, z) > 1.6 && terrain.coastAt(x, z) > 16;
    find('mushroom', inWoods, (x, z) => open(x, z) && terrain.roadClearance(x, z) < 26);
    find('shell', anywhere, (x, z) => { const h = terrain.heightAt(x, z), d = terrain.coastAt(x, z); return d > 3 && d < 11 && h > 0.35 && h < 1.7 && terrain.clearance(x, z) > 2; });
    find('flower', nearRoad, open);
    find('herb', nearRoad, (x, z) => open(x, z) && terrain.heightAt(x, z) > 8);
    find('loquat', nearRoad, (x, z) => open(x, z) && terrain.clearance(x, z) > 2.6 && terrain.heightAt(x, z) < 18);

    // Later arrivals go last, so that older saves still know which spots are which
    const bamboo = GROVES.filter((g) => g.kinds[0] === 'bamboo');
    find('shoot', () => { const g = bamboo[Math.floor(r() * bamboo.length)], a = r() * 6.28, q = Math.sqrt(r()) * (g.r + 5); return [g.x + Math.cos(a) * q, g.z + Math.sin(a) * q]; }, (x, z) => terrain.clearance(x, z) > 1.4);
    find('chestnut', inWoods, (x, z) => open(x, z) && terrain.roadClearance(x, z) < 26);
    find('persimmon', eitherSide, (x, z) => open(x, z) && terrain.clearance(x, z) > 2.6 && terrain.heightAt(x, z) < 26);
    find('yuzu', eitherSide, (x, z) => open(x, z) && terrain.clearance(x, z) > 2.6 && terrain.heightAt(x, z) < 26);
    const mat = foliageMaterial(null, 0.03);
    for (const kind of Object.keys(YIELD) as WildId[]) {
      const m = (this.meshes[kind] = new InstancedMesh(shape(kind), mat, PER_KIND));
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = kind !== 'shell';
      parent.add(m);
    }
    smallTree(parent, [...trees.loquat, ...trees.yuzu]); smallTree(parent, trees.persimmon, 'leaf');
  }

  private pick(id: number) {
    const { kind } = this.nodes[id], [a, b] = YIELD[kind], n = a + ((id * 7 + this.state.s.day * 3) % (b - a + 1)), got = this.state.add(kind, n);
    if (!got) { this.say('Your bag is full'); return; }
    this.state.s.picked.push(id);
    this.say(count(got, kind));
    this.onPick();
  }

  update(eye: Vector3) {
    const key = `${season.id}:${this.state.s.day}:${this.state.s.picked.length}`;
    if (key === this.shown && eye.distanceTo(this.from) < 8) return;
    this.shown = key;
    this.from.copy(eye);
    const done = new Set(this.state.s.picked);
    for (const m of Object.values(this.meshes)) m.count = 0;
    this.nodes.forEach((n, id) => {
      const e = n.at.elements, m = this.meshes[n.kind];
      if (!done.has(id) && FOUND[n.kind].includes(season.id) && Math.hypot(e[12] - eye.x, e[14] - eye.z) < SIGHT) m.setMatrixAt(m.count++, n.at);
    });
    for (const m of Object.values(this.meshes)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
