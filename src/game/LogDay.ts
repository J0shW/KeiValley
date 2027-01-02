import { BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { CARGO, createCargoModel } from '../cargo/CrateModels';
import { clamp, lerp, smoothstep } from '../core/math';
import { RAPIER, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Speaker } from '../people/Bubbles';
import type { Villager } from '../people/Villager';
import type { CharacterModel, Doing } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import type { Task } from '../story/Story';
import type { GateId, Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import { by, site } from '../world/layout';
import { DECK } from '../world/OuterBuildings';
import { season } from '../world/Season';
import type { Weather } from '../world/Weather';
import { dayOf, falls, titleOf } from './events';
import type { State } from './State';
import { Resident } from './Town';

export const JOB = 'logs';
/** How many are wanted by dark, how many the bed will take, and what each is worth. */
const WANTED = 12, FULL = 7, EACH = 160, BIG = 1800, CLEAN = 600;
const OPEN = 7, SHUT = 18, LATE = 21;
/** The end of the chute, in the clearing's own metres, and how far up the hill it goes. */
const LIP = { x: -2.4, z: -3.2, y: 0.8 }, TOP = -27;
const [LW, LH, LONG] = CARGO.log.size, [, BH] = CARGO.trunk.size;
/** Where each log lies in the bed, in the truck's metres: four along the bottom, then three in the dips. */
const REST = TRUCK.bed.front - 0.03 - LONG / 2, PITCH = LW + 0.012;
const SLOTS = [[-0.5, 0], [0.5, 0], [-1.5, 0], [1.5, 0], [0, 1], [-1, 1], [1, 1]].map(([x, up]) => new Vector3(x * PITCH, TRUCK.bed.floor + LH / 2 + 0.012 + up * (LH + 0.004), REST));
/** Sideways push (m/s²) at which the top row starts to complain, and at which one of them goes. */
const CREAK = 3.3, SLIP = 4.7;
/** Where to stop at the mill: beside the skids. */
const BAY = { x: DECK.x - 1.05, z: DECK.z };
/** The saw, where you stand to work it, and how far a log goes through. */
const SAW = { x: -1.6, z: -3.5 }, LEVER = { x: 0.55, z: -1.1 }, FROM = -1.05, TO = -5.3, CUT = 5;
const RIDE = ['...', '...Second gear for this bit.', '...Your grandfather used to talk all the way up. I miss it.', '...Good truck.', '...'];

interface Rolling { mesh: Group; from: Vector3; q: Quaternion; to: Vector3; t: number; big: boolean; side: number }

/**
 * One day each autumn the cedars come down off the hill. The logs slide down a chute, you back the truck up
 * to the end of it, and how many you take at once is between you and the bends.
 */
export class LogDay {
  private group = new Group(); private mill = new Group(); private path: Vector3[] = []; private far: number[] = [];
  private crew: Resident[]; private helpers: Resident[]; private queue: Group[] = [];
  private coming: { mesh: Group; kind: 'log' | 'trunk'; s: number; v: number; slot: number } | null = null;
  private wait = 0; private rolling: Rolling[] = []; private unloading: { t: number; side: GateId } | null = null;
  private pile: Group[] = []; private rag = ragOf(); private marks = new Group();
  private lean = 0; private creaked = 0; private lost = 0; private told = ''; private spoke = 0; private stale = true; private day = 0;
  private sawing: { t: number; going: boolean; halves: [Group, Group]; blade: Mesh; done: boolean } | null = null;
  private dust = new InstancedMesh(new SphereGeometry(1, 5, 4), new MeshStandardMaterial({ color: '#e2b77d', roughness: 1 }), 160); private flying: { p: Vector3; v: Vector3; s: number }[] = [];
  private riding = { said: 0, next: 0, slow: 0 };
  onNote: (text: string) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onTalk: (who: string, lines: string[], choices?: { label: string; act?: () => void }[], done?: () => void) => void = () => {};
  onSound: (what: 'slide' | 'land' | 'roll' | 'creak' | 'wedge' | 'saw' | 'split' | 'done' | 'coin', near: number) => void = () => {};
  onStay: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onUp: (to: { x: number; z: number; yaw: number }) => void = () => {};
  /** Go dark for a moment while things are moved about. */
  onCut: (go: () => void) => void = (go) => go();
  /** All of it done: the last one cut, and Kanbe has something to say. */
  onEnd: () => void = () => {};
  onChange: () => void = () => {};

  constructor(private state: State, scene: Scene, private physics: Physics, private cargo: Cargo, private truck: Truck, spots: Spots, private weather: Weather, private kanbe: () => Villager, private you: CharacterModel, private ground: (x: number, z: number, near?: number) => number, private shut: () => boolean) {
    this.base = ground(this.lip.x, this.lip.z);
    this.chute(); this.stumps(); this.bays();
    this.dust.count = 0; this.dust.frustumCulled = false; this.group.visible = this.mill.visible = false; scene.add(this.group, this.mill, this.dust);
    const some = (body: string, id: 'felling' | 'sawmill', x: number, z: number, yaw: number, doing: Doing[], name = '') => { const p = by(id, x, z, yaw); return new Resident({ body, name, at: { x: p.x, z: p.z, yaw: p.yaw }, hours: [[OPEN - 0.5, SHUT + 1]], doing, says: [] }, physics, id === 'felling' ? this.group : this.mill); };
    this.crew = [some('p-builder', 'felling', LIP.x - 1.7, LIP.z + 0.3, 0.5, ['idle'], 'Tetsu'), some('p-fisher', 'felling', LIP.x + 1.6, -19, -0.6, ['idle', 'lookOut']), some('p-gramps', 'felling', 6.6, -2.2, -0.9, ['drink', 'idle'])];
    this.helpers = [some('p-builder', 'sawmill', -4.2, 0.9, 2.7, ['idle']), some('p-fisher', 'sawmill', -5.4, 0.4, 2.4, ['drink', 'idle'])];
    const t = this.crew[0].who.at; spots.add({ x: t.x, z: t.z, r: 2, prompt: () => (this.crew[0].indoors ? null : 'Talk to Tetsu'), use: () => this.talk() });
  }
  private base = 0;
  private get lip() { return by('felling', LIP.x, LIP.z); }

  private get log() { const s = this.state.s, day = dayOf('logs', this.state); if (s.logs?.day !== day) s.logs = { day, in: 0, years: s.logs?.years ?? 0 }; return s.logs!; }
  get today() { return falls('logs', this.state) && !this.shut(); }
  /** The lunches have come. */
  fed() { if (season.is('autumn')) this.log.fed = true; }
  /** Kanbe's timber costs less for the rest of the season. */
  get cheap() { return season.is('autumn') && this.state.s.logs?.day === dayOf('logs', this.state) && !!this.state.s.logs.done; }
  private get working() { const h = this.weather.hour; return this.today && h >= OPEN && h < SHUT; }
  /** Standing at the saw: nothing else for a moment. */
  get busy() { return !!this.sawing; }
  get prompt() { const w = this.sawing; return w && !w.going ? 'Pull the lever' : null; }
  private get mine() { return this.cargo.items.filter((i) => i.job === JOB && !i.spent); }
  private riders: CargoItem[] = [];
  /** On the truck, and still in the world. */
  private get aboard() { return this.riders.filter((i) => this.cargo.items.includes(i)); }
  private get trunk() { return this.mine.find((i) => i.kind === 'trunk') ?? null; }
  /** Still to come down, once what's on the truck is counted. */
  private get left() { return WANTED - this.log.in - this.aboard.filter((i) => i.kind === 'log').length; }

  // ---- in the clearing -------------------------------------------------------------

  /** Is the back of the bed up against the chute, and square to it? */
  private get lined() {
    const { lip, truck } = this, l = truck.toLocal(V.set(lip.x, this.base + LIP.y, lip.z), V), turn = Math.cos(truck.yaw - lip.yaw), { rear } = TRUCK.bed;
    return { x: l.x, gap: rear - l.z, turn, near: Math.hypot(l.x, l.z - rear) < 8, ok: Math.abs(l.x) < 0.27 && l.z < rear - 0.7 && l.z > rear - 1.5 && turn > 0.987 && truck.upright > 0.95 };
  }
  /** Something to answer from the driver's seat. */
  get asking(): string | null {
    if (!this.today || Math.abs(this.truck.speed) > 0.3) return null;
    if (this.unloading || this.rolling.length || this.coming) return null;
    if (this.atDeck && this.aboard.length) return this.trunk ? 'Bring it in' : `Knock out the ${this.aboard.length > 1 ? 'wedges' : 'wedge'}`;
    if (!this.lined.ok || this.why || this.wait > 0) return null;
    if (this.log.big === 'ride') return this.trunk ? null : 'Send the big one down';
    if (!this.working || this.left <= 0 || this.free < 0) return null;
    return this.aboard.length ? `Another (${this.aboard.length} aboard)` : 'Send one down';
  }
  answer() {
    if (this.atDeck && this.aboard.length) { if (this.trunk) this.bringIn(); else this.letGo(); return; }
    const big = this.log.big === 'ride', slot = big ? 0 : this.free; if (slot < 0) return;
    if (!this.truck.gates.tail) { this.truck.setGate('tail', true); this.state.s.gates = [...new Set([...(this.state.s.gates ?? []), 'tail' as GateId])]; this.onSound('wedge', 1); }
    const mesh = createCargoModel(big ? 'trunk' : 'log'); this.group.add(mesh); this.coming = { mesh, kind: big ? 'trunk' : 'log', s: 0, v: big ? 0.6 : 1.2, slot };
    this.crewSays(big ? 'EVERYBODY STAND BACK!' : ['Coming down!', 'Mind your fingers!', 'Next!', 'Here she comes!'][this.aboard.length % 4], 1); this.onSound('slide', 1);
  }
  /** What's stopping it, if anything. */
  private get why() {
    const { truck } = this;
    if (truck.soil > 0) return 'There\'s earth in the bed. Tip it out first';
    if (truck.lift > 0 || truck.raised) return 'Bed down first, please';
    if (truck.gates.left || truck.gates.right) return 'Put the sides up, or the logs will roll off';
    if (this.log.big === 'ride' && this.aboard.some((i) => i.kind === 'log')) return 'Not with those on. The big one wants the bed to itself';
    return truck.bike || this.cargo.loaded().some((i) => i.job !== JOB) ? 'Empty the bed first' : '';
  }
  /** The next place in the bed with nothing in it. */
  private get free() {
    const at = this.aboard.map((i) => this.truck.toLocal(new Vector3().copy(i.body.translation()), new Vector3())), taken = (s: Vector3) => at.some((p) => Math.abs(p.x - s.x) < PITCH * 0.8 && Math.abs(p.y - s.y) < LH * 0.7);
    const k = SLOTS.findIndex((s) => !taken(s)); return k >= 4 && !SLOTS.slice(0, 4).every(taken) ? -1 : k;
  }
  private crewSays(text: string, wait = 2.4) { if (this.crew[0].indoors) return; this.told = text; this.spoke = wait; this.onSay(this.crew[0], text); }
  /** Waving you back. */
  private guide(driving: boolean) {
    const { lined: l, truck } = this; if (!driving || !l.near || this.coming || this.spoke > 0) return;
    if (this.log.big !== 'ride' && (!this.working || this.left <= 0)) return;
    if (this.trunk || this.aboard.length === FULL) return;
    const facing = l.turn > 0.5, why = this.why;
    const say = why && facing ? why : !facing ? (Math.abs(truck.speed) < 1 ? 'You\'re the wrong way round! Back her up to the chute!' : '') : l.ok ? (Math.abs(truck.speed) < 0.3 ? '' : 'Stop, stop! That\'s it!') : l.gap < 0.7 ? 'Too far! Forward a bit!'
      : l.x > 0.24 ? 'Your left! Left a bit!' : l.x < -0.24 ? 'Go right! Bit more right!' : l.turn < 0.987 ? 'Straighten up!' : truck.speed < -0.2 ? 'Good! Keep coming!' : '';
    if (say && say !== this.told) this.crewSays(say, 1.6);
  }
  /** Down the hill, along the flat, and up onto the bed. */
  private slide(dt: number) {
    const c = this.coming; if (!c) return;
    const { far, truck } = this, long = far[far.length - 1], stop = long - LONG / 2 - 0.1, slot = c.kind === 'trunk' ? V2.set(0, TRUCK.bed.floor + BH / 2 + 0.012, REST) : V2.copy(SLOTS[c.slot]);
    if (!this.lined.ok || truck.gates.left || truck.gates.right) { // driven off from under it
      if (c.s > stop - 1) { c.mesh.removeFromParent(); this.coming = null; this.wait = 2; this.crewSays('Hey! Come back! ...He\'s gone.'); return; }
    }
    truck.toWorld(slot, V2); const run = V2.distanceTo(this.along(stop, V3)), end = stop + run;
    const k = clamp(c.s / stop, 0, 1), drop = this.along(Math.min(stop, c.s) - 0.5, V).y - this.along(Math.min(stop, c.s) + 0.5, V3).y;
    // Quick on the hill, and hardly moving by the time it gets to you
    const most = c.s < stop ? lerp(c.kind === 'trunk' ? 5 : 8, 2.6, smoothstep(0.55, 1, k)) : Math.max(0.5, 2.6 * Math.sqrt(clamp((end - c.s) / run, 0, 1)));
    c.v = Math.min(most, c.v + (drop * 9 + 0.9) * dt); c.s += c.v * dt;
    if (c.s < stop) { this.along(c.s - 0.9, V); this.along(c.s + 0.9, V3); c.mesh.position.copy(this.along(c.s, V4)); aim(c.mesh.quaternion, V3.sub(V)); }
    else {
      const u = clamp((c.s - stop) / run, 0, 1); this.along(stop, V4); this.along(stop - 0.9, V); this.along(stop + 0.9, V3); aim(Q, V3.sub(V));
      c.mesh.position.lerpVectors(V4, V2, u); c.mesh.quaternion.slerpQuaternions(Q, truck.rotation(), smoothstep(0, 0.6, u));
      // Over the edge of the bed, and over whatever is there already
      c.mesh.position.y += Math.sin(u * Math.PI) * 0.03;
    }
    if (c.s < end - 0.02) return;
    c.mesh.removeFromParent(); this.coming = null;
    const item = this.cargo.create(c.kind, V2.clone(), truck.rotation()); item.job = JOB; this.cargo.own(item); this.physics.snap(item.body);
    this.count(); this.onSound('land', c.kind === 'trunk' ? 1.6 : 1); this.wait = this.log.fed ? 0.25 : 1.9; this.stale = true;
    const n = this.aboard.length;
    if (c.kind === 'trunk') { this.crewSays('That\'s the big one on. Gently now!', 5); this.onNote('The big cedar is aboard. Take it down to the mill'); }
    else if (!this.left) this.crewSays('That\'s the last one! Off you go!', 4);
    else if (n === FULL) this.crewSays('She\'s full! Look at her back end!', 4);
    else if (n === 4) this.crewSays('Four\'s plenty. You can take more, but go slowly.', 4);
    else if (n > 4) this.crewSays('Slow on the bends!', 3);
    this.onChange();
  }

  // ---- on the road ---------------------------------------------------------------------
  /** The top row isn't held by anything but its own weight. */
  private bends(dt: number) {
    const { truck } = this, up = this.aboard.filter((i) => i.kind === 'log' && !i.loose && truck.toLocal(V.copy(i.body.translation()), V).y > TRUCK.bed.floor + LH), held = this.cargo.netted || this.state.fits('boards');
    this.creaked = Math.max(0, this.creaked - dt);
    if (!up.length || held) { this.lean = 0; return; }
    const push = truck.speed * truck.body.angvel().y, hard = Math.abs(push);
    if (hard > CREAK && !this.creaked) { this.creaked = 1.6; this.onSound('creak', 1); }
    this.lean = Math.max(0, this.lean + (hard > SLIP ? dt * (hard / SLIP) : -dt * 2));
    if (this.lean < 0.4) return;
    this.lean = -0.9; // the next one thinks about it first
    const out = -Math.sign(push), it = up.reduce((a, b) => (truck.toLocal(V.copy(a.body.translation()), V).x * out > truck.toLocal(V3.copy(b.body.translation()), V3).x * out ? a : b));
    it.loose = true; const v = truck.body.linvel(), side = V.set(out, 0, 0).applyQuaternion(truck.rotation());
    it.body.setLinvel({ x: v.x * 0.9 + side.x * 2.6, y: v.y + 1.7, z: v.z * 0.9 + side.z * 2.6 }, true); it.body.setAngvel({ x: 0, y: out * 0.8, z: 0 }, true);
    this.lost++; this.log.dropped = (this.log.dropped ?? 0) + 1; this.onSound('roll', 1); this.onNote('A log has gone over the side. Go back for it, or Tetsu will send another');
  }
  private count() { this.riders = this.cargo.loaded().filter((i) => i.job === JOB && !i.loose); }

  // ---- at the mill ------------------------------------------------------------------------
  /** Pulled in beside the skids, either way round. */
  private get atDeck() {
    const s = site('sawmill'), p = this.truck.model.group.position, c = Math.cos(s.rot), n = Math.sin(s.rot), dx = p.x - s.x, dz = p.z - s.z, x = dx * c - dz * n, z = dx * n + dz * c;
    return Math.abs(x - BAY.x) < 0.75 && Math.abs(z - BAY.z) < 2.1 && Math.abs(Math.sin(this.truck.yaw - s.rot)) < 0.24;
  }
  private letGo() {
    const s = site('sawmill'), side: GateId = Math.cos(this.truck.yaw - s.rot) > 0 ? 'left' : 'right';
    this.truck.setGate(side, true); this.unloading = { t: 0.55, side }; this.onSound('wedge', 1);
  }
  private unload(dt: number) {
    const u = this.unloading; if (!u) return;
    if ((u.t -= dt) > 0) return;
    this.count(); const out = u.side === 'left' ? 1 : -1, at = (i: CargoItem) => this.truck.toLocal(new Vector3().copy(i.body.translation()), new Vector3());
    const next = this.aboard.map((i) => ({ i, p: at(i) })).sort((a, b) => Math.round((b.p.y - a.p.y) * 8) || (b.p.x - a.p.x) * out)[0];
    if (!next) {
      if (this.rolling.length) return;
      this.truck.setGate(u.side, false); this.unloading = null; this.stacked(); return;
    }
    u.t = 0.42; const { i } = next, mesh = createCargoModel('log'), q = new Quaternion().copy(i.body.rotation()), from = new Vector3().copy(i.body.translation());
    this.cargo.remove(i); this.count(); this.mill.add(mesh); mesh.position.copy(from); mesh.quaternion.copy(q);
    const n = this.log.in++; this.rolling.push({ mesh, from, q, to: this.bunk(n), t: 0, big: false, side: out });
    this.state.s.money += EACH; this.onSound('roll', 1);
  }
  /** Where the nth log ends up, against the posts: five, then four, then three. */
  private bunk(n: number) {
    const row = n < 5 ? 0 : n < 9 ? 1 : 2, k = n - [0, 5, 9][row], x = DECK.x + DECK.long - 0.22 - k * PITCH - row * PITCH * 0.5, on = lerp(DECK.high, DECK.low, (DECK.x + DECK.long - x > 0 ? x - DECK.x : 0) / DECK.long);
    const p = by('sawmill', x, DECK.z + (((n * 5) % 3) - 1) * 0.07); return new Vector3(p.x, this.ground(p.x, p.z) + on + LH / 2 + 0.02 + row * LH * 1.01, p.z);
  }
  private roll(dt: number) {
    this.rolling = this.rolling.filter((r) => {
      r.t += dt / 1.15; const u = clamp(r.t, 0, 1), k = u * u * (1.6 - 0.6 * u), flat = Math.hypot(r.to.x - r.from.x, r.to.z - r.from.z);
      r.mesh.position.lerpVectors(r.from, r.to, k); r.mesh.position.y = lerp(r.from.y, r.to.y, smoothstep(0.12, 0.8, k)) + Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.05;
      const s = site('sawmill'); Q.setFromAxisAngle(UP, s.rot); r.mesh.quaternion.copy(r.q).slerp(Q2.setFromAxisAngle(Z, -(k * flat) / (LW / 2)).premultiply(Q), smoothstep(0, 0.25, k));
      if (r.t < 1) return true;
      this.pile.push(r.mesh); this.onSound('land', 0.7); return false;
    });
  }
  private stacked() {
    const { log } = this, n = WANTED - log.in; this.stale = true;
    if (n > 0) { this.onNote(`${log.in} at the mill, and ${n} to go`); this.onSay(this.kanbe(), ['...Good.', '...Hm.', '...Straight.', '...Another.'][log.in % 4]); this.onChange(); return; }
    if (!log.big) { log.big = 'offered'; this.onSound('done', 1); this.onChange(); this.offer(); }
  }
  /** Twelve in. There is one more, and it isn't like the others. */
  private offer() {
    this.onTalk('Kanbe', ['...Twelve.', `...${this.log.dropped ? 'And I counted the ones in the road.' : 'None in the road. Good.'}`, '...There\'s one more. The big one, at the top. The wind brought it down.', '...I\'ll come.'], [{ label: 'Get in, then', act: () => this.ride() }, { label: 'In a minute' }]);
  }
  /** Asked at the counter, with the big one still up there. */
  get waiting() { return this.today && this.log.big === 'offered' && this.weather.hour < LATE - 1; }
  ask() { this.offer(); }
  private ride() { this.log.big = 'ride'; this.riding = { said: 0, next: 5, slow: 0 }; this.onChange(); this.onNote('Kanbe is in the passenger seat. Back up to the clearing'); }
  /** He sits very upright. */
  private seat(dt: number, driving: boolean) {
    const k = this.kanbe(), { truck } = this;
    if (this.log.big !== 'ride' || !this.today || this.sawing) { if (this.seated) { this.seated = false; const p = by('sawmill', 0, 6.223, -0.056); k.attend(null, p); } return; }
    this.seated = true; const g = truck.model.group, p = V.set(-TRUCK.seat.x, TRUCK.seat.y + 0.1 - SITTING * (k.def.look.height ?? 1), TRUCK.seat.z - 0.06).applyQuaternion(g.quaternion).add(g.position);
    k.attend({ x: p.x, y: p.y, z: p.z, yaw: truck.yaw, roll: 0, doing: 'sit', set: true });
    if (!driving) return;
    const r = this.riding, hard = Math.abs(truck.speed * truck.body.angvel().y); r.slow = Math.max(0, r.slow - dt);
    if (this.trunk && hard > 3.4 && !r.slow) { r.slow = 7; this.onSay(k, '...Slow.'); this.onSound('creak', 1); return; }
    if (truck.impact > 1.8 && !r.slow) { r.slow = 7; this.onSay(k, '...Mind her.'); return; }
    if (Math.abs(truck.speed) > 2 && (r.next -= dt) < 0) { r.next = 22; this.onSay(k, RIDE[r.said++ % RIDE.length]); }
  }
  private seated = false;
  private bringIn() {
    this.onCut(() => {
      const t = this.trunk; if (t) this.cargo.remove(t); this.count(); this.log.big = 'saw'; this.stale = true; this.setSaw(); this.onChange();
    });
  }
  private setSaw() {
    const s = site('sawmill'), halves = [half(1), half(-1)] as [Group, Group], blade = new Mesh(new CylinderGeometry(0.78, 0.78, 0.014, 40).rotateZ(Math.PI / 2), new MeshStandardMaterial({ color: '#c9cecb', metalness: 0.75, roughness: 0.3 }));
    for (const h of halves) { h.rotation.y = s.rot; this.mill.add(h); } const b = by('sawmill', SAW.x, SAW.z), y = this.ground(b.x, b.z); blade.position.set(b.x, y + 1.0, b.z); blade.rotation.order = 'YXZ'; blade.rotation.y = s.rot; this.mill.add(blade);
    this.sawing = { t: 0, going: false, halves, blade, done: false }; this.floor = y;
    const at = by('sawmill', LEVER.x, LEVER.z, Math.PI + 0.62); this.onStay({ ...at, y: this.ground(at.x, at.z) });
    const k = by('sawmill', 2.3, -3.3, -1.5); this.seated = false; this.kanbe().attend(null, k); this.place(0);
  }
  private floor = 0;
  pull() { const w = this.sawing; if (!w || w.going) return; w.going = true; this.onSound('wedge', 1); this.onSound('saw', CUT); }
  stop() { /* there is no walking away from it half way through */ }
  /** How far through it has gone, 0 to 1, and then how far the halves have fallen open. */
  private place(k: number, open = 0) {
    const w = this.sawing!;
    w.halves.forEach((h, i) => { const s = i ? -1 : 1, p = by('sawmill', SAW.x + s * (0.001 + 0.03 * smoothstep(0.3, 1, k) + open * 0.36), lerp(FROM, TO, k)); h.position.set(p.x, this.floor + 0.98 + 0.31 - open * 0.27, p.z); h.children[0].rotation.z = s * open * -1.42; });
  }
  private saw(dt: number) {
    const w = this.sawing; if (!w) return;
    this.you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: w.going && w.t < 0.6 ? 'lean' : 'idle' });
    if (!w.going) return;
    const was = w.t; w.t += dt; w.blade.rotation.x += dt * 34 * (1 - smoothstep(CUT + 0.4, CUT + 2.4, w.t));
    const k = clamp((w.t - 0.7) / (CUT - 0.7), 0, 1), open = smoothstep(CUT + 0.6, CUT + 1.5, w.t); this.place(k, open);
    if (k > 0.03 && k < 0.98) for (let i = 0; i < 3; i++) { const p = by('sawmill', SAW.x + (Math.random() - 0.5) * 0.1, SAW.z + 0.6); this.flying.push({ p: new Vector3(p.x, this.floor + 1.1 + Math.random() * 0.35, p.z), v: new Vector3((Math.random() - 0.5) * 1.3, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.3).add(V.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)).multiplyScalar(1.6)), s: 0.008 + Math.random() * 0.014 }); }
    if (was < CUT + 1.4 && w.t >= CUT + 1.4) this.onSound('split', 1);
    if (w.t > CUT + 2.6 && !w.done) {
      w.done = true; const { log } = this; log.big = 'cut'; log.done = true; log.years = (log.years ?? 0) + 1; this.state.s.money += BIG + (log.dropped ? 0 : CLEAN); this.onEnd();
    }
  }
  /** What it came to, over and above the twelve. */
  get bonus() { return BIG + (this.log.dropped ? 0 : CLEAN); }
  get clean() { return !this.log.dropped; }
  get years() { return this.log.years ?? 0; }
  /** Heard him out. */
  leave() { const at = by('sawmill', LEVER.x, LEVER.z + 0.6, Math.PI); const w = this.sawing; if (!w) return; this.clearSaw(); this.onUp(at); this.onChange(); }
  private clearSaw() { const w = this.sawing; if (!w) return; for (const o of [...w.halves, w.blade]) o.removeFromParent(); this.sawing = null; }

  private talk() {
    const { log } = this, n = WANTED - log.in;
    if (log.big === 'ride') { this.onTalk('Tetsu', ['Kanbe came up himself? He hasn\'t done that in nine years.', 'Same again. Back up to the chute, and shout when you\'re ready.']); return; }
    if (log.done || n <= 0) { this.onTalk('Tetsu', ['All down, and it\'s still light! I usually have to carry on by torch. Thank you!']); return; }
    this.onTalk('Tetsu', [...(log.in || log.years ? [] : ['You\'re the driver? I\'m Tetsu. My lot cut them, and Kanbe saws them. You\'re the bit in the middle!']), `${n === WANTED ? 'Twelve logs' : n === 1 ? 'One more log' : `${n} more logs`} to get down to the mill by six. Back up to the end of the chute, and I'll send you as many as you want.`,
      'Four will lie flat in the bed. You can put three more on top, but nothing\'s holding those. Take the bends slowly.', log.fed ? 'And tell whoever made that lunch that it was the best we\'ve had all year.' : 'We could do with some lunch up here, if you know anybody who\'d send it.']);
  }

  tasks(): Task[] {
    const h = this.weather.hour, { log } = this; if (!this.today || log.done || h < OPEN - 1 || h >= LATE) return [];
    const title = titleOf('logs'), up = { x: this.lip.x, z: this.lip.z }, deck = by('sawmill', BAY.x, BAY.z), down = { x: deck.x, z: deck.z }, n = this.aboard.length;
    if (log.big === 'offered') return [{ title, detail: 'Kanbe wants one more brought down. Talk to him at his counter', ready: true, x: this.kanbe().position.x, z: this.kanbe().position.z }];
    if (log.big === 'ride') return [{ title, detail: this.trunk ? (this.near(down, 30) ? 'Pull in beside the log deck' : 'The big cedar, down to the mill. Gently') : this.near(up, 40) ? 'Back up to the end of the chute' : 'Take Kanbe up to the clearing for the big one', ready: !!this.trunk, ...(this.trunk ? down : up) }];
    if (log.big) return [];
    const here = this.near(up, 40), left = this.left;
    if (n && (!here || !left || this.free < 0 || h >= SHUT)) return [{ title, detail: this.near(down, 30) ? 'Pull in beside the log deck, either way round' : `${n} aboard, down to the mill. Slow on the bends${n > 4 ? ', there\'s nothing holding the top ones' : ''}`, ready: true, ...down }];
    if (h >= SHUT) return [];
    return [{ title, detail: here ? (n ? `${n} aboard. Take more, or take them down to the mill` : 'Back up to the end of the chute') : `${log.in ? `${log.in} in, ${left} to go` : `${WANTED} logs`} from the clearing above the mill, by six`, ready: false, ...up }];
  }
  private near(p: { x: number; z: number }, r: number) { const t = this.truck.model.group.position; return Math.hypot(t.x - p.x, t.z - p.z) < r; }

  /** A different day, or a different save. */
  forget() {
    this.coming?.mesh.removeFromParent(); this.coming = null; for (const r of this.rolling) r.mesh.removeFromParent(); this.rolling = [];
    if (this.unloading) { this.truck.setGate(this.unloading.side, false); this.unloading = null; }
    if (this.sawing) { const cut = this.sawing.done; this.clearSaw(); if (!cut && this.state.s.logs) this.state.s.logs.big = 'saw'; }
    this.stale = true; this.lean = 0; this.day = 0; this.flying.length = 0;
  }

  update(dt: number, s: { eye: Vector3; driving: boolean; busy: boolean }) {
    const lip = this.lip, m = site('sawmill'), up = Math.hypot(lip.x - s.eye.x, lip.z - s.eye.z), down = Math.hypot(m.x - s.eye.x, m.z - s.eye.z), h = this.weather.hour;
    if (this.day !== this.state.s.day) {
      if (this.day) this.forget(); this.day = this.state.s.day; this.stale = true;
      // Whatever was still on the truck at the end of it has been seen to
      if (!falls('logs', this.state)) for (const i of this.mine) this.cargo.remove(i);
    }
    this.group.visible = up < 330; this.mill.visible = down < 260;
    this.count();
    const on = this.today;
    if (on && !this.log.done && h >= OPEN - 1 && h < LATE && this.weather.kind !== 'fair' && this.weather.kind !== 'cloudy') this.weather.set('fair', false, 300);
    for (const r of this.crew) r.update(dt, s.eye, h, on && this.log.big !== 'cut', 0, this.ground);
    for (const r of this.helpers) r.update(dt, s.eye, h, on && (this.log.big === 'saw' || this.log.big === 'cut'), 0, this.ground);
    this.seat(dt, s.driving);
    this.marks.visible = on && !this.log.done;
    this.wait = Math.max(0, this.wait - dt); this.spoke -= dt;
    if (on && !s.busy) this.guide(s.driving);
    this.slide(dt); this.unload(dt); this.roll(dt); this.saw(dt); this.fly(dt);
    if (on) { this.bends(dt); this.rescue(dt); if (this.log.big === 'saw' && !this.sawing && down < 40 && !s.busy && !s.driving) this.setSaw(); }
    // A red rag on the end of the longest, as the law requires
    const last = this.aboard[0]; if (last ? this.rag.parent !== last.model : this.rag.parent) { this.rag.removeFromParent(); if (last) { this.rag.position.set(0, -0.03, -(CARGO[last.kind].size[2] / 2) - 0.02); last.model.add(this.rag); } }
    if (this.stale) this.lay();
  }
  /** Nobody can lift the big one, so if it comes off, four men and Kanbe put it back. */
  private rescue(dt: number) {
    const t = this.trunk; this.off = t && !this.aboard.includes(t) && !this.coming ? this.off + dt : 0;
    if (!t || this.off < 3.5 || this.truck.upright < 0.9 || Math.abs(this.truck.speed) > 0.4 || !this.near({ x: t.body.translation().x, z: t.body.translation().z }, 25)) return;
    this.off = -6; this.log.dropped = (this.log.dropped ?? 0) + 1;
    this.onCut(() => { t.loose = false; this.truck.toWorld(V.set(0, TRUCK.bed.floor + BH / 2 + 0.02, REST), V); t.body.setTranslation(V, true); t.body.setRotation(this.truck.rotation(), true); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.cargo.own(t); this.physics.snap(t.body); this.onSay(this.kanbe(), '...Again. Slower.'); });
    this.onNote('Four of the crew carry it back and set it upright');
  }
  private off = 0;

  private lay() {
    this.stale = false; const { log } = this, there = season.is('autumn') && season.day >= 3 && (log.in || !falls('logs', this.state)), n = !there ? 0 : falls('logs', this.state) ? log.in : WANTED;
    for (const g of this.pile) g.removeFromParent(); this.pile = [];
    const s = site('sawmill');
    for (let i = 0; i < n; i++) { const g = createCargoModel('log'); g.position.copy(this.bunk(i)); g.rotation.set(0, s.rot, 0); g.rotateZ(i * 1.7); this.mill.add(g); this.pile.push(g); }
    // Waiting at the top of the hill
    const want = this.today && !log.done ? clamp(this.left, 0, 3) : 0; for (const g of this.queue) g.removeFromParent(); this.queue = [];
    for (let i = 0; i < want + (this.today && !log.done && !this.trunk && log.big !== 'saw' ? 1 : 0); i++) {
      const big = i === want, g = createCargoModel(big ? 'trunk' : 'log'), p = by('felling', LIP.x + (big ? 4.6 : 1.5), TOP + (big ? 1.5 : 1 + i * 0.42)); g.position.set(p.x, this.ground(p.x, p.z) + (big ? 0.3 : 0.16), p.z); g.rotation.set(0, p.yaw + (big ? 0.5 : Math.PI / 2 - 0.05 * i), 0); this.group.add(g); this.queue.push(g);
    }
  }
  private fly(dt: number) {
    if (!this.flying.length && !this.dust.count) return;
    this.flying = this.flying.filter((c) => { c.v.y -= 7 * dt; c.v.multiplyScalar(1 - dt * 0.9); c.p.addScaledVector(c.v, dt); return c.p.y > this.floor + 0.02; }).slice(-160);
    this.flying.forEach((c, i) => this.dust.setMatrixAt(i, M.compose(c.p, Q.identity(), V.setScalar(c.s)))); this.dust.count = this.flying.length; this.dust.instanceMatrix.needsUpdate = true;
  }

  // ---- things that are always there -------------------------------------------------------
  private along(s: number, out: Vector3) {
    const { path, far } = this; let i = 0; const at = clamp(s, 0, far[far.length - 1]); while (i < far.length - 2 && far[i + 1] < at) i++;
    out.lerpVectors(path[i], path[i + 1], (at - far[i]) / (far[i + 1] - far[i])); if (s < 0) out.addScaledVector(V5.subVectors(path[0], path[1]).normalize(), -s); else if (s > at) out.addScaledVector(V5.subVectors(path[path.length - 1], path[path.length - 2]).normalize(), s - at); return out;
  }
  /** A trough of poles from the top of the cut down to the height of a truck. */
  private chute() {
    const STEP = 0.5, raw: number[] = []; for (let z = TOP; z <= LIP.z + 1e-6; z += STEP) { const p = by('felling', LIP.x, z); raw.push(Math.max(this.base + LIP.y + (LIP.z - z) * 0.055, this.ground(p.x, p.z) + 0.5)); }
    let y = raw; for (let k = 0; k < 14; k++) y = y.map((v, i) => (i === 0 || i === y.length - 1 ? v : Math.max(raw[i] - 0.12, (y[i - 1] + v + y[i + 1]) / 3)));
    y.forEach((v, i) => { const p = by('felling', LIP.x, TOP + i * STEP); this.path.push(new Vector3(p.x, v + LW / 2, p.z)); }); this.far = [0]; for (let i = 1; i < this.path.length; i++) this.far.push(this.far[i - 1] + this.path[i].distanceTo(this.path[i - 1]));
    const bark = new MeshStandardMaterial({ map: barkMap(), roughness: 0.95, color: '#cdbca8' }), wood: BufferGeometry[] = [], across = new Vector3(Math.cos(this.lip.yaw), 0, -Math.sin(this.lip.yaw)), low = LW / 2;
    for (const a of [-1.15, -0.55, 0, 0.55, 1.15]) {
      const r = 0.24, line = new CatmullRomCurve3(this.path.map((p) => p.clone().addScaledVector(across, Math.sin(a) * r * 1.25).setY(p.y - low - 0.07 + (1 - Math.cos(a)) * r * 1.2)));
      wood.push(new TubeGeometry(line, 60, 0.075, 8, false));
      const e = line.getPoint(1), d = line.getTangent(1); wood.push(new CylinderGeometry(0.075, 0.075, 0.01, 10).applyQuaternion(new Quaternion().setFromUnitVectors(UP, d)).translate(e.x, e.y, e.z));
    }
    const legs: BufferGeometry[] = [], leg = (x: number, y0: number, y1: number, z: number, r = 0.055) => legs.push(new CylinderGeometry(r, r * 1.15, y1 - y0, 8).translate(x, (y0 + y1) / 2, z));
    for (let i = this.path.length - 3; i > 2; i -= 5) {
      const p = this.path[i]; for (const k of [-1, 1]) { const q = p.clone().addScaledVector(across, k * 0.4), g = this.ground(q.x, q.z); leg(q.x, g - 0.3, p.y + 0.14, q.z); }
      legs.push(new CylinderGeometry(0.06, 0.06, 1, 8).rotateZ(Math.PI / 2).rotateY(this.lip.yaw).translate(p.x, p.y - low - 0.2, p.z));
    }
    const m = new Mesh(mergeGeometries(wood)!, bark), l = new Mesh(mergeGeometries(legs)!, bark); m.castShadow = m.receiveShadow = l.castShadow = true; this.group.add(m, l);
    for (let i = this.path.length - 1; i >= 6; i -= 6) { const a = this.path[i - 6], b = this.path[i], mid = V.lerpVectors(a, b, 0.5); aim(Q, V3.subVectors(b, a)); this.physics.addStatic(RAPIER.ColliderDesc.cuboid(0.4, 0.16, a.distanceTo(b) / 2).setTranslation(mid.x, mid.y - 0.2, mid.z).setRotation(Q)); }
  }
  /** What was standing here last year. */
  private stumps() {
    const at: [number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 5 + 17 * Math.sqrt((i + 0.5) / 26), x = -2 + Math.cos(a) * r, z = -23 + Math.sin(a) * r * 0.62; if (Math.abs(x - LIP.x) > 1.6 && z < -12.5 && !(x > 0 && x < 5 && z < -23)) at.push([x, z, 0.2 + ((i * 7) % 5) * 0.045]); }
    const side = new InstancedMesh(new CylinderGeometry(1, 1.25, 1, 14, 1, true).translate(0, 0.5, 0), new MeshStandardMaterial({ map: barkMap(), roughness: 0.95, color: '#c9b8a4' }), at.length), top = new InstancedMesh(new CylinderGeometry(1, 1, 0.01, 18).translate(0, 1, 0), new MeshStandardMaterial({ map: rings(), roughness: 0.9 }), at.length);
    at.forEach(([x, z, r], i) => { const p = by('felling', x, z), h = 0.55 + (i % 3) * 0.1; M.compose(V.set(p.x, this.ground(p.x, p.z) - 0.25, p.z), Q.setFromAxisAngle(UP, i), V3.set(r, h, r)); side.setMatrixAt(i, M); top.setMatrixAt(i, M); });
    side.castShadow = side.receiveShadow = top.receiveShadow = true; side.frustumCulled = top.frustumCulled = false; this.group.add(side, top);
  }
  /** Chalk, where the truck goes, at either end. */
  private bays() {
    const chalk = new MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.75, depthWrite: false });
    const box = (id: 'felling' | 'sawmill', cx: number, cz: number, parent: Group) => {
      const bits: BufferGeometry[] = []; for (const k of [-1, 1]) for (let z = -1.75; z <= 1.8; z += 0.7) { const p = by(id, cx + k * 0.95, cz + z); bits.push(new PlaneGeometry(0.08, 0.42).rotateX(-Math.PI / 2).rotateY(p.yaw).translate(p.x, this.ground(p.x, p.z) + 0.03, p.z)); }
      const m = new Mesh(mergeGeometries(bits)!, chalk); m.renderOrder = 1; parent.add(m); return m;
    };
    const a = box('felling', LIP.x, LIP.z + 2.75, this.group), b = box('sawmill', BAY.x, BAY.z, this.mill); this.marks = { set visible(v: boolean) { a.visible = b.visible = v; } } as unknown as Group;
  }
}

const M = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), V = new Vector3(), V2 = new Vector3(), V3 = new Vector3(), V4 = new Vector3(), V5 = new Vector3(), UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const SIDE = new Vector3(), TIP = new Vector3(), FACE = new Matrix4();
/** Point +z along something, and keep the top up. */
function aim(q: Quaternion, along: Vector3) { TIP.copy(along).normalize(); SIDE.crossVectors(UP, TIP).normalize(); return q.setFromRotationMatrix(FACE.makeBasis(SIDE, new Vector3().crossVectors(TIP, SIDE), TIP)); }

const drawn = new Map<string, CanvasTexture>();
function draw(key: string, w: number, h: number, paint: (p: CanvasRenderingContext2D) => void) { let t = drawn.get(key); if (!t) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; drawn.set(key, t); } return t; }
const barkMap = () => draw('bark', 128, 256, (p) => { p.fillStyle = '#7d5f48'; p.fillRect(0, 0, 128, 256); for (let i = 0; i < 260; i++) { const x = (i * 53) % 128, y = (i * 97) % 256; p.fillStyle = ['#5d4433', '#8f6f55', '#6b4f3b', '#a08066'][i % 4]; p.globalAlpha = 0.55; p.fillRect(x, y, 2 + (i % 3), 40 + ((i * 31) % 70)); p.fillRect(x, y - 256, 2 + (i % 3), 40 + ((i * 31) % 70)); } });
const rings = () => draw('rings', 128, 128, (p) => { p.fillStyle = '#e0bd8c'; p.fillRect(0, 0, 128, 128); p.fillStyle = '#b8714a'; p.beginPath(); p.arc(64, 64, 36, 0, 7); p.fill(); p.strokeStyle = '#8a5434'; for (let r = 4; r < 62; r += 4) { p.globalAlpha = 0.45; p.beginPath(); p.ellipse(64, 64, r, r * 0.96, 0.4, 0, 7); p.stroke(); } });
/** Red in the middle and pale at the edges, with the years running along it. */
const heart = () => draw('heart', 128, 512, (p) => {
  const g = p.createLinearGradient(0, 0, 128, 0); for (const [k, c] of [[0, '#e8c897'], [0.17, '#e4bf8b'], [0.23, '#c5764c'], [0.5, '#a9583a'], [0.77, '#c5764c'], [0.83, '#e4bf8b'], [1, '#e8c897']] as const) g.addColorStop(k, c); p.fillStyle = g; p.fillRect(0, 0, 128, 512); p.strokeStyle = '#6f3a24';
  for (let i = 0; i < 26; i++) { const x = 3 + i * 4.85; p.globalAlpha = 0.16 + (i % 3) * 0.09; p.lineWidth = 0.8 + (i % 2) * 0.5; p.beginPath(); for (let y = 0; y <= 512; y += 16) p.lineTo(x + Math.sin(y * 0.012 + i * 0.35) * 2.2 + Math.sin(y * 0.041 + i) * 0.7, y); p.stroke(); }
});
/** One half of the big one, hung from its middle so that it can roll over and show its face. */
function half(side: number) {
  const g = new Group(), turn = new Group(), r = CARGO.trunk.size[0] / 2, skin = new Mesh(new CylinderGeometry(r, r, LONG, 24, 1, true, side > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2), new MeshStandardMaterial({ map: barkMap(), roughness: 0.95, color: '#cbb9a5' }));
  const face = new Mesh(new PlaneGeometry(r * 2, LONG).rotateX(-Math.PI / 2).rotateZ(side * Math.PI / 2), new MeshStandardMaterial({ map: heart(), roughness: 0.75, side: 2 }));
  turn.add(skin, face); for (const z of [-1, 1]) { const e = new Mesh(new CylinderGeometry(r, r, 0.004, 24, 1, false, side > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2).translate(0, 0, z * LONG / 2), new MeshStandardMaterial({ color: '#d2a070', roughness: 0.9 })); turn.add(e); }
  for (const m of turn.children) { m.castShadow = true; m.receiveShadow = true; } g.add(turn); return g;
}
function ragOf() { const g = new Group(), m = new Mesh(new PlaneGeometry(0.2, 0.26, 3, 3).translate(0, -0.12, 0), new MeshStandardMaterial({ color: '#d0362b', roughness: 0.9, side: 2 })), p = (m.geometry as BufferGeometry).attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.018); m.geometry.computeVertexNormals(); g.add(m, new Mesh(new BoxGeometry(0.03, 0.03, 0.03), m.material)); return g; }
