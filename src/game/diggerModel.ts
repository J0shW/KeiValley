import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeByMaterial } from '../core/merge';
import { earthMaterial } from '../vehicle/earth';

/** Lengths of the two halves of the arm, and where it's pinned to the machine: [out, up]. */
const BOOM = 2.75, STICK = 2.05, PIN = [0.62, 1.02];

/** A small yellow digger. The top turns on its tracks, and the arm goes wherever it's told. */
export class Digger {
  readonly group = new Group();
  readonly top = new Group();
  private boom = new Group();
  private stick = new Group();
  private bucket = new Group();
  private load: Mesh;

  constructor() {
    const std = (color: string, roughness = 0.55, metalness = 0.1) => new MeshStandardMaterial({ color, roughness, metalness });
    const yellow = std('#dba02c'), dark = std('#34373a', 0.8), rubber = std('#232323', 0.95), steel = std('#8d9192', 0.4, 0.6), seat = std('#3f3a36', 0.95), white = std('#ebe6da');
    const box = (g: Group, m: Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, r = 0.03) => { const o = new Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
    const rod = (g: Group, m: Material, r: number, l: number, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new Mesh(new CylinderGeometry(r, r, l, 16), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
    // Tracks, with their wheels showing, and a blade at the front
    const base = new Group();
    for (const k of [1, -1]) {
      box(base, rubber, 0.3, 0.42, 2, k * 0.62, 0.23, 0, 0, 0.19);
      for (const z of [-0.72, 0.72]) rod(base, dark, 0.15, 0.32, k * 0.62, 0.23, z, 0, Math.PI / 2);
      for (const z of [-0.32, 0, 0.32]) rod(base, dark, 0.075, 0.32, k * 0.62, 0.13, z, 0, Math.PI / 2);
      for (let i = 0; i < 11; i++) box(base, dark, 0.31, 0.03, 0.06, k * 0.62, 0.445, -0.78 + i * 0.156, 0, 0.008);
      box(base, dark, 0.09, 0.1, 0.62, k * 0.34, 0.24, 1.2);
    }
    box(base, dark, 1, 0.2, 1.1, 0, 0.32, 0); rod(base, steel, 0.4, 0.16, 0, 0.5, 0);
    box(base, yellow, 1.5, 0.34, 0.07, 0, 0.24, 1.5, -0.14);
    // The top: body, counterweight, and a roof on four posts
    const top = this.top; top.position.y = 0.58;
    box(top, dark, 1.34, 0.08, 1.7, 0, 0.03, -0.1);
    box(top, yellow, 1.36, 0.52, 0.72, 0, 0.32, -0.72, 0, 0.12); box(top, dark, 1.38, 0.2, 0.5, 0, 0.13, -0.84, 0, 0.09);
    box(top, yellow, 0.34, 0.36, 0.95, 0.5, 0.25, 0.12, 0, 0.06); box(top, yellow, 0.24, 0.3, 0.6, -0.55, 0.22, 0.2, 0, 0.06);
    for (let i = 0; i < 4; i++) box(top, dark, 0.02, 0.02, 0.4, 0.675, 0.28 + i * 0.06, -0.7, 0, 0.004);
    box(top, seat, 0.44, 0.12, 0.44, 0, 0.4, -0.12); box(top, seat, 0.42, 0.44, 0.1, 0, 0.66, -0.34, -0.1);
    for (const x of [0.56, -0.56]) for (const z of [0.5, -0.5]) box(top, dark, 0.045, 1.42, 0.045, x, 1.25, z);
    box(top, white, 1.3, 0.07, 1.3, 0, 1.98, 0, 0, 0.03);
    for (const x of [0.17, -0.17]) { rod(top, dark, 0.012, 0.34, x, 0.58, 0.38, 0.12); const n = new Mesh(new SphereGeometry(0.028, 12, 8), rubber); n.position.set(x, 0.75, 0.4); top.add(n); }
    box(top, dark, 0.3, 0.42, 0.3, 0, 0.25, 0.56);
    // The arm: everything runs along +y from its own pin
    const limb = (g: Group, len: number, w: number) => { box(g, yellow, w, len + 0.16, 0.2, 0, len / 2, 0, 0, 0.05); rod(g, steel, 0.05, w + 0.08, 0, 0, 0, 0, Math.PI / 2); rod(g, steel, 0.05, w + 0.08, 0, len, 0, 0, Math.PI / 2); };
    limb(this.boom, BOOM, 0.2); limb(this.stick, STICK, 0.16);
    rod(this.boom, dark, 0.05, 1.05, 0, BOOM * 0.45, 0.2, 0.1); rod(this.boom, steel, 0.028, 0.6, 0, BOOM * 0.72, 0.24, 0.06);
    rod(this.stick, dark, 0.045, 0.8, 0, STICK * 0.35, -0.17, -0.06); rod(this.stick, steel, 0.025, 0.55, 0, STICK * 0.68, -0.17, -0.03);
    const b = this.bucket, W = 0.62;
    // Open towards +z of its own, teeth along the lip
    for (const k of [1, -1]) { const s = new Mesh(new CylinderGeometry(0.27, 0.27, 0.025, 20, 1, false, 0, Math.PI), dark); s.position.set(k * W / 2, 0.27, -0.02); s.rotation.set(0, 0, Math.PI / 2); b.add(s); }
    const shell = new Mesh(new CylinderGeometry(0.27, 0.27, W, 20, 1, true, Math.PI / 2, Math.PI), dark); (shell.material as MeshStandardMaterial).side = 2; shell.rotation.z = Math.PI / 2; shell.rotation.y = 0; shell.position.set(0, 0.27, 0); b.add(shell);
    for (let i = 0; i < 5; i++) box(b, steel, 0.05, 0.13, 0.03, -W / 2 + 0.06 + i * 0.125, 0.58, 0.02);
    this.load = new Mesh(new SphereGeometry(0.27, 16, 10), earthMaterial()); this.load.scale.set(1.08, 0.95, 0.62); this.load.position.set(0, 0.27, 0.03);
    this.boom.position.set(0, PIN[1] - top.position.y, PIN[0]); this.stick.position.y = BOOM; this.bucket.position.y = STICK;
    this.boom.add(this.stick); this.stick.add(b); top.add(this.boom);
    this.group.add(base, top);
    for (const g of [base, top, this.boom, this.stick, b]) for (const o of g.children) o.castShadow = o.receiveShadow = true;
    mergeByMaterial(this.group);
    b.add(this.load); this.load.castShadow = true;
    this.group.traverse((o) => { if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true; });
  }

  /** Turn to `yaw`, and put the end of the arm `out` metres away and `up` above the ground. `curl` rolls the bucket: 0 hangs open, 1 is scooped up level. */
  reach(yaw: number, out: number, up: number, curl: number, full: boolean) {
    this.top.rotation.y = yaw;
    const x = out - PIN[0], y = up - PIN[1], d = Math.min(BOOM + STICK - 0.02, Math.max(1.0, Math.hypot(x, y))), lean = Math.atan2(x, y);
    const a = Math.acos((BOOM * BOOM + d * d - STICK * STICK) / (2 * BOOM * d)), e = Math.acos((BOOM * BOOM + STICK * STICK - d * d) / (2 * BOOM * STICK));
    this.boom.rotation.x = lean - a; this.stick.rotation.x = Math.PI - e;
    // The bucket keeps its angle to the ground, whatever the arm is doing
    this.bucket.rotation.x = Math.PI * (1.05 + curl * 0.42) - (lean - a) - (Math.PI - e);
    this.load.visible = full;
  }
}
