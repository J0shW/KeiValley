import { Group, Mesh, MeshStandardMaterial, Vector3, type Scene } from 'three';
import { BATHER } from '../people/cast';
import { cone, propFor } from '../people/props';
import { CharacterModel, type Doing } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, damp, lerp } from '../core/math';
import type { Dust } from '../world/Dust';
import { by, PADDY_BENCH, SHELTER } from '../world/layout';
import { season, type SeasonId } from '../world/Season';
import type { Spot, Spots } from '../interaction/Spots';
import { Villager } from '../people/Villager';
import { seating, type Place } from '../world/seats';
import type { State } from './State';
import { DRIFTWOOD } from './Islets';

type RestId = 'coffee' | 'view' | 'garden' | 'bath' | 'cone' | 'stop' | 'tower' | 'paddy' | 'drift' | 'seat';
interface At { x: number; z: number; yaw: number; /** Top of the seat, if it's known. */ y?: number }
interface Rest {
  id: RestId;
  /** The repair that made it possible. */
  fix: string;
  /** Where you walk up to, and where you are again afterwards. */
  from: At; r: number;
  /** Where you settle, and how high the seat is. */
  at: At; seat: number; /** Up some stairs, by this much. */ up?: number;
  doing: Doing;
  /** Which way to look, off to the side of straight ahead, and how far down. */
  side: number; pitch: number;
  /** Any seat within this far of `at` will do. */
  within?: number;
}
/** How far out from the middle of the lighthouse you stand. */
const GALLERY = 1.42;
export const COFFEE = 350, CONE = 280;
/** The station sells whatever is growing. */
const CONES: Record<SeasonId, [string, string]> = { spring: ['cherry blossom', '#f3c3cf'], summer: ['melon', '#cfe3a0'], autumn: ['chestnut', '#d9b48c'], winter: ['yuzu', '#f4e3a0'] };
const off = (o: { x: number; z: number }, r: number, x: number, z: number, yaw = 0): At => ({ x: o.x + x * Math.cos(r) + z * Math.sin(r), z: o.z - x * Math.sin(r) + z * Math.cos(r), yaw: r + yaw });
const RESTS: Rest[] = [
  { id: 'coffee', fix: 'cafeseats', from: by('cafe', 2.4, 4.6, 0.6), r: 1.8, within: 7.6, at: by('cafe', 0.8, 4.4), seat: 0.475, doing: 'drink', side: 0.35, pitch: 0.2 },
  { id: 'view', fix: 'passrail', from: by('passview', 5, -4.34, Math.PI), r: 1.9, at: by('passview', 5, -4.36, Math.PI), seat: 0, doing: 'lean', side: 0.22, pitch: 0.06 },
  { id: 'garden', fix: 'seagarden', within: 5, from: { x: -6.17, z: 147.5, yaw: 0 }, r: 1.7, at: { x: -6.17, z: 146.62, yaw: 0 }, seat: 0.465, doing: 'sit', side: 0.3, pitch: 0.14 },
  // In up to the chin, so the seat is well below the ground
  { id: 'bath', fix: 'landslip', from: by('onsen', 5.4, 2.4, Math.PI), r: 2.4, at: by('onsen', 9.3, -2.7, -0.12), seat: -0.25, doing: 'sit', side: 0.1, pitch: 0.2 },
  { id: 'cone', fix: 'stationseats', within: 4.6, from: by('station', -8.9, 4.9, 0.5), r: 1.9, at: by('station', -7.54, 5.27, -0.07), seat: 0.475, doing: 'drink', side: 0.35, pitch: 0.2 },
  { id: 'stop', fix: 'busstop', within: 1.6, from: off(SHELTER, SHELTER.rot, -0.3, 0.7), r: 1.8, at: off(SHELTER, SHELTER.rot, -0.35, -0.5), seat: 0.495, doing: 'sit', side: 2.5, pitch: 0.12 },
  { id: 'tower', fix: 'lamp', from: by('lighthouse', 0, 5, 0), r: 2.4, at: by('lighthouse', 0, -GALLERY, Math.PI), seat: 0, up: 9.575, doing: 'lean', side: 1.2, pitch: 0.16 },
  { id: 'drift', fix: 'skiff', from: off(DRIFTWOOD, DRIFTWOOD.yaw, 0.2, 1), r: 1.9, at: off(DRIFTWOOD, DRIFTWOOD.yaw, 0.2, 0.04), seat: 0.42, doing: 'sit', side: 0.3, pitch: 0.14 },
  { id: 'paddy', fix: 'paddylights', within: 1.4, from: off(PADDY_BENCH, PADDY_BENCH.yaw, 0, 1), r: 1.9, at: off(PADDY_BENCH, PADDY_BENCH.yaw, 0.4, 0.05), seat: 0.465, doing: 'sit', side: 0.3, pitch: 0.12 },
];
/** And anywhere else there's something to sit on. */
const ANYWHERE: Rest = { id: 'seat', fix: '', from: { x: 0, z: 0, yaw: 0 }, r: 1.6, at: { x: 0, z: 0, yaw: 0 }, seat: 0.465, doing: 'sit', side: 0.3, pitch: 0.14 };
const SURFACE = 0.34;

/** Places you mended, to stop at for a while: a chair, a rail, a bench, a bath. */
export class Rests {
  private now: Rest | null = null;
  private t = 0;
  private bather: CharacterModel | null = null;
  private puff = 0;
  private round = 0; private stroll = 0;
  onMove: (at: Vector3) => void = () => {};
  private sipped = 0;
  private scoop: Group | null = null;
  onSettle: (at: { x: number; y: number; z: number; yaw: number }, side: number, pitch: number) => void = () => {};
  onUp: (to: Vector3, yaw: number) => void = () => {};
  /** Sat down, by way of a fade. */
  onChoose: (settle: () => void) => void = () => {};
  /** A thought, once you've been there a moment. */
  onThought: (line: string, stamp: string, id: string) => void = () => {};
  /** Which way you're looking. */
  look = () => 0;
  onBath: () => void = () => {};
  /** Ono is on the bench. */
  company: () => boolean = () => false;
  glowing: () => boolean = () => false;
  onCone: () => boolean = () => true;
  onCoffee: (first: boolean) => boolean = () => true;

  constructor(private state: State, private scene: Scene, spots: Spots, private you: CharacterModel, private dust: Dust, private ground: (x: number, z: number) => number, private hour: () => number, private mended: (id: string) => boolean, private shut: () => boolean) {
    // Most of them are at a seat, and any seat there will do as well as another
    spots.add(this.seat);
    for (const r of RESTS) if (!r.within) spots.add({ x: r.from.x, z: r.from.z, r: r.r, seat: true, prompt: () => (this.mended(r.fix) && !this.shut() ? this.ask(r) : null), use: () => this.choose(r) });
  }

  /** People who may be sitting there already. */
  others: () => Iterable<{ x: number; z: number }> = () => [];
  private place: Place | null = null;
  /** Whatever there is to sit on where you're standing. */
  private readonly seat: Spot = {
    x: 0, z: 0, r: 1.6, seat: true, shy: true,
    prompt: () => { const r = this.place && !this.shut() ? this.here(this.place) : null; return r ? this.ask(r) ?? 'Sit down' : null; },
    use: () => { if (this.place) { const r = this.here(this.place); this.choose(this.ask(r) ? r : this.plain(this.place)); } },
    alt: () => { if (this.place && this.price) this.choose(this.plain(this.place)); },
  };
  /** Sitting down here would cost something, and needn't. */
  get price() { const r = !this.now && this.place && this.here(this.place); return !!r && !!this.ask(r) && (r.id === 'cone' || (r.id === 'coffee' && !!this.log.coffee)); }
  /** What there is to be had at a seat, besides the seat. */
  private here(p: Place): Rest {
    const r = RESTS.find((o) => o.within && this.mended(o.fix) && Math.hypot(o.at.x - p.x, o.at.z - p.z) < o.within);
    return r ? { ...r, from: this.standing(p), at: p } : this.plain(p);
  }
  private plain(p: Place): Rest { return { ...ANYWHERE, from: this.standing(p), at: p }; }
  private standing(p: Place): At { const { x, z } = this.you.group.position; return { x, z, yaw: p.yaw }; }
  /** Look about for somewhere to sit. */
  seek(from: Vector3) {
    const p = (this.place = this.now ? null : seating.near(from, this.others));
    this.seat.x = p?.x ?? 1e6; this.seat.z = p?.z ?? 1e6; this.seat.y = p ? p.y - 0.45 : undefined;
  }

  /** What it's called when you've had enough. */
  get leave() { return this.now?.id === 'tower' ? 'Go back down' : 'Get up'; }
  get on() { return !!this.now; }
  get log() { const s = this.state.s, l = (s.sat ??= { day: s.day, at: [] }); if (l.day !== s.day) { l.day = s.day; l.at = []; } return l; }

  private ask(r: Rest) {
    const h = this.hour();
    if (r.id === 'seat') return 'Sit down';
    if (r.id === 'coffee') return h < 7.5 || h >= 18 ? null : this.log.coffee ? `Sit down for a coffee (¥${COFFEE})` : 'Sit down for that coffee';
    if (r.id === 'view') return 'Lean on the rail and look out';
    if (r.id === 'garden') return 'Sit down for a while';
    if (r.id === 'cone') return h < 9 || h >= 18 ? null : `Have a ${CONES[season.id][0]} ice cream (¥${CONE})`;
    if (r.id === 'stop') return this.company() ? 'Sit down beside Ono' : 'Sit down at the bus stop';
    if (r.id === 'tower') return 'Climb the lighthouse';
    if (r.id === 'drift') return 'Sit down on the driftwood';
    if (r.id === 'paddy') return this.glowing() ? 'Sit and watch the fireflies' : 'Sit down by the paddies';
    if (h < 6 || h >= 23) return null;
    void this.dressed.refine(); // so it's here by the time you're in
    return 'Have a bath';
  }
  private choose(r: Rest) {
    if (r.id === 'coffee') { if (!this.onCoffee(!this.log.coffee)) return; this.log.coffee = true; }
    if (r.id === 'cone' && !this.onCone()) return;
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
    Villager.taken = r.at;
    this.now = r; this.t = this.puff = this.stroll = 0; this.round = r.at.yaw; this.sipped = 0;
    const { x, z, yaw } = r.at, y = r.at.y !== undefined ? r.at.y + 0.035 - SITTING : this.ground(x, z) + (r.up ?? 0) + (r.seat ? r.seat + 0.035 - SITTING : 0);
    this.onSettle({ x, y, z, yaw }, r.side, r.pitch);
    if (r.id === 'cone') { const c = cone(CONES[season.id][1]); this.scoop = c.top; this.you.hold(c.group); } else this.you.hold(r.id === 'coffee' ? propFor('drink') : null);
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
  forget() { if (!this.now) return; this.now = null; Villager.taken = null; this.you.hold(null); this.you.group.visible = true; this.bather?.group.removeFromParent(); }

  update(dt: number) {
    const r = this.now; if (!r) return;
    const before = this.t; this.t += dt;
    let doing = r.doing;
    // A cup of coffee is only so big
    if (r.id === 'cone' && this.scoop) this.scoop.scale.setScalar(Math.max(0.01, 1 - this.sipped / 40));
    if (r.id === 'coffee' || r.id === 'cone') { this.sipped += dt; if (this.sipped > 42) { doing = 'sit'; if (this.sipped - dt <= 42) this.you.hold(null); } }
    const pose = { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, perched: r.seat !== 0, steer: 0, doing };
    if (r.id === 'bath') {
      this.dressed.update(dt, pose);
      if ((this.puff -= dt) < 0) {
        this.puff = 0.09;
        const a = Math.random() * 6.28, q = Math.sqrt(Math.random()), p = by('onsen', 7.4 + Math.cos(a) * q * 2.9, -1.6 + Math.sin(a) * q * 2.3);
        this.dust.emit(new Vector3(p.x, this.ground(p.x, p.z) + SURFACE + 0.05, p.z), new Vector3((Math.random() - 0.5) * 0.12, 0.22 + Math.random() * 0.16, 0.05), '#f4f7f5', 0.7 + Math.random() * 0.5, 0.34, 3.4);
      }
    } else if (r.id === 'tower') {
      // Round the gallery you go, so that the lantern is never in the way of what you're looking at
      const c = by('lighthouse', 0, 0), want = this.look() - r.side, by1 = Math.atan2(Math.sin(want - this.round), Math.cos(want - this.round)), step = clamp(by1, -1.3 * dt, 1.3 * dt), walking = Math.abs(by1) > 0.12;
      if (walking) this.round += step;
      const x = c.x + Math.sin(this.round) * GALLERY, z = c.z + Math.cos(this.round) * GALLERY, g = this.you.group;
      this.stroll = lerp(this.stroll, walking ? 1 : 0, damp(6, dt));
      g.position.set(x, this.ground(c.x, c.z) + r.up!, z); g.rotation.y = this.round + Math.sign(by1) * this.stroll * 1.35;
      this.onMove(g.position);
      this.you.update(dt, { ...pose, speed: this.stroll * 1.3 * GALLERY, doing: walking ? 'idle' : doing });
    } else this.you.update(dt, pose);
    if (before < 5 && this.t >= 5 && !this.log.at.includes(r.id)) { this.log.at.push(r.id); this.onThought(this.thought(r.id), { coffee: '珈', view: '峠', garden: '庭', bath: '湯', cone: '甘', stop: '停', tower: '灯', paddy: '田', drift: '島', seat: '道' }[r.id], r.id); }
  }

  private thought(id: RestId) {
    const h = this.hour(), night = h >= 19 || h < 5, late = h >= 16.5 && !night, early = h < 9.5 && !night, day = this.state.s.day, pick = (...a: string[]) => a[day % a.length], s = season.id;
    if (id === 'coffee') return pick('The cup is hot, the chair wobbles a bit, and nobody needs you for ten minutes.', 'Sachiko looked over to see if you were still sitting down. You were.', 'You can hear three conversations from here. One of them is about you.');
    if (id === 'seat') return s === 'winter' ? 'Cold, for sitting. You give it a minute, on principle.' : night ? pick('Nobody about. Something small is having a conversation in the grass.', 'You had forgotten how many stars there are when nobody is selling anything.') : late ? pick('The day has got long and yellow. No hurry.', 'Somebody is frying something, somewhere. Your stomach has noticed.') : early ? 'Early enough that the bench is still a little damp. Never mind.' : pick('Five minutes. The boxes are not going anywhere.', 'Nobody in the city ever just sat. You are getting good at it.', 'A cat considers you, and decides against it.', 'Your grandfather probably had an opinion about this seat.');
    if (id === 'view') return night ? 'The valley is a handful of lights. One of them is moving, very slowly.' : early ? 'Mist in the bottom of the valley, like milk in a saucer.' : late ? pick('The sun is going down into the sea, taking its time.', 'Your grandfather must have stopped here. Everybody stops here.') : pick('You can see the road you came up. It looks like somebody dropped it.', 'All that way down, and then the sea.', 'The truck ticks as it cools. It has earned it.');
    if (id === 'garden') return night ? 'The string of lights moves a little when the wind does.' : late ? 'People come down about now, when the shutters are shut.' : s === 'summer' ? 'Something in the beds smells wonderful. Haru would know what.' : pick('Forty years of people stood here waiting to leave.', 'A gull is looking at your shoes.');
    if (id === 'cone') return s === 'winter' ? 'Ice cream, in this weather. The lady at the counter did not even blink.' : pick('It is winning. You have to go round and round it.', 'A family goes by with five cones and one napkin.', 'It tastes the way the valley smells.');
    if (id === 'stop') return pick('The bus is not due for hours. That is not really the point of it.', 'One plank of the bench is shorter than the others.', 'Somebody has watered the flowers already.');
    if (id === 'tower') return night ? pick('The beam goes round, and for a second there is a boat out there. Then only the dark, then the boat again.', 'Twenty miles of sea, and you are the one with the light on.') : late ? 'The road you came along looks very thin from here, and rather brave.' : 'You can see both ways round the cape. The gulls are below you, which they do not like.';
    if (id === 'drift') return night ? 'The lights of Kitaura, from the outside. It looks like somewhere you would want to go.' : late ? 'The whole coast goes gold, and then pink, and then thinks better of it.' : pick('Water on three sides of you, and the skiff on the other. That is everything accounted for.', 'Somebody had a fire here once. You wonder what they talked about.', 'Kitaura is right there. It might as well be a painting.');
    if (id === 'paddy') return this.glowing() ? pick('One. Then three. Then you stop counting.', 'They go on and off together, as if somebody had told them to.') : night ? 'Lanterns along the road, and the same lanterns in the water, upside down.' : s === 'autumn' ? 'The rice is gold, and it hisses when the wind goes over it.' : pick('A heron stands in the water, pretending to be a post.', 'The frogs stop when you sit down. Then one of them forgets.');
    return s === 'winter' ? 'Your nose is freezing. The rest of you has never been better.' : night ? 'Steam going up past the stars.' : s === 'autumn' ? 'A red leaf comes across the water, in no hurry.' : pick('Every bump in the road, going out of your shoulders one at a time.', 'Setsu says ten minutes is polite, and an hour is better.', 'You can see the big bridge from here. You came over that. It feels like somebody else did.');
  }
}
