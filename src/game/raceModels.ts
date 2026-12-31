import { BoxGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, type BufferGeometry, type Material } from 'three';
import { RAPIER, type Physics } from '../core/Physics';
import { Bits } from '../vehicle/campModels';
import { canvasTexture } from '../world/textures';
import type { Course } from './raceCourse';

const M = (color: string, o = {}) => new MeshStandardMaterial({ color, roughness: 0.92, side: DoubleSide, ...o });
const bamboo = M('#a9a45f'), wood = M('#8c6b46');
type Ground = (x: number, z: number, near?: number) => number;

/** A strip of cloth over the street, a chequered line, and flags on strings. Up all day. */
export function finishLine(c: Course, ground: Ground) {
  const g = new Group(), b = new Bits(), wide = c.half[0] + 1.35, tall = 5.1, a = c.spot(0, -wide), z = c.spot(0, wide), y0 = ground(a.x, a.z), y1 = ground(z.x, z.z), top = Math.max(y0, y1) + tall;
  for (const [p, y] of [[a, y0], [z, y1]] as const) { b.bar([p.x, y - 0.3, p.z], [p.x, top + 0.35, p.z], 0.055, bamboo); for (let k = 1; k < 6; k++) b.put(new CylinderGeometry(0.063, 0.063, 0.03, 10), bamboo, p.x, y + k * 0.9, p.z); }
  b.bar([a.x, top + 0.1, a.z], [z.x, top + 0.1, z.z], 0.03, bamboo); g.add(b.group());
  const cloth = new Mesh(new PlaneGeometry(wide * 2 - 0.25, 0.95), new MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(1024, 150, (q, w, h) => {
    q.fillStyle = '#f3ecd9'; q.fillRect(0, 0, w, h); q.fillStyle = '#b8402f'; q.fillRect(0, 0, w, 12); q.fillRect(0, h - 12, w, 12);
    for (const x0 of [0, w - 100]) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { q.fillStyle = (i + j) % 2 ? '#f3ecd9' : '#2b3138'; q.fillRect(x0 + i * 25, 12 + j * 25.2, 25, 25.2); }
    q.fillStyle = '#5a4030'; q.font = '900 84px "Zen Maru", system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('港村 泥んこレース', w / 2, h / 2 + 4);
  }) }));
  // Read from the way everybody comes at it, and again from behind
  cloth.position.set((a.x + z.x) / 2, top - 0.42, (a.z + z.z) / 2); cloth.rotation.y = c.spot(0).yaw + Math.PI; cloth.castShadow = true; const back = cloth.clone(); back.rotation.y -= Math.PI; back.position.addScaledVector({ x: Math.sin(c.spot(0).yaw), y: 0, z: Math.cos(c.spot(0).yaw) } as never, 0.02); g.add(cloth, back);
  const line = new Mesh(new PlaneGeometry(c.half[0] * 2, 1.1).rotateX(-Math.PI / 2), new MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20, map: canvasTexture(256, 48, (q) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { q.fillStyle = (i + j) % 2 ? '#efece2' : '#33363a'; q.fillRect(i * 16, j * 16, 16, 16); } }) }));
  const o = c.spot(0); line.position.set(o.x, ground(o.x, o.z) + 0.08, o.z); line.rotation.y = o.yaw; line.receiveShadow = true; g.add(line);
  // Flags along both sides of the street, above anybody's head
  const f = new Bits(), dyes = ['#c8412e', '#f1e6cb', '#4f86a0', '#e0b23c'].map((q) => M(q)), string = M('#d9d2c0');
  for (const side of [-1, 1]) for (let s = -30; s < 30; s += 10) {
    const p = c.spot(s, side * wide), q = c.spot(s + 10, side * wide), ya = ground(p.x, p.z) + 3.1, yb = ground(q.x, q.z) + 3.1; if (s) f.bar([p.x, ya - 3.4, p.z], [p.x, ya + 0.1, p.z], 0.03, bamboo); if (s === 20) f.bar([q.x, yb - 3.4, q.z], [q.x, yb + 0.1, q.z], 0.03, bamboo);
    const at = (t: number) => [p.x + (q.x - p.x) * t, ya + (yb - ya) * t - 0.5 * Math.sin(t * Math.PI), p.z + (q.z - p.z) * t] as [number, number, number], yaw = Math.atan2(q.x - p.x, q.z - p.z);
    for (let k = 0; k < 9; k++) { f.bar(at(k / 9), at((k + 1) / 9), 0.006, string); const [x, y, w] = at((k + 0.5) / 9); f.put(new CylinderGeometry(0.17, 0.005, 0.32, 3, 1).scale(0.06, 1, 1), dyes[(k + s / 10 + 30) % 4], x, y - 0.17, w, 0, yaw); }
  }
  g.add(f.group()); return g;
}

const arrow = (way: 1 | -1): Material => new MeshStandardMaterial({ roughness: 0.8, side: DoubleSide, map: canvasTexture(256, 96, (q, w, h) => {
  q.fillStyle = '#f4efdf'; q.fillRect(0, 0, w, h); q.fillStyle = '#c8412e'; if (way < 0) { q.translate(w, 0); q.scale(-1, 1); }
  for (let i = 0; i < 4; i++) { const x = 14 + i * 60; q.beginPath(); q.moveTo(x, 10); q.lineTo(x + 24, 10); q.lineTo(x + 52, h / 2); q.lineTo(x + 24, h - 10); q.lineTo(x, h - 10); q.lineTo(x + 28, h / 2); q.fill(); }
}) });

/** Cut straw, with two turns of twine round it. */
const straw = () => new MeshStandardMaterial({ roughness: 1, map: canvasTexture(256, 128, (q, w, h) => {
  q.fillStyle = '#b8923f'; q.fillRect(0, 0, w, h); let n = 9; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { q.strokeStyle = ['#e2c573', '#cfa94f', '#8f6c28', '#f0dc9a', '#a67f35'][Math.floor(r() * 5)]; q.lineWidth = 0.8 + r() * 1.5; const x = r() * w, y = r() * h, a = (r() - 0.5) * 1.3, l = 6 + r() * 22; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }
  for (const x of [w * 0.28, w * 0.72]) { q.fillStyle = '#5d4420'; q.fillRect(x - 2, 0, 5, h); }
}) });

/** Red arrows and straw bales across the outside of every bend that matters. Only out while the roads are shut. */
export class Signs {
  readonly group = new Group(); private solid: RAPIER.RigidBody[] = [];
  constructor(c: Course, ground: Ground, physics: Physics) {
    const b = new Bits(), bales: Matrix4[] = [], right = arrow(1), left = arrow(-1);
    const bale = (x: number, z: number, yaw: number, up = 0) => {
      const y = ground(x, z) + 0.22 + up; bales.push(new Matrix4().makeRotationY(yaw).setPosition(x, y, z));
      const s = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })); physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.24, 0.24).setFriction(0.2), s); s.setEnabled(false); this.solid.push(s);
    };
    for (const { s, way } of c.turns) {
      const half = Math.max(...[-6, -3, 0, 3, 6].map((d) => c.half[c.at(s + d)])), p = c.spot(s, -way * (half + 1.7)), from = c.spot(s - 24), yaw = Math.atan2(from.x - p.x, from.z - p.z), y = ground(p.x, p.z);
      const board = new Mesh(new PlaneGeometry(2.1, 0.79) as BufferGeometry, way > 0 ? right : left); board.position.set(p.x, y + 1.15, p.z); board.rotation.y = yaw; board.castShadow = true; this.group.add(board);
      for (const k of [-0.8, 0.8]) b.bar([p.x + Math.cos(yaw) * k - Math.sin(yaw) * 0.04, y - 0.2, p.z - Math.sin(yaw) * k - Math.cos(yaw) * 0.04], [p.x + Math.cos(yaw) * k - Math.sin(yaw) * 0.04, y + 1.6, p.z - Math.sin(yaw) * k - Math.cos(yaw) * 0.04], 0.035, wood);
      for (const d of [-5.4, -4.2, 4.2, 5.4]) { const q = c.spot(s + d, -way * (half + 1.45)); if (c.find(q.x, q.z, s, 30, 30).away > half + 0.9) bale(q.x, q.z, q.yaw + Math.PI / 2 + (d % 1) * 0.4); }
    }
    const all = new InstancedMesh(new BoxGeometry(1.05, 0.48, 0.5), straw(), bales.length); bales.forEach((m, i) => all.setMatrixAt(i, m)); all.castShadow = all.receiveShadow = true; all.computeBoundingSphere();
    this.group.add(b.group(), all); this.group.visible = false;
  }
  show(on: boolean) { if (on === this.group.visible) return; this.group.visible = on; for (const s of this.solid) s.setEnabled(on); }
}

/** Three steps with a striped skirt, a mat, and paper coming down on whoever is stood on them. */
export class Podium {
  readonly group = new Group(); private paper: InstancedMesh; private bits: { x: number; y: number; z: number; v: number; a: number; w: number }[] = []; private falling = 0; private m = new Matrix4(); private q = new Quaternion(); private e = new Euler();
  static readonly WIDE = 1.26; static readonly DEEP = 1.1;
  /** Where each of them stands, from the middle: across (to the right, seen from in front) and up. */
  static readonly STEP: [number, number][] = [[0, 0.78], [-1.3, 0.52], [1.3, 0.32]];
  constructor() {
    const top = M('#c9a56c'), stripes = (n: string, tall: number) => new MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(256, Math.round(256 * tall / 1.26), (g, w, h) => {
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c23b2a' : '#f6f0e0'; g.fillRect((i * w) / 9, 0, w / 9 + 1, h); } g.fillStyle = '#5a4030'; g.fillRect(0, 0, w, 8);
      const r = h * 0.36; g.fillStyle = '#f6f0e0'; g.beginPath(); g.arc(w / 2, h / 2 + 4, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#5a4030'; g.stroke(); g.fillStyle = '#5a4030'; g.font = `900 ${Math.round(r * 1.5)}px "Zen Maru", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 4 + r * 0.08);
    }) });
    Podium.STEP.forEach(([x, y], i) => { const cloth = stripes(String(i + 1), y), o = new Mesh(new BoxGeometry(Podium.WIDE, y, Podium.DEEP), [cloth, cloth, top, top, cloth, cloth]); o.position.set(x, y / 2, 0); o.castShadow = o.receiveShadow = true; this.group.add(o); });
    const dyes = ['#c8412e', '#f1e6cb', '#4f86a0', '#e0b23c', '#7fa65a']; this.paper = new InstancedMesh(new PlaneGeometry(0.055, 0.085), new MeshStandardMaterial({ side: DoubleSide, roughness: 0.8 }), 220); this.paper.frustumCulled = false; this.paper.visible = false;
    for (let i = 0; i < 220; i++) { this.bits.push({ x: (Math.random() - 0.5) * 6.4, y: 3.4 + Math.random() * 5.5, z: (Math.random() - 0.5) * 3.4 - 0.4, v: 0.8 + Math.random() * 0.6, a: Math.random() * 6, w: 2 + Math.random() * 4 }); this.paper.setColorAt(i, new Color(dyes[i % dyes.length])); }
    this.group.add(this.paper); this.group.visible = false;
  }
  throw() { this.falling = 0.01; this.paper.visible = true; }
  clear() { this.falling = 0; this.paper.visible = this.group.visible = false; }
  update(dt: number) {
    if (!this.falling) return; const t = (this.falling += dt);
    this.bits.forEach((b, i) => { const y = Math.max(0.03, b.y - b.v * t), down = y <= 0.03; this.e.set(down ? Math.PI / 2 : b.a + b.w * t, b.a, down ? 0 : t * b.w * 0.6); this.m.makeRotationFromQuaternion(this.q.setFromEuler(this.e)).setPosition(b.x + (down ? 0 : Math.sin(t * 1.7 + b.a) * 0.22), y, b.z); this.paper.setMatrixAt(i, this.m); }); this.paper.instanceMatrix.needsUpdate = true;
  }
}
