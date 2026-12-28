import { type Scene, Vector3 } from 'three';
import type { Spots } from '../interaction/Spots';
import { Beast } from '../world/Beast';
import type { Dust } from '../world/Dust';
import { by } from '../world/layout';
import type { Visitor } from './Fox';
import { CROPS, GOODS, type CropId } from './goods';
import type { State } from './State';

/** Chased off this many times, he brings the reason. */
export const TRUCE = 3;
const FENCE = 14.6;
const at = (x: number, z: number) => by('farm', x, z);
const FAR = [at(-30, 17), /* round the power pole */ at(-10.4, 17.9)], HOLE = -3, FRONT = at(HOLE, FENCE + 0.75), BACK = at(HOLE - 0.3, FENCE + 3), OVER = at(HOLE, FENCE - 0.9), NOSE = at(HOLE, FENCE);

type Doing = 'away' | 'coming' | 'sniffing' | 'backing' | 'charging' | 'stunned' | 'rooting' | 'leaving' | 'fleeing';

/** The boar at Tomoe's fence. Some nights he tries it. He isn't sorry. */
export class Boar {
  private him: Beast | null = null; private young: Beast[] = [];
  private doing: Doing = 'away'; private t = 0; private tries = 0; private leg = 0; private fed = false;
  onThud: (at: Vector3) => void = () => {};
  onGrunt: () => void = () => {};
  /** Off he goes. Says how many nights that makes. */
  onShoo: (times: number) => void = () => {};
  onYoung: () => void = () => {};
  onGiveUp: () => void = () => {};
  onFeed: (what: CropId) => void = () => {};

  constructor(private state: State, private scene: Scene, spots: Spots, private dust: Dust, private ground: (x: number, z: number) => number, private mended: () => boolean) {
    spots.add({ ...OVER, r: 2.2, prompt: () => { const v = this.veg; return this.doing === 'rooting' && !this.fed && v ? `Roll a ${GOODS[v].name} under the fence` : null; }, use: () => { const v = this.veg; if (v && this.state.take(v, 1)) { this.fed = true; this.t = 0; this.log.fed = this.state.s.day; this.onFeed(v); } } });
  }
  get log() { return (this.state.s.boar ??= { times: 0, day: 0 }); }
  get truce() { return this.log.times >= TRUCE; }
  get about() { return this.doing !== 'away'; }
  get pos() { return this.him?.at; }
  private get veg() { return (Object.keys(CROPS) as CropId[]).find((c) => this.state.has(c)); }
  forget() { this.gone(); }

  update(v: Visitor) {
    const { dt } = v, { log } = this, me = v.driving ? v.truck : v.you, near = Math.hypot(me.x - NOSE.x, me.z - NOSE.z);
    if (this.doing === 'away') {
      if (!this.mended() || !v.calm || (v.hour < 19 && v.hour >= 4) || near > 60 || near < 9 || log.day === this.state.s.day) return;
      this.him ??= new Beast('boar', this.scene, 1.12);
      if (this.truce && !this.young.length) this.young = [0.36, 0.33, 0.38].map((s) => new Beast('piglet', this.scene, s));
      const p = FAR[0]; this.him.place(p.x, this.ground(p.x, p.z), p.z, 0);
      this.young.forEach((y, i) => y.place(p.x - 1 - i * 0.6, this.ground(p.x, p.z), p.z + (i - 1) * 0.5, 0));
      this.leg = 1; this.tries = 0; this.fed = false; this.next('coming');
    }
    const b = this.him!, gap = Math.hypot(me.x - b.at.x, me.z - b.at.z), inside = !v.driving && this.behind(v.you), go = (to: { x: number; z: number }, pace: number) => b.go(to.x, to.z, pace, dt, this.ground);
    this.t += dt; b.gaze = 0;
    // He minds you on his side of the fence, and anything with a horn
    const scared = (v.horn && gap < 40) || (v.driving && Math.abs(v.truckSpeed) > 1 && gap < 11) || (!v.driving && gap < (this.truce ? (inside ? 0.7 : 3.2) : inside ? 3.3 : 5.5)) || (!v.driving && v.pace > 3.4 && gap < 7);
    if (scared && this.doing !== 'fleeing' && this.doing !== 'leaving') { this.next('fleeing'); this.onGrunt(); if (!this.truce) { log.times++; log.day = this.state.s.day; this.onShoo(log.times); } }
    switch (this.doing) {
      case 'coming': b.mood = 'idle'; if (go(this.leg < FAR.length ? FAR[this.leg] : FRONT, 1.3)) { if (this.leg++ >= FAR.length) { this.next(this.truce ? 'rooting' : 'sniffing'); if (this.truce && !log.young) { log.young = true; this.onYoung(); } } } break;
      case 'sniffing': b.rest(dt); b.turn(this.facing(b), dt); b.mood = 'root'; if (this.t > 5) { this.onGrunt(); this.next('backing'); } break;
      case 'backing': { // Backwards, without taking his eyes off it
        const dx = BACK.x - b.at.x, dz = BACK.z - b.at.z, d = Math.hypot(dx, dz); b.mood = 'alert'; b.turn(this.facing(b), dt);
        b.speed = d > 0.15 ? -0.7 : 0; if (d > 0.15) { b.at.x += (dx / d) * 0.7 * dt; b.at.z += (dz / d) * 0.7 * dt; b.at.y = this.ground(b.at.x, b.at.z); } else if (this.t > 5) this.next('charging'); break; }
      case 'charging': b.mood = 'alert'; go(FRONT, 5.5); if (Math.hypot(FRONT.x - b.at.x, FRONT.z - b.at.z) < 0.35) {
        b.speed = 0; this.tries++; const y = this.ground(FRONT.x, FRONT.z);
        for (let i = 0; i < 9; i++) this.dust.emit(new Vector3(FRONT.x + (Math.random() - 0.5), y + 0.1, FRONT.z + (Math.random() - 0.5) * 0.6), new Vector3((Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.9), '#8d7d62', 0.35, 0.4, 1.2);
        this.onThud(b.at); this.next('stunned');
      } break;
      case 'stunned': b.rest(dt); b.mood = 'idle'; b.gaze = Math.sin(this.t * 5) * 0.4; if (this.t > 4) { if (this.tries >= 3) { log.day = this.state.s.day; this.onGiveUp(); this.next('leaving'); } else this.next('sniffing'); } break;
      case 'rooting': b.rest(dt); b.turn(this.facing(b) + 0.5, dt, 1.5); b.mood = this.t % 6 > 4.6 ? 'alert' : 'root'; if (this.t > (this.fed ? 14 : 75)) { log.day = this.state.s.day; this.next('leaving'); } break;
      case 'leaving': case 'fleeing': { b.mood = 'idle'; const to = FAR[Math.max(0, this.leg - 1)] ?? FAR[0]; this.leg = Math.min(this.leg, FAR.length); if (go(to, this.doing === 'leaving' ? 1.4 : 6) && --this.leg <= 0) { log.day = this.state.s.day; this.gone(); return; } break; }
    }
    b.update(dt);
    // Three stripes of trouble, never quite where they were told to be
    this.young.forEach((y, i) => {
      const rooting = this.doing === 'rooting', a = rooting ? i * 2.1 + Math.floor(this.t / 3 + i * 0.4) * 1.7 : b.yaw + Math.PI + (i - 1) * 0.5, r = rooting ? 0.9 + ((i * 7 + Math.floor(this.t / 3 + i * 0.4)) % 3) * 0.3 : 1.1 + i * 0.35;
      let x = b.at.x + Math.sin(a) * r, z = b.at.z + Math.cos(a) * r;
      if (rooting && this.behind({ x, z }, -0.35)) { x = b.at.x - Math.sin(a) * r; z = b.at.z - Math.cos(a) * r; }
      y.mood = y.go(x, z, this.doing === 'fleeing' ? 6.2 : 1.7, dt, this.ground) ? 'root' : 'idle'; y.update(dt);
    });
    if (near > 85) this.gone();
  }
  private facing(b: Beast) { return Math.atan2(OVER.x - b.at.x, OVER.z - b.at.z); }
  /** On the farm side of the fence. */
  private behind(p: { x: number; z: number }, slack = 0) { const n = at(HOLE, FENCE + 1), dx = n.x - NOSE.x, dz = n.z - NOSE.z; return (p.x - NOSE.x) * dx + (p.z - NOSE.z) * dz < -slack; }
  private next(d: Doing) { this.doing = d; this.t = 0; }
  private gone() { this.doing = 'away'; for (const b of [this.him, ...this.young]) if (b) b.group.visible = false; }
}
