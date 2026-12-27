import { Vector3 } from 'three';
import { seeded } from '../core/math';
import type { Road } from '../world/Road';
import type { Terrain } from '../world/Terrain';
import { tracks } from '../world/Tracks';
import type { Truck } from '../vehicle/Truck';
import { tidy } from './fares';
import type { State } from './State';

/** Stretches the hall would like cleared: road, from, to. */
const ROUNDS: [string, string, [number, number], [number, number]][] = [
  ['the road past your house', 'coast', [-34, 146], [40, 120]], ['the village street', 'coast', [40, 120], [122, 130]], ['the back lane', 'lane', [117, 122], [56, 96]], ['the farm road', 'farm', [-120, 46], [-10, 50]],
  ['the first bends of the mountain road', 'mountain', [48, 118], [46, 30]], ['the east shore road', 'coast', [156, 127], [204, 60]], ['the west shore road', 'coast', [-98, 168], [-178, 132]], ['the paddy lane', 'paddy', [-81, 156], [-80, 60]],
];
/** Half the width of the blade, and how far ahead of the middle of the truck it sits. */
const HALF = 0.82, AHEAD = 1.95;
interface Stretch { title: string; road: Road; from: number; to: number; clear: Set<number>; pay: number }

/** Snow on the road, a blade on the front of the truck, and somebody at the hall with a list. */
export class Plough {
  /** The blade is on. */
  fitted = false;
  private day = 0;
  private today: Stretch[] = [];
  private was: Vector3 | null = null;
  /** Where the blade has been, to draw again after going away and coming back. */
  private swath: number[] = [];
  onDone: (title: string, yen: number) => void = () => {};

  constructor(private state: State, private terrain: Terrain, private truck: Truck) {
    tracks.onMove = () => { const s = this.swath, at = truck.model.group.position; for (let i = 0; i < s.length; i += 2) if (Math.abs(s[i] - at.x) < 60 && Math.abs(s[i + 1] - at.z) < 60) tracks.press(s[i], s[i + 1], HALF, 1); };
  }

  /** Fresh snow, fresh list. */
  private plan() {
    const s = this.state.s, r = seeded(s.day * 5501 + 3), from = [...ROUNDS];
    if (s.ploughed?.day !== s.day) s.ploughed = { day: s.day, done: [] };
    this.day = s.day; this.swath = []; this.today = [];
    while (this.today.length < 3) {
      const [name, id, a, b] = from.splice(Math.floor(r() * from.length), 1)[0], road = this.terrain.road(id), i = road.nearest(...a).i, j = road.nearest(...b).i, title = `Clear ${name}`;
      let lo = Math.min(i, j), hi = Math.max(i, j);
      if (road.def.closed && hi - lo > road.count / 2) [lo, hi] = [hi, lo + road.count]; // the short way round
      if (!s.ploughed.done.includes(title)) this.today.push({ title, road, from: lo, to: hi, clear: new Set(), pay: tidy(140 + (hi - lo) * road.step * 3.4) }); else if (from.length < 6) break;
    }
  }

  tasks() {
    if (!this.fitted) return [];
    const at = this.truck.model.group.position;
    return this.today.map((q) => {
      let best = q.road.at(q.from % q.road.count), far = Infinity;
      for (let i = q.from; i <= q.to; i += 2) if (!q.clear.has(i)) { const p = q.road.at(i % q.road.count), d = Math.hypot(p.x - at.x, p.z - at.z); if (d > 6 && d < far) { far = d; best = p; } }
      const done = Math.round((q.clear.size / (q.to - q.from + 1)) * 100);
      return { title: q.title, detail: done ? `${done}% clear` : `Plough down, one pass, ¥${q.pay}`, ready: false, x: best.x, z: best.z };
    });
  }

  update(driving: boolean, lying: boolean) {
    if (!this.fitted || !lying) { this.was = null; this.truck.pushing = 0; return; }
    if (this.day !== this.state.s.day) this.plan();
    const t = this.truck, p = t.toWorld(new Vector3(0, 0, AHEAD));
    if (!driving || t.speed < 0.6) { this.was = null; t.pushing = 0; return; }
    const ahead = t.toWorld(new Vector3(0, 0, AHEAD + 1.4));
    t.pushing += (1 - tracks.at(ahead.x, ahead.z) - t.pushing) * 0.2;
    if (this.was && this.was.distanceTo(p) < 0.4) return;
    if (this.was) { tracks.drag(this.was.x, this.was.z, p.x, p.z, HALF, 1); this.swath.push(p.x, p.z); if (this.swath.length > 9000) this.swath.splice(0, 1000); }
    this.was = p;
    for (const q of [...this.today]) {
      const { i, dist } = q.road.nearest(p.x, p.z);
      if (dist > q.road.half) continue;
      for (const k of [i, i + q.road.count]) for (let n = k - 1; n <= k + 1; n++) if (n >= q.from && n <= q.to) q.clear.add(n);
      if (q.clear.size < (q.to - q.from + 1) * 0.94) continue;
      this.today.splice(this.today.indexOf(q), 1);
      this.state.s.ploughed!.done.push(q.title); this.state.s.money += q.pay;
      this.onDone(q.title, q.pay);
    }
  }
}
