import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3, type Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { clamp, lerp, seeded, smoothstep } from '../core/math';
import { type Physics, RAPIER } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import { earthMaterial, heapShape, heapSize } from '../vehicle/earth';
import { GATES, type Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import { by } from '../world/layout';
import { Digger } from './diggerModel';
import { chalkRing } from './drops';
import { type Fares, tidy } from './fares';
import { PLACE, type PlaceId } from './places';
import type { State } from './State';
import { Resident } from './Town';

interface Wish { to: PlaceId; title: string; note: string; thanks: string }
/** Who has a hole, or wants a bump. */
const WISHES: Wish[] = [
  { to: 'farm', title: 'New beds at the farm', note: 'Tomoe is building up her top beds, and wants as much good black earth as you can bring.', thanks: 'Tomoe had her hands in it before you\'d lowered the bed.' },
  { to: 'school', title: 'The school garden', note: 'The school has thirty sweet potato plants to put in, and no soil for them.', thanks: 'The children were all standing in it by the time you drove off.' },
  { to: 'shrine', title: 'The path at the shrine', note: 'The rain washed a hole in the shrine path. Father Asahi has put a sign up, but somebody will trip.', thanks: 'Father Asahi wrote the load down in his accounts, under "gifts".' },
  { to: 'lighthouse', title: 'Ground for the lighthouse', note: 'The wind on the cape has blown the soil away, and the grass won\'t grow back.', thanks: 'Mr. Shimizu is going to try clover this time.' },
  { to: 'teahouse', title: 'A terrace for the tea', note: 'Kiyo wants to plant one more row of tea, but there isn\'t enough soil at the edge of the hill.', thanks: 'Kiyo has already marked where the new bushes will go.' },
  { to: 'onsen', title: 'The bank by the bath', note: 'The bank by the bath has slipped, and people can see in from the road. Setsu would like it built back up.', thanks: 'Setsu thanked you three times, and went to put the bath sign back out.' },
  { to: 'station', title: 'Flowers at the roadside station', note: 'There are six long planters outside, all empty, and the coaches start coming next week.', thanks: 'Mrs. Ogawa has bulbs ready to plant this afternoon.' },
  { to: 'observatory', title: 'A flat spot for a telescope', note: 'Dr. Hoshino needs a level patch for a second telescope, and there isn\'t one on the whole mountain.', thanks: 'Dr. Hoshino put a marble on it, and it didn\'t roll.' },
  { to: 'beach', title: 'The bus stop at the beach', note: 'The sand has blown out from under the bench, so it rocks when anybody sits down.', thanks: 'Ono sat down on it, and it didn\'t move.' },
];
const OPEN = 7, SHUT = 18, NAME = 'Earth run';
/** Where the digger stands on its plot, the heap it digs from, and where the back of the truck has to be. */
const DIGGER = by('pit', -1.6, -2.6), HEAP = by('pit', -6.2, -4.4), BAY = { ...by('pit', 1.9, -1), r: 1.8 };
/** Three scoops to a load, and seconds for each. */
const SCOOPS = 3, SCOOP = 2.9;
/** How far up the bed has to be before earth lets go. Then a full bed goes in this many pieces, this many seconds apart. */
const LETS_GO = 0.5, SLUMPS = 5, SLUMP = 1.15;
/** One piece of it, rough all over. */
const CLUMP = (() => {
  const g = new SphereGeometry(1, 18, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 5 + 1) * Math.cos(z * 4.3) + 0.09 * Math.sin(y * 8 + x * 3); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
  return g;
})();
/** Heaps left lying about at once. */
const MOST = 10;
const CLODS = 280;

interface Heap { x: number; z: number; much: number; seed: number; mesh: Mesh; body: RAPIER.Collider | null; drawn: number }

/** A yard with a digger, a truck with a bed that tips, and people all over the coast who are short of ground. */
export class EarthRun {
  /** The ram is on the truck. */
  fitted = false;
  readonly at = { x: BAY.x, z: BAY.z };
  readonly keeper: Resident;
  private yard = new Group();
  private digger = new Digger();
  private folk = new Group();
  private ring: Mesh | null = null;
  private heaps: Heap[] = [];
  /** Seconds into filling the truck, or null. */
  private filling: number | null = null;
  private had = 0;
  private pose = { yaw: 0, out: 2.9, up: 0.75, curl: 0.6 };
  private told = '';
  private jolted = 0;
  private pouring = false;
  private clods = new InstancedMesh(new SphereGeometry(1, 6, 4), earthMaterial(), CLODS);
  private flying: { p: Vector3; v: Vector3; s: number; floor: number }[] = [];
  onDone: (title: string, yen: number, much: number, thanks: string) => void = () => {};
  onSay: (what: string) => void = () => {};
  onTalk: (r: Resident) => void = () => {};
  onScoop: (part: 'dig' | 'drop', near: number) => void = () => {};
  /** A piece lets go in the bed, and lands on the ground. */
  onSlump: (near: number) => void = () => {};
  onLand: (near: number) => void = () => {};
  onDust: (at: Vector3, v: Vector3) => void = () => {};

  constructor(private state: State, private physics: Physics, private truck: Truck, private cargo: Cargo, private scene: Scene, spots: Spots, private ground: (x: number, z: number) => number, private fares: Fares) {
    this.digger.group.position.set(DIGGER.x, ground(DIGGER.x, DIGGER.z), DIGGER.z);
    this.yard.add(this.digger.group, this.folk); scene.add(this.yard);
    physics.addStatic(RAPIER.ColliderDesc.cylinder(1, 0.95).setTranslation(DIGGER.x, ground(DIGGER.x, DIGGER.z) + 1, DIGGER.z));
    this.pose.yaw = Math.atan2(HEAP.x - DIGGER.x, HEAP.z - DIGGER.z);
    this.keeper = new Resident({ name: 'Iwata', body: 's-pit', at: { x: DIGGER.x, z: DIGGER.z, yaw: this.pose.yaw }, up: 0.5, hours: [[OPEN - 0.5, SHUT + 0.5]], doing: ['sit'], says: [[]] }, physics, this.folk);
    spots.add({ x: DIGGER.x, z: DIGGER.z, r: 3, prompt: () => (this.keeper.indoors || cargo.held ? null : 'Talk to Iwata'), use: () => this.onTalk(this.keeper) });
    this.clods.count = 0; this.clods.frustumCulled = false; this.clods.castShadow = true; scene.add(this.clods);
  }

  private get log() { const s = this.state.s; if (s.earth?.day !== s.day) { s.earth = { day: s.day, done: [], on: null, heaps: [] }; } return s.earth!; }
  /** Three a day: two within reach, and one that's a proper drive. */
  get orders() {
    const r = seeded(this.state.s.day * 6151 + 5), far = (w: Wish) => this.fares.effort([BAY.x, BAY.z], w.to), from = [...WISHES].sort((a, b) => far(a) - far(b)), pick = (l: Wish[]) => l.splice(Math.floor(r() * l.length), 1)[0];
    const near = from.slice(0, 5), away = from.slice(5);
    return [pick(near), pick(near), pick(away)].map((w, i) => ({ ...w, i, done: this.log.done.includes(i), pay: tidy(320 + far(w) * 0.5) }));
  }
  get current() { const { on } = this.log; return on === null ? null : this.orders[on]; }
  private hour = 12;
  private bed = new Vector3();
  /** Is the back of the truck where the digger can reach it? */
  private get inBay() { this.truck.toWorld(this.bed.set(0, 0.7, (TRUCK.bed.front + TRUCK.bed.rear) / 2), this.bed); return Math.hypot(this.bed.x - BAY.x, this.bed.z - BAY.z) < BAY.r; }
  /** Stopped at the yard with nothing agreed yet: worth asking what's wanted without climbing down. */
  get asking() { return this.fitted && this.open && !this.current && this.inBay && Math.abs(this.truck.speed) < 0.4 && this.orders.some((o) => !o.done); }
  get open() { return this.hour >= OPEN && this.hour < SHUT; }

  take(i: number) { if (this.current) return; this.log.on = i; this.told = ''; this.lay(); }
  drop() { this.log.on = null; this.lay(); }

  /** Make the world match the saved state. */
  restore() {
    for (const h of [...this.heaps]) this.clear(h);
    for (const [x, z, much, seed] of this.log.heaps) this.heap(x, z, seed).much = much;
    for (const h of this.heaps) this.shape(h);
    this.filling = null; this.flying.length = 0; this.pouring = false; this.slump = null; this.slid = 0;
    for (const c of this.falling.splice(0)) this.scene.remove(c.mesh); this.day = this.state.s.day;
    this.truck.raised = false;
    this.truck.setSoil(this.state.s.soil ?? 0);
    this.lay();
  }
  private day = 0;
  private lay() {
    if (this.ring) { this.scene.remove(this.ring); this.ring.geometry.dispose(); this.ring = null; }
    const w = this.current;
    if (w) this.scene.add((this.ring = chalkRing(PLACE[w.to].drop, this.ground)));
  }
  private keep() { this.log.heaps = this.heaps.map((h) => [+h.x.toFixed(2), +h.z.toFixed(2), +h.much.toFixed(3), h.seed]); }

  tasks() {
    const w = this.current;
    if (w) {
      const { drop } = PLACE[w.to], full = this.truck.soil, there = Math.hypot(this.truck.model.group.position.x - drop.x, this.truck.model.group.position.z - drop.z) < 14;
      if (full < 0.05 || this.filling !== null) return [{ title: w.title, detail: this.filling !== null ? 'Filling up' : 'Stop beside the digger, over the bridge', ready: false, ...this.at }];
      return [{ title: w.title, detail: there ? 'Back up to the chalk, stop, and tip it out' : `${full > 0.95 ? 'A full bed' : `${Math.round(full * 100)}% of a bed`} for ${PLACE[w.to].name}`, ready: false, x: drop.x, z: drop.z }];
    }
    if (!this.fitted || !this.open) return [];
    const n = this.orders.filter((o) => !o.done).length;
    return n ? [{ title: NAME, detail: `${n} ${n > 1 ? 'orders' : 'order'} at Iwata's earth yard`, ready: false, ...this.at }] : [];
  }

  // ---- heaps ----

  private heap(x: number, z: number, seed: number) {
    const h: Heap = { x, z, much: 0, seed, mesh: new Mesh(undefined, earthMaterial()), body: null, drawn: 0 };
    h.mesh.castShadow = h.mesh.receiveShadow = true; h.mesh.visible = false;
    h.mesh.position.set(x, this.ground(x, z), z);
    this.scene.add(h.mesh); this.heaps.push(h);
    if (this.heaps.length > MOST) this.clear(this.heaps[0]);
    return h;
  }
  private shape(h: Heap, much = h.much) {
    const y = h.mesh.position.y;
    heapShape(much, h.seed, (x, z) => this.ground(h.x + x, h.z + z) - y, h.mesh.geometry);
    h.mesh.visible = much > 0.01; h.drawn = much;
    if (h.body) { this.physics.world.removeCollider(h.body, true); h.body = null; }
  }
  /** Something to bump into, once the truck that left it is out of the way. */
  private harden(h: Heap) {
    const p = h.mesh.geometry.attributes.position.array as Float32Array, shape = RAPIER.ColliderDesc.convexHull(p);
    if (shape) h.body = this.physics.addStatic(shape.setTranslation(h.x, h.mesh.position.y, h.z).setFriction(0.9));
  }
  private clear(h: Heap) {
    this.scene.remove(h.mesh); h.mesh.geometry.dispose();
    if (h.body) this.physics.world.removeCollider(h.body, true);
    this.heaps.splice(this.heaps.indexOf(h), 1);
  }

  // ---- every frame ----

  update(dt: number, eye: Vector3, hour: number) {
    this.hour = hour; this.eye.copy(eye);
    const { truck } = this, away = Math.hypot(eye.x - DIGGER.x, eye.z - DIGGER.z);
    if (this.day !== this.state.s.day) { this.restore(); } // overnight it all gets raked in
    this.yard.visible = away < 380;
    this.keeper.update(dt, eye, hour, true, 0, this.ground);
    this.fill(dt, away);
    this.spill(dt);
    this.pour(dt);
    this.fly(dt);
    const at = truck.model.group.position;
    for (const h of this.heaps) if (!h.body && h.drawn === h.much && h.much > 0.1 && Math.hypot(at.x - h.x, at.z - h.z) > 3.1 + heapSize(h.much).r * 0.6) this.harden(h);
    // Whatever was delivered has been raked out by the time anybody looks back
    for (const h of [...this.heaps]) if (Math.hypot(at.x - h.x, at.z - h.z) > 90 && Math.hypot(eye.x - h.x, eye.z - h.z) > 90 && Object.values(PLACE).some((p) => Math.hypot(p.drop.x - h.x, p.drop.z - h.z) < p.drop.r + 2)) { this.clear(h); this.keep(); }
    this.state.s.soil = truck.soil || undefined;
  }

  private say(what: string) { if (what === this.told) return; this.told = what; this.onSay(what); }

  private fill(dt: number, away: number) {
    const { truck, pose } = this, here = this.inBay && Math.abs(truck.speed) < 0.25;
    if (!this.inBay) this.told = '';
    if (this.filling === null && here && this.current && this.open && truck.soil < 0.9) {
      const why = !this.fitted ? null : truck.lift > 0 || truck.raised ? 'Iwata is waiting for the bed to come down' : this.cargo.loaded().length || truck.bike ? 'Iwata points at the bed. It needs to be empty first'
        : GATES.some((g) => truck.gates[g]) ? 'Iwata points at the sides. They need to be up first' : '';
      if (why) this.say(why); else if (why === '') { this.filling = 0; this.had = truck.soil; }
    }
    if (this.filling !== null && (!here || truck.lift > 0)) this.filling = null; // driven off with what there is
    // At rest the arm stays folded over the heap
    const heap = Math.atan2(HEAP.x - DIGGER.x, HEAP.z - DIGGER.z), rest = { yaw: heap, out: 2.7, up: 1.5, curl: 0.5 };
    let to = rest, quick = 2.2, full = false;
    if (this.filling !== null) {
      const was = this.filling, t = (this.filling += dt), n = Math.floor(t / SCOOP), k = (t % SCOOP) / SCOOP, before = was % SCOOP / SCOOP;
      const bed = Math.atan2(this.bed.x - DIGGER.x, this.bed.z - DIGGER.z), far = Math.hypot(this.bed.x - DIGGER.x, this.bed.z - DIGGER.z);
      quick = 6.5; full = k > 0.24 && k < 0.72;
      to = k < 0.12 ? { yaw: heap, out: 3.9, up: 1.1, curl: 0.1 } : k < 0.28 ? { yaw: heap, out: 3.2, up: 0.95, curl: 1 } : k < 0.4 ? { yaw: heap, out: 3, up: 2.5, curl: 1 }
        : k < 0.64 ? { yaw: bed, out: far, up: 2.35, curl: 1 } : k < 0.82 ? { yaw: bed, out: far, up: 2.0, curl: -0.1 } : { yaw: heap, out: 3.4, up: 2.2, curl: 0.2 };
      const near = clamp(1 - away / 60, 0, 1);
      if (before < 0.2 && k >= 0.2) this.onScoop('dig', near);
      if (before < 0.68 && k >= 0.68) {
        truck.setSoil(this.had + (1 - this.had) * Math.min(1, (n + 1) / SCOOPS)); this.onScoop('drop', near);
        for (let i = 0; i < 9; i++) this.throw(this.bed.clone().add(new Vector3((Math.random() - 0.5) * 0.7, 1.05, (Math.random() - 0.5) * 0.7)), new Vector3(0, -1, 0), this.bed.y + 0.1);
      }
      if (n >= SCOOPS) { this.filling = null; this.say(`Iwata raps on the bucket. That's a full bed, for ${PLACE[this.current!.to].name}`); }
    }
    const e = 1 - Math.exp(-dt * quick), turn = Math.atan2(Math.sin(to.yaw - pose.yaw), Math.cos(to.yaw - pose.yaw));
    pose.yaw += turn * e; pose.out = lerp(pose.out, to.out, e); pose.up = lerp(pose.up, to.up, e); pose.curl = lerp(pose.curl, to.curl, e);
    if (this.yard.visible) this.digger.reach(pose.yaw, pose.out, pose.up, pose.curl, full);
    this.keeper.who.at.yaw = pose.yaw;
  }

  /** Knocks shake some of it off, and nothing stays in a bed that's on its side. */
  private spill(dt: number) {
    const { truck } = this;
    this.jolted = Math.max(0, this.jolted - dt);
    if (!truck.soil) return;
    if (truck.upright < 0.5) { truck.setSoil(truck.soil - dt * 0.8); return; }
    if (truck.impact < 2.2 || this.jolted) return;
    this.jolted = 1;
    truck.setSoil(truck.soil - clamp((truck.impact - 1.4) * 0.03, 0.03, 0.2));
    for (let i = 0; i < 14; i++) { const p = truck.toWorld(new Vector3((Math.random() - 0.5) * 1.5, 1, -0.6 + (Math.random() - 0.5) * 1.6)), v = truck.body.linvel(); this.throw(p, new Vector3(v.x * 0.7 + Math.random() - 0.5, 1.4, v.z * 0.7 + Math.random() - 0.5), this.ground(p.x, p.z)); }
    this.onSay('Some of the earth went over the side');
  }

  /** It goes a slump at a time: a piece breaks off, drops, and lands on the heap, and what's left slides down after it. */
  private pour(dt: number) {
    const { truck } = this, going = truck.soil > 0 && truck.lift >= LETS_GO;
    const slid = !truck.soil ? 0 : this.slump ? 1 : smoothstep(0.1, LETS_GO, truck.lift) * (this.pouring ? 1 : 0.55);
    this.slid += (slid - this.slid) * (1 - Math.exp(-dt * 5));
    this.settle(dt);
    const lip = truck.toWorld(new Vector3(0, TRUCK.bed.floor - 0.02, TRUCK.bed.rear - 0.06)), back = new Vector3(0, 0, -1).applyQuaternion(truck.rotation());
    if (!this.slump) {
      if (!going) { truck.setSoil(truck.soil, this.slid < 0.01 ? 0 : this.slid); if (this.pouring && !this.falling.length) this.landed(); return; }
      if (!this.pouring) { this.pouring = true; this.share = Math.max(0.06, truck.soil / SLUMPS); }
      const much = truck.soil < this.share * 1.4 ? truck.soil : this.share;
      this.slump = { from: truck.soil, much, t: 0, gone: false };
      this.onSlump(this.near(truck));
    }
    const q = this.slump;
    q.t += dt / SLUMP;
    // What's in the bed gives way over the first half, then rests until the next piece goes
    truck.setSoil(q.from - q.much * smoothstep(0, 0.55, q.t), this.slid);
    if (!q.gone && q.t > 0.12) {
      q.gone = true;
      const mesh = new Mesh(CLUMP, earthMaterial()), r = 0.5 * Math.cbrt(q.much * 2.2);
      mesh.castShadow = true; mesh.rotation.set(Math.random() * 6, truck.yaw, 0); this.scene.add(mesh);
      this.falling.push({ mesh, r, much: q.much, p: lip.clone().addScaledVector(back, -0.12).add(new Vector3(-back.z, 0, back.x).multiplyScalar((Math.random() - 0.5) * 0.4)), v: back.clone().multiplyScalar(0.95).setY(-0.35), age: 0 });
    }
    // Loose stuff runs the whole time, hardest just as a piece lets go
    this.loose += dt * (q.t < 0.6 ? 330 : 130);
    for (; this.loose > 1; this.loose--) {
      const p = lip.clone().add(new Vector3(-back.z, 0, back.x).multiplyScalar((Math.random() - 0.5) * 1.2));
      this.throw(p, back.clone().multiplyScalar(0.3 + Math.random() * 0.9).setY(-0.1 - Math.random() * 0.8), this.ground(p.x, p.z) + 0.05, 0.6);
    }
    if (Math.random() < dt * 20) this.onDust(lip.clone().setY(lip.y - 0.25), back.clone().multiplyScalar(0.5).setY(0.2));
    if (q.t >= 1 || truck.soil <= 0) { this.slump = null; }
  }
  private slump: { from: number; much: number; t: number; gone: boolean } | null = null;
  private falling: { mesh: Mesh; r: number; much: number; p: Vector3; v: Vector3; age: number }[] = [];
  private share = 0.2; private slid = 0; private loose = 0;
  private near(truck: Truck) { return clamp(1 - this.eye.distanceTo(truck.model.group.position) / 60, 0, 1); }
  private eye = new Vector3();

  /** Clumps on their way down, and heaps settling out to take them. */
  private settle(dt: number) {
    this.falling = this.falling.filter((c) => {
      c.age += dt; c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt);
      const s = c.r * smoothstep(-0.05, 0.12, c.age);
      c.mesh.position.copy(c.p); c.mesh.scale.set(s * 1.15, s * 0.72, s); c.mesh.rotation.x += dt * 1.6;
      const h = this.heaps.find((o) => Math.hypot(o.x - c.p.x, o.z - c.p.z) < 0.8), floor = this.ground(c.p.x, c.p.z) + (h ? heapSize(h.much).h * 0.55 : 0);
      if (c.p.y - s * 0.3 > floor) return true;
      const on = h ?? this.heap(c.p.x, c.p.z, Math.floor(Math.abs(c.p.x * 31 + c.p.z * 17)) & 0xffff);
      if (on.body) { this.physics.world.removeCollider(on.body, true); on.body = null; }
      on.much += c.much;
      this.scene.remove(c.mesh);
      this.onLand(this.near(this.truck));
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.3; this.throw(c.p.clone().setY(floor + 0.1), new Vector3(Math.cos(a) * (0.5 + Math.random()), 1 + Math.random() * 1.2, Math.sin(a) * (0.5 + Math.random())), this.ground(c.p.x, c.p.z)); }
      for (let i = 0; i < 4; i++) { const a = Math.random() * 6.3; this.onDust(c.p.clone().setY(floor + 0.15), new Vector3(Math.cos(a) * 0.9, 0.35, Math.sin(a) * 0.9)); }
      return false;
    });
    // The heap spreads to its new size over a moment, not all at once
    for (const h of this.heaps) if (h.drawn !== h.much) this.shape(h, h.much - h.drawn < 0.006 ? h.much : h.drawn + (h.much - h.drawn) * (1 - Math.exp(-dt * 9)));
  }

  /** The last of it is out, or the bed is on its way down. */
  private landed() {
    this.pouring = false;
    this.keep();
    const w = this.current;
    if (!w || this.truck.soil > 0) return;
    const { drop } = PLACE[w.to], there = this.heaps.filter((h) => Math.hypot(h.x - drop.x, h.z - drop.z) < drop.r + 0.5), much = Math.min(1, there.reduce((n, h) => n + h.much, 0));
    if (much < 0.05) { this.onSay('That\'s the wrong place. Iwata has more, if you go back for it'); return; }
    const pay = tidy(w.pay * much * (much > 0.93 ? 1.1 : 1));
    this.log.done.push(w.i); this.log.on = null; this.lay();
    this.state.s.money += pay;
    this.onDone(w.title, pay, much, w.thanks);
  }

  // ---- clods in the air ----

  private throw(p: Vector3, v: Vector3, floor: number, size = 1) { if (this.flying.length >= CLODS) this.flying.shift(); this.flying.push({ p, v, s: (0.025 + Math.random() ** 2 * 0.075) * size, floor }); }
  private fly(dt: number) {
    const was = this.clods.count;
    this.flying = this.flying.filter((c) => { c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt); return c.p.y > c.floor; });
    if (!was && !this.flying.length) return;
    this.flying.forEach((c, i) => this.clods.setMatrixAt(i, this.m.compose(c.p, this.q.set(c.s * 9, c.s * 5, 0.2, 1).normalize(), this.v.set(c.s, c.s * 0.8, c.s * 1.1))));
    this.clods.count = this.flying.length; this.clods.instanceMatrix.needsUpdate = true;
  }
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3();
}
