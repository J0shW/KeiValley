import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3, type Material, type Scene } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp } from '../core/math';
import { mergeByMaterial } from '../core/merge';
import type { Spots } from '../interaction/Spots';
import type { Truck } from '../vehicle/Truck';
import { muck } from '../vehicle/wear';
import type { Dust } from '../world/Dust';
import { by } from '../world/layout';
import type { State } from './State';

/** Standpipes with a hose on: at home, and round the side of the petrol station. */
const TAPS = [by('home', 9.4, 1.2, -Math.PI / 2), by('petrol', -9.6, 3.4, Math.PI / 2)];
const REACH = 9, SECONDS = 3;

/** Mud on the truck: how it gets there, and how it comes off. */
export class Wash {
  private going = 0;
  onStart: () => void = () => {};
  onDone: () => void = () => {};

  constructor(private state: State, private truck: Truck, private dust: Dust, scene: Scene, spots: Spots, ground: (x: number, z: number) => number) {
    for (const t of TAPS) {
      const tap = standpipe(); tap.position.set(t.x, ground(t.x, t.z), t.z); tap.rotation.y = t.yaw; scene.add(tap);
      spots.add({ x: t.x + Math.sin(t.yaw) * 0.7, z: t.z + Math.cos(t.yaw) * 0.7, r: 1.8, prompt: () => (muck.value > 0.1 && !this.going && this.far(t) < REACH ? 'Hose the truck down' : null), use: () => { this.going = SECONDS; this.from.set(t.x, ground(t.x, t.z) + 0.95, t.z); this.onStart(); } });
    }
  }
  private from = new Vector3();
  private far(t: { x: number; z: number }) { const p = this.truck.model.group.position; return Math.hypot(p.x - t.x, p.z - t.z); }

  /** Make the truck match the saved state. */
  restore() { this.going = 0; muck.value = this.state.s.muck ?? 0; this.truck.model.setMuck(muck.value); }

  update(dt: number, rain: number) {
    const { truck } = this, was = muck.value, v = Math.abs(truck.speed);
    // The faster you go through it, the more of it you wear. Rain takes a little back, on a clean road
    const flung = truck.mire > 0.06 ? truck.mire * clamp((v - 1) / 9, 0, 1) / 9 : -(rain * (truck.wheels[2].surface === 'paved' ? 0.3 + v / 14 : 0)) / 160;
    muck.value = clamp(muck.value + flung * dt, 0, 1);
    if (this.going > 0) {
      this.going -= dt;
      muck.value = Math.max(0, muck.value - (dt / SECONDS) * 1.05);
      for (let i = 0; i < 6; i++) {
        const at = truck.toWorld(new Vector3((Math.random() - 0.5) * 1.5, 0.3 + Math.random() * 1.2, -1.6 + Math.random() * 3.2)), away = at.clone().sub(this.from).setY(0).normalize();
        this.dust.emit(at, away.multiplyScalar(-0.7).setY(0.7), '#dfeaf0', 0.1 + Math.random() * 0.24, 0.5, 0.5, 5);
        const k = Math.random(), jet = this.from.clone().lerp(at, k); jet.y += Math.sin(k * Math.PI) * 0.7;
        this.dust.emit(jet, at.sub(this.from).multiplyScalar(0.7), '#e8f1f5', 0.1, 0.65, 0.22, 2);
      }
      if (this.going <= 0) { muck.value = 0; this.onDone(); }
    }
    if (muck.value !== was) { this.state.s.muck = +muck.value.toFixed(3) || undefined; truck.model.setMuck(muck.value); }
  }
}

function standpipe() {
  const g = new Group(), m = (color: string, roughness = 0.8, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const wood = m('#7d6248', 0.9), brass = m('#b08f4c', 0.35, 0.7), green = m('#3f7a5c', 0.55), zinc = m('#aeb6b7', 0.4, 0.6), stone = m('#a5a196', 0.95), sponge = m('#e0b84a', 1);
  const add = (geo: Mesh['geometry'], mat: Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); };
  add(new RoundedBoxGeometry(0.11, 1.05, 0.11, 2, 0.015), wood, 0, 0.52, 0); add(new RoundedBoxGeometry(0.62, 0.09, 0.5, 2, 0.02), stone, 0, 0.04, 0.24);
  add(new CylinderGeometry(0.016, 0.016, 0.16, 12), brass, 0, 0.86, 0.12, Math.PI / 2); add(new CylinderGeometry(0.02, 0.02, 0.08, 12), brass, 0, 0.83, 0.19); add(new CylinderGeometry(0.036, 0.036, 0.012, 14), brass, 0, 0.92, 0.14);
  for (let i = 0; i < 4; i++) add(new TorusGeometry(0.17 + (i % 2) * 0.014, 0.014, 8, 28), green, 0.075 + i * 0.024, 0.6, 0.02, 0, Math.PI / 2, 0);
  add(new CylinderGeometry(0.014, 0.014, 0.3, 8), green, 0.05, 0.71, 0.13, 0.5, 0, 0.3);
  add(new CylinderGeometry(0.14, 0.11, 0.24, 20), zinc, -0.33, 0.12, 0.2); add(new TorusGeometry(0.13, 0.005, 6, 20, Math.PI), zinc, -0.33, 0.24, 0.2, 0.9); add(new RoundedBoxGeometry(0.12, 0.05, 0.08, 2, 0.015), sponge, -0.3, 0.25, 0.22, 0.2, 0.5, 0.1);
  mergeByMaterial(g); g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return g;
}
