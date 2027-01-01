import { Group, Vector3, type Mesh, type Scene } from 'three';
import { yielding, RAPIER, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import { CROWD } from '../people/crowd';
import { propFor } from '../people/props';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import type { Task } from '../story/Story';
import { Kit, type Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import type { Terrain } from '../world/Terrain';
import { FIXES } from './fixes';
import { BEFORE, GROWTH, WORTH, type Change, type ChangeId, type Neighbour } from './growth';
import type { State } from './State';
import { TOWN_MODELS, welcome } from './townModels';
import { KEEPERS } from '../people/keepers';
import { seating } from '../world/seats';

/** Beyond this none of it can be made out. */
const SEEN = 300, NEAR = 70;
/** Close enough to have seen it for yourself. */
const LOOKED = 13;
const SEATED = 0.36;

/** One of the people it brought. They keep to one spot, at their own hours. */
export class Resident {
  readonly model: CharacterModel;
  readonly position = new Vector3();
  readonly tall: number;
  indoors = true; talking = false;
  private body: RAPIER.Collider;
  private doing: Doing = 'idle';
  private next = 0; private n = 0;
  private held: Doing | null = null;
  constructor(readonly who: Neighbour, private physics: Physics, private parent: Group) {
    const { look } = CROWD[who.body] ?? KEEPERS[who.body];
    this.model = new CharacterModel(who.body, look); this.model.lead = true; this.tall = 1.72 * (look.height ?? 1) * (look.child ? 0.72 : 1);
    this.body = physics.world.createCollider(yielding(RAPIER.ColliderDesc.capsule(0.5, 0.24))); this.body.setEnabled(false);
  }
  /** Something particular, straight away. */
  act(doing: Doing) { if (this.who.doing[0] === doing) return; this.who.doing = [doing]; this.doing = doing; }
  /** Somewhere else, all at once. */
  move(at: { x: number; z: number; yaw: number }) { this.who.at = at; this.indoors = true; this.model.group.removeFromParent(); }
  get sits() { return this.who.doing[0] === 'sit'; }
  update(dt: number, eye: Vector3, hour: number, here: boolean, rain: number, ground: (x: number, z: number) => number) {
    const { at, hours } = this.who, away = Math.hypot(at.x - eye.x, at.z - eye.z), out = here && hours.some(([a, b]) => hour >= a && hour < b) && away < NEAR;
    if (out === this.indoors) {
      this.indoors = !out;
      if (out) { this.position.set(at.x, ground(at.x, at.z), at.z); void this.model.sketch(); this.parent.add(this.model.group); this.body.setTranslation({ x: at.x, y: this.position.y + 0.75, z: at.z }); }
      else this.model.group.removeFromParent();
      this.body.setEnabled(out);
    }
    if (!out) return;
    if ((this.next -= dt) < 0) { this.next = 6 + ((this.n++ * 5) % 9); this.doing = this.who.doing[this.n % this.who.doing.length]; }
    const g = this.model.group, turned = Math.atan2(eye.x - at.x, eye.z - at.z), doing = this.talking && !this.sits ? 'idle' : this.doing;
    g.position.copy(this.position); g.position.y += this.who.up ?? 0; if (this.sits) g.position.y += 0.46 + 0.09 - (0.875 - SEATED);
    g.rotation.y = this.talking && !this.sits ? turned : at.yaw;
    const wet = rain > 0.15 && !this.sits, need = !wet && ['sweep', 'drink', 'write'].includes(doing) ? doing : null;
    if (need !== this.held) { this.held = need; this.model.hold(need ? propFor(need) : null); }
    if (away < 34 && !this.model.finished) void this.model.refine();
    this.model.detail(away < 28 ? 0 : 20);
    this.model.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing, talking: this.talking ? 1 : 0, umbrella: wet });
  }
  dispose() { this.physics.world.removeCollider(this.body, true); this.model.group.removeFromParent(); }
}

/**
 * Minato, coming back. Every delivery, repair, story and friendship adds up, and now and then the
 * village has changed by morning: never more than one thing at a time, and it always stays.
 */
export class Town {
  private group = new Group();
  private shown = new Map<ChangeId | 'welcome', { group: Group; kit: Kit; key: string }>();
  readonly folk: { r: Resident; of: Change }[];
  /** People who came some other way. */
  others: () => number = () => 0;
  /** The festival needs the whole quay. */
  hush = false;
  onSeen: (c: Change) => void = () => {};
  onTalk: (r: Resident, lines: string[]) => void = () => {};
  private gate: { x: number; z: number; yaw: number };

  constructor(private state: State, private physics: Physics, private lamps: Lamps, terrain: Terrain, scene: Scene, spots: Spots, private ground: (x: number, z: number) => number, private friends: () => number) {
    scene.add(this.group);
    this.folk = GROWTH.flatMap((c) => c.folk.map((f) => ({ r: new Resident(f, physics, this.group), of: c })));
    for (const { r } of this.folk) spots.add({ x: r.who.at.x, z: r.who.at.z, r: 1.9, prompt: () => (r.indoors || r.sits ? null : `Talk to ${r.who.name.replace(/^A /, 'the ')}`), use: () => this.onTalk(r, r.who.says[(state.s.day + state.s.delivered) % r.who.says.length]) });
    // On the grass between the road and the harbour, where everybody goes by
    const road = terrain.road('coast'), { i } = road.nearest(45, 124), a = road.side(i, road.half + 2.4), b = road.side(i, -road.half - 2.4), p = a.z > b.z ? a : b, d = road.dir(i), s = Math.sign(d.x) || 1;
    this.gate = { x: p.x, z: p.z, yaw: Math.atan2(-d.x * s, -d.z * s) - 0.35 };
  }

  /** How much has been done for the place. */
  get heart() {
    const s = this.state.s, w = WORTH;
    let n = s.delivered * w.delivery + this.friends() * w.friend + Object.values(s.quests).filter((q) => q === 'done').length * w.quest;
    for (const f of FIXES) { const done = s.fixes[f.id] === 'done'; n += (done ? w.fix : 0) + (f.stages.length > 1 ? (done ? f.stages.length : s.built[f.id] ?? 0) * w.round : 0); }
    return n;
  }
  get count() { return this.state.s.town ?? 0; }
  has(id: ChangeId) { return GROWTH.findIndex((c) => c.id === id) < this.count; }
  get done() { return GROWTH.slice(0, this.count); }
  get people() { return BEFORE + this.others() + this.done.reduce((n, c) => n + c.people, 0); }
  /** How far to the next change, 0 to 1. */
  get along() { const next = GROWTH[this.count], from = GROWTH[this.count - 1]?.at ?? 0; return next ? Math.max(0, Math.min(1, (this.heart - from) / (next.at - from))) : 1; }
  /** What it feels like from here. */
  get mood() {
    const next = GROWTH[this.count], from = GROWTH[this.count - 1]?.at ?? 0;
    if (!next) return 'There are people about all day now, and most of them wave.';
    const k = (this.heart - from) / (next.at - from);
    return k >= 1 ? 'Something\'s going on. Sleep, and have a look round in the morning.' : k > 0.6 ? 'People are planning something. They stop talking when you come in, and smile.' : k > 0.25 ? 'It\'s getting busier. You can hear people talking on the quay.' : 'Every delivery, repair and new friend brings more people back.';
  }

  /** Overnight. Says what's new, if anything is. */
  dawn(): Change | null {
    const next = GROWTH[this.count];
    if (!next || this.heart < next.at) return null;
    this.state.s.town = this.count + 1;
    this.eye.x = Infinity;
    return next;
  }
  /** Make the world match the saved state. Saves from before any of this get what they've earned, and one more to wake up to. */
  restore() {
    const s = this.state.s, due = GROWTH.filter((c) => this.heart >= c.at).length;
    if (s.town === undefined) { s.town = Math.max(0, due - 1); s.townSeen = s.town; }
    this.eye.x = Infinity;
  }

  private eye = new Vector3(Infinity, 0, 0);
  /** Something's different: have another look at everything. */
  look() { this.eye.x = Infinity; }
  private quiet = false;
  update(dt: number, eye: Vector3, you: Vector3, hour: number, rain: number) {
    if (eye.distanceTo(this.eye) > 15 || this.quiet !== this.hush) {
      this.eye.copy(eye); this.quiet = this.hush;
      const near = Math.hypot(eye.x - 60, eye.z - 128) < SEEN;
      for (const c of GROWTH) { const packed = this.hush && (c.id === 'morning' || c.id === 'noodles'); this.show(c.id, near, `${this.has(c.id) && !packed}`, (kit) => TOWN_MODELS[c.id](kit, this.has(c.id) && !packed, this.ground)); }
      this.show('welcome', near, `${this.people}`, (kit) => { const { x, z, yaw } = this.gate; kit.at(x, this.ground(x, z), z, yaw, () => welcome(kit, this.people)); });
    }
    for (const { r, of } of this.folk) r.update(dt, eye, hour, this.has(of.id) && !this.hush, rain, this.ground);
    const fresh = GROWTH[this.state.s.townSeen ?? 0];
    if (fresh && (this.state.s.townSeen ?? 0) < this.count && Math.hypot(fresh.see.x - you.x, fresh.see.z - you.z) < LOOKED) { this.state.s.townSeen = (this.state.s.townSeen ?? 0) + 1; this.onSeen(fresh); }
  }
  private show(id: ChangeId | 'welcome', near: boolean, key: string, make: (kit: Kit) => void) {
    const was = this.shown.get(id);
    if (was && near && was.key === key) return;
    if (was) {
      this.group.remove(was.group); was.group.traverse((o) => (o as Mesh).geometry?.dispose());
      for (const c of was.kit.colliders) this.physics.drop(c);
      this.lamps.remove(was.kit.lamps as Lamp[]); seating.remove(was.kit.seats); this.shown.delete(id);
    }
    if (!near) return;
    const kit = new Kit(this.physics, Infinity, { height: this.ground, road: () => Infinity }), group = new Group();
    make(kit); kit.build(group); this.group.add(group); this.lamps.add(kit.lamps as Lamp[]); seating.add(kit.seats);
    this.shown.set(id, { group, kit, key });
  }

  /** Something new that you haven't been to look at yet. */
  tasks(): Task[] {
    const fresh = GROWTH[this.state.s.townSeen ?? 0];
    return fresh && (this.state.s.townSeen ?? 0) < this.count ? [{ title: 'Something new in Minato', detail: 'Go and have a look', ready: false, ...fresh.see }] : [];
  }
}
