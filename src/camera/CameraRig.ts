import { Euler, PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three';
import { angleDelta, clamp, damp, lerp, smoothstep } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Terrain } from '../world/Terrain';

export interface CameraSubject {
  /** 0 on foot, 1 driving. The rig eases between the two itself. */
  driving: boolean;
  /** Carrying something: look over the shoulder so the drop spot isn't hidden. */
  aiming: boolean;
  walker: Vector3;
  truck: Vector3;
  truckYaw: number;
  truckSpeed: number;
  /** The truck as drawn, for views fixed to it. */
  body: Object3D;
  /** Sit back this far instead, to take in more than one person. */
  from?: number;
  /** Nothing to sit in, so always from behind. */
  open?: boolean;
  /** On foot, but aboard something: swing round behind it as it goes. */
  trail?: { yaw: number; pace: number };
}

const SENSITIVITY = 0.0023;
const WALK = { dist: 4.1, height: 1.38, fov: 52 };
/** Portrait phones widen the lens until at least this much (degrees) fits across. */
const MIN_ACROSS = 40;
const DRIVE = { fov: 56 };

export type DrivingView = 'close' | 'far' | 'cab' | 'front';
type Chase = { name: string; dist: number; height: number };
/** Fixed to the truck: where the eye is, its lens, and how far it can turn from straight ahead. */
type Mounted = { name: string; eye: Vector3; fov: number; turn: number; tilt: number };
/** Every way to watch the road, in the order the view key steps through them. */
export const VIEWS: Record<DrivingView, Chase | Mounted> = {
  close: { name: 'Close behind', dist: 4.7, height: 1.5 },
  far: { name: 'Further back', dist: 7.8, height: 1.9 },
  cab: { name: "Driver's seat", eye: new Vector3(-0.32, 1.43, 0.74), fov: 64, turn: 2.3, tilt: 0.17 },
  front: { name: 'Front bumper', eye: new Vector3(0, 0.95, 1.78), fov: 62, turn: 1.2, tilt: 0 },
};
/** Where the pitch settles at the wheel. */
const LEVEL = 0.2;
/** How much of a hill the view leans with. More going down, or the truck hides the road; less going up, where you want to see over the top. */
const DOWN = 1.7, UP = 0.6;

/** Other ways of looking at the same thing, when something is in the way: turned a little, and lower or higher. */
const AROUND: [yaw: number, pitch: number][] = [[0, 0], [0, -0.14], [0, -0.28], [0.17, 0], [-0.17, 0], [0.36, 0], [-0.36, 0], [0.24, -0.16], [-0.24, -0.16], [0, 0.35], [0, 0.7], [0.5, 0.35], [-0.5, 0.35], [0, 1], [0.95, 0.3], [-0.95, 0.3]];
/** With their back to a wall: any nearer and there'd be nothing in the picture but hair. */
const NEAREST = 0.75;
const BALL = new RAPIER.Ball(0.18), STILL = { x: 0, y: 0, z: 0, w: 1 }, ROUND = new Vector3();

/**
 * One orbit camera for everything. On foot the mouse owns the heading; at the wheel it trails
 * the truck and any mouse look gently recentres. Changing mode blends every parameter, so
 * there is never a cut.
 */
export class CameraRig {
  readonly camera = new PerspectiveCamera(WALK.fov, innerWidth / innerHeight, 0.12, 5000);
  yaw = 0;
  pitch = 0.22;
  private zoom = 1;
  private zoomGoal = 1;
  private mix = 0;
  private focus = new Vector3();
  private dist = WALK.dist;
  private lookIdle = 10;
  private offset = 0;
  private smoothSpeed = 0;
  private shake = 0;
  private shoulder = 0;
  /** Rises on a long easy stretch: the view drops back and takes it in. */
  private calm = 0;
  /** How far the view has turned into the bend. */
  private bend = 0;
  /** How steeply the road falls away in front of the view, in radians. */
  private fall = 0;
  private up = new Vector3();
  private lastYaw = 0;
  private trailing = 10;
  private ready = false;
  /** Peering round something: how far, where to, how long it has been in the way, or out of it, when to look again, and how long something has hung behind them. */
  private peek = { yaw: 0, pitch: 0, to: AROUND[0], bad: 0, good: 0, next: 0, hung: 0 };
  /** 0 behind the truck, 1 riding on it. */
  private aboard = 0;
  private mount = VIEWS.cab as Mounted;
  private chase = { ...(VIEWS.close as Chase) };
  private eye = new Vector3();
  private turn = new Quaternion();
  private angles = new Euler(0, 0, 0, 'YXZ');
  view: DrivingView = 'close';
  /** Swipes and mouse travel are multiplied by this. */
  sensitivity = 1;
  /** Looking out through the windscreen. */
  get inCab() { return this.view === 'cab' && this.aboard > 0.5; }

  constructor(private physics: Physics, private terrain: Terrain) {}

  /** Horizontal heading the player should treat as "forward". */
  get heading() { return this.yaw; }
  get look() { return this.camera.getWorldDirection(new Vector3()); }
  /** Cut straight to the usual view of someone facing `yaw`, on foot or at the wheel. */
  cut(yaw: number, driving: boolean, open = false) {
    this.yaw = yaw;
    this.offset = 0;
    this.mix = driving ? 1 : 0;
    this.aboard = driving && !open && 'eye' in VIEWS[this.view] ? 1 : 0;
    this.ready = false; Object.assign(this.peek, { yaw: 0, pitch: 0, to: AROUND[0], bad: 0, good: 0, next: 0, hung: 0 });
  }
  /** How far off whoever it's following is. */
  get room() { return this.dist; }
  kick(amount: number) { this.shake = Math.min(1, this.shake + amount); }

  update(dt: number, s: CameraSubject, look: { x: number; y: number }, wheel: number) {
    this.zoomGoal = clamp(this.zoomGoal * (1 + wheel * 0.09), 0.62, 1.9);
    this.zoom = lerp(this.zoom, this.zoomGoal, damp(8, dt));

    // Mode blend: constant duration, eased at both ends
    this.mix = clamp(this.mix + (s.driving ? dt : -dt) / 1.1, 0, 1);
    const m = smoothstep(0, 1, this.mix);
    const v = VIEWS[s.open && 'eye' in VIEWS[this.view] ? 'close' : this.view], mounted = 'eye' in v;
    if (mounted) this.mount = v;
    else { this.chase.dist = lerp(this.chase.dist, v.dist, damp(5, dt)); this.chase.height = lerp(this.chase.height, v.height, damp(5, dt)); }
    const riding = s.driving && mounted && this.mix > 0.5;
    this.aboard = clamp(this.aboard + (riding ? dt : -dt) / 0.45, 0, 1);
    look = { x: look.x * this.sensitivity, y: look.y * this.sensitivity };

    const moved = Math.abs(look.x) + Math.abs(look.y) > 0;
    this.lookIdle = moved ? 0 : this.lookIdle + dt;
    this.pitch = clamp(this.pitch + look.y * SENSITIVITY, -0.35, 1.25);
    if (s.driving) {
      this.offset -= look.x * SENSITIVITY;
      this.smoothSpeed = lerp(this.smoothSpeed, s.truckSpeed, damp(3, dt));
      const rolling = smoothstep(0.6, 5, Math.abs(this.smoothSpeed));
      const recentre = smoothstep(0.9, 2.2, this.lookIdle) * rolling;
      this.offset = angleDelta(0, this.offset) * (1 - damp(2.2, dt) * recentre);
      this.pitch = lerp(this.pitch, LEVEL, damp(1.6, dt) * recentre);
      if (riding) {
        // Settle facing forwards, then turn your head as far as a neck goes
        if (this.aboard < 1) { this.offset *= 1 - damp(9, dt); this.pitch = lerp(this.pitch, LEVEL, damp(9, dt)); }
        else this.offset = clamp(this.offset, -this.mount.turn, this.mount.turn);
        this.pitch = clamp(this.pitch, LEVEL - 0.6, LEVEL + 0.7);
      }
      const turning = clamp(angleDelta(this.lastYaw, s.truckYaw) / Math.max(dt, 1e-3), -1, 1), easy = Math.abs(this.smoothSpeed) > 9 && Math.abs(turning) < 0.16 && this.lookIdle > 3;
      this.calm = clamp(this.calm + (easy ? dt / 6 : -dt / 2.2), 0, 1);
      this.bend = lerp(this.bend, clamp(turning * 0.34, -0.2, 0.2) * smoothstep(5, 11, Math.abs(this.smoothSpeed)) * smoothstep(0.8, 2, this.lookIdle), damp(1.8, dt));
      this.yaw += angleDelta(this.yaw, s.truckYaw + this.offset + (riding ? 0 : this.bend)) * (moved ? 1 : damp(lerp(1.6, 5, m), dt));
    } else {
      this.yaw -= look.x * SENSITIVITY;
      this.trailing = moved ? 0 : this.trailing + dt;
      if (s.trail) this.yaw += angleDelta(this.yaw, s.trail.yaw) * damp(1.5, dt) * smoothstep(1.4, 2.8, this.trailing) * smoothstep(0.4, 1.6, s.trail.pace);
      // Entering the truck should start from wherever we're looking now.
      this.offset = angleDelta(s.truckYaw, this.yaw);
      this.lookIdle = 10;
      this.smoothSpeed = this.calm = this.bend = 0;
    }
    this.lastYaw = s.truckYaw;

    const speedK = m * clamp(Math.abs(this.smoothSpeed) / 17, 0, 1);
    const goal = s.walker.clone().setY(s.walker.y + WALK.height).lerp(s.truck.clone().setY(s.truck.y + this.chase.height + smoothstep(0, 1, this.calm) * 0.3), m);
    this.shoulder = lerp(this.shoulder, s.aiming && !s.driving ? 1 : 0, damp(5, dt));
    goal.x -= Math.cos(this.yaw) * this.shoulder * 0.62;
    goal.z += Math.sin(this.yaw) * this.shoulder * 0.62;
    goal.y += this.shoulder * 0.28;
    // Off the tilt of the truck, whichever way the view happens to be facing. On its side, it says nothing about the road
    const n = this.up.set(0, 1, 0).applyQuaternion(s.body.quaternion), falls = m > 0 && n.y > 0.8 ? clamp(Math.atan2(n.x * Math.sin(this.yaw) + n.z * Math.cos(this.yaw), n.y), -0.3, 0.3) : 0;
    this.fall = this.ready ? lerp(this.fall, falls, damp(2, dt)) : falls;
    // Never from inside the wall they're standing against
    if (this.shoulder > 0.02 && m < 1) { const from = ROUND.copy(s.walker); from.y += WALK.height; const to = goal.clone().sub(from), far = to.length(); if (far > 0.01) goal.copy(from).addScaledVector(to.divideScalar(far), this.reach(from, to, far, Layer.Static)); }
    const fresh = !this.ready; if (fresh) { this.focus.copy(goal); this.ready = true; }
    // Horizontal follow is tight; vertical is soft so kerbs and suspension don't jiggle the view.
    this.focus.x = lerp(this.focus.x, goal.x, damp(lerp(22, 30, m), dt));
    this.focus.z = lerp(this.focus.z, goal.z, damp(lerp(22, 30, m), dt));
    this.focus.y = lerp(this.focus.y, goal.y, damp(lerp(12, 9, m), dt));

    const want = lerp(s.from ?? WALK.dist, this.chase.dist + speedK * 0.5 + smoothstep(0, 1, this.calm) * 1.5, m) * this.zoom;
    const pace = s.driving ? Math.abs(this.smoothSpeed) : 0;
    const tilt = clamp(this.pitch + this.fall * (this.fall > 0 ? DOWN : UP) * m, -0.35, 1.25);
    this.peer(dt, tilt, want, pace, fresh, moved);
    const back = this.along(this.yaw + this.peek.yaw, tilt + this.peek.pitch, new Vector3());
    const wall = this.reach(this.focus, back, want, Layer.Static), clear = Math.min(wall, this.under(back, want, pace, fresh ? 9 : dt));
    // At once for a wall, or there'd be a moment inside it. Gently for a roof, and back out again
    this.dist = fresh ? clear : clear < this.dist ? Math.min(wall, lerp(this.dist, clear, damp(5, dt))) : lerp(this.dist, clear, damp(3.2, dt));

    const cam = this.camera;
    cam.position.copy(this.focus).addScaledVector(back, this.dist);
    cam.position.y = Math.max(cam.position.y, this.terrain.groundAt(cam.position.x, cam.position.z, this.focus.y) + 0.35, 0.3);
    this.shake *= 1 - damp(7, dt);
    const t = performance.now() * 0.04;
    cam.position.y += Math.sin(t) * this.shake * 0.05;
    cam.position.x += Math.sin(t * 1.3) * this.shake * 0.03;
    // Toe in from the shoulder so the view centre crosses the player's path about 1.8 m ahead.
    const toe = this.shoulder * 0.62 * (this.dist / (this.dist + 1.8));
    cam.lookAt(this.focus.x + Math.cos(this.yaw) * toe, this.focus.y + m * 0.25, this.focus.z - Math.sin(this.yaw) * toe);
    const a = smoothstep(0, 1, this.aboard);
    if (a > 0) {
      const { eye, turn, tilt } = this.mount, b = s.body;
      this.eye.copy(eye).applyQuaternion(b.quaternion).add(b.position);
      this.eye.y += Math.sin(t) * this.shake * 0.015;
      this.angles.set(LEVEL - tilt - this.pitch, Math.PI + clamp(this.offset, -turn, turn), 0);
      this.turn.setFromEuler(this.angles).premultiply(b.quaternion);
      cam.position.lerp(this.eye, a);
      cam.quaternion.slerp(this.turn, a);
      if (a === 1) this.yaw = s.truckYaw + this.offset;
    }
    const across = 2 * Math.atan(Math.tan((MIN_ACROSS * Math.PI) / 360) / cam.aspect) * (180 / Math.PI);
    const fov = Math.max(lerp(lerp(WALK.fov, DRIVE.fov, m), this.mount.fov, a), across) + speedK * lerp(6, 3, a);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  private along(yaw: number, pitch: number, out: Vector3) { const p = clamp(pitch, -0.35, 1.3), c = Math.cos(p); return out.set(-Math.sin(yaw) * c, Math.sin(p), -Math.cos(yaw) * c); }
  /** How far back there's room, up to `want`. */
  private reach(from: Vector3, back: Vector3, want: number, what: number | 'screens', inside = true): number {
    const hit = (what === 'screens' ? this.physics.screens : this.physics.world).castShape(from, STILL, back, BALL, 0, want, inside, undefined, what === 'screens' ? undefined : groups(ALL, what));
    // Touching something already, so all that says is that they're standing in it. See what's past it
    if (hit && inside && hit.time_of_impact < 0.02) return Math.max(NEAREST, this.reach(from, back, want, what, false));
    return hit ? Math.max(NEAREST, hit.time_of_impact) : want;
  }
  /** Stay this side of a roof, and of a post if it's the camera that's up against it. Not for what they're only walking past, or what's right at their shoulder. */
  private under(back: Vector3, want: number, pace: number, dt: number) {
    const roof = this.reach(this.focus, back, want, 'screens', false), post = pace < 3 ? this.reach(this.focus, back, want, Layer.Thin, false) : want;
    const near = Math.min(roof > want * 0.35 ? roof : want, post > want * 0.55 ? post : want);
    this.peek.hung = near < want ? Math.min(1, this.peek.hung + dt) : Math.max(0, this.peek.hung - dt * 2); return this.peek.hung > 0.22 ? near : want;
  }
  /** Look for a clearer view if this one is no good, and go back to the usual one as soon as it is. */
  private peer(dt: number, tilt: number, want: number, pace: number, fresh: boolean, moved: boolean) {
    const { peek } = this;
    if ((peek.next -= dt) <= 0 || fresh) {
      peek.next = 0.1;
      const worth = ([yaw, pitch]: [number, number]) => {
        const back = this.along(this.yaw + yaw, tilt + pitch, ROUND), open = Math.min(this.reach(this.focus, back, want, Layer.Static), this.reach(this.focus, back, want, 'screens', false)), post = pace < 3 ? this.reach(this.focus, back, open, Layer.Thin, false) : open;
        // A post close to them hides them; one close to the camera only costs the room behind it
        return (post > want * 0.55 ? post : open) / want - (post <= want * 0.55 && post < open ? 0.3 : 0) - Math.abs(yaw) * 0.4 - Math.abs(pitch) * 0.45;
      };
      const usual = worth(AROUND[0]);
      if (usual > 0.9) { peek.bad = 0; if ((peek.good += 0.1) > 0.35) peek.to = AROUND[0]; }
      else if ((peek.good = 0, peek.bad += 0.1) > 0.35 || fresh) {
        let best = peek.to, top = worth(best) + 0.14; for (const way of AROUND) { const k = worth(way); if (k > top) { top = k; best = way; } } peek.to = best;
      }
    }
    const k = fresh ? 1 : damp(moved ? 2 : 3, dt); peek.yaw = lerp(peek.yaw, peek.to[0], k); peek.pitch = lerp(peek.pitch, peek.to[1], k);
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
