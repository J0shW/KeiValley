import { Group, Vector3, type Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { seeded } from '../core/math';
import type { Spots } from '../interaction/Spots';
import type { Passersby, Someone } from '../people/Passersby';
import type { Speaker } from '../people/Bubbles';
import type { Villager } from '../people/Villager';
import type { Truck } from '../vehicle/Truck';
import { buildOven, hotPotato, OVEN } from '../vehicle/oven';
import { TRUCK } from '../vehicle/TruckModel';
import { by, type SiteKind } from '../world/layout';
import type { Lamp } from '../world/Kit';
import type { Road } from '../world/Road';
import type { Terrain } from '../world/Terrain';
import type { State } from './State';

export const ROUND = 'Sweet potato round';
/** Potatoes in a morning's load, and what one goes for. */
const LOAD = 24, PRICE = 120;
/** Metres the song carries: up the street ahead of a rolling truck, but not nearly so far round a parked one. */
const ROLLING = 32, PARKED = 17;
/** m/s. Quicker than this and nobody has their shoes on in time. */
const WALK = 5;
/** How many will come out to one spot, and how far on the next lot are. */
const PATCH = 3, ON = 17;
const FROM = 9.5, UNTIL = 22;
/** Who opens the door, and how far forward of the middle of the plot the front of the house is, as a share of its depth. */
const DOORS: Partial<Record<SiteKind, number>> = {
  house: 0.1, shop: 0.28, cafe: 0.2, hall: 0.2, garage: 0.25, restaurant: 0.3, coop: 0.2, farmhouse: 0.12, school: 0.25, teahouse: 0.2, onsen: 0.2, sawmill: 0.2, boatyard: 0.2, depot: 0.25, konbini: 0.25, upstore: 0.2, grocer: 0.25,
  minka: 0.2, cottage: 0.22, machiya: 0.36, zakkyo: 0.36, townhouse: 0.34, store: 0.34, flats: 0.3,
};
interface Door { id: string; at: Vector3; yaw: number; verge: Vector3; road: Road }
type Stage = 'coming' | 'waiting' | 'eating' | 'home';
interface Customer { who: Someone; door: Door | null; stage: Stage; want: number; side: 1 | -1; /** Still to be walked through before the truck. */ via: Vector3[]; t: number; cross: number }

const CALLS = ['Wait! Yaki-imo!', 'One minute! Shoes!', 'I heard the song!', 'Over here!', 'Don\'t go, don\'t go!'];
const ASKS = ['Can I have that one? The fat one, at the back.', 'Oh, that\'s hot. Ooh. That\'s really hot.', 'My dad used to buy me one of these on the way home from school.', 'Could we have one, and break it in half?', 'My grandmother used to hear that song and run out in her slippers.', 'Is it the sweet yellow kind? It is!', 'Keep the change. You\'re out in the cold.', 'This is the only thing I like about January.'];
const MISSED = ['...Oh. Too fast.', 'Wait! ...Every time.', 'Next time, then.'];

/** An oven in the back, a loudspeaker on the roof, and a street full of people pretending they were going out anyway. */
export class SweetPotato {
  /** The oven is on the truck, hot. */
  aboard = false;
  /** The song is playing. */
  singing = false;
  readonly lamps: Lamp[] = [{ at: new Vector3(), power: 0.7, always: false }];
  private doors: Door[] = [];
  private asked = new Set<string>();
  private queue: Customer[] = [];
  private away = new Group();
  private listen = 0; private serving = 0; private puff = 0; private spoke = 0; private rush = 0; private day = 0;
  private r = seeded(1);
  private said = 0;
  private spot = { x: 1e6, z: 0, n: 0 };
  private rack: { x: number; z: number };
  onSay: (who: Speaker, text: string) => void = () => {};
  onSold: (n: number, yen: number) => void = () => {};
  onOut: (took: number) => void = () => {};
  onVillager: (v: Villager) => void = () => {};
  onSmoke: (at: Vector3) => void = () => {};
  onFit: () => void = () => {};
  onBlocked: () => void = () => {};

  constructor(private state: State, terrain: Terrain, private truck: Truck, private cargo: Cargo, private walkers: Passersby, scene: Scene, spots: Spots, private ground: (x: number, z: number, near?: number) => number) {
    const roads = terrain.roads.filter((r) => r.def.kind !== 'steps');
    terrain.land.sites.forEach((s, k) => {
      const share = DOORS[s.kind]; if (share === undefined || s.empty) return;
      const f = [Math.sin(s.rot), Math.cos(s.rot)], x = s.x + f[0] * s.d * share, z = s.z + f[1] * s.d * share, fx = s.x + f[0] * s.d * 0.5, fz = s.z + f[1] * s.d * 0.5;
      let best: { road: Road; i: number; dist: number } | null = null;
      for (const road of roads) { const n = road.within(fx, fz, 15); if (n && (!best || n.dist - road.half < best.dist)) best = { road, i: n.i, dist: n.dist - road.half }; }
      if (!best) return;
      const { road, i } = best, a = road.side(i, road.half + 0.2), b = road.side(i, -road.half - 0.2);
      this.doors.push({ id: `${k}`, at: new Vector3(x, terrain.siteHeight(s), z), yaw: s.rot, verge: Math.hypot(a.x - fx, a.z - fz) < Math.hypot(b.x - fx, b.z - fz) ? a : b, road });
    });
    // Off the truck, it waits beside the house
    const p = by('home', 7.2, 3.6), oven = buildOven();
    this.rack = p; oven.position.set(p.x, ground(p.x, p.z), p.z); oven.rotation.y = p.yaw + Math.PI; this.away.add(oven); scene.add(this.away);
    spots.add({ x: p.x, z: p.z, r: 2.6, prompt: () => (!this.owned || !this.home || cargo.held ? null : this.aboard ? 'Lift the oven off the truck' : 'Put the oven on the truck'), use: () => {
      if (!this.aboard && !this.clear) { this.onBlocked(); return; }
      this.log.off = this.aboard; this.onFit();
    } });
  }

  get owned() { return this.state.fits('oven') && this.winter; }
  /** A whole street of people standing about in the cold. */
  crowd: () => boolean = () => false;
  /** Set from outside: is it cold enough for any of this? */
  winter = false;
  private get home() { const t = this.truck.model.group.position; return Math.hypot(t.x - this.rack.x, t.z - this.rack.z) < 18; }
  get log() { const s = this.state.s; s.oven ??= { day: s.day, left: LOAD, took: 0, served: [] }; if (s.oven.day !== s.day) s.oven = { day: s.day, left: LOAD, took: 0, served: [], ...(s.oven.off ? { off: true } : {}) }; return s.oven; }
  /** Nothing where the oven goes. */
  get clear() { const v = new Vector3(), z = TRUCK.bed.front - OVEN.half[2] * 2 - 0.02; return !this.truck.bike && !this.cargo.loaded().some((i) => this.truck.toLocal(v.copy(i.body.translation()), v).z + Math.max(i.half.x, i.half.z) > z); }
  /** Should it be on the truck? Called whenever the truck is put together. */
  fit(winter: boolean) {
    this.winter = winter;
    const on = this.owned && !this.log.off;
    this.aboard = on && (this.aboard || this.clear);
    if (on && !this.aboard) this.log.off = true;
    this.away.visible = this.owned && !this.aboard;
    if (!this.aboard) this.quiet();
    return this.aboard;
  }
  get left() { return this.log.left; }
  /** Leave everyone where they are, and start again. */
  reset() { for (const c of this.queue) this.dismiss(c); this.queue = []; this.asked.clear(); this.singing = false; }

  /** Returns why not, if not. */
  toggle(hour: number): string | null {
    if (this.singing) { this.quiet(); return null; }
    if (!this.left) return 'The oven is empty. There will be more in the morning';
    if (hour < FROM || hour > UNTIL) return hour > UNTIL || hour < 5 ? 'It\'s late, and people are asleep' : 'Too early. People come out for them from ten';
    this.singing = true; this.listen = 1;
    return null;
  }
  private quiet() { this.singing = false; }

  tasks(hour: number) {
    if (!this.aboard || !this.left || hour < FROM || hour > UNTIL) return [];
    const at = this.truck.model.group.position, coming = this.queue.filter((c) => c.stage === 'coming' || c.stage === 'waiting').length, fast = Math.abs(this.truck.speed) > WALK;
    const next = this.singing || this.state.s.following === ROUND ? this.next() : null;
    const detail = coming ? (Math.abs(this.truck.speed) > 0.5 ? `Stop! ${coming} ${coming > 1 ? 'people are' : 'person is'} coming` : `Serving. ${this.left} left`) : !this.singing ? `Put the song on. ${this.left} in the oven` : fast ? 'Slow down, to walking pace' : next && next.d > ROLLING || this.spot.n >= PATCH ? 'That\'s everyone here. Carry on up the street' : `Nice and slow. ${this.left} in the oven`;
    return [{ title: ROUND, detail, ready: false, x: next?.x ?? at.x, z: next?.z ?? at.z }];
  }
  private found: { x: number; z: number; d: number } | null = null; private since = 0;
  /** The nearest door that hasn't heard yet. */
  private next() {
    if (this.found && performance.now() - this.since < 700) return this.found;
    const at = this.truck.model.group.position, served = this.log.served; let d = Infinity; this.since = performance.now(); this.found = null;
    for (const q of this.doors) { if (this.asked.has(q.id) || served.includes(q.id)) continue; const far = Math.hypot(q.verge.x - at.x, q.verge.z - at.z); if (far < d) { d = far; this.found = { x: q.verge.x, z: q.verge.z, d: far }; } }
    return this.found;
  }

  /** How many doors in ten open. Better as it gets colder and nearer supper. */
  private hunger(hour: number, cold: number) { return this.crowd() ? 0.97 : Math.min(0.8, 0.36 + (hour > 14.5 ? 0.16 : 0) + (hour > 16.5 ? 0.12 : 0) + cold * 0.1); }

  update(dt: number, s: { driving: boolean; hour: number; cold: number; villagers: Iterable<Villager>; near: boolean }) {
    if (!this.aboard) { if (this.queue.length) this.reset(); return; }
    const t = this.truck, speed = Math.abs(t.speed), at = t.model.group.position;
    if (this.day !== this.state.s.day) { this.day = this.state.s.day; this.asked.clear(); this.r = seeded(this.day * 977 + 5); }
    t.toWorld(new Vector3(OVEN.lantern[0], TRUCK.bed.floor + OVEN.lantern[1], TRUCK.bed.front - OVEN.half[2] + OVEN.lantern[2]), this.lamps[0].at);
    if (s.near && (this.puff -= dt) < 0) { this.puff = this.singing ? 0.16 : 0.3; this.onSmoke(t.toWorld(new Vector3(OVEN.chimney[0], TRUCK.bed.floor + OVEN.chimney[1] + 0.1, TRUCK.bed.front - OVEN.half[2] + OVEN.chimney[2]))); }
    if (this.singing && (!this.left || s.hour > UNTIL || s.hour < 5)) this.quiet();
    this.spoke -= dt; this.rush = speed > WALK ? this.rush + dt : 0;

    if (this.singing && speed < WALK && (this.listen -= dt) < 0) { this.listen = 1 + this.r() * 1.2; this.hear(speed > 0.6 ? ROLLING : PARKED, s.hour, s.cold); }
    if (this.singing && speed < 0.5) for (const v of s.villagers) this.neighbour(v, at);

    for (const c of [...this.queue]) this.tend(c, dt, speed, at);
    // One at a time, and only standing still
    const first = speed < 0.4 ? this.queue.find((c) => c.stage === 'waiting') : undefined;
    this.serving = first ? this.serving + dt : 0;
    if (first && this.serving > 1.6) {
      this.serving = 0;
      if (!this.left) { this.missed(first); return; }
      this.sell(Math.min(first.want, this.left));
      if (first.door) this.log.served.push(first.door.id);
      first.stage = 'eating'; first.t = 3 + this.r() * 3;
      Object.assign(first.who.errand!, { hold: hotPotato, doing: 'drink' });
      if (this.spoke < 0) { this.spoke = 2.6; this.onSay(first.who, ASKS[this.said++ % ASKS.length]); }
    }
  }
  private sell(n: number) {
    const { log } = this, yen = n * PRICE;
    log.left -= n; log.took += yen; this.state.s.money += yen; this.onSold(n, yen);
    if (!log.left) { this.quiet(); this.onOut(log.took); }
  }
  /** People with names don't queue. They just lean in at the window. */
  private neighbour(v: Villager, at: Vector3) {
    const id = `v:${v.def.id}`;
    if (v.indoors || v.talking || !this.left || v.position.distanceTo(at) > 7 || this.log.served.includes(id)) return;
    this.log.served.push(id); this.sell(1); this.onVillager(v);
  }

  /** Somebody within reach of the song makes up their mind. */
  private hear(reach: number, hour: number, cold: number) {
    if (this.queue.filter((c) => c.stage !== 'home').length >= (this.walkers.light ? 4 : 6)) return;
    const at = this.truck.model.group.position, served = this.log.served, want = () => (this.r() < 0.68 ? 1 : this.r() < 0.8 ? 2 : 3);
    if (Math.hypot(at.x - this.spot.x, at.z - this.spot.z) > ON) this.spot = { x: at.x, z: at.z, n: 0 };
    if (this.spot.n >= (this.crowd() ? PATCH * 3 : PATCH)) return;
    const stroller = this.walkers.out.find((p) => !p.errand && !this.asked.has(p.id) && p.position.distanceTo(at) < reach * 0.8);
    if (stroller) {
      this.asked.add(stroller.id);
      if (this.r() < this.hunger(hour, cold)) { this.join(stroller, null, [], want()); return; }
    }
    let near: Door | null = null, d = reach;
    for (const q of this.doors) { if (this.asked.has(q.id) || served.includes(q.id)) continue; const far = Math.hypot(q.verge.x - at.x, q.verge.z - at.z); if (far < d) { d = far; near = q; } }
    if (!near) return;
    this.asked.add(near.id);
    if (this.r() > this.hunger(hour, cold)) return;
    const start = near.at.clone(); start.y = this.ground(start.x, start.z, start.y + 0.3);
    const who = this.walkers.callOut(start, near.yaw, { to: near.verge, pace: 1.6, face: null, doing: 'idle', hold: null }, near.road, hour, this.r());
    if (who) this.join(who, near, [near.verge], want());
  }
  private join(who: Someone, door: Door | null, via: Vector3[], want: number) {
    this.spot.n++;
    const side = this.truck.toLocal(new Vector3().copy(via[0] ?? who.position)).x < 0 ? -1 : 1;
    who.errand ??= { to: who.position.clone(), pace: 1.6, face: null, doing: 'idle', hold: null };
    this.queue.push({ who, door, stage: 'coming', want, side, via: [...via], t: 0, cross: 0 });
    if (this.spoke < 0) { this.spoke = 3; this.onSay(who, CALLS[this.said++ % CALLS.length]); }
  }

  private tend(c: Customer, dt: number, speed: number, at: Vector3) {
    const e = c.who.errand;
    if (!c.who.on || !e) { this.queue.splice(this.queue.indexOf(c), 1); return; }
    const p = c.who.position, gap = Math.hypot(p.x - at.x, p.z - at.z);
    c.t += c.stage === 'eating' ? -dt : dt;
    if (c.stage === 'coming' || c.stage === 'waiting') {
      if (gap > 48 || this.rush > 2.2 || !this.truck.model.group.visible || c.t > 50) { this.missed(c); return; }
      if (c.via.length) {
        e.to = c.via[0]; e.pace = 1.9;
        if (Math.hypot(p.x - e.to.x, p.z - e.to.z) < 0.5) c.via.shift();
        return;
      }
      // A line down the near side, starting by the oven
      const place = this.queue.filter((o) => o.side === c.side && (o.stage === 'coming' || o.stage === 'waiting' || o.stage === 'eating')).indexOf(c);
      const me = this.truck.toLocal(new Vector3(p.x, at.y + 0.2, p.z)), z = -0.1 - place * 0.66;
      if (c.stage === 'coming' && Math.abs(me.x) > 0.95) c.side = me.x < 0 ? -1 : 1;
      const slot = this.truck.toWorld(new Vector3(c.side * 1.28, 0.2, z)), off = Math.hypot(p.x - slot.x, p.z - slot.z);
      // Round the end of the truck, not through it
      const round = Math.abs(me.x) < 0.95 && Math.abs(me.z) < 3.4 && off > 0.4;
      e.to = round ? this.truck.toWorld(new Vector3(c.side * 1.45, 0.2, me.z)) : slot; e.face = at; e.pace = Math.min(3, (gap > 9 ? 2.1 : 1.6) + speed * 0.7); e.doing = off < 0.3 ? 'idle' : 'wave';
      c.stage = off < 0.3 ? 'waiting' : 'coming';
      return;
    }
    if (c.stage === 'eating' && (c.t < 0 || speed > 0.8)) {
      if (!c.door) { c.who.resume(hotPotato); this.queue.splice(this.queue.indexOf(c), 1); return; }
      this.goHome(c);
    }
    if (c.stage === 'home') {
      e.to = c.via[0] ?? p;
      if (Math.hypot(p.x - e.to.x, p.z - e.to.z) < 0.5) c.via.shift();
      if (!c.via.length || c.t > 60) this.dismiss(c);
    }
  }
  private goHome(c: Customer) { c.stage = 'home'; c.t = 0; c.via = [c.door!.verge, c.door!.at]; Object.assign(c.who.errand!, { face: null, doing: 'idle', pace: 1.25 }); }
  private missed(c: Customer) {
    this.serving = 0;
    if (this.spoke < 1 && this.rush) { this.spoke = 3; this.onSay(c.who, MISSED[this.said++ % MISSED.length]); }
    if (c.door) this.goHome(c); else this.dismiss(c);
  }
  private dismiss(c: Customer) {
    const k = this.queue.indexOf(c); if (k >= 0) this.queue.splice(k, 1);
    if (!c.who.on) return;
    if (c.door) c.who.leave(); else c.who.resume();
  }
}
