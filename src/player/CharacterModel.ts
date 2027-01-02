import { BufferAttribute, BufferGeometry, Bone as Joint, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Quaternion, Vector3, type Material } from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { Arm, type Reach } from './Arm';
import { bodyOf } from './bodies';
import { ARM_OUT, BONES, HIP, PARENT, rest, type Bone, type Look } from './rig';
import { bend, HEEL, running, SOLE, step, stride, TOE, type Step } from './gait';
import { personMaterial } from './skin';

export type { Look } from './rig';

export interface Pose {
  speed: number; grounded: boolean; rising: number; carrying: boolean; /** With whatever it is held up over the head. */ aloft?: boolean; seated: boolean; steer: number;
  /** Sitting on something with a leg either side, 0 to 1. */
  astride?: number;
  /** 0..1, hands moving as they speak. */
  talking?: number;
  /** Turn of the head relative to the body. */
  gaze?: number;
  /** Umbrella up. */
  umbrella?: boolean;
  /** Something their hands are busy with. */
  doing?: Doing;
  /** On a bench, whatever the hands are up to. */
  perched?: boolean;
  /** Swinging a foot at a ball: -1 is drawn back, 1 is followed through. */
  kick?: number;
  /** Things in hand, right then left, in world space, and how firmly (0..1). */
  hold?: { at: Vector3[]; sure: number; /** On your feet, rather than in a seat. */ standing?: boolean; /** Roll of the forearms: 0 for palms in, below 0 for palms up. */ turn?: number };
}
/** Little bits of business people do on their own. */
export type Doing = 'idle' | 'wave' | 'sweep' | 'dig' | 'lookOut' | 'stretch' | 'write' | 'drink' | 'sit' | 'cheer' | 'lean';

export type Floor = (x: number, z: number, y: number) => number;

/** Beyond this nobody can see where a foot lands. */
const FEET_SEEN = 32;
const SPOT = new Vector3(), FOOT: Step = { z: 0, y: 0, pitch: 0, planted: false };
/** Ends of a long tool: where the upper hand holds it, and where it meets the ground. */
const TOP = new Vector3(), TIP = new Vector3(), ALONG = new Vector3(), DOWN = new Vector3(0, -1, 0);

/** How far away the finer mesh is worth drawing. */
const CLOSE = 9;

/** Between the lips, from the bone that moves them. */
const LIPS = new Vector3(0, 0, 0.012);
const AT = new Vector3(), TURN = new Quaternion(), LEVEL = new Quaternion(), NONE = new Quaternion(), RIGHT = new Vector3(1, 0, 0);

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
  private arms: Arm[];
  private legs: { upper: Joint; lower: Joint; foot: Joint; seat: Joint; knee: Joint; side: number }[];
  /** People celebrate in their own ways. */
  private manner: number;
  private phase = 0;
  private landed = [true, true];
  private time = Math.random() * 20;
  private run = 0;
  private air = 0;
  private carry = 0;
  private aloft = 0;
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
  constructor(private who: string, public look: Look) {
    const REST = (this.at = rest(look));
    const size = (look.height ?? 1) * (look.child ? 0.72 : 1);
    for (const b of BONES) {
      const j = (this.bones[b] = new Joint()), p = PARENT[b];
      j.name = b;
      if (/^(arm|delt)/.test(b)) { j.rotation.order = 'XZY'; j.rotation.z = (b.endsWith('L') ? 1 : -1) * ARM_OUT; }
      if (p) {
        // Children of an arm sit straight down it once the arm is turned
        if (/^(elb|fore|twist|hand)/.test(b)) j.position.y = -Math.hypot(REST[b][0] - REST[p][0], REST[b][1] - REST[p][1]);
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
    this.arms = [new Arm(B, 'R'), new Arm(B, 'L')];
    this.manner = look.stoop || look.hands === 'behind' || look.hands === 'lap' ? 2 : [...who].reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
    this.legs = [{ upper: B.legR, lower: B.shinR, foot: B.footR, seat: B.seatR, knee: B.kneeR, side: -1 }, { upper: B.legL, lower: B.shinL, foot: B.footL, seat: B.seatL, knee: B.kneeL, side: 1 }];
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
    if (what) (what.userData.long ? this.group : what.userData.left ? this.bones.handL : this.bones.handR).add(what);
  }

  /** Something on their head, over whatever's there already. */
  wear(what: Group) { this.bones.head.add(what); }

  /** Standing up, with empty hands and no umbrella, for having their likeness taken. */
  private before: [number, number, number] = [0, 0, 0];
  pose(sitting: boolean) {
    if (sitting) { this.before = [this.sit, this.busy, this.talk]; this.sit = this.busy = this.talk = 0; this.update(1, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0 }); this.group.updateMatrixWorld(true); }
    else [this.sit, this.busy, this.talk] = this.before;
    for (const o of [this.brolly, this.prop]) if (o) { if (sitting) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was; }
  }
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
  private fetch(level: 0 | 1): Promise<void> {
    const who = this.who, old = () => (level ? this.plain : this.fine);
    return (this.asked[level] ??= bodyOf(who, level).then((g) => {
      if (who !== this.who) return; // changed again since
      const worn = old();
      if (worn) { if (worn.geometry !== g) worn.geometry.dispose(); worn.geometry = g; worn.boundingSphere = g.boundingSphere; }
      else if (level) this.plain = this.mesh(g); else this.fine = this.mesh(g);
      this.shadows = this.shaded; this.under();
      this.detail(this.distance);
    }, (e) => { console.warn(e); setTimeout(() => { if (who !== this.who) return; this.asked[level] = null; if (this.lead) void this.fetch(level); }, 5000); }));
  }
  /** Hair and hats pressed flat to the head, to go under a helmet. */
  tuck(on: boolean) { if (on === this.tucked) return; this.tucked = on; this.under(); }
  private tucked = false;
  private under() {
    for (const mesh of [this.fine, this.plain]) {
      if (!mesh) continue; const { full, flat } = mesh.userData as { full?: BufferGeometry; flat?: BufferGeometry };
      if (flat && mesh.geometry !== flat) { flat.dispose(); mesh.userData.flat = mesh.userData.full = undefined; } // dressed since
      if (!this.tucked) { if (full && mesh.geometry === flat) mesh.geometry = full; continue; }
      if (mesh.geometry === mesh.userData.flat) continue;
      const from = (mesh.userData.full = mesh.geometry), head = mesh.skeleton.bones.indexOf(this.bones.head), inv = mesh.skeleton.boneInverses[head], back = inv.clone().invert(), p = from.attributes.position, bone = from.attributes.skinIndex, much = from.attributes.skinWeight, v = new Vector3(), out = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); let w = 0; for (let k = 0; k < 4; k++) if (bone.getComponent(i, k) === head) w += much.getComponent(i, k);
        if (w > 0.5) { v.applyMatrix4(inv); if (v.y > 0.15 || (v.y > 0.125 && v.z > 0.134)) { const x = v.x / 0.118, y = (v.y - 0.16) / 0.125, z = v.z / 0.128, d = Math.hypot(x, y, z); if (d > 1) v.set((x / d) * 0.118, 0.16 + (y / d) * 0.125, (z / d) * 0.128); } v.applyMatrix4(back); }
        v.toArray(out, i * 3);
      }
      const to = new BufferGeometry(); to.setIndex(from.index); for (const [k, a] of Object.entries(from.attributes)) to.setAttribute(k, a); to.setAttribute('position', new BufferAttribute(out, 3)); for (const q of from.groups) to.addGroup(q.start, q.count, q.materialIndex); to.boundingSphere = from.boundingSphere; to.boundingBox = from.boundingBox;
      mesh.userData.flat = to; mesh.geometry = to;
    }
  }
  /** Into other clothes, built on the same bones. The old ones stay on until the new ones have arrived. */
  dress(who: string, look: Look) {
    if (who === this.who) return;
    this.who = who; this.look = look; this.asked = [null, null];
    void this.sketch(); void this.refine();
  }
  /** Bring a palm to a point in the world. */
  private touch(arm: Arm, world: Vector3, a: number, how?: Reach) { this.bones.chest.updateWorldMatrix(true, false); arm.reach(this.bones.chest.worldToLocal(AT.copy(world)), a, how); }
  /** Bring a palm to a point on their own body, given in the space of one of the bones. */
  private feel(arm: Arm, bone: Joint, px: number, py: number, pz: number, a: number, how?: Reach) { bone.updateWorldMatrix(true, false); this.touch(arm, bone.localToWorld(SPOT.set(px, py, pz)), a, how); }
  /** Work a long tool: tip along the ground, both hands on the pole. */
  private work(long: number, sweep: number, lift: number, reach: number, a: number) {
    const tool = this.prop!;
    TIP.set(sweep, lift, reach);
    TOP.set(0.13 - sweep * 0.2, 1.05 + lift * 0.5, 0.2);
    ALONG.subVectors(TIP, TOP).normalize();
    TOP.copy(TIP).addScaledVector(ALONG, -long);
    tool.position.copy(TOP);
    tool.quaternion.setFromUnitVectors(DOWN, ALONG);
    this.group.updateWorldMatrix(true, false);
    for (const [i, down] of [[1, 0.13], [0, 0.5]]) this.touch(this.arms[i], this.group.localToWorld(SPOT.copy(TOP).addScaledVector(ALONG, down)), a, { palm: 0.058, turn: i ? 0.5 : -0.2, elbow: [0.8, -1, -0.3] });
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
    this.carry = lerp(this.carry, p.carrying ? 1 : 0, k(9)); this.aloft = lerp(this.aloft, p.carrying && p.aloft ? 1 : 0, k(9));
    this.sit = lerp(this.sit, p.seated || p.perched || (doing === 'sit' && p.speed < 0.1) ? 1 : 0, k(p.seated ? 9 : 4));
    this.talk = lerp(this.talk, p.talking ?? 0, k(5));
    this.gaze = lerp(this.gaze, clamp(p.gaze ?? 0, -1.1, 1.1), k(4));
    // One thing at a time: let go of the last before starting the next
    if (doing !== this.act) { this.busy = lerp(this.busy, 0, k(7)); if (this.busy < 0.04) this.act = doing; } else this.busy = lerp(this.busy, doing === 'idle' ? 0 : 1, k(4));

    this.shelter = lerp(this.shelter, p.umbrella ? 1 : 0, k(5));
    if (this.brolly) { this.brolly.visible = this.shelter > 0.05; this.brolly.scale.setScalar(0.2 + this.shelter * 0.8); }
    const move = clamp(this.run / 2.2, 0, 1), sprint = clamp((this.run - 3.4) / 2.6, 0, 1), t = this.time;
    // The cycle turns with the ground covered, not with the clock: short legs take more steps to go as far
    const pace = this.run / this.group.scale.y, going = smoothstep(0.02, 0.45, this.run);
    this.phase += ((dt * p.speed) / this.group.scale.y / stride(pace)) * Math.PI * 2;
    const s = Math.sin(this.phase), c = Math.cos(this.phase), walk = move * (1 - this.air) * (1 - this.sit);
    const still = 1 - move, breathe = Math.sin(t * 1.6) * still, shift = Math.sin(t * 0.37) * still * (1 - this.sit);
    const stoop = this.look.stoop ?? 0, act = this.act, busy = smoothstep(0, 1, this.busy) * (act === 'wave' ? 1 : still); // a wave can be given in passing

    // Blink now and then; brows, jaw and mouth go with the voice
    if ((this.blink -= dt) < -0.13) this.blink = 1.6 + Math.random() * 4;
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.13) * Math.PI) : 0;
    B.lids.rotation.x = -1.5 + shut * 1.5; B.lids.scale.setScalar(shut > 0.05 ? 1 : 0.001); // out of sight inside the head
    // Eyes wander a little, and get there before the head does
    if (Math.random() < dt * 0.7) this.stray = (Math.random() - 0.5) * 0.3 * (1 - this.talk);
    const glance = clamp((clamp(p.gaze ?? 0, -1.1, 1.1) - this.gaze) * 0.5 + this.stray, -0.24, 0.24);
    B.eyeL.rotation.y = B.eyeR.rotation.y = lerp(B.eyeR.rotation.y, glance, k(14));
    const voice = this.talk * Math.max(0, Math.sin(t * 11) * 0.6 + Math.sin(t * 17.3) * 0.5 + 0.1);
    B.jaw.rotation.x = voice * 0.085;
    B.mouth.position.y = this.at.mouth[1] - this.at.jaw[1] + 0.0065 - voice * 0.001;
    B.mouth.scale.set(0.95 + voice * 0.3, 0.03 + voice * 0.75, voice > 0.02 ? 1.35 + voice * 0.45 : 0.6);
    B.brows.position.y = this.at.brows[1] - this.at.head[1] + (Math.sin(t * 1.9) * 0.5 + 0.5) * 0.004 * this.talk + this.air * 0.004;

    const drop = this.sit * (p.seated ? 0 : 0.36);
    // Up and over each leg when walking; when running, down on to it and up into the air between
    const jog = running(pace), stepping = going * (1 - this.air) * (1 - this.sit);
    B.hips.position.y = HIP + (lerp(-0.034, -0.062, jog) + Math.cos(this.phase * 2) * lerp(0.017, -0.034, jog)) * stepping - drop;
    B.hips.position.x = shift * 0.014 + s * 0.012 * walk;
    B.hips.rotation.y = s * 0.12 * walk;
    B.hips.rotation.z = c * 0.03 * walk + shift * 0.03;
    let lean = lerp(stoop + (0.04 + sprint * 0.17) * walk - this.carry * 0.09 + breathe * 0.007, stoop * 0.5 - 0.06, this.sit), twist = 0, nod = 0, side = 0;
    // Sweeping: a long drag across the ground, then lift and back. Digging: up, down, and pull.
    const beat = act === 'sweep' ? (t * 0.46) % 1 : (t * 0.4) % 1, ease = (a: number, b: number) => { const q = clamp((beat - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
    const across = act === 'sweep' ? ease(0, 0.6) - ease(0.64, 1) : 0, chop = act === 'dig' ? ease(0.1, 0.5) - ease(0.55, 0.7) : 0, pull = act === 'dig' ? ease(0.72, 0.98) - ease(0.1, 0.4) + 1 : 0;
    if (act === 'sweep') { lean += 0.13 * busy; twist = (across - 0.5) * 0.42 * busy; B.hips.position.x += (across - 0.5) * 0.05 * busy; B.hips.rotation.y += (across - 0.5) * 0.12 * busy; nod = 0.12 * busy; }
    if (act === 'dig') { lean += (0.36 - chop * 0.3) * busy; nod = 0.05 * busy; }
    if (act === 'stretch') { lean -= 0.12 * busy; side = -Math.sin(t * 0.9) * 0.1 * busy; }
    if (act === 'cheer') { lean -= 0.05 * busy; nod = -0.1 * busy; }
    if (act === 'lean') { lean += 0.42 * busy; nod = 0.04 * busy; }
    if (act === 'write') nod = 0.3 * busy;
    if (act === 'drink') nod = this.sip(t) * (this.prop?.userData.lick ? 0.12 : -0.2) * busy;
    B.spine.rotation.x = lean * 0.45; B.chest.rotation.x = lean * 0.55;
    const turn = -s * (0.17 + sprint * 0.12) * walk * (1 - this.carry * 0.8) + this.gaze * 0.24 + twist;
    B.spine.rotation.y = turn * 0.4; B.chest.rotation.y = turn * 0.6;
    B.spine.rotation.z = -shift * 0.03 - c * 0.03 * walk + side; B.chest.rotation.z = side;
    B.chest.scale.set(1 + breathe * 0.006, 1, 1 + breathe * 0.013);
    B.head.rotation.y = lerp(s * 0.04 * walk + Math.sin(t * 0.43) * 0.14 * still * (1 - this.talk), p.steer * 0.7, p.steer ? this.sit : 0) + this.gaze * 0.74;
    B.head.rotation.x = -lean * 0.8 + nod + Math.sin(t * 5.2) * 0.03 * this.talk;
    B.head.rotation.z = Math.sin(t * 0.61) * 0.03 * still + Math.sin(t * 1.3) * 0.05 * this.talk;

    // Bouncing on the balls of the feet, from pleasure
    const bounce = act === 'cheer' ? (0.5 - 0.5 * Math.cos(t * 7.4)) * busy * (this.manner === 2 ? 0.35 : 1) : 0;
    this.legs.forEach((leg, i) => {
      // Knees lead when running: thigh up in front, heel up behind, and never quite straight
      const jump = i ? -0.8 : -0.05, a = -leg.lower.position.y, b = -leg.foot.position.y, was = this.landed[i];
      // Where the foot has to be, and the knee follows. Turning the hips carries the joints fore and aft, so allow for that
      const at = step(this.phase / (Math.PI * 2) + i * 0.5, pace, FOOT); this.landed[i] = at.planted;
      if (at.planted && !was && p.grounded && !p.seated && move > 0.3) this.footfalls++;
      const hip = B.hips.position.y + drop, joint = -leg.side * 0.084 * Math.sin(B.hips.rotation.y);
      const [thigh, shin] = bend(a, b, hip - lerp(SOLE, at.y, going) - bounce * 0.03, (at.z - joint) * going);
      const over = p.astride ?? 0;
      const ux = lerp(lerp(thigh, jump * (p.rising > 0 ? 1 : 0.6), this.air), -1.45 + over * 0.4, this.sit);
      const lx = lerp(lerp(shin, i ? 1.15 : 0.7, this.air), 1.3 + over * 0.42, this.sit);
      leg.upper.rotation.x = ux; leg.lower.rotation.x = lx;
      leg.upper.rotation.z = lerp(leg.side * (0.035 - 0.05 * walk) - shift * 0.03, leg.side * (0.13 + over * 0.17), this.sit);
      leg.upper.rotation.y = leg.side * 0.1 * (1 - over);
      leg.foot.rotation.x = lerp(lerp(at.pitch * going - ux - lx, 0.2, this.air), 0.1 - over * 0.5, this.sit);
    });
    if (p.kick !== undefined) { const { upper, lower } = this.legs[0], q = p.kick; upper.rotation.x = q < 0 ? -q * 0.75 : -q * 1.15; lower.rotation.x = q < 0 ? 0.15 - q * 1.25 : 0.15; }
    this.plant(dt, p.kick === undefined ? (1 - this.sit) * (1 - this.air) : 0, smoothstep(1.8, 2.8, pace));
    this.legs.forEach(({ upper, lower, seat, knee }) => {
      seat.quaternion.copy(NONE).slerp(upper.quaternion, 0.5);
      knee.rotation.x = lower.rotation.x / 2; knee.position.z = lower.position.z + 0.014 * Math.sin(Math.min(2.2, Math.max(0, lower.rotation.x)) / 2);
    });

    // Arms: hanging or swinging to begin with, then whatever they're doing over the top
    const peak = /cap|straw/.test(this.look.hat ?? 'straw'), carry = smoothstep(0, 1, this.carry); // a hand goes to the peak of a hat, not through it
    const hands = this.look.hands ?? 'loose', girth = 0.4 + (this.look.girth ?? 1) * 0.6, free = still * (1 - this.sit) * (1 - this.air);
    const idle = still > 0.97 && !p.carrying && !p.seated && !p.hold && doing === 'idle' && p.grounded && !p.umbrella;
    this.ease = lerp(this.ease, idle ? 1 - this.talk : 0, k(idle ? 2.2 : 12));
    this.arms.forEach((arm, i) => {
      const f = i ? -1 : 1, side = arm.side, right = !i, swing = s * f, late = Math.sin(this.phase - 0.4) * f, fwd = Math.max(0, late);
      const to = (x: number, y: number, z: number, a: number, how?: Reach) => arm.reach(AT.set(side * x, y, z), a, how);
      arm.hang(swing * (0.36 + sprint * 0.42) * walk + 0.02 + 0.05 * sprint, fwd * (0.1 + sprint * 0.3) * walk, 0.12 + breathe * 0.01 + sprint * 0.08, 0.24 + (0.1 + fwd * 0.28) * walk + sprint * 1.05, 0.35 - sprint * 0.35);
      if (hands === 'behind' && free > 0.01) this.feel(arm, B.hips, side * 0.035, (right ? 0.075 : 0.045), -0.15 - (girth - 1) * 0.1, free, { elbow: [0.9, 0, -0.6], turn: 1.1, wrist: 0.1 });
      if (hands === 'hips' && free > 0.01) this.feel(arm, B.hips, side * 0.15 * girth, 0.095, 0.02, free, { elbow: [1, 0.05, -0.55], turn: 0.5, wrist: 0.55, palm: 0.045 });
      if (busy > 0.01) {
        const a = busy;
        if (act === 'wave' && right) { const w = Math.sin(t * 8.5); to(0.3 + w * 0.055, 0.41, 0.17, a, { elbow: [0.75, -1, -0.1], turn: 1.45, wrist: -w * 0.28 }); }
        if (act === 'cheer') {
          const up = bounce / Math.max(0.01, busy);
          if (this.manner === 0) to(0.31 + up * 0.03, 0.5 + up * 0.12, 0.09, a, { elbow: [1, -0.6, 0.1], turn: 0.9, wrist: 0 });
          else if (this.manner === 1) { if (right) to(0.17, 0.4 + up * 0.22, 0.15, a, { elbow: [0.8, -0.8, 0.25], turn: 0.25, wrist: 0 }); else to(0.19, -0.02 + up * 0.05, 0.24, a, { elbow: [0.9, -0.8, -0.5], turn: -0.2, wrist: 0 }); }
          else to(0.022 + (0.5 + 0.5 * Math.sin(t * 13)) * 0.085, 0.1, 0.29, a, { elbow: [1, -0.8, 0], turn: -0.1, wrist: 0.35 });
        }
        if (act === 'sweep' || act === 'dig') arm.lay(a, 0.6, 0, 0.1, 0.8, 0);
        if (act === 'lookOut' && right) this.feel(arm, B.head, side * (peak ? 0.095 : 0.066), peak ? 0.235 : 0.255, peak ? 0.235 : 0.172, a, { elbow: [1, -0.15, 0.25], turn: 1.25, wrist: 0.1, palm: 0.125 });
        if (act === 'stretch') { const sway = Math.sin(t * 0.9) * 0.06; arm.reach(AT.set(side * 0.03 + sway, 0.745, 0.01), a, { elbow: [1, 0, 0.35], turn: 1.2, wrist: 0.15 }); }
        if (act === 'lean') to(0.1, -0.04, 0.3, a, { elbow: [1, -0.5, -0.1], turn: -0.2, wrist: 0 });
        if (act === 'write') { if (right) to(0.015 + Math.sin(t * 5) * 0.014, 0.0 + Math.sin(t * 7.3) * 0.006, 0.245, a, { elbow: [0.9, -1, -0.3], turn: 0.75, wrist: 0.1 }); else to(0.055, -0.035, 0.235, a, { elbow: [0.6, -1, -0.3], turn: -1.05, wrist: 0 }); }
        if (act === 'drink' && right) { this.offer(dt, this.sip(t)); arm.reach(this.aim, a, { elbow: [0.55, -1, 0.05], turn: 0, wrist: 0 }); }
      }
      // Small, unhurried gestures while speaking: a hand opens, turns over, comes back
      const say = this.talk * (right ? 0.95 : 0.85) * (1 - this.shelter * (right ? 1 : 0)) * (1 - this.carry), slow = Math.sin(t * 1.25 + i * 2.6), quick = Math.sin(t * 2.9 + i * 1.7) * Math.max(0, slow), open = Math.max(0, slow);
      if (say > 0.01) to(0.15 + open * 0.08, -0.09 + open * 0.13 + quick * 0.025, 0.2 + open * 0.055, say, { elbow: [0.55, -1, -0.45], turn: lerp(0.2, -0.95, open), wrist: quick * 0.15 });
      arm.lay(this.air * 0.85, 0.35, 0, 0.4 + (p.rising > 0 ? 0.08 : 0.25), 0.8, 0.5);
      arm.lay(carry, 0.6 - Math.abs(c) * 0.03 * walk, 0, 0.12, 0.95, -0.25);
      if (this.aloft > 0.01) arm.lay(carry * this.aloft, 2.75, 0, 0.12, 0.42, 0.2);
      if (this.brolly && right && this.shelter > 0.01) to(0.155, 0.075, 0.3, this.shelter, { elbow: [0.35, -1, -0.2] });
      const down = this.sit * (1 - say) * (1 - busy * (act === 'sit' || (p.perched && !right) ? 0 : 1));
      if (down > 0.01) { if (hands === 'lap' || !p.seated) this.feel(arm, this.legs[i].upper, side * 0.018, -0.27, 0.098 * girth, down, { elbow: [0.8, -0.6, -0.5], turn: 0.95, wrist: 0.1, palm: 0.055 }); else arm.lay(down, 0.9 + p.steer * side * 0.35, 0, -0.05, 0.62 - p.steer * side * 0.25, 0.8); }
      if (p.hold) this.touch(arm, p.hold.at[side < 0 ? 0 : 1], p.hold.sure * (p.hold.standing ? 1 : this.sit), { elbow: [0.55, -1, -0.15], turn: p.hold.turn ?? 0.55 });
      // Left standing for a moment, they find their way in
      if (hands === 'pockets' && this.ease > 0.01) this.feel(arm, B.hips, side * 0.128, -0.052, 0.062, this.ease, { elbow: [0.6, -0.4, -0.8], turn: 0.25 });
    });
    if (this.prop?.userData.long) {
      if (act === 'sweep') this.work(this.prop.userData.long, -0.36 + across * 0.68, Math.sin(ease(0.62, 1) * Math.PI) * 0.13, 0.62 - Math.abs(across - 0.5) * 0.16, busy);
      else this.work(this.prop.userData.long, 0.02, 0.035 + chop * 0.6, 0.86 - pull * 0.2 + chop * 0.1, busy);
    }
    for (const arm of this.arms) arm.settle(dt, p.hold || this.prop?.userData.long ? Infinity : 11);
    if (this.prop?.userData.level) this.level(act === 'drink' ? -this.sip(t) * ((this.prop.userData.tip as number | undefined) ?? 0.95) * busy : 0.62);
  }
  /** Where the hand has to be for the rim of what's in it to be on its way to the lips, `up` of the way there. */
  private offer(dt: number, up: number) {
    const { chest, mouth } = this.bones, lip = this.prop?.userData.lip as Vector3 | undefined, goal = SPOT.set(-0.1, 0.015 + (lip?.y ?? 0), 0.25);
    if (!lip) { this.aim.copy(goal); return; }
    chest.updateWorldMatrix(true, false); mouth.updateWorldMatrix(true, false);
    goal.lerp(chest.worldToLocal(mouth.localToWorld(AT.copy(LIPS))), up);
    // However the wrist lies, go by where the rim got to last time and make up the difference
    this.prop!.updateWorldMatrix(true, false);
    const off = chest.worldToLocal(this.prop!.localToWorld(AT.copy(lip))).sub(goal);
    if (off.length() > 0.4) off.setLength(0.4);
    this.aim.addScaledVector(off, -damp(16, dt));
    this.aim.sub(goal).clampLength(0, 0.2).add(goal);
  }
  private aim = new Vector3(-0.12, 0, 0.27);
  /** Raising a cup now and then: 0 at rest, 1 at the lips. */
  private sip(t: number) { const q = clamp((Math.sin(t * 0.9) - 0.5) * 3.2, 0, 1); return q * q * (3 - 2 * q); }
  /** Keep what's in the hand upright, whatever the wrist is doing, but for a tilt. */
  private level(tilt: number) {
    const hand = this.prop!.parent!; hand.updateWorldMatrix(true, false);
    hand.getWorldQuaternion(TURN).invert(); this.group.getWorldQuaternion(LEVEL);
    this.prop!.quaternion.copy(TURN.multiply(LEVEL)).multiply(LEVEL.setFromAxisAngle(RIGHT, tilt));
  }
}
