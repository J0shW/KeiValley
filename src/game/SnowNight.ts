import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, Euler, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp } from '../core/math';
import { RAPIER, yielding, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Speaker } from '../people/Bubbles';
import { CROWD } from '../people/crowd';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import type { Task } from '../story/Story';
import { Pack } from '../ui/Pack';
import type { Truck } from '../vehicle/Truck';
import type { Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import { by } from '../world/layout';
import { season } from '../world/Season';
import type { Terrain } from '../world/Terrain';
import type { Weather } from '../world/Weather';
import { dayOf, DUSK, falls, titleOf } from './events';
import { PLACE } from './places';
import type { State } from './State';
import { Resident } from './Town';

/** Down both sides of the old street, this far apart, just behind the gutter boards. */
const APART = 5, OUT = 0.9, PAVED = 0.035, SEEN = 190;
/** Every third one has been left for whoever turns up. */
const yours = (i: number) => i % 3 === 1;
const PATS = 3, HALF = [0.14, 0.125, 0.11], SWEEP = [0.95, 0.85, 0.76];
const REACH = 2.3, UNTIL = 24;
const MADE = ['It slumps over to one side. Try again', 'It leans a bit, but it\'ll hold a candle', 'Good and solid', 'Not a crack in it'];
const KID = ['I made that one! And that one!', 'It isn\'t a race. But I\'m winning.', 'Do that one! No, wait, I want to do that one!', 'You missed one! ...Oh, no, you didn\'t.'];
const CROWDED = ['Oh, look.', 'I cry every year. I\'ve brought two handkerchiefs this time.', 'I always do it with a proper bucket. My daughter uses a flowerpot.', 'It\'s so quiet. You can hear the candles.'];
export type For = 'grandpa' | 'folks' | 'next';

/**
 * One night each winter Okuyama puts its street lamps out. By day there are buckets, and bare patches
 * along the kerb; after dark you walk a flame down the street, and a small boy does the other side.
 */
export class SnowNight {
  private group = new Group(); private at: { p: Vector3; yaw: number; side: number }[] = []; private solid: RAPIER.Collider[] = [];
  private snow: InstancedMesh; private door: InstancedMesh; private heap: InstancedMesh; private pail: InstancedMesh;
  private glow: number[] = []; private on = new Set<number>(); private lamps: Lamp[] = []; private late = 0;
  private folk: Resident[]; private sugi: Resident; private last: { p: Vector3; yaw: number };
  private kid: { model: CharacterModel; p: Vector3; yaw: number; rest: number; to: number };
  private pack = new Pack(); private making: { i: number; t: number; pats: boolean[]; lift: number; bucket: Group; from: { x: number; z: number; yaw: number } } | null = null;
  private walk: { gust: boolean; over: number; said: number; asked: boolean } | null = null;
  private flame = lightOnAStick(); readonly carried: Lamp = { at: new Vector3(), power: 0.55, always: true };
  private gates = new Group(); private ends: { x: number; z: number; r: number }[] = [];
  /** Closed to everybody but you, while there are people all over it. */
  get blocked() { return this.shutting ? this.ends : []; }
  private get shutting() { const h = this.weather.hour; return this.today && h >= 16 && h < 23; }
  private stale = true; private spoke = 0; private day = 0;
  onStay: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onUp: (to: { x: number; z: number; yaw: number }) => void = () => {};
  onSound: (what: 'pat' | 'soft' | 'lift' | 'light' | 'wind' | 'dark' | 'all') => void = () => {};
  onNote: (text: string) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onTalk: (lines: string[], choices?: { label: string; act: () => void }[]) => void = () => {};
  /** Every one of them is lit, and the street has gone dark to look. */
  onLast: () => void = () => {};
  onChange: () => void = () => {};

  constructor(private state: State, scene: Scene, physics: Physics, spots: Spots, private lights: Lamps, terrain: Terrain, private weather: Weather, private truck: Truck, private you: CharacterModel, private ground: (x: number, z: number, near?: number) => number, private shut: () => boolean) {
    const road = terrain.road('pass'), a = road.nearest(866, -2534).i, b = road.nearest(971, -2558.5).i, shop = PLACE.upstore.drop;
    for (let i = a; i <= b; i += APART) for (const side of [1, -1]) {
      const p = road.side(i, side * (road.half + OUT)), d = road.dir(i);
      if (Math.hypot(p.x - shop.x, p.z - shop.z) < 9.5) continue; // people have to get in and out of the shop
      p.y = terrain.heightAt(p.x, p.z) + PAVED; this.at.push({ p, yaw: Math.atan2(d.z * side, -d.x * side), side });
    }
    const n = this.at.length, white = snowy();
    this.snow = new InstancedMesh(dome(), white, n + 1); this.snow.geometry.setAttribute('lit', new InstancedBufferAttribute(new Float32Array(n + 1), 1));
    this.door = new InstancedMesh(arch(), new MeshBasicMaterial({ color: '#ffffff' }), n + 1);
    this.heap = new InstancedMesh(new SphereGeometry(0.42, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 0.8), white, n);
    this.pail = new InstancedMesh(bucket(), new MeshStandardMaterial({ color: '#c8402f', roughness: 0.45 }), n);
    for (const m of [this.snow, this.heap, this.pail]) m.castShadow = m.receiveShadow = true;
    for (const m of [this.snow, this.door, this.heap, this.pail]) { m.frustumCulled = false; this.group.add(m); }
    this.glow = Array(n + 1).fill(0);
    const l = by('upstore', 6.6, 6.3); this.last = { p: new Vector3(l.x, ground(l.x, l.z), l.z), yaw: l.yaw };
    this.solid = this.at.map(({ p }) => { const c = physics.world.createCollider(yielding(RAPIER.ColliderDesc.cylinder(0.22, 0.2)).setTranslation(p.x, p.y + 0.22, p.z)); c.setEnabled(false); return c; });
    // Trestles at both ends of the street, far enough apart for one small truck
    const beam = new MeshStandardMaterial({ map: stripes(), roughness: 0.7 }), legs = new MeshStandardMaterial({ color: '#8a6a45', roughness: 0.85 });
    for (const i of [a - 7, b + 5]) { const c = road.at(i), d = road.dir(i), yaw = Math.atan2(d.x, d.z); this.ends.push({ x: c.x, z: c.z, r: 1.2 }); for (const k of [-1, 1]) { const p = road.side(i, k * (road.half - 0.5)), g = new Group(), y = terrain.heightAt(p.x, p.z), m = new Mesh(new BoxGeometry(1.5, 0.2, 0.05).translate(0, 0.78, 0), beam), l = new Mesh(mergeGeometries([-0.6, 0.6].flatMap((x) => [-0.22, 0.22].map((t) => new CylinderGeometry(0.025, 0.025, 0.92, 7).rotateX(t).translate(x, 0.44, t * 0.9))))!, legs); m.castShadow = l.castShadow = true; g.add(m, l); g.position.set(p.x, y, p.z); g.rotation.y = yaw + k * 0.12; this.gates.add(g); } }
    this.gates.visible = false; this.group.add(this.gates); this.group.visible = false; scene.add(this.group);

    const some = (body: string, x: number, z: number, yaw: number, doing: Doing[], hours: [number, number][] = [[16.5, 23.5]]) => new Resident({ body, name: '', at: { x, z, yaw }, hours, doing, says: [] }, physics, this.group);
    const s = by('upstore', 5.1, 6.9, 0.35); this.sugi = some('p-gran', s.x, s.z, s.yaw, ['idle', 'lookOut'], [[9, 23.5]]);
    // Behind the lanterns, looking across at each other
    this.folk = ([[8, 1, 'p-gramps', 'idle'], [22, -1, 'p-mother', 'idle'], [37, 1, 'p-builder', 'drink'], [44, -1, 'p-clerk', 'lookOut'], [82, 1, 'p-tourist', 'lookOut'], [93, -1, 'p-fisher', 'drink'], [102, 1, 'p-beanie', 'idle']] as [number, number, string, Doing][]).map(([k, side, body, doing]) => { const i = Math.min(b, a + k), p = road.side(i, side * (road.half + 0.95)), d = road.dir(i); return some(body, p.x, p.z, Math.atan2(d.z * side, -d.x * side), [doing, 'idle']); });
    const kid = new CharacterModel('p-child', CROWD['p-child'].look), k = by('upstore', 6.2, 7.6, 0.2); kid.lead = true; kid.hold(lightOnAStick(0.8));
    this.kid = { model: kid, p: new Vector3(k.x, 0, k.z), yaw: k.yaw, rest: 0, to: -1 }; this.home = { x: k.x, z: k.z, yaw: k.yaw };

    this.at.forEach(({ p }, i) => spots.add({ x: p.x, z: p.z, r: 1.5, prompt: () => (!this.group.visible || !this.today || this.done || this.has(i) || this.making || this.walk ? null : 'Make a snow lantern'), use: () => this.begin(i) }));
    spots.add({ x: s.x, z: s.z, r: 2, prompt: () => (this.sugi.indoors || this.making ? null : this.dark && !this.done && !this.walk ? 'Ask Mrs. Sugi for a light' : 'Talk to Mrs. Sugi'), use: () => this.talk() });
  }
  private home: { x: number; z: number; yaw: number };

  private get log() { const s = this.state.s, day = dayOf('snow', this.state); if (s.snow?.day !== day) s.snow = { day, made: {}, years: s.snow?.years ?? 0, ...(s.snow?.who ? { who: s.snow.who } : {}) }; return s.snow!; }
  /** The candles have come. */
  candles() { if (season.is('winter')) { this.log.candles = true; this.stale = true; } }
  get today() { return falls('snow', this.state) && !this.shut(); }
  get dark() { const h = this.weather.hour; return h >= DUSK && h < UNTIL; }
  get done() { return !!this.log.lit; }
  /** Packing a bucket: nothing else for a moment. */
  get busy() { return !!this.making; }
  get prompt() { const m = this.making; return m && !m.lift ? `Pat it down (${m.pats.length + 1} of ${PATS})` : null; }
  /** Walking the flame along. */
  get carrying() { return !!this.walk && !this.walk.over; }
  /** Everybody is out on the street. */
  get crowd() { const h = this.weather.hour; return this.today && h >= 16.5 && h < 23; }
  private has(i: number) { const q = this.log.made[i]; return q === undefined ? !yours(i) : q > 0; }
  /** Is there a candle for it? Whatever you made always gets one. */
  private wick(i: number) { return this.has(i) && (!!this.log.candles || yours(i) || i % 2 === 0); }
  private get wicks() { return this.at.flatMap((_, i) => (this.wick(i) ? [i] : [])); }
  private get bare() { return this.at.reduce((k, _, i) => k + (this.has(i) ? 0 : 1), 0); }

  // ---- by day ------------------------------------------------------------------------
  private begin(i: number) {
    const { p, yaw } = this.at[i], b = new Group(), m = new Mesh(this.pail.geometry, this.pail.material); m.castShadow = true; b.add(m);
    b.position.copy(p); b.rotation.y = yaw; this.group.add(b);
    // Kneeling in the road would be asking for trouble, but nobody comes up here in a hurry
    const f = { x: p.x + Math.sin(yaw) * 0.62, z: p.z + Math.cos(yaw) * 0.62, yaw: yaw + Math.PI };
    this.making = { i, t: 0, pats: [], lift: 0, bucket: b, from: f }; this.stale = true;
    this.onStay({ ...f, y: this.ground(f.x, f.z, p.y + 0.3) }); this.pack.show(true); this.onSound('soft');
  }
  private get mark() { const m = this.making!, k = Math.min(PATS - 1, m.pats.length), u = (m.t / SWEEP[k]) % 2; return u < 1 ? u : 2 - u; }
  pat() {
    const m = this.making; if (!m || m.lift || m.t < 0.12) return;
    const good = Math.abs(this.mark - 0.5) < HALF[m.pats.length]; m.pats.push(good); m.t = 0; this.onSound(good ? 'pat' : 'soft');
    if (m.pats.length === PATS) m.lift = 0.001;
  }
  stop() { const m = this.making; if (!m) return; this.clear(); this.onUp(m.from); }
  private clear() { this.making?.bucket.removeFromParent(); this.making = null; this.pack.show(false); this.stale = true; }
  private tend(dt: number) {
    const m = this.making!; m.t += dt;
    this.you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: 'lean' });
    this.pack.draw(m.lift ? 0.5 : this.mark, HALF[Math.min(PATS - 1, m.pats.length)], m.pats);
    const base = this.at[m.i].p.y;
    m.bucket.position.y = base + (m.lift ? 0 : -0.03 * Math.max(0, 1 - m.t * 6) * (m.pats.length ? 1 : 0));
    if (!m.lift) return;
    const q = m.pats.filter(Boolean).length, was = m.lift; m.lift += dt;
    if (was < 0.3 && m.lift >= 0.3) { this.onSound('lift'); if (q) { this.log.made[m.i] = q; this.stale = true; } }
    m.bucket.position.y = base + clamp((m.lift - 0.3) / 0.7, 0, 1) ** 1.4 * 0.75; m.bucket.rotation.z = clamp((m.lift - 0.6) / 0.6, 0, 1) * 0.5;
    if (m.lift < 1.35) return;
    const left = this.bare; this.onNote(q && !left ? `${MADE[q]}. That's the last of them` : q ? `${MADE[q]}. ${left} more to make` : MADE[0]);
    this.stop(); this.onChange();
  }

  // ---- after dark --------------------------------------------------------------------
  private talk() {
    const { log } = this, n = this.bare, first = !log.years;
    if (this.done && this.dark && this.today && !log.last) { this.onLast(); return; }
    if (this.done) { this.onTalk([log.lit && this.dark ? 'We don\'t talk for the first minute. We just look.' : 'It went well, didn\'t it? They\'ll last until the thaw. I\'ll look at them from my window until then.']); return; }
    if (!this.today) { this.onTalk(['That\'s it for this year. Mind the wet patches.']); return; }
    if (!this.dark) {
      const again = log.who === 'grandpa' ? ['You came back. I\'ve kept you the good bucket. Last year\'s last lantern was for your grandfather, and I wrote and told him.'] : ['You came back. I\'ve kept you the good bucket.'];
      this.onTalk([...(first ? ['You\'re the one with the little truck, aren\'t you? I\'m Mrs. Sugi. Tonight we turn off the street lamps and light the whole street with snow lanterns. We\'re short of hands.'] : again), n ? `There ${n === 1 ? 'is one bare patch' : `are ${n} bare patches`} along the street, with a bucket at each. Fill it with snow, pat it down hard, and turn it over. The children have done the rest.` : 'You\'ve filled the whole street. Come and find me when it gets dark, and I\'ll give you a light.', log.candles ? 'The candles came, so there\'s one for every lantern. We haven\'t managed that since the ferry stopped.' : 'We\'re short of candles. Mrs. Hayashi has two boxes at the shop on the island, if anybody were coming this way. If not, we\'ll light every other one.']); return;
    }
    if (this.walk) { this.onTalk([`${this.wicks.length - this.on.size} to go. Do not run. ...Well, he is running.`]); return; }
    this.onTalk(['Here you are. Keep it out of the wind. Go down one side and up the other, and light each one as you pass.', 'Sota\'s going to help. He\'ll try to race you. Don\'t let him.'], [{ label: 'Take the light', act: () => this.take() }, { label: 'In a minute', act: () => {} }]);
  }
  private take() { this.walk = { gust: false, over: 0, said: 4, asked: false }; this.on.clear(); this.you.hold(this.flame); this.stale = true; this.onSound('light'); }
  private light(i: number) { this.on.add(i); this.late = 0.35; this.onSound('light'); }
  private lead(dt: number, me: Vector3 | null) {
    const w = this.walk!, all = this.wicks, left = all.filter((i) => !this.on.has(i));
    if (w.over) {
      const was = w.over; w.over += dt;
      if (was < 1.4 && w.over >= 1.4) { this.onSound('dark'); this.hush(true); this.weather.set('rain', false, 260); }
      if (was < 3 && w.over >= 3) { this.onSound('all'); for (const [k, r] of this.folk.entries()) if (k % 3 === 0) this.onSay(r, CROWDED[(k + this.state.s.day) % CROWDED.length]); }
      if (w.over > 5.5 && !w.asked && me) { w.asked = true; this.onLast(); }
      return;
    }
    if (me) for (const i of left) if (Math.hypot(this.at[i].p.x - me.x, this.at[i].p.z - me.z) < REACH) this.light(i);
    // The one time it's always windy is this one
    if (!w.gust && this.on.size > all.length * 0.55 && me) {
      w.gust = true; const out = [...this.on].filter((i) => { const d = this.at[i].p.distanceTo(me); return d > 3 && d < 30; }).sort((a, b) => this.at[a].p.distanceTo(me) - this.at[b].p.distanceTo(me)).slice(0, 5);
      for (const i of out) this.on.delete(i); this.late = 0.35; if (out.length) { this.onSound('wind'); this.onSay(this.kidTalks, 'The wind got some! Go back, go back!'); this.onNote(`A gust. ${out.length} have gone out behind you`); }
    }
    if ((w.said -= dt) < 0) { w.said = 13 + Math.random() * 8; this.onSay(this.kidTalks, KID[Math.floor(Math.random() * KID.length)]); }
    if (!all.some((i) => !this.on.has(i))) { w.over = 0.001; this.you.hold(null); this.log.lit = true; this.log.years = (this.log.years ?? 0) + 1; this.late = 0.01; this.onChange(); }
  }
  private kidTalks: Speaker = null as unknown as Speaker;
  private run(dt: number, me: Vector3 | null, eye: Vector3) {
    const k = this.kid, g = k.model.group, out = this.crowd || (this.today && this.weather.hour >= 12 && this.weather.hour < 16.5), near = out && k.p.distanceTo(eye) < 80;
    if (near !== !!g.parent) { if (near) { void k.model.sketch(); void k.model.refine(); this.group.add(g); } else g.removeFromParent(); }
    let speed = 0;
    if (this.carrying && me) {
      const mine = Math.sign(this.sideOf(me)) || 1;
      if (k.to < 0 || this.on.has(k.to)) {
        k.to = -1; let best = Infinity;
        for (const i of this.wicks) { if (this.on.has(i)) continue; const q = this.at[i], d = q.p.distanceTo(k.p) + (q.side === mine ? 14 : 0) + (q.p.distanceTo(me) < 4 ? 30 : 0); if (d < best) { best = d; k.to = i; } }
      }
      if ((k.rest -= dt) < 0 && k.to >= 0) { const q = this.at[k.to]; if (this.step(q.p.x + Math.sin(q.yaw) * 0.6, q.p.z + Math.cos(q.yaw) * 0.6, dt, 2.5)) { this.light(k.to); k.rest = 0.55; k.yaw = q.yaw + Math.PI; } else speed = 2.5; }
    } else if (!this.walk && Math.hypot(this.home.x - k.p.x, this.home.z - k.p.z) > 0.1) { if (near) { if (!this.step(this.home.x, this.home.z, dt, 1.8)) speed = 1.8; } else k.p.set(this.home.x, 0, this.home.z); } else if (!this.walk) k.yaw = this.home.yaw;
    if (!near) return;
    k.p.y = this.ground(k.p.x, k.p.z, k.p.y || undefined); g.position.copy(k.p); g.rotation.y += Math.atan2(Math.sin(k.yaw - g.rotation.y), Math.cos(k.yaw - g.rotation.y)) * damp(12, dt);
    k.model.detail(k.p.distanceTo(eye) < 28 ? 0 : 20);
    k.model.update(dt, { speed, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: this.walk?.over ? 'cheer' : 'idle' });
  }
  private step(x: number, z: number, dt: number, pace: number) {
    const k = this.kid, dx = x - k.p.x, dz = z - k.p.z, d = Math.hypot(dx, dz); if (d < 0.08) return true;
    const s = Math.min(d, pace * dt); k.yaw = Math.atan2(dx, dz); k.p.x += (dx / d) * s; k.p.z += (dz / d) * s; return false;
  }
  private sideOf(v: Vector3) { let best = this.at[0], d = Infinity; for (const q of this.at) { const e = q.p.distanceToSquared(v); if (e < d) { d = e; best = q; } } return best.side; }
  /** The last one of all, by the shop, for somebody who isn't there. */
  finish(who: For) { this.log.who = who; this.log.last = true; this.late = 0.01; this.onSound('light'); this.onChange(); }

  private hushed = false;
  private hush(on: boolean) { if (this.hushed === on) return; this.hushed = on; const m = this.at[Math.floor(this.at.length / 2)].p; this.lights.hush = on ? { x: m.x, z: m.z, r: 78 } : null; }

  tasks(): Task[] {
    const h = this.weather.hour; if (!this.today || this.done || h < 8 || h >= UNTIL) return [];
    const { p } = this.last, n = this.bare, all = this.wicks.length;
    if (this.carrying) { const near = this.wicks.filter((i) => !this.on.has(i)), q = near.length ? near.reduce((a, b) => (this.at[a].p.distanceToSquared(this.you.group.position) < this.at[b].p.distanceToSquared(this.you.group.position) ? a : b)) : 0; return [{ title: titleOf('snow'), detail: `Walk the flame down the street. ${this.on.size} of ${all} lit`, ready: true, x: this.at[q].p.x, z: this.at[q].p.z }]; }
    return [{ title: titleOf('snow'), detail: this.dark ? 'Ask Mrs. Sugi for a light, outside the Okuyama store' : n ? `Okuyama. ${n === 1 ? 'One bare patch' : `${n} bare patches`} along the street, and it gets dark at half past six` : 'Every lantern is made. Back here at half past six', ready: this.dark, x: p.x, z: p.z }];
  }

  forget() { if (this.making) this.clear(); if (this.walk) { this.walk = null; this.you.hold(null); } this.on.clear(); this.stale = true; this.day = 0; this.hush(false); }

  update(dt: number, s: { eye: Vector3; me: Vector3 | null; driving: boolean; busy: boolean }) {
    this.kidTalks ??= { position: this.kid.p, tall: 1.25 } as Speaker;
    const mid = this.at[Math.floor(this.at.length / 2)].p, up = season.is('winter') && season.day >= 3, near = up && Math.hypot(mid.x - s.eye.x, mid.z - s.eye.z) < SEEN;
    if (this.day !== this.state.s.day) { if (this.day && this.walk) this.forget(); this.day = this.state.s.day; this.stale = true; }
    if (near !== this.group.visible) { this.group.visible = near; this.stale = true; if (!near) for (const c of this.solid) c.setEnabled(false); }
    if (this.today && !this.done && this.weather.hour >= 16 && this.weather.hour < UNTIL && this.weather.kind !== 'fair') this.weather.set('fair', false, 300);
    // Home time: the street lamps come back, and what's left burns down
    const showing = this.done && this.today && this.dark;
    if (this.hushed && !showing) this.hush(false); else if (showing && !this.walk && near) this.hush(true);
    if (this.walk?.over && !showing) this.walk = null;
    if (this.walk && !this.walk.over && !this.dark) { this.walk = null; this.you.hold(null); this.on.clear(); this.onNote('It\'s very late. Mrs. Sugi takes the light in'); this.late = 0.01; }
    if (!near) { if (this.lamps.length) { this.lights.remove(this.lamps); this.lamps = []; } for (const r of [this.sugi, ...this.folk]) r.update(dt, s.eye, this.weather.hour, false, 0, this.ground); this.run(dt, null, s.eye); return; }
    if (this.making && !s.busy) this.tend(dt);
    if (this.walk && !s.busy) this.lead(dt, s.driving ? null : s.me);
    if (this.walk && !this.walk.over) { this.flame.visible = !s.driving; if (s.me) this.carried.at.set(s.me.x + Math.sin(this.you.group.rotation.y) * 0.3, s.me.y + 1, s.me.z + Math.cos(this.you.group.rotation.y) * 0.3); }
    for (const r of [this.sugi, ...this.folk]) r.update(dt, s.eye, this.weather.hour, this.today, 0, this.ground);
    if (this.walk?.over) for (const r of this.folk) if (r.who.doing.length > 1) r.who.doing.splice(0, 9, 'lookOut');
    this.run(dt, s.me, s.eye);
    if ((this.spoke -= dt) < 0) { this.spoke = 0.25; this.squash(); }
    if (this.stale) this.lay();
    this.gates.visible = this.shutting; this.shine(dt, showing);
  }
  /** Somebody parked on one. */
  private squash() {
    if (!this.today || this.done || Math.abs(this.truck.speed) < 0.2) return;
    const t = this.truck.model.group.position; if (Math.hypot(t.x - this.at[0].p.x, t.z - this.at[0].p.z) > 130) return;
    this.at.forEach(({ p }, i) => { if (!this.has(i) || p.distanceTo(t) > 2.6) return; const q = this.truck.toLocal(V.set(p.x, t.y + 0.2, p.z)); if (Math.abs(q.x) > 0.85 || Math.abs(q.z) > 1.8) return; this.log.made[i] = -1; this.on.delete(i); this.stale = true; this.late = 0.01; this.onSound('soft'); this.onNote('That was a snow lantern. You could make it again, with a bucket'); });
  }

  /** Put everything where it goes. */
  private lay() {
    this.stale = false; const over = !this.today || this.done, last = this.at.length;
    this.at.forEach(({ p, yaw }, i) => {
      const has = this.has(i), q = Math.max(0, this.log.made[i] ?? 3), r = rough(i), busy = this.making?.i === i, lean = q === 1 ? 0.14 : q === 2 ? 0.05 : 0.015;
      const size = has ? 0.94 + r * 0.12 : 0; E.set(lean * (r - 0.3), yaw + (r - 0.5) * 0.24, lean * (r > 0.5 ? 1 : -1)); Q.setFromEuler(E);
      const m = M.compose(p, Q, S.set(size, size * (q === 1 ? 0.88 : 1), size)); this.snow.setMatrixAt(i, m); this.door.setMatrixAt(i, m);
      Q.setFromEuler(E.set(0, yaw + r, 0)); const bare = !has && !over ? 1 : 0;
      this.heap.setMatrixAt(i, M.compose(V.set(p.x, p.y - 0.01, p.z), Q, S.setScalar(bare && !busy ? 1 : bare * 0.8)));
      Q.setFromEuler(E.set(Math.PI, yaw + r * 4, 0.1)); this.pail.setMatrixAt(i, M.compose(V.set(p.x - Math.sin(yaw) * 0.1 + Math.cos(yaw) * 0.42, p.y + 0.4, p.z - Math.cos(yaw) * 0.1 - Math.sin(yaw) * 0.42), Q, S.setScalar(bare && !busy ? 1 : 0)));
      this.solid[i].setEnabled(has && this.group.visible);
    });
    const m = M.compose(this.last.p, Q.setFromEuler(E.set(0, this.last.yaw, 0)), S.setScalar(1.45)); this.snow.setMatrixAt(last, m); this.door.setMatrixAt(last, m);
    for (const k of [this.snow, this.door, this.heap, this.pail]) k.instanceMatrix.needsUpdate = true;
  }
  private shine(dt: number, showing: boolean) {
    const lit = this.snow.geometry.getAttribute('lit') as InstancedBufferAttribute, t = performance.now() / 1000, want = (i: number) => (i === this.at.length ? showing && !!this.log.last : showing ? this.wick(i) : this.on.has(i));
    for (let i = 0; i <= this.at.length; i++) {
      this.glow[i] = lerp(this.glow[i], want(i) ? 1 : 0, damp(want(i) ? 2.6 : 5, dt)); const g = this.glow[i], f = g * (0.9 + 0.07 * Math.sin(t * 7.3 + i * 5.1) + 0.05 * Math.sin(t * 12.7 + i * 2.3));
      lit.setX(i, f); this.door.setColorAt(i, C.copy(COLD).lerp(HOT, f));
    }
    lit.needsUpdate = true; this.door.instanceColor!.needsUpdate = true;
    // Their light on the snow. Made again only now and then, since it's all one picture
    if (this.showed !== showing) { this.showed = showing; this.late = 0.01; }
    if (this.late > 0 && (this.late -= dt) <= 0) {
      this.lights.remove(this.lamps);
      this.lamps = [...this.at.map((q) => q), { p: this.last.p, yaw: this.last.yaw, side: 0 }].flatMap(({ p, yaw }, i) => (want(i) ? [{ at: new Vector3(p.x + Math.sin(yaw) * 0.23, p.y + 0.22, p.z + Math.cos(yaw) * 0.23), power: i === this.at.length ? 0.6 : 0.36, always: true, up: 1 } as Lamp] : []));
      this.lights.add(this.lamps);
    }
  }
  private showed = false;
}

const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), S = new Vector3(), V = new Vector3(), C = new Color(), COLD = new Color('#26334d'), HOT = new Color(3.2, 1.75, 0.62);
const rough = (i: number) => { const x = Math.sin(i * 91.7 + 3.1) * 4375.5; return x - Math.floor(x); };

const H = 0.44, wide = (y: number) => lerp(0.215, 0.165, clamp(y / H, 0, 1));
/** What comes out of a bucket: straight sides, a flat top with the edge gone soft. */
function dome() {
  const line = [[0.235, 0], [0.216, 0.03], [wide(0.2), 0.2], [wide(0.36), 0.36], [wide(0.4) - 0.004, 0.4], [0.152, 0.428], [0.125, H], [0, H + 0.004]].map(([x, y]) => new Vector2(x, y)), g = new LatheGeometry(line, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.014 * Math.sin(a * 5 + y * 17) + 0.01 * Math.sin(a * 9 - y * 31); p.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals(); return g;
}
/** The little doorway cut in the front, bent round to fit. */
function arch() {
  const s = new Shape(); s.moveTo(-0.075, 0.1); s.lineTo(0.075, 0.1); s.lineTo(0.075, 0.23); s.absarc(0, 0.23, 0.075, 0, Math.PI, false); s.lineTo(-0.075, 0.1);
  const g = new ShapeGeometry(s, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = wide(y) * 1.03 + 0.004; p.setZ(i, Math.sqrt(r * r - x * x)); }
  return g;
}
/** Upside down over whatever's in it. */
function bucket() {
  return mergeGeometries([new CylinderGeometry(0.172, 0.226, 0.45, 26, 1, true).translate(0, 0.225, 0), new CylinderGeometry(0.172, 0.172, 0.012, 26).translate(0, 0.45, 0), new TorusGeometry(0.228, 0.01, 7, 26).rotateX(Math.PI / 2).translate(0, 0.012, 0)].map((g) => g.toNonIndexed()))!;
}
function stripes() {
  const c = document.createElement('canvas'), p = c.getContext('2d')!; c.width = 256; c.height = 32; p.fillStyle = '#efe9da'; p.fillRect(0, 0, 256, 32); p.fillStyle = '#c03a2b';
  for (let x = -32; x < 256; x += 64) { p.beginPath(); p.moveTo(x, 32); p.lineTo(x + 32, 32); p.lineTo(x + 64, 0); p.lineTo(x + 32, 0); p.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
/** Snow with a candle in it glows from the inside, most of all low down. */
function snowy() {
  const m = new MeshStandardMaterial({ color: '#dfe6ef', roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit; varying vec3 vAt;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float up = clamp(vAt.y / 0.44, 0.0, 1.0), front = smoothstep(-0.2, 0.22, vAt.z);
      totalEmissiveRadiance += vLit * mix(vec3(1.0, 0.47, 0.12), vec3(1.0, 0.3, 0.06), up) * (1.0 - up * 0.5) * (0.6 + front * 0.75);`);
  };
  return m;
}
/** A paper lantern on a short stick, for carrying a flame about in. */
function lightOnAStick(size = 1) {
  const g = new Group(), wood = new MeshStandardMaterial({ color: '#8a6a45', roughness: 0.8 }), dark = new MeshStandardMaterial({ color: '#2a2320', roughness: 0.7 }), paper = new MeshStandardMaterial({ color: '#ffe3b0', emissive: '#ff9a3c', emissiveIntensity: 1.6, roughness: 0.9 });
  const put = (o: Mesh) => { o.scale.multiplyScalar(size); o.position.multiplyScalar(size); g.add(o); return o; };
  put(new Mesh(new CylinderGeometry(0.007, 0.009, 0.42, 8).rotateX(Math.PI / 2 - 0.25).translate(0, 0.045, 0.16), wood)); put(new Mesh(new CylinderGeometry(0.0015, 0.0015, 0.09, 4).translate(0, 0.055, 0.36), dark));
  put(new Mesh(new SphereGeometry(0.075, 18, 12).scale(1, 1.2, 1).translate(0, -0.08, 0.36), paper)); for (const y of [0.006, -0.168]) put(new Mesh(new CylinderGeometry(0.036, 0.036, 0.018, 14).translate(0, y, 0.36), dark));
  put(new Mesh(new BoxGeometry(0.02, 0.05, 0.002).translate(0, -0.2, 0.36), dark));
  g.position.set(0, -0.09, 0.01); g.userData.level = true; return g;
}
