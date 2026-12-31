import { Group, Mesh, MeshStandardMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { createCargoModel, CARGO, type CargoKind } from '../cargo/CrateModels';
import { clamp, damp, lerp, seeded } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Speaker } from '../people/Bubbles';
import type { CharacterModel, Doing } from '../player/CharacterModel';
import type { Task } from '../story/Story';
import { by } from '../world/layout';
import type { Lots } from '../ui/Lots';
import { BELL, falls, HAMMER, titleOf } from './events';
import { GOODS, isGood, yen, type FishId } from './goods';
import { BUYERS, lineOf, worth, yours, type Market } from './market';
import { PLACE } from './places';
import type { State } from './State';
import { Resident } from './Town';

/** The middle of it, between two of the posts, in the hall's own space. */
const RING = { x: -4.4, z: 1.5 }, YOU = { x: -4.4, z: 3.9 };
/** Near enough for your boxes to be carried in, and how many of them they'll take in a morning. */
const REACH = 30, MOST = 4;
/** Lots for sale besides yours. The last is always the big one. */
const THEIRS = 3;
/** Seconds between bids, while everybody has a look, for each "going", and to see who got it. */
const BEAT = 0.95, LOOK = 3, CALL = 1, SOLD = 2.6;

interface Buyer { name: string; body: string; at: [x: number, z: number, yaw: number]; likes: FishId[]; keen: string; doubt: string[]; out: string }
/** The same four, every time. You get to know them. */
const BUYERS_IN: Buyer[] = [
  { name: 'Fumi', body: 'p-cook', at: [-6.35, 2.7, 1.9], likes: ['squid', 'sardine'], keen: 'I know how I\'m going to cook this one.', doubt: ['Hmm. I\'d have to sell a lot of croquettes.', 'My sister does the books. She\'ll see this.'], out: 'No. No! ...No.' },
  { name: 'Mr. Sakai', body: 'p-office', at: [-6.5, 1.1, 1.6], likes: ['seabream', 'yellowtail'], keen: 'The hotel wants this one. They told me twice.', doubt: ['I\'d have to ring the hotel first.', 'Is that... per box?'], out: 'The hotel says no.' },
  { name: 'Old Tetsu', body: 'p-gramps', at: [-2.35, 1.1, -1.6], likes: ['mackerel', 'sardine'], keen: 'Now that\'s a proper fish.', doubt: ['I bought my first boat for less than that.', 'That\'s robbery! And it isn\'t even light yet!'], out: 'Bah. Bones.' },
  { name: 'Goro', body: 'p-grocer', at: [-2.45, 2.7, -1.9], likes: ['yellowtail', 'squid'], keen: 'Oh, that\'s lovely. I mean, it\'s all right.', doubt: ['Hang on. Let me think. One second.', 'My hands are sweating. Is it hot in here?'], out: 'Too rich for me!' },
];
const CALLS = ['Going...', 'Going...'];
/** Things to say about your own fish. */
const PATTER = ['Caught it myself!', 'Look at the eyes on it!', 'Look at it! It was in the sea an hour ago!', 'You won\'t see another like it until Friday!'];

type Stage = 'look' | 'bid' | 'calls' | 'sold';
export interface Lot { kind: CargoKind; n: number; /** Yours, still out on the truck. */ mine?: CargoItem; worth: number }
interface Bidder { b: Buyer; r: Resident; top: number; in: boolean; unsure: boolean }

const round = (n: number) => (n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50);
/** Four hands and a hammer: at dawn, twice a season, in the open end of the Hamasaki fish market. */
export class Auction {
  private folk: Bidder[]; private caller: Resident; private stand = new Group(); private shown: Group | null = null;
  private lot: Lot | null = null; private queue: Lot[] = [];
  private stage: Stage = 'look'; private t = 0; private calls = 0; private price = 0; private step = 10; private nth = 0; private of = 0;
  /** Your hand is up. */
  private hand = false; private words = 0; private mine = false; private close = 0; private turn = 0; private nerve = 0;
  onEnter: (go: () => void) => void = () => {};
  onStand: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onLeave: (to: { x: number; z: number; yaw: number }) => void = () => {};
  onTalk: (who: string, lines: string[], choices: { label: string; act?: () => void }[]) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onNote: (text: string, stamp?: string) => void = () => {};
  onSound: (what: 'tick' | 'hammer' | 'coin' | 'hand' | 'win') => void = () => {};
  /** Won, and to be set down outside. */
  onWon: (kind: CargoKind, n: number) => void = () => {};

  constructor(private state: State, private cargo: Cargo, private market: Market, physics: Physics, scene: Scene, spots: Spots, private you: CharacterModel, private card: Lots, private ground: (x: number, z: number) => number, private hour: () => number, private shut: () => boolean) {
    const g = new Group(); scene.add(g);
    const stand = (body: string, name: string, x: number, z: number, yaw: number, doing: Doing) => new Resident({ body, name, at: by('fishhall', x, z, yaw), hours: [[BELL - 1, HAMMER + 0.6]], doing: [doing], says: [] }, physics, g);
    this.folk = BUYERS_IN.map((b, i) => ({ b, r: stand(b.body, b.name, ...b.at, (['idle', 'lookOut', 'idle', 'idle'] as const)[i]), top: 0, in: false, unsure: false }));
    this.caller = stand('s-auction', 'Mr. Kuroda', RING.x, RING.z - 1.75, 0, 'write'); this.caller.who.up = 0.24;
    // A low trolley for whatever is up, and a box for him to stand on
    const wood = new MeshStandardMaterial({ color: '#8a6a4c', roughness: 0.9 }), steel = new MeshStandardMaterial({ color: '#9fb0b4', roughness: 0.45, metalness: 0.5 }), at = by('fishhall', RING.x, RING.z);
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: MeshStandardMaterial) => { const q = new Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.015), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; this.stand.add(q); };
    add(1.7, 0.06, 0.95, 0, 0.42, 0, steel); for (const x of [-0.7, 0.7]) for (const z of [-0.35, 0.35]) add(0.06, 0.4, 0.06, x, 0.2, z, steel);
    add(1, 0.24, 0.7, 0, 0.12, -1.75, wood);
    this.stand.position.set(at.x, ground(at.x, at.z), at.z); this.stand.rotation.y = at.yaw; this.stand.visible = false; g.add(this.stand);
    const spot = by('fishhall', YOU.x, YOU.z - 0.7);
    spots.add({ x: spot.x, z: spot.z, r: 2.4, prompt: () => (!this.open || this.on ? null : this.left ? 'Join the auction' : 'Ask about the auction'), use: () => this.ask() });
    card.onHand = () => this.raise(); card.onWord = () => this.speak(); card.onLeave = () => this.leave();
  }

  get on() { return !!this.lot; }
  get open() { const h = this.hour(); return falls('auction', this.state) && h >= BELL && h < HAMMER && !this.shut(); }
  private get log() { const s = this.state.s; if (s.auction?.day !== s.day) s.auction = { day: s.day, lots: 0, sold: 0 }; return s.auction!; }
  /** Yours go first, so nobody can buy a box and sell it back a minute later. */
  private get fish() { return this.log.lots || this.log.sold >= MOST ? [] : yours(this.cargo.items, this.cargo.held, by('fishhall', RING.x, RING.z + 4), REACH, (k) => lineOf(k) === 'fish' && k !== 'tuna').slice(0, MOST - this.log.sold); }
  private get left() { return THEIRS - this.log.lots + this.fish.length; }

  /** What came in on the boats, the same all day. */
  private get today(): Lot[] {
    const r = seeded(this.state.s.day * 4051 + 77), kinds: FishId[] = ['mackerel', 'seabream', 'squid', 'yellowtail', 'sardine'], a = kinds.splice(Math.floor(r() * 5), 1)[0], b = kinds[Math.floor(r() * 4)];
    return [{ kind: a as CargoKind, n: 1 }, { kind: b as CargoKind, n: 2 }, { kind: 'tuna' as CargoKind, n: 1 }].map((l) => ({ ...l, worth: worth(l.kind) * l.n }));
  }

  private ask() {
    if (this.cargo.held) { this.onNote('Put that down first'); return; }
    const mine = this.fish.length, rest = THEIRS - this.log.lots, { feast } = this.market, title = PLACE[BUYERS[feast].place].name;
    if (!mine && rest <= 0) { this.onTalk('Mr. Kuroda', ['That\'s the lot, everybody! Thank you!', falls('auction', this.state, 3) ? 'We\'re back in three days. Bring money!' : 'We\'re back in two days. Bring money!'], []); return; }
    const first = !this.state.s.learned.includes('auction');
    const how = first ? ['First time? It\'s easy. The price goes up, and people drop out, until there\'s only one hand left in the air.', 'Watch the other buyers. If one of them looks unsure, say something, and they might drop out. You only get one or two chances, so pick your moment.'] : [];
    const news = rest > 0 ? [`There's a whole tuna at the end, and ${title} wants one. They'd pay you a lot more than the usual for it.`] : [];
    this.onTalk('Mr. Kuroda', [...how, ...news, mine ? `You've got fish on that truck! ${mine > 1 ? `${mine} boxes` : 'One box'}. Shall I put ${mine > 1 ? 'them' : 'it'} up first?` : 'Are you ready? We start straight away. This lot have been up since two.'], [
      ...(mine ? [{ label: 'Sell mine', act: () => this.start(true) }] : []),
      ...(rest > 0 ? [{ label: mine ? 'Only buying' : 'Ready', act: () => this.start(false) }] : []), { label: 'Not yet' }]);
  }
  private start(selling: boolean) {
    if (!this.state.s.learned.includes('auction')) this.state.s.learned.push('auction');
    this.onEnter(() => {
      this.queue = [...(selling ? this.fish.map((i) => ({ kind: i.kind, n: 1, mine: i, worth: worth(i.kind) })) : []), ...this.today.slice(this.log.lots)];
      this.of = this.queue.length; this.nth = 0; this.close = 0;
      const at = by('fishhall', YOU.x, YOU.z, Math.PI);
      this.onStand({ x: at.x, y: this.ground(at.x, at.z), z: at.z, yaw: at.yaw });
      this.next();
    });
  }

  private next() {
    const lot = this.queue.shift();
    if (!lot) { this.leave(); return; }
    if (lot.mine && !this.cargo.items.includes(lot.mine)) { this.next(); return; }
    this.lot = lot; this.nth++; this.stage = 'look'; this.t = this.calls = this.turn = 0; this.hand = this.mine = false; this.words = lot.mine ? 2 : 1; this.nerve = 0;
    this.show(lot);
    // Nobody ever quite knows what anybody else will go to
    const sell = !!lot.mine, big = lot.kind === 'tuna', fond = (b: Buyer) => (b.likes as string[]).includes(lot.kind);
    this.step = round(Math.max(20, lot.worth * 0.045)); this.price = round(lot.worth * (sell ? 0.5 : 0.45));
    for (const f of this.folk) {
      const k = sell ? 0.8 + Math.random() * 0.5 : big ? 0.58 + Math.random() * 0.34 : 0.72 + Math.random() * 0.3;
      f.top = lot.worth * (k + (fond(f.b) ? 0.14 : 0)); f.in = true; f.unsure = false; f.r.act('idle');
    }
    const keen = big ? this.folk[this.state.s.day % 4] : this.folk.find((f) => fond(f.b));
    this.caller.act('write');
    this.onSay(this.caller, big ? 'Now then. The big one.' : `${lot.n > 1 ? `${lot.n} boxes` : 'One box'} of ${this.name(lot)}. Who will start me?`);
    if (keen) { if (big) keen.top += lot.worth * 0.05; setTimeout(() => { if (this.lot === lot) this.onSay(keen.r, big ? 'Go home, all of you. Please.' : keen.b.keen); }, 1300); }
    this.draw();
  }
  private name(l: Lot) { return isGood(l.kind) ? GOODS[l.kind].many : 'tuna'; }
  private show(l: Lot | null) {
    if (this.shown) this.shown.removeFromParent();
    this.shown = null; if (!l) return;
    const g = (this.shown = new Group()), [w, h] = CARGO[l.kind].size;
    for (let i = 0; i < l.n; i++) { const m = createCargoModel(l.kind); m.position.set((i - (l.n - 1) / 2) * (w + 0.06), 0.45 + h / 2, 0); g.add(m); }
    this.stand.add(g);
  }

  /** Up goes your hand, or down. */
  raise() {
    if (!this.lot || this.lot.mine || this.stage === 'sold') return;
    if (!this.hand && this.price + this.step > this.state.s.money) { this.onNote(`You have ${yen(this.state.s.money)}, so you can't go any higher`); return; }
    if (this.hand && !this.folk.some((f) => f.in)) return; // too late to be shy: it's yours
    this.hand = !this.hand; this.onSound('hand');
    // Back in, with the hammer already on its way down
    if (this.hand && this.stage === 'calls' && !this.mine) { this.price += this.step; this.mine = true; this.stage = 'bid'; this.t = this.calls = 0; }
    this.draw();
  }
  /** One bold word. Worth a lot to somebody who's wavering, and nothing at all to anybody who isn't. */
  speak() {
    const { lot } = this; if (!lot || !this.words || this.stage !== 'bid') return;
    this.words--; this.onSound('hand');
    const soft = this.folk.filter((f) => f.in && f.unsure);
    if (lot.mine) {
      this.onSay(this.self, PATTER[(this.nth + this.words * 2) % PATTER.length]);
      if (soft.length) for (const f of soft) { f.top += this.step * 3.5; f.unsure = false; f.r.act('idle'); this.onSay(f.r, ['All right, all right.', 'Go on, then.', 'Oh, you\'re good!'][this.nth % 3]); }
      else this.onSay(this.caller, 'Thank you, they\'ve all got eyes.');
    } else {
      this.hand = true; this.onSay(this.self, 'I\'m not going home without it!');
      if (soft.length) for (const f of soft) this.drop(f);
      else for (const f of this.folk) if (f.in) { f.top += this.step * 1.5; if (f === this.folk.find((q) => q.in)) this.onSay(f.r, 'Is that so.'); }
    }
    this.draw();
  }
  private get self(): Speaker { return { position: this.you.group.position, tall: 1.72, indoors: false, talking: false }; }
  private drop(f: Bidder) { f.in = f.unsure = false; f.r.act('lookOut'); this.onSay(f.r, f.b.out); }

  /** One more on the price, or one fewer in the ring. */
  private bid() {
    const { lot } = this; if (!lot) return;
    const up = this.price + this.step, sure = this.folk.filter((f) => f.in);
    if (this.hand && sure.length && up > this.state.s.money) { this.hand = false; this.onNote('You can\'t afford to go any higher, so you put your hand down'); }
    // Too much for somebody? One at a time, so it can be seen
    const gone = sure.find((f) => f.top < up);
    if (gone && (sure.length > 1 || this.hand)) { this.drop(gone); this.draw(); return; }
    const others = sure.length, rivals = others + (this.hand ? 1 : 0);
    if (rivals < 2) { this.stage = 'calls'; this.t = 0; this.calls = 0; this.mine = this.hand; this.draw(); return; }
    this.price = up; this.onSound('tick');
    for (const f of sure) if (!f.unsure && f.top < up + this.step * 2.2) { f.unsure = true; f.r.act('stretch'); this.onSay(f.r, f.b.doubt[(this.nth + this.turn) % 2]); }
    // Whoever's turn it is puts a hand up
    this.turn++; const live = sure.filter((f) => !f.unsure);
    for (const f of live) f.r.act(f === live[this.turn % live.length] ? 'wave' : 'idle');
    this.draw();
  }
  private hammer() {
    const { lot } = this; if (!lot) return;
    this.stage = 'sold'; this.t = 0; this.onSound('hammer');
    const last = this.folk.find((f) => f.in), to = this.mine ? 'you' : last?.b.name ?? 'nobody';
    this.caller.act('wave');
    if (lot.mine) {
      this.cargo.remove(lot.mine); this.state.s.money += this.price; this.log.sold++; this.onSound('coin');
      this.onSay(this.caller, `Sold! To ${to}.`); last?.r.act('cheer');
    } else {
      this.log.lots++;
      if (this.mine && this.state.pay(this.price)) { this.onSound('win'); this.onSay(this.caller, 'Sold! To the driver of the little white truck!'); this.onWon(lot.kind, lot.n); } else { this.mine = false; this.onSay(this.caller, `Sold! To ${to}.`); last?.r.act('cheer'); }
    }
    this.draw();
  }

  /** Out, whether or not it's finished. */
  leave() {
    if (!this.on) return;
    this.forget(); this.onLeave(by('fishhall', YOU.x, YOU.z + 1.4, 0));
  }
  forget() { if (!this.lot) return; this.lot = null; this.queue = []; this.show(null); this.card.hide(); for (const f of this.folk) f.r.act('idle'); this.caller.act('write'); }

  private draw() {
    const { lot, stage, price } = this; if (!lot) return;
    const last = this.folk.find((f) => f.in), sell = !!lot.mine, { feast } = this.market;
    const usual = `Usually about ${yen(round(lot.worth))}`, what = lot.kind === 'tuna' ? 'A whole tuna' : `${lot.n > 1 ? `${lot.n} boxes` : 'A box'} of ${this.name(lot)}`;
    this.card.draw({
      over: sell ? `Yours · lot ${this.nth} of ${this.of}` : `Lot ${this.nth} of ${this.of}`, title: what, note: lot.kind === 'tuna' ? `${usual}. ${PLACE[BUYERS[feast].place].name.replace(/^./, (c) => c.toUpperCase())} would pay more` : usual, price: yen(price), purse: yen(this.state.s.money),
      who: this.folk.map((f) => ({ name: f.b.name, state: !f.in ? 'out' : f.unsure ? 'unsure' : 'in' })),
      call: stage === 'look' ? 'Everybody has a look' : stage === 'calls' ? `${CALLS[Math.min(this.calls, 1)]} ${this.mine ? 'to you' : last ? `to ${last.b.name}` : ''}` : stage === 'sold' ? (sell ? `Sold to ${last?.b.name}` : this.mine ? 'It\'s yours!' : `Sold to ${last?.b.name}`) : this.folk.some((f) => f.unsure) ? 'Somebody is wavering' : ' ',
      tone: stage === 'sold' ? 'done' : this.folk.some((f) => f.unsure) && stage === 'bid' ? 'now' : '',
      hand: sell ? null : { up: this.hand, off: stage === 'sold' }, word: { label: sell ? 'Talk it up' : 'Bold word', left: this.words, off: !this.words || stage !== 'bid' },
    });
  }

  tasks(): Task[] {
    const h = this.hour(), soon = falls('auction', this.state, 1) && (h >= 17 || h < BELL), now = this.open && this.left > 0;
    if (!soon && !now) return [];
    const { drop } = PLACE.fishhall;
    return [{ title: titleOf('auction'), detail: now ? `Hamasaki market, until ${HAMMER}. ${this.left} lots to go` : 'Hamasaki market, from five in the morning. You can set the alarm clock at home', ready: false, x: drop.x, z: drop.z }];
  }

  update(dt: number, eye: Vector3) {
    const day = falls('auction', this.state) || (falls('auction', this.state, 1) && this.hour() < BELL), here = day && !this.shut();
    for (const { r } of this.folk) r.update(dt, eye, this.hour(), here, 0, this.ground);
    this.caller.update(dt, eye, this.hour(), here, 0, this.ground);
    this.stand.visible = !this.caller.indoors;
    if (!this.lot) return;
    this.close = Math.min(1, this.close + dt / 3); this.nerve = lerp(this.nerve, this.stage === 'calls' ? 1 : 0, damp(2.5, dt));
    this.you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: this.hand && this.stage !== 'sold' ? 'wave' : this.stage === 'sold' && this.mine ? 'cheer' : 'idle' });
    this.t += dt;
    if (this.stage === 'look' && this.t > LOOK) { this.stage = 'bid'; this.t = 0; this.draw(); }
    else if (this.stage === 'bid' && this.t > BEAT) { this.t = 0; this.bid(); }
    else if (this.stage === 'calls' && this.t > CALL) { this.t = 0; if (++this.calls > 2) this.hammer(); else { this.onSound('tick'); this.draw(); } }
    else if (this.stage === 'sold' && this.t > SOLD) this.next();
  }

  /** Over your shoulder, with everybody in it. On a tall screen that means standing well back. */
  frame(camera: PerspectiveCamera, dt: number) {
    if (!this.lot) return;
    void dt;
    const wide = clamp((camera.aspect - 0.5) / 1.1, 0, 1), k = this.close * 0.05 + this.nerve * 0.07, far = lerp(13, 7.4, wide) * (1 - k), at = by('fishhall', RING.x + lerp(0.5, 1.5, wide) * (1 - k), RING.z + far - 1), to = by('fishhall', RING.x + lerp(0, 0.15, wide), RING.z - 0.5), y = this.ground(at.x, at.z);
    camera.position.set(at.x, y + lerp(2.5, 2.1, wide), at.z); camera.lookAt(AIM.set(to.x, y + lerp(-0.5, 0.62, wide), to.z));
    const fov = lerp(55, 40, wide); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); // so that whatever people say comes out over the right heads
  }
}
const AIM = new Vector3();
