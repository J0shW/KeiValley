import { Vector3, type Group } from 'three';
import { angleDelta, damp, smoothstep } from '../core/math';
import { yielding, Physics, RAPIER } from '../core/Physics';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import type { Road } from '../world/Road';
import type { Terrain } from '../world/Terrain';
import type { XZ } from '../world/layout';
import { CROWD, type Passer, type Role } from './crowd';
import { propFor } from './props';

const HALF = 0.52, RADIUS = 0.24;
/** Metres at which they turn up, and are forgotten. In front of you they have to be a good way off to do either. */
const CLEAR = 28, COME = 82, GO = 118, BEHIND = 26;

/** Where there is anybody about: a stretch of road, how many it can hold, and who they tend to be. */
interface Street { road: string; from: XZ; to: XZ; most: number; who: Role[]; /** Do they have the road to themselves? */ free?: boolean; /** As many more as the village has earned. */ minato?: boolean }
const STREETS: Street[] = [
  { road: 'ginza', from: [1652, -1246], to: [1658, -1378], most: 16, who: ['shopper', 'shopper', 'visitor', 'keeper', 'worker', 'pupil', 'elder'], free: true },
  { road: 'route', from: [1592, -1233], to: [1905, -1217], most: 14, who: ['worker', 'shopper', 'keeper', 'elder', 'visitor', 'pupil'] },
  { road: 'cedar', from: [1740, -1388], to: [1740, -1252], most: 6, who: ['worker', 'shopper', 'keeper', 'elder'] },
  { road: 'schoolway', from: [1828, -1244], to: [1824, -1380], most: 6, who: ['pupil', 'pupil', 'elder', 'shopper'], free: true },
  { road: 'uptown', from: [1572, -1290], to: [1910, -1260], most: 4, who: ['elder', 'shopper', 'pupil'] },
  { road: 'harbourside', from: [1743, -1215], to: [1912, -1130], most: 5, who: ['worker', 'worker', 'visitor', 'elder'] },
  { road: 'pass', from: [866, -2534], to: [972, -2559], most: 11, who: ['visitor', 'elder', 'keeper', 'visitor'] },
  { road: 'cedar', from: [984, -2561], to: [1044, -2572], most: 4, who: ['visitor', 'elder', 'keeper'] },
  { road: 'valley27', from: [232, -1476], to: [200, -1548], most: 3, who: ['elder', 'worker', 'shopper'] },
  { road: 'west', from: [-1121, -1195], to: [-1110, -1305], most: 3, who: ['worker', 'elder'] },
  { road: 'coast', from: [-66, 158], to: [162, 112], most: 1, who: ['elder', 'worker', 'visitor', 'shopper'], minato: true },
];
/** For people who only came out for a minute. */
const INDOORS: Street = { road: '', from: [0, 0], to: [0, 0], most: 0, who: [] };
const HOURS: Record<Role, [from: number, to: number][]> = { pupil: [[7, 8.6], [14.8, 18]], worker: [[6.6, 22]], shopper: [[9, 18.8]], elder: [[5.6, 17.6]], keeper: [[7.5, 20]], visitor: [[9.5, 21.5]] };
const about = (r: Role, h: number) => HOURS[r].some(([a, b]) => h >= a && h < b);

interface Ahead { x: number; z: number; r: number }
export interface Scene { eye: Vector3; look: Vector3; hour: number; rain: number; truck: Vector3; truckVelocity: { x: number; z: number }; you: Vector3 | null; /** The way out from under the truck, for anyone who is. */ under: (p: Vector3) => Vector3 | null }

/** Called away from whatever they were doing: somewhere to be, straight there, and what to do on arrival. */
export interface Errand { to: Vector3; pace: number; /** What to look at once they're there. */ face: Vector3 | null; doing: Doing; hold: (() => Group) | null }

/** One of them, for as long as they're needed. */
export class Someone {
  readonly model: CharacterModel;
  readonly position = new Vector3();
  on = false;
  street!: Street; road!: Road;
  /** How far along the road, metres out from its edge (negative is on it), and which way they're going. */
  i = 0; off = 0; side = 1; way = 1;
  private lane = 0;
  yaw = 0; private speed = 0;
  /** Seconds left standing about, and what for. */
  pause = 0; facing: 'shop' | 'street' | 'friend' = 'street'; friend: Someone | null = null;
  private doing: Doing = 'idle';
  private next = 5;
  private body: RAPIER.RigidBody;
  /** Pushed off their line by the truck, and drifting back to it. */
  private shoved = { x: 0, z: 0 };
  private owed = 0;
  private held: Doing | null = null;
  private dodge = 0;
  private shaded = true;
  private task: Errand | null = null;
  /** While there is one, the street has no say. */
  get errand() { return this.task; }
  set errand(e: Errand | null) { this.task = e; }
  private inHand: Errand['hold'] = null;
  readonly talking = false; readonly indoors = false;
  get tall() { return 1.72 * (this.who.look.height ?? 1) * (this.who.look.child ? 0.74 : 1); }

  constructor(readonly id: string, readonly who: Passer, physics: Physics, private ground: (x: number, z: number, near?: number) => number, private parent: Group) {
    this.model = new CharacterModel(id, who.look); this.model.lead = true; // their nearer body is a simple one already
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    physics.world.createCollider(yielding(RAPIER.ColliderDesc.capsule(HALF, RADIUS)), this.body);
    this.body.setEnabled(false);
  }

  appear(street: Street, road: Road, i: number, role: Role, eye: Vector3) {
    void this.model.sketch();
    this.street = street; this.road = road; this.i = i; this.on = true; this.friend = null; this.dodge = 0;
    this.side = Math.random() < 0.5 ? 1 : -1; this.way = Math.sign(road.nearest(eye.x, eye.z).i - i) || 1; if (Math.random() < 0.25) this.way *= -1; // mostly your way
    const keeper = role === 'keeper';
    this.lane = this.off = keeper ? 0.72 : street.free ? 0.05 - Math.random() * 1.3 : 0.05 - Math.random() * 0.22;
    this.shoved.x = this.shoved.z = 0; this.pause = keeper ? 1e6 : 0; this.facing = 'street'; this.next = 2 + Math.random() * 10;
    this.place(); this.position.y = this.ground(this.position.x, this.position.z);
    this.yaw = this.want();
    this.parent.add(this.model.group);
  }
  /** Turn up at a door, on an errand, and not on any street in particular. */
  stepOut(at: Vector3, yaw: number, errand: Errand, street: Street, road: Road) {
    void this.model.sketch();
    this.street = street; this.road = road; this.on = true; this.friend = null; this.dodge = this.pause = this.speed = 0; this.errand = errand;
    this.position.copy(at); this.yaw = yaw; this.owed = 1;
    this.parent.add(this.model.group);
  }
  /** Back to walking up and down, from wherever that has left them. */
  resume(hold: Errand['hold'] = null) {
    const { i, p } = this.road.nearest(this.position.x, this.position.z), d = this.road.dir(i), across = -d.z * (this.position.x - p.x) + d.x * (this.position.z - p.z);
    this.i = i; this.side = across < 0 ? -1 : 1; this.off = Math.abs(across) - this.road.half; this.errand = null; this.pause = 0; this.next = 8; this.carry(hold);
  }
  private carry(hold: Errand['hold']) { if (hold !== this.inHand) { this.inHand = hold; this.held = null; this.model.hold(hold?.() ?? null); } }
  private run(dt: number, s: Scene, e: Errand) {
    const away = this.position.distanceTo(s.eye), near = away < 34, dx = e.to.x - this.position.x, dz = e.to.z - this.position.z, gap = Math.hypot(dx, dz), there = gap < 0.12;
    if (near !== this.body.isEnabled()) this.body.setEnabled(near);
    this.speed += ((there ? 0 : Math.min(e.pace, gap * 2.5)) - this.speed) * damp(there ? 12 : 6, dt);
    if (!there) { const k = Math.min(1, (this.speed * dt) / gap); this.position.x += dx * k; this.position.z += dz * k; }
    this.position.y += (this.ground(this.position.x, this.position.z, this.position.y) - this.position.y) * damp(14, dt);
    const f = e.face, want = !there && gap > 0.3 ? Math.atan2(dx, dz) : f ? Math.atan2(f.x - this.position.x, f.z - this.position.z) : this.yaw;
    this.yaw += angleDelta(this.yaw, want) * damp(7, dt);
    this.carry(e.hold);
    this.pose(dt, away, near, s.rain > 0.15 && !e.hold, there || (e.hold && this.speed < 0.2) ? e.doing : 'idle', 0);
  }
  leave() { this.errand = null; this.carry(null); this.on = false; this.friend = null; this.model.group.removeFromParent(); this.body.setEnabled(false); }
  private place() { const y = this.position.y; const lo = Math.floor(this.i), t = this.i - lo, d = this.road.dir(lo), e = this.road.dir(lo + 1), a = this.road.at(lo), b = this.road.at(lo + 1), out = this.side * (this.road.half + this.off); this.position.set(a.x + (b.x - a.x) * t - (d.z + (e.z - d.z) * t) * out, y, a.z + (b.z - a.z) * t + (d.x + (e.x - d.x) * t) * out); }
  private want() {
    const d = this.road.dir(Math.round(this.i));
    if (this.pause > 0) { if (this.friend) return Math.atan2(this.friend.position.x - this.position.x, this.friend.position.z - this.position.z); const s = this.facing === 'shop' ? this.side : -this.side; return Math.atan2(-d.z * s, d.x * s); }
    return Math.atan2(d.x * this.way, d.z * this.way);
  }

  /** Round the outside of the truck, however the street would have them go. */
  private sidle(dt: number, s: Scene, pace: number) {
    const o = this.shoved, p = this.position; p.x += o.x; p.z += o.z;
    const out = s.under(p);
    if (out) { const dx = out.x - p.x, dz = out.z - p.z, k = Math.min(1, ((2.5 + pace) * dt) / (Math.hypot(dx, dz) || 1)); o.x += dx * k; o.z += dz * k; p.x += dx * k; p.z += dz * k; }
    else if (o.x || o.z) { // back, unless that is where it still is
      const l = Math.hypot(o.x, o.z), k = Math.min(1, (0.9 * dt) / l), nx = o.x * k, nz = o.z * k;
      p.x -= nx; p.z -= nz; if (s.under(p)) { p.x += nx; p.z += nz; } else if (k === 1) o.x = o.z = 0; else { o.x -= nx; o.z -= nz; }
    }
  }
  update(dt: number, s: Scene, ends: [number, number], others: Someone[]) {
    if (this.errand) { this.run(dt, s, this.errand); return; }
    const away = this.position.distanceTo(s.eye), near = away < 34;
    if (near !== this.body.isEnabled()) this.body.setEnabled(near);
    if (this.shaded !== away < 30) this.model.shadows = this.shaded = away < 30;
    // What they'd have to walk round: you, and anything you've left at the side of the road
    let go = this.pause > 0 ? 0 : this.who.pace * (s.rain > 0.15 ? 1.2 : 1), out = this.lane;
    if (near) {
      const d = this.road.dir(Math.round(this.i)), dodge = (o: Ahead) => {
        const dx = o.x - this.position.x, dz = o.z - this.position.z, ahead = (dx * d.x + dz * d.z) * this.way, across = (-dx * d.z + dz * d.x) * this.side;
        return ahead > -o.r && ahead < 2.6 + o.r && Math.abs(across) < o.r + 0.4 ? across : null;
      };
      if (s.you) { const a = dodge({ x: s.you.x, z: s.you.z, r: 0.35 }); if (a !== null) out = this.off + (a > 0 ? a - 0.95 : a + 0.95); }
      const a = dodge({ x: s.truck.x, z: s.truck.z, r: 1.75 }), v = Math.hypot(s.truckVelocity.x, s.truckVelocity.z);
      if (a !== null && v < 1.5) out = this.off + (a > 0 ? a - 2.1 : a + 2.1);
      // Coming this way at some speed: into the side, and wait
      const dx = this.position.x - s.truck.x, dz = this.position.z - s.truck.z, gap = Math.hypot(dx, dz);
      if (v > 2 && gap < 24) { const on = (dx * s.truckVelocity.x + dz * s.truckVelocity.z) / v, off = Math.abs(dx * s.truckVelocity.z - dz * s.truckVelocity.x) / v; if (on > -1 && on < 5 + v * 1.4 && off < 1.9) { out = 0.62; if (off < 1.5) this.dodge = 1.4; } }
      if ((this.dodge -= dt) > 0) { out = 0.62; go = 0; }
    }
    out = Math.min(0.7, out); if (!this.street.free) out = Math.max(-this.road.half * 0.9, out);
    const step = Math.max(-1.5 * dt, Math.min(1.5 * dt, out - this.off)) * (this.dodge > 0 ? 1.9 : 1); this.off += step;
    this.speed += (go - this.speed) * damp(5, dt);
    this.i += (this.way * this.speed * dt) / this.road.step;
    if (this.i < ends[0] || this.i > ends[1]) { this.i = Math.max(ends[0], Math.min(ends[1], this.i)); this.way *= -1; }
    this.place(); this.sidle(dt, s, Math.hypot(s.truckVelocity.x, s.truckVelocity.z));
    if (away < 60) this.position.y += (this.ground(this.position.x, this.position.z, this.position.y) - this.position.y) * damp(14, dt); else this.position.y = this.ground(this.position.x, this.position.z);

    // A window worth looking in, somebody they know
    if (this.pause > 0) { if ((this.pause -= dt) <= 0) { this.friend = null; this.doing = 'idle'; } }
    if ((this.next -= dt) < 0) {
      this.next = 6 + Math.random() * 14;
      if (this.who.role === 'keeper') this.doing = this.who.doing![Math.floor(Math.random() * this.who.doing!.length)];
      else if (this.pause <= 0) {
        const pal = others.find((o) => o !== this && o.on && o.pause <= 0 && o.who.role !== 'keeper' && o.position.distanceToSquared(this.position) < 6);
        if (pal) { this.pause = pal.pause = 9 + Math.random() * 12; this.friend = pal; pal.friend = this; }
        else if (Math.random() < 0.45) { this.pause = 4 + Math.random() * 7; this.facing = Math.random() < 0.7 ? 'shop' : 'street'; this.doing = this.who.doing && this.facing === 'street' ? this.who.doing[Math.floor(Math.random() * this.who.doing.length)] : 'idle'; }
        else if (Math.random() < 0.12) this.way *= -1;
      }
    }
    this.yaw += angleDelta(this.yaw, this.want() + (go && Math.abs(step) > 0.2 * dt ? Math.max(-0.7, Math.min(0.7, (step / dt) * 0.4)) * -this.side * this.way : 0)) * damp(5, dt);
    const wet = s.rain > 0.15, still = this.pause > 0 && !this.friend, doing: Doing = still && !(wet && this.doing !== 'drink') ? this.doing : 'idle', need = still && ['sweep', 'drink', 'write'].includes(doing) ? doing : null;
    if (need !== this.held && !this.inHand) { this.held = need; this.model.hold(need ? propFor(need) : null); }
    const talks = this.friend && Math.floor(performance.now() / 2900) % 2 === (this.id < this.friend.id ? 0 : 1);
    this.pose(dt, away, near, wet, doing, talks ? 1 : 0);
  }
  private pose(dt: number, away: number, near: boolean, umbrella: boolean, doing: Doing, talking: number) {
    const g = this.model.group; g.position.copy(this.position); g.rotation.y = this.yaw;
    if (near) this.body.setNextKinematicTranslation({ x: this.position.x, y: this.position.y + HALF + RADIUS, z: this.position.z });
    // Far off, a few poses a second are plenty
    this.owed += dt;
    if (this.owed < (away < 28 ? 0 : away < 60 ? 0.03 : 0.07)) return;
    if (away < 40 && !this.model.finished) void this.model.refine();
    this.model.detail(away < CLEAR ? 0 : 20);
    this.model.update(Math.min(0.1, this.owed), { speed: this.speed, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing, talking, umbrella, gaze: 0 });
    this.owed = 0;
  }
}

/** Everybody else. They come and go round the edges of what you can see. */
export class Passersby {
  private cast: Someone[];
  private streets: { street: Street; road: Road; a: number; b: number; mid: Vector3; reach: number }[];
  private wait = 0;
  light = false;
  /** How far Minato has come on. */
  town = 0;

  constructor(terrain: Terrain, physics: Physics, ground: (x: number, z: number, near?: number) => number, private parent: Group) {
    this.cast = Object.entries(CROWD).flatMap(([id, who], i) => [new Someone(id, who, physics, ground, parent), new Someone(`${id}~1`, { ...who, look: { ...who.look, height: (who.look.height ?? 1) * (i % 2 ? 1.035 : 0.965) } }, physics, ground, parent)]);
    this.streets = STREETS.map((street) => { const road = terrain.road(street.road), [a, b] = road.between(street.from, street.to); const mid = road.at(Math.round((a + b) / 2)).clone(); return { street, road, a: Math.min(a, b), b: Math.max(a, b), mid, reach: Math.abs(b - a) / 2 }; });
  }
  get out() { return this.cast.filter((p) => p.on); }
  get group() { return this.parent; }

  /** Somebody comes out of a door, if there's anybody spare. */
  callOut(at: Vector3, yaw: number, errand: Errand, road: Road, hour: number, pick: number): Someone | null {
    const free = this.cast.filter((p) => !p.on && p.who.role !== 'visitor' && (p.who.role !== 'pupil' || (hour > 14 && hour < 20))); if (!free.length) return null;
    const p = free[Math.floor(pick * free.length)];
    p.stepOut(at, yaw, errand, INDOORS, road);
    return p;
  }

  /** Fill the streets at once, for when you've only just got here. */
  jump(s: Scene) { for (const p of this.cast) if (p.on) p.leave(); for (let k = 0; k < 90; k++) this.fill(s, true); }

  update(dt: number, s: Scene) {
    if ((this.wait -= dt) < 0) { this.wait = 0.35; this.fill(s, false); }
    for (const p of this.cast) if (p.on) { const q = this.streets.find((r) => r.street === p.street); p.update(dt, s, q ? [q.a, q.b] : [0, 0], this.cast); }
  }

  private seen(x: number, z: number, s: Scene) { const dx = x - s.eye.x, dz = z - s.eye.z, d = Math.hypot(dx, dz); return dx * s.look.x + dz * s.look.z > d * 0.35; }

  private fill(s: Scene, sudden: boolean) {
    for (const p of this.cast) {
      if (!p.on || p.errand) continue;
      const d = p.position.distanceTo(s.eye), seen = this.seen(p.position.x, p.position.z, s);
      if (d > GO || (!seen && d > 74) || (!seen && d > 60 && ![p.who.role, ...(p.who.also ?? [])].some((r) => about(r, s.hour))) || (this.light && !seen && d > 40)) p.leave();
    }
    const busy = this.out, room = (this.light ? 9 : 24) - busy.length; if (room <= 0) return;
    const quiet = (0.25 + 0.75 * smoothstep(5.5, 9, s.hour) * smoothstep(23, 19, s.hour)) * (1 - 0.45 * Math.min(1, s.rain * 2));
    const close = this.streets.filter((r) => Math.hypot(r.mid.x - s.eye.x, r.mid.z - s.eye.z) < r.reach + GO); if (!close.length) return;
    const mine = close.find((r) => { const hit = r.road.within(s.eye.x, s.eye.z, 12); return hit && hit.i > r.a - 30 && hit.i < r.b + 30; });
    const q = mine && Math.random() < 0.55 ? mine : close[Math.floor(Math.random() * close.length)], here = q.road.nearest(s.eye.x, s.eye.z).i, i = Math.max(q.a, Math.min(q.b, Math.random() < 0.6 ? here + (Math.random() - 0.5) * 210 : q.a + Math.random() * (q.b - q.a))), at = q.road.at(Math.round(i)), d = Math.hypot(at.x - s.eye.x, at.z - s.eye.z);
    if (d > GO - 12 || busy.filter((p) => p.street === q.street).length >= Math.ceil((q.street.most + (q.street.minato ? this.town : 0)) * quiet)) return;
    if (!sudden && d < (this.seen(at.x, at.z, s) ? COME : BEHIND)) return;
    if (sudden && d < 7) return;
    const role = q.street.who[Math.floor(Math.random() * q.street.who.length)]; if (!about(role, s.hour)) return;
    const free = this.cast.filter((p) => !p.on && (p.who.role === role || p.who.also?.includes(role))); if (!free.length) return;
    free[Math.floor(Math.random() * free.length)].appear(q.street, q.road, i, role, s.eye);
  }
}
