import { Group, Vector3, type Mesh, type Scene } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { clamp, damp, seeded, smoothstep } from '../core/math';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Truck } from '../vehicle/Truck';
import { Kit } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import type { Terrain } from '../world/Terrain';
import type { Weather } from '../world/Weather';
import { Shade } from '../world/Shade';
import { chalkRing, setDown } from './drops';
import { type Fares, tidy } from './fares';
import { iceHouse } from './iceHouse';
import { PLACE, type PlaceId } from './places';
import type { State } from './State';

interface Wish { to: PlaceId; n: number; title: string; note: string; thanks: string; /** How fast it melts, packed the way this one is. */ pack?: number }
/** Who wants ice, on a day like this. */
const WISHES: Wish[] = [
  { to: 'beach', n: 3, title: 'Shaved ice at the beach', note: 'Ono has a queue at his stand already, and no ice.', thanks: 'Ono is serving already. The first one\'s strawberry.' },
  { to: 'cafe', n: 2, title: 'Iced coffee at the café', note: 'The café\'s ice machine has broken, and it\'s thirty-three degrees in there.', thanks: 'Sachiko has made you an iced coffee, and won\'t take any money for it.' },
  { to: 'market', n: 3, title: 'Ice for the catch', note: 'Genzo has a catch of mackerel on the quay, and nothing to keep it cold.', thanks: 'Genzo nodded. Twice.' },
  { to: 'restaurant', n: 2, title: 'Cold noodles tonight', note: 'Umeda serves his raw fish on a block of ice. He says cubes won\'t do.', thanks: 'Umeda is sharpening his knives already.' },
  { to: 'school', n: 2, title: 'Sports day', note: 'The children have sports day this afternoon, and Aoi wants something cold for the end.', thanks: 'All of them tried to lick it at once.' },
  { to: 'easthouse', n: 1, title: 'For a fever', note: 'Somebody has a fever, and they need a small block, as quickly as you can.', thanks: 'They\'ve broken off a piece already. Thank you.' },
  { to: 'farm', n: 2, title: 'Barley tea for the farm', note: 'Tomoe has everybody out picking beans, and the water\'s gone warm.', thanks: 'The whole field stopped work to have a cold drink.' },
  { to: 'onsen', n: 3, title: 'Ice for the inn', note: 'Setsu wants cold drinks for guests coming out of the bath. It\'s a long way, over the bridge.', thanks: 'Setsu couldn\'t believe how much of it was left.' },
];
/** The hut you mended. A long way for a block of ice, so it goes in sawdust. */
const STAND: Wish = { to: 'icehut', n: 3, title: 'Ice for the stand', note: 'Natsue at Hino Beach, over the bridge and all the way round. It\'s packed in sawdust, so it\'ll keep.', thanks: 'Natsue says you can have a shaved ice for nothing today.', pack: 0.4 };
/** Orders are taken while the ice house is open. Deliver them any time that day. */
const OPEN = 6, SHUT = 17;
const JOB = 'ice', NAME = 'Ice run';
/** Fraction of a block lost every second: just for being out of doors, and on top of that in full sun. */
const SEEP = 0.0009, MELT = 0.0055;
/** Too small to call a block. */
const GONE = 0.05;

/** Blocks cut from last winter's snow, a truck, and the sun. What gets there is what you're paid for. */
export class IceRun {
  /** The tray and the straw quilts are on the truck. */
  fitted = false;
  /** How much of the sun is on the load just now, 0 to 1. */
  sun = 0;
  /** Where the ice house stands, and where the blocks are put out. */
  readonly at: { x: number; z: number; yaw: number };
  readonly pickup: [number, number];
  private shade: Shade;
  private building = new Group();
  private ring: Mesh | null = null;
  private look = 0;
  private now = 0;
  private glare = 0;
  onDone: (title: string, yen: number, left: number, thanks: string, to: PlaceId) => void = () => {};
  onLost: (title: string) => void = () => {};
  onDrip: (at: Vector3) => void = () => {};

  constructor(private state: State, physics: Physics, terrain: Terrain, private truck: Truck, private cargo: Cargo, private weather: Weather, private scene: Scene, lamps: Lamps, spots: Spots,
    private ground: (x: number, z: number) => number, private fares: Fares, open: () => void, private stand: () => boolean) {
    this.shade = new Shade(physics, terrain);
    // On the flat where the mountain road comes down to the shore road
    const road = terrain.road('coast'), i = road.nearest(5, -207).i, d = road.dir(i), s = road.side(i, 1).z < road.at(i).z ? 1 : -1;
    const p = road.side(i, s * (road.half + 8.4)), q = road.side(i, s * (road.half + 3.5));
    this.at = { x: p.x, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) };
    const along = Math.sign(d.x) || 1;
    this.pickup = [q.x - d.x * along * 0.5, q.z - d.z * along * 0.5];
    const kit = new Kit(physics, Infinity);
    kit.at(p.x, ground(p.x, p.z), p.z, this.at.yaw, () => iceHouse(kit));
    // A duckboard to keep the blocks out of the dirt
    const [bx, bz] = this.pickup, by = ground(bx, bz);
    kit.at(bx + 0.47, by, bz, 0, () => {
      for (const z of [-0.36, 0, 0.36]) kit.box('timber', '#6f5a43', 2.1, 0.09, 0.08, 0, 0.045, z);
      for (let k = 0; k < 11; k++) kit.box('planks', k % 2 ? '#a2845f' : '#96784f', 0.17, 0.035, 0.98, -0.95 + k * 0.19, 0.105, 0);
      kit.solid(2.1, 0.5, 0.98, 0, -0.127, 0);
    });
    kit.build(this.building); lamps.add(kit.lamps); scene.add(this.building);
    const door = q.clone().lerp(p, 0.42);
    spots.add({ x: door.x, z: door.z, r: 2.6, prompt: () => (cargo.held ? null : 'Look in the ice house'), use: open });
  }

  private get log() { const s = this.state.s; if (s.ice?.day !== s.day) s.ice = { day: s.day, done: [], on: null, stand: this.stand() }; return s.ice!; }
  /** Three people a day, one of them a good way off, and the stand if there is one. */
  get orders() {
    const r = seeded(this.state.s.day * 7919 + 11), from = WISHES.slice(0, -1), out: Wish[] = [];
    while (out.length < 3) out.push(from.splice(Math.floor(r() * from.length), 1)[0]);
    if (r() < 0.45) out[2] = WISHES[WISHES.length - 1];
    if (this.log.stand) out.push(STAND);
    return out.map((w, i) => ({ ...w, i, done: this.log.done.includes(i), pay: this.pay(w) }));
  }
  private pay(w: Wish) { return tidy(180 + this.fares.effort([this.at.x, this.at.z], w.to) * 0.44 + w.n * 160); }
  get current() { const { on } = this.log; return on === null ? null : this.orders[on]; }
  get blocks() { return this.cargo.items.filter((i) => i.job === JOB && !i.spent); }
  /** How much there is, out of what you set off with. */
  get left() { const w = this.current; return w ? this.blocks.reduce((n, i) => n + (i.left ?? 1), 0) / w.n : 0; }
  get open() { return this.weather.hour >= OPEN && this.weather.hour < SHUT; }

  take(i: number) {
    if (this.current) return;
    const w = this.orders[i];
    this.log.on = i;
    this.cargo.supply(JOB, { ice: w.n }, this.pickup, PLACE[w.to].drop, (x, z) => this.ground(x, z) + 0.13);
    this.lay();
  }
  /** Changed your mind: it goes back in the dark, and can be had again. */
  putBack() { this.log.on = null; this.cargo.recall(JOB); this.lay(); }
  /** Make the world match the saved state. */
  restore() { if (!this.current) this.cargo.recall(JOB); this.lay(); }
  private lay() {
    if (this.ring) { this.scene.remove(this.ring); this.ring.geometry.dispose(); this.ring = null; }
    const w = this.current;
    if (w) this.scene.add((this.ring = chalkRing(PLACE[w.to].drop, this.ground)));
  }

  tasks() {
    const w = this.current;
    if (w) {
      const { drop } = PLACE[w.to], waiting = this.cargo.astray(JOB, drop), aboard = this.cargo.loaded().some((i) => i.job === JOB), far = waiting && !aboard && this.cargo.held?.job !== JOB;
      const pct = Math.round(this.left * 100), sky = this.sun > 0.45 ? 'in full sun' : this.sun > 0.18 ? 'some sun on it' : 'in the shade';
      return [{ title: w.title, detail: far ? `${w.n > 1 ? `${w.n} blocks` : 'One block'}, waiting to be loaded` : `${pct}% left, ${sky}`, ready: false, ...(far ? waiting : { x: drop.x, z: drop.z }) }];
    }
    if (!this.fitted || !this.open) return [];
    const n = this.orders.filter((o) => !o.done).length;
    return n ? [{ title: NAME, detail: `${n} ${n > 1 ? 'orders' : 'order'} at the ice house`, ready: false, x: this.pickup[0], z: this.pickup[1] }] : [];
  }

  /** Hours went by with nobody watching. */
  wait(hours: number) { for (const i of this.blocks) if (!this.cool(i)) i.left = Math.max(GONE, (i.left ?? 1) - hours * 0.2 * (this.current?.pack ?? 1)); }
  /** Under the eaves, or already where it was wanted. */
  private cool(i: CargoItem) {
    const t = i.body.translation(), w = this.current, here = (x: number, z: number, r: number) => Math.hypot(t.x - x, t.z - z) < r;
    return here(this.pickup[0], this.pickup[1], 9) || (!!w && here(PLACE[w.to].drop.x, PLACE[w.to].drop.z, PLACE[w.to].drop.r));
  }

  update(dt: number, eye: Vector3) {
    this.building.visible = Math.hypot(eye.x - this.at.x, eye.z - this.at.z) < 420;
    const all = this.blocks;
    if (!all.length) return;
    const w = this.current;
    if (!w) { this.cargo.recall(JOB); this.lay(); return; } // yesterday's
    // The sun on the load, a few times a second
    if ((this.look -= dt) < 0) {
      this.look = 0.25;
      const L = this.weather.light, loaded = this.cargo.loaded().some((i) => i.job === JOB), p = loaded ? this.truck.toWorld(new Vector3(0, 0.9, -0.7)) : all[0].model.position;
      this.glare = this.weather.night > 0.5 ? 0 : clamp(L.intensity / 3.1, 0, 1) * smoothstep(0.1, 0.45, L.dir.y);
      this.now = this.glare > 0.02 ? this.glare * (1 - this.shade.at(p, L.dir)) : 0;
    }
    this.sun += (this.now - this.sun) * damp(2.2, dt);
    for (const i of all) {
      if (!this.cool(i)) i.left = Math.max(0, (i.left ?? 1) - dt * (SEEP + MELT * this.sun) * (w.pack ?? 1));
      melt(i);
      if (this.sun > 0.3 && !this.cool(i) && Math.random() < dt * 2.2 * this.sun) this.onDrip(i.model.position);
      if ((i.left ?? 1) < GONE) this.cargo.remove(i);
    }
    const rest = this.blocks;
    if (!rest.length) { this.log.done.push(w.i); this.log.on = null; this.lay(); this.onLost(w.title); return; }
    const here = setDown(this.cargo, this.truck, PLACE[w.to].drop, (k) => k === 'ice');
    if (here.length < rest.length) return;
    const left = this.left, pay = tidy(w.pay * left * (left >= 0.85 ? 1.15 : 1));
    for (const i of here) this.cargo.retire(i);
    this.log.done.push(w.i); this.log.on = null; this.lay();
    this.state.s.money += pay;
    this.onDone(w.title, pay, left, w.thanks, w.to);
  }
}

/** Smaller all round, and always sitting on whatever it was sitting on. */
function melt(i: CargoItem) {
  const body = i.model.children[0], k = 0.3 + 0.7 * Math.cbrt(i.left ?? 1);
  if (!body) return;
  body.scale.set(k, k, k); body.position.y = -i.half.y * (1 - k);
}
