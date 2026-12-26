import { Object3D, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TruckModel } from '../../src/vehicle/TruckModel';
import { Island } from '../../src/world/Island';
import { QUAY } from '../../src/world/layout';
import { shared } from '../../src/world/materials';
import { Sky } from '../../src/world/Sky';
import { Weather, type WeatherKind } from '../../src/world/Weather';
import { Match, type Look } from './match';
import { Physics } from './physics';

export type Spot = 'yard' | 'harbour' | 'farm';
export type Light = 'day' | 'evening';
type Stand = [x: number, z: number, turn: number];
/** Where everyone stands. `eye` is x, height above the ground there, z. */
interface Place { eye: Stand; stand: [Stand, Stand, Stand]; truck: Stand }
export const PLACES: Record<Spot, Place> = {
  yard: { eye: [70.4, 1.55, 119.0], stand: [[68.1, 113.7, 0.3], [69.4, 114.1, 0.15], [70.6, 113.6, 0]], truck: [71.6, 109.4, -0.6] },
  harbour: { eye: [60.6, 1.55, 139.2], stand: [[54.6, 142, 1.95], [55.1, 140.7, 1.8], [54.6, 139.4, 1.7]], truck: [49.6, 142.9, 1.25] },
  farm: { eye: [-54.6, 1.55, 49.4], stand: [[-57, 44, 0.3], [-55.7, 44.4, 0.15], [-54.5, 43.9, 0]], truck: [-53.6, 40, -0.7] },
};
const LIGHT: Record<Light, [number, WeatherKind]> = { day: [10.2, 'fair'], evening: [17.6, 'fair'] };

/** The island from the game, built by the game's own code. Only the people in it are new. */
export class World {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(52, 1, 0.1, 1600);
  readonly orbit: OrbitControls;
  readonly weather = new Weather();
  readonly island: Island;
  readonly truck = new TruckModel();
  private sky: Sky;
  private dress: Match;
  private time = 0;
  private goal: { eye: Vector3; at: Vector3 } | null = null;
  private ray = new Vector3();

  constructor(private renderer: WebGLRenderer, phone: boolean) {
    this.sky = new Sky(this.scene, renderer);
    this.island = new Island(new Physics(), phone ? 1 : 2);
    this.island.setDetail(phone ? 0.8 : 1, false);
    this.dress = new Match(this.island.group);
    this.truck.update(0);
    this.scene.add(this.island.group, this.truck.group);
    this.truck.group.traverse((o: Object3D) => { if ((o as { isLight?: boolean }).isLight) o.visible = false; });
    const o = (this.orbit = new OrbitControls(this.camera, renderer.domElement));
    o.enabled = false; o.enableDamping = true; o.dampingFactor = 0.09; o.enablePan = false; o.minDistance = 0.8; o.maxDistance = 13; o.minPolarAngle = 0.9; o.maxPolarAngle = 1.62; o.rotateSpeed = 0.6;
    o.addEventListener('start', () => (this.goal = null));
  }
  ground(x: number, z: number) { return x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1 ? QUAY.y : this.island.terrain.heightAt(x, z); }
  light(l: Light) { [this.weather.hour] = LIGHT[l]; this.weather.set(LIGHT[l][1], true, 1e9); }
  match(look: Look) { this.dress.set(look); }
  visit(s: Spot) {
    const [x, z, yaw] = PLACES[s].truck, g = this.truck.group, a = this.ground(x + Math.sin(yaw), z + Math.cos(yaw)), b = this.ground(x - Math.sin(yaw), z - Math.cos(yaw));
    g.rotation.set(Math.atan2(b - a, 2), yaw, 0, 'YXZ'); g.position.set(x, (a + b) / 2, z);
    for (let i = 0; i < 4; i++) this.truck.setWheel(i, 0.29, i < 2 ? 0.3 : 0, i);
  }
  go(eye: Vector3, at: Vector3, now: boolean) {
    const a = Math.atan2(eye.x - at.x, eye.z - at.z), o = this.orbit;
    o.minAzimuthAngle = -Infinity; o.maxAzimuthAngle = Infinity;
    if (now) { this.camera.position.copy(eye); o.target.copy(at); this.goal = null; o.update(); } else this.goal = { eye, at };
    this.middle = a;
  }
  private middle = 0;
  render(dt: number) {
    const c = this.camera, o = this.orbit, t = o.target;
    if (this.goal) {
      const k = 1 - Math.exp(-dt * 4), { eye, at } = this.goal; t.lerp(at, k); c.position.lerp(eye, k);
      if (c.position.distanceTo(eye) < 0.01) this.goal = null;
    }
    o.update();
    // Stay out of the houses behind, and above the grass
    if (!this.goal) {
      const d = c.position.clone().sub(t), r = Math.hypot(d.x, d.z), a = Math.atan2(d.x, d.z), off = Math.atan2(Math.sin(a - this.middle), Math.cos(a - this.middle)), lim = 1.25;
      if (Math.abs(off) > lim) { const b = this.middle + Math.sign(off) * lim; c.position.x = t.x + Math.sin(b) * r; c.position.z = t.z + Math.cos(b) * r; }
      c.position.y = Math.max(c.position.y, this.ground(c.position.x, c.position.z) + 0.35);
      c.lookAt(t);
    }
    this.time += dt; shared.uTime.value = this.time;
    const hour = this.weather.hour; this.weather.update(dt); this.weather.hour = hour; // the light holds still for a portrait
    c.getWorldDirection(this.ray).setY(0).normalize();
    this.sky.update(t.clone().addScaledVector(this.ray, 20), c, this.weather);
    this.island.update(this.time, c.position, this.ray, t, this.weather.dark, this.renderer.domElement.height);
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.render(this.scene, c);
  }
}
