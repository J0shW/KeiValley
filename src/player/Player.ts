import { Vector3 } from 'three';
import { angleDelta, damp, lerp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Terrain } from '../world/Terrain';
import { YOU } from '../people/cast';
import { CharacterModel, type Pose } from './CharacterModel';

const RADIUS = 0.26, HALF_HEIGHT = 0.52, FOOT = RADIUS + HALF_HEIGHT;
const WALK = 3.1, SPRINT = 5.9, GRAVITY = 15, JUMP = 5.4;
/** How hard you can shove a loose box, in newtons. */
const PUSH = 260;

export interface WalkInput { x: number; y: number; yaw: number; sprint: boolean; jump: boolean }

/** Kinematic capsule: camera-relative walking, jumping and stepping over kerbs. */
export class Player {
  readonly model = new CharacterModel('you', YOU);
  readonly body: RAPIER.RigidBody;
  /** Feet position, interpolated for rendering. */
  readonly position = new Vector3();
  yaw = 0;
  carrying = false;
  /** How freely you walk: cold feet are slower ones. */
  ease = 1;
  /** What's being carried is too big for the arms, and goes over the head. */
  aloft = false;
  /** Where the hands go on whatever is being carried. */
  grip: Pose['hold'];
  grounded = true;
  landed = 0;
  private active = true;
  private collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  private velocity = new Vector3();
  private fall = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private p0 = new Vector3();
  private p1 = new Vector3();
  private lastDry = new Vector3();

  constructor(private physics: Physics, private terrain: Terrain, spawn: Vector3, yaw: number) {
    this.model.lead = true;
    this.model.detail(0);
    this.yaw = yaw;
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + FOOT, spawn.z));
    this.collider = physics.world.createCollider(
      RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS).setFriction(0).setCollisionGroups(groups(Layer.Player, ALL))
        // A kinematic body shoves with unlimited force, so contacts with the truck exert none:
        // the character controller already stops the player at its sides.
        .setSolverGroups(groups(Layer.Player, ALL & ~Layer.Truck)), this.body);
    const c = (this.controller = physics.world.createCharacterController(0.02));
    c.enableAutostep(0.36, 0.12, false);
    c.enableSnapToGround(0.35);
    c.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    c.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    this.teleport(spawn, yaw);
  }

  get speed() { return Math.hypot(this.velocity.x, this.velocity.z); }
  /** Ground really covered, whatever was asked for: less in water, nothing against a wall. */
  private going = 0;
  forward(out = new Vector3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  /** In or on something, and not on your own two feet. */
  get away() { return !this.active; }
  /** Switch the capsule off while driving. */
  setActive(on: boolean) {
    this.active = on;
    this.body.setEnabled(on);
    this.velocity.set(0, 0, 0);
    this.fall = this.going = 0;
  }

  teleport(feet: Vector3, yaw = this.yaw) {
    this.p0.copy(feet); this.p1.copy(feet); this.position.copy(feet); this.lastDry.copy(feet);
    this.yaw = yaw;
    this.body.setTranslation({ x: feet.x, y: feet.y + FOOT, z: feet.z }, true);
    this.velocity.set(0, 0, 0);
    this.fall = 0;
  }

  /** Would the capsule fit here? Used when climbing out of the truck. */
  fits(feet: Vector3) {
    const shape = new RAPIER.Capsule(HALF_HEIGHT - 0.04, RADIUS - 0.02);
    return !this.physics.world.intersectionWithShape(
      { x: feet.x, y: feet.y + FOOT + 0.08, z: feet.z }, { x: 0, y: 0, z: 0, w: 1 }, shape, undefined, groups(ALL, ALL & ~Layer.Player));
  }

  requestJump() { this.jumpBuffer = 0.12; }

  step(dt: number, input: WalkInput) {
    if (!this.active) return;
    const len = Math.hypot(input.x, input.y);
    const top = (input.sprint ? SPRINT : WALK) * (this.carrying ? 0.78 : 1) * this.ease * Math.min(1, len); // a half-pushed stick strolls
    let wx = 0, wz = 0;
    if (len > 0) {
      const f = input.y / len, r = input.x / len, s = Math.sin(input.yaw), c = Math.cos(input.yaw);
      wx = (s * f - c * r) * top; wz = (c * f + s * r) * top;
      this.yaw += angleDelta(this.yaw, Math.atan2(wx, wz)) * damp(13, dt);
    }
    const rate = damp(this.grounded ? (len ? 11 : 14) : 3.5, dt);
    this.velocity.x = lerp(this.velocity.x, wx, rate);
    this.velocity.z = lerp(this.velocity.z, wz, rate);

    this.coyote = this.grounded ? 0.1 : this.coyote - dt;
    this.jumpBuffer -= dt;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.fall = JUMP * (this.carrying ? 0.82 : 1);
      this.coyote = this.jumpBuffer = 0;
      this.grounded = false;
    }
    this.fall = this.grounded && this.fall <= 0 ? 0 : this.fall - GRAVITY * dt;

    const wade = this.p1.y < -0.25 ? 0.55 : 1;
    this.controller.computeColliderMovement(
      this.collider, { x: this.velocity.x * dt * wade, y: this.fall * dt, z: this.velocity.z * dt * wade },
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(Layer.Player, ALL));
    const m = this.controller.computedMovement();
    const was = this.grounded;
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && !was && this.fall < -3) this.landed = -this.fall;
    if (this.fall > 0 && m.y < this.fall * dt * 0.3) this.fall = 0; // bumped head
    this.pushBoxes(dt);
    if (len === 0 && this.grounded && this.speed < 0.08) {
      // Standing still means exactly that, whatever the slope
      this.velocity.x = this.velocity.z = m.x = m.z = 0;
    } else if (Math.hypot(m.x, m.z) < this.speed * dt * wade * 0.8) {
      // Bleed off speed into walls so the walk cycle doesn't run on the spot
      this.velocity.x = lerp(this.velocity.x, m.x / dt / wade, 0.3);
      this.velocity.z = lerp(this.velocity.z, m.z / dt / wade, 0.3);
    }

    const next = this.p1.clone().add(m);
    // The sea is a soft boundary: wade to the chest, no further.
    if (was && next.y < -1.05 && this.terrain.heightAt(next.x, next.z) < this.terrain.heightAt(this.p1.x, this.p1.z)) {
      next.copy(this.p1);
      this.fall = 0;
      this.grounded = true;
    }
    if (this.grounded && next.y > 0.4 && this.terrain.heightAt(next.x, next.z) > 0) this.lastDry.copy(next);
    this.p0.copy(this.p1);
    this.p1.copy(next);
    this.going = Math.hypot(next.x - this.p0.x, next.z - this.p0.z) / dt;
    this.body.setNextKinematicTranslation({ x: next.x, y: next.y + FOOT, z: next.z });
  }

  /** Lean on loose packages, with a person's strength rather than a bulldozer's. */
  private pushBoxes(dt: number) {
    const speed = this.speed;
    if (speed < 0.2) return;
    const dx = this.velocity.x / speed, dz = this.velocity.z / speed;
    for (let i = 0; i < this.controller.numComputedCollisions(); i++) {
      const hit = this.controller.computedCollision(i), body = hit?.collider?.parent();
      if (!hit || !body?.isDynamic() || !((hit.collider!.collisionGroups() >>> 16) & Layer.Cargo)) continue;
      if (Math.abs(hit.normal1.y) > 0.6 || hit.normal1.x * dx + hit.normal1.z * dz > -0.3) continue; // underfoot, or a glancing touch
      const v = body.linvel(), short = speed * 0.8 - (v.x * dx + v.z * dz);
      const j = Math.min(PUSH * dt, body.mass() * Math.max(0, short));
      body.applyImpulse({ x: dx * j, y: 0, z: dz * j }, true);
    }
  }

  /** Fell off the pier into deep water. */
  get sunk() { return this.active && this.p1.y < -1.5; }
  /** Somewhere sound to stand: here, or if you're in the air or the water, the last such place. */
  get footing() { return this.grounded && this.p1.y > 0.4 ? this.p1 : this.lastDry; }
  washAshore() { this.teleport(this.lastDry.clone().setY(this.lastDry.y + 0.1)); }

  /** How far above the ground the surface is drawn here. */
  raise: (x: number, z: number) => number = () => 0;
  /** `alpha` is how far we are between physics steps. */
  update(dt: number, alpha: number) {
    if (!this.active) return;
    this.position.lerpVectors(this.p0, this.p1, alpha);
    this.model.group.position.copy(this.position);
    if (this.grounded) this.model.group.position.y += this.raise(this.position.x, this.position.z);
    this.model.group.rotation.set(0, this.yaw, 0);
    this.model.update(dt, { speed: this.going, grounded: this.grounded, rising: this.fall, carrying: this.carrying, aloft: this.aloft, seated: false, steer: 0, hold: this.carrying && !this.aloft ? this.grip : undefined });
  }
}
