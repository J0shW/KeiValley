import { Group, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Object3D, type Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Spot, Spots } from '../interaction/Spots';
import { CROWD } from '../people/crowd';
import { CharacterModel } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import type { Truck } from '../vehicle/Truck';
import { FERRY, ferry, ferryRamp, landingPost } from '../world/Ferry';
import { Kit, type Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import { shared } from '../world/materials';

export type LandingId = 'minato' | 'kitaura' | 'cape';
interface Landing {
  name: string; jp: string;
  /** The edge of the quay, how high it is, and which way is out to sea. */
  x: number; z: number; y: number; out: number;
  /** The bell post. */
  post: { x: number; z: number; ry: number };
  says: string;
}
const WEST = -Math.PI / 2;
export const LANDINGS: Record<LandingId, Landing> = {
  minato: { name: 'Minato', jp: '港村', x: 74, z: 186, y: 1.7, out: 0, post: { x: 75.86, z: 181.5, ry: Math.PI }, says: 'The end of the pier, five minutes from your own front door' },
  kitaura: { name: 'Kitaura', jp: '北浦', x: -1180, z: -1264, y: 1.8, out: WEST, post: { x: -1178.4, z: -1260.6, ry: 0 }, says: 'The boatyard, and the road up to the valley' },
  cape: { name: 'Cape Hino', jp: '日野岬', x: 2322, z: -674, y: 1.8, out: WEST, post: { x: 2323.6, z: -670.6, ry: 0 }, says: 'The cove below the lighthouse, and the back way into Hamasaki' },
};
export const landingIds = Object.keys(LANDINGS) as LandingId[];

/** The stretch of open water you see between two places, one way round. */
const OPEN: Record<string, [number, number, number, number]> = {
  'minato>kitaura': [-318, 128, -352, -66], // up the west side of the island
  'minato>cape': [402, -398, 590, -440], // past Whale Point
  'kitaura>cape': [-128, -566, 62, -606], // under the big bridge
};
const SPEED = 8.6, LEAVE = 15, OUT = 21, ARRIVE = 17;
export type Leg = 'leave' | 'open' | 'arrive';

const UP = new Vector3(0, 1, 0);
/** The boat rides up and down a little, as anyone standing on her would know. */
interface Rider { body: RAPIER.RigidBody; model: Object3D; p: Vector3; q: Quaternion }
interface Voyage { from: LandingId; to: LandingId; leg: Leg; t: number; nose: 1 | -1; aboard: Rider[]; way: number }

/**
 * The coast boat. Tied up she is something solid you drive on to. Under way nothing on her is
 * simulated: truck and load are held where they stood, and set free again at the other end.
 */
export class CoastBoat {
  readonly group = new Group();
  /** Lamps on board. They go where she goes. */
  readonly lamps: Lamp[] = [];
  at: LandingId = 'kitaura';
  voyage: Voyage | null = null;
  private body: RAPIER.RigidBody;
  private ramps: { hinge: Group; down: RAPIER.Collider; up: RAPIER.Collider }[] = [];
  private gates: Record<LandingId, { bar: Group; collider: RAPIER.Collider }>;
  private posts = new Group();
  private postLamps: Lamp[] = [];
  private skipper: CharacterModel;
  private wake: Mesh<PlaneGeometry, ShaderMaterial>;
  private bell: Spot;
  private shore: 1 | -1 = 1;
  private fitted = false;
  onBell: () => void = () => {};
  onRing: (at: LandingId) => void = () => {};

  constructor(private physics: Physics, scene: Scene, private truck: Truck, private cargo: Cargo, private lights: Lamps, spots: Spots) {
    const kit = new Kit(null, Infinity);
    ferry(kit, 4);
    kit.build(this.group);
    this.homes = kit.lamps.map((l) => l.at.clone());
    this.lamps.push(...kit.lamps);
    this.group.rotation.order = 'YXZ';
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const { long: L, beam: B, lane, wheel, bench, ramp } = FERRY;
    this.box(B * 2, 1.4, L * 2, 0, -0.7, 0);
    for (const s of [-1, 1]) { this.box(0.12, 1.3, L * 2 - 1.4, s * (B - 0.04), 0.6, 0); for (const t of [-1, 1]) this.box(B - lane, 1.3, 0.14, s * (B + lane) / 2, 0.6, t * (L - 0.34)); }
    this.box(wheel.w + 0.1, wheel.h, wheel.d + 0.1, wheel.x, wheel.h / 2, wheel.z);
    this.box(0.5, bench.y, 3, bench.x, bench.y / 2, 0);
    for (const s of [1, -1]) {
      const hinge = new Group(), k = new Kit(null, Infinity);
      hinge.position.set(0, 0, s * (L - 0.1)); hinge.rotation.order = 'YXZ'; hinge.rotation.y = s > 0 ? 0 : Math.PI;
      ferryRamp(k); k.build(hinge); this.group.add(hinge);
      this.ramps.push({ hinge, down: this.box(lane * 2, 0.3, ramp, 0, -0.13, s * (L - 0.1 + ramp / 2)), up: this.box(lane * 2, 1.5, 0.12, 0, 0.75, s * (L - 0.16)) });
    }
    this.gates = Object.fromEntries(landingIds.map((id) => [id, this.gate(scene, LANDINGS[id])])) as typeof this.gates;
    this.skipper = new CharacterModel('p-fisher', CROWD['p-fisher'].look);
    this.skipper.group.position.set(wheel.x + 0.05, 0, wheel.z); this.group.add(this.skipper.group);
    this.wake = wake(); scene.add(this.wake);
    scene.add(this.group, this.posts);
    this.group.visible = this.posts.visible = false; this.body.setEnabled(false);

    this.bell = spots.add({ x: 0, z: 0, r: 1.5, prompt: () => (this.fitted && !this.voyage ? 'Ring the bell' : null), use: () => this.onBell() });
    for (const id of landingIds) { const { post } = LANDINGS[id]; spots.add({ x: post.x, z: post.z, r: 2, prompt: () => (this.fitted && !this.voyage && this.at !== id ? 'Ring for the boat' : null), use: () => this.onRing(id) }); }
  }
  private homes: Vector3[];
  private box(w: number, h: number, d: number, x: number, y: number, z: number) {
    return this.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setCollisionGroups(groups(Layer.Static, ALL)).setFriction(0.9), this.body);
  }
  /** A bar across the end of the quay for when there's no boat behind it. */
  private gate(scene: Scene, l: Landing) {
    const bar = new Group(), kit = new Kit(null, Infinity), w = FERRY.lane * 2 + 0.3;
    for (let i = 0; i < 6; i++) kit.box('plain', i % 2 ? '#c8412e' : '#f1ece0', w / 6, 0.16, 0.07, (i - 2.5) * (w / 6), 0.62, 0);
    for (const s of [-1, 1]) kit.box('concrete', '#b9b2a2', 0.26, 0.7, 0.26, s * (w / 2 - 0.13), 0.35, 0);
    kit.build(bar);
    bar.position.set(l.x - Math.sin(l.out) * 0.3, l.y, l.z - Math.cos(l.out) * 0.3); bar.rotation.y = l.out; scene.add(bar);
    const collider = this.physics.addStatic(RAPIER.ColliderDesc.cuboid(w / 2, 0.45, 0.13).setTranslation(bar.position.x, l.y + 0.45, bar.position.z).setRotation(new Quaternion().setFromAxisAngle(UP, l.out)));
    return { bar, collider };
  }

  // ---- being somewhere ----
  /** In the water, or still up on the slip. */
  launch(on: boolean, at: LandingId = this.at) {
    if (on && !this.fitted) {
      if (!this.posts.children.length) { const kit = new Kit(null, Infinity); for (const id of landingIds) { const { post, y, jp, name } = LANDINGS[id]; kit.at(post.x, y, post.z, post.ry, () => landingPost(kit, `${jp}  船のりば`, `${name} landing`)); } this.postLamps = kit.lamps; kit.build(this.posts); }
      this.lights.add(this.postLamps);
      void this.skipper.sketch(); void this.skipper.refine();
    } else if (!on && this.fitted) this.lights.remove(this.postLamps);
    this.fitted = on; this.group.visible = this.posts.visible = on; this.body.setEnabled(on);
    if (on) this.moor(at); else for (const id of landingIds) this.shut(id, true);
  }
  get afloat() { return this.fitted; }
  private shut(id: LandingId, on: boolean) { const g = this.gates[id]; g.bar.visible = on; g.collider.setEnabled(on); }
  private berth(id: LandingId, off = 0) { const l = LANDINGS[id], d = FERRY.long + FERRY.off + off; return new Vector3(l.x + Math.sin(l.out) * d, l.y + 0.012, l.z + Math.cos(l.out) * d); }
  /** `nose` is the end that comes in first, which is the way the truck is pointing. */
  private heading(id: LandingId, nose: 1 | -1) { return LANDINGS[id].out + (nose > 0 ? Math.PI : 0); }

  private moor(id: LandingId, nose: 1 | -1 = -1) {
    this.at = id; this.shore = nose;
    this.group.position.copy(this.berth(id)); this.group.rotation.set(0, this.heading(id, nose), 0);
    this.group.updateMatrixWorld(true);
    this.body.setTranslation(this.group.position, true); this.body.setRotation(this.group.quaternion, true); this.body.setEnabled(true);
    this.ramps.forEach((r, i) => { const down = (i ? -1 : 1) === nose; r.hinge.rotation.x = down ? 0 : -1.42; r.down.setEnabled(down); r.up.setEnabled(!down); });
    for (const k of landingIds) this.shut(k, k !== id);
    this.settleLamps(); this.wake.visible = false;
    const b = this.toWorld(FERRY.wheel.x - 1.1, 0, 0.62); this.bell.x = b.x; this.bell.z = b.z; this.bell.y = b.y;
  }
  private settleLamps() { this.lamps.forEach((l, i) => l.at.copy(this.homes[i]).applyMatrix4(this.group.matrixWorld)); }
  private toWorld(x: number, y: number, z: number) { return new Vector3(x, y, z).applyMatrix4(this.group.matrixWorld); }
  /** Is this on her deck? */
  carries(p: { x: number; y: number; z: number }, margin = 0) {
    if (!this.fitted) return false;
    const l = this.group.worldToLocal(new Vector3(p.x, p.y, p.z));
    return Math.abs(l.x) < FERRY.beam && Math.abs(l.z) < FERRY.long - margin && l.y > -0.6 && l.y < 4;
  }
  /** All of the truck, and not just the front wheels. */
  get loaded() { return this.carries(this.truck.body.translation(), 1.7) && this.truck.upright > 0.8; }

  // ---- going somewhere ----
  /** Everything aboard, and where it stands. The truck is straightened up, so that you can drive straight off. */
  private gather(straighten: boolean): { aboard: Rider[]; nose: 1 | -1 } {
    const inv = this.group.quaternion.clone().invert(), nose = new Vector3(0, 0, 1).applyQuaternion(this.truck.rotation()).applyQuaternion(inv).z >= 0 ? 1 : -1;
    const has = this.carries(this.truck.body.translation());
    if (has && straighten) this.cargo.carryAcross(() => {
      const p = this.group.worldToLocal(new Vector3().copy(this.truck.body.translation())), b = this.truck.body;
      b.setTranslation(this.toWorld(0, p.y, nose * -0.1), true); b.setRotation(this.group.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(UP, nose > 0 ? 0 : Math.PI)), true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    });
    const all = [...(has ? [{ body: this.truck.body, model: this.truck.model.group as Object3D }] : []), ...this.cargo.items.filter((i) => i !== this.cargo.held && this.carries(i.body.translation())).map((i) => ({ body: i.body, model: i.model as Object3D }))];
    return { nose, aboard: all.map((o) => ({ ...o, p: this.group.worldToLocal(new Vector3().copy(o.body.translation())), q: inv.clone().multiply(new Quaternion().copy(o.body.rotation())) })) };
  }
  private carry(aboard: Rider[]) {
    this.group.updateMatrixWorld(true);
    for (const r of aboard) { const p = r.p.clone().applyMatrix4(this.group.matrixWorld), q = this.group.quaternion.clone().multiply(r.q); r.body.setTranslation(p, true); r.body.setRotation(q, true); r.model.position.copy(p); r.model.quaternion.copy(q); }
  }
  private free(aboard: Rider[]) { for (const r of aboard) { r.body.setEnabled(true); r.body.setLinvel({ x: 0, y: 0, z: 0 }, true); r.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.physics.snap(r.body); } }

  /** She comes round by herself, with whatever was left on her. */
  summon(to: LandingId) { const { aboard, nose } = this.gather(true); this.moor(to, aboard.length ? nose : -1); this.carry(aboard); this.free(aboard); }

  castOff(to: LandingId) {
    const { aboard, nose } = this.gather(true);
    for (const r of aboard) r.body.setEnabled(false);
    this.body.setEnabled(false);
    for (const r of this.ramps) r.hinge.rotation.x = -1.42;
    this.voyage = { from: this.at, to, leg: 'leave', t: 0, nose, aboard, way: this.heading(this.at, this.shore) };
    this.wake.visible = true;
    this.place();
  }
  /** On to the next stretch. False when that was the last of them. */
  next() {
    const v = this.voyage!;
    if (v.leg === 'arrive') return false;
    v.leg = v.leg === 'leave' ? 'open' : 'arrive'; v.t = 0;
    this.place();
    return true;
  }
  get over() { const v = this.voyage; return !!v && v.t > { leave: LEAVE, open: OUT, arrive: ARRIVE }[v.leg]; }
  tieUp() {
    const v = this.voyage!;
    this.voyage = null;
    this.moor(v.to, v.nose); this.carry(v.aboard); this.free(v.aboard);
  }
  /** Never mind. Back where she was. */
  abandon() { const v = this.voyage; if (!v) return; this.voyage = null; this.moor(v.from); this.carry(v.aboard); this.free(v.aboard); }

  /** Where she is on this stretch, how fast, and the way she's going. */
  private place() {
    const v = this.voyage!, g = this.group, t = v.t;
    let p: Vector3, course: number, speed: number;
    if (v.leg === 'open') {
      const there = OPEN[`${v.from}>${v.to}`], [ax, az, bx, bz] = there ?? (([a, b, c, d]) => [c, d, a, b])(OPEN[`${v.to}>${v.from}`]), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      course = Math.atan2(dx, dz); speed = SPEED;
      p = new Vector3(ax + (dx / l) * t * SPEED, LANDINGS[v.from].y, az + (dz / l) * t * SPEED);
      g.rotation.y = course + (v.nose > 0 ? 0 : Math.PI);
    } else if (v.leg === 'leave') {
      const k = Math.min(1, t / 6); speed = SPEED * k;
      p = this.berth(v.from, t < 6 ? (SPEED * t * t) / 12 : SPEED * (t - 3)); course = LANDINGS[v.from].out; g.rotation.y = v.way;
    } else {
      const u = Math.max(0, 1 - t / ARRIVE); speed = SPEED * u;
      p = this.berth(v.to, (SPEED * ARRIVE * u * u) / 2); course = LANDINGS[v.to].out + Math.PI; g.rotation.y = this.heading(v.to, v.nose);
    }
    const sea = v.leg === 'open' ? 1 : 0.35, s = t * 1.05;
    g.position.copy(p); g.position.y += (Math.sin(s) * 0.09 + Math.sin(s * 1.7 + 1) * 0.04) * sea;
    g.rotation.x = Math.sin(s * 0.9 + 0.6) * 0.013 * sea; g.rotation.z = Math.sin(s * 0.63) * 0.021 * sea;
    this.speed = speed;
    this.course = course;
    this.wake.position.set(p.x, 0.07, p.z); this.wake.rotation.y = course;
    this.wake.material.uniforms.uSpeed.value = speed / SPEED;
    this.wake.material.uniforms.uRun.value = v.leg === 'leave' ? Math.min(60, p.distanceTo(this.berth(v.from))) : 60;
    this.carry(v.aboard); this.settleLamps();
  }
  speed = 0;
  course = 0;

  update(dt: number) {
    if (!this.fitted) return;
    const v = this.voyage, ahead = v ? v.nose : -this.shore;
    this.skipper.group.rotation.y = ahead > 0 ? 0 : Math.PI;
    this.skipper.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: 'idle' });
    if (!v) return;
    v.t += dt;
    this.place();
  }

  /** A seat on the bench, for someone with this much room beside them. */
  sit(who: Object3D, z: number) {
    const { bench } = FERRY;
    who.position.copy(this.toWorld(bench.x + 0.02, bench.y + 0.09 - SITTING, z));
    who.quaternion.copy(this.group.quaternion).multiply(new Quaternion().setFromAxisAngle(UP, -Math.PI / 2));
  }
  /** Which way is it out over the side, from the bench? */
  get abeam() { return this.group.rotation.y - Math.PI / 2; }
  /** Bow wave and spray, for whoever's making it. */
  bow(side: number) { const n = this.voyage?.nose ?? 1; return this.toWorld(side * 2.1, -FERRY.freeboard + 0.2, n * (FERRY.long - 1)); }
}

/** Two long lines and a broken road of white water. Points along +z, with the middle of the boat at the origin. */
export function wake() {
  const g = new PlaneGeometry(44, 84, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -33);
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...shared, uSpeed: { value: 0 }, uRun: { value: 60 } },
    vertexShader: 'varying vec3 vAt; varying vec3 vWorld; void main() { vAt = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vAt; varying vec3 vWorld; uniform float uTime, uSpeed, uRun, uFog; uniform vec3 uAir, uHorizon;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float back = 6.6 - vAt.z, x = abs(vAt.x), old = smoothstep(uRun + 8.0, uRun * 0.4, back) * step(0.0, back);
        float n = noise(vWorld.xz * 1.3) * 0.55 + noise(vWorld.xz * 3.6 + uTime * 0.4) * 0.45;
        float arm = 1.9 + sqrt(back) * 0.62 + back * 0.2, wide = 0.35 + back * 0.035;
        float bow = smoothstep(wide, 0.0, abs(x - arm + (n - 0.5) * 0.9)) * exp(-back * 0.045);
        float aft = back - 13.6, road = smoothstep(2.6 + aft * 0.03, 0.6, x + (n - 0.5) * 1.6) * smoothstep(0.0, 1.5, aft) * exp(-max(aft, 0.0) * 0.042);
        float side = smoothstep(0.7, 0.0, abs(x - 3.15)) * step(back, 14.5) * smoothstep(1.0, 4.0, back) * 0.6;
        float a = (bow * smoothstep(0.28, 0.62, n) + road * smoothstep(0.2, 0.7, n) + side * smoothstep(0.3, 0.7, n)) * old * uSpeed;
        float d = length(cameraPosition - vWorld), fog = 1.0 - exp(-pow(d * uFog * 0.7, 2.0));
        gl_FragColor = vec4(mix(vec3(0.93, 0.95, 0.94) * uAir, uHorizon, fog), clamp(a, 0.0, 0.9) * (1.0 - fog));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new Mesh(g, m);
  o.renderOrder = 1; o.frustumCulled = false; o.visible = false;
  return o;
}
