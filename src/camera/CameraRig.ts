import { PerspectiveCamera, Vector3 } from 'three';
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
}

const SENSITIVITY = 0.0023;
const WALK = { dist: 4.1, height: 1.38, fov: 52 };
/** Portrait phones widen the lens until at least this much (degrees) fits across. */
const MIN_ACROSS = 40;
const DRIVE = { dist: 4.7, height: 1.5, fov: 56 };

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
  private ready = false;

  constructor(private physics: Physics, private terrain: Terrain) {}

  /** Horizontal heading the player should treat as "forward". */
  get heading() { return this.yaw; }
  get look() { return this.camera.getWorldDirection(new Vector3()); }
  /** Cut straight to the usual view of someone facing `yaw`, on foot or at the wheel. */
  cut(yaw: number, driving: boolean) {
    this.yaw = yaw;
    this.offset = 0;
    this.mix = driving ? 1 : 0;
    this.ready = false;
  }
  kick(amount: number) { this.shake = Math.min(1, this.shake + amount); }

  update(dt: number, s: CameraSubject, look: { x: number; y: number }, wheel: number) {
    this.zoomGoal = clamp(this.zoomGoal * (1 + wheel * 0.09), 0.62, 1.9);
    this.zoom = lerp(this.zoom, this.zoomGoal, damp(8, dt));

    // Mode blend: constant duration, eased at both ends
    this.mix = clamp(this.mix + (s.driving ? dt : -dt) / 1.1, 0, 1);
    const m = smoothstep(0, 1, this.mix);

    const moved = Math.abs(look.x) + Math.abs(look.y) > 0;
    this.lookIdle = moved ? 0 : this.lookIdle + dt;
    this.pitch = clamp(this.pitch + look.y * SENSITIVITY, -0.35, 1.25);
    if (s.driving) {
      this.offset -= look.x * SENSITIVITY;
      this.smoothSpeed = lerp(this.smoothSpeed, s.truckSpeed, damp(3, dt));
      const rolling = smoothstep(0.6, 5, Math.abs(this.smoothSpeed));
      const recentre = smoothstep(0.9, 2.2, this.lookIdle) * rolling;
      this.offset = angleDelta(0, this.offset) * (1 - damp(2.2, dt) * recentre);
      this.pitch = lerp(this.pitch, 0.2, damp(1.6, dt) * recentre);
      this.yaw += angleDelta(this.yaw, s.truckYaw + this.offset) * (moved ? 1 : damp(lerp(1.6, 5, m), dt));
    } else {
      this.yaw -= look.x * SENSITIVITY;
      // Entering the truck should start from wherever we're looking now.
      this.offset = angleDelta(s.truckYaw, this.yaw);
      this.lookIdle = 10;
      this.smoothSpeed = 0;
    }

    const speedK = m * clamp(Math.abs(this.smoothSpeed) / 17, 0, 1);
    const goal = s.walker.clone().setY(s.walker.y + WALK.height).lerp(s.truck.clone().setY(s.truck.y + DRIVE.height), m);
    this.shoulder = lerp(this.shoulder, s.aiming && !s.driving ? 1 : 0, damp(5, dt));
    goal.x -= Math.cos(this.yaw) * this.shoulder * 0.62;
    goal.z += Math.sin(this.yaw) * this.shoulder * 0.62;
    goal.y += this.shoulder * 0.28;
    if (!this.ready) { this.focus.copy(goal); this.ready = true; }
    // Horizontal follow is tight; vertical is soft so kerbs and suspension don't jiggle the view.
    this.focus.x = lerp(this.focus.x, goal.x, damp(lerp(22, 30, m), dt));
    this.focus.z = lerp(this.focus.z, goal.z, damp(lerp(22, 30, m), dt));
    this.focus.y = lerp(this.focus.y, goal.y, damp(lerp(12, 9, m), dt));

    const want = lerp(WALK.dist, DRIVE.dist + speedK * 0.5, m) * this.zoom;
    const cp = Math.cos(this.pitch), back = new Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    const clear = this.clearDistance(back, want);
    // Snap in when something blocks the view, drift back out afterwards.
    this.dist = clear < this.dist ? lerp(this.dist, clear, damp(26, dt)) : lerp(this.dist, clear, damp(3.2, dt));

    const cam = this.camera;
    cam.position.copy(this.focus).addScaledVector(back, this.dist);
    cam.position.y = Math.max(cam.position.y, this.terrain.heightAt(cam.position.x, cam.position.z) + 0.35, 0.3);
    this.shake *= 1 - damp(7, dt);
    const t = performance.now() * 0.04;
    cam.position.y += Math.sin(t) * this.shake * 0.05;
    cam.position.x += Math.sin(t * 1.3) * this.shake * 0.03;
    // Toe in from the shoulder so the view centre crosses the player's path about 1.8 m ahead.
    const toe = this.shoulder * 0.62 * (this.dist / (this.dist + 1.8));
    cam.lookAt(this.focus.x + Math.cos(this.yaw) * toe, this.focus.y + m * 0.25, this.focus.z - Math.sin(this.yaw) * toe);
    const across = 2 * Math.atan(Math.tan((MIN_ACROSS * Math.PI) / 360) / cam.aspect) * (180 / Math.PI);
    const fov = Math.max(lerp(WALK.fov, DRIVE.fov, m), across) + speedK * 6;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  private clearDistance(back: Vector3, want: number) {
    const hit = this.physics.world.castShape(
      this.focus, { x: 0, y: 0, z: 0, w: 1 }, back, new RAPIER.Ball(0.18), 0, want, true, undefined, groups(ALL, Layer.Static));
    return hit ? Math.max(0.7, hit.time_of_impact) : want;
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
