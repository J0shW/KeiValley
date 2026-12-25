import {
  BufferGeometry, CapsuleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry, Vector2, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, lerp } from '../core/math';
import { mergeByMaterial } from '../core/merge';

export interface Pose { speed: number; grounded: boolean; rising: number; carrying: boolean; seated: boolean; steer: number }

const HIP = 0.74, THIGH = 0.34, SHIN = 0.34;

/**
 * Stylised farmer: straw hat, towel round the neck, rolled sleeves, rubber boots.
 * Animated procedurally from a handful of joints; origin at the feet, facing +z.
 */
export class CharacterModel {
  readonly group = new Group();
  private root = new Group();
  private torso = new Group();
  private head = new Group();
  private arms: { upper: Group; lower: Group; side: number }[] = [];
  private legs: { upper: Group; lower: Group; side: number }[] = [];
  private phase = 0;
  private time = 0;
  private run = 0;
  private air = 0;
  private carry = 0;
  private sit = 0;
  /** Stepped on each footfall, for audio. */
  footfalls = 0;

  constructor() {
    const mat = (color: string) => new MeshLambertMaterial({ color });
    const skin = mat('#e9b48c'), shirt = mat('#f4efe2'), trousers = mat('#3f5575'), boots = mat('#35473f'), hair = mat('#33261f');
    const straw = new MeshLambertMaterial({ color: '#e3c67c', side: DoubleSide }), band = mat('#c8412e'), towel = mat('#8fc1d4'), dark = mat('#2a201c'), blush = mat('#e39479');
    const add = (g: BufferGeometry, m: Material, p: Group, x = 0, y = 0, z = 0) => {
      const o = new Mesh(g, m);
      o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
      p.add(o);
      return o;
    };
    this.group.add(this.root);
    this.root.position.y = HIP;

    // Hips and torso
    add(new RoundedBoxGeometry(0.31, 0.2, 0.21, 4, 0.08), trousers, this.root, 0, 0.02, 0);
    this.root.add(this.torso);
    this.torso.position.y = 0.08;
    add(new LatheGeometry([[0, -0.03], [0.13, -0.02], [0.155, 0.08], [0.17, 0.24], [0.155, 0.35], [0.09, 0.42], [0, 0.43]].map(([x, y]) => new Vector2(x, y)), 20).scale(1.08, 1, 0.78), shirt, this.torso);
    // Bib overalls
    add(new RoundedBoxGeometry(0.23, 0.2, 0.05, 3, 0.02), trousers, this.torso, 0, 0.16, 0.115);
    for (const s of [-1, 1]) {
      add(new RoundedBoxGeometry(0.036, 0.24, 0.02, 2, 0.008), trousers, this.torso, s * 0.085, 0.31, 0.112).rotation.x = -0.24;
      add(new RoundedBoxGeometry(0.036, 0.34, 0.02, 2, 0.008), trousers, this.torso, s * 0.07, 0.25, -0.132).rotation.x = 0.1;
      add(new SphereGeometry(0.013, 8, 6), mat('#e2c25a'), this.torso, s * 0.085, 0.23, 0.144);
    }
    add(new TorusGeometry(0.095, 0.036, 8, 20).rotateX(Math.PI / 2).scale(1.05, 0.9, 0.95), towel, this.torso, 0, 0.41, 0.005);
    add(new RoundedBoxGeometry(0.06, 0.17, 0.03, 2, 0.012), towel, this.torso, 0.055, 0.32, 0.135).rotation.x = -0.2;

    // Head, a touch oversized
    this.torso.add(this.head);
    this.head.position.y = 0.46;
    add(new CylinderGeometry(0.05, 0.055, 0.08, 10), skin, this.head, 0, -0.02, 0);
    add(new SphereGeometry(0.15, 24, 18).scale(0.98, 1.03, 0.96), skin, this.head, 0, 0.13, 0.005);
    add(new SphereGeometry(0.158, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(-0.45), hair, this.head, 0, 0.14, -0.012);
    for (const s of [-1, 1]) {
      add(new SphereGeometry(0.03, 8, 6).scale(0.5, 1, 0.8), skin, this.head, s * 0.148, 0.115, 0);
      add(new SphereGeometry(0.0155, 10, 8).scale(1, 1.45, 0.6), dark, this.head, s * 0.052, 0.13, 0.143);
      add(new SphereGeometry(0.022, 8, 6).scale(1, 0.6, 0.25), blush, this.head, s * 0.085, 0.09, 0.126);
    }
    add(new SphereGeometry(0.014, 8, 6), skin, this.head, 0, 0.105, 0.153);
    // Straw hat
    const hat = new Group();
    hat.position.set(0, 0.2, -0.01);
    hat.rotation.x = -0.1;
    this.head.add(hat);
    add(new LatheGeometry([[0, 0.12], [0.07, 0.118], [0.125, 0.09], [0.15, 0.03], [0.158, 0], [0.22, -0.012], [0.285, -0.035], [0.29, -0.028], [0.22, -0.002], [0.16, 0.012]].map(([x, y]) => new Vector2(x, y)), 30), straw, hat);
    add(new CylinderGeometry(0.15, 0.16, 0.036, 26, 1, true), band, hat, 0, 0.022, 0);

    for (const s of [-1, 1]) {
      const upper = new Group(), lower = new Group();
      upper.position.set(s * 0.175, 0.335, 0);
      lower.position.y = -0.215;
      add(new CapsuleGeometry(0.052, 0.13, 5, 12), shirt, upper, 0, -0.07, 0);
      add(new CapsuleGeometry(0.036, 0.13, 5, 10), skin, upper, 0, -0.15, 0);
      add(new CapsuleGeometry(0.034, 0.16, 5, 10), skin, lower, 0, -0.09, 0);
      add(new SphereGeometry(0.046, 12, 9).scale(0.85, 1.1, 1), shirt, lower, 0, -0.215, 0.005); // work gloves
      upper.add(lower); this.torso.add(upper);
      this.arms.push({ upper, lower, side: s });
    }
    for (const s of [-1, 1]) {
      const upper = new Group(), lower = new Group();
      upper.position.set(s * 0.085, 0, 0);
      lower.position.y = -THIGH;
      add(new CapsuleGeometry(0.072, THIGH - 0.08, 5, 12), trousers, upper, 0, -THIGH / 2, 0);
      add(new CapsuleGeometry(0.06, 0.1, 5, 12), trousers, lower, 0, -0.06, 0);
      add(new CylinderGeometry(0.075, 0.066, 0.2, 14), boots, lower, 0, -0.2, 0);
      add(new RoundedBoxGeometry(0.115, 0.09, 0.24, 4, 0.04), boots, lower, 0, -SHIN + 0.0 - 0.015, 0.045);
      upper.add(lower); this.root.add(upper);
      this.legs.push({ upper, lower, side: s });
    }
    mergeByMaterial(this.group);
  }

  update(dt: number, p: Pose) {
    this.time += dt;
    const k = (rate: number) => damp(rate, dt);
    this.run = lerp(this.run, p.speed, k(10));
    this.air = lerp(this.air, p.grounded || p.seated ? 0 : 1, k(p.grounded ? 16 : 10));
    this.carry = lerp(this.carry, p.carrying ? 1 : 0, k(11));
    this.sit = lerp(this.sit, p.seated ? 1 : 0, k(9));

    const move = clamp(this.run / 2.2, 0, 1), sprint = clamp((this.run - 3.4) / 2.6, 0, 1);
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * (this.run < 0.1 ? 0 : 4.6 + this.run * 1.55);
    if (Math.floor(this.phase / Math.PI) !== before && p.grounded && !p.seated && move > 0.3) this.footfalls++;
    const s = Math.sin(this.phase), c = Math.cos(this.phase), walk = move * (1 - this.air) * (1 - this.sit);
    const breathe = Math.sin(this.time * 1.8) * (1 - move);

    const bob = Math.abs(c) * 0.035 * walk * (1 + sprint * 0.7);
    this.root.position.y = lerp(HIP - 0.012 * walk + bob, HIP, this.sit);
    this.root.rotation.y = s * 0.1 * walk;
    this.root.rotation.z = c * 0.025 * walk;
    this.torso.rotation.x = lerp((0.04 + sprint * 0.16) * walk - this.carry * 0.09 + breathe * 0.008, -0.04, this.sit);
    this.torso.rotation.y = -s * (0.17 + sprint * 0.1) * walk * (1 - this.carry * 0.8);
    this.torso.scale.y = 1 + breathe * 0.008;
    this.head.rotation.y = lerp(s * 0.07 * walk + Math.sin(this.time * 0.43) * 0.18 * (1 - move), p.steer * 0.7, this.sit);
    this.head.rotation.x = -this.torso.rotation.x * 0.7;

    this.legs.forEach((leg, i) => {
      const f = i ? 1 : -1, swing = s * f, lift = Math.max(0, c * f);
      const amp = 0.55 + sprint * 0.35;
      const jump = i ? -0.75 : 0.15;
      leg.upper.rotation.x = lerp(lerp(-swing * amp * walk, jump * (p.rising > 0 ? 1 : 0.5), this.air), -1.42, this.sit);
      leg.lower.rotation.x = lerp(lerp((lift * (0.85 + sprint * 0.6) + 0.06) * walk, i ? 1.1 : 0.55, this.air), 1.25, this.sit);
      leg.upper.rotation.z = lerp(0, leg.side * 0.13, this.sit);
    });
    this.arms.forEach((arm, i) => {
      const f = i ? -1 : 1, swing = s * f;
      let ux = -swing * (0.5 + sprint * 0.5) * walk, uz = arm.side * (0.09 + breathe * 0.012 + sprint * 0.06), lx = -0.18 - (0.25 + sprint * 1.05) * walk;
      ux = lerp(ux, -0.5, this.air * 0.8); uz = lerp(uz, arm.side * 0.75, this.air * 0.8);
      ux = lerp(ux, -0.68 + Math.abs(c) * 0.03 * walk, this.carry); uz = lerp(uz, arm.side * 0.12, this.carry); lx = lerp(lx, -0.95, this.carry);
      ux = lerp(ux, -0.95 - p.steer * arm.side * 0.35, this.sit); uz = lerp(uz, -arm.side * 0.05, this.sit); lx = lerp(lx, -0.62 + p.steer * arm.side * 0.25, this.sit);
      arm.upper.rotation.set(ux, 0, uz);
      arm.lower.rotation.x = lx;
    });
  }
}
