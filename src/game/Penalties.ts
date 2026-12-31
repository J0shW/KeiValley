import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3, type Scene } from 'three';
import { clamp, lerp } from '../core/math';
import type { Spots } from '../interaction/Spots';
import type { Villager } from '../people/Villager';
import type { CharacterModel } from '../player/CharacterModel';
import { by } from '../world/layout';
import type { State } from './State';

const KICKS = 5, R = 0.11, FLIGHT = 0.55, RUN = 0.42;
/** On the school field, measured from the playground: the ball, you behind it, and the goal. */
const MID = 0.5, SPOT = 6, YOU = { x: -0.75, z: 5 }, /** What the camera looks past: to one side, so you're not in your own way. */ EYE = { x: 1.15, z: 6.3 }, LINE = 12.6, POST = 1.5, BAR = 1.9;
const at = (x: number, z: number, yaw = 0) => by('playground', x, z, yaw);
const FACING = at(0, 0).yaw;

type Result = 'goal' | 'save' | 'post' | 'wide';
const SAYS: Record<Result, string[]> = {
  goal: ['That one was WINDY.', 'I let you have that one.', 'That\'s not fair, I was looking at a bird!', 'How did you do that? Do it again!', 'Okay. That was good.'],
  save: ['SAVED!', 'I saved it with my FACE! It didn\'t even hurt!', 'Kenta! Kenta! Kenta!', 'I\'m a WALL!', 'Did you see that? Did you SEE?'],
  post: ['The post is on my team.', 'DONG.', 'That one doesn\'t count. I wasn\'t ready.'],
  wide: ['I\'ll get it! ...Can you get it?', 'That\'s gone in somebody\'s garden.', 'The goal is over HERE.'],
};
const ENDS = ['None! I saved ALL of them! Do you want another go?', 'One. My gran got two.', 'Two. My gran got two.', 'Three out of five. That\'s more than half!', 'FOUR! I\'m telling Miss Aoi!', 'FIVE! You got FIVE! Can you teach me? Can you teach me now?'];

/**
 * Five kicks at a goal with a small boy in it. A ring wanders over the goalmouth and overshoots;
 * press when it's where you want the ball. Kenta gets most of what comes near him, and few near the posts.
 */
export class Penalties {
  private group = new Group();
  private ball = new Mesh(new SphereGeometry(R, 20, 14), new MeshStandardMaterial({ color: '#f4f1e6', roughness: 0.6 }));
  private ring = new Mesh(new TorusGeometry(0.17, 0.028, 8, 28), new MeshBasicMaterial({ color: '#ff6a3c', depthTest: false, transparent: true, opacity: 0.95 }));
  private phase: 'off' | 'aim' | 'run' | 'fly' | 'after' = 'off';
  private t = 0; private clock = 0;
  private taken = 0; private goals = 0;
  private aim = { x: 0, y: 0 }; private result: Result = 'goal';
  private dive = { x: 0, y: 0 };
  private vel = new Vector3(); private pos = new Vector3();
  onStart: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onUp: (to: Vector3, yaw: number) => void = () => {};
  onSay: (line: string) => void = () => {};
  onKick: () => void = () => {};
  onResult: (r: Result) => void = () => {};
  onEnd: (goals: number, best: boolean) => void = () => {};
  onNobody: () => void = () => {};

  constructor(private state: State, scene: Scene, spots: Spots, private you: CharacterModel, private kenta: Villager, private ground: (x: number, z: number) => number, private mended: () => boolean, private shut: () => boolean) {
    this.ball.castShadow = true; this.ring.renderOrder = 9; this.ring.visible = false;
    this.group.add(this.ball, this.ring); scene.add(this.group);
    const b = at(MID, SPOT - 0.4);
    spots.add({ x: b.x, z: b.z, r: 1.9, prompt: () => (!this.mended() || this.shut() ? null : this.here ? 'Take five penalties against Kenta' : 'Look at the football'), use: () => (this.here ? this.start() : this.onNobody()) });
    this.rest();
  }

  get on() { return this.phase !== 'off'; }
  get prompt() { return this.phase === 'aim' ? `Kick (${this.taken + 1} of ${KICKS})` : null; }
  private get here() { const k = this.kenta, g = at(MID, 8); return k.atWork && Math.hypot(k.position.x - g.x, k.position.z - g.z) < 14; }

  /** In field coordinates, to the world. */
  private put(o: Mesh, x: number, y: number, z: number) { const p = at(x, z); o.position.set(p.x, this.ground(p.x, p.z) + y, p.z); }
  private rest() { this.pos.set(MID, R, SPOT); this.vel.set(0, 0, 0); this.put(this.ball, MID, R, SPOT); }

  private start() {
    this.taken = this.goals = 0; this.clock = Math.random() * 6;
    const p = at(EYE.x, EYE.z);
    this.onStart({ x: p.x, y: this.ground(p.x, p.z), z: p.z, yaw: FACING });
    this.onSay('I\'m in goal! I\'m always in goal!');
    this.ready();
  }
  private ready() { this.phase = 'aim'; this.t = 0; this.rest(); this.keep(0, 0, 0, false); }
  /** Where Kenta is: across the goal, off the ground, and how far over. */
  private keep(x: number, y: number, roll: number, glad: boolean) { const p = at(MID + x, LINE - 0.35, Math.PI); this.kenta.act = { x: p.x, z: p.z, yaw: p.yaw, y, roll, doing: glad ? 'cheer' : 'idle' }; }
  private wander() { const c = this.clock; return { x: 1.95 * Math.sin(c * 1.55), y: 1.08 + 0.95 * Math.sin(c * 2.12 + 0.8) }; }

  kick() {
    if (this.phase !== 'aim') return;
    this.aim = this.wander(); this.phase = 'run'; this.t = 0;
    const { x, y } = this.aim, out = Math.abs(x);
    if (out > POST + 0.12 || y > BAR + 0.12) this.result = 'wide';
    else if (out > POST - 0.09 || y > BAR - 0.1) this.result = 'post';
    else this.result = Math.random() < clamp(0.88 - out * 0.5 - Math.max(0, y - 0.9) * 0.3, 0.06, 0.85) ? 'save' : 'goal';
    // Straight at it, or the wrong way, or not nearly far enough
    this.dive = this.result === 'save' ? { x, y: clamp(y - 0.75, 0, 0.75) } : { x: out > 0.5 && Math.random() < 0.45 ? x * 0.4 : -Math.sign(x || 1) * (0.6 + Math.random() * 0.4), y: 0.15 };
  }

  /** That's enough, finished or not. */
  stop() {
    if (!this.on) return;
    this.forget();
    const p = at(YOU.x, YOU.z); this.onUp(new Vector3(p.x, this.ground(p.x, p.z), p.z), FACING);
  }
  forget() { if (!this.on) return; this.phase = 'off'; this.ring.visible = false; this.kenta.release(); this.rest(); }

  update(dt: number) {
    this.group.visible = this.mended();
    if (!this.on) return;
    this.t += dt;
    this.ring.visible = this.phase === 'aim';
    const g = this.you.group, stand = { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0 };
    if (this.phase === 'aim') {
      this.clock += dt;
      g.rotation.y = FACING + 0.7; const { x, y } = this.wander(); this.put(this.ring, MID + x, Math.max(R, y), LINE); this.ring.rotation.y = FACING;
      const p = at(YOU.x, YOU.z); g.position.set(p.x, this.ground(p.x, p.z), p.z);
      this.you.update(dt, stand);
      // He can't keep still
      this.keep(Math.sin(this.clock * 2.4) * 0.22, Math.abs(Math.sin(this.clock * 4.8)) * 0.05, Math.sin(this.clock * 2.4) * 0.05, false);
      return;
    }
    // Two steps and a swing
    const run = clamp(this.phase === 'run' ? this.t / RUN : 1, 0, 1), p = at(lerp(YOU.x, MID - 0.16, run), lerp(YOU.z, SPOT - 0.42, run)), swing = this.phase === 'run' ? (run - 0.45) / 0.55 : 0;
    g.position.set(p.x, this.ground(p.x, p.z), p.z); g.rotation.y = FACING + 0.7 * (1 - run * 0.6);
    const k = this.phase === 'run' ? (swing > 0 ? lerp(-0.2, -1, Math.min(1, swing * 1.6)) + Math.max(0, swing - 0.7) * 3 : undefined) : this.phase === 'fly' ? Math.min(1, 0.2 + this.t * 7) * (1 - clamp((this.t - 0.2) / 0.3, 0, 1)) : undefined;
    this.you.update(dt, { ...stand, speed: this.phase === 'run' ? 2.6 : 0, kick: k });
    if (this.phase === 'run') { if (this.t >= RUN) { this.phase = 'fly'; this.t = 0; this.onKick(); } return; }
    if (this.phase === 'fly') {
      const u = Math.min(1, this.t / FLIGHT), { x, y } = this.aim, leap = clamp((u - 0.22) / 0.62, 0, 1), ease = leap * leap * (3 - 2 * leap);
      this.pos.set(lerp(MID, MID + x, u), lerp(R, Math.max(R, y), u) + u * (1 - u) * 0.9, lerp(SPOT, LINE - (this.result === 'save' ? 0.25 : 0), u));
      this.put(this.ball, this.pos.x, this.pos.y, this.pos.z); this.ball.rotation.x -= dt * 14;
      this.keep(this.dive.x * ease, this.dive.y * Math.sin(ease * 1.7), Math.sign(this.dive.x) * ease * Math.min(1, Math.abs(this.dive.x)) * 0.95, false);
      if (u < 1) return;
      const { result } = this;
      this.vel.set(result === 'post' ? x * 0.8 : result === 'save' ? x * 0.7 : x * 0.4, result === 'goal' ? 0.2 : 1, { goal: 0.7, save: -2, post: -3.4, wide: 9 }[result]);
      this.phase = 'after'; this.t = 0; this.taken++;
      if (result === 'goal') this.goals++;
      this.onResult(result); this.onSay(SAYS[result][Math.floor(Math.random() * SAYS[result].length)]);
      return;
    }
    // The ball does whatever a ball does; the net stops it, and Kenta gets up
    this.vel.y -= 9.8 * dt; this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < R) { this.pos.y = R; this.vel.y *= -0.45; this.vel.x *= 0.8; this.vel.z *= 0.8; }
    if (this.result === 'goal' && this.pos.z > LINE + 0.42) { this.pos.z = LINE + 0.42; this.vel.z = 0; }
    this.put(this.ball, this.pos.x, this.pos.y, this.pos.z); this.ball.rotation.x -= this.vel.z * dt * 6;
    const down = clamp(1 - this.t / 0.7, 0, 1);
    this.keep(this.dive.x * (this.t < 1.1 ? 1 : 1 - clamp((this.t - 1.1) / 0.5, 0, 1)), this.dive.y * Math.max(0, 1 - this.t * 3.4), Math.sign(this.dive.x) * down * Math.min(1, Math.abs(this.dive.x)) * 0.95, this.t > 0.8 && this.result === 'save');
    if (this.t < 1.75) return;
    if (this.taken < KICKS) { this.ready(); return; }
    const { goals } = this, log = this.state.s.goals, best = goals > (log?.best ?? 0);
    this.state.s.goals = { best: Math.max(goals, log?.best ?? 0), day: log?.day ?? 0 };
    this.stop(); this.onSay(ENDS[goals]); this.onEnd(goals, best);
  }
}
