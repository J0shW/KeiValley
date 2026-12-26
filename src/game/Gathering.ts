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
  return mergeGeometries(p)!;
}
const YIELD: Record<WildId, [number, number]> = { mushroom: [2, 3], shell: [1, 3], flower: [2, 3], herb: [2, 3], loquat: [3, 4] };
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
    const r = seeded(4242), taken: Vector3[] = [], trees: Matrix4[] = [];
    const find = (kind: WildId, propose: () => [number, number], ok: (x: number, z: number) => boolean) => {
      let made = 0;
      for (let tries = 0; made < PER_KIND && tries < 6000; tries++) {
        const [x, z] = propose();
        if (!ok(x, z) || terrain.slopeAt(x, z) > 0.55 || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 13)) continue;
        const y = terrain.heightAt(x, z), at = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.28), new Vector3(1, 1, 1).multiplyScalar(0.95 + r() * 0.35));
        taken.push(new Vector3(x, y, z));
        if (kind === 'loquat') trees.push(at);
        const id = this.nodes.length;
        this.nodes.push({ kind, at }); made++;
        spots.add({
          x, z, y, r: kind === 'loquat' ? 2.1 : 1.5,
          prompt: () => (this.state.s.picked.includes(id) ? null : `Pick ${GOODS[kind].many}`),
          use: () => this.pick(id),
        });
      }
    };
    const anywhere = (): [number, number] => [78 + (r() - 0.5) * 660, -84 + (r() - 0.5) * 650];
    const nearRoad = (): [number, number] => { const road = terrain.roads[Math.floor(r() * terrain.roads.length)], p = road.side(Math.floor(r() * road.count), (r() < 0.5 ? -1 : 1) * (road.half + 2 + r() * 10)); return [p.x, p.z]; };
    const inWoods = (): [number, number] => { const g = GROVES[Math.floor(r() * GROVES.length)], a = r() * 6.28, q = Math.sqrt(r()) * g.r; return [g.x + Math.cos(a) * q, g.z + Math.sin(a) * q]; };
    const open = (x: number, z: number) => terrain.clearance(x, z) > 1.6 && terrain.coastAt(x, z) > 16;
    find('mushroom', inWoods, (x, z) => open(x, z) && terrain.roadClearance(x, z) < 26);
    find('shell', anywhere, (x, z) => { const h = terrain.heightAt(x, z), d = terrain.coastAt(x, z); return d > 3 && d < 11 && h > 0.35 && h < 1.7 && terrain.clearance(x, z) > 2; });
    find('flower', nearRoad, open);
    find('herb', nearRoad, (x, z) => open(x, z) && terrain.heightAt(x, z) > 8);
    find('loquat', nearRoad, (x, z) => open(x, z) && terrain.clearance(x, z) > 2.6 && terrain.heightAt(x, z) < 18);

    const mat = foliageMaterial(null, 0.03);
    for (const kind of ['mushroom', 'shell', 'flower', 'herb', 'loquat'] as WildId[]) {
      const m = (this.meshes[kind] = new InstancedMesh(shape(kind), mat, PER_KIND));
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = kind !== 'shell';
      parent.add(m);
    }
    smallTree(parent, trees);
  }

  private pick(id: number) {
    const { kind } = this.nodes[id], [a, b] = YIELD[kind], n = a + ((id * 7 + this.state.s.day * 3) % (b - a + 1)), got = this.state.add(kind, n);
    if (!got) { this.say('Your bag is full'); return; }
    this.state.s.picked.push(id);
    this.say(count(got, kind));
    this.onPick();
  }

  update(eye: Vector3) {
    const key = `${this.state.s.day}:${this.state.s.picked.length}`;
    if (key === this.shown && eye.distanceTo(this.from) < 8) return;
    this.shown = key;
    this.from.copy(eye);
    const done = new Set(this.state.s.picked);
    for (const m of Object.values(this.meshes)) m.count = 0;
    this.nodes.forEach((n, id) => {
      const e = n.at.elements, m = this.meshes[n.kind];
      if (!done.has(id) && Math.hypot(e[12] - eye.x, e[14] - eye.z) < SIGHT) m.setMatrixAt(m.count++, n.at);
    });
    for (const m of Object.values(this.meshes)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
