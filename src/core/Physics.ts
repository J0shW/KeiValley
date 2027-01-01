import RAPIER from '@dimforge/rapier3d-compat';
import { Object3D, Quaternion, Vector3 } from 'three';

export { RAPIER };

/** Collision layers. `Thin` is scenery (poles, trunks) the camera should ignore. `Folk` is everybody but you, and what they drive: nothing a wheel should ever climb. */
export const Layer = { Static: 1, Truck: 2, Cargo: 4, Player: 8, Thin: 16, Folk: 32 } as const;
export const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;
export const ALL = 0xffff;
export const SOLID = Layer.Static | Layer.Thin;
/**
 * People and other people's cars are moved, not pushed, so they'd shove with unlimited force. They're felt, but
 * never lean on the truck or its load: they step out of its way, or, for cars, `Traffic.bump` works out the knock.
 */
export const yielding = (d: RAPIER.ColliderDesc) => d.setCollisionGroups(groups(Layer.Folk, ALL)).setSolverGroups(groups(Layer.Folk, ALL & ~(Layer.Truck | Layer.Cargo)));

interface Tracked {
  body: RAPIER.RigidBody;
  object: Object3D;
  p0: Vector3; p1: Vector3;
  q0: Quaternion; q1: Quaternion;
}

/**
 * Fixed-step Rapier world. Bodies registered with `track` are rendered at an
 * interpolated pose so motion is smooth at any display refresh rate.
 */
export class Physics {
  static readonly STEP = 1 / 60;
  readonly world: RAPIER.World;
  readonly scenery: RAPIER.RigidBody;
  private tracked = new Map<number, Tracked>();
  private accumulator = 0;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = Physics.STEP;
    this.world.numSolverIterations = 6;
    this.scenery = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  }

  addStatic(desc: RAPIER.ColliderDesc, thin = false) {
    desc.setCollisionGroups(groups(thin ? Layer.Thin : Layer.Static, ALL)).setFriction(0.9);
    return this.world.createCollider(desc, this.scenery);
  }

  /** Things only the camera minds, in a world of their own: that way they cost nothing while everything else moves. */
  private sights = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private seen = new Set<RAPIER.Collider>();
  private stale = false;
  addSight(desc: RAPIER.ColliderDesc) { const c = this.sights.createCollider(desc); this.seen.add(c); this.stale = true; return c; }
  /** Take away a piece of scenery, whichever sort it is. */
  drop(c: RAPIER.Collider, wake = true) { if (this.seen.delete(c)) { this.sights.removeCollider(c, false); this.stale = true; } else this.world.removeCollider(c, wake); }
  /** Where the camera's way is barred by something to look at rather than to bump into. */
  get screens() { if (this.stale) { this.stale = false; this.sights.step(); } return this.sights; }

  track(body: RAPIER.RigidBody, object: Object3D) {
    this.tracked.set(body.handle, {
      body, object,
      p0: new Vector3(), p1: new Vector3(), q0: new Quaternion(), q1: new Quaternion(),
    });
    this.snap(body);
  }

  untrack(body: RAPIER.RigidBody) { this.tracked.delete(body.handle); }

  /** Call after teleporting a body, so it doesn't smear across the map for a frame. */
  snap(body: RAPIER.RigidBody) {
    const t = this.tracked.get(body.handle);
    if (!t) return;
    t.p1.copy(body.translation()); t.p0.copy(t.p1);
    t.q1.copy(body.rotation()); t.q0.copy(t.q1);
    t.object.position.copy(t.p1);
    t.object.quaternion.copy(t.q1);
  }

  /** How far rendering is between the last two steps, 0..1. */
  get alpha() { return this.accumulator / Physics.STEP; }

  /** Distance straight down to the first solid surface, ignoring the player. */
  rayDown(from: Vector3, max: number) {
    const hit = this.world.castRay(new RAPIER.Ray(from, { x: 0, y: -1, z: 0 }), max, true, undefined, groups(ALL, SOLID | Layer.Cargo));
    return hit ? hit.timeOfImpact : null;
  }

  /** `before` applies forces ahead of each step; `after` may correct poses before they are drawn. */
  update(dt: number, before: (dt: number) => void, after: () => void) {
    this.accumulator = Math.min(this.accumulator + dt, Physics.STEP * 5);
    while (this.accumulator >= Physics.STEP) {
      this.accumulator -= Physics.STEP;
      before(Physics.STEP);
      this.world.step();
      after();
      for (const t of this.tracked.values()) {
        t.p0.copy(t.p1); t.q0.copy(t.q1);
        t.p1.copy(t.body.translation());
        t.q1.copy(t.body.rotation());
      }
    }
    const a = this.accumulator / Physics.STEP;
    for (const t of this.tracked.values()) {
      if (!t.body.isEnabled()) continue;
      t.object.position.lerpVectors(t.p0, t.p1, a);
      t.object.quaternion.slerpQuaternions(t.q0, t.q1, a);
    }
  }
}
