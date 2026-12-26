import { Bone as Joint, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { clamp, damp, lerp } from '../core/math';
import { bodyOf } from './bodies';
import { ARM_OUT, BONES, HIP, PARENT, rest, type Bone, type Look } from './rig';
import { personMaterial } from './skin';

export type { Look } from './rig';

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

export type Floor = (x: number, z: number, y: number) => number;

/** Beyond this nobody can see where a foot lands. */
const FEET_SEEN = 32;
/** Sole, from the ankle: how far down, and to the heel and the toe. */
const SOLE = 0.088, HEEL = -0.06, TOE = 0.15, SPOT = new Vector3();
/** Ends of a long tool: where the upper hand holds it, and where it meets the ground. */
const TOP = new Vector3(), TIP = new Vector3(), ALONG = new Vector3(), DOWN = new Vector3(0, -1, 0);

/** How far away the finer mesh is worth drawing. */
const CLOSE = 9;

/** Wrist to the middle of the palm, in metres. */
const PALM = 0.07;
const REACHING = { to: new Vector3(), elbow: new Vector3(), fore: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3(), turn: new Quaternion() }, FRAME = new Matrix4();

/**
 * A person: one sculpted mesh on a skeleton, animated procedurally. Origin at the feet,
 * facing +z. Used for the player and the villagers.
 */
export class CharacterModel {
  readonly group = new Group();
  private bones = {} as Record<Bone, Joint>;
  private fine: SkinnedMesh | null = null;
  private asked: [Promise<void> | null, Promise<void> | null] = [null, null];
  private at: Record<Bone, readonly [number, number, number]>;
  private stray = 0;
  private mesh: (g: BufferGeometry) => SkinnedMesh;
  private distance = 0;
  private big = 1;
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
  private ease = 0;
  /** Height of whatever is underfoot at a point, given roughly how high we are. Without it the ground is taken to be flat. */
  floor: Floor | null = null;
  private tread = [0, 0];
  private tilt = [0, 0];
  private prop: Group | null = null;
  /** Stepped on each footfall, for audio. */
  footfalls = 0;

  /** Comes with a skeleton but no body yet: `sketch` and `refine` fetch that. */
  constructor(private who: string, private look: Look) {
    const REST = (this.at = rest(look));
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
      m.boundingSphere = g.boundingSphere;
      this.group.add(m);
      return m;
    };
    this.group.scale.setScalar(size);
    const B = this.bones;
    if (look.child) B.head.scale.setScalar(this.big = 1.28);
    B.lids.rotation.x = -1.5; B.lids.scale.setScalar(0.001);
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

  /** Something held in the right hand, or in both if it's long, or nothing. */
  hold(what: Group | null) {
    if (this.prop === what) return;
    this.prop?.removeFromParent();
    this.prop = what;
    // Long tools take both hands, so the hands follow the tool and not the other way about
    if (what) (what.userData.long ? this.group : this.bones.handR).add(what);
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
  hideHead(on: boolean) { this.bones.head.scale.setScalar(on ? 0.001 : this.big); }
  /** Fetch the simple body that does for a distance. */
  sketch() { return this.fetch(1); }
  /** Struggling machines make do with the simple mesh, except for the player, who is always in view. */
  static light = false;
  lead = false;
  private get simple() { return CharacterModel.light && !this.lead; }
  /** Has any sort of body arrived yet? */
  get here() { return !!(this.fine ?? this.plain); }
  get finished() { return !!this.asked[0] || this.simple; }
  /** Fetch the finer body. */
  refine() { return this.fetch(0); }
  private fetch(level: 0 | 1) {
    return (this.asked[level] ??= bodyOf(this.who, level).then((g) => {
      const m = this.mesh(g);
      if (level) this.plain = m; else this.fine = m;
      this.shadows = this.shaded;
      this.detail(this.distance);
    }, (e) => { console.warn(e); setTimeout(() => (this.asked[level] = null), 5000); }));
  }
  /** Bend an arm so its palm meets a point in the world. `a` blends from the pose it's in. */
  private reach(arm: { upper: Joint; lower: Joint; hand: Joint; side: number }, at: Vector3, a: number, palm = PALM) {
    const chest = this.bones.chest, { to, elbow, fore, x, y, z, turn } = REACHING, from = arm.upper.position;
    chest.updateWorldMatrix(true, false);
    chest.worldToLocal(to.copy(at)).sub(from);
    const L1 = -arm.lower.position.y, L2 = -arm.hand.position.y, far = clamp(to.length() - palm, 0.12, (L1 + L2) * 0.995);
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
  /** Work a long tool: tip along the ground, both hands on the pole. */
  private work(long: number, sweep: number, lift: number, reach: number, a: number) {
    const tool = this.prop!, size = this.group.scale.x;
    TIP.set(sweep, lift, reach);
    TOP.set(0.13 - sweep * 0.2, 1.05 + lift * 0.5, 0.2);
    ALONG.subVectors(TIP, TOP).normalize();
    TOP.copy(TIP).addScaledVector(ALONG, -long);
    tool.position.copy(TOP);
    tool.quaternion.setFromUnitVectors(DOWN, ALONG);
    this.group.updateWorldMatrix(true, false);
    for (const [i, down] of [[1, 0.13], [0, 0.5]]) this.reach(this.arms[i], this.group.localToWorld(SPOT.copy(TOP).addScaledVector(ALONG, down)), a, 0.055 * size);
  }
  /** Set each foot down on the ground that's actually there, bending the legs to suit. */
  private plant(dt: number, on: number, flight: number) {
    const { floor, group, tread, tilt } = this, hips = this.bones.hips, size = group.scale.y, y0 = group.position.y, k = damp(24, dt);
    if (!floor || on < 0.02 || this.distance > FEET_SEEN) { tread[0] = tread[1] = tilt[0] = tilt[1] = 0; return; }
    let clear = 9;
    this.legs.forEach((leg, i) => {
      leg.foot.updateWorldMatrix(true, false);
      const h = leg.foot.localToWorld(SPOT.set(0, -SOLE, HEEL)), hy = h.y, under = floor(h.x, h.z, y0);
      const t = leg.foot.localToWorld(SPOT.set(0, -SOLE, TOE)), ahead = floor(t.x, t.z, y0);
      clear = Math.min(clear, (Math.min(hy, t.y) - y0) / size);
      // A slope tips the foot; the edge of a step doesn't, the foot stays flat on whichever is higher
      const rise = ahead - under, step = Math.abs(rise) > 0.1, want = clamp(((step ? Math.max(under, ahead) : under + rise * 0.3) - y0) / size, -0.35, 0.35);
      tread[i] = lerp(tread[i], want, want > tread[i] ? damp(50, dt) : k);
      tilt[i] = lerp(tilt[i], step ? 0 : Math.atan2(rise / size, TOE - HEEL), k);
    });
    const low = Math.min(tread[0], tread[1]);
    hips.position.y += (low - clear * (1 - flight)) * on;
    this.legs.forEach((leg, i) => {
      const up = (tread[i] - low) * on, a = -leg.lower.position.y, b = -leg.foot.position.y, u = leg.upper.rotation.x, l = leg.lower.rotation.x;
      if (up > 0.002) {
        // Same place fore and aft, but higher: close the knee to match
        const y = a * Math.cos(u) + b * Math.cos(u + l) - up, z = a * Math.sin(u) + b * Math.sin(u + l), far = Math.min(Math.hypot(y, z), (a + b) * 0.999);
        const bend = Math.acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1)), turn = Math.atan2(z, y) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
        leg.upper.rotation.x = turn; leg.lower.rotation.x = bend;
        leg.foot.rotation.x += u + l - turn - bend;
      }
      leg.foot.rotation.x -= tilt[i] * on;
    });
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

    // Blink now and then; brows, jaw and mouth go with the voice
    if ((this.blink -= dt) < -0.13) this.blink = 1.6 + Math.random() * 4;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.13) * Math.PI) : 0;
    B.lids.rotation.x = -1.5 + shut * 1.5; B.lids.scale.setScalar(shut > 0.05 ? 1 : 0.001); // out of sight inside the head
    // Eyes wander a little, and get there before the head does
    if (Math.random() < dt * 0.7) this.stray = (Math.random() - 0.5) * 0.3 * (1 - this.talk);
    const glance = clamp((clamp(p.gaze ?? 0, -1.1, 1.1) - this.gaze) * 0.5 + this.stray, -0.38, 0.38);
    B.eyeL.rotation.y = B.eyeR.rotation.y = lerp(B.eyeR.rotation.y, glance, k(14));
    const voice = this.talk * Math.max(0, Math.sin(t * 11) * 0.6 + Math.sin(t * 17.3) * 0.5 + 0.1);
    B.jaw.rotation.x = voice * 0.085;
    B.mouth.position.y = this.at.mouth[1] - this.at.jaw[1] + 0.0065 - voice * 0.001;
    B.mouth.scale.set(0.95 + voice * 0.3, 0.03 + voice * 0.75, voice > 0.02 ? 1.35 + voice * 0.45 : 0.6);
    B.brows.position.y = this.at.brows[1] - this.at.head[1] + (Math.sin(t * 1.9) * 0.5 + 0.5) * 0.004 * this.talk + this.air * 0.004;

    const drop = this.sit * (p.seated ? 0 : 0.36);
    B.hips.position.y = HIP - 0.012 * walk + Math.abs(c) * 0.028 * walk * (1 + sprint * 0.7) - drop;
    B.hips.position.x = shift * 0.014 + s * 0.012 * walk;
    B.hips.rotation.y = s * 0.12 * walk;
    B.hips.rotation.z = c * 0.03 * walk + shift * 0.03;
    let lean = lerp(stoop + (0.04 + sprint * 0.17) * walk - this.carry * 0.09 + breathe * 0.007, stoop * 0.5 - 0.06, this.sit), twist = 0, nod = 0;
    // Sweeping: a long drag across the ground, then lift and back. Digging: up, down, and pull.
    const beat = act === 'sweep' ? (t * 0.46) % 1 : (t * 0.4) % 1, ease = (a: number, b: number) => { const q = clamp((beat - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
    const across = act === 'sweep' ? ease(0, 0.6) - ease(0.64, 1) : 0, chop = act === 'dig' ? ease(0.1, 0.5) - ease(0.55, 0.7) : 0, pull = act === 'dig' ? ease(0.72, 0.98) - ease(0.1, 0.4) + 1 : 0;
    if (act === 'sweep') { lean += 0.13 * busy; twist = (across - 0.5) * 0.42 * busy; B.hips.position.x += (across - 0.5) * 0.05 * busy; B.hips.rotation.y += (across - 0.5) * 0.12 * busy; nod = 0.12 * busy; }
    if (act === 'dig') { lean += (0.36 - chop * 0.3) * busy; nod = 0.05 * busy; }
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
      if (hands === 'hips') set(still, 0.3, side * -1.35, 0.84 + ((this.look.girth ?? 1) - 1) * 0.4, -1.34);
      if (busy > 0.01) {
        const a = busy;
        if (act === 'wave' && i === 0) { set(a, -0.2, 0, 2.35, -0.5); uz += side * Math.sin(t * 9) * 0.22 * a; }
        if (act === 'cheer') set(a, -0.3, 0, 2.5 + Math.sin(t * 8 + i) * 0.18, -0.3);
        if (act === 'sweep' || act === 'dig') set(a, -0.6, 0, 0, -0.7);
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
    this.plant(dt, (1 - this.sit) * (1 - this.air), sprint * 0.7);
    if (hands === 'pockets') {
      // Left standing for a moment, they find their way in
      const idle = still > 0.97 && !p.carrying && !p.seated && !p.hold && doing === 'idle' && p.grounded && !p.umbrella;
      this.ease = lerp(this.ease, idle ? 1 - this.talk : 0, k(idle ? 2.2 : 12));
      if (this.ease > 0.01) for (const arm of this.arms) this.reach(arm, B.hips.localToWorld(SPOT.set(arm.side * 0.128, -0.052, 0.062)), this.ease);
    }
    if (this.prop?.userData.long) {
      if (act === 'sweep') this.work(this.prop.userData.long, -0.36 + across * 0.68, Math.sin(ease(0.62, 1) * Math.PI) * 0.13, 0.62 - Math.abs(across - 0.5) * 0.16, busy);
      else this.work(this.prop.userData.long, 0.02, 0.035 + chop * 0.6, 0.86 - pull * 0.2 + chop * 0.1, busy);
    }
  }
}
