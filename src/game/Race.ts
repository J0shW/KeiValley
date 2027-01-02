import { Group, Matrix4, Quaternion, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { clamp, lerp, smoothstep } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Speaker } from '../people/Bubbles';
import type { VillagerId } from '../people/cast';
import type { Villager } from '../people/Villager';
import type { Task } from '../story/Story';
import { Racer, type RacerKind } from '../vehicle/racers';
import type { Doing } from '../player/CharacterModel';
import type { Truck } from '../vehicle/Truck';
import type { XZ } from '../world/layout';
import type { Terrain } from '../world/Terrain';
import type { Weather } from '../world/Weather';
import { falls, titleOf } from './events';
import { yen } from './goods';
import { Course, SHUT } from './raceCourse';
import { finishLine, Podium, Signs } from './raceModels';
import type { State } from './State';
import { Resident } from './Town';

/** When you can turn up for it. */
const OPEN = 14, SHUTS = 18;
export const PRIZES = [3000, 2000, 1000], ORDER = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'];
/** Where you start: the back row, on the right. */
const MINE = { back: 17.5, off: 1.25 };
/** Seconds of lights before the off, and how long after you're home before the times are read out. */
const COUNT = 3.6, READ = 3.4, FIELD = 7;
/** The look along the grid, and the steps afterwards: how long, and when each of the three is called. */
const SHOW = 14.4, PODIUM = 9.5, CALLS = [3.9, 2.2, 0.7];

/** `lap` is the time each would take alone, in the mud. `top` in m/s, `grip` through a bend, `slog` how much of it the mud takes away, and `climb` how much a hill does. */
interface Entry { who: VillagerId; name: string; kind: RacerKind; what: string; color: number; lap: number; top: number; grip: number; slog: number; climb: number; pull: number; pass: string; passed: string; waiting: string[] }
/** Nagi, once you've got the old bike. */
const SINCE = ['I built this one out of two that didn\'t work. It\'s the same as yours, um, more or less.', 'Is the old one all right? It likes a minute to warm up when it\'s cold.'];
const ENTRIES: Entry[] = [
  { who: 'nagi', name: 'Nagi', kind: 'dirtbike', what: 'Dirt bike', color: 0, lap: 127, top: 23, grip: 6.4, slog: 0.1, climb: 8, pull: 3.9, pass: 'Um! Sorry! On your left!', passed: 'Oh! Um. That was good!', waiting: ['Sorry, I\'m a bit nervous. Not about the riding. It\'s the people watching.', 'I ride it on Sundays, up behind Kitaura. There\'s nobody there. Um. It goes quite fast.'] },
  { who: 'kiyo', name: 'Kiyo', kind: 'ktruck', what: 'Kei truck', color: 1, lap: 133, top: 20, grip: 5.2, slog: 0.12, climb: 14, pull: 3.2, pass: 'Excuse me. Coming through.', passed: 'Well driven. I\'ll be along shortly.', waiting: ['I drive the tea lane every morning, before it\'s light. This is wider, and I can see.', 'Two minutes and a quarter is a good time. I\'ve done a little better than that.'] },
  { who: 'daigo', name: 'Daigo', kind: 'hatch', what: 'Little car', color: 2, lap: 135, top: 22, grip: 4.7, slog: 0.2, climb: 15, pull: 3.4, pass: 'Look at her go!', passed: 'Hey! She\'s only just got warm!', waiting: ['I\'ve borrowed a little car from over the bridge. She\'s quick on the flat, but she doesn\'t like mud much.', 'If you\'ve got mud tyres, put them on. I sell them, but I\'d tell you that anyway.'] },
  { who: 'kanbe', name: 'Kanbe', kind: 'ktruck', what: 'Kei truck, with logs', color: 2, lap: 139, top: 19.5, grip: 4.8, slog: 0.1, climb: 9, pull: 3, pass: '...Behind you.', passed: '...Go on.', waiting: ['...I left the logs on. For the weight.', '...Good road. Bad bends.'] },
  { who: 'genzo', name: 'Genzo', kind: 'turret', what: 'Fish market three-wheeler', color: 0, lap: 144, top: 18.5, grip: 5, slog: 0.12, climb: 11, pull: 3.2, pass: 'Out of the way!', passed: 'I had to go round a puddle!', waiting: ['It\'s off the market floor. I\'ve put a bigger engine in it. It\'s got no brakes to speak of.', 'I\'ve been doing this since before you were born. I\'ve won it twice.'] },
  { who: 'tomoe', name: 'Tomoe', kind: 'tractor', what: 'Tractor', color: 0, lap: 148, top: 17, grip: 5.4, slog: 0.01, climb: 3, pull: 2.8, pass: 'Shift over! I\'ve got fields to get back to!', passed: 'Fine, go! I\'ll catch you on the hill!', waiting: ['She\'s the slowest thing here on the tarmac. Once we\'re in the mud, or going uphill, she doesn\'t slow down at all.', 'The field\'s too wet to work today, so I might as well be here.'] },
];
/** Beside the street, and out at a few places on the way round: metres round, metres to the right, and who. */
const CROWD: [number, number, string][] = [[-13, 4.7, 'p-gran'], [-9, 5.1, 'p-mother'], [-6.5, 4.6, 'p-child'], [5, 4.8, 'p-gramps'], [8, 5.2, 'p-cook'], [11.5, 4.7, 'p-tourist'], [-10, -4.6, 'p-beanie'], [7, -4.6, 'p-builder'], [388, -4.4, 'p-sailor'], [390.5, -4.7, 'p-student'], [790, 4.4, 'p-fisher'], [1262, 4.2, 'p-clerk']];
/** Metres back from the line and to the right, which row that is, and what's painted on the side. Yours is number six, in the third row. */
const GRID: [number, number][] = [[-5.5, -1.25], [-5.5, 1.25], [-11.5, -1.25], [-11.5, 1.25], [-17.5, -1.25], [-23.5, 0]], ROW = [0, 0, 1, 1, 2, 3], NUMBERS = [7, 1, 2, 3, 4, 5];
const TIMER = { s: 1.5, off: 4.5 }, FLAG = { s: 2.2, off: -4.3 };

interface Runner { e: Entry; car: Racer; s: number; off: number; want: number; v: number[]; late: number; /** Place, once they're home, and when that was. */ done: number; time: number; said: { pass?: boolean; passed?: boolean }; ahead: boolean; /** Seconds of getting nowhere, and then of nosing through regardless. */ stuck: number; barge: number; lean: number }
export interface Result { order: { name: string; time: string; you: boolean; who?: VillagerId }[]; place: number; time: number; best: boolean; prize: number; first: boolean; won: boolean }
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

/** The second afternoon of summer: one lap of the island, in whatever you've got, as soon as the rain has made the roads soft. */
export class Race {
  readonly course: Course;
  private runners: Runner[]; private readonly line = new Group(); private signs: Signs; private group = new Group(); private crowd: { who: Resident; s: number; at: { x: number; z: number; yaw: number } }[];
  /** `grid` is waiting for the off, and `home` is once you've crossed the line. */
  phase: 'off' | 'show' | 'grid' | 'run' | 'home' | 'podium' = 'off';
  private t = 0; private count = 0; private me = { s: 0, off: 0, away: 0, yaw: 0 }; private place = 6; private lost = 0; private wrong = 0; private afoot = 0; private warned = ''; private heard = false; private quiet = 0; private beat = 0; private called = 0; private podium = new Podium(); private result: Result | null = null; private tag = document.createElement('div'); private tagged = '';
  private posted = new Set<VillagerId>(); private there = false; private parked = false; private mine = 0;
  private board = document.createElement('div'); private big = document.createElement('div'); private shown = '';
  onNote: (text: string) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onTalk: (lines: string[], choices?: { label: string; act?: () => void }[], done?: () => void) => void = () => {};
  /** Behind a fade: whatever has to happen while nobody can see. */
  onCut: (go: () => void) => void = () => {};
  /** Put the truck here, facing this way, with you in it. */
  onPlace: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onRoads: (shut: readonly string[]) => void = () => {};
  onSound: (what: 'tick' | 'go' | 'home' | 'drum' | 'rim' | 'crowd') => void = () => {};
  /** Out of the truck, and stood here. */
  onStand: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  /** It's all over, and the scene has faded out. */
  onHome: () => void = () => {};
  /** How it came out: everybody in order, and your place, time and winnings. */
  onResult: (r: Result) => void = () => {};
  onChange: () => void = () => {};

  constructor(private state: State, scene: Scene, physics: Physics, private truck: Truck, private terrain: Terrain, private weather: Weather, private villager: (id: VillagerId) => Villager, private ground: (x: number, z: number, near?: number) => number, private shut: () => boolean) {
    this.course = new Course(terrain); scene.add(this.group);
    this.signs = new Signs(this.course, ground, physics); scene.add(this.line, this.signs.group); this.line.visible = false;
    // The lettering on the banner has to have arrived first
    void document.fonts.load('900 84px "Zen Maru"', '泥港').catch(() => {}).then(() => this.line.add(finishLine(this.course, ground)));
    this.runners = ENTRIES.map((e, i) => ({ e, car: new Racer(e.who, e.name, e.kind, e.color, NUMBERS[i], physics), s: 0, off: 0, want: 0, v: [], late: 0, done: 0, time: 0, said: {}, ahead: true, stuck: 0, barge: 0, lean: 0 }));
    this.crowd = CROWD.map(([s, off, body]) => { const p = this.course.spot(s, off); return { s, who: new Resident({ body, name: '', at: { x: p.x, z: p.z, yaw: p.yaw + (off > 0 ? 1 : -1) * Math.PI / 2 }, hours: [[OPEN - 0.5, SHUTS]], doing: ['idle', 'lookOut', 'idle'], says: [] }, physics, this.group), at: { x: p.x, z: p.z, yaw: p.yaw + (off > 0 ? 1 : -1) * Math.PI / 2 } }; });
    this.group.add(this.podium.group); this.tag.id = 'racer';
    this.board.id = 'race'; this.big.id = 'countdown'; document.body.append(this.board, this.big, this.tag);
  }

  private get log() { return (this.state.s.race ??= { day: 0, years: 0 }); }
  get today() { return falls('race', this.state) && !this.shut(); }
  get on() { return this.phase !== 'off'; }
  /** Nobody moves until the flag. */
  get held() { return this.phase === 'show' || this.phase === 'grid'; }
  /** The camera is somewhere else, and there's nothing to steer. */
  get filming() { return this.phase === 'show' || this.phase === 'podium'; }
  get standing() { return this.phase === 'podium'; }
  /** What you're doing up there, or down in the crowd. */
  get doing(): Doing { const k = this.result ? this.result.place - 1 : 9; return k < 3 ? (this.count > CALLS[k] ? 'cheer' : 'idle') : this.count > CALLS[0] ? 'cheer' : 'idle'; }
  /** Turn up now and you can race. */
  get open() { const h = this.weather.hour; return this.today && !this.on && h >= OPEN && h < SHUTS; }
  private get ran() { return this.log.day === this.state.s.day; }

  // ---- before -------------------------------------------------------------------------
  /** Something to answer from the driver's seat, anywhere on the street behind the line. */
  get asking(): string | null {
    if (!this.open || Math.abs(this.truck.speed) > 0.6) return null; const p = this.truck.model.group.position, q = this.course.find(p.x, p.z, -14, 24, 24); return q.away < 7 ? 'Enter the mud race' : null;
  }
  /** Mr. Shimizu has a table, a stopwatch and a list. */
  ask() {
    const p = this.truck.model.group.position, o = this.course.spot(0), near = Math.hypot(p.x - o.x, p.z - o.z) < 90, go = { label: this.ran ? 'Go round again' : 'Start the race', act: () => this.begin() }, no = { label: 'Not yet' };
    if (!near) { this.onTalk(['Good afternoon. You need a truck to enter, and I don\'t see yours. Bring it into the street here and I\'ll put you down.']); return; }
    if (this.ran) { this.onTalk(['You may go round again if you wish. I\'ll time you, but the prizes have been given out.'], [go, no]); return; }
    const first = !this.log.years;
    this.onTalk([...(first ? ['Good afternoon. This is the mud race. We hold it once a year, as soon as the rain has made the roads soft.', 'It\'s one lap. You go out past the school, round by Whale Point and the North Cove, back over Cedar Pass, and finish here. That is about 1.7 kilometres. The bends are marked with red arrows.'] : ['Good afternoon. You\'re on the list again. It\'s the same lap as last year.']),
      `There are seven of you. The roads are closed until everybody's back, so nobody will be coming the other way. First place is ${yen(PRIZES[0])}, second is ${yen(PRIZES[1])} and third is ${yen(PRIZES[2])}.`, 'If you go off the road, you can be put back on it. The clock won\'t stop.'], [go, no]);
  }
  /** What the others say while they're standing about. */
  chat(id: VillagerId) { const e = ENTRIES.find((q) => q.who === id), says = id === 'nagi' && this.state.s.bike ? SINCE : e?.waiting; return says && this.open && this.posted.has(id) ? says[(this.state.s.day + (this.mine++)) % says.length] : null; }

  private begin() {
    this.onCut(() => {
      // First, because getting you back behind the wheel starts everything afresh
      this.onPlace(this.course.spot(-MINE.back, MINE.off));
      this.phase = 'show'; this.count = 0; this.beat = 0; this.t = 0; this.place = FIELD; this.result = null; this.lost = this.wrong = this.afoot = this.quiet = 0; this.warned = ''; this.heard = false;
      this.weather.set('overcast', true, 700); this.weather.mud = 1; this.onRoads(SHUT); this.signs.show(true);
      const // Harder on somebody with the right tyres, or a cup already
        faster = (this.state.fits('tyres') ? 1 : 1.4) * (1 - Math.min(0.06, (this.log.won ?? 0) * 0.02));
      // The quickest start at the front, in twos, with you in the middle of it
      this.runners.forEach((r, i) => { this.villager(r.e.who).absent = true; r.s = GRID[i][0]; r.off = r.want = GRID[i][1]; r.car.speed = 0; r.car.dazed = 0; r.car.shunt.clear(); r.late = Math.random() * 0.22; r.done = 0; r.said = {}; r.ahead = true; r.stuck = r.barge = 0; r.v = this.plan(r.e, r.e.lap * faster); this.group.add(r.car.group); });
      const p = this.course.spot(-MINE.back, MINE.off); this.me = { s: -MINE.back, off: MINE.off, away: 0, yaw: p.yaw }; this.state.s.following = titleOf('race'); this.parked = false; this.flag('cheer');
      for (const r of this.runners) this.stand(r, 0);
    });
  }
  /** How fast to take every metre of it, so that a clear run comes out at about the right time. */
  private plan(e: Entry, lap: number) {
    const { course } = this, n = course.bend.length, top = course.bend.map((k, i) => Math.min(e.top * (course.paved[i] ? 1 : 1 - e.slog) - Math.max(0, course.grade[i]) * e.climb, Math.sqrt(e.grip / Math.max(0.002, Math.abs(k)))));
    const run = (m: number) => {
      const v = top.map((q) => q * m); for (let k = n * 2 - 2; k >= 0; k--) v[k % n] = Math.min(v[k % n], Math.sqrt(v[(k + 1) % n] ** 2 + 2 * 2.8));
      let t = 0, now = 0; for (let i = 0; i < n; i++) { now = Math.min(v[i], Math.sqrt(now * now + 2 * e.pull * (1 - Math.min(0.85, now / 27)))); t += 1 / Math.max(1, now); } return { v, t };
    };
    let a = 0.4, b = 2.6; for (let k = 0; k < 16; k++) { const m = (a + b) / 2; if (run(m).t > lap) a = m; else b = m; }
    return run(b).v;
  }

  // ---- during -------------------------------------------------------------------------
  private stand(r: Runner, dt: number) {
    const { car } = r, c = this.course, [f, b] = car.size.axles, p = c.spot(r.s + f, r.off, P), q = c.spot(r.s + b, r.off, Q), eye = this.eye, close = Math.hypot(p.x - eye.x, p.z - eye.z) < 90;
    const y1 = close ? this.terrain.groundAt(p.x, p.z, p.y + 0.6) : p.y, y0 = close ? this.terrain.groundAt(q.x, q.z, q.y + 0.6) : q.y, yaw = Math.atan2(p.x - q.x, p.z - q.z) - clamp((r.want - r.off) * 0.09, -0.14, 0.14) * Math.min(1, car.speed / 5), k = -b / (f - b);
    const lean = r.e.kind === 'dirtbike' ? (car.speed < 0.5 ? 0 : clamp((car.speed ** 2 * c.bend[c.at(r.s + 1)]) / 9.8, -0.6, 0.6)) : 0; r.lean += (lean - r.lean) * Math.min(1, dt * 6);
    const rough = c.paved[c.at(r.s)] ? 0.15 : 1, thrown = Math.min(1, car.speed / 11) * rough, rock = Math.sin(r.s * 0.93 + r.e.lap) * 0.016 * thrown + Math.sin(r.s * 0.37) * 0.012 * thrown;
    car.pose(dt, q.x + (p.x - q.x) * k, y0 + (y1 - y0) * k + 0.07 + Math.abs(Math.sin(r.s * 1.3 + r.e.lap)) * 0.025 * thrown, q.z + (p.z - q.z) * k, yaw, -Math.atan2(y1 - y0, f - b) + Math.sin(r.s * 0.71) * 0.014 * thrown, rock + r.lean, eye, true);
  }
  private eye = new Vector3();
  /** Steer and brake for one of them, minding everybody else. */
  private think(r: Runner, dt: number) {
    const c = this.course, { car } = r, L = car.size.L, W = car.size.W, i = c.at(r.s), lim = Math.max(0.3, Math.min(c.half[i], c.half[c.at(r.s + 8)]) - W / 2 - 0.12), v = car.speed;
    // Nobody gets out of sight, in front or behind
    const gap = this.me.s - r.s, keep = r.done ? 1 : 1 + (gap > 0 ? Math.min(0.09, gap / 420) : Math.max(-0.05, gap / 800)), k = (r.s / c.length) * r.v.length; let go = r.done ? Math.max(0, Math.sqrt(2 * 2.2 * Math.max(0, c.length + 34 + r.done * 7.5 - r.s))) : r.v[((Math.floor(k) % r.v.length) + r.v.length) % r.v.length] * keep;
    if (r.done) go = Math.min(go, 11);
    // In towards the bend, and a little of their own way of doing it
    let want = clamp(c.bend[c.at(r.s + 6)] * 26, -lim, lim) * 0.8 + Math.sin(r.s * 0.021 + r.e.lap) * 0.45;
    const all = [...this.runners.filter((q) => q !== r).map((q) => ({ s: q.s, off: q.off, v: q.car.speed, L: q.car.size.L, W: q.car.size.W })), ...(this.me.away < 5 ? [{ s: this.me.s, off: this.me.off, v: Math.max(0, this.truck.speed), L: 3.4, W: 1.5 }] : [])];
    // Somebody quicker is right behind: give them a side, all except the bike
    if (r.e.kind !== 'dirtbike' && r.s > 80 && gap < -1 && gap > -11 && this.truck.speed > v + 0.7 && this.me.away < 5) want = (this.me.off > 0 ? -1 : 1) * lim * 0.85;
    let near = 1e9;
    for (const o of all) {
      const ds = o.s - r.s, bump = (L + o.L) / 2, need = (W + o.W) / 2 + 0.3; if (ds < -bump - 0.6 || ds > bump + 3 + v * 1.1) continue;
      const beside = Math.abs(ds) < bump + 0.6;
      if (beside) { // keep to your own side
        const side = Math.sign(r.off - o.off) || 1, edge = o.off + side * need; if (side > 0 ? want < edge : want > edge) want = edge; if (Math.abs(r.off - o.off) < need - 0.25 && ds > 0.02) go = Math.min(go, Math.max(0, o.v - 1.2)); continue;
      }
      if (Math.abs(want - o.off) >= need && Math.abs(r.off - o.off) >= need - 0.15) continue;
      // Something in the way: whichever side there's room, or else wait behind it
      const free = [o.off - need, o.off + need].filter((q) => Math.abs(q) <= lim + 0.12 && !all.some((z) => z !== o && Math.abs(z.off - q) < (W + z.W) / 2 && z.s > r.s - bump - 1 && z.s < o.s + bump + 2)).sort((a, b) => Math.abs(a - r.off) - Math.abs(b - r.off))[0];
      if (free !== undefined && ds < near && go > o.v - 0.5) { want = free; near = ds; }
      if (Math.abs(r.off - o.off) < need - 0.2) go = Math.min(go, o.v + Math.max(-2, (ds - bump - 0.7) * 1.1));
    }
    // Everybody waiting for everybody else: somebody has to go first
    r.stuck = v < 0.6 && !r.done ? r.stuck + dt : 0; if (r.stuck > 1.6) { r.barge = 2.5; r.stuck = 0; } if ((r.barge -= dt) > 0) go = Math.max(go, 2.4);
    r.want = clamp(want, -lim, lim); r.off += clamp((r.want - r.off) * 2.4, -1.7, 1.7) * Math.min(1, v / 4) * dt; r.off = clamp(r.off, -lim - 0.1, lim + 0.1);
    if ((car.dazed -= dt) > 0) go *= 0.55;
    if (v < 0) car.speed = Math.min(0, v + 6 * dt); else car.speed = Math.max(0, v + clamp(go - v, -5.5 * dt, r.e.pull * (r.s < 45 ? 1.75 : 1) * (1 - Math.min(0.85, v / 27)) * dt));
    r.s += car.speed * dt;
    // Knocked over to one side, that's where they carry on from
    const { shunt } = car; shunt.update(dt, car.speed); const over = shunt.side * (1 - Math.exp(-6 * dt)); if (Math.abs(r.off - over) < lim + 0.1) { r.off -= over; shunt.side -= over; }
  }
  /** Everybody who isn't you, for bumping into and for leaving ruts. */
  get cars(): Racer[] { return this.on ? this.runners.map((r) => r.car) : this.parked ? this.runners.map((r) => r.car) : []; }
  /** The next bit of it, for the map and the arrow. */
  get way(): XZ[] { const out: XZ[] = [], from = Math.max(this.me.s, -40); for (let s = from; s < Math.min(from + 330, this.course.length + 5); s += 5) { const p = this.course.spot(s); out.push([p.x, p.z]); } return out; }
  aim(lead: number) { return this.course.spot(Math.min(this.me.s + lead, this.course.length + 20)); }
  get left() { return Math.max(0, this.course.length - this.me.s); }
  /** Where to be put back, if you've come off or turned over. */
  get back() { return this.course.spot(Math.max(-MINE.back, this.me.s - 3)); }
  /** Whoever is about to be run over by one of them, and where they'd be out of the way. */
  clear(p: { x: number; y: number; z: number }) {
    for (const c of this.cars) { const dx = p.x - c.position.x, dz = p.z - c.position.z, along = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), side = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw), wide = c.size.W / 2 + 0.6; if (along < -c.size.L / 2 - 0.4 || along > c.size.L / 2 + 0.5 + c.speed * 1.2 || Math.abs(side) > wide) continue; const k = (side < 0 ? -1 : 1) * (wide + 0.4) - side; return new Vector3(p.x + Math.cos(c.yaw) * k, p.y, p.z - Math.sin(c.yaw) * k); }
    return null;
  }
  /** The loudest of them. */
  passing(at: Vector3) { let near = 0, speed = 0; if (this.on) for (const { car } of this.runners) { const k = (1 / (1 + (car.position.distanceTo(at) / 9) ** 2)) * Math.min(1, 0.4 + car.speed / 14); if (k > near) { near = k; speed = Math.max(4, car.speed); } } return { near, speed, big: 1 }; }

  private ranked() { return 1 + this.runners.filter((r) => r.done || r.s > this.me.s).length; }
  private follow(dt: number, driving: boolean) {
    const c = this.course, p = this.truck.model.group.position, q = c.find(p.x, p.z, this.me.s, 26, 26);
    // Only counts on or near the road, so there's no cutting across a field
    if (q.away < 9) { this.me = q; this.lost = 0; } else { this.me.away = q.away; this.lost += dt; }
    const facing = Math.cos(this.truck.yaw - this.me.yaw); this.wrong = facing < -0.35 && this.truck.speed > 2 ? this.wrong + dt : 0;
    this.afoot = driving ? 0 : this.afoot + dt;
    const say = this.wrong > 1.2 ? 'You\'re going the wrong way' : this.lost > 2.5 ? 'Get back on to the road' : this.afoot > 1 ? 'Get back in to carry on' : ''; if (say && say !== this.warned) this.onNote(say); this.warned = say;
    if (this.lost > 45 || this.afoot > 40) this.quit(); else if (this.phase === 'run' && this.me.s >= c.length) this.home();
  }
  private flag(doing: Doing) { const p = this.course.spot(FLAG.s, FLAG.off), t = this.course.spot(TIMER.s, TIMER.off); this.post('kenta', p.x, p.z, p.yaw - Math.PI / 2, doing); this.post('keeper', t.x, t.z, t.yaw + Math.PI / 2, 'write'); }
  /** The top of whichever step this is, so that feet know. */
  tread(x: number, z: number) {
    const g = this.podium.group; if (!g.visible || Math.abs(z - g.position.z) > Podium.DEEP / 2) return null; const across = g.position.x - x;
    for (const [dx, up] of Podium.STEP) if (Math.abs(across - dx) < Podium.WIDE / 2) return g.position.y + up; return null;
  }
  /** Carry on as you are, but pleased. */
  private hail(id: VillagerId) { const v = this.villager(id); this.post(id, v.position.x, v.position.z, v.heading, 'cheer', v.position.y); }
  private post(id: VillagerId, x: number, z: number, yaw: number, doing: Doing, up = this.ground(x, z)) { this.posted.add(id); this.villager(id).attend({ x, y: up, z, yaw, roll: 0, doing, set: true }); }
  private home() {
    this.phase = 'home'; this.count = READ; this.place = this.ranked(); this.onSound('home'); this.onSound('crowd'); this.tell(`${ORDER[this.place - 1]}`, true); for (const { who } of this.crowd) who.act('cheer');
  }
  private reckon() {
    const { log } = this, first = !this.ran, best = !log.best || this.t < log.best, L = this.course.length;
    const all: { name: string; t: number; you: boolean; who?: VillagerId }[] = [{ name: 'You', t: this.t, you: true }, ...this.runners.map((r) => ({ name: r.e.name, who: r.e.who, t: r.done ? r.time : this.t + READ + (L - r.s) / 11, you: false }))].sort((a, b) => a.t - b.t);
    const place = all.findIndex((q) => q.you) + 1, prize = first ? PRIZES[place - 1] ?? 0 : 0;
    if (best) log.best = Math.round(this.t * 10) / 10; if (first) { log.day = this.state.s.day; log.years++; if (place === 1) log.won = (log.won ?? 0) + 1; log.place = Math.min(log.place ?? FIELD, place); } this.state.s.money += prize;
    this.result = { order: all.map((q) => ({ name: q.name, time: clock(q.t), you: q.you, who: q.who })), place, time: this.t, best, prize, first: first && log.years === 1, won: first && place === 1 && log.won === 1 };
    this.onCut(() => this.gather());
  }
  /** Gone home, or fallen in the sea. */
  quit() { if (!this.on || this.phase === 'podium') return; this.onNote('You\'re out of the race. Mr. Shimizu will let you start again until six'); this.onCut(() => this.clean()); }
  /** Everybody round the steps on the quay, with what they came in lined up behind. */
  private gather() {
    const r = this.result!, { x, z } = STEPS, spot = (dx: number, dz: number) => ({ x: x - dx, y: this.ground(x - dx, z + dz), z: z + dz }), y = spot(0, 0).y; // seen from the road, so right is west
    this.phase = 'podium'; this.count = 0; this.called = 0; this.tell('', false); this.signs.show(false); this.podium.clear(); this.podium.group.position.set(x, y, z); this.podium.group.rotation.y = Math.PI; this.podium.group.visible = true;
    const line = r.order.map((q, i) => { const k = [0, -1, 1, -2, 2, -3, 3][i]; return { q, ...spot(k * 2.9 + 0.2, 4.6) }; });
    for (const { q, ...p } of line) { const car = this.runners.find((n) => n.e.who === q.who)?.car; if (car) { car.speed = 0; car.shunt.clear(); car.pose(0, p.x, p.y + 0.01, p.z, Math.PI, 0, car.kind === 'dirtbike' ? 0.1 : 0, this.eye, false); } }
    const mine = line.find(({ q }) => q.you)!; let aside = 0; this.onPlace({ x: mine.x, y: mine.y, z: mine.z, yaw: Math.PI });
    r.order.forEach((q, i) => {
      let at; if (i < 3) { const [dx, up] = Podium.STEP[i]; at = { ...spot(dx, 0), y: y + up, yaw: Math.PI }; } else { const k = aside++, side = k % 2 ? 1 : -1; const p = spot(side * (2.9 + (k >> 1) * 0.75), -0.7 - (k >> 1) * 0.5); at = { ...p, yaw: Math.PI - side * 0.75 }; }
      if (q.you) this.onStand(at); else { const v = this.villager(q.who!); v.absent = false; this.posted.add(q.who!); v.attend({ ...at, roll: 0, doing: 'idle', set: true }); }
    });
    const t = spot(-2.25, -1.7), k = spot(2.25, -1.7); this.post('keeper', t.x, t.z, Math.PI + 0.9, 'write'); this.post('kenta', k.x, k.z, Math.PI - 0.9, 'cheer');
    this.crowd.slice(0, 8).forEach(({ who }, i) => { const side = i % 2 ? 1 : -1, p = spot(side * (3.6 + (i >> 1) * 0.55), -2.2 - (i >> 1) * 0.85); who.move({ x: p.x, z: p.z, yaw: Math.PI * 2 - side * 1.25 }); who.act('cheer'); });
  }
  /** Get on with it. */
  skip() { if (this.phase === 'show') this.count = Math.max(this.count, SHOW - 0.01); else if (this.phase === 'podium' && this.count < PODIUM) this.count = PODIUM; }
  /** Read the results, and home. */
  finish() { this.onCut(() => { this.clean(); this.onHome(); this.onChange(); }); }
  private name(big: string, small: string, on = true) { const key = on ? big + small : ''; if (key === this.tagged) return; this.tagged = key; this.tag.classList.toggle('on', on); if (!on) return; const el = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text }); this.tag.replaceChildren(el('b', big), el('span', small)); this.tag.classList.remove('up'); void this.tag.offsetWidth; this.tag.classList.add('up'); }

  /** Where the camera goes while you've nothing to steer. It has just been put where it would usually be. */
  frame(camera: PerspectiveCamera) {
    if (!this.filming) return; const wide = clamp((camera.aspect - 0.5) / 1.1, 0, 1), t = this.count;
    if (this.phase === 'podium') {
      const { x, z } = STEPS, y = this.podium.group.position.y, k = smoothstep(0, PODIUM, t), far = lerp(8.6, 6.3, wide) - k * 1.1; A.set(x + lerp(1.7, -0.6, k), y + lerp(2.3, 1.75, k), z - far); B.set(x, y + lerp(1.35, 1.5, wide), z);
      if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.position.copy(A); camera.lookAt(B); camera.updateMatrixWorld(); return;
    }
    const c = this.course, put = (v: Vector3, s: number, off: number, up: number) => { const p = c.spot(s, off, P); return v.set(p.x, p.y + up, p.z); }, home = HOME.copy(camera.position), look = Q0.copy(camera.quaternion), fov = camera.fov;
    if (t < 3.4) { const k = smoothstep(0, 3.4, t); put(A, lerp(27, 3, k), lerp(5, 0.5, k), lerp(13, 4.2, k)); put(B, -6, 0, lerp(2.5, 0.8, k)); }
    else if (t < 10.6) { const k = (t - 3.4) / 7.2; put(A, lerp(3, -18, k), lerp(0.5, 0, k), lerp(4.2, 3.2, Math.min(1, k * 3))); put(B, lerp(-6, -26, k), 0, 0.8); }
    else { // round the side of your own truck, and in behind it
      const k = smoothstep(10.6, SHOW, t), m = this.truck.model.group.position, a = this.truck.yaw - k * Math.PI, r = lerp(6.6, Math.hypot(home.x - m.x, home.z - m.z), k); A.set(m.x + Math.sin(a) * r, m.y + lerp(3.0, home.y - m.y, k) + Math.sin(k * Math.PI) * 2.7, m.z + Math.cos(a) * r); B.set(m.x, m.y + 0.9, m.z);
      if (t < 11.6) { const j = smoothstep(10.6, 11.6, t); A.lerpVectors(put(C, -18, 0, 3.2), A, j); B.lerpVectors(put(C, -26, 0, 0.8), B, j); }
    }
    camera.position.copy(A); camera.quaternion.setFromRotationMatrix(MAT.lookAt(A, B, UP)); const near = smoothstep(SHOW - 1.5, SHOW, t); camera.position.lerp(home, near); camera.quaternion.slerp(look, near);
    camera.fov = lerp(lerp(58, 46, wide), fov, near); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  private clean() { this.name('', '', false); this.podium.clear(); for (const q of this.crowd) if (q.who.who.at !== q.at) q.who.move(q.at); this.phase = 'off'; this.send(false); this.tell('', false); this.onRoads([]); this.signs.show(false); for (const r of this.runners) { r.done = 0; r.car.leave(); this.villager(r.e.who).absent = false; this.villager(r.e.who).goHome(this.weather.hour); } for (const { who } of this.crowd) who.act('idle'); this.draw(); }

  // ---- what's on the screen ------------------------------------------------------------
  private tell(text: string, on: boolean) { this.big.textContent = text; this.big.classList.toggle('on', on); this.big.classList.remove('up'); void this.big.offsetWidth; if (on) this.big.classList.add('up'); }
  private draw() {
    document.body.classList.toggle('racing', this.on); if (!this.on) { if (this.shown) { this.board.replaceChildren(); this.shown = ''; } return; }
    const next = this.runners.filter((r) => !r.done && r.s > this.me.s).sort((a, b) => a.s - b.s)[0], last = this.runners.filter((r) => r.s <= this.me.s).sort((a, b) => b.s - a.s)[0], m = (r: Runner) => Math.max(1, Math.round(Math.abs(r.s - this.me.s)));
    const place = ORDER[this.place - 1], time = `${Math.floor(this.t / 60)}:${String(Math.floor(this.t % 60)).padStart(2, '0')}`, note = this.phase === 'grid' ? 'Wait for the flag' : next ? `${next.e.name}, ${m(next)} m ahead` : last ? `${last.e.name}, ${m(last)} m behind` : '', key = place + time + note; if (key === this.shown) return; this.shown = key;
    const el = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text }); this.board.replaceChildren(el('b', place), el('span', `of ${FIELD}`), el('i', time), el('em', note));
  }

  tasks(): Task[] {
    const title = titleOf('race'); if (this.on) { const p = this.aim(60); return [{ title, detail: `${Math.round(this.left)} metres to go`, ready: false, x: p.x, z: p.z }]; }
    const h = this.weather.hour; if (!this.today || this.ran || h < 9 || h >= SHUTS) return []; const p = this.course.spot(-8);
    return [{ title, detail: h < OPEN ? 'Bring the truck to Minato\'s main street from two o\'clock. Mud tyres help' : 'Stop on Minato\'s main street, or talk to Mr. Shimizu, before six', ready: h >= OPEN, x: p.x, z: p.z }];
  }

  forget() { if (this.on) this.clean(); this.send(false); this.posted.clear(); }
  private send(there: boolean) { this.there = there; if (!there) { for (const id of [...this.posted]) this.villager(id).goHome(this.weather.hour); this.posted.clear(); for (const r of this.runners) r.car.leave(); this.parked = false; } }
  /** Waiting on the quay, with their owners stood in front of them. */
  private wait(at: Vector3) {
    const h = this.weather.hour, here = this.open && h >= OPEN; if (here !== this.there) this.send(here); if (!here) return;
    // Nobody vanishes from in front of you, or in the middle of a sentence
    const put = (id: VillagerId, x: number, z: number, yaw: number, doing: Doing) => { const v = this.villager(id); if (!this.posted.has(id) && !v.talking && (v.indoors || v.position.distanceTo(at) > 25)) this.post(id, x, z, yaw, doing); };
    const t = this.course.spot(TIMER.s, TIMER.off), k = this.course.spot(FLAG.s, FLAG.off); put('keeper', t.x, t.z, t.yaw + Math.PI / 2, 'write'); put('kenta', k.x, k.z, k.yaw - Math.PI / 2, 'lookOut');
    this.runners.forEach((r, i) => { const x = QUAY.x + i * 3, z = QUAY.z; put(r.e.who, x - 0.2, z - 2.7, Math.PI + (i - 2.5) * 0.12, (['idle', 'drink', 'stretch', 'idle', 'lookOut', 'idle', 'idle'] as const)[i]); if (!this.parked) { this.group.add(r.car.group); r.car.speed = 0; r.car.pose(0, x, this.ground(x, z) + 0.01, z, Math.PI, 0, 0, at, false); } else r.car.pose(0.016, x, r.car.position.y, z, Math.PI, 0, 0, at, false); }); this.parked = true;
  }

  update(dt: number, s: { eye: Vector3; at: Vector3; driving: boolean; busy: boolean }) {
    this.eye.copy(s.eye); const { today } = this, h = this.weather.hour; if (this.on && !today && this.phase !== 'home') this.quit(); this.podium.update(dt);
    this.line.visible = today && h >= 8 && h < SHUTS + 1.5; const watch = today && (h < SHUTS || this.on); for (const { who } of this.crowd) who.update(dt, s.eye, this.on ? OPEN : h, watch, this.weather.now.rain, this.ground);
    // It rained in the night, and it isn't going to dry out before two
    if (today && h >= 5 && h < SHUTS) this.weather.mud = Math.max(this.weather.mud, 0.75);
    if (!this.on) { this.wait(s.at); this.draw(); return; }
    this.there = false; const ready = !s.busy;
    if (this.phase === 'show') {
      if (ready) this.count += dt; const t = this.count; if (t > this.beat * 0.62 && t < SHOW) { this.onSound(this.beat % 4 === 3 ? 'rim' : 'drum'); this.beat++; if (this.beat === 1) this.onSound('crowd'); }
      // The names come up as each row goes by
      const from = [2.9, 5.2, 7.2, 9], row = t > 11 ? 4 : from.filter((q) => t >= q).length - 1, who = this.runners.map((r, i) => ({ r, i })).filter(({ i }) => ROW[i] === row);
      if (row < 0) this.name('The mud race', 'Once round the island', t > 0.5); else if (row === 4) this.name('You', 'Grandpa\'s kei truck', t < SHOW - 1); else { const one = who[Math.min(who.length - 1, Math.floor(((t - from[row]) / ((from[row + 1] ?? 11) - from[row])) * who.length))]; if (one) this.name(one.r.e.name, one.r.e.what); }
      for (const r of this.runners) this.stand(r, dt); if (t >= SHOW) { this.phase = 'grid'; this.count = COUNT; this.place = this.ranked(); this.name('', '', false); } this.draw(); return;
    }
    if (this.phase === 'podium') {
      if (!s.busy && this.count < 1e8) this.count += dt; const { order } = this.result!;
      for (const [n, k] of [[1, 2], [2, 1], [3, 0]] as const) if (this.called < n && this.count > CALLS[k]) { this.called = n; const q = order[k]; this.name(`${ORDER[k]}  ${q.name}`, q.time); this.onSound('drum'); this.onSound('crowd'); if (q.who) this.hail(q.who); if (!k) { this.onSound('home'); this.podium.throw(); for (const o of order.slice(3)) if (o.who) this.hail(o.who); } }
      if (this.count >= PODIUM && this.count < 1e8 && !s.busy) { this.count = 1e9; this.name('', '', false); this.onResult(this.result!); }
      return;
    }
    if (this.phase === 'grid') {
      const was = Math.ceil(this.count); if (ready) this.count -= dt; const now = Math.ceil(this.count); if (now !== was && now <= 3 && now > 0) { this.tell(String(now), true); this.onSound('tick'); }
      if (this.count <= 0) { this.phase = 'run'; this.tell('Go!', true); this.onSound('go'); this.onSay(this.villager('kenta'), 'GO GO GO!!'); this.quiet = 1.1; }
      for (const r of this.runners) this.stand(r, dt); this.draw(); return;
    }
    if (this.phase === 'run') { if (ready) this.t += dt; if (this.quiet > 0 && (this.quiet -= dt) <= 0) this.tell('', false); }
    if (!ready) { this.draw(); return; } // the notebook's open, so everybody waits
    let home = this.runners.filter((r) => r.done).length;
    for (const r of this.runners) {
      if ((r.late -= dt) > 0) { this.stand(r, dt); continue; }
      this.think(r, dt); this.stand(r, dt); if (!r.done && r.s >= this.course.length) { r.done = ++home; r.time = this.t + (this.phase === 'home' ? Math.max(0.1, READ - this.count) : 0); }
      const ahead = r.s > this.me.s; if (ahead !== r.ahead) { r.ahead = ahead; const k = ahead ? 'pass' : 'passed'; if (!r.said[k] && this.t > 6 && this.phase === 'run') { r.said[k] = true; this.onSay(r.car, r.e[k]); } }
    }
    this.follow(dt, s.driving); if (!this.on) return;
    if (this.phase === 'run') { this.place = this.ranked(); if (!this.heard && this.left < 90) { this.heard = true; this.onSay(this.villager('kenta'), 'THEY\'RE COMING BACK!!'); for (const { who } of this.crowd) who.act('cheer'); } }
    else if (this.phase === 'home' && (this.count -= dt) <= 0) { this.count = 1e9; this.reckon(); }
    this.draw();
  }
}
const QUAY = { x: 61, z: 133.5 }, STEPS = { x: 69, z: 135.5 }, A = new Vector3(), B = new Vector3(), C = new Vector3(), HOME = new Vector3(), Q0 = new Quaternion(), MAT = new Matrix4(), UP = new Vector3(0, 1, 0), P = { x: 0, y: 0, z: 0, yaw: 0 }, Q = { x: 0, y: 0, z: 0, yaw: 0 };
