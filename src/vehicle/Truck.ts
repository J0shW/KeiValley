import { Quaternion, Vector3, type Group } from 'three';
import { clamp, damp, lerp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER, SOLID } from '../core/Physics';
import type { Surface, Terrain } from '../world/Terrain';
import { BIKE } from './BikeModel';
import { Engine } from './Engine';
import { mudAt } from '../world/mud';
import { year } from '../world/Season';
import { tracks } from '../world/Tracks';
import { OVEN } from './oven';
import { HINGE, TRUCK, TruckModel } from './TruckModel';

/** Everything you'd want to tweak about how it drives. */
export const HANDLING = {
  mass: 740,
  driver: 65,
  centreOfMass: 0.42,
  maxSpeed: 20,          // m/s, about 72 km/h
  reverseSpeed: 5.5,
  braking: 8.2,
  coast: 0.75,
  steerLow: 0.62,        // radians of lock when crawling
  steerHigh: 0.092,      // and flat out
  steerRate: 5.5,
  /** How firmly it runs straight at speed, per second. */
  settle: 1.6,
  suspension: { rest: 0.34, top: 0.55, travel: 0.13, stiffness: 21000, damping: 1750 },
  /** Grip coefficient, rolling drag and roughness for each surface. */
  surfaces: {
    paved: { grip: 1.12, drag: 0, rough: 0 },
    gravel: { grip: 0.86, drag: 0.25, rough: 0.012 },
    grass: { grip: 0.78, drag: 1.1, rough: 0.02 },
    sand: { grip: 0.7, drag: 1.9, rough: 0.012 },
    mud: { grip: 0.62, drag: 2.6, rough: 0.016 },
  } satisfies Record<Surface, { grip: number; drag: number; rough: number }>,
};

export const GATES = ['left', 'right', 'tail'] as const;
export type GateId = (typeof GATES)[number];
/** The tipping bed: how far it goes up, in radians, and how long that takes. */
const TIP = { most: 0.87, seconds: 3.6 };
/** What a full bed of earth weighs. More than this and she'd be on her bump stops. */
const EARTH = 260;
/** How far a load may hang out past a lowered side, and past the end of a lowered tailgate. */
const OVERHANG = { side: 0.45, tail: 0.55 };

export interface DriveInput { throttle: number; steer: number; handbrake: boolean }
const IDLE: DriveInput = { throttle: 0, steer: 0, handbrake: true };

const ACROSS = new Vector3(1, 0, 0);
const ease = (k: number) => k * k * (3 - 2 * k);

interface Wheel {
  front: boolean; hard: Vector3; length: number; compression: number; spin: number;
  grounded: boolean; surface: Surface; contact: Vector3; slip: number;
}

/** Metres a wheel goes down into the deepest mud. */
const SINKS = 0.05;
/** Metres the truck may sink into the ground. The springs feel from 0.55 up, so from here they still find it. */
const DEEPEST = 0.3;

/**
 * Ray-cast vehicle: four springs hold up a rigid chassis, and tyre forces are applied as
 * impulses at each contact patch. Cargo rides on the bed as ordinary physics bodies, so its
 * weight shows up in the suspension for free.
 */
export class Truck {
  readonly model = new TruckModel();
  readonly body: RAPIER.RigidBody;
  readonly wheels: Wheel[];
  input: DriveInput = IDLE;
  occupied = false;
  /** Forward speed in m/s (negative when reversing). */
  speed = 0;
  steer = 0;
  readonly engine = new Engine(TRUCK.wheelRadius);
  /** Weight of everything riding on the bed, in kg. */
  payload = 0;
  braking = false;
  /** Set from the weather: how wet the ground is, how hard it's raining, how dark it is, and how much snow is lying. */
  conditions = { wet: 0, rain: 0, dark: 0, snow: 0 };
  /** Winter tyres are on. */
  studded = false;
  /** Mud tyres, with tread enough to clear themselves. */
  lugged = false;
  /** How deep in mud the wheels are, 0 to 1. */
  mire = 0;
  /** How hard a plough blade is pushing into fresh snow, 0 to 1. */
  pushing = 0;
  /** Vertical jolt from landing or hitting something, for audio and camera. */
  impact = 0;
  private anchor: Vector3 | null = null;
  /** And which way she was facing. */
  private heading = 0;
  private lastSafe = { p: new Vector3(), yaw: 0 };
  private safeTimer = 0;
  private lastVelocity = new Vector3();
  /** Solid parts of whatever has been bolted on. */
  private bolted = new Map<string, RAPIER.Collider[]>();
  /** Which gates of the bed are down. */
  readonly gates: Record<GateId, boolean> = { left: false, right: false, tail: false };
  /** Is the tailgate down and held level, making the bed longer? */
  get level() { return this.gates.tail && !this.gates.left && !this.gates.right; }
  private swing: Record<GateId, number> = { left: 0, right: 0, tail: 0 };
  private walls = {} as Record<GateId, RAPIER.Collider>;
  /** How far a lowered tailgate has dropped from level: its chains hook onto the side gates, and need both of them up. */
  private hang = 0;
  /** The tailgate while its chains hold it level with the floor. */
  private shelf!: RAPIER.Collider;
  /** What those weigh. */
  private fitted = 0;
  /** Everything riding along that isn't a load of its own. */
  get ballast() { return this.fitted + this.earth * EARTH + (this.strapped ? BIKE.mass : 0); }
  /** The bike, if it's strapped down in the back. */
  private strapped: RAPIER.Collider | null = null;
  get bike() { return !!this.strapped; }
  /** Why the bike can't go in the back just now. */
  get noBike() { return this.bolted.has('oven') ? 'The oven\'s in the way' : this.bolted.has('riders') ? 'The benches are in the way' : this.earth ? 'There\'s earth in the bed. Tip it out first' : this.lift || this.raised ? 'The bed needs to be down first' : null; }
  setBike(on: Group | null) {
    if (this.strapped) { this.tray.delete(this.strapped); this.physics.world.removeCollider(this.strapped, true); this.strapped = null; }
    if (!on) return; this.model.carry(on);
    this.strapped = this.lifts(this.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 0.42, 0.92).setTranslation(0.34, TRUCK.bed.floor + 0.44, -0.62).setMass(BIKE.mass).setFriction(0.35).setCollisionGroups(groups(Layer.Truck, ALL)).setSolverGroups(groups(Layer.Truck, ALL)), this.body));
  }
  /** Fitted with the ram that tips the bed. */
  tipper = false;
  /** Asked to go up. It comes down again by itself if she's driven off. */
  raised = false;
  /** How far up the bed is, 0 to 1. */
  lift = 0;
  /** Solid parts that go up with the bed, and where each sits when it's down. */
  private tray = new Map<RAPIER.Collider, Vector3>();
  /** Keeps what has slid off from ending up underneath. */
  private skirt!: RAPIER.Collider;
  private earth = 0;
  private slid = 0;
  private slab: RAPIER.Collider | null = null;

  // Scratch
  private q = new Quaternion();
  private pos = new Vector3();
  private vel = new Vector3();
  private ang = new Vector3();
  private com = new Vector3();

  constructor(private physics: Physics, private terrain: Terrain, spawn: Vector3, yaw: number) {
    const { mass, centreOfMass } = HANDLING;
    // Box inertia for the real footprint, a little extra in yaw for calm steering.
    const inertia = { x: (mass * (3.2 ** 2 + 1.1 ** 2)) / 12, y: (mass * (3.2 ** 2 + 1.45 ** 2)) / 12 * 1.1, z: (mass * (1.45 ** 2 + 1.1 ** 2)) / 12 * 1.35 };
    this.body = physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw))
        .setAdditionalMassProperties(mass, { x: 0, y: centreOfMass, z: 0.08 }, inertia, { x: 0, y: 0, z: 0, w: 1 })
        .setAngularDamping(0.35).setCanSleep(false).setCcdEnabled(true),
    );
    this.colliders();
    const { top, rest } = HANDLING.suspension;
    this.wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, f]) => ({
      front: f > 0, hard: new Vector3(x * TRUCK.track, top, f > 0 ? TRUCK.frontAxle : TRUCK.rearAxle),
      length: rest, compression: 0, spin: 0, grounded: true, surface: 'paved', contact: new Vector3(), slip: 0,
    }));
    this.lastSafe = { p: spawn.clone(), yaw };
    physics.track(this.body, this.model.group);
  }

  private colliders() {
    const { bed } = TRUCK, mid = (bed.front + bed.rear) / 2, len = (bed.front - bed.rear) / 2;
    const add = (hx: number, hy: number, hz: number, x: number, y: number, z: number, friction: number, round = 0) => {
      const d = round
        ? RAPIER.ColliderDesc.roundCuboid(hx - round, hy - round, hz - round, round)
        : RAPIER.ColliderDesc.cuboid(hx, hy, hz);
      return this.physics.world.createCollider(
        d.setTranslation(x, y, z).setDensity(0).setFriction(friction).setRestitution(0.05)
          .setCollisionGroups(groups(Layer.Truck, ALL)).setSolverGroups(groups(Layer.Truck, ALL)), this.body);
    };
    const wall = 0.03, gate = bed.gate / 2;
    add(0.7, 0.36, 0.63, 0, 0.7, 1.04, 0.15, 0.06);          // cab
    // Upper cab, solid right back to the bed: with a hollow cab, a load thrown forward in a
    // crash could punch through the panel behind the seats and stay there.
    const { roof } = TRUCK.cab, profile = [[0.6, bed.front], [0.6, 1.5], [1.1, 1.5], [roof, 1.1], [roof, bed.front]];
    const hull = RAPIER.ColliderDesc.convexHull(new Float32Array([-1, 1].flatMap((k) => profile.flatMap(([y, z]) => [k * (y > 1.2 ? 0.62 : 0.67), y, z]))))!;
    this.physics.world.createCollider(hull.setDensity(0).setFriction(0.15).setRestitution(0.05).setCollisionGroups(groups(Layer.Truck, ALL)).setSolverGroups(groups(Layer.Truck, ALL)), this.body);
    add(0.66, 0.07, 0.98, 0, bed.floor - 0.1, mid, 0.2);       // under-bed frame
    this.lifts(add(bed.halfWidth + 0.04, 0.03, len + 0.03, 0, bed.floor - 0.03, mid, 1)); // bed floor
    for (const k of [1, -1]) this.walls[k > 0 ? 'left' : 'right'] = add(wall, gate, len, k * (bed.halfWidth + wall), bed.floor + gate, mid, 0.35);
    this.walls.tail = add(bed.halfWidth, gate, wall, 0, bed.floor + gate, bed.rear - wall, 0.35);
    this.shelf = add(bed.halfWidth, 0.02, gate, 0, bed.floor - 0.02, bed.rear - gate, 1);
    this.shelf.setEnabled(false);
    for (const id of GATES) this.lifts(this.walls[id]);
    this.skirt = add(0.5, 0.2, 0.42, 0, 0.36, bed.rear + 0.46, 0.2); this.skirt.setEnabled(false);
  }

  // ---- tipping the bed ----

  private lifts(c: RAPIER.Collider) { const t = c.translationWrtParent()!; this.tray.set(c, new Vector3(t.x, t.y, t.z)); return c; }
  get angle() { return TIP.most * ease(this.lift); }
  /** How much earth is in the bed, 0 to 1. */
  get soil() { return this.earth; }
  /** `slid` is how much of it has gone to the tail, just for looks. */
  setSoil(much: number, slid = 0) {
    much = much < 0.012 ? 0 : Math.min(1, much);
    if (much === this.earth && slid === this.slid) return;
    const same = much === this.earth;
    this.earth = much; this.slid = slid;
    this.model.setEarth(much, slid);
    if (same) return;
    if (this.slab) { this.tray.delete(this.slab); this.physics.world.removeCollider(this.slab, true); this.slab = null; }
    if (!much) return;
    const { bed } = TRUCK, h = 0.03 + much * 0.12, len = (bed.front - bed.rear) / 2 - 0.03;
    this.slab = this.lifts(this.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(bed.halfWidth - 0.03, h, len).setTranslation(0, bed.floor + h, (bed.front + bed.rear) / 2)
      .setMass(much * EARTH).setFriction(0.9).setCollisionGroups(groups(Layer.Truck, ALL)).setSolverGroups(groups(Layer.Truck, ALL)), this.body));
    if (this.lift) this.poseTray();
  }
  /** Why the bed can't go up just now. */
  get stuckDown() { return this.strapped ? 'Take the bike off first' : this.bolted.has('oven') ? 'The oven is bolted to the bed, and it\'s hot' : this.bolted.has('riders') ? 'Not with the benches out' : this.upright < 0.93 ? 'Not on a slope like this' : Math.abs(this.speed) > 0.6 ? 'Come to a stop first' : null; }
  private poseTray() {
    const a = this.angle, q = new Quaternion().setFromAxisAngle(ACROSS, -a), at = new Vector3();
    for (const [c, rest] of this.tray) { at.copy(rest); at.y -= HINGE.y; at.z -= HINGE.z; at.applyQuaternion(q); at.y += HINGE.y; at.z += HINGE.z; c.setTranslationWrtParent(at); c.setRotationWrtParent(q); }
    this.skirt.setEnabled(this.lift > 0.04);
    this.shutter();
  }
  private stepTray(dt: number) {
    if (this.raised && (!this.tipper || Math.abs(this.speed) > 2.4 || this.bolted.has('oven') || this.bolted.has('riders'))) this.raised = false;
    const to = this.raised ? 1 : 0;
    if (this.lift === to) return;
    this.lift = clamp(this.lift + Math.sign(to - this.lift) * dt / TIP.seconds, 0, 1);
    this.poseTray();
  }

  /** Fit whatever has been bought: looks go on the model, side boards also need to be solid. */
  fit(upgrades: string[], worn: string[], paint: string) {
    this.model.dress(upgrades, worn, paint);
    const { bed } = TRUCK, mid = (bed.front + bed.rear) / 2, len = (bed.front - bed.rear) / 2, [ow, oh, ol] = OVEN.half, side = bed.floor + bed.gate + 0.15;
    const SOLID: Record<string, [hx: number, hy: number, hz: number, x: number, y: number, z: number][]> = {
      boards: [...[1, -1].map((k): [number, number, number, number, number, number] => [0.03, 0.16, len, k * (bed.halfWidth + 0.03), side, mid]), [bed.halfWidth, 0.16, 0.03, 0, side, bed.rear - 0.03]],
      riders: [[bed.halfWidth - 0.02, 0.42, len - 0.02, 0, bed.floor + 0.42, mid]],
      removal: [1, -1].map((k): [number, number, number, number, number, number] => [0.025, 0.36, len, k * (bed.halfWidth + 0.02), bed.floor + 0.64, mid]),
      oven: [[ow, oh, ol, 0, bed.floor + oh, bed.front - ol - 0.02]],
    };
    for (const [id, boxes] of Object.entries(SOLID)) {
      if (upgrades.includes(id) === this.bolted.has(id)) continue;
      for (const c of this.bolted.get(id) ?? []) this.tray.delete(c);
      for (const c of this.bolted.get(id) ?? []) this.physics.world.removeCollider(c, true);
      this.bolted.delete(id);
      if (upgrades.includes(id)) this.bolted.set(id, boxes.map(([hx, hy, hz, x, y, z]) => this.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setDensity(0).setFriction(0.35).setCollisionGroups(groups(Layer.Truck, ALL)).setSolverGroups(groups(Layer.Truck, ALL)), this.body)));
    }
    for (const id of ['boards', 'removal']) for (const c of this.bolted.get(id) ?? []) if (!this.tray.has(c)) this.lifts(c);
    this.tipper = upgrades.includes('tipper');
    if (this.lift) this.poseTray();
    this.poseModel(); this.shutter();
    this.fitted = (upgrades.includes('oven') ? 85 : 0) + (upgrades.includes('riders') ? 170 : 0);
  }

  // ---- the gates of the bed ----

  /** Raise or lower one side or the tail. `now` skips the swing. */
  setGate(id: GateId, open: boolean, now = false) {
    this.gates[id] = open;
    if (now) { this.swing[id] = open ? 1 : 0; this.hang = this.slack ? 1 : 0; }
    this.pose(id);
  }
  private get slack() { return this.gates.left || this.gates.right || this.lift > 0.02; }
  private pose(id: GateId) { this.model.setGate(id, ease(this.swing[id])); this.poseModel(); this.shutter(); }
  private poseModel() { this.model.setLift(this.angle); this.model.setHang(ease(this.swing.tail), ease(this.hang)); }
  /** Only a gate that's up holds anything in, and only one right down holds anything up. */
  private shutter() {
    const shut = (id: GateId) => this.swing[id] < 0.3;
    // Once the bed is on its way up the tailgate swings free, and holds nothing in
    for (const id of GATES) this.walls[id].setEnabled(shut(id) && (id !== 'tail' || this.lift < 0.04));
    this.shelf.setEnabled(this.swing.tail > 0.9 && this.hang < 0.1);
    for (const [part, cs] of this.bolted) if (part === 'boards' || part === 'removal') cs.forEach((c, i) => c.setEnabled(shut(GATES[i]) && (i < 2 || this.lift < 0.04)));
  }
  private swingGates(dt: number) {
    for (const id of GATES) {
      const to = this.gates[id] ? 1 : 0;
      if (this.swing[id] === to) continue;
      this.swing[id] = clamp(this.swing[id] + Math.sign(to - this.swing[id]) * dt / 0.7, 0, 1);
      this.pose(id);
    }
    const to = this.slack ? 1 : 0;
    if (this.hang !== to) { this.hang = clamp(this.hang + Math.sign(to - this.hang) * dt / 0.45, 0, 1); this.pose('tail'); }
  }
  /** Why a gate can't be let down just now. */
  fixed(id: GateId) { return this.earth ? 'Not with a bed full of earth' : this.bolted.has('riders') && id !== 'tail' ? 'The benches are out. That side has to stay up' : null; }
  /**
   * Where on the bed the middle of a load can go, given its half sizes; the floor by itself for anything that fits on it.
   * With a gate down, something too big can hang out over it. Null if it won't go on.
   */
  bounds(hx: number, hz: number) {
    if (this.earth || this.lift > 0.02) return null;
    const b = TRUCK.bed, { left, right, tail } = this.gates, wide = hx > b.halfWidth, long = hz * 2 > this.bedFront - b.rear;
    const x0 = -b.halfWidth - (wide && right ? OVERHANG.side : 0) + hx, x1 = b.halfWidth + (wide && left ? OVERHANG.side : 0) - hx;
    const z0 = b.rear - (tail ? (this.level ? b.gate : 0) + (long ? OVERHANG.tail + (this.level ? 0 : b.gate) : 0) : 0) + hz, z1 = this.bedFront - hz;
    return x0 <= x1 && z0 <= z1 ? { x0, x1, z0, z1 } : null;
  }

  // ---- queries ---------------------------------------------------------------

  toWorld(local: Vector3, out = new Vector3()) {
    return out.copy(local).applyQuaternion(this.q.copy(this.body.rotation())).add(this.pos.copy(this.body.translation()));
  }
  toLocal(world: Vector3, out = new Vector3()) {
    return out.copy(world).sub(this.pos.copy(this.body.translation())).applyQuaternion(this.q.copy(this.body.rotation()).invert());
  }
  rotation(out = new Quaternion()) { return out.copy(this.body.rotation()); }
  get yaw() {
    const f = new Vector3(0, 0, 1).applyQuaternion(this.q.copy(this.body.rotation()));
    return Math.atan2(f.x, f.z);
  }
  get upright() { return new Vector3(0, 1, 0).applyQuaternion(this.q.copy(this.body.rotation())).y; }
  /** Is a truck-local point within the cargo bed's walls (at any stacking height)? */
  inBed(local: Vector3, margin = 0) {
    const b = TRUCK.bed;
    return Math.abs(local.x) < b.halfWidth + margin && local.z < b.front + margin && local.z > b.rear - (this.level ? b.gate : 0) - margin && local.y > b.floor - 0.1 && local.y < b.floor + 2.2;
  }

  /** The nearest way out for somebody whose feet are inside the truck's own outline, or null for anybody else. */
  clear(p: Vector3): Vector3 | null {
    const l = this.toLocal(p), r = this.reach;
    if (Math.abs(l.x) > r.side || Math.abs(l.z) > r.end || Math.abs(l.y) > 1.7) return null;
    return this.toWorld(l.setX((l.x < 0 ? -1 : 1) * (r.side + 0.35)));
  }
  /** Half the width and length of the bodywork, for bumping into other people's. */
  readonly outline = { side: TRUCK.cab.halfWidth + 0.04, end: TRUCK.cab.front + 0.03 };
  /** Half its width and length, near enough. */
  readonly reach = { side: TRUCK.cab.halfWidth + 0.12, end: TRUCK.cab.front + 0.1 };

  private velocityAt(p: Vector3, out: Vector3) {
    return out.copy(p).sub(this.com).cross(this.ang).negate().add(this.vel);
  }

  // ---- simulation --------------------------------------------------------------

  step(dt: number) {
    this.stepTray(dt);
    const H = HANDLING, S = H.suspension, b = this.body;
    const q = this.q.copy(b.rotation()).clone(), pos = this.pos.copy(b.translation()).clone();
    this.vel.copy(b.linvel()); this.ang.copy(b.angvel()); this.com.copy(b.worldCom());
    const up = new Vector3(0, 1, 0).applyQuaternion(q), fwd = new Vector3(0, 0, 1).applyQuaternion(q);
    this.speed = this.vel.dot(fwd);

    const jolt = this.vel.distanceTo(this.lastVelocity);
    this.impact = Math.max(this.impact * 0.9, jolt > 0.7 ? jolt : 0);
    this.lastVelocity.copy(this.vel);

    const input = this.occupied ? this.input : IDLE;
    const abs = Math.abs(this.speed);
    const lock = lerp(H.steerLow, H.steerHigh, Math.pow(clamp(abs / H.maxSpeed, 0, 1), 0.6));
    // The wheel returns to centre faster than it winds on.
    const target = input.steer * lock;
    this.steer = lerp(this.steer, target, damp(Math.abs(target) < Math.abs(this.steer) ? H.steerRate * 1.5 : H.steerRate, dt));

    // Decide between driving, braking and reversing from one axis.
    let accel = 0, brake = 0;
    if (input.throttle > 0) {
      if (this.speed < -0.4) brake = H.braking;
    } else if (input.throttle < 0) {
      if (this.speed > 0.6) brake = H.braking;
    }
    // The engine moves the driver and the load as well; the hill itself is left to gravity.
    const pedal = brake ? 0 : input.throttle, all = H.mass + H.driver + this.payload;
    // Deep snow holds a truck back, more the faster it goes; a cleared road doesn't
    const deep = (this.freshSnow(0) + this.freshSnow(1)) / 2, wade = (deep * (this.studded ? 0.42 : 1) * (0.5 + 0.085 * abs) + this.pushing * 0.55) * Math.min(1, abs / 3);
    // Mud drags as well, but it always lets go of you in the end: the slower you go, the less it holds
    const bog = this.wheels.map((w) => this.mudUnder(w)), sunk = (this.mire = (bog[0] + bog[1] + bog[2] + bog[3]) / 4), suck = sunk * (this.lugged ? 0.75 : 3.3) * Math.min(1, abs / 5);
    const under = suck + H.surfaces[this.wheels[2].surface].drag * Math.min(1, abs / 6) + H.coast * 0.2 + wade;
    accel = this.engine.step(dt, this.speed, pedal, all, fwd.y * 9.81 + under) / all;
    accel *= pedal < 0 ? 0.75 * clamp((H.reverseSpeed - abs) / 2, 0, 1) : clamp((H.maxSpeed - this.speed) / 1.5, 0, 1);
    this.braking = brake > 0 || (this.occupied && input.handbrake);

    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: -up.x, y: -up.y, z: -up.z });
    const reach = S.rest + S.travel * 0.4 + TRUCK.wheelRadius;
    let grounded = 0;
    const v = new Vector3(), n = new Vector3(), dir = new Vector3(), side = new Vector3(), J = new Vector3();
    const loads: number[] = [];

    // Pass 1: springs
    for (const [i, w] of this.wheels.entries()) {
      const top = w.hard.clone().applyQuaternion(q).add(pos);
      ray.origin = top;
      const hit = this.physics.world.castRayAndGetNormal(ray, reach, true, undefined, groups(0xffff, SOLID), undefined, b);
      w.grounded = !!hit && hit.normal.y > 0.3;
      if (!hit || !w.grounded) {
        w.length = lerp(w.length, S.rest + S.travel * 0.4, damp(12, dt)); w.compression = 0; loads.push(0); continue;
      }
      grounded++;
      w.contact.copy(ray.pointAt(hit.timeOfImpact));
      w.surface = this.terrain.surfaceAt(w.contact.x, w.contact.z, w.contact.y);
      if (w.contact.y > this.terrain.heightAt(w.contact.x, w.contact.z) + 0.3) w.surface = 'paved'; // piers and decks
      const rough = H.surfaces[w.surface].rough * Math.min(1, abs / 5);
      const bump = rough * (Math.sin(w.contact.x * 5.1 + w.hard.x * 3) + Math.sin(w.contact.z * 6.3)) * 0.5 - bog[i] * SINKS;
      const length = hit.timeOfImpact - TRUCK.wheelRadius - bump;
      const compression = clamp(S.rest - length, -0.05, S.travel + 0.12);
      w.length = clamp(length, S.rest - S.travel - 0.04, S.rest + S.travel * 0.4);
      this.velocityAt(top, v);
      let force = S.stiffness * Math.max(0, compression) - S.damping * v.dot(up);
      if (compression > S.travel) force += (compression - S.travel) * S.stiffness * 5; // bump stop
      force = clamp(force, 0, H.mass * 9.81 * 1.6);
      w.compression = compression;
      loads.push(force);
      b.applyImpulseAtPoint(J.copy(up).multiplyScalar(force * dt), top, true);
    }

    // Pass 2: tyres
    this.vel.copy(b.linvel()); this.ang.copy(b.angvel());
    const share = H.mass / 4;
    this.wheels.forEach((w, i) => {
      const steer = w.front ? this.steer : 0;
      w.spin += (this.speed / TRUCK.wheelRadius) * dt * (this.occupied && input.handbrake && !w.front ? 0.15 : 1);
      if (!w.grounded) return;
      const surf = H.surfaces[w.surface], snow = this.freshSnow(i);
      n.copy(up);
      dir.set(Math.sin(steer), 0, Math.cos(steer)).applyQuaternion(q);
      side.crossVectors(n, dir).normalize();
      const at = w.contact.clone();
      this.velocityAt(at, v);
      // Work slightly above the ground so cornering leans the body without tripping it.
      at.addScaledVector(up, 0.2);
      const lateral = v.dot(side), along = v.dot(dir);
      const locked = !this.occupied || (input.handbrake && !w.front);
      let sideJ = -lateral * share * (w.front ? 0.82 : 0.9) * (locked && this.occupied ? 0.45 : 1);
      let driveJ = accel * share * dt;
      const drag = (H.coast * (pedal ? 0.2 : 1) + surf.drag * Math.min(1, abs / 6) + wade + suck) + (brake || (locked ? H.braking * (this.occupied ? 0.75 : 1) : 0));
      driveJ -= clamp(along, -drag * dt, drag * dt) * share;
      // Friction circle, with a floor on load so light rear wheels don't let go on bumps
      const limit = surf.grip * (1 - bog[i] * (this.lugged ? 0.1 : 0.46)) * (1 - this.conditions.wet * (w.surface === 'paved' ? 0.17 : 0.1)) * (1 - (snow ? snow * (this.studded ? 0.07 : w.surface === 'paved' ? 0.5 : 0.3) : 0)) * Math.max(loads[i], share * 5) * dt;
      const total = Math.hypot(sideJ, driveJ);
      w.slip = total > limit ? Math.min(1, (total - limit) / limit) * Math.min(1, Math.abs(lateral) / 2) : 0;
      if (total > limit) { sideJ *= limit / total; driveJ *= limit / total; }
      b.applyImpulseAtPoint(J.copy(side).multiplyScalar(sideJ).addScaledVector(dir, driveJ), at, true);
    });

    // On an open road it tracks true: any turning the wheels haven't asked for dies away
    if (grounded >= 3 && abs > 8 && !input.handbrake) {
      const av = b.angvel(), asked = (this.speed * Math.tan(this.steer)) / (TRUCK.frontAxle - TRUCK.rearAxle), k = damp(H.settle * clamp((abs - 8) / 8, 0, 1), dt);
      b.setAngvel({ x: av.x, y: lerp(av.y, asked, k), z: av.z }, true);
    }
    this.holdWhenParked(input, grounded, dt, up);
    this.rememberSafeSpot(grounded, dt);
  }

  private mudUnder(w: Wheel) {
    if (!w.grounded || (w.surface !== 'gravel' && w.surface !== 'grass')) return 0;
    // Turf goes soft too, but there are roots in it
    return w.surface === 'grass' ? year.uMud.value * 0.3 : this.terrain.unmade(w.contact.x, w.contact.z) ? mudAt(w.contact.x, w.contact.z) : 0;
  }

  /** Snow in the way of a wheel, 0 to 1. Looks just ahead, or it would only ever see the track it's making. */
  private freshSnow(i: number) {
    const w = this.wheels[i], lying = Math.min(1, this.conditions.snow * 1.3);
    if (!lying || !w.grounded || this.terrain.indoors(w.contact.x, w.contact.y, w.contact.z)) return 0;
    const go = Math.sign(this.speed || 1) * (w.front ? 0.6 : 0), x = w.contact.x + Math.sin(this.yaw) * go, z = w.contact.z + Math.cos(this.yaw) * go;
    // Over the bridge the county keeps the main roads half clear
    const worn = Math.max(tracks.at(x, z), w.surface === 'paved' && z < -460 ? 0.55 : 0);
    return lying * (1 - worn * 0.92);
  }

  /** Parked trucks must not creep downhill: pin them with a soft positional anchor. */
  private holdWhenParked(input: DriveInput, grounded: number, dt: number, up: Vector3) {
    const b = this.body, still = grounded >= 3 && this.vel.length() < 0.45 && input.throttle === 0 && up.y > 0.8;
    if (!still) { this.anchor = null; return; }
    const p = new Vector3().copy(b.translation());
    if (!this.anchor) { this.anchor = p.clone(); this.heading = this.yaw; }
    const pull = this.anchor.clone().sub(p).setY(0).clampLength(0, 0.1).multiplyScalar(6);
    // Cancel this step's downhill slide as well as existing drift.
    const g = new Vector3(0, -9.81, 0), slide = g.addScaledVector(up, 9.81 * up.y).multiplyScalar(dt);
    const lv = b.linvel();
    const want = new Vector3(pull.x - lv.x - slide.x, 0, pull.z - lv.z - slide.z).clampLength(0, 0.25);
    b.applyImpulse(want.multiplyScalar(HANDLING.mass + this.earth * EARTH), true);
    let off = Math.atan2(Math.sin(this.heading - this.yaw), Math.cos(this.heading - this.yaw));
    if (Math.abs(off) > 0.12) { this.heading = this.yaw; off = 0; } // something has shoved her round
    const av = b.angvel();
    b.setAngvel({ x: av.x, y: av.y * 0.7 + clamp(off * 4, -0.12, 0.12), z: av.z }, true);
  }

  private rememberSafeSpot(grounded: number, dt: number) {
    this.safeTimer -= dt;
    if (this.safeTimer > 0 || grounded < 4 || this.upright < 0.94) return;
    const p = this.body.translation();
    if (p.y < 1 || (this.terrain.roadClearance(p.x, p.z) > 0 && !this.terrain.deckAt(p.x, p.z)?.on)) return;
    this.safeTimer = 0.5;
    this.lastSafe.p.copy(p);
    this.lastSafe.yaw = this.yaw;
  }

  /** In the lane, on the nearest bit of road, pointing along it: the way you're going if that's known, or else the way you were. */
  private lane(at: Vector3, to?: { x: number; z: number }) {
    let best = Infinity, road = this.terrain.roads[0], i = 0;
    for (const r of this.terrain.roads) {
      if (r.def.kind === 'steps') continue;
      const q = r.nearest(at.x, at.z), d = Math.hypot(q.p.x - at.x, q.p.z - at.z) + Math.abs(q.p.y - at.y) * 1.5;
      if (d < best) { best = d; road = r; i = q.i; }
    }
    // Not on the very end of one, half off it
    if (!road.def.closed) i = clamp(i, Math.min(6, road.count >> 1), Math.max(road.count - 7, road.count >> 1));
    const way = road.dir(i), p = road.at(i), on = to ? way.x * (to.x - p.x) + way.z * (to.z - p.z) : way.x * Math.sin(this.yaw) + way.z * Math.cos(this.yaw), s = on < 0 ? -1 : 1;
    return { p: road.side(i, road.half > 2.4 ? -s * road.half * 0.45 : 0), yaw: Math.atan2(way.x * s, way.z * s) };
  }

  get submerged() { return this.body.translation().y < -0.75; }
  get stuck() { return this.upright < 0.35; }

  /** Put the truck back on its wheels: in place, or on the last road it used. */
  recover(toRoad: boolean, to?: { x: number; z: number }) {
    const b = this.body, at = new Vector3().copy(b.translation()), kept = Math.hypot(this.lastSafe.p.x - at.x, this.lastSafe.p.z - at.z) < 150;
    const { p, yaw } = toRoad ? this.lane(kept ? this.lastSafe.p : at, to) : { p: at, yaw: this.yaw };
    p.y = Math.max(p.y, this.terrain.groundAt(p.x, p.z, p.y + 1)) + 0.35;
    b.setTranslation(p, true);
    b.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.anchor = null;
    this.steer = 0;
    this.physics.snap(b);
  }

  /** Set down in one particular spot, facing one particular way. */
  place({ x, y, z, yaw }: { x: number; y: number; z: number; yaw: number }) { this.lastSafe.p.set(x, y, z); this.body.setTranslation({ x, y, z }, true); this.body.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), true); this.recover(false); }

  /** Set down on the road nearest to somewhere else altogether. */
  arrive(at: { x: number; z: number }) {
    this.lastSafe.p.set(at.x, this.terrain.groundAt(at.x, at.z), at.z);
    this.body.setTranslation(this.lastSafe.p, true);
    this.recover(true, at);
  }

  /**
   * The ground has no thickness, so a hard enough knock can leave the truck part way through it, or inside a
   * bridge, where the springs find nothing to push on. It is never let further in than they can lift it out of.
   * Run after each physics step; returns how far it had to be lifted.
   */
  surface() {
    const b = this.body, p = b.translation(), sunk = this.terrain.topAt(p.x, p.z, p.y) - DEEPEST - p.y;
    if (sunk <= 0) return 0;
    const v = b.linvel();
    b.setTranslation({ x: p.x, y: p.y + sunk, z: p.z }, true);
    b.setLinvel({ x: v.x, y: Math.max(0, v.y), z: v.z }, true);
    return sunk;
  }

  /** How far forward a load can go, with an oven or anything else bolted in. */
  get bedFront() { return TRUCK.bed.front - (this.bolted.has('oven') ? OVEN.half[2] * 2 + 0.04 : 0); }

  private shown = 0;
  /** Per-frame visuals. */
  update(dt: number) {
    this.wheels.forEach((w, i) => this.model.setWheel(i, w.hard.y - w.length, w.front ? this.steer : 0, w.spin));
    this.model.setSteering(-this.steer * 3);
    this.model.setLights(this.occupied && this.braking, this.occupied && this.speed < -0.2 && this.input.throttle < 0, this.occupied && this.conditions.dark > 0.24);
    this.model.setWipers(dt, this.occupied && this.conditions.rain > 0.06 ? 0.7 + this.conditions.rain : 0);
    this.swingGates(dt);
    if (this.lift !== this.shown) { this.shown = this.lift; this.poseModel(); }
    this.model.update(dt);
  }
}
