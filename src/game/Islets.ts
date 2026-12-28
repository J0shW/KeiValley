import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3, type Scene } from 'three';
import { seeded } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import { Beast, type BeastKind } from '../world/Beast';
import { stoneLantern, torii } from '../world/Buildings';
import { ISLETS, type IsletId } from '../world/islets';
import { Kit } from '../world/Kit';
import { rockModel, TINTS, trees } from '../world/Vegetation';
import { GOODS, type GoodId } from './goods';
import type { State } from './State';

const FISH: GoodId[] = ['sardine', 'mackerel', 'squid', 'trout', 'seabream', 'yellowtail'];
/** Times fed before one of them comes along. */
export const CREW = 3;
const SEEN = 380;
const { turtle: T, cats: C, bell: B } = ISLETS;
/** Where things stand, on each. */
export const DRIFTWOOD = { x: T.x + 2.4, z: T.z + 1.8, yaw: 1.15 };
const HUT = { x: C.x - 3, z: C.z - 3.5, yaw: 0.75 }, DISH = { x: C.x + 1.9, z: C.z + 1.2 }, BELL = { x: B.x - 4, z: B.z };
const PEN: { kind: BeastKind; home: [number, number, number]; mood: 'sit' | 'curl' }[] = [
  { kind: 'cat-ginger', home: [3.4, 2.6, 0.9], mood: 'sit' }, { kind: 'cat-tabby', home: [-0.6, 0.4, 1.4], mood: 'curl' }, { kind: 'cat-patch', home: [4.9, -2.6, 2.2], mood: 'curl' }, { kind: 'cat-grey', home: [-5.6, 3.1, 0.3], mood: 'sit' },
];
const AFTER = ['They eat in order of seniority. It is not clear who decided that.', 'The ginger one walks you back to the water, a few steps ahead, as if showing you out.', 'The ginger one walks down to the skiff, gets in, and sits in the bow. That appears to be settled, then.'];

/** What there is on three small islands: a pine and somewhere to sit, a bell, and some cats. */
export class Islets {
  private group = new Group();
  private built = false;
  private cats: { beast: Beast; at: typeof PEN[number]; t: number }[] = [];
  private meal: Mesh; private eating = 0; private bell = new Group(); private swing = 0;
  onFeed: (line: string, crew: boolean) => void = () => {};
  onNothing: () => void = () => {};
  onRing: (first: boolean) => void = () => {};
  onMew: () => void = () => {};

  constructor(private state: State, private scene: Scene, spots: Spots, private physics: Physics, private ground: (x: number, z: number) => number) {
    this.meal = new Mesh(new SphereGeometry(0.075, 12, 8).scale(1, 0.4, 1.6), new MeshStandardMaterial({ color: '#8fa6b2', roughness: 0.5 })); this.meal.visible = false; this.group.add(this.meal); scene.add(this.group);
    spots.add({ ...DISH, r: 2.2, prompt: () => { if (this.eating > 0) return null; const f = this.treat; return this.fed ? null : f ? `Put down a ${GOODS[f].name} for the cats` : 'Look at the empty dish'; }, use: () => this.feed() });
    spots.add({ x: BELL.x + 1.5, z: BELL.z + 0.4, r: 2.3, prompt: () => (this.swing > 0.05 ? null : 'Ring the bell'), use: () => { const first = this.state.s.rang !== this.state.s.day; this.swing = 1; this.state.s.rang = this.state.s.day; this.onRing(first); } });
  }
  get log() { return (this.state.s.cats ??= { times: 0, day: 0 }); }
  private get fed() { return this.log.day === this.state.s.day; }
  private get treat() { return FISH.find((f) => this.state.has(f)); }
  get crewed() { return (this.state.s.cats?.times ?? 0) >= CREW; }
  private feed() {
    const f = this.treat; if (!f) { this.onNothing(); return; }
    this.state.take(f, 1); this.log.day = this.state.s.day; this.log.times++; this.eating = 14;
    (this.meal.material as MeshStandardMaterial).color.set(GOODS[f].color); this.meal.visible = true; this.meal.scale.setScalar(1);
    this.onFeed(AFTER[Math.min(this.log.times, AFTER.length) - 1], this.log.times === CREW);
  }
  forget() { this.eating = 0; this.meal.visible = false; this.swing = 0; this.settle(); }

  // ---- building ----
  private build() {
    this.built = true;
    const kit = new Kit(this.physics), y = this.ground, r = seeded(77), stone = rockModel(), stones: Matrix4[] = [];
    let pines = 0;
    const set = (x: number, z: number, ry: number, fn: () => void) => kit.at(x, y(x, z), z, ry, fn);
    const rock = (x: number, z: number, s: number, solid = s > 0.9) => { const g = y(x, z); stones.push(new Matrix4().compose(new Vector3(x, g - s * 0.12, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.28), new Vector3(s * (0.9 + r() * 0.4), s * (0.7 + r() * 0.5), s))); if (solid) kit.at(x, g, z, 0, () => kit.solid(s * 1.3, s * 1.1, s * 1.3, 0, s * 0.3, 0)); };
    const ring = (id: IsletId, n: number, size: number, skip: (a: number) => boolean) => { const { x, z, rx, rz } = ISLETS[id]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + r() * 0.3, k = 0.9 + r() * 0.17; if (!skip(a)) rock(x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k, size * (0.5 + r())); } };
    const pine = (x: number, z: number, s: number, ry: number, lean = 0) => { const g = new Group(), { trunk, leaves } = trees().pine; for (const p of [trunk, leaves]) { const m = new InstancedMesh(p.near, p.mat, 1); m.setMatrixAt(0, new Matrix4()); if (p === leaves) m.setColorAt(0, new Color(TINTS.pine[pines++ % 2])); m.castShadow = m.receiveShadow = true; g.add(m); } g.position.set(x, y(x, z) - 0.05, z); g.rotation.set(0, ry, lean); g.scale.setScalar(s); this.group.add(g); kit.at(x, y(x, z), z, 0, () => kit.solid(0.4 * s, 2.4, 0.4 * s, 0, 1.2, 0)); };

    // Turtle Islet: a pine that has had a hard time of it, a beam from some old boat, and a fire long out
    pine(T.x - 3.4, T.z - 1.6, 1.12, 0.6, 0.06); pine(T.x - 7.6, T.z + 2.4, 0.7, 2.2);
    set(DRIFTWOOD.x, DRIFTWOOD.z, DRIFTWOOD.yaw, () => { kit.cyl('timber', '#a39682', 0.2, 0.24, 3.1, 0, 0.22, 0, { rz: Math.PI / 2 + 0.02, seg: 12 }); kit.solid(3, 0.5, 0.4, 0, 0.2, 0); kit.cyl('timber', '#978a76', 0.05, 0.09, 0.8, -1.25, 0.5, -0.12, { rz: 0.5, rx: -0.4, seg: 8 }); kit.cyl('timber', '#978a76', 0.03, 0.06, 0.55, 1.1, 0.5, -0.18, { rz: -0.7, seg: 7 }); });
    set(DRIFTWOOD.x + 1.9, DRIFTWOOD.z + 0.85, 0.3, () => { for (let i = 0; i < 9; i++) kit.geo('stone', i % 2 ? '#8f8a7e' : '#7c776d', new SphereGeometry(0.13, 8, 6).scale(1.2, 0.75, 1), Math.cos(i * 0.7) * 0.44, 0.05, Math.sin(i * 0.7) * 0.44); for (let i = 0; i < 4; i++) kit.cyl('timber', '#2e2724', 0.035, 0.045, 0.6, 0, 0.1, 0, { rx: 1.35, ry: i * 0.8, seg: 7 }); });
    // The turtle: a hump of rock with a head
    { const x = T.x - 15.5, z = T.z + 6; rock(x, z, 2.6); rock(x - 2.9, z + 1.2, 1.1); rock(x + 1.4, z + 2, 0.7); rock(x - 0.8, z - 2.3, 0.7); }
    ring('turtle', 20, 0.9, (a) => a < 1.3 || a > 5.4);

    // Cat Islet: a net store nobody uses, with a cushion that somebody does
    set(HUT.x, HUT.z, HUT.yaw, () => {
      const boards = ['#8b7a64', '#97866e', '#7f6f5b'];
      kit.box('timber', '#7a6a56', 3.5, 0.16, 2.9, 0, 0.16, 0); kit.solid(3.3, 2.2, 2.2, 0, 1.2, -0.3);
      for (let i = 0; i < 11; i++) { kit.box('planks', boards[i % 3], 0.3, 1.9 + (i % 4) * 0.012, 0.05, -1.5 + i * 0.3, 1.18, -1.36); if (i < 4 || i > 6) kit.box('planks', boards[(i + 1) % 3], 0.3, 1.9, 0.05, -1.5 + i * 0.3, 1.18, 0.8); }
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) kit.box('planks', boards[(i + 2) % 3], 0.05, 1.9 + (0.9 - Math.abs(i * 0.31 - 0.92)) * 0.36, 0.31, s * 1.64, 1.18 + (0.9 - Math.abs(i * 0.31 - 0.92)) * 0.18, -1.21 + i * 0.31);
      kit.box('plain', '#2b2622', 0.92, 1.85, 0.05, 0, 1.12, 0.74);
      for (const s of [-1, 1]) kit.box('metal', s > 0 ? '#7f7468' : '#75808a', 3.9, 0.05, 1.62, 0, 2.42, -0.28 + s * 0.74, { rx: s * 0.36 });
      kit.box('planks', '#a88f6c', 3.4, 0.06, 0.85, 0, 0.4, 1.28); for (const s of [-1, 1]) kit.box('timber', '#7a6a56', 0.08, 0.34, 0.08, s * 1.5, 0.2, 1.6);
      kit.geo('plain', '#b5523f', new SphereGeometry(0.34, 16, 9).scale(1, 0.24, 0.9), 0.95, 0.47, 1.25); kit.geo('plain', '#4a7488', new SphereGeometry(0.32, 16, 9).scale(1, 0.24, 0.9), -0.85, 0.47, 1.28);
      kit.geo('plain', '#4f7d72', new SphereGeometry(0.6, 14, 8, 0, 6.29, 0, 1.57).scale(1.2, 0.7, 1), 2.6, 0.02, 0.2); for (let i = 0; i < 4; i++) kit.geo('plain', '#e08a3c', new SphereGeometry(0.12, 10, 7), 2.1 + i * 0.34, 0.34 - Math.abs(i - 1.5) * 0.1, 0.62);
      kit.cyl('timber', '#7a6a56', 0.045, 0.05, 2.3, -2.5, 1.15, 0.9, { thin: true }); kit.cyl('timber', '#7a6a56', 0.045, 0.05, 2.3, -4.6, 1.15, 0.5, { thin: true });
      kit.cyl('timber', '#8b7a64', 0.02, 0.02, 2.2, -3.55, 2.05, 0.7, { rz: Math.PI / 2, ry: -0.19 }); for (let i = 0; i < 5; i++) kit.geo('plain', i % 2 ? '#a9b3b2' : '#c2b9a2', new SphereGeometry(0.1, 9, 6).scale(0.5, 1.6, 0.28), -4.3 + i * 0.38, 1.87, 0.55 + i * 0.075);
    });
    set(DISH.x, DISH.z, 0.4, () => { kit.cyl('plain', '#e9e4d6', 0.17, 0.12, 0.06, 0, 0.035, 0, { seg: 20 }); kit.cyl('plain', '#3f6f8f', 0.145, 0.145, 0.006, 0, 0.066, 0, { seg: 20 }); });
    this.meal.position.set(DISH.x, y(DISH.x, DISH.z) + 0.09, DISH.z);
    pine(C.x - 9.5, C.z + 4.4, 0.95, 1.9, -0.05); pine(C.x + 7.8, C.z - 9, 0.8, 4); pine(C.x - 7.4, C.z - 9.6, 1.05, 0.2);
    ring('cats', 24, 0.8, (a) => a < 0.95 || a > 5.7);

    // Bell Rock: up the easy side, through the gate
    set(B.x + 9.5, B.z + 1.4, Math.PI / 2 - 0.1, () => torii(kit, 0.86));
    for (let i = 0; i < 7; i++) set(B.x + 8 - i * 1.35, B.z + 1.3 - i * 0.12, 0.05 * (i % 3), () => kit.box('stone', '#a29d90', 0.55, 0.16, 1.25, 0, 0.03, 0));
    set(BELL.x, BELL.z, Math.PI / 2, () => {
      kit.box('stone', '#a09b8e', 2.1, 0.34, 1.9, 0, 0.06, 0, { solid: true });
      for (const s of [-1, 1]) for (const k of [-1, 1]) kit.cyl('timber', '#6a4d38', 0.075, 0.09, 2.3, s * 0.78, 1.3, k * 0.6, { rz: s * 0.05, thin: true });
      for (const k of [-1, 1]) kit.box('timber', '#6a4d38', 1.75, 0.12, 0.1, 0, 2.28, k * 0.58); kit.box('timber', '#6a4d38', 0.14, 0.15, 1.5, 0, 2.38, 0);
      for (const s of [-1, 1]) kit.box('tiles', '#56616a', 1.35, 0.08, 2.1, s * 0.56, 2.66, 0, { rz: -s * 0.42 }); kit.box('tiles', '#4a545c', 0.16, 0.12, 2.16, 0, 2.93, 0);
    });
    { const k = new Kit(null, Infinity); k.cyl('metal', '#54705f', 0.27, 0.33, 0.62, 0, -0.52, 0, { seg: 26 }); k.geo('metal', '#5b7866', new SphereGeometry(0.27, 22, 10, 0, 6.29, 0, 1.57).scale(1, 0.6, 1), 0, -0.21, 0); k.cyl('metal', '#48604f', 0.35, 0.35, 0.05, 0, -0.81, 0, { seg: 26 }); k.cyl('metal', '#48604f', 0.285, 0.285, 0.03, 0, -0.36, 0, { seg: 26 }); k.cyl('metal', '#3c3a36', 0.02, 0.02, 0.2, 0, -0.03, 0); k.cyl('plain', '#d8c9a2', 0.018, 0.018, 0.75, 0, -1.1, 0); k.geo('plain', '#c8412e', new SphereGeometry(0.05, 9, 7), 0, -1.46, 0); k.build(this.bell);
      this.bell.position.set(BELL.x, y(BELL.x, BELL.z) + 2.32, BELL.z); this.bell.traverse((m) => { m.castShadow = true; }); this.group.add(this.bell); }
    set(BELL.x + 2.6, BELL.z + 2.5, 0, () => stoneLantern(kit, 0, 0));
    pine(B.x - 7.5, B.z - 7, 0.82, 0.8, 0.08);
    ring('bell', 26, 1.35, (a) => a < 0.45 || a > 5.95); for (let i = 0; i < 9; i++) { const a = 1.2 + i * 0.5; rock(B.x - 4 + Math.cos(a) * 7.5, B.z + Math.sin(a) * 8, 0.6 + r() * 0.9); }

    kit.build(this.group);
    const m = new InstancedMesh(stone.near, stone.mat, stones.length); stones.forEach((s, i) => m.setMatrixAt(i, s)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m);
    for (const at of PEN) this.cats.push({ beast: new Beast(at.kind, this.scene, 1), at, t: at.home[2] });
    this.settle();
    return kit.lamps;
  }
  private settle() { for (const c of this.cats) { const [x, z, yaw] = c.at.home, wx = C.x + x, wz = C.z + z; c.beast.place(wx, this.ground(wx, wz), wz, yaw); c.beast.mood = c.at.mood; } }

  update(dt: number, eye: Vector3, you: Vector3 | null, bow: Vector3 | null, bowYaw: number) {
    const near = Math.hypot(eye.x - -1335, eye.z - -1190) < SEEN;
    this.group.visible = near;
    if (near && !this.built) this.build();
    if (!this.built) return;
    this.swing *= Math.exp(-dt * 0.45); this.bell.rotation.x = Math.sin((this.sway += dt) * 3.4) * this.swing * 0.3;
    const close = Math.hypot(eye.x - C.x, eye.z - C.z) < 130;
    if (this.eating > 0) { this.eating -= dt; this.meal.scale.setScalar(Math.max(0.05, this.eating / 14)); if (this.eating <= 0) this.meal.visible = false; }
    this.cats.forEach((c, i) => {
      const b = c.beast, crew = i === 0 && this.crewed;
      // She goes wherever the skiff goes, facing forwards
      if (crew && this.eating <= 0) { b.group.visible = !!bow; if (bow) { b.at.copy(bow); b.yaw = bowYaw; b.mood = 'sit'; b.speed = 0; b.gaze = Math.sin(this.sway * 0.4) * 0.7; b.update(dt); } return; }
      b.group.visible = close; if (!close) return;
      c.t += dt; b.gaze = 0;
      const gap = you ? Math.hypot(you.x - b.at.x, you.z - b.at.z) : 99, facing = you ? Math.atan2(you.x - b.at.x, you.z - b.at.z) : 0, glance = Math.atan2(Math.sin(facing - b.yaw), Math.cos(facing - b.yaw));
      if (this.eating > 0) {
        const a = 0.6 + i * 1.5, there = b.go(DISH.x + Math.sin(a) * 0.36, DISH.z + Math.cos(a) * 0.36, 2.2, dt, this.ground);
        b.mood = there ? 'root' : 'idle'; if (there) { b.rest(dt); b.turn(a + Math.PI, dt, 6); }
      } else if (you && gap < 15 && this.log.times > 0 && i < 3) { // Friends come and see, and sit down just out of reach
        const a = facing + Math.PI + (i - 1) * 0.7, there = gap < 1.5 || b.go(you.x + Math.sin(a) * 1.35, you.z + Math.cos(a) * 1.35, 1.5, dt, this.ground);
        b.mood = there ? 'sit' : 'idle'; if (there) { b.rest(dt); b.turn(facing, dt); b.gaze = glance; }
        if ((this.mewIn -= dt) < 0) { this.mewIn = 5 + Math.random() * 9; this.onMew(); }
      } else {
        const [x, z, yaw] = c.at.home, home = b.go(C.x + x, C.z + z, 1, dt, this.ground);
        b.mood = home ? (gap < 9 ? 'sit' : c.at.mood) : 'idle'; if (home) { b.rest(dt); b.turn(gap < 9 ? facing : yaw, dt); if (gap < 9) b.gaze = glance; }
      }
      b.update(dt);
    });
  }
  private sway = 0; private mewIn = 3;
}
