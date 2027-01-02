import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Scene } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { CARGO } from '../cargo/CrateModels';
import { angleDelta, clamp, damp, lerp } from '../core/math';
import { mergeByMaterial } from '../core/merge';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Spot, Spots } from '../interaction/Spots';
import type { Player } from '../player/Player';
import { HIP } from '../player/rig';
import { BIKE, BikeModel } from '../vehicle/BikeModel';
import type { Knockable } from '../vehicle/shunt';
import { helmet } from '../vehicle/Rider';
import type { Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import type { Lamp } from '../world/Kit';
import { mudAt } from '../world/mud';
import type { Surface, Terrain } from '../world/Terrain';
import type { State } from './State';

/** Everything you'd want to tweak about how it rides. Metres and seconds. */
export const RIDING = {
  pull: 4.7, brake: 7.5, reverse: 1.5,
  /** The tightest it turns, as one over the radius, and how hard it can lean into a bend. */
  lock: 0.5, lean: 6.6,
  /** As fast as it will go on each. The truck is quicker on a road, and nothing like as quick off it. */
  top: { paved: 17, gravel: 15, grass: 12, sand: 8.5, mud: 5 } satisfies Record<Surface, number>,
  gears: [5, 9, 13, 18],
  /** The deepest water it'll go through. */
  ford: 0.3,
};
/** What goes on the rack: the longest and the shortest it can be across the top, how tall, and how heavy. */
const RACK = { long: 0.7, short: 0.56, tall: 0.5, mass: 15 };
/** Where it stands in the back of the truck: to one side, so that there's room for something else. */
export const STOWED = new Vector3(0.34, TRUCK.bed.floor, -0.59);
/** How far behind the truck the plank starts. */
const FOOT = -3.05;
const [FZ, RZ] = BIKE.axles, BASE = FZ - RZ;
const UP = new Vector3(0, 1, 0), DOWN = { x: 0, y: -1, z: 0 };
const A = new Vector3(), B = new Vector3(), Q = new Quaternion();

interface Saved { at: number[]; on?: 'truck' | 'me' }

/** A board with cleats across it, one metre long, for going up into the back of the truck. */
function plank() {
  const g = new Group(), wood = new MeshStandardMaterial({ color: '#a98a5f', roughness: 0.9 }), dark = new MeshStandardMaterial({ color: '#7b6244', roughness: 0.95 });
  const add = (geo: BoxGeometry, m: MeshStandardMaterial, x: number, y: number, z: number) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
  for (const k of [-1, 1]) add(new BoxGeometry(0.135, 0.034, 1), wood, k * 0.07, -0.017, 0.5);
  for (let i = 0; i < 6; i++) add(new BoxGeometry(0.28, 0.014, 0.022), dark, 0, 0.004, 0.08 + i * 0.168);
  mergeByMaterial(g); g.visible = false; return g;
}
/** Two elastic cords, over the top of whatever's on the rack and hooked underneath. */
function cords(half: { x: number; y: number; z: number }) {
  const g = new Group(), m = new MeshStandardMaterial({ color: '#2b2d2f', roughness: 0.8 }), add = (w: number, h: number, x: number, y: number, z: number) => { const o = new Mesh(new BoxGeometry(w, h, 0.016), m); o.position.set(x, y, z); g.add(o); };
  for (const z of [-half.z * 0.45, half.z * 0.45]) { add(half.x * 2 + 0.012, 0.007, 0, half.y + 0.003, z); for (const k of [1, -1]) add(0.007, half.y * 2 + 0.02, k * (half.x + 0.003), -0.008, z); }
  mergeByMaterial(g); return g;
}
/** Ratchet straps, from the bars down to the corners of the bed. In the bike's own frame. */
function straps() {
  const g = new Group(), m = new MeshStandardMaterial({ color: '#d9822b', roughness: 0.85 }), metal = new MeshStandardMaterial({ color: '#9da1a2', roughness: 0.4, metalness: 0.7 });
  const tie = (a: Vector3, b: Vector3) => {
    const d = b.clone().sub(a), q = new Quaternion().setFromUnitVectors(UP, d.clone().normalize()), put = (o: Mesh, t: number) => { o.position.copy(a).addScaledVector(d, t); o.quaternion.copy(q); g.add(o); };
    put(new Mesh(new BoxGeometry(0.026, d.length(), 0.003), m), 0.5); put(new Mesh(new BoxGeometry(0.036, 0.1, 0.022), metal), 0.66); put(new Mesh(new CylinderGeometry(0.007, 0.007, 0.03, 6), metal), 0.99);
  };
  const { bed } = TRUCK, left = bed.halfWidth - 0.03 - STOWED.x, right = -bed.halfWidth + 0.03 - STOWED.x, y = 0.03;
  tie(new Vector3(0.13, 0.97, 0.22), new Vector3(left, y, 0.88)); tie(new Vector3(-0.13, 0.97, 0.22), new Vector3(right, y, 0.88)); tie(new Vector3(0.15, 0.73, -0.82), new Vector3(left, y, -0.96)); tie(new Vector3(-0.15, 0.73, -0.82), new Vector3(right, y, -0.96));
  mergeByMaterial(g); g.visible = false; return g;
}

/**
 * Nagi's old farm bike, yours once you've won the mud race. It goes where the truck can't, and it goes in the back of
 * the truck. Nothing pushes it about: it feels its way over the ground with two wheels, and stops at anything solid.
 */
export class Bike {
  riding = false;
  /** In the back of the truck. */
  aboard = false;
  /** On the ground between the wheels, and which way it points. */
  readonly at = new Vector3(); yaw = 0; speed = 0;
  /** For the sound of it: how fast the engine's turning and how hard it's working, both 0 to 1. */
  revs = 0; load = 0; gear = 0;
  grounded = true; surface: Surface = 'grass';
  /** Tied to the rack. */
  parcel: CargoItem | null = null;
  readonly lamp: Lamp = { at: new Vector3(), power: 0.75, always: true };
  private model: BikeModel | null = null; private lid: Group | null = null; private cord: Group | null = null; private tied: Group | null = null; private plank = plank();
  private pitch = 0; private lean = 0; private turn = 0; private rise = 0; private shownY = 0; private wheels = [0, 0];
  private climb: { t: number; from: Vector3; yaw: number; foot: number; shut: boolean } | null = null;
  private body: RAPIER.RigidBody; private box = new RAPIER.Cuboid(0.2, 0.27, 0.84); private bed = new RAPIER.Cuboid(0.26, 0.36, 0.9);
  private hands = [new Vector3(), new Vector3()]; private told = 0;
  /** Seconds of trying and getting nowhere. */
  stuck = 0;
  private seat: Spot; private tail: Spot;
  /** Everybody else on the road. */
  cars: () => Iterable<Knockable> = () => [];
  onGetOn: () => void = () => {};
  onTakeDown: () => void = () => {};
  /** It's at the top of the plank. */
  onStowed: () => void = () => {};
  onBump: (speed: number) => void = () => {};
  onLand: (speed: number) => void = () => {};
  onNote: (text: string) => void = () => {};
  onSound: (what: 'tail' | 'tie' | 'start') => void = () => {};

  constructor(private state: State, private scene: Scene, spots: Spots, private physics: Physics, private terrain: Terrain, private player: Player, private truck: Truck, private cargo: Cargo) {
    scene.add(this.plank);
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()); this.body.setEnabled(false);
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.16, 0.42, 0.84).setTranslation(0, 0.5, 0).setCollisionGroups(groups(Layer.Folk, ALL)).setSolverGroups(groups(Layer.Folk, ALL)), this.body);
    this.seat = spots.add({ x: 0, z: 0, y: 0, r: 1.75, seat: true, prompt: () => (this.mine && !this.riding && !this.aboard && !player.carrying ? 'Ride the bike' : null), use: () => this.onGetOn() });
    this.tail = spots.add({ x: 0, z: 0, y: 0, r: 1.5, prompt: () => (this.aboard && !player.carrying && truck.upright > 0.9 && Math.abs(truck.speed) < 0.3 ? 'Take the bike down' : null), use: () => this.onTakeDown() });
  }
  get mine() { return !!this.state.s.bike; }
  /** Going up the plank by itself. */
  get busy() { return !!this.climb; }
  get group() { return this.model?.group ?? null; }

  // ---- having one ----------------------------------------------------------------------

  /** Yours, and stood near here, wherever there's room. */
  leave(x: number, z: number, yaw: number) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const [a, b] of [[2.1, 0], [-2.1, 0], [2.1, -2.2], [-2.1, -2.2], [0, -3.8], [3, 1.5], [-3, 1.5], [0, 4.2], [4.2, 0], [-4.2, 0], [0, -5.5]]) { const p = new Vector3(x + c * a + s * b, 0, z - s * a + c * b), y = this.terrain.groundAt(p.x, p.z); p.y = this.ground(p.x, p.z, y + 0.5); if (Math.abs(p.y - this.terrain.groundAt(x, z)) < 0.5 && this.terrain.surfaceAt(p.x, p.z) !== 'mud' && !this.hits(p, yaw)) { this.give(p.x, p.z, yaw); return; } }
    this.give(x + c * 2.1, z - s * 2.1, yaw);
  }
  /** Yours now, and stood here. */
  give(x: number, z: number, yaw: number) { this.state.s.bike = { at: [x, this.ground(x, z, this.terrain.groundAt(x, z) + 0.5), z, yaw] }; this.restore(); }
  restore() {
    const s = this.state.s.bike as Saved | undefined; this.climb = null; this.plank.visible = false; this.riding = false; this.speed = this.lean = this.turn = this.pitch = this.rise = 0; this.untie(); this.leaveTruck();
    this.bare();
    if (!s) { this.body.setEnabled(false); this.group?.removeFromParent(); return; }
    const [x, y, z, yaw] = s.at; this.at.set(x, Math.max(y, this.terrain.groundAt(x, z, y + 1)), z); this.yaw = yaw; this.shownY = this.at.y; this.build();
    for (const i of this.cargo.items) if (i.racked) { i.racked = false; if (!this.parcel) this.tie(i); }
    if (s.on === 'truck') this.stow(); else this.park();
  }
  /** Was being ridden when the game was put away. */
  get out() { return (this.state.s.bike as Saved | undefined)?.on === 'me'; }
  note() { if (!this.mine) return; const { at, yaw } = this; this.state.s.bike = { at: [at.x, at.y, at.z, yaw].map((n) => Math.round(n * 1000) / 1000), ...(this.aboard ? { on: 'truck' as const } : this.riding ? { on: 'me' as const } : {}) }; }
  private build() {
    if (!this.model) { this.model = new BikeModel(); this.model.group.rotation.order = 'YXZ'; this.tied = straps(); this.model.group.add(this.tied); }
    if (!this.model.group.parent) this.scene.add(this.model.group);
  }

  // ---- on and off ----------------------------------------------------------------------

  mount() {
    this.riding = true; this.body.setEnabled(false); this.model!.parked(false); this.speed = 0; this.turn = this.rise = this.stuck = 0; this.grounded = true; this.player.setActive(false); this.onSound('start');
    if (!this.lid) { this.lid = helmet(0); this.player.model.wear(this.lid); } this.lid.visible = true; this.player.model.tuck(true); this.note();
  }
  private bare() { if (!this.lid) return; this.lid.visible = false; this.player.model.tuck(false); }
  /** Left where it is, with you gone off somewhere else. */
  abandon() { if (!this.riding) return; this.riding = false; this.climb = null; this.plank.visible = false; this.bare(); this.park(); this.note(); }
  /** Off to whichever side has room. */
  dismount() {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), y = this.at.y; let to: Vector3 | null = null;
    for (const [x, z] of [[0.72, -0.1], [-0.72, -0.1], [0.8, -0.9], [-0.8, -0.9], [0, -1.5], [0, 1.5]]) { const p = new Vector3(this.at.x + c * x + s * z, y, this.at.z - s * x + c * z), h = this.ground(p.x, p.z, y + 0.6); if (Math.abs(h - y) > 0.7 || h < -0.5) continue; p.y = h + 0.03; if (this.player.fits(p)) { to = p; break; } }
    this.letGo(to ?? new Vector3(this.at.x + c * 0.72, y + 0.05, this.at.z - s * 0.72)); this.park();
  }
  private letGo(to: Vector3, yaw = this.yaw) { this.riding = false; this.speed = 0; this.bare(); this.player.setActive(true); this.player.teleport(to, yaw); this.note(); }
  private park() {
    this.aboard = false; this.speed = this.revs = this.load = 0; this.model!.parked(true); this.model!.steer(0.38); this.lean = -0.13; this.settle(1); this.draw();
    this.body.setTranslation(this.at, true); this.body.setRotation(Q.setFromAxisAngle(UP, this.yaw), true); this.body.setEnabled(true); Object.assign(this.seat, { x: this.at.x, y: this.at.y, z: this.at.z });
  }
  /** Not coming on the boat. */
  ashore() { this.recover(); this.park(); this.note(); }
  /** Back to the nearest bit of road. */
  recover() {
    let best = Infinity, road = this.terrain.roads[0], i = 0;
    for (const r of this.terrain.roads) { if (r.def.kind === 'steps') continue; const q = r.nearest(this.at.x, this.at.z), d = Math.hypot(q.p.x - this.at.x, q.p.z - this.at.z) + Math.abs(q.p.y - this.at.y); if (d < best) { best = d; road = r; i = q.i; } }
    i = clamp(i, Math.min(3, road.count >> 1), Math.max(road.count - 4, road.count >> 1)); const d = road.dir(i), on = d.x * Math.sin(this.yaw) + d.z * Math.cos(this.yaw) < 0 ? -1 : 1, p = road.side(i, road.half > 2.4 ? -on * road.half * 0.45 : 0);
    this.at.copy(p); this.at.y = this.ground(p.x, p.z, p.y + 0.6); this.yaw = Math.atan2(d.x * on, d.z * on); this.speed = this.turn = this.lean = this.rise = 0; this.grounded = true; this.stuck = 0; this.settle(1);
  }

  // ---- the rack ------------------------------------------------------------------------

  /** Close enough behind it to reach the rack, with something in your arms. What it would say, and whether it'll go on. */
  offer(): { prompt: string; off?: boolean } | null {
    const i = this.cargo.held; if (!i || !this.mine || this.riding || this.parcel || !this.model) return null;
    A.set(0, BIKE.rack.y, BIKE.rack.z).applyMatrix4(this.model.group.matrixWorld); const p = this.player.position, reach = Math.hypot(A.x - p.x, A.z - p.z), fwd = this.player.forward(B); if (reach > 1.25 || Math.abs(A.y - 0.8 - p.y) > 1 || (A.x - p.x) * fwd.x + (A.z - p.z) * fwd.z < 0.2 * reach) return null;
    const { half } = i, { mass } = CARGO[i.kind]; if (mass > RACK.mass) return { prompt: 'Too heavy for the bike', off: true };
    return Math.max(half.x, half.z) * 2 > RACK.long || Math.min(half.x, half.z) * 2 > RACK.short || half.y * 2 > RACK.tall ? { prompt: 'Too big for the bike', off: true } : { prompt: 'Tie it on the bike' };
  }
  strap() { const i = this.cargo.held; const on = this.offer(); if (!i || !on || on.off) return; this.cargo.release(i); this.tie(i); this.onSound('tie'); }
  private tie(i: CargoItem) { this.parcel = i; i.racked = true; this.cargo.stiffen(i, true); const t = i.half.z > i.half.x; this.cord = cords({ x: t ? i.half.z : i.half.x, y: i.half.y, z: t ? i.half.x : i.half.z }); this.model!.group.add(this.cord); this.cord.position.copy(this.rest(i)); this.follow(); }
  private untie() { const i = this.parcel; this.parcel = null; this.cord?.removeFromParent(); this.cord = null; if (i?.racked && this.cargo.items.includes(i)) { i.racked = false; this.cargo.stiffen(i, false); } }
  private rest(i: CargoItem) { return A.set(0, BIKE.rack.y + 0.014 + i.half.y, BIKE.rack.z - 0.02); }
  private follow() {
    const i = this.parcel; if (!i || !this.model) return; if (this.cargo.held === i || !this.cargo.items.includes(i) || i.spent) { this.untie(); return; }
    const g = this.model.group; g.updateWorldMatrix(true, false); this.cargo.carry(i, this.rest(i).applyMatrix4(g.matrixWorld), g.getWorldQuaternion(Q).multiply(new Quaternion().setFromAxisAngle(UP, i.half.z > i.half.x ? Math.PI / 2 : 0)));
  }

  // ---- in the back of the truck --------------------------------------------------------

  /** Just behind the truck, and near enough stopped. */
  get loadable() { if (!this.riding || this.climb || Math.abs(this.speed) > 2.5 || Math.abs(this.truck.speed) > 0.3) return false; const l = this.truck.toLocal(this.at, A); return l.z < TRUCK.bed.rear + 0.2 && l.z > -5.4 && Math.abs(l.x) < 2.2 && Math.abs(l.y) < 1.2; }
  /** What's stopping it going on. */
  get refused(): string | null {
    const t = this.truck, why = t.noBike; if (why) return why; if (t.upright < 0.94) return 'The truck\'s on too much of a slope to get the bike on';
    const at = t.toWorld(A.set(STOWED.x, STOWED.y + 0.46, STOWED.z), new Vector3());
    return this.physics.world.intersectionWithShape(at, t.rotation(), this.bed, undefined, groups(ALL, Layer.Cargo), undefined, undefined, (c) => c.parent()?.handle !== this.parcel?.body.handle) ? 'There isn\'t room. The bike needs the whole left side of the bed' : null;
  }
  /** Up the plank. The tailgate comes down if it wasn't already. */
  ramp() {
    const t = this.truck, shut = !t.gates.tail; if (shut) { t.setGate('tail', true); this.onSound('tail'); }
    const f = t.toWorld(new Vector3(STOWED.x, 0, FOOT)); f.y = this.ground(f.x, f.z, t.body.translation().y + 0.9); this.climb = { t: 0, from: t.toLocal(this.at, new Vector3()), yaw: angleDelta(t.yaw, this.yaw), foot: t.toLocal(f).y, shut }; this.speed = 0;
  }
  private up(dt: number) {
    const c = this.climb!, t = this.truck, { floor, rear } = TRUCK.bed; c.t += dt; const go = (a: number, b: number) => { const k = clamp((c.t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    // Line up first, give the tailgate time to drop, and then up in one go
    const line = go(0, 0.75), ride = go(0.95, 2.7), lip = rear - 0.02, foot = c.foot, height = (z: number) => (z >= lip ? floor : z <= FOOT ? foot : foot + ((z - FOOT) / (lip - FOOT)) * (floor - foot));
    const x = lerp(c.from.x, STOWED.x, line), start = FOOT - FZ - 0.14, z = lerp(lerp(c.from.z, start, line), STOWED.z, ride), hf = height(z + FZ), hr = height(z + RZ), yaw = c.yaw * (1 - line), before = A.copy(this.at).x + this.at.z;
    this.truck.toWorld(A.set(x, lerp(c.from.y, (hf + hr) / 2, line), z), this.at); this.yaw = t.yaw + yaw; this.pitch = lerp(this.pitch, -Math.atan2(hf - hr, BASE), 0.4); this.lean = lerp(this.lean, 0, 0.2); this.turn = 0; this.shownY = this.at.y; this.speed = Math.abs(this.at.x + this.at.z - before) / Math.max(dt, 1e-3) > 0.2 ? 1.4 : 0; this.model!.roll(this.speed * dt); this.revs = 0.35 + ride * (1 - ride) * 1.6; this.load = ride > 0 && ride < 1 ? 0.8 : 0.1;
    const a = t.toWorld(A.set(STOWED.x, foot, FOOT)).clone(), b = t.toWorld(A.set(STOWED.x, floor + 0.01, lip)); this.plank.visible = c.t > 0.55; this.plank.position.copy(a); this.plank.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), b.clone().sub(a).normalize()); this.plank.scale.set(1, 1, a.distanceTo(b));
    if (c.t > 2.95) { c.t = 2.95; this.onStowed(); }
  }
  /** Strapped down, with you back on the ground beside it. */
  finish() {
    const t = this.truck, shut = !!this.climb?.shut; this.climb = null; this.plank.visible = false; this.stow(); if (shut) t.setGate('tail', false);
    for (const [x, z] of [[1.3, -1.5], [-1.3, -1.5], [0, -2.5], [1.3, 0], [-1.3, 0]]) { const p = t.toWorld(new Vector3(x, 1, z)); p.y = this.ground(p.x, p.z, p.y) + 0.03; if (this.player.fits(p) || z === 0) { this.letGo(p, t.yaw + (x > 0 ? -1 : 1) * Math.PI * 0.5); break; } }
    this.onSound('tie');
  }
  private stow() {
    this.riding = false; this.aboard = true; this.body.setEnabled(false); this.truck.setBike(this.model!.group); this.model!.group.position.copy(STOWED); this.model!.group.rotation.set(0, 0, 0); this.model!.parked(false); this.model!.steer(0); this.tied!.visible = true; this.speed = 0;
    this.truck.toWorld(STOWED, this.at); this.yaw = this.truck.yaw; this.note();
  }
  private leaveTruck() { if (!this.aboard) return; this.aboard = false; this.truck.setBike(null); this.tied!.visible = false; this.scene.add(this.model!.group); }
  /** Down on the ground again, clear of the truck. With you on it, if you're there to ride it. */
  unload(ride: boolean) {
    const t = this.truck; this.leaveTruck(); this.pitch = this.lean = this.turn = 0;
    const spots = [[0, -3.3, Math.PI], [0, -4.2, Math.PI], [1.9, -0.8, 0], [-1.9, -0.8, 0], [1.9, 1.5, 0], [0, 3.6, 0]];
    for (const [i, [x, z, turn]] of spots.entries()) { const p = t.toWorld(new Vector3(x, 0.4, z)); p.y = this.ground(p.x, p.z, p.y + 0.8); if (i < spots.length - 1 && (Math.abs(p.y - t.body.translation().y) > 1 || this.hits(p, t.yaw + turn))) continue; this.at.copy(p); this.yaw = t.yaw + turn; break; }
    this.settle(1); if (ride) { this.mount(); this.draw(); } else { this.park(); this.note(); }
  }
  private hits(p: Vector3, yaw: number) { return !!this.physics.world.intersectionWithShape({ x: p.x, y: p.y + 0.72, z: p.z }, Q.setFromAxisAngle(UP, yaw), this.box, undefined, groups(ALL, Layer.Static | Layer.Thin | Layer.Truck | Layer.Folk)); }

  // ---- riding --------------------------------------------------------------------------

  /** The first solid thing under a point that isn't much above `near`. */
  private ground(x: number, z: number, near: number) {
    const hit = this.physics.world.castRay(new RAPIER.Ray({ x, y: near, z }, DOWN), 4.5, true, undefined, groups(ALL, Layer.Static)); return hit ? near - hit.timeOfImpact : this.terrain.groundAt(x, z, near);
  }
  /** Both wheels on the ground, or `k` of the way there. */
  private settle(k: number) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), y = this.at.y + 0.75, hf = this.ground(this.at.x + s * FZ, this.at.z + c * FZ, y + Math.max(0, -Math.sin(this.pitch) * FZ)), hr = this.ground(this.at.x + s * RZ, this.at.z + c * RZ, y + Math.max(0, Math.sin(this.pitch) * FZ));
    this.wheels[0] = hf; this.wheels[1] = hr; this.pitch = lerp(this.pitch, -Math.atan2(hf - hr, BASE), k); if (k === 1) { this.at.y = this.shownY = (hf + hr) / 2; } return (hf + hr) / 2;
  }
  /** Something solid in the way of going this far, and which way it pushes back. */
  private wall(dx: number, dz: number, far: number) {
    Q.setFromAxisAngle(UP, this.yaw).multiply(new Quaternion().setFromAxisAngle(A.set(1, 0, 0), this.pitch));
    const hit = this.physics.world.castShape({ x: this.at.x, y: this.at.y + 0.74, z: this.at.z }, Q, { x: dx, y: 0, z: dz }, this.box, 0.015, far, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(ALL, Layer.Static | Layer.Thin | Layer.Truck | Layer.Folk | Layer.Cargo));
    if (!hit || Math.abs(hit.normal1.y) > 0.6) return null; const n = B.set(hit.normal1.x, 0, hit.normal1.z).normalize(); if (n.x * dx + n.z * dz > 0) n.negate(); return { n, t: Math.max(0, hit.time_of_impact) };
  }

  /** Pushed clear of anything else on the road. It weighs next to nothing, so it's always the one to give way. */
  private share() {
    for (const c of this.cars()) {
      const dx = this.at.x - c.position.x, dz = this.at.z - c.position.z; if (Math.abs(c.position.y - this.at.y) > 2 || Math.hypot(dx, dz) > 10) continue;
      const yaw = c.yaw + c.shunt.turn, s = Math.sin(yaw), k = Math.cos(yaw), w = c.size.W / 2 + 0.26, l = c.size.L / 2 + 0.22;
      for (const q of [0.68, 0, -0.68]) {
        const x = this.at.x + Math.sin(this.yaw) * q - c.position.x, z = this.at.z + Math.cos(this.yaw) * q - c.position.z, side = x * k - z * s, along = x * s + z * k, ow = w - Math.abs(side), ol = l - Math.abs(along); if (ow <= 0 || ol <= 0) continue;
        const sx = ow < ol ? k * Math.sign(side) : s * Math.sign(along), sz = ow < ol ? -s * Math.sign(side) : k * Math.sign(along), deep = Math.min(ow, ol), head = -(Math.sin(this.yaw) * sx + Math.cos(this.yaw) * sz) * Math.sign(this.speed), hard = Math.abs(this.speed) * Math.max(0, head);
        this.at.x += sx * deep; this.at.z += sz * deep; if (hard > 1.5) this.onBump(hard); if (head > 0) this.speed *= 1 - head * 0.9; c.dazed = Math.max(c.dazed, 1.2); break;
      }
    }
  }

  private ride(dt: number, x: number, y: number, hold: boolean) {
    const R = RIDING, { terrain } = this, v0 = this.speed, abs = Math.abs(v0); this.surface = terrain.surfaceAt(this.at.x, this.at.z, this.at.y + 0.3);
    const soft = this.surface === 'gravel' && terrain.unmade(this.at.x, this.at.z) ? mudAt(this.at.x, this.at.z) : 0, top = R.top[this.surface] * (1 - soft * 0.25), slope = -Math.sin(this.pitch); let a = 0;
    if (this.grounded) {
      if (hold) a = -Math.sign(v0) * R.brake; else if (y > 0) a = v0 < -0.1 ? R.brake : v0 > top ? -2.2 : R.pull * y * (1 - (v0 / top) ** 2 * 0.92); else if (y < 0) a = v0 > 0.2 ? R.brake * y : v0 > -R.reverse ? 2.2 * y : 0; else a = -Math.sign(v0) * (0.7 + abs * 0.08);
      if (abs > 0.3 || y) a -= 9.81 * slope * 0.42;
    }
    let v = v0 + a * dt; if ((!y || hold) && (v * v0 < 0 || Math.abs(v) < 0.12)) v = 0;
    const want = -x * Math.min(R.lock, R.lean / Math.max(1, abs * abs)); this.turn = lerp(this.turn, want, damp(this.grounded ? 7 : 1, dt)); this.yaw += v * this.turn * dt;
    const steps = Math.max(1, Math.ceil((Math.abs(v) * dt) / 0.2));
    for (let i = 0; i < steps; i++) {
      const s = Math.sin(this.yaw) * Math.sign(v), c = Math.cos(this.yaw) * Math.sign(v), far = (Math.abs(v) * dt) / steps; if (!far) break; const hit = this.wall(s, c, far + 0.03); let dx = s * far, dz = c * far;
      if (hit) { // along it, if it's only a glance
        const { n, t } = hit, head = -(n.x * s + n.z * c), on = Math.max(0, Math.min(far, t - 0.01)), rest = far - on; dx = s * on + (s + n.x * head) * rest * 0.8; dz = c * on + (c + n.z * head) * rest * 0.8; if (this.wall(dx / far, dz / far, Math.hypot(dx, dz))) { dx = s * on; dz = c * on; }
        if (head > 0.25 && Math.abs(v) > 2) this.onBump(Math.abs(v) * head); v *= head > 0.55 ? -0.12 : 1 - head * 0.5; this.yaw += clamp(angleDelta(this.yaw, Math.atan2(s + n.x * head, c + n.z * head)), -1, 1) * Math.min(0.5, Math.abs(v) * 0.05) * (v0 > 0 ? 1 : 0);
      }
      const px = this.at.x, pz = this.at.z; this.at.x += dx; this.at.z += dz; const was = this.pitch, h = this.settle(1 - (1 - damp(16, dt)) ** (1 / steps)), steep = ((this.wheels[0] - this.wheels[1]) / BASE) * Math.sign(v || 1);
      const wet = Math.min(...this.wheels) < -R.ford; if (wet || (steep > 1.05 && h > this.at.y)) { this.at.x = px; this.at.z = pz; this.pitch = was; if (wet && this.told <= 0) { this.told = 20; this.onNote('That\'s too deep for the bike'); } if (Math.abs(v) > 2.5) this.onBump(Math.abs(v) * 0.6); v *= -0.1; this.settle(0); break; }
    }
    this.stuck = Math.abs(v) > 1 ? 0 : y && !hold && Math.abs(v) < 0.5 ? Math.min(6, this.stuck + dt) : Math.max(0, this.stuck - dt); this.speed = v; this.share(); const floor = (this.wheels[0] + this.wheels[1]) / 2, fall = this.rise - 9.81 * dt;
    if (this.at.y + fall * dt > floor + (this.grounded ? 0.045 : 0.005) && (!this.grounded || abs > 5 || this.at.y > floor + 0.4)) { this.grounded = false; this.rise = fall; this.at.y += fall * dt; }
    else { if (!this.grounded && this.rise < -2) this.onLand(-this.rise); const up = clamp((floor - this.at.y) / dt, -9, 5); this.rise = this.grounded ? lerp(this.rise, up, damp(14, dt)) : 0; this.grounded = true; this.at.y = floor; }
    this.shownY = Math.abs(this.shownY - this.at.y) > 0.6 ? this.at.y : lerp(this.shownY, this.at.y, damp(26, dt));
    this.lean = lerp(this.lean, clamp(-Math.atan((v * v * this.turn) / 9.81) * 1.05, -0.62, 0.62) + (abs < 1 && !y ? -0.03 : 0), damp(8, dt)); this.model!.roll(v * dt);
    const g = R.gears.findIndex((q) => abs < q * (this.gear && abs > R.gears[this.gear - 1] * 0.8 ? 1 : 0.97)); this.gear = g < 0 ? R.gears.length - 1 : g; const lo = this.gear ? R.gears[this.gear - 1] * 0.55 : 0; this.revs = lerp(this.revs, 0.16 + 0.8 * clamp((abs - lo) / (R.gears[this.gear] - lo), 0, 1) + (y > 0 && abs < 1 ? 0.2 : 0), damp(9, dt)); this.load = lerp(this.load, y > 0 ? y : 0, damp(8, dt));
  }

  private draw() {
    const g = this.model!.group, rough = this.riding && this.grounded && this.surface !== 'paved' ? Math.min(1, Math.abs(this.speed) / 9) : 0;
    g.position.set(this.at.x, this.shownY + this.player.raise(this.at.x, this.at.z) + Math.abs(Math.sin((this.at.x + this.at.z) * 2.1)) * 0.012 * rough, this.at.z); g.rotation.set(this.pitch + Math.sin((this.at.x - this.at.z) * 1.7) * 0.008 * rough, this.yaw, this.lean); g.updateMatrixWorld(true);
  }
  private pose(dt: number) {
    const g = this.model!.group, me = this.player.model, tall = me.look.height ?? 1; this.player.yaw = this.yaw; this.player.position.copy(g.position);
    this.hands.forEach((h, i) => this.model!.grip(i, h)); me.group.position.copy(g.localToWorld(A.set(0, BIKE.seat.y + 0.055 - (HIP - 0.085) * tall, BIKE.seat.z))); me.group.quaternion.copy(g.quaternion);
    me.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: true, astride: 1, steer: this.turn, hold: { at: this.hands, sure: 1 } });
  }

  update(dt: number, c: { x: number; y: number; hold: boolean; dark: number }, eye: Vector3) {
    if (!this.mine || !this.model) return; this.told -= dt;
    const m = this.model, away = this.aboard ? this.truck.model.group.position.distanceTo(eye) : this.at.distanceTo(eye); m.away(away); m.group.visible = away < 380;
    // Picked up and put somewhere else altogether, by a cut or a nap
    if (this.riding && !this.player.away) this.abandon();
    if (this.riding) {
      if (this.climb) this.up(dt); else this.ride(dt, c.x, c.y, c.hold); m.steer(clamp(Math.atan(this.turn * BASE), -0.6, 0.6)); this.draw(); this.pose(dt);
    } else if (this.aboard) { const t = this.truck, p = t.toWorld(A.set(0, 0, TRUCK.bed.rear - 0.85)); this.at.copy(t.toWorld(B.copy(STOWED))); this.yaw = t.yaw; Object.assign(this.tail, { x: p.x, y: p.y, z: p.z }); }
    this.follow(); const lit = this.riding && c.dark > 0.24; m.lit(lit);
    this.lamp.at.set(this.at.x + Math.sin(this.yaw) * 4.2, this.at.y + 1, this.at.z + Math.cos(this.yaw) * 4.2);
  }
}
