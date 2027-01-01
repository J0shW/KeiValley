import { Group, Quaternion, Vector3, type Mesh, type Scene } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { CARGO, type CargoKind } from '../cargo/CrateModels';
import { clamp } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Task } from '../story/Story';
import type { Ride } from '../vehicle/Ride';
import type { Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import { Kit, type Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import { season } from '../world/Season';
import { by, near, site, type SiteId } from '../world/layout';
import { chalkRing, setDown } from './drops';
import { type Fares, tidy } from './fares';
import type { Neighbour } from './growth';
import { homeFront } from './moveModels';
import { PLACE, type PlaceId } from './places';
import type { State } from './State';
import { Resident } from './Town';
import { seating } from '../world/seats';

export interface Family {
  id: string; house: SiteId; name: string; jp: string; bike: string;
  /** Where their things have got to so far. */
  from: PlaceId; people: number;
  note: string; news: string; thanks: string[];
  things: CargoKind[];
  /** What they say while they're still standing next to it all. */
  hello: string[];
  folk: Neighbour[];
}
const HOURS: [number, number][] = [[6.5, 11.5], [14, 19]];
export const FAMILIES: Family[] = [
  {
    id: 'hayami', house: 'lanehouse', name: 'the Hayamis', jp: '速水', bike: '#d9702f', from: 'quay', people: 3,
    note: 'Into the empty house at the end of the lane', news: 'There are lights on in the house at the end of the lane',
    things: ['tansu', 'futon', 'table', 'fridge', 'plantpot', 'crate'],
    hello: ['This is everything we own. It came over on a boat, and it rained the whole way. Do you think it\'ll dry out?', 'It\'s the house at the end of the lane. We\'ve only seen it in photographs. Please be careful with the chest, it was my grandmother\'s. And the fridge, because I didn\'t have time to empty it.'],
    thanks: ['Is that all of it? It looked like so much when it was on the quay.', 'Ren\'s chosen his room already. It\'s a cupboard. I\'ve said he can have it until bedtime.', 'Thank you so much. Come for supper next week. I\'ll have found the plates by then.'],
    folk: [
      { body: 'p-mother', name: 'Mrs. Hayami', at: by('lanehouse', 0.9, 4.1, 0.2), hours: HOURS, doing: ['sweep', 'lookOut', 'idle'], says: [['Mrs. Hayashi came round and drew us a map. It\'s got everybody\'s name on it, and who to ask for what.'], ['We lived next to a railway line for ten years. I keep waking up because it\'s quiet.'], ['Ren walks to school on his own now. He\'s six. I followed him the first day, but he didn\'t need me.']] },
      { body: 'p-child', name: 'Ren', at: by('lanehouse', -3.4, 4.6, 0.7), hours: [[6.8, 8], [15, 18.5]], doing: ['cheer', 'lookOut', 'idle'], says: [['I live in a cupboard.'], ['Do you know Yui? She\'s the oldest girl. She says I can be in her team.'], ['Can your truck go in the sea? Have you tried? Can we try?']] },
    ],
  },
  {
    id: 'ishii', house: 'northhouse2', name: 'the Ishiis', jp: '石井', bike: '#3f7f9a', from: 'station', people: 2,
    note: 'Up to the old house by the north shore, over the bridge', news: 'Somebody has moved into the old house on the north shore',
    things: ['table', 'clock', 'fridge', 'futon', 'futon', 'parcel', 'parcel'],
    hello: ['We both work on computers, and we were paying a lot of money to look at a wall. So we\'ve moved.', 'Our van driver didn\'t like the look of the bridge. He\'s left us in a car park with all our things. Could you take us the rest of the way?'],
    thanks: ['You can see the sea from the kitchen. You can see it from the bath! We didn\'t even know that when we bought it.', 'The clock\'s stopped. I was going to mend it, but I think I\'ll leave it for a while.'],
    folk: [
      { body: 'p-clerk', name: 'Ms. Ishii', at: by('northhouse2', 0.8, 4.2, 0.1), hours: HOURS, doing: ['lookOut', 'drink', 'stretch'], says: [['I\'ve got forty-one emails waiting. There\'s a heron on the rocks, though, and I\'m watching that.'], ['I had a meeting out on the veranda, and everybody asked me if the sea was a picture.']] },
      { body: 'p-office', name: 'Mr. Ishii', at: by('northhouse2', -3.2, 4.8, -0.4), hours: [[7, 9], [16, 19]], doing: ['stretch', 'drink', 'idle'], says: [['I\'ve bought a hoe. Tomoe\'s coming to show me how to hold it.'], ['I ironed a shirt this morning, and then I remembered I don\'t need to. I wore it to dig in.']] },
    ],
  },
  {
    id: 'tanabe', house: 'easthouse2', name: 'the Tanabes', jp: '田辺', bike: '#7a8a4a', from: 'depot', people: 2,
    note: 'Home to the north-east, after thirty years away', news: 'The Tanabes are back in their old house, after thirty years',
    things: ['tansu', 'tansu', 'clock', 'futon', 'table', 'plantpot'],
    hello: ['We left when the ferry was still running. We said it would be for a year or two.', 'My husband built that house, and I held the ladder. Please be careful with the chest. It went out of that door, and I want to see it go back in.'],
    thanks: ['It\'s smaller than I remember. No, it\'s just the same. The trees have grown.', 'He\'s in the garden already. Somebody had moved his big stone, and he went straight to it.'],
    folk: [
      { body: 'p-gran', name: 'Grandma Tanabe', at: by('easthouse2', 0.9, 4.1, 0.2), hours: HOURS, doing: ['sweep', 'idle', 'lookOut'], says: [['I still wake up early and listen for the ferry. Then I remember, and I go back to sleep.'], ['Haru and I were at school together. Somebody put a frog in her desk, and she\'s always thought it was me. It was Isamu.']] },
      { body: 'p-gramps', name: 'Grandpa Tanabe', at: by('easthouse2', -3.3, 4.9, -0.3), hours: HOURS, doing: ['dig', 'stretch', 'idle'], says: [['The stone goes here. I\'ve been thinking about it for thirty years.'], ['Your grandfather sold me that truck once. He came back for it the same afternoon. He\'d walked home, and he hadn\'t liked it.']] },
    ],
  },
  {
    id: 'ueno', house: 'teahouse2', name: 'Ueno', jp: '上野', bike: '#a8562f', from: 'upstore', people: 1,
    note: 'A potter, moving from the mountains to the tea hills', news: 'There\'s smoke over the tea hills. It\'s only the potter\'s new kiln',
    things: ['crate', 'crate', 'plantpot', 'table', 'futon', 'fridge'],
    hello: ['It\'s nearly all pots. There\'s a bed in there somewhere as well.', 'They\'re packed in straw, but some always break. Last time I moved, I lost six. I\'d be very happy with fewer than that.'],
    thanks: ['I can\'t hear anything rattling. You must have driven beautifully.', 'The clay\'s red here. I went down to the road and dug some up. It\'s good, and it\'s all over your truck.'],
    folk: [{ body: 'p-beanie', name: 'Ueno', at: by('teahouse2', 0.8, 4.2, 0.2), hours: HOURS, doing: ['stretch', 'drink', 'write', 'idle'], says: [['I did my first firing, and everything cracked except one bowl. I had tea out of it. It\'s a start.'], ['Kiyo swapped me some tea for a teapot, and then she came back for another one, to send to a friend. I think I\'m going to like it here.']] }],
  },
];
/** Furniture put out where it can be got at: metres between pieces. */
const GAP = 1.15, JOB = 'move';
/** A jolt, in m/s all at once, that does no harm, and what each one above that costs. */
const SOFT = 1.5, DENT = 0.045;
/** What a rail and a quilt will soak up, in m/s², and what it costs above that every second. */
const EASY = 3.1, RUB = 0.0085;

/** Autumn is when people move. Everything they own, a small truck, and an empty house at the other end. */
export class Moves {
  /** The quilts, ropes and side rails are on the truck. */
  get fitted() { return this.state.fits('removal') && season.is('autumn'); }
  private ring: Mesh | null = null;
  private shown = new Map<string, { group: Group; kit: Kit; key: string }>();
  private folk: { r: Resident; f: Family }[] = [];
  private host: Resident | null = null; private hosting: Family | null = null;
  private crowd = new Group();
  private eye = new Vector3(Infinity, 0, 0);
  private speeds = new Map<CargoItem, Vector3>();
  private hush = 0;
  onSay: (text: string) => void = () => {};
  onKnock: () => void = () => {};
  onTalk: (r: Resident, lines: string[]) => void = () => {};
  onDone: (f: Family, pay: number, whole: number) => void = () => {};

  constructor(private state: State, private physics: Physics, private lamps: Lamps, private truck: Truck, private ride: Ride, private cargo: Cargo, private scene: Scene, spots: Spots, private fares: Fares, private ground: (x: number, z: number) => number) {
    scene.add(this.crowd);
    for (const f of FAMILIES) for (const who of f.folk) {
      const r = new Resident(who, physics, this.crowd); this.folk.push({ r, f });
      spots.add({ x: who.at.x, z: who.at.z, r: 1.9, prompt: () => (r.indoors ? null : `Talk to ${who.name}`), use: () => this.onTalk(r, who.says[(state.s.day + state.s.delivered) % who.says.length]) });
    }
    for (const f of FAMILIES) { const { at } = this.waitingAt(f); spots.add({ x: at.x, z: at.z, r: 2, prompt: () => (this.hosting === f && this.host && !this.host.indoors ? `Talk to ${f.folk[0].name}` : null), use: () => this.onTalk(this.host!, f.hello) }); }
  }
  get moved() { return this.state.s.moved?.done ?? []; }
  get people() { return FAMILIES.reduce((n, f) => n + (this.moved.includes(f.id) ? f.people : 0), 0); }
  get done() { return FAMILIES.filter((f) => this.moved.includes(f.id)); }
  /** Whose things are waiting, if anybody's. One family a day. */
  get current(): Family | null {
    const m = this.state.s.moved;
    if (!this.fitted || m?.day === this.state.s.day) return null;
    return FAMILIES.find((f) => !this.moved.includes(f.id)) ?? null;
  }
  drop(f: Family) { const [x, z] = near(f.house, 0.4, 5.6); return { x, z, r: 3.1 }; }
  private pickup(f: Family) { return PLACE[f.from].drop; }
  private waitingAt(f: Family) { const p = this.pickup(f); return { at: { x: p.x - 2.1, z: p.z + 0.9, yaw: Math.PI / 2 } }; }
  get pieces() { return this.cargo.items.filter((i) => i.job === JOB && !i.spent); }
  /** What shape it's all in, 0 to 1. */
  get whole() { const p = this.pieces; return p.length ? p.reduce((n, i) => n + (i.left ?? 1), 0) / p.length : 1; }
  pay(f: Family) { return tidy(700 + this.fares.effort(f.from, [this.drop(f).x, this.drop(f).z]) * 0.5 + f.things.length * 110); }

  /** Make the world match the saved state. */
  restore() {
    if (this.ring) { this.scene.remove(this.ring); this.ring.geometry.dispose(); this.ring = null; }
    this.eye.x = Infinity; this.speeds.clear();
    const f = this.current;
    this.host?.dispose(); this.host = null; this.hosting = f;
    if (!f || this.pieces.some((i) => !f.things.includes(i.kind))) this.cargo.recall(JOB);
    if (!f) return;
    this.host = new Resident({ ...f.folk[0], at: this.waitingAt(f).at, hours: [[0, 24]], doing: ['lookOut', 'idle', 'stretch'] }, this.physics, this.crowd);
    this.scene.add((this.ring = chalkRing(this.drop(f), this.ground)));
    this.layOut(f);
  }
  /** Whatever isn't about already goes in rows on the ground. */
  private layOut(f: Family) {
    const { x, z } = this.pickup(f), have = this.pieces.map((i) => i.kind);
    f.things.forEach((kind, k) => {
      const at = have.indexOf(kind);
      if (at >= 0) { have.splice(at, 1); return; }
      const px = x + ((k % 3) - 1) * GAP, pz = z + (Math.floor(k / 3) - 0.5) * GAP, item = this.cargo.create(kind, new Vector3(px, this.ground(px, pz) + CARGO[kind].size[1] / 2 + 0.03, pz), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.12 * (k % 3) - 0.1));
      item.job = JOB; item.age = 0; item.left = 1; item.model.scale.setScalar(0.01);
    });
  }
  tasks(): Task[] {
    const f = this.current;
    if (!f) return [];
    const drop = this.drop(f), all = this.pieces, set = setDown(this.cargo, this.truck, drop, (k) => f.things.includes(k)).filter((i) => i.job === JOB).length, aboard = this.cargo.loaded().filter((i) => i.job === JOB).length, held = this.cargo.held?.job === JOB, stray = this.cargo.astray(JOB, drop), to = stray && !held && (!aboard || Math.hypot(stray.x - this.truck.model.group.position.x, stray.z - this.truck.model.group.position.z) < 25) ? stray : drop;
    const where = set ? `${set} of ${all.length} in` : aboard + (held ? 1 : 0) < all.length ? `${aboard} of ${all.length} loaded` : 'All aboard';
    return [{ title: `Moving day: ${f.name}`, detail: aboard || set || held ? `${where}. ${Math.round(this.whole * 100)}% in one piece` : f.note, ready: false, x: to.x, z: to.z }];
  }

  /** Every physics step: knocks, and what they do to the furniture. */
  feel(dt: number) {
    if (!this.hosting) return;
    this.hush -= dt;
    // Whatever is on the truck rubs and knocks together in the corners, and the top of the pile gets the worst of it
    const v = new Vector3(), over = this.ride.over(EASY);
    if (over > 0) {
      const far = clamp(this.fares.effort(this.hosting.from, [this.drop(this.hosting).x, this.drop(this.hosting).z]) / 700, 1, 4);
      for (const i of this.cargo.loaded()) if (i.job === JOB) i.left = clamp((i.left ?? 1) - (over * RUB * dt * (0.6 + Math.max(0, this.truck.toLocal(v.copy(i.body.translation()), v).y - TRUCK.bed.floor))) / far, 0, 1);
      if (over > 2.6 && this.hush < 0) { const all = this.cargo.loaded().filter((i) => i.job === JOB); if (all.length) this.clink(all[Math.floor(Math.random() * all.length)]); }
    }
    for (const i of this.pieces) {
      if (!i.body.isEnabled() || i === this.cargo.held) { this.speeds.delete(i); continue; }
      v.copy(i.body.linvel()); const was = this.speeds.get(i);
      if (!was) { this.speeds.set(i, v.clone()); continue; }
      const jolt = was.distanceTo(v) - SOFT; was.copy(v);
      if (jolt <= 0 || (i.age ?? 9) < 2) continue;
      i.left = clamp((i.left ?? 1) - jolt * DENT - 0.012, 0, 1);
      if (this.hush < 0) this.clink(i);
    }
  }
  private clink(i: CargoItem) { this.hush = 8; this.onKnock(); this.onSay(TINK[i.kind] ?? 'Something cracked in the back'); }
  update(dt: number, eye: Vector3, hour: number, rain: number) {
    if (this.current !== this.hosting) this.restore();
    const f = this.hosting;
    if (eye.distanceTo(this.eye) > 15) { this.eye.copy(eye); for (const q of FAMILIES) this.show(q, eye); }
    for (const { r, f: q } of this.folk) r.update(dt, eye, hour, this.moved.includes(q.id), rain, this.ground);
    if (!f) return;
    const drop = this.drop(f), all = this.pieces;
    this.host?.update(dt, eye, hour, all.some((i) => Math.hypot(i.body.translation().x - this.pickup(f).x, i.body.translation().z - this.pickup(f).z) < 14), rain, this.ground);
    const set = setDown(this.cargo, this.truck, drop, (k) => f.things.includes(k)).filter((i) => i.job === JOB);
    if (all.length < f.things.length) { this.layOut(f); return; } // lost for good, so there turns out to be another
    if (set.length < all.length || set.some((i) => (i.age ?? 9) < 0.8)) return;
    const whole = this.whole, pay = tidy(this.pay(f) * (0.45 + 0.55 * whole) * (whole >= 0.92 ? 1.15 : 1));
    this.state.s.moved = { done: [...this.moved, f.id], day: this.state.s.day }; this.state.s.money += pay;
    this.onDone(f, pay, whole);
  }
  private show(f: Family, eye: Vector3) {
    const s = site(f.house), near = Math.hypot(s.x - eye.x, s.z - eye.z) < 300, on = this.moved.includes(f.id), key = `${on}`, was = this.shown.get(f.id);
    if (was && near && was.key === key) return;
    if (was) { this.scene.remove(was.group); was.group.traverse((o) => (o as Mesh).geometry?.dispose()); for (const c of was.kit.colliders) this.physics.drop(c); this.lamps.remove(was.kit.lamps as Lamp[]); seating.remove(was.kit.seats); this.shown.delete(f.id); }
    if (!near) return;
    const kit = new Kit(this.physics, Infinity, { height: this.ground, road: () => Infinity }), group = new Group();
    kit.at(s.x, this.ground(s.x, s.z), s.z, s.rot, () => homeFront(kit, s, on, { id: f.id, text: f.jp, bike: f.bike }));
    kit.build(group); this.scene.add(group); this.lamps.add(kit.lamps as Lamp[]); seating.add(kit.seats); this.shown.set(f.id, { group, kit, key });
  }
}
const TINK: Partial<Record<CargoKind, string>> = { tansu: 'All the drawers in the chest slid open', fridge: 'Something rolled over inside the fridge', clock: 'The clock has started striking', table: 'A table leg has come loose', futon: 'The futon took that one without any trouble', plantpot: 'The little tree lost a leaf', crate: 'Something clinked in the straw' };
