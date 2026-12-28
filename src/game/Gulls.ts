import { BufferAttribute, BufferGeometry, CylinderGeometry, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Dust } from '../world/Dust';
import type { State } from './State';

/** Where the small fish come up, and everything else comes up after them. */
const GROUNDS: [number, number][] = [[-1258, -1238], [-1332, -1218], [-1244, -1122], [-1300, -1350], [-1376, -1146], [-1312, -1108]];
/** Near enough to be casting among them. */
const REACH = 27, BIRDS = 11, SIGHT = 420, PER = 4;

function bird() {
  const paint = (g: BufferGeometry, r: number, gr: number, b: number) => { const n = g.index ? g.toNonIndexed() : g, a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([r, gr, b], i); n.setAttribute('color', new BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n; };
  const body = mergeGeometries([paint(new SphereGeometry(0.1, 10, 8).scale(0.85, 0.8, 2.3), 0.93, 0.93, 0.92), paint(new SphereGeometry(0.066, 9, 7).translate(0, 0.045, 0.235), 0.95, 0.95, 0.94), paint(new CylinderGeometry(0.003, 0.018, 0.09, 6).rotateX(1.7).translate(0, 0.032, 0.33), 0.85, 0.55, 0.1), paint(new CylinderGeometry(0.09, 0.03, 0.17, 3).scale(1, 1, 0.16).rotateX(-1.57).translate(0, 0.01, -0.28), 0.9, 0.9, 0.9)])!;
  // One wing, out along +x, bent at the wrist and dark at the tip
  const pts = [[0.04, 0, 0.11], [0.04, 0, -0.1], [0.36, 0.06, 0.15], [0.36, 0.06, -0.06], [0.62, 0.03, 0.05], [0.62, 0.03, -0.09], [0.78, 0, -0.08]], idx = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5];
  const pos: number[] = [], col: number[] = [];
  for (const i of idx) { pos.push(...pts[i]); const k = pts[i][0]; col.push(...(k > 0.6 ? [0.13, 0.14, 0.16] : [0.56, 0.61, 0.66])); }
  const wing = new BufferGeometry(); wing.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); wing.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); wing.computeVertexNormals();
  return { body, wing };
}

/** Birds going round and round over a patch of sea. There's only ever one reason for that. */
export class Gulls {
  private body: InstancedMesh; private wings: InstancedMesh;
  private t = 0; private fleck = 0; private cry = 4;
  private at = new Vector3(Infinity, 0, 0);
  private up = 0;
  onCry: (near: number) => void = () => {};
  onMove: () => void = () => {};

  constructor(private state: State, scene: Scene, private dust: Dust) {
    const { body, wing } = bird(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 });
    this.body = new InstancedMesh(body, mat, BIRDS); this.wings = new InstancedMesh(wing, mat, BIRDS * 2);
    for (const m of [this.body, this.wings]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  }
  private get log() { const s = this.state.s; if (s.gulls?.day !== s.day) s.gulls = { day: s.day, moves: 0, left: PER }; return s.gulls!; }
  /** Where they are now, or null when they've gone to bed. */
  get over(): [number, number] | null { return this.up > 0.4 ? GROUNDS[(this.state.s.day * 5 + this.log.moves) % GROUNDS.length] : null; }
  above(p: { x: number; z: number }) { const g = this.over; return !!g && Math.hypot(p.x - g[0], p.z - g[1]) < REACH; }
  /** One fewer down there. In the end they try somewhere else. */
  took() { const l = this.log; if (--l.left > 0) return; l.moves++; l.left = PER; this.onMove(); }
  /** Bring them to the nearest ground to somewhere. */
  call(p: { x: number; z: number }) {
    const l = this.log, near = GROUNDS.map((g, i) => ({ i, d: Math.hypot(g[0] - p.x, g[1] - p.z) })).sort((a, b) => a.d - b.d)[0].i, now = (this.state.s.day * 5 + l.moves) % GROUNDS.length;
    l.moves += (near - now + GROUNDS.length) % GROUNDS.length; l.left = PER * 2;
  }

  update(dt: number, hour: number, calm: boolean, eye: Vector3) {
    const day = hour > 4.8 && hour < 19.2 && calm;
    this.up += ((day ? 1 : 0) - this.up) * Math.min(1, dt * 0.8);
    const g = GROUNDS[(this.state.s.day * 5 + this.log.moves) % GROUNDS.length], far = Math.hypot(g[0] - eye.x, g[1] - eye.z), shown = this.up > 0.03 && far < SIGHT;
    this.body.visible = this.wings.visible = shown;
    if (!shown) { this.at.set(g[0], 0, g[1]); return; }
    // They fly to the new place rather than turn up there
    if (!Number.isFinite(this.at.x)) this.at.set(g[0], 0, g[1]);
    const dx = g[0] - this.at.x, dz = g[1] - this.at.z, left = Math.hypot(dx, dz), hop = Math.min(left, dt * 11); if (left > 0.01) { this.at.x += (dx / left) * hop; this.at.z += (dz / left) * hop; }
    this.t += dt;
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3(), w = new Matrix4(), rise = (1 - this.up) * 60;
    for (let i = 0; i < BIRDS; i++) {
      const way = i % 3 ? 1 : -1, r = 5 + (i * 3.7) % 11, a = (this.t * (3.6 + (i % 4) * 0.5) * way) / r + i * 2.4, stoop = Math.max(0, Math.sin(this.t * 0.5 + i * 1.9) - 0.82) / 0.18, y = 5.5 + (i * 1.9) % 6 + Math.sin(this.t * 0.7 + i) * 0.8;
      p.set(this.at.x + Math.cos(a) * r, y * (1 - stoop * 0.9) + 0.3 + rise, this.at.z + Math.sin(a) * r);
      e.set(stoop * 0.5, -a + (way > 0 ? 0 : Math.PI), -way * 0.42); q.setFromEuler(e); s.setScalar(1.15);
      m.compose(p, q, s); this.body.setMatrixAt(i, m);
      const beat = Math.sin(this.t * 7 + i * 1.3), glide = Math.sin(this.t * 0.6 + i * 2.2) > 0.1 ? 0.18 : 1, flap = 0.12 + beat * 0.55 * glide;
      this.wings.setMatrixAt(i * 2, w.multiplyMatrices(m, new Matrix4().makeRotationZ(flap)));
      this.wings.setMatrixAt(i * 2 + 1, w.multiplyMatrices(m, new Matrix4().makeRotationZ(-flap).multiply(new Matrix4().makeRotationY(0).makeScale(-1, 1, 1))));
    }
    this.body.instanceMatrix.needsUpdate = this.wings.instanceMatrix.needsUpdate = true;
    if (far < 150 && (this.fleck -= dt) < 0) { this.fleck = 0.09; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 9; this.dust.emit(new Vector3(this.at.x + Math.cos(a) * r, 0.04, this.at.z + Math.sin(a) * r), new Vector3(0, 0.7 + Math.random() * 0.8, 0), '#eef5f5', 0.13 + Math.random() * 0.16, 0.6, 0.55); }
    if (far < 130 && (this.cry -= dt) < 0) { this.cry = 2.5 + Math.random() * 6; this.onCry(1 - far / 130); }
  }
}
