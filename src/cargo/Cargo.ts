import {
  BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Scene,
} from 'three';
import { clamp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Player } from '../player/Player';
import type { GateId, Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import type { Terrain } from '../world/Terrain';
import { CARGO, createCargoModel, type CargoKind } from './CrateModels';

export interface CargoItem {
  kind: CargoKind;
  half: Vector3;
  body: RAPIER.RigidBody;
  model: Group;
  home: Vector3;
  /** Handed over: nobody's to pick up, and gone once you've left. */
  spent?: boolean;
  /** The job or quest it belongs to. Without one, you packed it yourself and it's yours to sell. */
  job?: string;
  /** Ice only: how much hasn't melted, 1 to 0. */
  left?: number;
  /** Gone over the side, and not to be held on by anything. */
  loose?: boolean;
  /** Tied to the back of the bike, and going wherever that goes. */
  racked?: boolean;
  /** Seconds since it was put out, while it's still popping into place. */
  age?: number;
}

interface Placement { p: Vector3; q: Quaternion; valid: boolean; onTruck: boolean; /** What would make room for it. */ why?: string }

const UP = new Vector3(0, 1, 0);
const AXES = [new Vector3(1, 0, 0), UP, new Vector3(0, 0, 1)];
const REACH = 2.5;
/** Metres from the truck that something off the back is still gathered up from. */
const SPILT = 40;
/** Speed change per second (m/s²) the load follows without sliding. Crashes far exceed it. */
const BED_GRIP = 11;
/** How far (m) a loaded item can be pushed before it slips to a new resting spot. */
const SEAT_SLACK = 0.04;

/**
 * Real, physical packages. Loose cargo is an ordinary rigid body; a carried item leaves the
 * simulation and rides in the player's arms until it is set down at the previewed spot.
 */
export class Cargo {
  readonly items: CargoItem[] = [];
  held: CargoItem | null = null;
  placement: Placement | null = null;
  /** Loudest knock this step, for audio. */
  knock = 0;
  private tween: { item: CargoItem; p0: Vector3; q0: Quaternion; p1: Vector3; q1: Quaternion; t: number; done: () => void } | null = null;
  private pickT = 1;
  private pickFrom = { p: new Vector3(), q: new Quaternion() };
  private turn = 0; // quarter turns chosen with R
  private ghost: LineSegments;
  private ghostFill: Mesh;
  private marker: LineSegments;
  private speeds = new Map<CargoItem, number>();
  private lastTruckVel = new Vector3();
  /** Where each loaded item is sitting, in truck space. */
  /** A cargo net holds the load to the bed. */
  netted = false;
  private seats = new Map<CargoItem, Vector3>();
  /** Which way round a roped load was when it was tied, in truck space. */
  private lashed = new Map<CargoItem, Quaternion>();
  /** Put on the truck and not taken off again by hand, wherever it is now. */
  private aboard = new Set<CargoItem>();

  constructor(private physics: Physics, private terrain: Terrain, private scene: Scene, private truck: Truck, private player: Player) {
    const unit = new BoxGeometry(1, 1, 1), edges = new EdgesGeometry(unit);
    this.ghost = new LineSegments(edges, new LineBasicMaterial({ color: '#fff6da', transparent: true, opacity: 0.95 }));
    this.ghostFill = new Mesh(unit, new MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0.22, depthWrite: false }));
    this.marker = new LineSegments(edges, new LineBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9 }));
    for (const o of [this.ghost, this.ghostFill, this.marker]) { o.visible = false; scene.add(o); }
  }

  spawn(kind: CargoKind, x: number, z: number, ry = 0, lift = 0) {
    return this.create(kind, new Vector3(x, this.terrain.heightAt(x, z) + CARGO[kind].size[1] / 2 + 0.03 + lift, z), new Quaternion().setFromAxisAngle(UP, ry));
  }

  create(kind: CargoKind, p: Vector3, q: Quaternion) {
    const spec = CARGO[kind], half = new Vector3(...spec.size).multiplyScalar(0.5);
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z)
        .setRotation(q).setLinearDamping(0.05).setAngularDamping(0.4).setCcdEnabled(true));
    const r = 0.012;
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(half.x - r, half.y - r, half.z - r, r).setMass(spec.mass)
        .setFriction(0.85).setRestitution(0.04).setCollisionGroups(groups(Layer.Cargo, ALL)).setSolverGroups(groups(Layer.Cargo, ALL)), body);
    const item: CargoItem = { kind, half, body, model: createCargoModel(kind), home: p.clone() };
    this.scene.add(item.model);
    this.items.push(item);
    this.physics.track(body, item.model);
    return item;
  }

  remove(item: CargoItem) {
    if (this.tween?.item === item) this.tween = null;
    if (this.held === item) { this.held = null; this.player.carrying = false; }
    this.items.splice(this.items.indexOf(item), 1);
    this.still.delete(item.body);
    this.seats.delete(item); this.lashed.delete(item);
    this.speeds.delete(item); this.aboard.delete(item);
    this.scene.remove(item.model);
    this.physics.untrack(item.body);
    this.physics.world.removeRigidBody(item.body);
  }
  /** Put out whatever a job needs, topping up anything lost and bringing back anything left lying about. */
  supply(job: string, need: Partial<Record<CargoKind, number>>, [x, z]: [number, number], drop: { x: number; z: number; r: number }, ground: (x: number, z: number) => number) {
    const lift = ground(x, z) - this.terrain.heightAt(x, z), loaded = this.loaded();
    for (const i of this.items.filter((i) => i.job === job && !i.spent && !i.racked && i !== this.held && !loaded.includes(i))) {
      const t = i.body.translation();
      if (Math.hypot(t.x - x, t.z - z) > 14 && Math.hypot(t.x - drop.x, t.z - drop.z) > drop.r) this.remove(i);
    }
    let k = 0;
    for (const [kind, n] of Object.entries(need) as [CargoKind, number][]) {
      const have = this.items.filter((i) => i.job === job && i.kind === kind && !i.spent).length;
      for (let j = have; j < n; j++, k++) {
        const item = this.spawn(kind, x + (k % 2) * 0.95, z, 0.12 * (k % 3) - 0.1, lift + Math.floor(k / 2) * 0.45);
        item.job = job; item.age = 0; item.model.scale.setScalar(0.01);
      }
    }
  }
  /** The nearest of a job's boxes that is neither delivered nor with you. */
  astray(job: string, drop: { x: number; z: number; r: number }) {
    const loaded = this.loaded(), me = this.player.position;
    let best: { x: number; z: number } | null = null, d = Infinity;
    for (const i of this.items) {
      if (i.job !== job || i.spent || i.racked || i === this.held || loaded.includes(i)) continue;
      const t = i.body.translation(), far = Math.hypot(t.x - me.x, t.z - me.z);
      if (Math.hypot(t.x - drop.x, t.z - drop.z) > drop.r && far < d) { d = far; best = { x: t.x, z: t.z }; }
    }
    return best;
  }
  /** The job is off, so its boxes go back where they came from. */
  recall(job: string) { for (const i of this.items.filter((i) => i.job === job && !i.spent)) this.remove(i); }

  /** The ground has changed under them: nothing is left hanging in the air. */
  wake() { for (const i of this.items) i.body.wakeUp(); }
  /** Put out something that's been paid for, stacked where a shop puts such things. */
  setOut(kind: CargoKind, [x, z]: [number, number], ground: (x: number, z: number) => number) {
    const lift = ground(x, z) - this.terrain.heightAt(x, z), near = this.items.filter((i) => { const t = i.body.translation(); return i !== this.held && Math.hypot(t.x - x, t.z - z) < 3; }), h = CARGO[kind].size[1] + 0.02;
    // The first gap in two short rows
    for (let k = 0; ; k++) {
      const px = x + (k % 3) * 0.95, pz = z, y = Math.floor(k / 3) * h, taken = near.some((i) => { const t = i.body.translation(); return Math.hypot(t.x - px, t.z - pz) < 0.6 && Math.abs(t.y - ground(px, pz) - y - h / 2) < h * 0.8; });
      if (taken && k < 11) continue;
      const item = this.spawn(kind, px, pz, 0.05 * (k % 3) - 0.05, lift + y);
      item.age = 0; item.model.scale.setScalar(0.01);
      return item;
    }
  }

  /** Handed over. It stays where it is until nobody is looking. */
  retire(item: CargoItem) { item.spent = true; }
  tidy(eye: Vector3) {
    for (const i of this.items.filter((i) => i.spent && i !== this.held)) {
      const t = i.body.translation();
      if (Math.hypot(t.x - eye.x, t.z - eye.z) > 24) this.remove(i);
    }
  }
  /** Appears in the player's arms, just packed. */
  hand(kind: CargoKind) {
    const at = this.player.position.clone().add(new Vector3(0, 0.5, 0)).addScaledVector(this.player.forward(), 0.5);
    const item = this.create(kind, at, new Quaternion().setFromAxisAngle(UP, this.player.yaw));
    item.home.copy(this.player.position);
    this.pickUp(item);
  }

  terrainHeight(x: number, z: number) { return this.terrain.heightAt(x, z); }
  label(item: CargoItem) { return CARGO[item.kind].label; }
  get busy() { return !!this.tween; }

  /** Items currently riding in the bed. */
  loaded() {
    const l = new Vector3();
    return this.items.filter((i) => i !== this.held && !i.racked && i.body.isEnabled() && this.truck.inBed(this.truck.toLocal(new Vector3().copy(i.body.translation()), l), 0.05));
  }

  /** Best package to grab: whatever the camera points at, else the nearest one in front. */
  findTarget(eye: Vector3, look: Vector3): { item: CargoItem; score: number } | null {
    let best: { item: CargoItem; score: number } | null = null;
    const c = new Vector3(), v = new Vector3(), fwd = this.player.forward();
    for (const item of this.items) {
      if (item === this.held || item.spent || CARGO[item.kind].fixed || !item.body.isEnabled()) continue;
      c.copy(item.body.translation());
      v.copy(c).sub(this.player.position);
      const dy = v.y; v.y = 0;
      const dist = v.length();
      if (dist > REACH || dy < -0.9 || dy > 2.1) continue;
      const facing = v.normalize().dot(fwd);
      if (facing < -0.3 && dist > 0.9) continue;
      const along = c.clone().sub(eye).dot(look);
      const off = eye.clone().addScaledVector(look, along).distanceTo(c);
      const score = dist * 0.55 + off * 0.8 - facing * 0.4 - dy * 0.2;
      if (!best || score < best.score) best = { item, score };
    }
    return best;
  }

  highlight(item: CargoItem | null) {
    this.marker.visible = !!item;
    if (!item) return;
    this.marker.position.copy(item.model.position);
    this.marker.quaternion.copy(item.model.quaternion);
    this.marker.scale.copy(item.half).multiplyScalar(2).addScalar(0.03);
  }

  /** Out of your arms, and into something else's keeping. */
  release(item: CargoItem) { if (this.held !== item) return; this.held = null; this.player.carrying = false; item.body.setEnabled(true); }
  /** Held fast by something: it can be seen and reached, but not knocked about. */
  stiffen(item: CargoItem, on: boolean) {
    const b = item.body; this.still.delete(b); this.seats.delete(item); this.lashed.delete(item); this.aboard.delete(item); item.loose = false;
    b.setBodyType(on ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic, true); for (let k = 0; k < b.numColliders(); k++) b.collider(k).setSensor(on); if (on) b.setEnabled(true);
  }
  /** Where it has been taken to. */
  carry(item: CargoItem, p: Vector3, q: Quaternion) { item.body.setTranslation(p, false); item.body.setRotation(q, false); this.physics.snap(item.body); }

  pickUp(item: CargoItem) {
    if (item.racked) { item.racked = false; this.stiffen(item, false); }
    this.held = item; item.loose = false;
    this.seats.delete(item); this.lashed.delete(item); this.aboard.delete(item);
    this.pickT = 0;
    this.turn = 0;
    this.pickFrom.p.copy(item.model.position);
    this.pickFrom.q.copy(item.model.quaternion);
    // Wake the neighbours so anything stacked on top settles.
    for (const o of this.items) if (o !== item) o.body.wakeUp();
    item.body.setEnabled(false);
    this.player.carrying = true; this.player.aloft = !!CARGO[item.kind].aloft;
  }

  rotateHeld() { this.turn = (this.turn + 1) % 4; }

  /** Set the held item down at the previewed spot. */
  place() {
    const item = this.held, at = this.placement;
    if (!item || !at?.valid) return false;
    this.held = null;
    this.player.carrying = false;
    this.settle(item, at.p, at.q);
    return true;
  }

  private settle(item: CargoItem, p: Vector3, q: Quaternion) {
    this.finishTween();
    this.tween = {
      item, p0: item.model.position.clone(), q0: item.model.quaternion.clone(), p1: p.clone(), q1: q.clone(), t: 0,
      done: () => {
        item.body.setTranslation(p, false);
        item.body.setRotation(q, false);
        item.body.setEnabled(true);
        this.seats.delete(item); this.lashed.delete(item);
        item.body.setLinvel({ x: 0, y: -0.2, z: 0 }, true);
        item.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.physics.snap(item.body);
        this.knock = Math.max(this.knock, 1.6);
      },
    };
  }
  private finishTween() {
    const t = this.tween;
    this.tween = null;
    t?.done();
  }

  // ---- placement preview -------------------------------------------------------

  /**
   * Aim with the camera, then drop a copy of the box straight down to find where it would
   * rest. Over the truck the box aligns to the bed and is kept inside its walls.
   */
  updatePlacement(eye: Vector3, look: Vector3) {
    const item = this.held;
    if (!item) { this.placement = null; return; }
    const world = this.physics.world, feet = this.player.position, filter = groups(ALL, ALL & ~Layer.Player);
    const body = this.player.body;

    const hit = world.castRay(new RAPIER.Ray(eye, look), 14, true, undefined, filter, undefined, body);
    const target = eye.clone().addScaledVector(look, hit ? hit.timeOfImpact : 14);
    const flat = target.clone().sub(feet).setY(0);
    const near = 0.42 + Math.max(item.half.x, item.half.z);
    const ahead = new Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    // The camera looks past the player, so points behind them mean "right in front of me".
    if (flat.lengthSq() < 0.01 || flat.clone().normalize().dot(new Vector3(look.x, 0, look.z).normalize()) < 0.1) flat.copy(ahead).multiplyScalar(near);
    flat.setLength(clamp(flat.length(), near, REACH));
    const p = feet.clone().add(flat);

    const q = new Quaternion(), quarter = new Quaternion().setFromAxisAngle(UP, (this.turn * Math.PI) / 2);
    const local = this.truck.toLocal(p.clone().setY(this.truck.body.translation().y + TRUCK.bed.floor + 0.2));
    const onTruck = this.truck.upright > 0.85 && this.truck.inBed(local, 0.45);
    const down = new Vector3(0, -1, 0);
    let start: Vector3, range: number, why: string | undefined;
    if (onTruck) {
      const b = TRUCK.bed, tq = this.truck.rotation(), sideways = this.turn % 2 === 1;
      // Long side across the bed by default
      const hx = (sideways ? item.half.z : item.half.x) + 0.012, hz = (sideways ? item.half.x : item.half.z) + 0.012;
      const room = this.truck.bounds(hx, hz);
      if (room) {
        local.x = clamp(local.x, room.x0, room.x1);
        local.z = clamp(local.z, room.z0, room.z1);
        this.nestle(item, local, hx, hz, room);
      } else {
        local.x = 0; local.z = Math.min(b.front - hz, local.z);
        const { left, right, tail } = this.truck.gates;
        why = hx > b.halfWidth && !left && !right ? (hx > 1 ? 'Too long that way round. Turn it' : 'Too wide. Lower a side gate') : !tail ? 'Too long. Lower the tailgate' : hx > b.halfWidth ? 'Too wide. Turn it, or lower the other side' : undefined;
      }
      local.y = b.floor + 1.75;
      q.copy(tq).multiply(quarter);
      down.applyQuaternion(tq);
      start = this.truck.toWorld(local);
      range = 1.9;
    } else {
      q.setFromAxisAngle(UP, this.player.yaw).multiply(quarter);
      start = p.clone().setY(feet.y + 1.9);
      range = 3.4;
    }

    const shape = new RAPIER.Cuboid(item.half.x - 0.004, item.half.y, item.half.z - 0.004);
    const drop = world.castShape(start, q, down, shape, 0, range, true, undefined, filter, undefined, body);
    let valid = !!drop && drop.time_of_impact > 0.02;
    const rest = start.addScaledVector(down, drop ? Math.max(0, drop.time_of_impact - 0.006) : range);
    if (!onTruck && rest.y - item.half.y > feet.y + 1.3) valid = false;
    if (rest.y < 0 || why) valid = false;
    this.placement = { p: rest, q, valid, onTruck, why };
  }

  /** Gently line up with neighbouring boxes so tidy rows are easy to build. */
  private nestle(item: CargoItem, local: Vector3, hx: number, hz: number, room: { x0: number; x1: number; z0: number; z1: number }) {
    const SNAP = 0.09, c = new Vector3(), iq = this.truck.rotation().invert(), f = new Vector3();
    let dx = SNAP, dz = SNAP, sx = local.x, sz = local.z;
    const b = TRUCK.bed;
    const tryX = (v: number) => { if (v >= room.x0 - 0.001 && v <= room.x1 + 0.001 && Math.abs(v - local.x) < dx) { dx = Math.abs(v - local.x); sx = v; } };
    const tryZ = (v: number) => { if (v >= room.z0 - 0.001 && v <= room.z1 + 0.001 && Math.abs(v - local.z) < dz) { dz = Math.abs(v - local.z); sz = v; } };
    if (hx > b.halfWidth) tryX(0); tryX(-b.halfWidth + hx); tryX(b.halfWidth - hx); tryZ(b.rear + hz); tryZ(b.front - hz);
    for (const o of this.items) {
      if (o === item || !o.body.isEnabled()) continue;
      this.truck.toLocal(c.copy(o.body.translation()), c);
      if (!this.truck.inBed(c)) continue;
      f.set(1, 0, 0).applyQuaternion(new Quaternion().copy(o.body.rotation())).applyQuaternion(iq);
      const ax = Math.abs(f.x), az = Math.abs(f.z);
      if (Math.max(ax, az) < 0.97) continue; // only boxes sitting square to the bed
      const ox = (ax > az ? o.half.x : o.half.z) + 0.006, oz = (ax > az ? o.half.z : o.half.x) + 0.006;
      if (Math.abs(c.z - local.z) < oz + hz) { tryX(c.x + ox + hx); tryX(c.x - ox - hx); }
      if (Math.abs(c.x - local.x) < ox + hx) { tryZ(c.z + oz + hz); tryZ(c.z - oz - hz); }
      tryX(c.x); tryZ(c.z);
    }
    local.x = sx; local.z = sz;
  }

  // ---- simulation ----------------------------------------------------------------

  /** Floors and decks are only solid near you, so whatever you leave further off waits, held in place, until you're back. */
  private still = new Set<RAPIER.RigidBody>();
  private settleFar() {
    const me = this.player.position, truck = this.truck.body;
    for (const b of [truck, ...this.items.filter((i) => !i.racked).map((i) => i.body)]) {
      const t = b.translation(), far = Math.hypot(t.x - me.x, t.z - me.z), held = this.still.has(b);
      if (!held && far > 340 && b.isEnabled()) { this.still.add(b); b.setEnabled(false); }
      else if (held && far < 280) { this.still.delete(b); b.setEnabled(true); }
    }
  }

  step(dt: number) {
    this.settleFar();
    const l = new Vector3(), c = new Vector3(), v = new Vector3();
    const truckBody = this.truck.body, tv = new Vector3().copy(truckBody.linvel()), tw = new Vector3().copy(truckBody.angvel());
    const com = new Vector3().copy(truckBody.worldCom()), up = UP.clone().applyQuaternion(this.truck.rotation());
    // Expect the truck to keep speeding up or slowing as it just did, or the load would always
    // lag a hair behind and creep off the back over a long drive.
    const surge = tv.clone().sub(this.lastTruckVel), grip = BED_GRIP * dt;
    this.lastTruckVel.copy(tv);
    if (surge.length() > grip) surge.set(0, 0, 0);
    // Likewise hold against the pull of gravity along a sloping bed.
    surge.addScaledVector(UP, 9.81 * dt);
    this.truck.payload = this.truck.ballast;
    for (const item of this.items) {
      const b = item.body;
      if (!b.isEnabled() || item.racked) continue;
      c.copy(b.translation());
      v.copy(b.linvel());

      // Sudden changes of speed are knocks.
      const s = v.length(), last = this.speeds.get(item) ?? 0;
      if (Math.abs(s - last) > 0.9) this.knock = Math.max(this.knock, Math.abs(s - last));
      this.speeds.set(item, s);

      const riding = !item.loose && up.y > 0.7 && this.truck.inBed(this.truck.toLocal(c, l), 0.02);
      // With the bed going up, everything is left to slide
      if (riding && this.truck.lift > 0.02) { this.truck.payload += b.mass(); this.seats.delete(item); this.lashed.delete(item); }
      else if (riding) {
        // Cargo rides the bed by friction alone; this soft damping stands in for a rope over
        // the load, so it shuffles and settles rather than skating around.
        const carrier = tw.clone().cross(c.clone().sub(com)).add(tv);
        const rel = carrier.sub(v), lift = rel.dot(up);
        rel.addScaledVector(up, -lift);
        // Anything too big for the bed is roped to it
        const slip = rel.length(), tied = this.netted || !!CARGO[item.kind].aloft;
        if (slip > grip) rel.multiplyScalar(Math.max(grip / slip, tied ? 0.8 : 0.3));
        // Static friction: pull back to the resting spot, or drag the spot along once pushed too far.
        this.truck.payload += b.mass();
        const seat = this.seats.get(item) ?? l.clone();
        this.seats.set(item, seat); this.aboard.add(item);
        const pull = seat.clone().sub(l).setY(0), off = pull.length();
        if (off > SEAT_SLACK) { pull.multiplyScalar(SEAT_SLACK / off); seat.copy(l).add(pull); }
        rel.addScaledVector(pull.applyQuaternion(this.truck.rotation()), 3);
        rel.add(surge).addScaledVector(up, -surge.dot(up) + lift * (tied ? 0.5 : lift < 0 ? 0.12 : 0));
        b.setLinvel(v.add(rel), true);
        const w = new Vector3().copy(b.angvel()), q = new Quaternion().copy(b.rotation());
        // Boxes sitting square also resist tipping; anything knocked well over is on its own.
        const tilt = new Vector3();
        for (const axis of AXES) {
          const a = axis.clone().applyQuaternion(q), d = a.dot(up);
          if (Math.abs(d) > 0.9) tilt.crossVectors(a.multiplyScalar(Math.sign(d)), up).multiplyScalar(9);
        }
        if (CARGO[item.kind].aloft) {
          // Long things would swing behind the truck in a bend and lever themselves off against the cab
          const tq = this.truck.rotation(), was = this.lashed.get(item) ?? tq.clone().invert().multiply(q);
          this.lashed.set(item, was);
          const by = tq.multiply(was).multiply(q.clone().invert()), k = by.w < 0 ? -2 : 2, turn = new Vector3(by.x, by.y, by.z).multiplyScalar(k);
          if (turn.length() < 0.35) w.lerp(turn.multiplyScalar(14).add(tw), 0.7); else { this.lashed.delete(item); w.lerp(tilt.add(tw), 0.26); }
          b.setAngvel(w, true);
        } else b.setAngvel(w.lerp(tilt.add(tw), 0.26), true);
      } else { this.seats.delete(item); this.lashed.delete(item); }
      if (c.y - item.half.y < 0 && this.terrain.heightAt(c.x, c.z) < 0) {
        // Everything floats, bobbing back towards the shore.
        const depth = clamp((-c.y + item.half.y * 0.5) / (item.half.y * 2), 0, 1);
        if (depth > 0) {
          b.applyImpulse({ x: 0, y: b.mass() * 9.81 * 1.9 * depth * dt, z: 0 }, true);
          const inland = (dx: number, dz: number) => this.terrain.coastAt(c.x + dx, c.z + dz) - this.terrain.coastAt(c.x - dx, c.z - dz), shore = new Vector3(inland(6, 0), 0, inland(0, 6)).normalize().multiplyScalar(0.5);
          b.setLinvel(v.copy(b.linvel()).lerp(shore, 0.03), true);
          b.setAngvel(new Vector3().copy(b.angvel()).multiplyScalar(0.95), true);
        }
      }
      if (c.y < -12) {
        b.setTranslation(item.home.clone().setY(item.home.y + 0.3), true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        this.physics.snap(b);
      }
    }
  }

  /**
   * Run after each physics step, once the truck has moved: whatever is sitting still on the bed goes exactly
   * with it, or the hair it lags behind by in every bend adds up and the load creeps across the bed.
   * Anything really sliding, from hard braking or a knock, is left to slide.
   */
  keep(dt: number) {
    const T = this.truck.body, tq = this.truck.rotation(), up = UP.clone().applyQuaternion(tq);
    if (up.y < 0.7) return;
    const tv = new Vector3().copy(T.linvel()), tw = new Vector3().copy(T.angvel()), com = new Vector3().copy(T.worldCom());
    const c = new Vector3(), l = new Vector3(), v = new Vector3(), rel = new Vector3(), pull = new Vector3();
    for (const [item, seat] of this.seats) {
      const b = item.body;
      if (!b.isEnabled()) continue;
      c.copy(b.translation()); v.copy(b.linvel());
      rel.copy(c).sub(com).cross(tw).negate().add(tv).sub(v);
      rel.addScaledVector(up, -rel.dot(up));
      if (rel.length() > BED_GRIP * dt) continue;
      b.setLinvel(v.add(rel), true);
      // Ease it back to its resting spot, too slowly to see
      this.truck.toLocal(c, l);
      const off = pull.copy(seat).sub(l).setY(0).length();
      if (off > 0.002) b.setTranslation(c.add(pull.multiplyScalar(Math.min(0.1, 0.002 / off)).applyQuaternion(tq)), true);
    }
  }

  /**
   * Run after each physics step: nothing may end up inside the cab. A hard crash can drive a
   * heavy load some way into the panel before the solver catches up, so anything that got in
   * is put back where it came from, before it is ever drawn.
   */
  contain() {
    const { bed, cab } = TRUCK, l = new Vector3(), iq = this.truck.rotation().invert(), a = new Vector3(), e = new Vector3();
    const at = this.truck.body.translation();
    for (const item of this.items) {
      const b = item.body, p = b.translation();
      if (!b.isEnabled() || item.racked || Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) > 3.5) continue;
      this.truck.toLocal(l.copy(p), l);
      this.extent(item, iq, e);
      const riding = this.seats.has(item);
      const over = cab.roof - (l.y - e.y), back = l.z + e.z - bed.front;
      if (over <= 0 || back <= 0.005 || l.y + e.y < cab.bottom) continue;
      const push = new Vector3();
      if (riding) {
        // From the bed: back into it, unless it was all but clear of the roof anyway
        if (Math.abs(l.x) - e.x > cab.halfWidth) continue;
        if (over < 0.12 && over < back) push.y = over; else push.z = -back;
      } else {
        // From outside: out through the nearest face
        const side = cab.halfWidth - Math.abs(l.x), front = cab.front - l.z, top = cab.roof - l.y;
        if (side <= 0 || front <= 0 || top <= 0 || l.z < bed.front) continue;
        if (top < side && top < front) push.y = top + e.y;
        else if (side < front) push.x = Math.sign(l.x || 1) * (side + e.x);
        else push.z = front + e.z;
      }
      b.setTranslation(this.truck.toWorld(l.add(push)), true);
      // Lose only the speed that was carrying it further in
      const n = push.normalize().applyQuaternion(this.truck.rotation());
      const v = new Vector3().copy(b.linvel()), inward = v.clone().sub(a.copy(this.truck.body.linvel())).dot(n);
      if (inward < 0) b.setLinvel(v.addScaledVector(n, -inward), true);
    }
  }

  /** Run after each physics step, before `contain`: nothing stays under the ground, and the load comes up with the truck. */
  surface() {
    const lifted = this.truck.surface(), l = new Vector3();
    for (const item of this.items) {
      const b = item.body, p = b.translation();
      if (!b.isEnabled() || item.racked) continue;
      let up = lifted && this.truck.inBed(this.truck.toLocal(l.copy(p), l).setY(l.y + lifted), 0.05) ? lifted : 0;
      const least = Math.min(item.half.x, item.half.y, item.half.z), top = this.terrain.topAt(p.x, p.z, p.y), sunk = top < 0.2 ? 0 : top + least * 0.4 - p.y - up;
      if (sunk > 0) up += sunk;
      if (!up) continue;
      const v = b.linvel();
      b.setTranslation({ x: p.x, y: p.y + up, z: p.z }, true);
      b.setLinvel({ x: v.x, y: Math.max(0, v.y), z: v.z }, true);
    }
  }

  private quat = new Quaternion();
  private axis = new Vector3();
  /** Half sizes of an item's box as the truck sees it. `iq` undoes the truck's own rotation. */
  private extent(item: CargoItem, iq: Quaternion, out: Vector3) {
    const q = this.quat.copy(item.body.rotation()).premultiply(iq);
    out.set(0, 0, 0);
    AXES.forEach((axis, i) => {
      const a = this.axis.copy(axis).applyQuaternion(q).multiplyScalar(item.half.getComponent(i));
      out.x += Math.abs(a.x); out.y += Math.abs(a.y); out.z += Math.abs(a.z);
    });
    return out;
  }
  /** Is any of the load sitting where this gate has to come up? */
  inWay(id: GateId) {
    const { bed } = TRUCK, iq = this.truck.rotation().invert(), l = new Vector3(), e = new Vector3(), at = this.truck.body.translation();
    return this.items.some((item) => {
      const p = item.body.translation();
      if (!item.body.isEnabled() || item.racked || Math.hypot(p.x - at.x, p.z - at.z) > 4.5) return false;
      this.truck.toLocal(l.copy(p), l); this.extent(item, iq, e);
      if (l.y - e.y > bed.floor + bed.gate - 0.01 || l.y + e.y < bed.floor + 0.02) return false;
      if (id === 'tail') return l.z - e.z < bed.rear - 0.015 && l.z + e.z > bed.rear - bed.gate && Math.abs(l.x) - e.x < bed.halfWidth;
      const out = l.x * (id === 'left' ? 1 : -1);
      return out + e.x > bed.halfWidth + 0.015 && out - e.x < bed.halfWidth + bed.gate && l.z - e.z < bed.front && l.z + e.z > bed.rear;
    });
  }

  /** Is anything resting only on the tailgate, and about to lose it? */
  onTail() {
    const { bed } = TRUCK, l = new Vector3();
    return this.truck.level && this.items.some((i) => { if (!i.body.isEnabled() || i.racked) return false; this.truck.toLocal(l.copy(i.body.translation()), l); return Math.abs(l.x) < bed.halfWidth && l.z < bed.rear && l.z > bed.rear - bed.gate - 0.6 && l.y > bed.floor && l.y < bed.floor + 1.5; });
  }

  /** Is this part of the truck's load, on it or fallen off it? */
  owns(item: CargoItem) { return this.aboard.has(item); }
  own(item: CargoItem) { this.aboard.add(item); }

  /** Whatever came off the truck round about, for putting back on. */
  private spilt(loaded: CargoItem[]) {
    const at = this.truck.body.translation();
    return this.items.filter((i) => {
      if (!this.aboard.has(i) || i.racked || i.spent || i === this.held || i === this.tween?.item || loaded.includes(i)) return false;
      const p = i.body.translation();
      return Math.hypot(p.x - at.x, p.z - at.z) < SPILT;
    });
  }

  /** Load the bed neatly from nothing: biggest first, each as low and as far forward as it will go. */
  private stow(items: CargoItem[]) {
    const { bed } = TRUCK, front = this.truck.bedFront, GAP = 0.012, put: { x: number; z: number; hx: number; hz: number; top: number }[] = [];
    for (const item of [...items].sort((a, b) => b.half.x * b.half.z - a.half.x * a.half.z)) {
      let best = { x: 0, z: (front + bed.rear) / 2, y: Infinity, turned: false };
      for (const turned of [false, true]) {
        const hx = (turned ? item.half.z : item.half.x) + GAP, hz = (turned ? item.half.x : item.half.z) + GAP;
        const room = this.truck.bounds(hx, hz);
        if (!room) continue;
        for (let z = room.z1; z >= Math.min(room.z1, Math.max(room.z0, bed.rear + hz)) - 1e-6; z -= 0.05) for (let x = hx > bed.halfWidth ? clamp(0, room.x0, room.x1) : room.x0; x <= room.x1 + 1e-6; x += 0.05) {
          let y = bed.floor;
          for (const o of put) if (Math.abs(o.x - x) < o.hx + hx && Math.abs(o.z - z) < o.hz + hz) y = Math.max(y, o.top);
          if (y < best.y - 0.001) best = { x, z, y, turned };
        }
      }
      if (best.y === Infinity) best.y = Math.max(bed.floor, ...put.map((o) => o.top));
      const { x, z, y, turned } = best;
      put.push({ x, z, hx: turned ? item.half.z : item.half.x, hz: turned ? item.half.x : item.half.z, top: y + item.half.y * 2 + GAP });
      this.setDown(item, this.truck.toWorld(new Vector3(x, y + item.half.y + GAP, z)), this.truck.rotation().multiply(new Quaternion().setFromAxisAngle(UP, turned ? Math.PI / 2 : 0)));
    }
  }
  private setDown(item: CargoItem, p: Vector3, q: Quaternion) {
    const b = item.body;
    this.seats.delete(item); this.lashed.delete(item); this.speeds.delete(item);
    if (this.still.delete(b)) b.setEnabled(true);
    b.setTranslation(p, true); b.setRotation(q, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.physics.snap(b);
  }

  /** Clear anything lying where the truck has been put down off to the side. */
  private makeRoom(load: CargoItem[]) {
    const l = new Vector3();
    for (const item of this.items) {
      if (load.includes(item) || item.racked || item === this.held || !item.body.isEnabled()) continue;
      const r = Math.max(item.half.x, item.half.z);
      this.truck.toLocal(l.copy(item.body.translation()), l);
      if (Math.abs(l.x) > 0.8 + r || Math.abs(l.z) > 1.8 + r || l.y < -1.5 || l.y > 2) continue;
      const p = this.truck.toWorld(l.setX((l.x < 0 ? -1 : 1) * (0.95 + r)));
      p.y = this.terrain.topAt(p.x, p.z, p.y + 0.5) + item.half.y + 0.05;
      this.setDown(item, p, this.truck.rotation());
    }
  }

  /** Put the truck somewhere else, with its load. Anything that had come off is put back on first. */
  carryAcross(teleport: () => void) {
    this.finishTween();
    const loaded = this.loaded(), spilt = this.spilt(loaded);
    this.lastTruckVel.set(0, 0, 0);
    if (spilt.length || this.truck.upright < 0.6) {
      const load = [...loaded, ...spilt];
      teleport();
      this.makeRoom(load);
      this.stow(load);
      return;
    }
    const load = loaded.map((item) => ({
      item, p: this.truck.toLocal(new Vector3().copy(item.body.translation())),
      q: this.truck.rotation().invert().multiply(new Quaternion().copy(item.body.rotation())),
    }));
    teleport();
    this.makeRoom(loaded);
    for (const { item, p, q } of load) this.setDown(item, this.truck.toWorld(p).addScaledVector(UP, 0.02), this.truck.rotation().multiply(q));
  }

  update(dt: number) {
    for (const i of this.items) if (i.age !== undefined) {
      const k = Math.min(1, (i.age += dt) / 0.4);
      i.model.scale.setScalar(k < 1 ? Math.max(0.01, 1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.12) : 1);
      if (k >= 1) i.age = undefined;
    }
    if (this.tween) {
      const t = this.tween;
      t.t = Math.min(1, t.t + dt / 0.2);
      const k = t.t * t.t * (3 - 2 * t.t);
      t.item.model.position.lerpVectors(t.p0, t.p1, k);
      t.item.model.position.y += Math.sin(k * Math.PI) * 0.12;
      t.item.model.quaternion.slerpQuaternions(t.q0, t.q1, k);
      if (t.t >= 1) this.finishTween();
    }
    const item = this.held;
    if (item) {
      this.pickT = Math.min(1, this.pickT + dt / 0.26);
      const k = 1 - (1 - this.pickT) ** 3;
      const p = this.player.position, f = this.player.forward();
      const sway = Math.sin(performance.now() * 0.009) * 0.008 * Math.min(1, this.player.speed);
      // Long items are carried crosswise against the chest.
      const deep = Math.min(item.half.x, item.half.z), wide = Math.max(item.half.x, item.half.z), under = 0.98 - Math.min(0.2, item.half.y * 0.4);
      const goal = new Vector3(p.x, p.y + under + item.half.y + sway, p.z).addScaledVector(f, 0.21 + deep);
      if (this.player.aloft) goal.set(p.x, p.y + 1.88 + item.half.y + sway, p.z).addScaledVector(f, 0.1);
      const gq = new Quaternion().setFromAxisAngle(UP, this.player.yaw + (item.half.z > item.half.x && !this.player.aloft ? Math.PI / 2 : 0));
      item.model.position.lerpVectors(this.pickFrom.p, goal, k);
      item.model.position.y += Math.sin(k * Math.PI) * 0.15;
      item.model.quaternion.slerpQuaternions(this.pickFrom.q, gq, k);
      // A hand on each side of it, or underneath if it's too wide for that
      const sides = wide < 0.35, across = sides ? wide + 0.012 : 0.23, up = sides ? Math.min(0.08, item.half.y * 0.6) : -0.012;
      const grip = (this.player.grip ??= { at: [new Vector3(), new Vector3()], sure: 0, standing: true });
      grip.turn = sides ? 0 : -1.25; grip.sure = k * k;
      grip.at.forEach((at, i) => at.set(p.x + (i ? 1 : -1) * across * f.z, item.model.position.y - item.half.y + up, p.z - (i ? 1 : -1) * across * f.x).addScaledVector(f, 0.21 + Math.min(deep, 0.17)));
    }
    const show = !!item && !!this.placement && this.pickT > 0.5;
    this.ghost.visible = this.ghostFill.visible = show;
    if (show) {
      const { p, q, valid } = this.placement!;
      for (const o of [this.ghost, this.ghostFill]) {
        o.position.copy(p); o.quaternion.copy(q); o.scale.copy(item!.half).multiplyScalar(2);
      }
      (this.ghost.material as LineBasicMaterial).color.set(valid ? '#fff6da' : '#e2583e');
      (this.ghostFill.material as MeshBasicMaterial).color.set(valid ? '#fff0c0' : '#e2583e');
    }
  }
}
