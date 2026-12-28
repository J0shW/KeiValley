import { Quaternion, Vector3, type Scene } from 'three';
import { angleDelta, clamp, damp, lerp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { CharacterModel } from '../player/CharacterModel';
import type { Player } from '../player/Player';
import type { Dust } from '../world/Dust';
import type { Lamp } from '../world/Kit';
import { BOUNDS } from '../world/layout';
import { SKIFF, skiffModel } from '../world/SkiffModel';
import type { Terrain } from '../world/Terrain';
import { wake } from './CoastBoat';
import type { State } from './State';

/** Her own berth, and the spot on the quay beside it. */
const BERTH = { x: -1181.25, z: -1212, yaw: Math.PI }, QUAYSIDE = { x: -1178.7, y: 1.8, z: -1213.2 };
/** Water she needs under her. */
const DRAUGHT = 0.3;
const HULL: [number, number][] = [[0, 2.35], [0.6, 1.1], [-0.6, 1.1], [0.72, -0.4], [-0.72, -0.4], [0.5, -2.1], [-0.5, -2.1]];
/** How far from any shore the current lets you go. */
const OFFSHORE = 420;
const UP = new Vector3(0, 1, 0);
export interface Oars { x: number; y: number; hard: boolean }

/** Nagi's skiff, sculled from the stern with one long oar. She carries her way, and she can't be hurried. */
export class Skiff {
  aboard = false;
  yaw = BERTH.yaw;
  readonly at = new Vector3(BERTH.x, 0, BERTH.z);
  readonly lamps: Lamp[] = [];
  private model: ReturnType<typeof skiffModel> | null = null;
  private lampHome = new Vector3();
  private vel = new Vector3(); private turn = 0; private stroke = 0; private pull = 0; private clock = 0; private heel = 0;
  private foam = wake();
  private box = new RAPIER.Cuboid(SKIFF.half - 0.06, 0.2, 2.15);
  private shoreIn = 0; private ashore: Vector3 | null = null; private warned = 0; private astern = 1;
  private hands = [new Vector3(), new Vector3()];
  /** Where you step aboard. */
  private tie = new Vector3();
  onBoard: () => void = () => {};
  onStroke: (hard: boolean) => void = () => {};
  onBump: (speed: number) => void = () => {};
  onFar: () => void = () => {};
  onFetch: () => void = () => {};
  /** Why she can't go out just now, if there's a reason. */
  refuses: () => string | null = () => null;
  onRefuse: (why: string) => void = () => {};
  /** Somewhere not to step out on to. */
  taken: (p: Vector3) => boolean = () => false;

  constructor(private state: State, private scene: Scene, spots: Spots, private physics: Physics, private terrain: Terrain, private player: Player, private dust: Dust, private mended: () => boolean) {
    this.foam.scale.setScalar(0.27); scene.add(this.foam);
    const board = spots.add({ x: 0, z: 0, y: 0, r: 2.9, seat: true, prompt: () => (this.ready && !player.carrying ? 'Take the skiff out' : null), use: () => { const why = this.refuses(); if (why) this.onRefuse(why); else this.onBoard(); } });
    this.boardSpot = board;
    spots.add({ x: QUAYSIDE.x, z: QUAYSIDE.z, r: 2.6, prompt: () => (this.ready && !this.berthed ? 'Have the skiff brought back' : null), use: () => this.onFetch() });
  }
  private boardSpot: { x: number; z: number; y?: number };
  private get ready() { return this.mended() && !this.aboard; }
  private get berthed() { return Math.hypot(this.at.x - BERTH.x, this.at.z - BERTH.z) < 1; }
  /** Where a cat would sit. */
  bow(out = new Vector3()) { return this.model ? out.set(0, 0.52, 1.72).applyMatrix4(this.model.group.matrixWorld) : null; }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get afloat() { return this.mended(); }

  /** Put her back as the save has her. */
  restore() {
    const s = this.state.s.skiff;
    this.aboard = false; this.vel.set(0, 0, 0); this.turn = 0; this.foam.visible = false;
    if (s) { this.at.set(s.at[0], 0, s.at[1]); this.yaw = s.at[2]; this.tieUp(new Vector3(...s.tie)); } else this.moor();
  }
  private keep(out: boolean) { const { at, yaw, tie } = this; this.state.s.skiff = { at: [at.x, at.z, yaw], tie: [tie.x, tie.y, tie.z], ...(out ? { out } : {}) }; }
  /** For the save, wherever she is. */
  note() { if (this.mended()) this.keep(this.aboard); }
  private tieUp(p: Vector3) { this.tie.copy(p); Object.assign(this.boardSpot, { x: p.x, y: p.y, z: p.z }); }
  /** Home to the boatyard. */
  moor() { this.at.set(BERTH.x, 0, BERTH.z); this.yaw = BERTH.yaw; this.vel.set(0, 0, 0); this.turn = 0; this.tieUp(new Vector3(QUAYSIDE.x, QUAYSIDE.y, QUAYSIDE.z)); }

  board() {
    this.aboard = true; this.player.setActive(false); this.shoreIn = 0; this.ashore = null; this.astern = 1; this.pull = 0;
    this.place(0); this.keep(true);
  }
  /** Somewhere to put a foot down from here, if there is. */
  get landing() { return this.aboard && this.speed < 1.3 ? this.ashore : null; }
  /** Out on to dry land. */
  leave() {
    const p = this.ashore; if (!p) return;
    this.finish(p);
  }
  /** Called in: back to the berth, and you on the quay. */
  recall() { this.moor(); this.finish(this.tie.clone()); }
  private finish(p: Vector3) {
    this.aboard = false; this.vel.set(0, 0, 0); this.turn = 0; this.foam.visible = false;
    // Alongside at home she goes back to her own place
    if (Math.hypot(this.at.x - BERTH.x, this.at.z - BERTH.z) < 11 && p.y > 1.2) this.moor(); else this.tieUp(p);
    const to = this.tie; this.player.setActive(true);
    this.player.teleport(new Vector3(to.x, to.y + 0.05, to.z), Math.atan2(to.x - this.at.x, to.z - this.at.z));
    this.player.model.hold(null); this.keep(false);
  }

  /** How badly she'd be stuck here: the ground coming through her bottom, or something solid through her side. */
  private trouble(x: number, z: number, yaw: number) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    let bad = 0;
    for (const [px, pz] of HULL) bad += Math.max(0, this.terrain.heightAt(x + px * c + pz * s, z - px * s + pz * c) + DRAUGHT);
    if (this.physics.world.intersectionWithShape({ x, y: 0.62, z }, new Quaternion().setFromAxisAngle(UP, yaw), this.box, undefined, groups(ALL, Layer.Static | Layer.Thin | Layer.Truck))) bad += 1;
    return bad;
  }

  private findShore() {
    let best: Vector3 | null = null, score = Infinity;
    const { x, z } = this.at;
    for (const r of [1.7, 2.4, 3.2, 4.1, 5.2, 6.2]) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, bed = this.terrain.heightAt(px, pz);
      const down = this.physics.rayDown(new Vector3(px, 3.4, pz), 4), y = Math.max(bed, down === null ? -99 : 3.4 - down);
      if (y < -0.3 || y > 2.15) continue;
      const cost = r + (y < 0.12 ? 5 : 0) + (y > 1 ? 0.5 : 0);
      if (cost >= score) continue;
      const p = new Vector3(px, y, pz);
      if (this.taken(p) || !this.player.fits(p)) continue;
      best = p; score = cost;
    }
    return best;
  }

  update(dt: number, oars: Oars, eye: Vector3, gust: number, facing: number | null) {
    const on = this.mended();
    if (!on && !this.model) return;
    const near = Math.hypot(this.at.x - eye.x, this.at.z - eye.z) < 320;
    if (!this.model && near) { this.model = skiffModel(); this.model.group.rotation.order = 'YXZ'; this.scene.add(this.model.group); this.lamps.push(...this.model.lamps); this.lampHome.copy(this.lamps[0].at); }
    if (!this.model) return;
    this.model.group.visible = on && near;
    if (!on || !near) return;
    this.clock += dt;
    if (this.aboard) this.row(dt, oars);
    this.place(gust);
    if (this.aboard) this.pose(dt, facing);
  }

  private row(dt: number, { x, y, hard }: Oars) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), v = this.vel;
    let ahead = v.x * s + v.z * c, side = v.x * c - v.z * s;
    const want = y > 0 ? y * (hard ? 1.32 : 1) : y * 0.42, work = Math.min(1, Math.abs(want) + Math.abs(x) * 0.6);
    this.pull = lerp(this.pull, work, damp(4, dt));
    const beat = this.stroke; this.stroke += dt * this.pull * (hard ? 3.7 : 3);
    if (Math.floor(beat / Math.PI) !== Math.floor(this.stroke / Math.PI) && this.pull > 0.3) { this.onStroke(hard); this.drip(); }
    // Each sweep of the oar gives a push, and she runs on between them
    ahead += (want * 1.62 * (0.7 + 0.45 * Math.abs(Math.cos(this.stroke))) - ahead * 0.47) * dt;
    side -= side * damp(1.9, dt);
    if (want < -0.05) this.astern = lerp(this.astern, -1, damp(3, dt)); else if (want > 0.05) this.astern = lerp(this.astern, 1, damp(3, dt));
    this.turn = lerp(this.turn, -x * (0.42 + 0.3 * clamp(Math.abs(ahead) / 2.4, 0, 1)), damp(1.9, dt));
    v.set(s * ahead + c * side, 0, c * ahead - s * side);

    const here = this.trouble(this.at.x, this.at.z, this.yaw), ok = (px: number, pz: number, yaw: number) => { const t = this.trouble(px, pz, yaw); return t === 0 || (here > 0 && t <= here + 1e-4); };
    const yaw = this.yaw + this.turn * dt;
    if (ok(this.at.x, this.at.z, yaw)) this.yaw = yaw; else this.turn *= -0.2;
    const nx = this.at.x + v.x * dt, nz = this.at.z + v.z * dt, fast = this.speed;
    if (ok(nx, nz, this.yaw)) { this.at.x = nx; this.at.z = nz; }
    else {
      if (fast > 0.9) this.onBump(fast);
      if (ok(nx, this.at.z, this.yaw)) { this.at.x = nx; v.z = 0; v.x *= 0.85; } else if (ok(this.at.x, nz, this.yaw)) { this.at.z = nz; v.x = 0; v.z *= 0.85; } else v.multiplyScalar(-0.12);
    }
    this.current(dt);
    if ((this.shoreIn -= dt) < 0) { this.shoreIn = 0.25; this.ashore = this.speed < 1.3 ? this.findShore() : null; }
  }
  /** Too far out, and she's quietly carried back. */
  private current(dt: number) {
    const p = this.at, far = -this.terrain.coastAt(p.x, p.z) - OFFSHORE, edge = Math.max(BOUNDS.x0 + 6 - p.x, p.x - BOUNDS.x1 + 20, BOUNDS.z0 + 20 - p.z, p.z - BOUNDS.z1 + 20);
    this.warned -= dt;
    if (far < 0 && edge < 0) return;
    const home = Math.atan2(clamp(p.x, BOUNDS.x0 + 40, BOUNDS.x1 - 40) - p.x || (edge < 0 ? -p.x : 0), clamp(p.z, BOUNDS.z0 + 40, BOUNDS.z1 - 40) - p.z || (edge < 0 ? -600 - p.z : 0)), k = dt * (1.7 + Math.max(far * 0.05, edge));
    this.vel.x += Math.sin(home) * k; this.vel.z += Math.cos(home) * k;
    if (this.warned < 0) { this.warned = 25; this.onFar(); }
  }
  private drip() {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), side = Math.sign(Math.sin(this.stroke + 0.3)) * 0.7, p = new Vector3(this.at.x - s * 3.9 + c * side, 0.05, this.at.z - c * 3.9 - s * side);
    for (let i = 0; i < 4; i++) this.dust.emit(p, new Vector3((Math.random() - 0.5) * 0.7 - s * 0.4, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.7 - c * 0.4), '#eef4f4', 0.11, 0.4, 0.5);
  }

  /** Afloat, and never quite still. */
  private place(gust: number) {
    const m = this.model; if (!m) return;
    const t = this.clock, sea = 0.7 + gust * 0.5, way = clamp(this.speed / 3.6, 0, 1), beat = Math.sin(this.stroke) * this.pull, g = m.group;
    this.heel = lerp(this.heel, -this.turn * way * 0.09, 0.05);
    g.position.set(this.at.x, 0.015 + (Math.sin(t * 1.25) * 0.026 + Math.sin(t * 2.1 + 1) * 0.012) * sea, this.at.z);
    g.rotation.set(Math.sin(t * 1.05 + 0.5) * 0.011 * sea - way * 0.018, this.yaw + beat * 0.018 * way, Math.sin(t * 0.83) * 0.017 * sea + beat * 0.03 + this.heel);
    const { oar } = m;
    oar.rotation.set(-0.36 + Math.abs(Math.cos(this.stroke)) * 0.03 * this.pull, Math.sin(this.stroke) * 0.2 * this.pull + (this.aboard ? 0 : 0.1), Math.cos(this.stroke) * 0.6 * this.pull);
    g.updateMatrixWorld(true);
    this.lamps[0].at.copy(this.lampHome).applyMatrix4(g.matrixWorld);
    this.foam.visible = this.aboard && this.speed > 0.35;
    if (this.foam.visible) { const u = this.foam.material.uniforms, course = Math.atan2(this.vel.x, this.vel.z); this.foam.position.set(this.at.x, 0.035, this.at.z); this.foam.rotation.y = course; u.uSpeed.value = way * way * 0.8; u.uRun.value = 34; }
  }

  /** You, at the oar, or with your back to it and a line in the water. */
  private pose(dt: number, facing: number | null) {
    const g = this.model!.group, me: CharacterModel = this.player.model, { stand, floor } = SKIFF, fishing = facing !== null;
    const p = new Vector3(stand.x, floor + 0.005, stand.z).applyMatrix4(g.matrixWorld);
    this.player.position.copy(p); me.group.position.copy(p);
    this.player.yaw = fishing ? facing : this.yaw;
    const lean = fishing ? 0 : Math.sin(this.stroke) * this.pull;
    me.group.quaternion.copy(g.quaternion).multiply(new Quaternion().setFromAxisAngle(UP, fishing ? angleDelta(this.yaw, facing) : -0.28 - lean * 0.1));
    const { oar } = this.model!;
    this.hands[0].set(0, 0.015, 1.28).applyMatrix4(oar.matrixWorld); this.hands[1].set(0, 0.015, 1.02).applyMatrix4(oar.matrixWorld);
    me.update(dt, { speed: 0, grounded: true, rising: 0, carrying: fishing, seated: false, steer: 0, ...(fishing ? {} : { hold: { at: this.hands, sure: 1, standing: true } }) });
  }
}
