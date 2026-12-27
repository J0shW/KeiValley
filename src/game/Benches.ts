import { Quaternion, Vector3, type Group, type Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { clamp, seeded } from '../core/math';
import type { Speaker } from '../people/Bubbles';
import { CROWD } from '../people/crowd';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import type { Task } from '../story/Story';
import type { Truck } from '../vehicle/Truck';
import type { Ride } from '../vehicle/Ride';
import { BENCH, TRUCK } from '../vehicle/TruckModel';
import { type Fares, tidy } from './fares';
import { PLACE, type PlaceId } from './places';
import type { State } from './State';

interface Outing { from: PlaceId; to: PlaceId; who: string[]; title: string; note: string; hello: string; talk: string[]; thanks: string }
/** People who would like to go somewhere, and haven't got a truck. The last three want to go a long way. */
const OUTINGS: Outing[] = [
  { from: 'cafe', to: 'lookout', who: ['p-gran', 'p-gramps'], title: 'Up to see the blossom', note: 'From the café, two of them, up the mountain', hello: 'We last went up in 1978. He drove. Never again.', talk: ['There! That is the tree. No. That one.', 'You can smell it from here.', 'He is not asleep. He is listening.'], thanks: 'Exactly as I left it.' },
  { from: 'quay', to: 'lighthouse', who: ['p-tourist', 'p-beanie'], title: 'The lighthouse, please', note: 'Two visitors on the quay, with cameras', hello: 'Is this... the bus?', talk: ['Is this allowed? This is the best thing I have ever done.', 'Take one of me not holding on.', 'It is so blue. Why is it so blue?'], thanks: 'Forty photographs, and thirty-nine are of the truck.' },
  { from: 'school', to: 'beach', who: ['p-child', 'p-mother', 'p-student'], title: 'Shells for the classroom', note: 'From the school to West Beach, and they have buckets', hello: 'Bagsy the front! There is no front. Bagsy the back!', talk: ['Faster! ...She says not faster.', 'I can see my house. That is not my house.', 'Are we there? What about now?'], thanks: 'Everybody out! Shoes stay ON!' },
  { from: 'shop', to: 'shrine', who: ['p-gran', 'p-mother', 'p-child'], title: 'A name for the baby', note: 'Three of them, from the shop up to the shrine', hello: 'We are going to ask Father Asahi for a good one.', talk: ['Not Saburo. We have enough Saburos.', 'Hold my hand. Not you, him.', 'Petals in your hair. Leave them, it is lucky.'], thanks: 'If it is a boy we might name him after the truck.' },
  { from: 'farm', to: 'cafe', who: ['p-builder', 'p-gramps', 'p-cook', 'p-gran'], title: 'The planters\' day off', note: 'Four of them at the farm, going for cake', hello: 'Four! Can she take four? She can take four.', talk: ['Last year we walked. By the time we got there it was lunch, and by the time we got back it was June.', 'I am having the cheesecake.', 'Mind that bump! ...Every year, that bump.'], thanks: 'Same time tomorrow? No. Fine. Next year.' },
  { from: 'whale', to: 'market', who: ['p-fisher', 'p-grocer'], title: 'Two tired fishermen', note: 'At Whale Point, with nothing in the bucket', hello: 'Do not ask us what we caught.', talk: ['It was this big. Before it was not there.', 'You could go to sleep back here. You could.', 'Genzo is never to hear of this.'], thanks: 'We will say we came by boat.' },
  { from: 'station', to: 'beach', who: ['p-sailor', 'p-student', 'p-student'], title: 'First day of the holidays', note: 'Three of them at Nogawa, bound for West Beach', hello: 'We missed the bus on purpose!', talk: ['The bridge! The bridge the bridge the bridge!', 'My hair! I do not care about my hair!', 'Nobody tell my mother about this. She would want to come.'], thanks: 'Best. Bus. Ever.' },
  { from: 'grocer', to: 'onsen', who: ['p-office', 'p-clerk'], title: 'A company outing', note: 'In Hamasaki. It is a small company', hello: 'The others had meetings.', talk: ['I have not been outside at two in the afternoon since April. Which April? Good question.', 'Is that a kite? An actual kite?', 'I have turned my telephone off. I think I have. How do you tell?'], thanks: 'We may not go back on Monday.' },
  { from: 'upstore', to: 'observatory', who: ['p-beanie', 'p-clerk', 'p-gramps'], title: 'To see the comet', note: 'At the Okuyama store, wrapped up warm', hello: 'It comes once in seventy-one years, so do not hurry. But also do hurry.', talk: ['I saw it last time. I was four. I was told it was a biscuit.', 'Look at that valley.', 'Slowly, slowly. The telescope is on my knee.'], thanks: 'Come back in seventy-one years!' },
];
const LOCAL = OUTINGS.length - 3;
const FROM = 7, UNTIL = 17.5;
/** How near you have to pull up, how slowly, and for how long. */
const NEAR = 12, STILL = 0.35, WAIT = 0.6;
/** What a body puts up with, in m/s², and what it costs above that every second. */
const EASY = 2.7, SORE = 0.0168;
export const WAITING = 'Passengers waiting';
const OUCH = ['Whoa!', 'My tea!', 'Oof.', 'Is there a strap? There is not a strap.', 'My hat!', 'He drives like his grandfather.', 'I felt that one in my teeth.', 'Hold on to Grandma!'];
const SEAT = 0.875 - 0.36;

type Way = 'stand' | 'walk' | 'ride' | 'off';
class Passenger implements Speaker {
  readonly model: CharacterModel;
  readonly position = new Vector3();
  readonly tall: number;
  private size: number;
  indoors = false; talking = false;
  way: Way = 'stand';
  yaw = 0; t = 0;
  doing: Doing = 'idle';
  goal = new Vector3();
  constructor(readonly body: string, readonly seat: number) {
    const look = CROWD[body].look;
    this.model = new CharacterModel(body, look); this.size = (look.height ?? 1) * (look.child ? 0.72 : 1); this.tall = 1.72 * this.size;
    void this.model.sketch();
  }
  /** Straight there. True once they've arrived. */
  walk(dt: number, ground: (x: number, z: number, near?: number) => number) {
    const dx = this.goal.x - this.position.x, dz = this.goal.z - this.position.z, d = Math.hypot(dx, dz), step = Math.min(d, 2.1 * dt);
    if (d < 0.05) return true;
    this.yaw = Math.atan2(dx, dz); this.position.x += (dx / d) * step; this.position.z += (dz / d) * step; this.position.y = ground(this.position.x, this.position.z, this.position.y);
    return d - step < 0.05;
  }
  /** On the bench, leaning whichever way the road throws them. */
  sit(truck: Group, sway: Vector3) {
    const k = this.seat % 2 ? 1 : -1, g = this.model.group;
    if (g.parent !== truck) truck.add(g);
    g.position.set(k * (BENCH.x + 0.03), TRUCK.bed.floor + BENCH.up + 0.085 - SEAT * this.size, SEATS[this.seat]);
    g.rotation.set(clamp(sway.x * -0.028 * k, -0.2, 0.2), -k * Math.PI / 2, clamp(sway.z * 0.028 * k, -0.2, 0.2));
    g.getWorldPosition(this.position); this.position.y += 0.2;
  }
  stand(scene: Scene) { const g = this.model.group; if (g.parent !== scene) scene.add(g); g.position.copy(this.position); g.rotation.set(0, this.yaw, 0); }
}
/** Along the bed, so that nobody's knees are in anybody else's. */
const SEATS = [0.02, -0.42, -0.92, -1.3];

interface Party { outing: Outing; i: number; people: Passenger[]; stage: 'waiting' | 'boarding' | 'riding' | 'gone'; t: number }

/** Two benches, up to four passengers, and whatever you do to them on the way. */
export class Benches {
  /** They're on the truck, folded away. */
  fitted = false;
  private parties: Party[] = [];
  private still = 0; private smooth = 0; private hush = 0; private said = 0; private told = false;
  private day = 0;
  onSay: (who: Speaker, text: string) => void = () => {};
  onNote: (text: string) => void = () => {};
  onFit: () => void = () => {};
  onDone: (o: { title: string; pay: number; ease: number; to: PlaceId }) => void = () => {};

  constructor(private state: State, private truck: Truck, private ride: Ride, private cargo: Cargo, private scene: Scene, private fares: Fares, private ground: (x: number, z: number, near?: number) => number) {}

  private get log() { const s = this.state.s; if (s.benches?.day !== s.day) s.benches = { day: s.day, done: [], on: null, ease: 1 }; return s.benches!; }
  /** Two who are only going across the island, and one lot who aren't. */
  get outings() {
    const r = seeded(this.state.s.day * 6151 + 5), near = OUTINGS.slice(0, LOCAL), out: Outing[] = [];
    while (out.length < 2) out.push(near.splice(Math.floor(r() * near.length), 1)[0]);
    out.push(OUTINGS[LOCAL + Math.floor(r() * 3)]);
    return out;
  }
  pay(o: Outing) { return tidy(240 + this.fares.effort(o.from, o.to) * 0.4 + o.who.length * 130); }
  /** Somebody's sitting there. */
  get riding() { return this.parties.find((p) => p.stage === 'riding' || p.stage === 'boarding'); }
  get aboard() { return !!this.riding; }
  /** How they're finding it, 0 to 1. */
  get ease() { return this.log.ease; }

  /** Make the world match the saved state. */
  restore() {
    for (const p of this.parties) this.dismiss(p);
    this.parties = []; this.day = 0;
  }
  private dismiss(p: Party) { for (const w of p.people) w.model.group.removeFromParent(); }
  private muster() {
    const was = this.aboard;
    for (const p of this.parties) this.dismiss(p);
    const { done, on } = this.log;
    this.day = this.state.s.day;
    this.parties = this.outings.map((outing, i) => ({ outing, i, people: [], stage: on === i ? 'riding' : done.includes(i) ? 'gone' : 'waiting', t: 0 }));
    const p = this.riding; if (p) { this.gather(p); for (const w of p.people) w.way = 'ride'; }
    if (was !== this.aboard) this.onFit();
  }
  /** Fetch the bodies, and stand them where they're waiting. */
  private gather(p: Party) {
    if (p.people.length) return;
    const { drop } = PLACE[p.outing.from];
    p.people = p.outing.who.map((b, k) => {
      const w = new Passenger(b, k), a = 0.6 + k * 1.7, r = p.outing.who.length > 1 ? 0.62 : 0;
      w.position.set(drop.x + Math.cos(a) * r, 0, drop.z + Math.sin(a) * r); w.position.y = this.ground(w.position.x, w.position.z); w.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      return w;
    });
  }

  /** Every physics step: what the road is doing to them. */
  feel(dt: number) {
    const p = this.riding;
    if (p?.stage !== 'riding') return;
    const over = this.ride.over(EASY);
    // The further they're going, the more they have to forgive
    this.log.ease = clamp(this.log.ease - (over * SORE * dt) / clamp(this.fares.effort(p.outing.from, p.outing.to) / 700, 1, 4), 0, 1);
    this.hush -= dt;
    if (over > 1.7 && this.hush < 0) { this.hush = 3.5; this.smooth = 0; const who = p.people[this.said++ % p.people.length]; this.onSay(who, OUCH[this.said % OUCH.length]); }
    // A long quiet stretch, and people start to talk, and then to enjoy it
    this.smooth = over > 0.6 ? 0 : this.smooth + (this.truck.speed > 4 ? dt : 0);
    if (this.smooth > 11) { this.smooth = -14; this.log.ease = Math.min(1, this.log.ease + 0.03); const { talk } = p.outing; this.onSay(p.people[this.said % p.people.length], talk[this.said++ % talk.length]); }
  }

  tasks(hour: number): Task[] {
    if (!this.fitted) return [];
    const p = this.riding;
    if (p) {
      const { drop } = PLACE[p.outing.to], e = this.ease, how = e >= 0.9 ? 'all smiles' : e >= 0.7 ? 'holding on' : e >= 0.45 ? 'gone quiet' : 'regretting it';
      return [{ title: p.outing.title, detail: `To ${PLACE[p.outing.to].name}. ${Math.round(e * 100)}%, ${how}`, ready: false, x: drop.x, z: drop.z }];
    }
    if (hour < FROM || hour >= UNTIL) return [];
    const me = this.truck.model.group.position, far = (o: Outing) => Math.hypot(PLACE[o.from].drop.x - me.x, PLACE[o.from].drop.z - me.z);
    const left = this.parties.filter((q) => q.stage === 'waiting').sort((a, b) => far(a.outing) - far(b.outing)), next = left[0];
    return next ? [{ title: WAITING, detail: `${next.outing.note}. ${left.length > 1 ? `${left.length} parties today` : 'The last today'}`, ready: false, x: PLACE[next.outing.from].drop.x, z: PLACE[next.outing.from].drop.z }] : [];
  }

  update(dt: number, s: { driving: boolean; hour: number; eye: Vector3; away: boolean }) {
    if (this.day !== this.state.s.day) this.muster();
    if (!this.fitted && !this.riding && !this.parties.some((p) => p.people.length)) return;
    const T = this.truck, at = T.model.group.position;
    this.still = s.driving && !s.away && Math.abs(T.speed) < STILL ? this.still + dt : 0;
    if (this.still === 0) this.told = false;
    const local = this.ride.pull.clone().applyQuaternion(new Quaternion().copy(T.model.group.quaternion).invert()), open = this.fitted && s.hour >= FROM && s.hour < UNTIL;
    for (const p of this.parties) {
      const o = p.outing, from = PLACE[o.from].drop, to = PLACE[o.to].drop;
      if (p.stage === 'waiting') {
        const seen = open && Math.hypot(from.x - s.eye.x, from.z - s.eye.z) < 90;
        if (seen) this.gather(p); else if (p.people.length) { this.dismiss(p); p.people = []; }
        if (seen && this.still > WAIT && !this.riding && Math.hypot(from.x - at.x, from.z - at.z) < NEAR) {
          if (this.cargo.loaded().length) { if (!this.told) { this.told = true; this.onSay(p.people[0], 'Is there room? You are rather full.'); this.onNote('Clear the back of the truck first, so they can sit down'); } } else this.board(p);
        }
      } else if (p.stage === 'boarding') {
        p.t += dt;
        if (Math.abs(T.speed) > 1.2) { // off without them
          this.onSay(p.people[0], 'Wait! We are not all on!'); p.stage = 'waiting'; this.log.on = null;
          for (const w of p.people) { if (w.way === 'ride') { T.toWorld(new Vector3(-1.2, 0, -1.8 - w.seat * 0.5), w.position); w.position.y = this.ground(w.position.x, w.position.z, w.position.y); } w.way = 'stand'; }
          this.onFit();
        } else if (p.people.every((w) => w.way === 'ride')) { p.stage = 'riding'; this.log.ease = 1; this.smooth = 4; this.hush = 2; this.onSay(p.people[0], o.hello); }
      } else if (p.stage === 'riding') {
        if (this.still > WAIT && Math.hypot(to.x - at.x, to.z - at.z) < NEAR + 2) this.alight(p);
      } else if (p.people.length) {
        p.t += dt;
        if (p.t > 14 && (Math.hypot(p.people[0].position.x - s.eye.x, p.people[0].position.z - s.eye.z) > 26 || p.t > 50)) { this.dismiss(p); p.people = []; }
      }
      for (const w of p.people) this.move(w, p, dt, local, s.eye);
    }
  }
  private move(w: Passenger, p: Party, dt: number, pull: Vector3, eye: Vector3) {
    let speed = 0;
    if (w.way === 'ride') w.sit(this.truck.model.group, pull);
    else {
      if (w.way === 'walk') { this.truck.toWorld(new Vector3((w.seat % 2 ? 1 : -1) * 0.3, 0, -2.15), w.goal); if (w.t > 0) w.t -= dt; else { speed = 2.1; if (w.walk(dt, this.ground)) w.way = 'ride'; } }
      if (w.way === 'off') { if (w.t > 0 && (w.t -= dt) > 0) { /* waiting their turn */ } else { if (w.model.group.parent === this.truck.model.group) { this.truck.toWorld(new Vector3((w.seat % 2 ? 1 : -1) * 0.35, 0, -2.2), w.position); w.position.y = this.ground(w.position.x, w.position.z, w.position.y); } if (!w.walk(dt, this.ground)) speed = 2.1; else { const at = this.truck.model.group.position; w.yaw = Math.atan2(at.x - w.position.x, at.z - w.position.z); w.doing = p.t < 9 ? 'wave' : 'lookOut'; } } }
      if (w.way === 'off' && w.t > 0) w.sit(this.truck.model.group, pull); else if (w.way === 'ride') w.sit(this.truck.model.group, pull); else w.stand(this.scene);
    }
    const sits = w.model.group.parent === this.truck.model.group, far = w.position.distanceTo(eye);
    if (far < 34 && !w.model.finished) void w.model.refine();
    w.model.detail(far < 28 ? 0 : 20);
    w.model.update(dt, { speed, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: sits ? 'sit' : w.doing, talking: w.talking ? 1 : 0 });
  }
  private board(p: Party) {
    p.stage = 'boarding'; p.t = 0; this.log.on = p.i; this.log.ease = 1;
    p.people.forEach((w, k) => { w.way = 'walk'; w.t = k * 0.45; w.doing = 'idle'; });
    this.onFit();
  }
  private alight(p: Party) {
    const o = p.outing, { drop } = PLACE[o.to], T = this.truck, ease = this.log.ease, pay = tidy(this.pay(o) * (0.4 + 0.6 * ease) * (ease >= 0.9 ? 1.2 : 1));
    p.stage = 'gone'; p.t = 0;
    // Down over the tailgate, one at a time, and off towards wherever it is
    p.people.forEach((w, k) => {
      const back = T.toWorld(new Vector3((w.seat % 2 ? 1 : -1) * 0.35, 0, -2.2)), a = Math.atan2(drop.x - back.x, drop.z - back.z), far = Math.min(3.6, Math.hypot(drop.x - back.x, drop.z - back.z));
      w.way = 'off'; w.t = 0.4 + k * 0.6; w.goal.set(back.x + Math.sin(a) * far + (k % 2 ? 0.55 : -0.55) * Math.cos(a), 0, back.z + Math.cos(a) * far + (k - 1.5) * 0.3);
    });
    this.log.done.push(p.i); this.log.on = null; this.state.s.money += pay;
    this.onSay(p.people[0], ease >= 0.45 ? o.thanks : 'We will walk back. Thank you. We will walk.');
    this.onDone({ title: o.title, pay, ease, to: o.to });
    setTimeout(() => this.onFit(), 2600);
  }
  /** Where they get down to, once they have. */
  get clear() { return !this.parties.some((p) => p.people.some((w) => w.model.group.parent === this.truck.model.group)); }
}
