import { Group, Mesh, MeshStandardMaterial, Vector3, type Scene } from 'three';
import { BATHER } from '../people/cast';
import { propFor } from '../people/props';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Dust } from '../world/Dust';
import { by } from '../world/layout';
import { season } from '../world/Season';
import type { Spots } from '../interaction/Spots';
import type { State } from './State';

type RestId = 'coffee' | 'view' | 'garden' | 'bath';
interface At { x: number; z: number; yaw: number }
interface Rest {
  id: RestId;
  /** The repair that made it possible. */
  fix: string;
  /** Where you walk up to, and where you are again afterwards. */
  from: At; r: number;
  /** Where you settle, and how high the seat is. */
  at: At; seat: number;
  doing: Doing;
  /** Which way to look, off to the side of straight ahead, and how far down. */
  side: number; pitch: number;
}
export const COFFEE = 350;
const RESTS: Rest[] = [
  { id: 'coffee', fix: 'cafeseats', from: by('cafe', 3.5, 3.1, 0.6), r: 1.8, at: by('cafe', 4.66, 3.27, -0.07), seat: 0.475, doing: 'drink', side: 0.35, pitch: 0.2 },
  { id: 'view', fix: 'passrail', from: by('passview', 5, -4.34, Math.PI), r: 1.9, at: by('passview', 5, -4.36, Math.PI), seat: 0, doing: 'lean', side: 0.22, pitch: 0.06 },
  { id: 'garden', fix: 'seagarden', from: { x: -6.17, z: 147.5, yaw: 0 }, r: 1.7, at: { x: -6.17, z: 146.62, yaw: 0 }, seat: 0.465, doing: 'sit', side: 0.3, pitch: 0.14 },
  // In up to the chin, so the seat is well below the ground
  { id: 'bath', fix: 'landslip', from: by('onsen', 5.4, 2.4, Math.PI), r: 2.4, at: by('onsen', 9.3, -2.7, -0.12), seat: -0.25, doing: 'sit', side: 0.1, pitch: 0.2 },
];
const SURFACE = 0.34;

/** Places you mended, to stop at for a while: a chair, a rail, a bench, a bath. */
export class Rests {
  private now: Rest | null = null;
  private t = 0;
  private bather: CharacterModel | null = null;
  private puff = 0;
  private sipped = 0;
  onSettle: (at: { x: number; y: number; z: number; yaw: number }, side: number, pitch: number) => void = () => {};
  onUp: (to: Vector3, yaw: number) => void = () => {};
  /** Sat down, by way of a fade. */
  onChoose: (settle: () => void) => void = () => {};
  /** A thought, once you've been there a moment. */
  onThought: (line: string, stamp: string) => void = () => {};
  onBath: () => void = () => {};
  onCoffee: (first: boolean) => boolean = () => true;

  constructor(private state: State, private scene: Scene, spots: Spots, private you: CharacterModel, private dust: Dust, private ground: (x: number, z: number) => number, private hour: () => number, private mended: (id: string) => boolean, private shut: () => boolean) {
    for (const r of RESTS) spots.add({ x: r.from.x, z: r.from.z, r: r.r, seat: true, prompt: () => (this.mended(r.fix) && !this.shut() ? this.ask(r) : null), use: () => this.choose(r) });
  }

  get on() { return !!this.now; }
  get log() { const s = this.state.s, l = (s.sat ??= { day: s.day, at: [] }); if (l.day !== s.day) { l.day = s.day; l.at = []; } return l; }

  private ask(r: Rest) {
    const h = this.hour();
    if (r.id === 'coffee') return h < 7.5 || h >= 18 ? null : this.log.coffee ? `Sit down for a coffee (¥${COFFEE})` : 'Sit down for that coffee';
    if (r.id === 'view') return 'Lean on the rail and look out';
    if (r.id === 'garden') return 'Sit down for a while';
    if (h < 6 || h >= 23) return null;
    void this.dressed.refine(); // so it's here by the time you're in
    return 'Have a bath';
  }
  private choose(r: Rest) {
    if (r.id === 'coffee') { if (!this.onCoffee(!this.log.coffee)) return; this.log.coffee = true; }
    this.onChoose(() => this.settle(r));
  }

  /** You, with your hat off and a towel on your head, which is how it's done. */
  private get dressed() {
    if (this.bather) return this.bather;
    const m = (this.bather = new CharacterModel('bather', BATHER)); m.lead = true; m.detail(0);
    const towel = new Group(), cloth = new MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.95 });
    for (const [y, w, turn] of [[0, 0.17, 0], [0.024, 0.15, 0.08]]) { const f = new Mesh(new RoundedBoxGeometry(w, 0.026, 0.115, 3, 0.011).rotateY(turn).translate(0, y, 0), cloth); f.castShadow = true; towel.add(f); }
    towel.position.set(0, 0.263, 0.008); towel.rotation.x = -0.06; m.wear(towel);
    return m;
  }

  private settle(r: Rest) {
    this.now = r; this.t = this.puff = 0; this.sipped = 0;
    const { x, z, yaw } = r.at, y = this.ground(x, z) + (r.seat ? r.seat + 0.035 - SITTING : 0);
    this.onSettle({ x, y, z, yaw }, r.side, r.pitch);
    this.you.hold(r.id === 'coffee' ? propFor('drink') : null);
    if (r.id !== 'bath') return;
    const b = this.dressed; void b.refine(); void b.sketch();
    b.group.position.set(x, y, z); b.group.rotation.set(0, yaw, 0); this.scene.add(b.group);
    this.you.group.visible = false;
    this.onBath();
  }
  rise() {
    const r = this.now; if (!r) return;
    this.forget();
    this.onUp(new Vector3(r.from.x, this.ground(r.from.x, r.from.z), r.from.z), r.id === 'bath' ? r.from.yaw + Math.PI : r.from.yaw);
  }
  forget() { if (!this.now) return; this.now = null; this.you.hold(null); this.you.group.visible = true; this.bather?.group.removeFromParent(); }

  update(dt: number) {
    const r = this.now; if (!r) return;
    const before = this.t; this.t += dt;
    let doing = r.doing;
    // A cup of coffee is only so big
    if (r.id === 'coffee') { this.sipped += dt; if (this.sipped > 42) { doing = 'sit'; if (this.sipped - dt <= 42) this.you.hold(null); } }
    const pose = { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, perched: r.seat !== 0, steer: 0, doing };
    if (r.id === 'bath') {
      this.dressed.update(dt, pose);
      if ((this.puff -= dt) < 0) {
        this.puff = 0.09;
        const a = Math.random() * 6.28, q = Math.sqrt(Math.random()), p = by('onsen', 7.4 + Math.cos(a) * q * 2.9, -1.6 + Math.sin(a) * q * 2.3);
        this.dust.emit(new Vector3(p.x, this.ground(p.x, p.z) + SURFACE + 0.05, p.z), new Vector3((Math.random() - 0.5) * 0.12, 0.22 + Math.random() * 0.16, 0.05), '#f4f7f5', 0.7 + Math.random() * 0.5, 0.34, 3.4);
      }
    } else this.you.update(dt, pose);
    if (before < 5 && this.t >= 5 && !this.log.at.includes(r.id)) { this.log.at.push(r.id); this.onThought(this.thought(r.id), { coffee: '珈', view: '峠', garden: '庭', bath: '湯' }[r.id]); }
  }

  private thought(id: RestId) {
    const h = this.hour(), night = h >= 19 || h < 5, late = h >= 16.5 && !night, early = h < 9.5 && !night, day = this.state.s.day, pick = (...a: string[]) => a[day % a.length], s = season.id;
    if (id === 'coffee') return pick('The cup is hot, the chair wobbles a bit, and nobody needs you for ten minutes.', 'Sachiko looked over to see if you were still sitting down. You were.', 'You can hear three conversations from here. One of them is about you.');
    if (id === 'view') return night ? 'The valley is a handful of lights. One of them is moving, very slowly.' : early ? 'Mist in the bottom of the valley, like milk in a saucer.' : late ? pick('The sun is going down into the sea, taking its time.', 'Your grandfather must have stopped here. Everybody stops here.') : pick('You can see the road you came up. It looks like somebody dropped it.', 'All that way down, and then the sea.', 'The truck ticks as it cools. It has earned it.');
    if (id === 'garden') return night ? 'The string of lights moves a little when the wind does.' : late ? 'People come down about now, when the shutters are shut.' : s === 'summer' ? 'Something in the beds smells wonderful. Haru would know what.' : pick('Forty years of people stood here waiting to leave.', 'A gull is looking at your shoes.');
    return s === 'winter' ? 'Your nose is freezing. The rest of you has never been better.' : night ? 'Steam going up past the stars.' : s === 'autumn' ? 'A red leaf comes across the water, in no hurry.' : pick('Every bump in the road, going out of your shoulders one at a time.', 'Setsu says ten minutes is polite, and an hour is better.', 'You can see the big bridge from here. You came over that. It feels like somebody else did.');
  }
}
