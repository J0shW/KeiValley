import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, SphereGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { CARGO, createCargoModel, leafOf } from '../cargo/CrateModels';
import { clamp, lerp, smoothstep } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Speaker } from '../people/Bubbles';
import type { Villager } from '../people/Villager';
import type { Task } from '../story/Story';
import type { Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import { by } from '../world/layout';
import { season } from '../world/Season';
import { LANE, type TeaLane } from '../world/TeaLane';
import type { Terrain } from '../world/Terrain';
import type { Weather } from '../world/Weather';
import { falls, titleOf } from './events';
import { PLACE } from './places';
import type { State } from './State';
import { Resident } from './Town';

export const JOB = 'tea';
const OPEN = 6, NOON = 12, WANTED = 7, PAY = 340, OWN = 200;
/** Where along the lane each picker has got to, and which side. */
const PICKERS: [number, 1 | -1, string][] = [[128, 1, 'p-gran'], [160, -1, 'p-mother'], [196, 1, 'p-tourist'], [228, -1, 'p-gramps'], [262, 1, 'p-beanie'], [292, -1, 'p-fisher']];
/** Yours is the first hedge on the right as you look down the hill, near the top. */
const MINE = { from: 304, side: 1, patches: 8, apart: 2, each: 3 };
/** Seconds a basket lasts standing in full sun, and the speeds (m/s) between which the wind does it good. */
const LASTS = 165, COOL = [3, 8], BLOWN = 12;
const [BW, BH] = CARGO.basket.size;
const SLOTS = [0, 1, 2].flatMap((k) => [1, -1].map((s) => new Vector3(s * 0.29, TRUCK.bed.floor + BH / 2 + 0.012, TRUCK.bed.front - 0.06 - BW / 2 - k * (BW + 0.03))));
/** Every pinch is the next note. Four lines, and it comes round again tomorrow. */
const TUNE = [659, 659, 784, 659, 587, 523, 587, 440, 523, 523, 587, 659, 587, 440, 392, 440, 523, 587, 659, 784, 659, 587, 523, 523];
/** What it might be called, three to a year. Growers go by the weather on the day, or whatever they could hear. */
const NAMES = [
  [{ name: 'Asagiri', means: 'morning mist', says: 'Asagiri. Good. The mist was still on the rows when we started picking.' }, { name: 'Shiokaze', means: 'sea breeze', says: 'Shiokaze. You can smell the sea from the top row. I think it gets into the leaves.' }, { name: 'Uguisu', means: 'bush warbler', says: 'Uguisu. There\'s one that nests behind the drying shed. It sang the whole time we were picking.' }],
  [{ name: 'Wakaba', means: 'young leaf', says: 'Wakaba. That\'s exactly what it is. The first leaves and nothing else.' }, { name: 'Yamabiko', means: 'mountain echo', says: 'Yamabiko. If you call out from the top row, Mt. Kasumi answers. Try it some time.' }, { name: 'Hotaru', means: 'firefly', says: 'Hotaru. They\'ll be out along the stream by now. It\'s the right week for it.' }],
  [{ name: 'Akebono', means: 'daybreak', says: 'Akebono. We had half of it picked before the sun was over the hill.' }, { name: 'Shizuku', means: 'a single drop', says: 'Shizuku. That\'s the last drop from the pot. It\'s the best one, so don\'t leave it.' }, { name: 'Natsukage', means: 'summer shade', says: 'Natsukage. That\'s where I\'d want to drink it, too.' }],
];
/** Names it could be given before, for a save that has one. */
const ONCE: Record<string, string> = { 'Slow Road': 'Asagiri', 'Morning Truck': 'Akebono', 'Grandfather\'s Hill': 'Yamabiko' };
const GREET = ['Careful on that bend, everybody takes it too fast.', 'The leaves are still wet. That\'s how she likes them.', 'You pick two leaves and a bud, and leave the rest.', 'I\'ve picked this hill every summer for sixty years. My knees know it.', 'Do you always start this early?', 'It\'s better than gutting fish. Don\'t tell my husband.'];

interface Flight { mesh: Group; from: Vector3; to: () => Vector3; t: number; done: () => void }

/**
 * The first two mornings of summer, when the whole hill is picked at once. Fresh leaf starts to cook in
 * its own basket if it stands about, so it wants moving, and not so fast that it blows away.
 */
export class TeaDays {
  private group = new Group(); private at: { p: Vector3; yaw: number; who: Resident; basket: Group }[]; private flights: Flight[] = [];
  private shoots: InstancedMesh; private sprigs: { patch: number; m: Matrix4 }[] = []; private patch: { p: Vector3; stand: Vector3 }[] = []; private ringed: Mesh;
  private stack: Group[] = []; private stale = true; private day = 0; private handing = 0; private puff = 0; private blew = 0; private hinted = false; private greeted = new Set<number>(); private met = false;
  onNote: (text: string) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onTalk: (who: string, lines: string[], choices?: { label: string; act?: () => void }[]) => void = () => {};
  onSound: (what: 'take' | 'down' | 'full', near: number) => void = () => {};
  onPluck: (note: number) => void = () => {};
  /** Leaves in the air, or steam off the roof. */
  onAir: (what: 'leaf' | 'steam', at: Vector3) => void = () => {};
  /** Kiyo has told you what's wanted. */
  onStart: () => void = () => {};
  onEnd: () => void = () => {};
  onChange: () => void = () => {};

  constructor(private state: State, scene: Scene, physics: Physics, private lane: TeaLane, private cargo: Cargo, private truck: Truck, spots: Spots, terrain: Terrain, private weather: Weather, private physicsSnap: (i: CargoItem) => void, private kiyo: () => Villager, private ground: (x: number, z: number, near?: number) => number, private shut: () => boolean) {
    const road = terrain.road('teahill'), h = (x: number, z: number) => terrain.heightAt(x, z);
    this.at = PICKERS.map(([i, side, body]) => {
      const p = road.side(i, side * (road.half + 0.95), new Vector3()); p.y = h(p.x, p.z); const s = road.side(i + 1, side * (road.half + 1.7), new Vector3()), d = road.dir(i), yaw = Math.atan2(d.z * side, -d.x * side), basket = createCargoModel('basket'); basket.position.copy(p).setY(p.y + BH / 2); basket.rotation.y = yaw; this.group.add(basket);
      return { p, yaw, basket, who: new Resident({ body, name: '', at: { x: s.x, z: s.z, yaw }, hours: [[OPEN - 0.5, NOON + 1]], doing: ['idle', 'stretch', 'drink'], says: [] }, physics, this.group) };
    });
    const row = MINE.side * (road.half + LANE.first), sprig = sprigOf(); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < MINE.patches; k++) {
      const i = MINE.from + k * MINE.apart, p = road.side(i, row, new Vector3()); p.y = h(p.x, p.z); this.patch.push({ p, stand: road.side(i, MINE.side * (road.half + LANE.first - 0.95), new Vector3()) });
      for (let j = 0; j < 15; j++) {
        const q = road.side(i, row + (rnd() - 0.62) * 0.62, new Vector3()), d = road.dir(i), along = (rnd() - 0.5) * 1.5, across = Math.abs(Math.hypot(q.x - p.x, q.z - p.z)); q.x += d.x * along; q.z += d.z * along;
        q.y = h(q.x, q.z) + 0.3 + 0.44 * Math.sqrt(Math.max(0, 1 - (across / 0.54) ** 2)); this.sprigs.push({ patch: k * MINE.each + (j % MINE.each), m: new Matrix4().compose(q, new Quaternion().setFromAxisAngle(UP, rnd() * 6.28), new Vector3().setScalar(0.85 + rnd() * 0.5)) });
      }
    }
    this.shoots = new InstancedMesh(sprig, new MeshStandardMaterial({ color: '#d5f07a', emissive: '#7fa32a', emissiveIntensity: 0.25, roughness: 0.7, side: 2 }), this.sprigs.length); this.shoots.frustumCulled = false;
    this.ringed = new Mesh(new RingGeometry(0.62, 0.72, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.75, depthWrite: false })); this.ringed.renderOrder = 1; this.group.add(this.shoots, this.ringed);
    this.group.visible = false; scene.add(this.group);
    this.patch.forEach(({ stand }, k) => spots.add({ x: stand.x, z: stand.z, r: 1.5, prompt: () => (this.working && this.row === k ? (this.log.picked ? 'Pick' : 'Pick a row of your own') : null), use: () => this.pluck(), keen: () => true }));
    this.at.forEach(({ who }, i) => spots.add({ x: who.who.at.x, z: who.who.at.z, r: 2, prompt: () => (who.indoors ? null : 'Say good morning'), use: () => this.onSay(who, this.log.taken.includes(i) ? GREET[i] : 'This one\'s full! Pull up next to me, and I\'ll lift it on.') }));
    const t = this.porch; spots.add({ x: t.x, z: t.z, r: 2.2, prompt: () => (this.minding ? 'Talk to Kiyo' : null), use: () => this.talk(), keen: () => true });
  }
  private get porch() { return by('teahouse', -2.4, 5.4, 0.25); }

  private get log() { const s = this.state.s; if (s.tea?.day !== s.day && this.today) s.tea = { ...s.tea, day: s.day, in: 0, good: 0, taken: [], picked: 0, done: false }; return (s.tea ??= { day: 0, in: 0, good: 0, taken: [], picked: 0 }); }
  get today() { return falls('tea', this.state) && !this.shut(); }
  private get working() { const h = this.weather.hour; return this.today && h >= OPEN && h < NOON && !this.log.done; }
  /** Kiyo stands by the trays all morning, instead of wherever she'd be. */
  private get minding() { const h = this.weather.hour; return this.today && h >= OPEN - 0.5 && h < NOON + 2 && !this.log.done; }
  /** What this year's is called, once it has been. */
  get name() { const t = this.state.s.tea; return t?.name && t.named === this.year ? ONCE[t.name] ?? t.name : null; }
  get names() { return NAMES[(this.log.years ?? 0) % NAMES.length]; }
  /** Which summer this is. */
  private get year() { const s = this.state.s; return Math.floor((s.day + (s.shift ?? 0) - 1) / 20); }
  get cheap() { return season.is('summer') && !!this.name; }
  coal() { this.log.coal = this.year; }
  /** The patch of your own row that's next. */
  private get row() { return Math.floor(this.log.picked / MINE.each); }
  private get mine() { return this.cargo.items.filter((i) => i.job === JOB && !i.spent); }
  private get aboard() { const on = this.cargo.loaded(); return this.mine.filter((i) => on.includes(i)); }

  // ---- along the lane -----------------------------------------------------------------
  private get beside() { const t = this.truck.model.group.position; return this.at.findIndex(({ p }, i) => !this.log.taken.includes(i) && Math.hypot(p.x - t.x, p.z - t.z) < 5); }
  private get home() { const t = this.truck.model.group.position, d = PLACE.teahouse.drop; return Math.hypot(t.x - d.x, t.z - d.z) < 7.5; }
  private get slot() { const at = this.cargo.items.filter((i) => i.body.isEnabled()).map((i) => ({ p: this.truck.toLocal(new Vector3().copy(i.body.translation()), new Vector3()), r: Math.max(i.half.x, i.half.z) })); return SLOTS.findIndex((s) => !at.some(({ p, r }) => Math.abs(p.x - s.x) < BW / 2 + Math.min(r, 0.6) - 0.05 && Math.abs(p.z - s.z) < BW / 2 + r - 0.05 && p.y > 0.4 && p.y < 2)); }
  /** Something to answer from the driver's seat. */
  get asking(): string | null {
    if (!this.today || this.log.done || Math.abs(this.truck.speed) > 0.35 || this.flights.length || this.handing) return null;
    if (this.home && this.aboard.length) return `Hand ${this.aboard.length > 1 ? `${this.aboard.length} baskets` : 'the basket'} down`;
    return this.working && this.beside >= 0 && !this.truck.lift ? 'Take the basket' : null;
  }
  answer() {
    if (this.home && this.aboard.length) { this.handing = 0.01; return; }
    const i = this.beside; if (i < 0) return; const { basket, who } = this.at[i], k = this.slot;
    if (k < 0 || this.truck.soil > 0) { this.onSay(who, this.truck.soil > 0 ? 'There\'s earth in there! Tip it out first, please.' : 'You\'re full. I\'ll keep this one in the shade for you.'); return; }
    this.log.taken.push(i); this.onSound('take', 1); who.act('wave'); const mesh = createCargoModel('basket'); mesh.quaternion.copy(basket.quaternion); this.group.add(mesh); basket.visible = false;
    this.flights.push({ mesh, from: basket.position.clone(), to: () => this.truck.toWorld(V2.copy(SLOTS[k]), V2), t: 0, done: () => { const it = this.cargo.create('basket', this.truck.toWorld(V2.copy(SLOTS[k]), V2).clone(), this.truck.rotation()); it.job = JOB; it.left = 1; this.cargo.own(it); this.physicsSnap(it); this.onSound('down', 1); this.onSay(who, GREET[i]); this.stale = true; this.onChange();
      if (!this.hinted) { this.hinted = true; this.onNote('The leaves heat up if you stop for long. Keep moving, but go gently'); } } });
  }
  /** Warm if it stands, cool in a breeze, and gone if you're in a hurry. */
  private wilt(dt: number) {
    const v = Math.abs(this.truck.speed), sun = clamp(this.weather.now.light, 0.3, 1), iced = this.cargo.loaded().some((i) => i.kind === 'ice'), on = this.aboard;
    for (const i of this.mine) {
      const up = on.includes(i); if (up) i.left ??= 1; if (i.left === undefined || i === this.cargo.held) continue;
      const still = up ? lerp(1, 0.22, smoothstep(COOL[0], COOL[1], v)) : 0.8, was = i.left; i.left = Math.max(0.12, i.left - (dt / LASTS) * still * sun * (iced ? 0.35 : 1) - (up && v > BLOWN ? dt * 0.02 * (v - BLOWN) * 0.5 : 0));
      if (Math.floor(was * 20) !== Math.floor(i.left * 20) || !i.model.userData.leaf) { i.model.userData.leaf = true; paint(i.model, i.left); }
    }
    if (on.length && v > BLOWN && (this.blew -= dt) < 0) { this.blew = 0.09; const it = on[Math.floor(Math.random() * on.length)]; this.onAir('leaf', V.copy(it.body.translation()).setY(it.body.translation().y + 0.3)); }
  }
  private get mood() { const on = this.aboard; if (!on.length) return ''; const w = Math.min(...on.map((i) => i.left ?? 1)); return w > 0.8 ? 'cool and fresh' : w > 0.6 ? 'getting warm' : w > 0.4 ? 'wilting' : 'nearly cooked'; }

  // ---- a row of your own ------------------------------------------------------------------
  private pluck() {
    const { log } = this, { p } = this.patch[this.row]; this.onPluck(TUNE[log.picked % TUNE.length]); log.picked++; this.stale = true;
    for (let k = 0; k < 3; k++) this.onAir('leaf', V.set(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.85, p.z + (Math.random() - 0.5) * 0.5));
    if (log.picked === MINE.each * 4) { const near = this.at[this.at.length - 1].who; if (!near.indoors) this.onSay(near, '...and round again, and round again...'); }
    if (log.picked < MINE.patches * MINE.each) return;
    const { stand } = this.patch[MINE.patches - 1], it = this.cargo.spawn('basket', stand.x, stand.z, 0.4); it.job = JOB; this.onSound('full', 1); this.onNote('Your own basket is full. Lift it on to the truck, or carry it up to Kiyo'); this.onChange();
  }

  // ---- at Kiyo's --------------------------------------------------------------------------
  private hand(dt: number) {
    if (this.handing) {
      this.handing -= dt; if (this.handing > 0) return; const next = this.aboard.sort((a, b) => a.body.translation().y < b.body.translation().y ? 1 : -1)[0];
      if (next) { this.accept(next); this.handing = 0.34; } else if (!this.flights.length) { this.handing = 0; this.counted(); }
      return;
    }
    // Or carried up by hand, and put down somewhere sensible
    const d = PLACE.teahouse.drop, k = this.porch, on = this.aboard;
    if (this.today && !this.log.done) for (const i of this.mine) { const p = i.body.translation(); if (i !== this.cargo.held && i.body.isEnabled() && !on.includes(i) && Math.min(Math.hypot(p.x - d.x, p.z - d.z), Math.hypot(p.x - k.x, p.z - k.z)) < 5) { this.accept(i); this.handing = 0.34; break; } }
  }
  private accept(i: CargoItem) {
    const mesh = createCargoModel('basket'), from = new Vector3().copy(i.body.translation()), left = i.left ?? 1; mesh.quaternion.copy(i.body.rotation()); paint(mesh, left); this.group.add(mesh); this.cargo.remove(i);
    const { log } = this, to = this.pile(log.in); log.in++; log.good += left; this.onSound('take', 1);
    this.flights.push({ mesh, from, to: () => to, t: 0, done: () => { this.onSound('down', 0.7); this.stale = true; } });
  }
  private pile(n: number) { const p = by('teahouse', -4.6 + (n % 4) * 0.56 + (n > 3 ? 0.28 : 0), 7.3 + (n > 3 ? 0 : 0)); return new Vector3(p.x, this.ground(p.x, p.z) + BH / 2 + (n > 3 ? BH - 0.06 : 0), p.z); }
  private counted() {
    const { log } = this, n = WANTED - log.in, fresh = log.good / log.in; this.onChange();
    if (n > 0) { this.onSay(this.kiyo(), fresh > 0.8 ? 'This is still cool in the middle. That\'s exactly right.' : fresh > 0.55 ? 'It\'s a little warm. I can use it.' : 'Oh dear. These have cooked. I can\'t use them.'); this.onNote(`${log.in} in, and ${n} to go`); return; }
    this.finish();
  }
  private talk() {
    const { log } = this;
    if (log.in && (log.in >= WANTED || this.weather.hour >= NOON)) { this.finish(); return; }
    if (this.weather.hour >= NOON) { this.onTalk('Kiyo', ['It\'s past noon, and the sun\'s been on them. We stop here for this year.', 'We\'ll do it again next summer. The hill will still be here.']); return; }
    this.onStart();
    this.onTalk('Kiyo', ['The whole hill is ready at once. We have two mornings, and after that the leaves are too tough.', `There are six people picking, all the way back down the lane, with a basket each. Stop beside them and they\'ll lift it on. If you pick one yourself, that makes ${WANTED}. I need them here before noon.`, 'Leaves spoil if they get hot. Keep the truck moving, and the wind will cool them. But don\'t go fast, or they\'ll spill.', this.coaled ? 'I\'ve got Kanbe\'s charcoal lit already. It burns evenly. Nothing else does.' : 'I\'m short of charcoal this year. Kanbe\'s is the best, if anybody were coming from the sawmill.']);
  }
  private finish() {
    const { log } = this; if (log.done) return; log.done = true; this.earned = Math.round((log.good * PAY + (log.picked >= MINE.patches * MINE.each ? OWN : 0)) * (this.coaled ? 1.25 : 1) / 10) * 10; this.state.s.money += this.earned; this.onEnd();
  }
  earned = 0;
  /** How it came out: 3 is the best there is. */
  get grade() { const { log } = this, f = log.in ? log.good / log.in + (this.coaled ? 0.1 : 0) : 0; return f > 0.82 && log.in >= WANTED ? 3 : f > 0.62 ? 2 : 1; }
  get coaled() { return this.log.coal === this.year; }
  christen(name: string) { const { log } = this; log.name = name; log.named = this.year; log.years = (log.years ?? 0) + 1; this.onChange(); }

  tasks(): Task[] {
    const h = this.weather.hour, { log } = this; if (!this.today || log.done || h < OPEN - 1 || h >= NOON + 2) return [];
    const title = titleOf('tea'), d = PLACE.teahouse.drop, top = { x: d.x, z: d.z }, n = this.aboard.length, k = this.at.findIndex((_, i) => !log.taken.includes(i)), t = this.truck.model.group.position;
    if (h >= NOON) return n || log.in ? [{ title, detail: n ? 'It\'s noon. Bring up what you have' : 'Kiyo has started without the rest', ready: true, ...top }] : [];
    if (n && (k < 0 || n >= SLOTS.length)) return [{ title, detail: `${n} aboard, ${this.mood}. Up to Kiyo's`, ready: true, ...top }];
    const near = this.at.map(({ p }, i) => ({ p, i, d: Math.hypot(p.x - t.x, p.z - t.z) })).filter(({ i }) => !log.taken.includes(i)).sort((a, b) => a.d - b.d)[0];
    if (near) return [{ title, detail: n ? `${n} aboard, ${this.mood}. The next is waiting by the lane` : log.in ? `${log.in} of ${WANTED} in. More baskets by the lane` : 'Baskets are waiting along the lane to the tea hills, until noon', ready: false, x: near.p.x, z: near.p.z }];
    if (log.picked < MINE.patches * MINE.each) { const { stand } = this.patch[this.row]; return [{ title, detail: `${log.in} of ${WANTED} in. The last row is yours to pick`, ready: false, x: stand.x, z: stand.z }]; }
    const own = this.mine[0], p = own ? (own === this.cargo.held ? top : own.body.translation()) : top; return [{ title, detail: own ? 'Take your own basket up to Kiyo' : `${log.in} of ${WANTED} in. Talk to Kiyo`, ready: true, x: p.x, z: p.z }];
  }

  forget() { for (const f of this.flights) f.mesh.removeFromParent(); this.flights = []; this.handing = 0; this.stale = true; this.day = 0; this.greeted.clear(); }

  update(dt: number, s: { eye: Vector3; driving: boolean; busy: boolean }) {
    const { state } = this, h = this.weather.hour, away = Math.hypot(s.eye.x + 210, s.eye.z + 1390);
    if (this.day !== state.s.day) { if (this.day) this.forget(); this.day = state.s.day; this.stale = true; if (!this.today) for (const i of this.mine) this.cargo.remove(i); }
    this.lane.update(s.eye); const on = this.today; this.group.visible = away < 420 && (on || !!this.stack.length);
    if (on && !this.log.done && h >= OPEN - 1 && h < NOON && !['fair', 'cloudy'].includes(this.weather.kind)) this.weather.set('fair', false, 300);
    if (this.stale) this.lay();
    for (const a of this.at) a.who.update(dt, s.eye, h, on, 0, this.ground);
    this.fly(dt);
    if (this.minding) { this.met = true; const p = this.porch; this.kiyo().attend({ x: p.x, y: this.ground(p.x, p.z), z: p.z, yaw: p.yaw, roll: 0, doing: this.log.in ? 'drink' : 'lookOut', set: true }); }
    else if (this.met) { this.met = false; this.kiyo().attend(null, by('teahouse', 1.6, 7.4, -0.142)); }
    if (!on) return;
    this.wilt(dt); if (!s.busy) this.hand(dt);
    const t = this.truck.model.group.position; if (s.driving && !s.busy) this.at.forEach(({ who }, i) => { if (!this.greeted.has(i) && !who.indoors && !this.log.taken.includes(i) && this.working && Math.hypot(who.position.x - t.x, who.position.z - t.z) < 26) { this.greeted.add(i); who.act('wave'); this.onSay(who, ['Over here!', 'Full to the top!', 'Good morning!', 'This one is ready!', 'Here! Here!', 'Pull in, pull in!'][i]); } });
    const { ringed } = this, mine = this.working && this.row < MINE.patches; ringed.visible = mine; if (mine) { const { stand } = this.patch[this.row]; ringed.position.set(stand.x, this.ground(stand.x, stand.z) + 0.05, stand.z); ringed.scale.setScalar(1 + Math.sin(performance.now() / 300) * 0.05); }
    if (this.log.in && h < NOON + 2 && (this.puff -= dt) < 0) { this.puff = 0.16; const p = by('teahouse', -1, -2); this.onAir('steam', V.set(p.x + (Math.random() - 0.5) * 1.6, this.ground(p.x, p.z) + 6.1, p.z)); }
  }
  private fly(dt: number) {
    this.flights = this.flights.filter((f) => { f.t = Math.min(1, f.t + dt / 0.62); const to = f.to(); f.mesh.position.lerpVectors(f.from, to, smoothstep(0, 1, f.t)); f.mesh.position.y = lerp(f.from.y, to.y, f.t) + Math.sin(f.t * Math.PI) * 0.85; if (f.t < 1) return true; f.mesh.removeFromParent(); f.done(); return false; });
  }
  private lay() {
    this.stale = false; const { log } = this, on = this.today; this.at.forEach(({ basket }, i) => { basket.visible = on && !log.done && !log.taken.includes(i); });
    let n = 0; if (on) for (const s of this.sprigs) if (s.patch >= log.picked) this.shoots.setMatrixAt(n++, s.m); this.shoots.count = n; this.shoots.instanceMatrix.needsUpdate = true;
    this.lane.fresh = season.is('summer') ? (season.day <= 2 ? 1 : 0.35) : season.is('spring') ? 0.7 : 0;
    const want = on ? log.in - this.flights.length : 0; for (const g of this.stack) g.removeFromParent(); this.stack = [];
    for (let i = 0; i < want; i++) { const g = createCargoModel('basket'); g.position.copy(this.pile(i)); g.rotation.y = i * 1.3; this.group.add(g); this.stack.push(g); }
  }
}
const V = new Vector3(), V2 = new Vector3(), UP = new Vector3(0, 1, 0), GOOD = new Color('#86b83c'), GONE = new Color('#6d6a2c');
/** Bright while it's fresh, and the colour of a wet bonfire when it isn't. */
function paint(model: Group, left: number) { const m = leafOf(model); if (m) { m.material = (m.material as MeshStandardMaterial).clone(); (m.material as MeshStandardMaterial).color.lerpColors(GONE, GOOD, smoothstep(0.3, 0.95, left)); } }
/** Two leaves and a bud. */
function sprigOf() { const g = new SphereGeometry(0.05, 6, 4).scale(0.32, 1, 0.12).translate(0, 0.05, 0), a = g.clone().rotateZ(0.75), b = g.clone().rotateZ(-0.75), c = g.clone().scale(0.7, 0.85, 1); return mergeGeometries([a, b, c])!; }
