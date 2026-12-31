import { Vector3 } from 'three';
import { angleDelta, damp } from '../core/math';
import { ALL, groups, Layer, Physics, RAPIER, yielding } from '../core/Physics';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import type { XZ } from '../world/layout';
import type { Hours } from './bonds';
import type { VillagerDef } from './cast';
import { DAYS } from './days';
import type { Paths } from './Paths';
import { propFor } from './props';

const HALF = 0.52, RADIUS = 0.24, WALK = 1.35, HURRY = 2.3;
/** Out of sight, nobody minds how fast they walk. */
const UNSEEN = 80;

const FAR = new Vector3(1e5, 0, 0);
export interface Around {
  player: Vector3; truck: Vector3; /** The way out from under the truck, for anyone who is. */ clear: (p: Vector3) => Vector3 | null; truckVelocity: Vector3; truckSpeed: number;
  horn: boolean; hour: number; raining: boolean; others: Iterable<Villager>;
}

/**
 * Someone who lives here. They keep a timetable and walk to it, busy themselves when they arrive,
 * notice you, get out of the way of the truck, and stop to talk to each other.
 */
export class Villager {
  /** What's been mended, as far as anybody's plans depend on it. */
  static mended: (id: string) => boolean = () => false;
  /** A seat that's been taken by you. */
  static taken: { x: number; z: number } | null = null;
  /** Taken in hand for a game: where they are and how they lean. Their feet are at `y` above the ground. */
  act: { x: number; y: number; z: number; yaw: number; roll: number; doing: Doing; /** `y` is a height in the world, and not above the ground. */ set?: boolean } | null = null;
  private lift = 0;
  readonly model: CharacterModel;
  readonly position = new Vector3();
  talking = false;
  /** Asleep indoors: nobody to see or bump into. */
  indoors = false;
  /** Who they've stopped to chat with. */
  company: Villager | null = null;
  /** Said out loud, over their head. */
  onBark: (v: Villager, what: Bark) => void = () => {};
  private spot = 'day';
  private body: RAPIER.RigidBody;
  private yaw: number;
  private restYaw: number;
  private speed = 0;
  private way: XZ[] = [];
  private doing: Doing = 'idle';
  private business: Doing[] = [];
  private nextBusiness = 3 + Math.random() * 6;
  private greeted = -99;
  private startled = 0;
  private aside: { x: number; z: number; t: number } | null = null;
  private stuck = 0;
  private detour = 0;
  private shadows = true;
  private clock = Math.random() * 10;
  private chatFor = 0;
  private lastChat = -60;
  private cheerFor = 0;
  private prop: Doing | null = null;

  constructor(readonly def: VillagerDef, private physics: Physics, private ground: (x: number, z: number, near?: number) => number, private paths: Paths) {
    this.model = new CharacterModel(def.id, def.look);
    this.yaw = this.restYaw = def.yaw;
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    physics.world.createCollider(yielding(RAPIER.ColliderDesc.capsule(HALF, RADIUS)), this.body);
    this.standAt(def.x, def.z, def.yaw);
  }

  /** Minding the shop, so to speak. */
  get atWork() { return this.spot === 'day' && !this.indoors && !this.way.length; }
  /** Sat down somewhere, and staying there. */
  get sitting() { return !this.indoors && this.seat > 0; }
  get walking() { return this.way.length > 0; }
  get heading() { return this.yaw; }
  get tall() { return 1.72 * (this.def.look.height ?? 1) * (this.def.look.child ? 0.72 : 1); }

  /** Where they ought to be by now. They set off on foot; `instantly` is for when time has jumped. */
  follow(hour: number, player: Vector3, wanted: boolean, instantly = false, upLate = false) {
    if (this.gone) return;
    const d = DAYS[this.def.id], within = (a: number, b: number) => (a < b ? hour >= a && hour < b : hour >= a || hour < b);
    const firm = d.hours.findIndex((h) => h.firm && Villager.mended(h.needs!)), i = firm >= 0 ? firm : wanted ? -1 : d.hours.findIndex((h) => !h.firm && within(h.from, h.to) && (!h.needs || Villager.mended(h.needs)) && !(h.seat && Villager.taken && Math.hypot(h.x - Villager.taken.x, h.z - Villager.taken.z) < 0.5)), asleep = firm < 0 && !wanted && !upLate && !!d.bed && within(...d.bed);
    const spot = asleep ? 'bed' : i < 0 ? 'day' : `h${i}`;
    if ((spot === this.spot && !instantly) || this.talking || this.act) return;
    const waking = this.indoors && !asleep, to: Hours | null = d.hours[i] ?? null, x = to?.x ?? this.def.x, z = to?.z ?? this.def.z, yaw = to?.yaw ?? this.def.yaw;
    this.spot = spot;
    this.company = null;
    if (asleep) {
      // Slip indoors once nobody is looking
      if (instantly || this.position.distanceTo(player) > 26) this.vanish(true); else this.spot = 'turning in';
      return;
    }
    this.business = to?.doing ? [to.doing].flat() : this.def.doing ?? [];
    this.doing = 'idle';
    this.restYaw = yaw;
    if (waking || instantly) { this.vanish(false); this.standAt(x, z, yaw); return; }
    this.way = this.paths.between([this.position.x, this.position.z], [x, z]);
  }
  private vanish(on: boolean) { this.indoors = on; this.body.setEnabled(!on); if (on) this.way = []; }

  /** Leave the timetable for a special occasion. */
  gather(x: number, z: number, yaw: number) { this.spot = 'away'; this.vanish(false); this.business = ['cheer', 'drink', 'idle']; this.standAt(x, z, yaw); }

  /** Off somewhere behind a wheel, and not to be found on foot. */
  set absent(on: boolean) { if (on) { this.act = null; this.gone = true; this.vanish(true); } else if (this.gone) { this.gone = false; } }
  private gone = false;
  /** Straight back to wherever they ought to be by now. For when nobody can see. */
  goHome(hour: number) { if (this.gone) return; this.act = null; this.lift = 0; this.model.group.rotation.z = 0; this.spot = ''; this.follow(hour, FAR, false, true); }

  /** Out from under the truck, at once. For when they and it have both just been put somewhere. */
  makeWay(clear: Around['clear']) { const to = this.indoors || this.act ? null : clear(this.position); if (to) this.standAt(to.x, to.z, this.restYaw); }

  private standAt(x: number, z: number, yaw: number) {
    this.way = [];
    this.position.set(x, this.ground(x, z), z);
    this.yaw = this.restYaw = yaw;
    this.sync(true);
  }

  private sync(jump = false) {
    const at = { x: this.position.x, y: this.position.y + HALF + RADIUS, z: this.position.z };
    if (jump) this.body.setTranslation(at, true); else this.body.setNextKinematicTranslation(at);
    this.model.group.position.copy(this.position); this.model.group.position.y += this.lift;
    this.model.group.rotation.set(0, this.yaw, 0);
  }

  /** The seat they've got to, if that's what they were heading for. */
  private get seat() { if (this.way.length || this.aside || this.cheerFor > 0 || !this.spot.startsWith('h')) return 0; const h = DAYS[this.def.id].hours[+this.spot.slice(1)]; return h.seat && Math.hypot(h.x - this.position.x, h.z - this.position.z) < 0.45 ? h.seat : 0; }
  /** Back to whatever they were doing. */
  release() { if (!this.act) return; const { x, z, yaw } = this.act; this.act = null; this.position.set(x, this.ground(x, z), z); this.yaw = yaw; this.way = [this.home()]; this.sync(true); }

  /** Taken out of the day altogether to be somewhere in particular, and afterwards left standing outside to walk home. */
  attend(act: Villager['act'], after?: { x: number; z: number; yaw: number }) {
    this.vanish(false); this.act = act; this.company = null; this.aside = null;
    if (act) this.position.set(act.x, act.y, act.z);
    if (after) { this.lift = 0; this.gather(after.x, after.z, after.yaw); this.model.group.rotation.z = 0; }
  }

  /** Good news. */
  cheer() { this.cheerFor = 2.6; }

  /** Anything solid ahead, at about waist height? */
  private blocked(yaw: number, reach: number) {
    const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, from = { x: this.position.x + dir.x * 0.3, y: this.position.y + 0.55, z: this.position.z + dir.z * 0.3 };
    return !!this.physics.world.castRay(new RAPIER.Ray(from, dir), reach, true, undefined, groups(ALL, ALL & ~Layer.Player), undefined, this.body);
  }

  update(dt: number, a: Around) {
    this.clock += dt;
    if (this.indoors) { this.model.group.visible = false; return; }
    const away = this.position.distanceTo(a.player);
    this.model.group.visible = away < 130;
    if (away > UNSEEN) { this.amble(dt); return; }
    this.model.detail(away);
    if (this.shadows !== away < 45) this.model.shadows = this.shadows = away < 45;

    if (this.act) {
      const { act } = this;
      this.position.set(act.x, act.set ? act.y : this.ground(act.x, act.z), act.z); this.yaw = act.yaw; this.lift = act.set ? 0 : act.y; this.sync(true);
      this.model.group.rotation.z = act.roll;
      if (this.prop) { this.prop = null; this.model.hold(null); }
      this.model.update(dt, { speed: 0, grounded: act.set || act.y < 0.02, rising: 0, carrying: false, seated: false, steer: 0, doing: act.doing });
      return;
    }
    const out = a.clear(this.position);
    if (out) { // slide along the side of it, or be nudged off by it
      const dx = out.x - this.position.x, dz = out.z - this.position.z, k = Math.min(1, ((2.5 + Math.abs(a.truckSpeed)) * dt) / (Math.hypot(dx, dz) || 1));
      this.position.x += dx * k; this.position.z += dz * k;
    }
    if (out && !this.talking && !this.way.length && Math.abs(a.truckSpeed) < 1.2) this.aside = { x: out.x, z: out.z, t: 2.2 };
    this.minding(dt, a, away);
    const toPlayer = Math.atan2(a.player.x - this.position.x, a.player.z - this.position.z), noticed = away < 5.5;
    let want = this.restYaw, go = 0;
    if (this.talking) { want = toPlayer; this.company = null; }
    else if (this.aside) {
      const dx = this.aside.x - this.position.x, dz = this.aside.z - this.position.z;
      want = Math.atan2(dx, dz);
      go = Math.hypot(dx, dz) > 0.2 ? HURRY : 0;
      if (!go) want = Math.atan2(a.truck.x - this.position.x, a.truck.z - this.position.z);
      if ((this.aside.t -= dt) < 0) { this.aside = null; if (!this.way.length) this.way = [this.home()]; }
    } else if (this.cheerFor > 0) { if (away < 40) want = toPlayer; } // nobody cheers on the march
    else if (this.company) want = Math.atan2(this.company.position.x - this.position.x, this.company.position.z - this.position.z);
    else if (this.way.length) {
      const [x, z] = this.way[0], dx = x - this.position.x, dz = z - this.position.z, left = Math.hypot(dx, dz), last = this.way.length === 1;
      if (left < (last ? 0.2 : 1.3)) { this.way.shift(); this.stuck = 0; }
      else {
        want = Math.atan2(dx, dz);
        go = last ? Math.min(WALK, 0.4 + left) : a.raining ? WALK * 1.25 : WALK;
        if (noticed && away < 1.6 && Math.abs(angleDelta(want, toPlayer)) < 0.7) go = 0; // wait, politely
        // Feel for a way round whatever is in front
        this.stuck -= dt;
        if (this.stuck < 0) {
          this.stuck = 0.2; this.detour = 0;
          const reach = Math.min(1.1, left);
          if (this.blocked(want, reach)) for (const t of [0.6, -0.6, 1.15, -1.15, 1.8, -1.8]) if (!this.blocked(want + t, 1)) { this.detour = t; this.stuck = 0.55; break; }
        }
        want += this.detour;
      }
    }
    const { seat } = this;
    if (seat) want = this.restYaw;
    this.lift += ((seat ? seat + 0.035 - SITTING * (this.def.look.height ?? 1) * (this.def.look.child ? 0.72 : 1) : 0) - this.lift) * damp(5, dt);
    this.yaw += angleDelta(this.yaw, want) * damp(this.talking ? 5 : go ? 6 : 3, dt);
    this.speed += (go - this.speed) * damp(6, dt);
    if (this.speed > 0.02) {
      this.position.x += Math.sin(this.yaw) * this.speed * dt;
      this.position.z += Math.cos(this.yaw) * this.speed * dt;
    }
    this.position.y += (this.ground(this.position.x, this.position.z, this.position.y) - this.position.y) * damp(16, dt);
    this.sync();

    const chat = this.company && Math.floor(this.clock / 3.1) % 2 === (this.def.id < this.company.def.id ? 0 : 1);
    const gaze = this.startled > 0 || noticed || (this.greeted > this.clock - 4 && away < 14) ? angleDelta(this.yaw, toPlayer) : 0, still = (!this.talking || !!seat) && !this.way.length && !this.company && !this.aside;
    let doing: Doing = still ? this.doing : 'idle';
    if (this.cheerFor > 0) { this.cheerFor -= dt; doing = 'cheer'; }
    else if (this.greeted > this.clock - 2.2 && !this.talking) doing = 'wave';
    if (a.raining && (doing === 'sweep' || doing === 'dig' || doing === 'write' || doing === 'stretch')) doing = 'idle';
    const need = this.speed < 0.3 && ['sweep', 'dig', 'drink', 'write'].includes(doing) ? doing : null;
    if (need !== this.prop) { this.prop = need; this.model.hold(need ? propFor(need) : null); }
    this.model.update(dt, {
      speed: this.speed, grounded: true, rising: 0, carrying: false, seated: false, perched: !!seat, steer: 0, doing,
      talking: this.talking || chat ? 1 : 0, umbrella: a.raining, gaze: Math.abs(gaze) < 1.9 ? gaze : 0,
    });
  }

  private home(): XZ { const h = this.spot.startsWith('h') ? DAYS[this.def.id].hours[+this.spot.slice(1)] : null; return h ? [h.x, h.z] : [this.def.x, this.def.z]; }

  /** Far away, just get there. */
  private amble(dt: number) {
    let left = WALK * 7 * dt;
    while (this.way.length && left > 0) {
      const [x, z] = this.way[0], dx = x - this.position.x, dz = z - this.position.z, d = Math.hypot(dx, dz);
      if (d <= left) { this.position.set(x, 0, z); left -= d; this.way.shift(); if (!this.way.length) this.yaw = this.restYaw; }
      else { this.position.x += (dx / d) * left; this.position.z += (dz / d) * left; this.yaw = Math.atan2(dx, dz); left = 0; }
    }
    this.position.y = this.ground(this.position.x, this.position.z);
    if (this.spot === 'turning in') { this.spot = 'bed'; this.vanish(true); }
    this.sync(true);
  }

  /** What they notice, and what they decide to do about it. */
  private minding(dt: number, a: Around, away: number) {
    if (this.spot === 'turning in' && away > 26) { this.spot = 'bed'; this.vanish(true); return; }
    // The truck: step well clear if it's coming this way
    this.startled -= dt;
    const fast = Math.abs(a.truckSpeed), dx = this.position.x - a.truck.x, dz = this.position.z - a.truck.z, gap = Math.hypot(dx, dz);
    if (fast > 1.2 && gap < 16 && !this.talking) {
      const vx = a.truckVelocity.x / fast, vz = a.truckVelocity.z / fast, ahead = dx * vx + dz * vz, off = dx * vz - dz * vx;
      if (ahead > -1 && ahead < 3 + fast * 1.5 && Math.abs(off) < 1.9) {
        const s = off >= 0 ? 1 : -1, move = 2.6 - Math.abs(off);
        if (!this.aside && ahead < 9 && fast > 6) { this.startled = 2; this.onBark(this, 'jump'); }
        this.aside = { x: this.position.x + vz * s * move, z: this.position.z - vx * s * move, t: 2.2 };
        this.company = null;
      }
    }
    if (a.horn && gap < 26 && this.clock - this.greeted > 6 && !this.talking) { this.greeted = this.clock; this.onBark(this, 'horn'); }
    // A wave the first time you come by in a while
    if (away < 9 && this.clock - this.greeted > 95 && !this.talking) {
      const facing = Math.abs(angleDelta(this.yaw, Math.atan2(a.player.x - this.position.x, a.player.z - this.position.z)));
      if (facing < 1.7) { this.greeted = this.clock; this.onBark(this, 'hello'); }
    }
    // Pass the time of day with whoever is nearby
    if (this.company) {
      if ((this.chatFor -= dt) < 0 || this.company.company !== this || this.company.position.distanceTo(this.position) > 4) { this.company = null; this.lastChat = this.clock; }
      else if (Math.random() < dt * 0.12 && away < 13) this.onBark(this, 'chat');
    } else if (!this.talking && !this.aside && this.clock - this.lastChat > 40) for (const o of a.others) {
      if (o === this || o.indoors || o.talking || o.company || o.aside || o.clock - o.lastChat < 40 || o.position.distanceToSquared(this.position) > 8.5) continue;
      this.company = o; o.company = this; this.chatFor = o.chatFor = 9 + Math.random() * 9;
      if (away < 13) this.onBark(this, 'chat');
      break;
    }
    // Otherwise find something to do
    if ((this.nextBusiness -= dt) < 0) {
      const rest = this.doing !== 'idle' && this.doing !== 'sit' && Math.random() < 0.45;
      this.doing = rest || !this.business.length ? 'idle' : this.business[Math.floor(Math.random() * this.business.length)];
      this.nextBusiness = this.doing === 'idle' ? 3 + Math.random() * 5 : this.doing === 'stretch' ? 4 : 8 + Math.random() * 12;
    }
  }
}
export type Bark = 'hello' | 'horn' | 'jump' | 'chat';
