import { Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Quaternion, Vector3, type Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { clamp, seeded } from '../core/math';
import { ALL, groups, Layer, RAPIER, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { VillagerId } from '../people/cast';
import type { Task } from '../story/Story';
import type { Truck } from '../vehicle/Truck';
import { Kit } from '../world/Kit';
import type { Road } from '../world/Road';
import { season } from '../world/Season';
import type { Terrain } from '../world/Terrain';
import { TINTS, trees } from '../world/Vegetation';
import type { Weather } from '../world/Weather';
import { by, near, type XZ } from '../world/layout';
import { chalkRing, setDown } from './drops';
import type { State } from './State';
import { looseModel, type LooseLook } from './typhoonModels';

/** The day of summer it arrives, and the hours it takes over it. It has gone by the time anybody is up. */
const DAY = 3, CLOUD = 12.5, RAIN = 15.5, LANDS = 17.5;
/** What a thing tied down is worth to whoever owns it, and a tree off the road to the county. */
export const TIED = 380, CLEARED = 520;
/** Goes with the rope before it holds, and how near the thing the sandbag has to be. */
const KNOTS = 3, BAG = 2.6;
const JOB = 'typhoon';
/** Rope: how far it reaches, and where it hooks on under the tailgate. */
const ROPE = 9, HITCH = new Vector3(0, 0.44, -1.72);
/** A fallen tree: metres of trunk, how thick, and what it weighs. */
const LONG = 7.4, THICK = 0.22, WEIGHT = 210;
/** How hard it is to drag. An empty kei truck has to manage it up a hill of one in ten. */
const DRAG = 0.34;
/** Days after which the county's own crew gets round to whatever is left. */
const CREW = 2;
/** Enough road for another kei truck to get by, in metres. */
const ROOM = 2.1;

interface Loose { id: string; name: string; at: { x: number; z: number; yaw: number }; look: LooseLook; who: VillagerId; thanks: string; lost: string }
/** Things that will not be there in the morning unless somebody does something about it. */
export const LOOSE: Loose[] = [
  { id: 'cafe', name: 'the café parasols', at: by('cafe', 5.2, 4.6), look: 'parasols', who: 'sachiko', thanks: 'Sachiko found her parasols exactly where she left them', lost: 'The café parasols are in the harbour. Both of them' },
  { id: 'quay', name: 'the skiff on the quay', at: { x: 50, z: 139.5, yaw: 0.3 }, look: 'skiff', who: 'genzo', thanks: 'Genzo tapped the skiff twice, and then tapped you', lost: 'The skiff went for a walk along the quay in the night' },
  { id: 'farm', name: "Tomoe's seedlings", at: by('farm', 5, 8), look: 'frames', who: 'tomoe', thanks: 'Tomoe has not lost one seedling. She counted', lost: "Tomoe's seedlings are now everybody's seedlings" },
  { id: 'beach', name: "Ono's ice stand", at: { x: -202.4, z: 29, yaw: Math.PI / 2 }, look: 'stand', who: 'ono', thanks: "Ono's stand did not move. Ono did a small dance", lost: "Ono's stand is upside down. He says it has never been so clean underneath" },
  { id: 'school', name: 'the football goal', at: by('playground', -6, 9.4), look: 'goal', who: 'aoi', thanks: 'The goal is still a goal. Aoi says ten thank-you letters are on the way', lost: 'The football goal has gone to sit in the hedge' },
  { id: 'yard', name: 'the timber at the ice house', at: { x: 14.5, z: -212.5, yaw: 0.2 }, look: 'planks', who: 'nagi', thanks: "Nagi's timber stayed in its pile. Nagi was impressed. Nagi is never impressed", lost: "Nagi's timber is all over the north road's verge" },
];

/** Where the woods lean over the road. A few of them come down each time. */
const FALLS: { road: string; at: XZ }[] = [
  { road: 'coast', at: [160, 114] }, { road: 'coast', at: [217, -76] }, { road: 'coast', at: [116, -195] }, { road: 'coast', at: [-160, -160] },
  { road: 'coast', at: [-205, -48] }, { road: 'mountain', at: [-4, -34] }, { road: 'mountain', at: [-36, -128] }, { road: 'coast', at: [-116, 162] },
];
const DOWN = 4;

interface Tree { k: number; road: Road; i: number; body: RAPIER.RigidBody; group: Group; done: boolean; clear: number }

/**
 * One big storm a summer. The day before is for tying things down, the night is for staying in,
 * and the morning after is for towing trees off the road, under the bluest sky of the year.
 */
export class Typhoon {
  onSay: (text: string) => void = () => {};
  onTied: (l: Loose) => void = () => {};
  onKnot: (at: Vector3) => void = () => {};
  onCleared: (left: number) => void = () => {};
  private rings: Mesh[] = [];
  private shown = new Map<string, { group: Group; kit: Kit; key: string }>();
  private knots = new Map<string, number>();
  private trees: Tree[] = [];
  private tow: { tree: Tree; end: number; long: number; joint: RAPIER.ImpulseJoint } | null = null;
  private cord = new Group();
  private links: Mesh[] = [];
  private eye = new Vector3(Infinity, 0, 0);
  private blowing = 0;
  private depot = near('hall', 4.1, 6.092);

  constructor(private state: State, private physics: Physics, private terrain: Terrain, private truck: Truck, private cargo: Cargo, private weather: Weather, private scene: Scene, spots: Spots, private ground: (x: number, z: number) => number) {
    for (const l of LOOSE) spots.add({ x: l.at.x, z: l.at.z, r: 2.7, keen: () => this.ready(l), prompt: () => this.prompt(l), use: () => this.tie(l) });
    const rope = new MeshLambertMaterial({ color: '#d8c28e' }), link = new CylinderGeometry(0.018, 0.018, 1, 6).rotateX(Math.PI / 2);
    for (let i = 0; i < 9; i++) { const m = new Mesh(link, rope); m.castShadow = true; this.links.push(m); this.cord.add(m); }
    this.cord.visible = false; scene.add(this.cord);
    // The spot goes wherever the tree has got to
    this.knot = { x: 0, z: 0, r: 2.6, prompt: () => this.ropePrompt(), keen: () => !!this.near && !this.tow, use: () => this.rope() };
    spots.add(this.knot);
  }
  private knot: { x: number; z: number; r: number; prompt: () => string | null; keen: () => boolean; use: () => void };

  // ---- the calendar ----
  private get log() { return this.state.s.typhoon; }
  /** Today is the day it comes, and there's still time. */
  get eve() { return season.is('summer') && season.day === DAY && this.weather.hour >= 5 && this.weather.hour < LANDS; }
  /** It is here. */
  get raging() { const h = this.weather.hour; return !!this.log && !this.log.down && season.is('summer') && season.day === DAY && (h >= LANDS || h < 5); }
  /** Things to be cleared up. */
  get after() { return !!this.log?.trees.length; }

  /** A new day has started. Returns what people are saying about it, if anything. */
  dawn(): string | null {
    const s = this.state.s;
    if (season.is('summer') && season.day === DAY) {
      s.typhoon = { day: s.day, tied: [], trees: [], down: false };
      this.restore();
      return 'Typhoon tonight. There are sandbags out at the hall';
    }
    const log = this.log;
    if (!log) return null;
    if (!log.down && s.day > log.day) {
      // It came through in the night
      log.down = true;
      const r = seeded(log.day * 31 + 7), from = FALLS.map((_, k) => k);
      while (log.trees.length < DOWN) log.trees.push(from.splice(Math.floor(r() * from.length), 1)[0]);
      this.weather.set('fair', true, 900);
      this.cargo.recall(JOB); this.restore();
      return `The typhoon has gone. ${log.trees.length} trees are down across the roads`;
    }
    if (log.down && s.day >= log.day + CREW + 1 && log.trees.length) {
      log.trees = []; this.restore();
      return 'The county crew has cleared the last of the trees';
    }
    // After a week it's as if it never happened
    if (s.day > log.day + 6 && log.trees.length === 0) { delete s.typhoon; this.restore(); }
    return null;
  }
  /** What to say the morning after, one line each. */
  news() { const log = this.log; return log ? LOOSE.filter((l) => !log.tied.includes(l.id)).map((l) => `${l.lost}.`).slice(0, 2) : []; }

  /** Make the world match the saved state. */
  restore() {
    for (const r of this.rings) { this.scene.remove(r); r.geometry.dispose(); }
    this.rings = []; this.knots.clear(); this.untie(); this.eye.x = Infinity;
    for (const t of this.trees) this.fell(t);
    this.trees = [];
    const log = this.log;
    if (!log) { this.cargo.recall(JOB); return; }
    if (!log.down) {
      this.lay();
      const n = LOOSE.length - log.tied.length;
      if (n && this.eve) this.cargo.supply(JOB, { sandbag: n }, this.depot, { x: this.depot[0], z: this.depot[1], r: 6 }, this.ground);
    } else for (const k of log.trees) this.trees.push(this.topple(k));
  }
  private lay() {
    for (const r of this.rings) { this.scene.remove(r); r.geometry.dispose(); }
    this.rings = LOOSE.filter((l) => !this.log!.tied.includes(l.id)).map((l) => chalkRing({ x: l.at.x, z: l.at.z, r: BAG }, this.ground));
    if (this.eve) for (const r of this.rings) this.scene.add(r);
  }

  // ---- the day before ----
  private bag(l: Loose) { return setDown(this.cargo, this.truck, { x: l.at.x, z: l.at.z, r: BAG }, (k) => k === 'sandbag')[0]; }
  private open(l: Loose) { return this.eve && !!this.log && !this.log.tied.includes(l.id); }
  private ready(l: Loose) { return this.open(l) && !!this.bag(l); }
  private prompt(l: Loose) {
    if (!this.open(l) || this.cargo.held) return null;
    const k = this.knots.get(l.id) ?? 0;
    return !this.bag(l) ? `Look at ${l.name}` : ['Throw a rope over it', 'Pull it tight', 'Knot it'][k];
  }
  private tie(l: Loose) {
    const bag = this.bag(l), log = this.log;
    if (!log) return;
    if (!bag) { this.onSay('A rope on its own will not hold it. Set a sandbag down inside the chalk'); return; }
    const k = (this.knots.get(l.id) ?? 0) + 1;
    this.onKnot(new Vector3(l.at.x, this.ground(l.at.x, l.at.z) + 0.6, l.at.z));
    if (k < KNOTS) { this.knots.set(l.id, k); return; }
    this.cargo.remove(bag); log.tied.push(l.id); this.state.s.money += TIED;
    this.lay(); this.eye.x = Infinity; this.onTied(l);
  }

  // ---- while it's here ----
  /** Every physics step: the wind takes hold of whatever is out in it. */
  blow(dt: number) {
    this.blowing += dt;
    const k = clamp((this.weather.now.wind - 1.7) / 1.7, 0, 1), b = this.truck.body, p = b.translation();
    if (k <= 0 || !this.truck.occupied || this.terrain.indoors(p.x, p.y, p.z)) return;
    const t = this.blowing, gust = 0.45 + 0.55 * Math.max(0, Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.73 + 1) * 0.4), push = 740 * 2.6 * k * gust * Math.min(1, Math.abs(this.truck.speed) / 5) * dt;
    b.applyImpulse({ x: Math.sin(GALE) * push, y: 0, z: Math.cos(GALE) * push }, true);
    const across = Math.sin(GALE - this.truck.yaw); b.applyTorqueImpulse({ x: 0, y: across * push * 0.16, z: 0 }, true);
  }
  private held = false;
  private sky() {
    const w = this.weather, h = w.hour;
    if (!season.is('summer') || season.day !== DAY || !this.log || this.log.down) { if (this.held || w.kind === 'typhoon') { this.held = false; if (!this.log?.down) w.set('cloudy'); } return; }
    const kind = h >= LANDS || h < 5 ? 'typhoon' : h >= RAIN ? 'rain' : h >= CLOUD ? 'overcast' : null;
    if (kind) { this.held = true; if (w.kind !== kind) w.set(kind, false, 1e5); }
  }

  // ---- the morning after ----
  private topple(k: number): Tree {
    const f = FALLS[k], road = this.terrain.road(f.road), i = road.nearest(...f.at).i, r = seeded(k * 71 + 3), side = r() < 0.5 ? 1 : -1, d = road.dir(i);
    // Roots on one side, crown on the other, and nothing getting past
    const mid = road.side(i, side * 0.5), yaw = Math.atan2(-d.z * -side, d.x * -side) + (r() - 0.5) * 0.35, y = Math.max(mid.y, this.ground(mid.x, mid.z));
    const model = trees().broad[k % 2], group = new Group(), lying = new Group();
    for (const part of [model.trunk, model.leaves]) { const m = new Mesh(part.near, part.mat); m.castShadow = m.receiveShadow = true; if (part === model.leaves) (m.geometry = part.near.clone(), paint(m, TINTS.broadleaf[k % 5])); lying.add(m); }
    // Lying along +z, with the middle of the trunk in the middle of the body
    lying.scale.set(0.95, 1.3, 0.95); lying.rotation.x = Math.PI / 2; lying.position.z = -LONG / 2; group.add(lying); this.scene.add(group);
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
    const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(mid.x, y + 0.55, mid.z).setRotation(q).setLinearDamping(0.5).setAngularDamping(1.6));
    const add = (c: RAPIER.ColliderDesc, mass: number) => this.physics.world.createCollider(c.setMass(mass).setFriction(DRAG).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(groups(Layer.Thin, ALL)), body);
    add(RAPIER.ColliderDesc.capsule(LONG / 2 - THICK, THICK).setRotation(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)), WEIGHT * 0.75);
    // The crown props itself up on its branches
    add(RAPIER.ColliderDesc.roundCuboid(1.05, 0.34, 0.95, 0.12).setTranslation(0, 0.12, LONG * 0.22), WEIGHT * 0.25);
    body.setEnabled(false);
    this.physics.track(body, group);
    return { k, road, i, body, group, done: false, clear: 0 };
  }
  private fell(t: Tree) { this.scene.remove(t.group); this.physics.untrack(t.body); this.physics.world.removeRigidBody(t.body); }
  /** Either end of the trunk, in the world. */
  private endOf(t: Tree, end: number, out = new Vector3()) { return out.set(0, 0, end * (LONG / 2 - 0.4)).applyQuaternion(new Quaternion().copy(t.body.rotation())).add(t.body.translation()); }
  /** The tree by your side, and which end of it. */
  private near: { tree: Tree; end: number } | null = null;
  private reach() { return this.near ? this.truck.toWorld(HITCH.clone()).distanceTo(this.endOf(this.near.tree, this.near.end)) : Infinity; }
  private ropePrompt() {
    if (this.tow) return 'Untie the rope';
    if (!this.near || this.near.tree.done || this.cargo.held) return null;
    return this.reach() > ROPE ? 'Look at the tree' : 'Tie it to the back of the truck';
  }
  private rope() {
    if (this.tow) { this.untie(); return; }
    if (!this.near) return;
    const { tree, end } = this.near, far = this.reach();
    if (far > ROPE) { this.onSay('Too heavy to shift by hand. Back the truck up to it, and there is a rope behind the seat'); return; }
    const long = Math.max(3.6, far + 0.25), at = { x: 0, y: 0, z: end * (LONG / 2 - 0.4) };
    const joint = this.physics.world.createImpulseJoint(RAPIER.JointData.rope(long, { x: HITCH.x, y: HITCH.y, z: HITCH.z }, at), this.truck.body, tree.body, true);
    this.tow = { tree, end, long, joint };
    this.onKnot(this.endOf(tree, end)); this.onSay('Tied on. Now pull it clear, gently, and off to one side');
  }
  untie() { if (this.tow) { this.physics.world.removeImpulseJoint(this.tow.joint, true); this.tow = null; } this.cord.visible = false; }

  /** The widest way past, in metres. */
  private gap(t: Tree) {
    const { road } = t, v = new Vector3(), at: number[] = [];
    let along = false;
    for (const e of [-1, -0.5, 0, 0.5, 1]) {
      v.set(0, 0, (e * LONG) / 2).applyQuaternion(new Quaternion().copy(t.body.rotation())).add(t.body.translation());
      const n = road.nearest(v.x, v.z), d = road.dir(n.i), c = road.at(n.i), off = -d.z * (v.x - c.x) + d.x * (v.z - c.z);
      const room = e > 0 ? 0.85 : 0.3; at.push(off - room, off + room);
      along ||= n.dist < road.half + 1;
    }
    if (!along) return 9;
    const lo = Math.min(...at), hi = Math.max(...at), h = road.half;
    return clamp(Math.max(lo + h, h - hi), 0, h * 2);
  }
  /** For the traffic: roads nobody else will be using. */
  get blocked() { return this.trees.filter((t) => !t.done).map((t) => { const p = t.body.translation(); return { x: p.x, z: p.z, r: 3.4 }; }); }
  /** For the ground, which is only solid where something needs it. */
  get bodies() { return this.trees.filter((t) => t.body.isEnabled()).map((t) => t.body.translation()); }

  tasks(): Task[] {
    const log = this.log;
    if (!log) return [];
    if (this.eve && !log.down) {
      const left = LOOSE.filter((l) => !log.tied.includes(l.id));
      if (!left.length) return [];
      const hours = Math.max(1, Math.round(LANDS - this.weather.hour)), me = this.truck.model.group.position, aboard = this.cargo.loaded().some((i) => i.kind === 'sandbag') || this.cargo.held?.kind === 'sandbag';
      const set = left.find((l) => this.bag(l)), next = set ?? [...left].sort((a, b) => Math.hypot(a.at.x - me.x, a.at.z - me.z) - Math.hypot(b.at.x - me.x, b.at.z - me.z))[0];
      const to = aboard || set ? next.at : { x: this.depot[0], z: this.depot[1] };
      return [{ title: BEFORE, detail: `${aboard || set ? `Tie down ${next.name}. ${left.length} to go` : 'Sandbags at the hall'}. About ${hours} ${hours > 1 ? 'hours' : 'hour'} left`, ready: !!set, x: to.x, z: to.z }];
    }
    const left = this.trees.filter((t) => !t.done);
    if (!log.down || !left.length) return [];
    const me = this.truck.model.group.position, far = (t: Tree) => { const p = t.body.translation(); return Math.hypot(p.x - me.x, p.z - me.z); }, t = this.tow?.tree ?? [...left].sort((a, b) => far(a) - far(b))[0], p = t.body.translation();
    return [{ title: AFTER, detail: this.tow ? 'Pull it off to one side, so people can get by' : `${left.length} ${left.length > 1 ? 'trees' : 'tree'} across the road. Rope it to the truck`, ready: false, x: p.x, z: p.z }];
  }

  update(dt: number, eye: Vector3, you: Vector3 | null) {
    this.sky();
    // The sandbags are only wanted until it lands
    if (this.log && !this.log.down && !this.eve && this.rings.some((r) => r.parent)) { for (const r of this.rings) this.scene.remove(r); this.cargo.recall(JOB); }
    if (eye.distanceTo(this.eye) > 15) { this.eye.copy(eye); for (const l of LOOSE) this.show(l, eye); }
    // What isn't tied shakes, more and more as the wind gets up
    const shake = this.log && !this.log.down ? clamp((this.weather.now.wind - 0.9) / 2, 0, 1) : 0, t = performance.now() / 1000;
    for (const [id, s] of this.shown) { const k = this.log?.tied.includes(id) ? 0 : shake; s.group.position.set(Math.sin(t * 21) * 0.018 * k, Math.abs(Math.sin(t * 13)) * 0.02 * k, Math.cos(t * 17) * 0.018 * k); }

    this.near = null; let best = 3;
    for (const tree of this.trees) {
      const p = tree.body.translation(), far = Math.hypot(p.x - eye.x, p.z - eye.z), live = far < 90;
      tree.group.visible = far < 420;
      if (live !== tree.body.isEnabled()) { tree.body.setEnabled(live); this.physics.snap(tree.body); }
      if (!live || tree.done) continue;
      if (you) for (const end of [-1, 1]) { const d = this.endOf(tree, end).distanceTo(you); if (d < best) { best = d; this.near = { tree, end }; } }
      tree.clear = this.gap(tree) > ROOM ? tree.clear + dt : 0;
      if (tree.clear > 0.5) this.finish(tree);
    }
    const at = this.tow ? this.endOf(this.tow.tree, this.tow.end) : this.near ? this.endOf(this.near.tree, this.near.end) : null;
    this.knot.x = at?.x ?? 1e6; this.knot.z = at?.z ?? 1e6;
    this.drawRope();
  }
  private finish(t: Tree) {
    t.done = true; this.untie();
    const log = this.log!;
    log.trees = log.trees.filter((k) => k !== t.k); this.state.s.money += CLEARED;
    this.onCleared(log.trees.length);
  }
  /** Hangs in a curve until it's pulled straight. */
  private drawRope() {
    const { tow, cord } = this; cord.visible = !!tow;
    if (!tow) return;
    const a = this.truck.model.group.localToWorld(HITCH.clone()), g = tow.tree.group, b = new Vector3(0, 0, tow.end * (LONG / 2 - 0.4)).applyQuaternion(g.quaternion).add(g.position), slack = Math.max(0, tow.long - a.distanceTo(b)), sag = Math.min(0.4, Math.sqrt(slack * 0.4)), n = this.links.length, p = new Vector3(), q = new Vector3();
    const at = (k: number, out: Vector3) => { out.lerpVectors(a, b, k); out.y = Math.max(this.ground(out.x, out.z) + 0.03, out.y - Math.sin(k * Math.PI) * sag); return out; };
    this.links.forEach((m, i) => { at(i / n, p); at((i + 1) / n, q); m.position.lerpVectors(p, q, 0.5); m.lookAt(q); m.scale.set(1, 1, p.distanceTo(q) + 0.02); });
  }

  /** Standing about, tied down, or wherever the wind left it. */
  private show(l: Loose, eye: Vector3) {
    const log = this.log, near = Math.hypot(l.at.x - eye.x, l.at.z - eye.z) < 260, on = near && !!log, key = log ? `${log.down}${log.tied.includes(l.id)}` : '', was = this.shown.get(l.id);
    if (was && on && was.key === key) return;
    if (was) { this.scene.remove(was.group); was.group.traverse((o) => (o as Mesh).geometry?.dispose()); for (const c of was.kit.colliders) this.physics.world.removeCollider(c, true); this.shown.delete(l.id); }
    if (!on) return;
    const kit = new Kit(this.physics, Infinity), group = new Group(), tied = log!.tied.includes(l.id);
    kit.at(l.at.x, this.ground(l.at.x, l.at.z), l.at.z, l.at.yaw, () => looseModel(kit, l.look, tied, log!.down && !tied));
    kit.build(group); this.scene.add(group); this.shown.set(l.id, { group, kit, key });
  }
}
/** Which way it blows: up from the south-west. */
const GALE = Math.PI * 0.72;
export const BEFORE = 'Before the typhoon', AFTER = 'After the typhoon';

/** The leaves are tinted a tree at a time, so one on its own needs its colour put in. */
function paint(m: Mesh, tint: string) {
  const c = new Color(tint), col = m.geometry.getAttribute('color');
  if (!col) return;
  for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
}
