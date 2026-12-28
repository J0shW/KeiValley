import {
  AdditiveBlending, type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, smoothstep } from '../core/math';
import { Physics, RAPIER, yielding } from '../core/Physics';
import { Kit, type Lamp } from '../world/Kit';
import type { Road } from '../world/Road';
import type { Terrain } from '../world/Terrain';
import { canvasTexture } from '../world/textures';
import { axle, PLANS, vehicle, type VehicleKind } from '../world/vehicles';
import { Rider, type Saddle } from './Rider';

/** Metres at which others turn up, and at which they're forgotten. */
const COME = 190, GO = 330;
/** Which roads anyone else uses, how fast, and by what. */
type Fit = 'any' | 'car' | 'small' | 'two';
const ROUTES: Record<string, { fit: Fit; limit: number; busy: number }> = {
  route: { fit: 'any', limit: 12.5, busy: 1 }, bridge: { fit: 'any', limit: 14, busy: 0.7 }, bypass: { fit: 'any', limit: 12.5, busy: 0.45 }, valley27: { fit: 'any', limit: 12, busy: 0.7 }, uptown: { fit: 'any', limit: 9, busy: 0.7 }, harbourside: { fit: 'any', limit: 8, busy: 0.7 },
  pass: { fit: 'car', limit: 10.5, busy: 0.45 }, cedar: { fit: 'car', limit: 10.5, busy: 0.6 }, west: { fit: 'car', limit: 11, busy: 0.45 }, capeway: { fit: 'car', limit: 11, busy: 0.45 }, bay: { fit: 'car', limit: 11, busy: 0.45 },
  ginza: { fit: 'two', limit: 3.6, busy: 0.12 }, schoolway: { fit: 'two', limit: 4.5, busy: 0.12 }, paddies: { fit: 'small', limit: 7, busy: 0.15 }, teahill: { fit: 'small', limit: 7, busy: 0.12 },
  // Over the bridge and a little way in. Nobody on the island has anything but bicycles
  north: { fit: 'small', limit: 7.5, busy: 0.1 }, mountain: { fit: 'small', limit: 6.5, busy: 0.08 }, coast: { fit: 'small', limit: 8, busy: 0.12 },
};
const MIX: VehicleKind[] = ['hatch', 'hatch', 'hatch', 'kvan', 'kvan', 'sedan', 'sedan', 'taxi', 'ktruck', 'ktruck', 'lorry', 'bus', 'bus', 'motorbike', 'motorbike', 'scooter', 'scooter'];
const SIZE: Record<VehicleKind, number> = { bus: 3, lorry: 2, sedan: 2, taxi: 2, hatch: 1, kvan: 1, ktruck: 1, motorbike: 0, scooter: 0 };
const ROOM: Record<Fit, number> = { any: 3, car: 2, small: 1, two: 0 };
const fits = (k: VehicleKind, r: string) => { const q = ROUTES[r]; return !!q && SIZE[k] <= ROOM[q.fit] && !(k === 'ktruck' && ['north', 'mountain', 'coast', 'bypass'].includes(r)) && !(k === 'lorry' && q.fit !== 'any'); };

export interface Other { x: number; z: number; r: number }
export interface Situation { eye: Vector3; look: Vector3; hour: number; dark: number; rain: number; wet: number; truck: { x: number; z: number; yaw: number; speed: number }; you: Vector3 | null; people: Other[]; light: boolean; blocked: Other[] }
interface Way { road: Road; end: number; i: number }

const SKIN = new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05, envMapIntensity: 0.95 });
const HEAD = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#ffedc4', emissiveIntensity: 0.05 }), TAIL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ff2a16', emissiveIntensity: 0.05 }), BRAKE = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ff2a16', emissiveIntensity: 2 });
let POOL: MeshBasicMaterial | null = null;
/** Light on the road ahead. */
const pool = () => (POOL ??= new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20, map: canvasTexture(128, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  for (const x of [0.36, 0.64]) { const q = g.createRadialGradient(w * x, h * 0.72, 0, w * x, h * 0.6, h * 0.55); q.addColorStop(0, 'rgba(150,132,96,1)'); q.addColorStop(0.4, 'rgba(56,48,34,1)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.save(); g.translate(w * x, 0); g.scale(0.42, 1); g.translate(-w * x, 0); g.fillStyle = q; g.fillRect(-w * 2, 0, w * 6, h); g.restore(); }
}) }));

interface Shape { body: BufferGeometry; head: BufferGeometry; tail: BufferGeometry }
const shapes = new Map<string, Shape>(), axles = new Map<VehicleKind, BufferGeometry>();
function shapeOf(kind: VehicleKind, n: number): Shape {
  const c = n % PLANS[kind].colors.length, key = `${kind}${c}`;
  let s = shapes.get(key);
  if (!s) {
    const m = Kit.mould((kit) => vehicle(kit, kind, { color: PLANS[kind].colors[c], head: 'glow', tail: 'lit', wheels: false, seed: kind === 'ktruck' ? c : undefined })), take = (f: (mat: string) => boolean) => { const g = mergeGeometries(m.parts.filter((p) => f(p.mat)).map((p) => p.geo))!; g.computeBoundingSphere(); return g; };
    shapes.set(key, (s = { body: take((k) => k !== 'glow' && k !== 'lit'), head: take((k) => k === 'glow'), tail: take((k) => k === 'lit') }));
  }
  return s;
}
function axleOf(kind: VehicleKind) { let g = axles.get(kind); if (!g) axles.set(kind, (g = mergeGeometries(Kit.mould((kit) => axle(kit, kind)).parts.map((p) => p.geo))!)); return g; }

const UP = new Vector3(0, 1, 0), F = new Vector3(), B = new Vector3(), D = new Vector3();

/** One vehicle and whoever's in it, working along a line of points laid out ahead of it. */
class Car {
  readonly group = new Group();
  on = false;
  kind: VehicleKind = 'hatch';
  /** Points a metre or so apart: x, y, z, speed limit. The nose is `at` along them. */
  private trail: number[] = [];
  private at = 0;
  speed = 0;
  yaw = 0;
  private road!: Road; private i = 0; private dir = 1;
  /** Where the trail joins another road, and has to give way first. */
  private gates: { at: number; x: number; z: number; waited: number }[] = [];
  private ended = false;
  private body = new Mesh(undefined, SKIN); private head = new Mesh(undefined, HEAD); private tail = new Mesh(undefined, TAIL); private front = new Mesh(undefined, SKIN); private rear = new Mesh(undefined, SKIN);
  private beam: Mesh | null = null;
  private rider: Rider | null = null;
  private solid: RAPIER.RigidBody;
  private shell: RAPIER.Collider | null = null;
  private shift = 0; private aim = 0; private held = 0; private lean = 0;
  private slow = 0;
  /** Seconds before anybody drives on after a bump. */
  dazed = 0;
  private limit = 99;
  private keen = 1;
  readonly lamp: Lamp = { at: new Vector3(), power: 0.9, always: false };
  readonly glow: Lamp = { at: new Vector3(), power: 0.35, always: false };

  constructor(private physics: Physics, private net: Traffic) {
    for (const m of [this.body, this.head, this.tail, this.front, this.rear]) { m.castShadow = m === this.body; m.receiveShadow = true; this.group.add(m); }
    this.solid = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.solid.setEnabled(false);
  }
  get position() { return this.group.position; }
  get size() { return PLANS[this.kind]; }
  /** Where the tyres meet the road. The same objects every time, so whoever is keeping track can tell them apart. */
  private marks = [{ x: 0, z: 0 }, { x: 0, z: 0 }];
  get tracks() { const w = this.rider ? 0 : PLANS[this.kind].W / 2 - 0.16, z = PLANS[this.kind].axles[1]; this.marks[0].x = -w; this.marks[1].x = w; this.marks[0].z = this.marks[1].z = z; return this.marks; }

  start(kind: VehicleKind, n: number, road: Road, i: number, dir: number, parent: Group) {
    this.kind = kind; this.road = road; this.i = i; this.dir = dir; this.trail = []; this.gates = []; this.ended = false; this.at = 0; this.shift = this.aim = this.held = this.slow = this.dazed = 0; this.keen = 0.88 + Math.random() * 0.2;
    const s = shapeOf(kind, n), { axles: [f, r], r: radius, W, H, L } = PLANS[kind];
    this.body.geometry = s.body; this.head.geometry = s.head; this.tail.geometry = s.tail; this.front.geometry = this.rear.geometry = axleOf(kind);
    this.front.position.set(0, radius, f); this.rear.position.set(0, radius, r);
    this.rider?.group.removeFromParent(); this.rider = kind === 'motorbike' || kind === 'scooter' ? this.net.rider(kind) : null; if (this.rider) this.group.add(this.rider.group);
    if (this.shell) this.physics.world.removeCollider(this.shell, false);
    this.shell = this.physics.world.createCollider(yielding(RAPIER.ColliderDesc.cuboid(W / 2, H * 0.42, L / 2).setTranslation(0, H * 0.5, 0)), this.solid);
    if (!this.beam) { this.beam = new Mesh(new PlaneGeometry(5, 13).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.05, 6.4), pool()); this.beam.renderOrder = 2; this.group.add(this.beam); }
    // A little behind as well, for the back wheels to follow
    this.i = i - dir * 10; this.plan(60); this.at = Math.min(10, this.last - 1);
    this.speed = this.trail[Math.floor(this.at) * 4 + 3] * 0.8; this.on = true; this.pose(0); this.yaw = this.group.rotation.y; parent.add(this.group);
  }
  stop() { this.on = false; if (this.rider) { this.rider.group.removeFromParent(); this.net.spare(this.rider, this.kind as Saddle); this.rider = null; } this.group.removeFromParent(); this.solid.setEnabled(false); }
  private get last() { return this.trail.length / 4 - 1; }

  /** Lay the line out until there's `ahead` metres of it. */
  private plan(ahead: number) {
    for (let guard = 0; this.last - this.at < ahead && !this.ended && guard < 200; guard++) {
      const lane = -this.road.half * 0.5 * this.dir, limit = ROUTES[this.road.def.id].limit, p = this.road.side(this.i, lane, D);
      this.trail.push(p.x, this.net.surface(p.x, p.z, p.y), p.z, limit);
      const next = this.i + this.dir, n = this.road.count, left = this.dir > 0 ? n - 1 - next : next;
      // Somewhere to turn off?
      const turn = this.road.def.closed ? undefined : this.net.exits(this.road, next, this.dir, this.kind);
      if (turn && (turn.must || Math.random() < 0.22)) { this.bend(turn.ways[Math.floor(Math.random() * turn.ways.length)], turn.must); continue; }
      if (!this.road.def.closed && left < 13) { this.about(); continue; }
      this.i = this.road.def.closed ? (next + n) % n : next;
    }
  }
  /** Nothing further along: turn round where there's room. */
  private about() {
    const { road, dir, i } = this, r = road.half * 0.84, lane = road.half * 0.5, y = (k: number) => road.at(Math.max(0, Math.min(road.count - 1, Math.round(k)))).y, c = road.at(i), d = road.dir(i), fx = d.x * dir, fz = d.z * dir, STEP = 0.9;
    // Along the road, and out from the middle of it to the left
    const put = (along: number, out: number, limit: number) => { const x = c.x + fx * along + fz * out, z = c.z + fz * along - fx * out; this.trail.push(x, this.net.surface(x, z, y(i + dir * along)), z, limit); };
    for (let k = 1; k <= 5; k++) put(k, lane + (r - lane) * smoothstep(0, 5, k), 3.5);
    const n = Math.round((Math.PI * r) / STEP); for (let k = 1; k <= n; k++) { const a = (k / n) * Math.PI; put(5 + Math.sin(a) * r, Math.cos(a) * r, 2); }
    for (let k = 1; k <= 6; k++) put(5 - k, -(r + (lane - r) * smoothstep(0, 6, k)), 3.5);
    this.dir = -dir; this.i = i - dir * 2;
  }
  /** Round the corner into another road. */
  private bend(to: { road: Road; i: number; dir: number }, must: boolean) {
    const t = this.trail, e = t.length - 4, ax = t[e], ay = t[e + 1] - 0.075, az = t[e + 2], d0 = this.road.dir(this.i), dx0 = d0.x * this.dir, dz0 = d0.z * this.dir;
    const p = to.road.side(to.i, -to.road.half * 0.5 * to.dir, new Vector3()), y = p.y, d1 = to.road.dir(to.i), dx1 = d1.x * to.dir, dz1 = d1.z * to.dir, l = Math.hypot(p.x - ax, p.z - az), k = l * 0.42, n = Math.max(3, Math.round(l * 1.08)), sharp = Math.acos(Math.max(-1, Math.min(1, dx0 * dx1 + dz0 * dz1)));
    if (must && sharp > 0.5) this.gates.push({ at: this.last, x: p.x, z: p.z, waited: 0 });
    for (let q = 1; q <= n; q++) { const s = q / n, r = 1 - s, a = r * r * r, b = 3 * r * r * s, c = 3 * r * s * s, d = s * s * s, x = a * ax + b * (ax + dx0 * k) + c * (p.x - dx1 * k) + d * p.x, z = a * az + b * (az + dz0 * k) + c * (p.z - dz1 * k) + d * p.z; t.push(x, this.net.surface(x, z, ay + (y - ay) * s), z, sharp > 0.5 ? 3.4 : 8); }
    this.road = to.road; this.dir = to.dir; this.i = to.i + to.dir;
  }

  private point(s: number, out: Vector3) {
    const t = this.trail, i = Math.max(0, Math.min(this.last - 1, Math.floor(s))), f = Math.max(0, Math.min(1, s - i)), a = i * 4, b = a + 4, dx = t[b] - t[a], dz = t[b + 2] - t[a + 2], l = Math.hypot(dx, dz) || 1;
    // Out towards the middle of the road, for getting round something
    return out.set(t[a] + dx * f - (dz / l) * this.shift, t[a + 1] + (t[b + 1] - t[a + 1]) * f, t[a + 2] + dz * f + (dx / l) * this.shift);
  }

  update(dt: number, s: Situation, cars: Car[], tick: number) {
    this.plan(46);
    // Drop what's well behind
    if (this.at > 60) { const cut = Math.floor(this.at - 14); this.trail.splice(0, cut * 4); this.at -= cut; for (const g of this.gates) g.at -= cut; this.gates = this.gates.filter((g) => g.at > this.at - 6); }
    if (tick % 3 === 0) this.think(dt * 3, s, cars);
    if ((this.dazed -= dt) > 0) this.limit = 0;
    const more = this.limit > this.speed;
    this.speed += Math.max(-7 * dt, Math.min((SIZE[this.kind] > 1 ? 1.3 : 2) * dt, this.limit - this.speed)); if (this.speed < 0.04 && !more) this.speed = 0;
    this.shift += Math.max(-1.5 * dt, Math.min(1.5 * dt, this.aim - this.shift)) * Math.min(1, this.speed / 2);
    this.at = Math.min(this.last, this.at + this.speed * dt);
    this.pose(dt);
    const away = this.position.distanceTo(s.eye), near = away < 55;
    if (near !== this.solid.isEnabled()) { this.solid.setEnabled(near); if (near) { this.solid.setTranslation(this.position, false); this.solid.setRotation(this.group.quaternion, false); } }
    if (near) { this.solid.setNextKinematicTranslation(this.position); this.solid.setNextKinematicRotation(this.group.quaternion); }
    this.rider?.update(dt, away, this.front.rotation.y);
    this.front.castShadow = this.rear.castShadow = !!this.rider && away < 45;
    this.body.castShadow = away < 70; this.front.visible = this.rear.visible = away < 160;
    this.slow = this.limit < this.speed - 0.35 || this.speed < 0.3 ? 0.35 : this.slow - dt;
    this.tail.material = this.slow > 0 ? BRAKE : TAIL; this.beam!.visible = s.dark > 0.3 && away < 150;
  }

  private pose(dt: number) {
    const { axles: [f, r], r: radius } = PLANS[this.kind], g = this.group;
    this.point(this.at, F); this.point(this.at - (f - r), B); D.subVectors(F, B);
    const yaw = Math.atan2(D.x, D.z), flat = Math.hypot(D.x, D.z), k = f / (f - r);
    g.position.lerpVectors(F, B, k);
    const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw = yaw;
    const two = this.kind === 'motorbike' || this.kind === 'scooter';
    if (two && dt) this.lean += (Math.max(-0.45, Math.min(0.45, (-turn / dt) * this.speed * 0.09)) - this.lean) * damp(5, dt); else this.lean = 0;
    g.rotation.set(-Math.atan2(D.y, flat), yaw, this.lean, 'YXZ');
    this.front.rotation.x = this.rear.rotation.x += (this.speed * dt) / radius;
    this.front.rotation.order = 'YXZ'; this.front.rotation.y = dt ? this.front.rotation.y + (Math.max(-0.5, Math.min(0.5, (turn / Math.max(0.02, this.speed * dt)) * 2.2)) - this.front.rotation.y) * damp(8, dt) : 0;
    this.lamp.at.set(0, 0.7, PLANS[this.kind].L / 2 + 1.4).applyAxisAngle(UP, yaw).add(g.position); this.glow.at.set(0, 0.8, -PLANS[this.kind].L / 2 - 0.4).applyAxisAngle(UP, yaw).add(g.position);
  }

  /** How fast to go, given the road and whatever's on it. */
  private think(dt: number, s: Situation, cars: Car[]) {
    const { L, W, axles: [f] } = this.size, nose = L / 2 - f, look = 7 + this.speed * 2.4, two = SIZE[this.kind] === 0;
    let want = 99;
    const by = (gap: number, rate = 2.4) => { want = Math.min(want, gap <= 0 ? 0 : Math.sqrt(2 * rate * gap)); };
    // The road itself: bends, then the slow bits, then the end
    const t = this.trail, a0 = Math.floor(this.at);
    for (let k = a0; k < Math.min(this.last - 3, a0 + look); k += 2) {
      const a = k * 4, x1 = t[a + 12] - t[a], z1 = t[a + 14] - t[a + 2], b = Math.max(0, k - 3) * 4, x0 = t[a] - t[b], z0 = t[a + 2] - t[b + 2], bend = Math.abs(Math.atan2(x0 * z1 - z0 * x1, x0 * x1 + z0 * z1)) / 3, v = Math.min(t[a + 3] * this.keen, bend > 0.004 ? Math.sqrt((two ? 2.6 : 2) / bend) : 99);
      want = Math.min(want, Math.sqrt(v * v + 2 * 1.8 * Math.max(0, k - this.at)));
    }
    if (s.rain > 0.2) want *= 0.88;
    if (this.ended) by(this.last - this.at - 0.5);

    let truckAhead = false;
    const meet = (x: number, z: number, r: number, pad: number, moving: number, headed: number, room = 0.28) => {
      if (Math.hypot(x - F.x, z - F.z) > look + 9) return false;
      // Nearest point of the line ahead
      let best = 99, where = 0; for (let k = 0; k <= look + 2; k += 1) { this.point(this.at + k, D); const d = Math.hypot(D.x - x, D.z - z); if (d < best) { best = d; where = k; } }
      if (where < 0.5) return false;
      if (best > r + W / 2 + room) { if (room < 0 && best < r + W / 2 + 0.7) want = Math.min(want, Math.max(3.2, where * 0.9)); return false; }
      const gap = where - nose - r - pad, same = Math.max(0, moving * headed);
      want = Math.min(want, gap <= 0 ? Math.min(same, 0.6) * (same > 1 ? 1 : 0) : Math.sqrt(same * same + 2 * 2.6 * gap)); return true;
    };
    this.point(this.at, F);
    const dirs = (yaw: number) => Math.cos(yaw - this.yaw);
    for (const o of cars) if (o !== this && o.on) { const h = o.size.L / 2 - 0.6; for (const q of [-1, 0, 1]) meet(o.position.x + Math.sin(o.yaw) * h * q, o.position.z + Math.cos(o.yaw) * h * q, o.size.W * 0.5, 1.6, o.speed, dirs(o.yaw)); }
    if (s.you) meet(s.you.x, s.you.z, 0.45, 1.8, 0, 0);
    for (const p of s.people) meet(p.x, p.z, p.r, 1.2, 0, 0, -0.02); // past them at a crawl, so long as they're to the side
    for (const p of s.blocked) meet(p.x, p.z, p.r, 2, 0, 0);

    const without = want; // your truck last, since that can be driven round
    for (const q of [-1.1, 0, 1.1]) truckAhead = meet(s.truck.x + Math.sin(s.truck.yaw) * q, s.truck.z + Math.cos(s.truck.yaw) * q, 0.72, 2 + SIZE[this.kind] * 1.3, Math.abs(s.truck.speed), Math.sign(s.truck.speed) * dirs(s.truck.yaw)) || truckAhead;

    // Give way to whatever is on the road we're joining
    const gate = this.gates.find((g) => g.at > this.at - 1);
    if (gate && gate.at - this.at < 26) {
      const busy = [...cars.filter((c) => c !== this && c.on && c.speed > 1).map((c) => c.position), ...(Math.abs(s.truck.speed) > 1 ? [s.truck] : [])].some((c) => { const d = Math.hypot(c.x - gate.x, c.z - gate.z); return d < 17 && Math.hypot(c.x - F.x, c.z - F.z) > 5; });
      if (gate.at - this.at < 3) gate.waited += dt;
      if (gate.waited < 0.9 || (busy && gate.waited < 9)) by(gate.at - this.at - nose - 0.6);
    }

    // Stuck behind a parked truck: have a look, and go round
    const still = truckAhead && Math.abs(s.truck.speed) < 0.4 && this.speed < 0.6; this.held = still ? this.held + dt : 0;
    if (this.held > 2.6 && !this.aim) {
      const clear = !cars.some((c) => c !== this && c.on && c.position.distanceTo(this.position) < 48 && dirs(c.yaw) < 0 && (c.position.x - F.x) * Math.sin(this.yaw) + (c.position.z - F.z) * Math.cos(this.yaw) > -3);
      if (clear) { this.aim = two ? 2 : 2.75; this.held = 0; } else if (this.held > 9) { this.net.onHorn(this.position); this.held = 3; }
    }
    if (this.aim) {
      const back = (this.position.x - s.truck.x) * Math.sin(this.yaw) + (this.position.z - s.truck.z) * Math.cos(this.yaw);
      if (back > L / 2 + 4 || Math.hypot(this.position.x - s.truck.x, this.position.z - s.truck.z) > 26) this.aim = 0; else want = Math.min(without, this.aim - this.shift > 0.4 ? 1.5 : 3.6);
    }
    this.limit = want;
  }
}

/** Everyone else on the road. Nobody is going anywhere in particular, but they all look as if they are. */
export class Traffic {
  readonly group = new Group();
  private cars: Car[];
  private roads: Road[];
  private joints = new Map<Road, Way[]>();
  private wait = 0; private tick = 0; private dealt = 0;
  onHorn: (at: Vector3) => void = () => {};
  /** Lamps on the move, for the wet road to show. */
  readonly lamps: Lamp[] = [];

  /** Where tyres sit at a spot on a road that should be about `y` high there. Roads meeting on a slope share the ground between them, so it isn't always quite that. */
  surface(x: number, z: number, y: number) { return this.terrain.groundAt(x, z, y + 0.6) + 0.075; }

  constructor(private terrain: Terrain, physics: Physics) {
    this.roads = terrain.roads.filter((r) => ROUTES[r.def.id]);
    this.cars = Array.from({ length: 12 }, () => new Car(physics, this));
    // Where each road's ends run into another, and so where that one can be turned off
    for (const road of this.roads) if (!road.def.closed) for (const end of [0, road.count - 1]) for (const host of this.roads) {
      if (host === road) continue;
      const p = road.at(end), hit = host.within(p.x, p.z, host.half + 4.5); if (!hit || Math.abs(hit.p.y - p.y) > 2.5) continue;
      const add = (r: Road, w: Way) => { const l = this.joints.get(r); if (l) l.push(w); else this.joints.set(r, [w]); };
      add(road, { road: host, end, i: hit.i }); add(host, { road, end: hit.i, i: end });
    }
  }
  /**
   * A knock between the truck and anybody else on the road. Everything happens along the ground, so nobody is
   * thrown: the truck stops short within half a metre or so, or is shunted along at a walking pace, and the
   * other car gives up what speed it had.
   */
  bump(body: RAPIER.RigidBody, yaw: number, half: { side: number; end: number }) {
    const p = body.translation(), v = body.linvel(); let hit = false;
    for (const c of this.cars) {
      if (!c.on || Math.abs(c.position.y - p.y) > 2 || Math.hypot(c.position.x - p.x, c.position.z - p.z) > 12) continue;
      const { W, L } = c.size, dx = p.x - c.position.x, dz = p.z - c.position.z, t = yaw - c.yaw, C = Math.abs(Math.cos(t)), S = Math.abs(Math.sin(t));
      let deep = 1e9, nx = 0, nz = 0;
      for (const [a, reach] of [[c.yaw, L / 2 + half.end * C + half.side * S], [c.yaw + Math.PI / 2, W / 2 + half.end * S + half.side * C], [yaw, half.end + (L / 2) * C + (W / 2) * S], [yaw + Math.PI / 2, half.side + (L / 2) * S + (W / 2) * C]]) {
        const x = Math.sin(a), z = Math.cos(a), d = dx * x + dz * z, over = reach + 0.1 - Math.abs(d);
        if (over < deep) { deep = over; nx = d < 0 ? -x : x; nz = d < 0 ? -z : z; }
      }
      if (deep <= 0) continue;
      const theirs = (Math.sin(c.yaw) * nx + Math.cos(c.yaw) * nz) * c.speed, ours = v.x * nx + v.z * nz, need = Math.min(2, Math.max(0, theirs)) + Math.min(1.2, deep * 2.5) - ours;
      if (theirs - ours > 1.5 && c.dazed <= 0) this.onHorn(c.position);
      if (theirs > 0.2) c.speed *= 0.72;
      if (theirs - ours > 0.4) c.dazed = 1.8;
      if (need > 0) { const k = Math.min(need, Math.max(0.12, need * 0.45)); v.x += nx * k; v.z += nz * k; hit = true; }
    }
    if (hit) body.setLinvel(v, true);
  }
  get out() { return this.cars.filter((c) => c.on); }
  private idle: Record<Saddle, Rider[]> = { motorbike: [], scooter: [] };
  /** Somebody to ride it: whoever got off last, or somebody new. */
  rider(kind: Saddle) { return this.idle[kind].shift() ?? new Rider(kind); }
  spare(r: Rider, kind: Saddle) { this.idle[kind].push(r); }
  /** Closed to through traffic, and everyone but you has read the sign. */
  private closed = new Set<Road>();

  /** Ways off a road just here, and whether you have to take one. */
  exits(road: Road, i: number, dir: number, kind: VehicleKind) {
    const REACH = 8; let must = false; const ways: { road: Road; i: number; dir: number }[] = [], last = dir > 0 ? road.count - 1 : 0;
    for (const j of this.joints.get(road) ?? []) {
      if ((j.end - i) * dir !== Math.min(REACH, Math.abs(j.end - i)) || Math.abs(j.end - i) !== REACH) continue;
      if (Math.abs(j.end - last) < 3) must = true;
      if (!fits(kind, j.road.def.id) || this.closed.has(j.road)) continue;
      const n = j.road.count, closed = j.road.def.closed;
      for (const d of [1, -1]) { const to = j.i + d * REACH; if (closed || (to > 12 && to < n - 12)) ways.push({ road: j.road, i: closed ? (to + n) % n : to, dir: d }); }
    }
    return ways.length ? { ways, must } : undefined;
  }

  jump(s: Situation) { for (const c of this.cars) if (c.on) c.stop(); for (let k = 0; k < 60; k++) this.fill(s, true); }

  update(dt: number, s: Situation) {
    this.tick++;
    if ((this.wait -= dt) < 0) { this.wait = 0.5; this.fill(s, false); }
    const on = smoothstep(0.3, 0.55, Math.max(s.dark, s.rain * 0.7)); HEAD.emissiveIntensity = 0.05 + on * 2.4; TAIL.emissiveIntensity = 0.05 + on * 0.7; if (POOL) POOL.opacity = smoothstep(0.3, 0.7, s.dark);
    this.lamps.length = 0;
    this.cars.forEach((c, i) => { if (!c.on) return; c.update(dt, s, this.cars, this.tick + i); if (on > 0 && c.position.distanceTo(s.eye) < 110) this.lamps.push(c.lamp, c.glow); });
  }

  /** The loudest thing going by: how near, how quick, how big. */
  passing(at: Vector3) { let near = 0, speed = 0, big = 0; for (const c of this.cars) if (c.on) { const d = c.position.distanceTo(at), k = 1 / (1 + (d / 9) ** 2) * Math.min(1, 0.25 + c.speed / 11); if (k > near) { near = k; speed = c.speed; big = SIZE[c.kind]; } } return { near, speed, big }; }

  private seen(x: number, z: number, s: Situation) { const dx = x - s.eye.x, dz = z - s.eye.z; return dx * s.look.x + dz * s.look.z > Math.hypot(dx, dz) * 0.3; }

  private fill(s: Situation, sudden: boolean) {
    this.closed.clear(); for (const r of this.roads) if (s.blocked.some((b) => r.within(b.x, b.z, r.half + 2))) this.closed.add(r);
    for (const c of this.cars) if (c.on) { const d = c.position.distanceTo(s.eye); if (d > GO || (d > 60 && c.speed === 0 && !this.seen(c.position.x, c.position.z, s))) c.stop(); }
    const idle = this.cars.find((c) => !c.on); if (!idle) return;
    // How much is about depends on where you are and when
    const close = this.roads.map((r) => ({ r, hit: r.within(s.eye.x, s.eye.z, 260) })).filter((q) => q.hit && !this.closed.has(q.r)); if (!close.length) return;
    const busy = close.reduce((n, q) => n + ROUTES[q.r.def.id].busy, 0), hour = 0.22 + 0.78 * smoothstep(5, 7.5, s.hour) * smoothstep(23.5, 19, s.hour) + (Math.abs(s.hour - 8) < 0.9 || Math.abs(s.hour - 17.5) < 1 ? 0.2 : 0);
    const most = Math.min(s.light ? 6 : 12, Math.max(1, Math.round((1 + busy * 2.6) * hour))), count = this.cars.reduce((n, c) => n + (c.on ? 1 : 0), 0);
    if (count >= most) return;
    for (let k = 0; k < 14; k++) {
      // The road you're on matters most
      const { r, hit } = close[Math.floor(Math.random() * close.length)], on = hit!.dist < 25; if (Math.random() > ROUTES[r.def.id].busy * (on ? 1 : 0.4)) continue;
      const i = Math.round(Math.max(14, Math.min(r.count - 15, on ? hit!.i + (Math.random() - 0.5) * 460 : 14 + Math.random() * (r.count - 28)))), p = r.at(i), d = Math.hypot(p.x - s.eye.x, p.z - s.eye.z);
      if (d > 285 || d < (sudden ? 24 : this.seen(p.x, p.z, s) ? COME : 105) || this.cars.some((c) => c.on && c.position.distanceTo(p) < 30) || s.blocked.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + 25)) continue;
      const kind = MIX[(this.dealt = (this.dealt + 5) % MIX.length)]; if (!fits(kind, r.def.id)) continue;
      // Mostly towards you: they're no use going away
      const h = r.dir(i), to = Math.sign((s.eye.x - p.x) * h.x + (s.eye.z - p.z) * h.z) || 1, dir = Math.random() < 0.78 ? to : -to;
      idle.start(kind, Math.floor(Math.random() * 60), r, i, dir, this.group); return;
    }
  }
}
