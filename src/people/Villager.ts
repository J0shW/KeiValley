import { Vector3 } from 'three';
import { angleDelta, damp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import { CharacterModel } from '../player/CharacterModel';
import { CHARACTER } from './bonds';
import type { VillagerDef } from './cast';

const HALF = 0.52, RADIUS = 0.24, STROLL = 0.95;

/** Someone who lives here: potters about, notices you, and turns to talk. */
export class Villager {
  readonly model: CharacterModel;
  readonly position = new Vector3();
  talking = false;
  raining = false;
  /** Asleep indoors: nobody to see or bump into. */
  indoors = false;
  private spot = 'day';
  private body: RAPIER.RigidBody;
  private yaw: number;
  private restYaw: number;
  private speed = 0;
  private route: Vector3[] = [];
  private leg = 1;
  private pause = 4;
  private shadows = true;

  constructor(readonly def: VillagerDef, physics: Physics, private ground: (x: number, z: number) => number) {
    this.model = new CharacterModel(def.look);
    this.yaw = this.restYaw = def.yaw;
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    physics.world.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(groups(Layer.Thin, ALL)), this.body);
    this.workday();
  }

  /** Minding the shop, so to speak. */
  get atWork() { return this.spot === 'day' && !this.indoors; }

  /** Their usual spot. */
  private workday() {
    const { x, z, yaw, stroll } = this.def;
    this.standAt(x, z, yaw);
    if (stroll) this.route = [this.position.clone(), new Vector3(stroll[0], 0, stroll[1])];
  }

  /** Where they ought to be by now. They only move house, so to speak, when you aren't there to see it. */
  follow(hour: number, player: Vector3, wanted: boolean, instantly = false) {
    const c = CHARACTER[this.def.id], within = (a: number, b: number) => (a < b ? hour >= a && hour < b : hour >= a || hour < b);
    const i = wanted ? -1 : c.hours.findIndex((h) => within(h.from, h.to)), asleep = !wanted && !!c.bed && within(...c.bed);
    const spot = asleep ? 'bed' : i < 0 ? 'day' : `h${i}`;
    if (spot === this.spot || this.talking) return;
    const h = c.hours[i], to = h ?? this.def, near = (x: number, z: number) => Math.hypot(x - player.x, z - player.z) < 38;
    if (!instantly && ((!this.indoors && near(this.position.x, this.position.z)) || (!asleep && near(to.x, to.z)))) return;
    this.spot = spot;
    this.indoors = asleep;
    this.body.setEnabled(!asleep);
    if (h) this.standAt(h.x, h.z, h.yaw); else this.workday();
  }

  /** Leave the timetable for a special occasion. */
  gather(x: number, z: number, yaw: number) { this.spot = 'away'; this.indoors = false; this.body.setEnabled(true); this.standAt(x, z, yaw); }

  /** Settle somewhere new. */
  private standAt(x: number, z: number, yaw: number) {
    this.route = [];
    this.position.set(x, this.ground(x, z), z);
    this.yaw = this.restYaw = yaw;
    this.sync(true);
  }

  private sync(jump = false) {
    const at = { x: this.position.x, y: this.position.y + HALF + RADIUS, z: this.position.z };
    if (jump) this.body.setTranslation(at, true); else this.body.setNextKinematicTranslation(at);
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.yaw;
  }

  update(dt: number, player: Vector3, truck: Vector3, truckSpeed: number) {
    const away = this.position.distanceTo(player);
    this.model.group.visible = away < 110 && !this.indoors;
    if (!this.model.group.visible) return;
    if (this.shadows !== away < 45) {
      this.shadows = away < 45;
      this.model.group.traverse((o) => (o.castShadow = this.shadows));
    }

    const noticed = away < 5.5, toPlayer = Math.atan2(player.x - this.position.x, player.z - this.position.z);
    let want = this.restYaw, go = 0;
    if (this.talking) want = toPlayer;
    else if (this.route.length) {
      want = this.yaw;
      const goal = this.route[this.leg], dx = goal.x - this.position.x, dz = goal.z - this.position.z, left = Math.hypot(dx, dz);
      const truckNear = Math.abs(truckSpeed) > 0.5 && this.position.distanceTo(truck) < 7;
      if (this.pause > 0) this.pause -= noticed ? 0 : dt;
      else if (left < 0.25) { this.leg = 1 - this.leg; this.pause = 5 + Math.random() * 6; }
      else { want = Math.atan2(dx, dz); if (!noticed && !truckNear) go = STROLL; }
    }
    this.yaw += angleDelta(this.yaw, want) * damp(this.talking ? 5 : 3, dt);
    this.speed += (go - this.speed) * damp(6, dt);
    if (this.speed > 0.02) {
      this.position.x += Math.sin(this.yaw) * this.speed * dt;
      this.position.z += Math.cos(this.yaw) * this.speed * dt;
      this.position.y = this.ground(this.position.x, this.position.z);
    }
    this.sync();
    const gaze = noticed ? angleDelta(this.yaw, toPlayer) : 0;
    this.model.update(dt, {
      speed: this.speed, grounded: true, rising: 0, carrying: false, seated: false, steer: 0,
      talking: this.talking ? 1 : 0, umbrella: this.raining, gaze: Math.abs(gaze) < 1.9 ? gaze : 0,
    });
  }
}
