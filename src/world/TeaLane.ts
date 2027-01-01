import { type BufferGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, type MeshLambertMaterial, MeshStandardMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3, type Scene } from 'three';
import { RAPIER, type Physics } from '../core/Physics';
import { teaBody, teaLeaves } from './greenery';
import { SITES } from './layout';
import { foliageMaterial } from './materials';
import { leafCard } from './textures';
import type { Terrain } from './Terrain';

/** From where the lane leaves the paddies up to Kiyo's yard, and how far out each hedge runs. */
export const LANE = { from: 112, to: 330, first: 3.1, apart: 1.75, rows: 4 };
const STEP = 2, CHUNK = 24;
/** Fresh growth in the first days of summer, and the darker leaf there is the rest of the year. */
const LEAF = new Color('#8fb04e');
const FRESH = new Color('#f0f7b4'), OLD = new Color('#a3ad86');

/** Long clipped hedges of tea, following the lane up the hill on both sides. */
export class TeaLane {
  private group = new Group(); private mats = [new MeshStandardMaterial({ map: leaves(), roughness: 0.95 }), foliageMaterial(leafCard('round'), 0) as MeshLambertMaterial]; private rows: { at: Vector3; mesh: InstancedMesh; near: BufferGeometry; far: BufferGeometry }[] = []; private shown = false;
  constructor(terrain: Terrain, physics: Physics, scene: Scene) {
    const road = terrain.road('teahill'), sites = SITES.filter((s) => Math.hypot(s.x + 200, s.z + 1400) < 190), p = new Vector3(), n = new Vector3(), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), fwd = new Vector3(0, 0, 1), d = new Vector3(), tint = new Color();
    const near = (x: number, z: number) => sites.some((t) => { const c = Math.cos(t.rot), k = Math.sin(t.rot), dx = x - t.x, dz = z - t.z; return Math.abs(dx * c - dz * k) < t.w / 2 + 1.5 && Math.abs(dx * k + dz * c) < t.d / 2 + 1.5; });
    const body = teaBody(), close = [0, 1, 2].map((k) => teaLeaves(k)), away = [0, 1, 2].map((k) => teaLeaves(k, 3));
    for (let a = LANE.from; a < LANE.to; a += CHUNK) {
      const at: Matrix4[] = [], tints: Color[] = [];
      for (const side of [-1, 1]) for (let r = 0; r < LANE.rows; r++) for (let i = a; i < Math.min(LANE.to, a + CHUNK); i += STEP) {
        const off = side * (road.half + LANE.first + r * LANE.apart); road.side(i, off, p); road.side(Math.min(road.count - 1, i + STEP), off, n);
        // A way through every so often, and none where the ground is wrong for it
        if ((i + r * 2) % 46 < 3 || near(p.x, p.z) || terrain.clearance(p.x, p.z) < 2.6) continue;
        p.y = terrain.heightAt(p.x, p.z); n.y = terrain.heightAt(n.x, n.z); d.subVectors(n, p); const long = d.length();
        if (Math.abs(p.y - road.at(i).y) > 4.2 || Math.abs(d.y) / long > 0.4 || long < 0.6) continue;
        q.setFromUnitVectors(fwd, d.normalize()); p.add(n).multiplyScalar(0.5); const k = 0.94 + ((i * 7 + r * 3) % 5) * 0.03;
        at.push(m.compose(p, q, s.set(k, k, (long + 0.1) / 2)).clone()); tints.push(tint.setScalar(0.86 + ((i * 5 + r * 11) % 7) * 0.035).clone());
        if (r === 0 || (i / STEP) % 2 === 0) physics.addStatic(RAPIER.ColliderDesc.cuboid(0.4, 0.5, long / (r ? 1 : 2)).setTranslation(p.x, p.y + 0.3, p.z).setRotation(q));
      }
      if (!at.length) continue;
      const hidden = new InstancedMesh(body, this.mats[0], at.length); at.forEach((t, i) => hidden.setMatrixAt(i, t)); hidden.castShadow = hidden.receiveShadow = true; hidden.computeBoundingSphere(); this.group.add(hidden);
      for (let v = 0; v < 3; v++) {
        const some = at.map((_, i) => i).filter((i) => i % 3 === v); if (!some.length) continue;
        const mesh = new InstancedMesh(away[v], this.mats[1], some.length); some.forEach((i, k) => { mesh.setMatrixAt(k, at[i]); mesh.setColorAt(k, tints[i]); }); mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.group.add(mesh); this.rows.push({ at: mesh.boundingSphere!.center, mesh, near: close[v], far: away[v] });
      }
    }
    this.group.visible = false; this.fresh = 0; scene.add(this.group);
  }
  /** How new the growth on top is, 0 to 1. */
  set fresh(k: number) { this.mats[0].color.lerpColors(OLD, FRESH, k).multiplyScalar(0.62); this.mats[1].color.lerpColors(OLD, FRESH, k).multiply(LEAF); }
  update(eye: Vector3) { const on = Math.hypot(eye.x + 200, eye.z + 1400) < 520; if (on !== this.shown) this.group.visible = this.shown = on; if (on) for (const r of this.rows) r.mesh.geometry = Math.hypot(eye.x - r.at.x, eye.z - r.at.z) < 32 ? r.near : r.far; }
}
let drawn: CanvasTexture | null = null;
function leaves() {
  if (drawn) return drawn;
  const c = document.createElement('canvas'), p = c.getContext('2d')!; c.width = c.height = 128; p.fillStyle = '#7d9a4c'; p.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { const x = (i * 71) % 128, y = (i * i * 13 + i * 37) % 128; p.fillStyle = ['#66803c', '#8cab57', '#a2bf68', '#566f33', '#94b35c'][i % 5]; p.globalAlpha = 0.75; p.save(); p.translate(x, y); p.rotate(i * 1.7); p.beginPath(); p.ellipse(0, 0, 4.6, 1.9, 0, 0, 7); p.fill(); p.restore(); }
  drawn = new CanvasTexture(c); drawn.colorSpace = SRGBColorSpace; drawn.wrapS = drawn.wrapT = RepeatWrapping; drawn.repeat.set(3, 3); drawn.anisotropy = 4; return drawn;
}
