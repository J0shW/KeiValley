import { MeshBasicMaterial, Quaternion, Vector3, type Group, type Mesh, type Scene } from 'three';
import { ALL, groups, Layer, RAPIER, type Physics } from '../core/Physics';
import type { Spot, Spots } from '../interaction/Spots';
import { campsite, glow, outline, STOOL, TENT } from '../vehicle/campModels';
import { TRUCK } from '../vehicle/TruckModel';
import type { Truck } from '../vehicle/Truck';
import type { Dust } from '../world/Dust';
import type { Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import { seating, type Seat } from '../world/seats';
import type { Terrain } from '../world/Terrain';
import { placeAt } from './campNights';
import type { State } from './State';

/** How far off you hold it, how far you'll carry it, and how far the truck can go before the tent has to come too. */
const AHEAD = 3.1, CARRY = 16, LEAVE = 32;
/** The steepest you could sleep on, and the biggest lump under you. */
const STEEP = 0.2, LUMP = 0.13;
/** Everywhere that has to be flat and clear, from the middle of the tent. `side` turns some of them over. */
const FLAT: [number, number][] = [[-0.9, -1.2], [0.9, -1.2], [-0.9, 0], [0.9, 0], [-0.9, 1.2], [0.9, 1.2], [0, 0], [0, 2.1]];
const SEATED: [number, number][] = [[STOOL.x, STOOL.z], [STOOL.x + 0.9, STOOL.z], [STOOL.x + 0.7, STOOL.z + 0.4]];
interface Lie { x: number; z: number; yaw: number; side: number; y: number; q: Quaternion; why: string | null }
const UP = new Vector3(0, 1, 0);

/** A tent, a sleeping bag and a stove, on a rack over the cab. They come down wherever there's flat ground beside the truck, and you wake up there. */
export class Camp {
  /** Up or down, so the rack on the truck needs changing. */
  onChange: () => void = () => {};
  onSay: (text: string) => void = () => {};
  onSound: (what: 'cloth' | 'pegs') => void = () => {};
  /** It has just gone up. */
  onUp: () => void = () => {};
  onSleep: () => void = () => {};
  /** Whatever happens out of sight. */
  fade: (fn: () => void) => void = (fn) => fn();
  /** Why nobody would camp tonight, if they wouldn't. */
  bad: () => string | null = () => null;
  /** In the middle of finding a place for it. */
  placing = false;
  private lie: Lie | null = null;
  private group: Group | null = null;
  private solid: RAPIER.Collider[] = [];
  private lamps: Lamp[] = [];
  private seats: Seat[] = [];
  private ghosts: Record<number, Group>;
  private ghost = new MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, side: 2 });
  private puff = 0;
  /** Looking in at the open end, so nothing else nearby gets in first. */
  private facing = false;
  private v = new Vector3();

  constructor(private state: State, private physics: Physics, private terrain: Terrain, private truck: Truck, private scene: Scene, spots: Spots, private lights: Lamps, private dust: Dust, private ground: (x: number, z: number) => number) {
    this.ghosts = { 1: outline(1, this.ghost), [-1]: outline(-1, this.ghost) };
    for (const g of Object.values(this.ghosts)) { g.visible = false; scene.add(g); }
    spots.add(this.door);
  }

  // ---- what there is to do ----

  /** By the open end of the tent. */
  readonly door: Spot = { x: 1e6, z: 1e6, r: 1.6, keen: () => this.facing, prompt: () => (this.group ? 'Sleep until dawn' : null), use: () => { const no = this.bad(); if (no) this.onSay(no); else this.onSleep(); }, alt: () => this.pack() };
  /** For while you're walking about with it. */
  readonly pick: Spot = { x: 0, z: 0, r: 0, prompt: () => this.wrong ?? 'Put the tent up here', use: () => { if (this.lie && !this.lie.why) this.pitch(this.lie); }, alt: () => this.stow() };
  /** Beside the cab, a held key gets it down, or puts it away again. */
  atRack(who: Vector3): { prompt: string; act: () => void } | null {
    if (!this.state.fits('camp') || this.placing) return null;
    const l = this.truck.toLocal(who, this.v);
    if (Math.abs(l.y) > 1 || this.truck.upright < 0.85 || Math.abs(this.truck.speed) > 0.4) return null;
    if (l.z < TRUCK.bed.front + 0.1 || l.z > 2.5 || Math.abs(l.x) > 1.9) return null;
    return this.group ? { prompt: 'Pack up the tent', act: () => this.pack() } : { prompt: 'Take the tent down', act: () => this.take() };
  }
  /** Why it can't go where you're holding it. */
  get wrong() { return this.lie ? this.lie.why : 'Look for some flat ground'; }
  get up() { return !!this.group; }
  /** Nights so far, by place. */
  get nights() { return this.state.s.camp?.nights ?? []; }

  private take() {
    const no = this.bad(); if (no) { this.onSay(no); return; }
    this.placing = true; this.lie = null; this.onSound('cloth'); this.onChange();
    const { learned } = this.state.s;
    if (!learned.includes('camp')) { learned.push('camp'); this.onSay('Look for flat ground, off the road. The tent opens the way you\'re looking'); }
  }
  /** Back on the rack, never having been put up. */
  stow() { if (!this.placing) return; this.placing = false; this.hide(); this.onSound('cloth'); this.onChange(); }
  private hide() { for (const g of Object.values(this.ghosts)) g.visible = false; }

  private pitch(l: Lie) {
    this.fade(() => {
      if (!this.placing) return;
      this.placing = false; this.hide(); this.build(l);
      (this.state.s.camp ??= { nights: [] }).at = [l.x, l.z, l.yaw, l.side];
      this.onSound('pegs'); this.onUp(); this.onChange();
    });
  }
  pack(quietly = false) {
    if (!this.group) return;
    const go = () => { this.clear(); if (this.state.s.camp) delete this.state.s.camp.at; this.onSound('cloth'); this.onChange(); };
    if (quietly) go(); else this.fade(go);
  }

  // ---- where it'll go ----

  private world(l: { x: number; z: number; yaw: number }, a: number, b: number): [number, number] { const c = Math.cos(l.yaw), s = Math.sin(l.yaw); return [l.x + a * c + b * s, l.z - a * s + b * c]; }
  /** How it would lie here, and what's wrong with that. */
  private lies(x: number, z: number, yaw: number, side: number): Lie {
    const at = { x, z, yaw }, pts = [...FLAT, ...SEATED.map(([a, b]): [number, number] => [a * side, b])], w = pts.map(([a, b]) => this.world(at, a, b)), hs = w.map(([a, b]) => this.ground(a, b)), n = pts.length;
    // The plane that suits them all best
    const mean = (f: (i: number) => number) => pts.reduce((t, _, i) => t + f(i), 0) / n, ma = mean((i) => pts[i][0]), mb = mean((i) => pts[i][1]), mh = mean((i) => hs[i]);
    const aa = mean((i) => (pts[i][0] - ma) ** 2), bb = mean((i) => (pts[i][1] - mb) ** 2), ab = mean((i) => (pts[i][0] - ma) * (pts[i][1] - mb)), ah = mean((i) => (pts[i][0] - ma) * (hs[i] - mh)), bh = mean((i) => (pts[i][1] - mb) * (hs[i] - mh)), det = aa * bb - ab * ab;
    const ga = (ah * bb - bh * ab) / det, gb = (bh * aa - ah * ab) / det, y = mh - ga * ma - gb * mb, lump = Math.max(...pts.map(([a, b], i) => Math.abs(hs[i] - (y + ga * a + gb * b))));
    const q = new Quaternion().setFromAxisAngle(UP, yaw).multiply(new Quaternion().setFromUnitVectors(UP, new Vector3(-ga, 1, -gb).normalize()));
    const l: Lie = { x, z, yaw, side, y, q, why: null }, t = this.truck.model.group.position;
    l.why = w.some(([a, b]) => this.terrain.roadClearance(a, b) < 0.25 || !!this.terrain.deckAt(a, b)) ? 'Not on the road'
      : hs.some((h) => h < 0.45) || w.some(([a, b]) => this.terrain.surfaceAt(a, b) === 'mud') ? 'Too wet here'
      : Math.hypot(ga, gb) > STEEP || lump > LUMP ? 'Too steep here'
      : this.blocked(l) ? 'Something\'s in the way'
      : Math.hypot(t.x - x, t.z - z) > CARRY ? 'Too far from the truck' : null;
    return l;
  }
  private blocked(l: Lie) {
    const hits = (a: number, b: number, hx: number, hy: number, hz: number) => {
      const p = new Vector3(a, 0.24 + hy, b).applyQuaternion(l.q);
      return !!this.physics.world.intersectionWithShape({ x: l.x + p.x, y: l.y + p.y, z: l.z + p.z }, l.q, new RAPIER.Cuboid(hx, hy, hz), RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(ALL, ALL & ~Layer.Player));
    };
    return hits(0, 0, TENT.w + 0.1, 0.45, TENT.l + 0.1) || hits(l.side * (STOOL.x + 0.35), STOOL.z, 0.62, 0.35, 0.3);
  }

  // ---- the thing itself ----

  private build(l: Lie) {
    this.clear();
    const g = (this.group = campsite(l.side)); g.position.set(l.x, l.y, l.z); g.quaternion.copy(l.q); g.updateMatrixWorld(true); this.scene.add(g);
    const p = (a: number, b: number, c: number) => new Vector3(a, b, c).applyMatrix4(g.matrixWorld), { w, h, l: d } = TENT, s = l.side * STOOL.x;
    const tent = new Float32Array([1, -1].flatMap((k) => [[0, h, k * d], [w, 0, k * d], [-w, 0, k * d]]).flatMap(([a, b, c]) => p(a, b, c).toArray()));
    const table = p(s + l.side * 0.66, 0.14, STOOL.z);
    this.solid = [this.physics.addStatic(RAPIER.ColliderDesc.convexHull(tent)!, true), this.physics.addStatic(RAPIER.ColliderDesc.cuboid(0.26, 0.14, 0.18).setTranslation(table.x, table.y, table.z).setRotation(l.q), true)];
    this.lamps = [{ at: p(-0.32, 0.18, 0.35), power: 0.3, always: false, up: 0.35 }, { at: p(s + l.side * 0.79, 0.38, STOOL.z + 0.06), power: 0.42, always: false, up: 0.5 }];
    this.lights.add(this.lamps);
    this.seats = [{ at: p(s, STOOL.top, STOOL.z), yaw: l.yaw + l.side * STOOL.turn, wide: 0.4, open: true }]; seating.add(this.seats);
    const door = p(0, 0, d + 0.35); this.door.x = door.x; this.door.z = door.z; this.door.y = door.y;
    this.lie = l;
  }
  private clear() {
    if (!this.group) return;
    this.group.removeFromParent(); this.group.traverse((o) => (o as Mesh).geometry?.dispose()); this.group = null;
    for (const c of this.solid) this.physics.world.removeCollider(c, true);
    this.lights.remove(this.lamps); seating.remove(this.seats); this.solid = []; this.door.x = this.door.z = 1e6;
  }
  /** Is this place the stool? */
  seat(p: { x: number; z: number }) { return !!this.group && Math.hypot(p.x - this.seats[0].at.x, p.z - this.seats[0].at.z) < 0.4; }
  /** Which side of the tent you sit. */
  get side() { return this.lie?.side ?? 1; }
  /** Where you stand when you've crawled out, looking the way the tent does. */
  get outside() { const l = this.lie!, [x, z] = this.world(l, l.side * -0.35, TENT.l + 1.15); return { x, z, yaw: l.yaw }; }
  get at() { return this.group ? this.lie : null; }

  /** You slept here. Says where, if it has a name, and whether that's a first. */
  slept() {
    const l = this.lie!, log = (this.state.s.camp ??= { nights: [] }), at = placeAt(l.x, l.z), first = !!at && !log.nights.includes(at);
    log.count = (log.count ?? 0) + 1; if (first) log.nights.push(at!);
    return { at, first };
  }

  /** As it was left. */
  restore() {
    this.placing = false; this.hide(); this.clear();
    const at = this.state.s.camp?.at;
    if (at) { if (this.state.fits('camp')) this.build(this.lies(at[0], at[1], at[2], at[3])); else delete this.state.s.camp!.at; }
  }

  /** `me`, which way I'm turned, and which way you're looking, when you're on foot with nothing else going on. */
  update(dt: number, night: number, me: Vector3, turned: number, heading: number, free: boolean) {
    const t = this.truck.model.group.position;
    if (this.group) {
      glow(Math.min(1, night * 1.4));
      const l = this.lie!, dx = this.door.x - me.x, dz = this.door.z - me.z, far = Math.hypot(dx, dz);
      this.facing = far < 1.6 && (far < 0.3 || (dx * Math.sin(turned) + dz * Math.cos(turned)) / far > 0.6);
      if (Math.hypot(t.x - l.x, t.z - l.z) > LEAVE) { this.pack(true); this.onSay('You packed the tent before you left'); }
      else if (Math.hypot(me.x - l.x, me.z - l.z) < 14 && (this.puff -= dt) < 0) {
        this.puff = 0.35;
        const p = new Vector3(l.side * (STOOL.x + 0.55), 0.5, STOOL.z + 0.04).applyMatrix4(this.group.matrixWorld);
        this.dust.emit(p, new Vector3((Math.random() - 0.5) * 0.06, 0.24, 0), '#f1f3f0', 0.16, 0.22, 1.7);
      }
    }
    if (!this.placing) return;
    if (!free) return;
    const x = me.x + Math.sin(heading) * AHEAD, z = me.z + Math.cos(heading) * AHEAD, was = this.lie?.side ?? 1;
    let l = this.lies(x, z, heading, was);
    if (l.why) { const o = this.lies(x, z, heading, -was); if (!o.why) l = o; }
    this.lie = l; this.hide();
    const g = this.ghosts[l.side]; g.visible = true; g.position.set(l.x, l.y + 0.02, l.z); g.quaternion.copy(l.q);
    this.ghost.color.set(l.why ? '#e2583e' : '#fff0c0');
  }
}
