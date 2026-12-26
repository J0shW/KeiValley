import { Bone as Joint, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { clamp, damp, lerp } from '../core/math';
import { ARM_OUT, BONES, figureSteps, HIP, PARENT, REST, type Bone, type Look } from './figure';
import { personMaterial } from './skin';

export type { Look } from './figure';

export interface Pose {
  speed: number; grounded: boolean; rising: number; carrying: boolean; seated: boolean; steer: number;
  /** 0..1, hands moving as they speak. */
  talking?: number;
  /** Turn of the head relative to the body. */
  gaze?: number;
  /** Umbrella up. */
  umbrella?: boolean;
  /** Something their hands are busy with. */
  doing?: Doing;
  /** Things in hand, right then left, in world space, and how firmly (0..1). */
  hold?: { at: Vector3[]; sure: number };
}
/** Little bits of business people do on their own. */
export type Doing = 'idle' | 'wave' | 'sweep' | 'dig' | 'lookOut' | 'stretch' | 'write' | 'drink' | 'sit' | 'cheer';

/** How far away the finer mesh is worth drawing. */
const CLOSE = 9;

/** Wrist to the middle of the palm, in metres. */
const PALM = 0.07;
const REACHING = { to: new Vector3(), elbow: new Vector3(), fore: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3(), turn: new Quaternion() }, FRAME = new Matrix4();

/**
 * A person: one smooth sculpted mesh on a skeleton, animated procedurally. Origin at the feet,
 * facing +z. Used for the player and the villagers.
 */
export class CharacterModel {
  readonly group = new Group();
  private bones = {} as Record<Bone, Joint>;
  private fine: SkinnedMesh | null = null;
  private making: Generator<void, BufferGeometry> | null = null;
  private mesh: (g: BufferGeometry) => SkinnedMesh;
  private distance = 0;
  private plain: SkinnedMesh | null = null;
  private arms: { upper: Joint; lower: Joint; hand: Joint; side: number }[];
  private legs: { upper: Joint; lower: Joint; foot: Joint; side: number }[];
  private phase = 0;
  private time = Math.random() * 20;
  private run = 0;
  private air = 0;
  private carry = 0;
  private sit = 0;
  private talk = 0;
  private gaze = 0;
  private blink = 2;
  private act: Doing = 'idle';
  private busy = 0;
  private brolly: Group | null = null;
  private shelter = 0;
  private prop: Group | null = null;
  /** Stepped on each footfall, for audio. */
  footfalls = 0;

  /** Comes with a skeleton but no body yet: `sketch` and `refine` make that. */
  constructor(private look: Look = {}) {
    const size = (look.height ?? 1) * (look.child ? 0.72 : 1);
    for (const b of BONES) {
      const j = (this.bones[b] = new Joint()), p = PARENT[b];
      j.name = b;
      if (b.startsWith('arm')) { j.rotation.order = 'XZY'; j.rotation.z = (b === 'armL' ? 1 : -1) * ARM_OUT; }
      if (p) {
        // Children of an arm sit straight down it once the arm is turned
        if (/^(fore|hand)/.test(b)) j.position.y = -Math.hypot(REST[b][0] - REST[p][0], REST[b][1] - REST[p][1]);
        else j.position.set(REST[b][0] - REST[p][0], REST[b][1] - REST[p][1], REST[b][2] - REST[p][2]);
        this.bones[p].add(j);
      } else j.position.set(...REST[b]);
    }
    this.group.add(this.bones.hips);
    this.group.scale.setScalar(size);
    this.group.updateMatrixWorld(true);
    this.group.scale.setScalar(1); this.group.updateMatrixWorld(true);
    const skeleton = new Skeleton(BONES.map((b) => this.bones[b]));
    const pose = this.group.matrixWorld.clone();
    this.mesh = (g) => {
      const m = new SkinnedMesh(g, personMaterial());
      m.bind(skeleton, pose);
      m.castShadow = m.receiveShadow = true;
      g.computeBoundingSphere(); g.boundingSphere!.radius *= 1.3;
      m.boundingSphere = g.boundingSphere;
      this.group.add(m);
      return m;
    };
    this.group.scale.setScalar(size);
    const B = this.bones;
    if (look.child) B.head.scale.setScalar(1.28);
    this.arms = [{ upper: B.armR, lower: B.foreR, hand: B.handR, side: -1 }, { upper: B.armL, lower: B.foreL, hand: B.handL, side: 1 }];
    this.legs = [{ upper: B.legR, lower: B.shinR, foot: B.footR, side: -1 }, { upper: B.legL, lower: B.shinL, foot: B.footL, side: 1 }];
    if (look.umbrella) this.addBrolly(look.umbrella);
  }

  private addBrolly(color: string) {
    const u = (this.brolly = new Group()), dark = new MeshStandardMaterial({ color: '#2a2422', roughness: 0.4 });
    const add = (g: BufferGeometry, m: Material, y: number) => { const o = new Mesh(g, m); o.position.y = y; o.castShadow = true; u.add(o); };
    u.position.set(-0.15, 0.08, 0.31);
    u.rotation.set(-0.3, 0, -0.12);
    add(new CylinderGeometry(0.006, 0.006, 0.86, 8), dark, 0.33);
    add(new CylinderGeometry(0.013, 0.013, 0.12, 10), new MeshStandardMaterial({ color: '#7a5638', roughness: 0.6 }), -0.02);
    add(new SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, 0.95).scale(1, 0.72, 1), new MeshStandardMaterial({ color, roughness: 0.55, side: DoubleSide, flatShading: true }), 0.3);
    add(new CylinderGeometry(0.004, 0.006, 0.06, 6), dark, 0.77);
    u.visible = false;
    this.bones.chest.add(u);
  }

  /** Something held in the right hand, or nothing. */
  hold(what: Group | null) {
    if (this.prop === what) return;
    if (this.prop) this.bones.handR.remove(this.prop);
    this.prop = what;
    if (what) this.bones.handR.add(what);
  }

  /** Empty hands and no umbrella, for having their likeness taken. */
  pose(sitting: boolean) { for (const o of [this.brolly, this.prop]) if (o) { if (sitting) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was; } }
  /** Pick the mesh to suit the distance. */
  detail(distance: number) {
    this.distance = distance;
    if (this.fine) this.fine.visible = distance < CLOSE && !this.simple;
    if (this.plain) this.plain.visible = !this.fine?.visible;
  }
  /** Out of the way when you're looking through their eyes. */
  hideHead(on: boolean) { this.bones.head.scale.setScalar(on ? 0.001 : 1); }
  get sketched() { return !!this.plain; }
  /** Work on the simple mesh that does for a distance: a moment's worth, or the whole of it. */
  sketch(whole = false) {
    while (!this.plain) {
      const step = (this.making ??= figureSteps(this.look, 2)).next();
      if (step.done) { this.making = null; this.plain = this.mesh(step.value); this.shadows = this.shaded; this.detail(this.distance); }
      if (!whole) return;
    }
  }
  /** Struggling machines make do with the simple mesh, except for the player, who is always in view. */
  static light = false;
  lead = false;
  private get simple() { return CharacterModel.light && !this.lead; }
  get finished() { return !!this.fine || this.simple; }
  /** Work on the finer mesh for a moment. Called a little each frame, so nothing ever stalls. */
  refine() {
    if (this.finished) return;
    if (!this.plain) this.sketch(true);
    const step = (this.making ??= figureSteps(this.look)).next();
    if (!step.done) return;
    this.making = null;
    this.fine = this.mesh(step.value);
    this.shadows = this.shaded;
    this.detail(this.distance);
  }
  /** Bend an arm so its palm meets a point in the world. `a` blends from the pose it's in. */
  private reach(arm: { upper: Joint; lower: Joint; hand: Joint; side: number }, at: Vector3, a: number) {
    const chest = this.bones.chest, { to, elbow, fore, x, y, z, turn } = REACHING, from = arm.upper.position;
    chest.updateWorldMatrix(true, false);
    chest.worldToLocal(to.copy(at)).sub(from);
    const L1 = -arm.lower.position.y, L2 = -arm.hand.position.y, far = clamp(to.length() - PALM, 0.12, (L1 + L2) * 0.995);
    to.normalize();
    // Elbow hangs down and a little out
    elbow.set(arm.side * 0.45, -1, -0.15);
    elbow.addScaledVector(to, -elbow.dot(to)).normalize();
    const c = clamp((L1 * L1 + far * far - L2 * L2) / (2 * L1 * far), -1, 1);
    elbow.multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(to, c);
    fore.copy(to).multiplyScalar(far).addScaledVector(elbow, -L1).normalize();
    // The arm runs down its own -y and the elbow folds towards +z
    const bend = Math.acos(clamp(elbow.dot(fore), -1, 1));
    y.copy(elbow).negate();
    z.copy(fore).addScaledVector(elbow, -elbow.dot(fore)).normalize();
    x.crossVectors(y, z);
    arm.upper.quaternion.slerp(turn.setFromRotationMatrix(FRAME.makeBasis(x, y, z)), a);
    // and the wrist turns back so the palm lies on the line from the shoulder
    arm.hand.rotation.set(lerp(arm.hand.rotation.x, Math.acos(clamp(fore.dot(to), -1, 1)), a), 0, lerp(arm.hand.rotation.z, 0, a));
    arm.lower.rotation.set(lerp(arm.lower.rotation.x, -bend, a), 0, lerp(arm.lower.rotation.z, 0, a));
  }
  private shaded = true;
  set shadows(on: boolean) { this.shaded = on; for (const m of [this.plain, this.fine]) if (m) m.castShadow = on; }

  update(dt: number, p: Pose) {
    this.time += dt;
    const k = (rate: number) => damp(rate, dt), B = this.bones, doing = p.doing ?? 'idle';
    this.run = lerp(this.run, p.speed, k(10));
    this.air = lerp(this.air, p.grounded || p.seated ? 0 : 1, k(p.grounded ? 16 : 10));
    this.carry = lerp(this.carry, p.carrying ? 1 : 0, k(11));
    this.sit = lerp(this.sit, p.seated || (doing === 'sit' && p.speed < 0.1) ? 1 : 0, k(p.seated ? 9 : 4));
    this.talk = lerp(this.talk, p.talking ?? 0, k(5));
    this.gaze = lerp(this.gaze, clamp(p.gaze ?? 0, -1.1, 1.1), k(4));
    // One thing at a time: let go of the last before starting the next
    if (doing !== this.act) { this.busy = lerp(this.busy, 0, k(7)); if (this.busy < 0.04) this.act = doing; } else this.busy = lerp(this.busy, doing === 'idle' ? 0 : 1, k(4));

    this.shelter = lerp(this.shelter, p.umbrella ? 1 : 0, k(5));
    if (this.brolly) { this.brolly.visible = this.shelter > 0.05; this.brolly.scale.setScalar(0.2 + this.shelter * 0.8); }
    const move = clamp(this.run / 2.2, 0, 1), sprint = clamp((this.run - 3.4) / 2.6, 0, 1), t = this.time;
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * (this.run < 0.1 ? 0 : 3.6 + this.run * 1.5);
    if (Math.floor(this.phase / Math.PI) !== before && p.grounded && !p.seated && move > 0.3) this.footfalls++;
    const s = Math.sin(this.phase), c = Math.cos(this.phase), walk = move * (1 - this.air) * (1 - this.sit);
    const still = 1 - move, breathe = Math.sin(t * 1.6) * still, shift = Math.sin(t * 0.37) * still * (1 - this.sit);
    const stoop = this.look.stoop ?? 0, busy = this.busy * still, act = this.act;

    // Blink now and then; brows and mouth go with the voice
    if ((this.blink -= dt) < -0.13) this.blink = 1.6 + Math.random() * 4;
    B.eyes.scale.y = this.look.eyes === 'smile' ? 1 : this.blink < 0 ? 0.08 : 1;
    const voice = this.talk * Math.max(0, Math.sin(t * 11) * 0.6 + Math.sin(t * 17.3) * 0.5 + 0.1);
    B.mouth.scale.set(0.75 + voice * 0.25, 0.02 + voice, 1);
    B.brows.position.y = REST.brows[1] - REST.head[1] + (Math.sin(t * 1.9) * 0.5 + 0.5) * 0.004 * this.talk + this.air * 0.004;

    const drop = this.sit * (p.seated ? 0 : 0.36);
    B.hips.position.y = HIP - 0.012 * walk + Math.abs(c) * 0.028 * walk * (1 + sprint * 0.7) - drop;
    B.hips.position.x = shift * 0.014 + s * 0.012 * walk;
    B.hips.rotation.y = s * 0.12 * walk;
    B.hips.rotation.z = c * 0.03 * walk + shift * 0.03;
    let lean = lerp(stoop + (0.04 + sprint * 0.17) * walk - this.carry * 0.09 + breathe * 0.007, stoop * 0.5 - 0.06, this.sit), twist = 0, nod = 0;
    if (act === 'dig' || act === 'sweep') { lean += (act === 'dig' ? 0.34 + Math.sin(t * 2.4) * 0.16 : 0.12) * busy; twist = Math.sin(t * (act === 'dig' ? 2.4 : 1.7)) * (act === 'dig' ? 0.08 : 0.24) * busy; }
    if (act === 'stretch') lean -= 0.16 * busy;
    if (act === 'write') nod = 0.3 * busy;
    if (act === 'drink') nod = -Math.max(0, Math.sin(t * 0.9) - 0.7) * 0.6 * busy;
    B.spine.rotation.x = lean * 0.45; B.chest.rotation.x = lean * 0.55;
    const turn = -s * (0.17 + sprint * 0.12) * walk * (1 - this.carry * 0.8) + this.gaze * 0.24 + twist;
    B.spine.rotation.y = turn * 0.4; B.chest.rotation.y = turn * 0.6;
    B.spine.rotation.z = -shift * 0.03 - c * 0.018 * walk;
    B.chest.scale.set(1 + breathe * 0.006, 1, 1 + breathe * 0.013);
    B.head.rotation.y = lerp(s * 0.04 * walk + Math.sin(t * 0.43) * 0.14 * still * (1 - this.talk), p.steer * 0.7, p.steer ? this.sit : 0) + this.gaze * 0.74;
    B.head.rotation.x = -lean * 0.8 + nod + Math.sin(t * 5.2) * 0.03 * this.talk;
    B.head.rotation.z = Math.sin(t * 0.61) * 0.03 * still + Math.sin(t * 1.3) * 0.05 * this.talk;

    this.legs.forEach((leg, i) => {
      const f = i ? 1 : -1, swing = s * f, lift = Math.max(0, c * f), amp = 0.46 + sprint * 0.36, jump = i ? -0.75 : 0.15;
      const ux = lerp(lerp(-swing * amp * walk, jump * (p.rising > 0 ? 1 : 0.5), this.air), -1.45, this.sit), lx = lerp(lerp((lift * (0.85 + sprint * 0.6) + 0.06) * walk, i ? 1.1 : 0.55, this.air), 1.3, this.sit);
      leg.upper.rotation.x = ux; leg.lower.rotation.x = lx;
      leg.upper.rotation.z = lerp(leg.side * 0.035 - shift * 0.03, leg.side * 0.13, this.sit);
      leg.upper.rotation.y = leg.side * 0.1;
      leg.foot.rotation.x = lerp(clamp(-(ux + lx) * 0.75, -0.5, 0.5) + Math.max(0, -swing) * lift * 0.3 * walk, 0.1, this.sit);
    });
    const hands = this.look.hands ?? 'loose';
    this.arms.forEach((arm, i) => {
      const f = i ? -1 : 1, swing = s * f, side = arm.side;
      let ux = -swing * (0.42 + sprint * 0.5) * walk + 0.03, uy = 0, uz = side * (0.13 + breathe * 0.01 + sprint * 0.06), lx = -0.2 - (0.2 + sprint * 1.1) * walk, lz = 0;
      const set = (a: number, X: number, Y: number, Z: number, L: number) => { ux = lerp(ux, X, a); uy = lerp(uy, Y, a); uz = lerp(uz, side * Z, a); lx = lerp(lx, L, a); };
      if (hands === 'behind') { set(still, 0.5, 0, -0.02, -0.12); lz = -side * 0.75 * still; }
      if (hands === 'hips') set(still, 0.3, side * -1.35, 0.72, -1.42);
      if (busy > 0.01) {
        const a = busy;
        if (act === 'wave' && i === 0) { set(a, -0.2, 0, 2.35, -0.5); uz += side * Math.sin(t * 9) * 0.22 * a; }
        if (act === 'cheer') set(a, -0.3, 0, 2.5 + Math.sin(t * 8 + i) * 0.18, -0.3);
        if (act === 'sweep' || act === 'dig') { const w = Math.sin(t * (act === 'dig' ? 2.4 : 1.7)) * 0.2; set(a, i ? -0.95 + w : -0.55 + w, 0, i ? -0.18 : 0.02, i ? -0.75 : -0.55); }
        if (act === 'lookOut' && i === 0) set(a, -1.35, 0, 0.75, -2.0);
        if (act === 'stretch') set(a, -0.4, 0, 2.7 + Math.sin(t * 1.1) * 0.06, -0.35);
        if (act === 'write') set(a, i ? -0.62 : -0.7, 0, i ? -0.12 : -0.05, i ? -1.35 : -1.3 + Math.sin(t * 7) * 0.05);
        if (act === 'drink' && i === 0) { const up = Math.max(0, Math.sin(t * 0.9) - 0.55) * 2; set(a, lerp(-0.5, -0.95, up), 0, 0.02, lerp(-1.35, -1.95, up)); }
        lz *= 1 - a;
      }
      // Small, unhurried gestures while speaking
      const wave = Math.sin(t * 2.3 + i * 1.9) * 0.5 + 0.5, say = this.talk * (i ? 1 : 0.55) * (1 - this.shelter * (i ? 0 : 1));
      set(say, -0.35 - wave * 0.25, 0, 0.16, -1.1 - wave * 0.35); lz *= 1 - say;
      ux = lerp(ux, -0.5, this.air * 0.8); uz = lerp(uz, side * 0.6, this.air * 0.8);
      set(this.carry, -0.6 + Math.abs(c) * 0.03 * walk, 0, 0.12, -0.95); lz *= 1 - this.carry;
      if (this.brolly && i === 0) { set(this.shelter, -0.42, 0, 0.06, -1.72); lz *= 1 - this.shelter; }
      const lap = hands === 'lap' || !p.seated, down = this.sit * (1 - say) * (1 - busy * (act === 'sit' ? 0 : 1));
      ux = lerp(ux, lap ? -0.52 : -0.9 - p.steer * side * 0.35, down); uy = lerp(uy, 0, down); uz = lerp(uz, -side * 0.05, down); lx = lerp(lx, lap ? -0.95 : -0.62 + p.steer * side * 0.25, down); lz *= 1 - down;
      arm.upper.rotation.set(ux, uy, uz);
      arm.lower.rotation.set(lx, 0, lz);
      arm.hand.rotation.set(-0.08 * still, 0, -side * 0.06);
      if (p.hold) this.reach(arm, p.hold.at[side < 0 ? 0 : 1], p.hold.sure * this.sit);
    });
  }
}
