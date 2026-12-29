import type { Road } from '../world/Road';
import { SITES } from '../world/layout';

/** Whatever's in a road's way: somewhere it meets others, or somewhere to pull in. Sorted along the road. */
export interface Mark { road: Road; i: number; /** Metres before it that a driver starts to turn. */ reach: number; meet?: Meet; yard?: Yard }
export interface Arm { road: Road; i: number; way: 1 | -1 }
export interface Meet { arms: Arm[]; marks: Mark[] }
/** A place to stand and the way you're facing in it. */
export interface Pose { x: number; z: number; hx: number; hz: number; stop?: boolean }
/** Somewhere to pull in for a while. Only one at a time. */
export interface Yard {
  id: string; road: Road; i: number; /** How far back down the road they join it again, at the end of one. */ rejoin: number; /** The biggest that can use it, as in Traffic's sizes. */ room: number;
  /** At the end of the road, so whoever comes goes round and back. */ end: boolean;
  /** How far either side of it they leave the road and join it again. */ run: number;
  /** The way round, for somebody passing in this direction, and for somebody who has to go back. */
  through?: Record<1 | -1, Pose[]>; back: Record<1 | -1, Pose[]>;
  x: number; z: number; by: unknown;
}

/** Metres from the middle of a junction to where a turn begins and ends. */
export const CORNER = 8;

/** Local x, z and heading (0 is out of the front of the plot, a quarter turn is along +x). */
type Local = [x: number, z: number, yaw: number, stop?: boolean];
const Q = Math.PI / 2, OUT = Math.PI;
/** At the ends of roads. The first pose is after leaving the road, the last before going back to it. */
const ENDS: { site: string; road: string; room: number; run: number; rejoin?: number; poses: Local[] }[] = [
  { site: 'lighthouse', road: 'capeway', room: 2, run: 2, poses: [[-7, 2.5, OUT], [-7.4, -2, OUT, true], [0, -8.4, Q], [7.4, -2, 0], [7, 2.5, 0]] },
  { site: 'teahouse', road: 'teahill', room: 1, run: 2, rejoin: 18, poses: [[-6, 8.6, Q, true]] },
  // Down on to the harbour front and round by the water
  { site: 'boatyard', road: 'west', room: 2, run: 2, poses: [[-86, -12.5, Q], [-88, -1.5, -Q, true]] },
];
/** Beside the road. `z` is how far out from the middle of the plot they stop. */
const BESIDE: { site: string; road: string; room: number; z: number; run: number }[] = [
  { site: 'station', road: 'valley27', room: 3, z: 8.4, run: 17 }, { site: 'pit', road: 'route', room: 3, z: 6, run: 14 }, { site: 'depot', road: 'route', room: 3, z: 6, run: 14 },
  { site: 'konbini', road: 'route', room: 2, z: 5.5, run: 13 }, { site: 'onsen', road: 'bay', room: 2, z: 9, run: 17 }, { site: 'beachstop', road: 'capeway', room: 2, z: 6.7, run: 13 },
];

function yards(roads: Road[]) {
  const out: Yard[] = [], find = (site: string, id: string) => [SITES.find((s) => s.id === site), roads.find((r) => r.def.id === id)] as const;
  const world = (s: { x: number; z: number; rot: number }, [x, z, yaw, stop]: Local): Pose => { const c = Math.cos(s.rot), n = Math.sin(s.rot), a = s.rot + yaw; return { x: s.x + x * c + z * n, z: s.z - x * n + z * c, hx: Math.sin(a), hz: Math.cos(a), stop }; };
  for (const e of ENDS) {
    const [s, road] = find(e.site, e.road); if (!s || !road) continue;
    const poses = e.poses.map((p) => world(s, p)), at = poses.find((p) => p.stop)!, i = road.nearest(at.x, at.z).i > road.count / 2 ? road.count - 1 : 0;
    out.push({ id: e.site, road, i, room: e.room, end: true, run: e.run, rejoin: e.rejoin ?? 14, back: { 1: poses, [-1]: poses }, x: at.x, z: at.z, by: null });
  }
  for (const b of BESIDE) {
    const [s, road] = find(b.site, b.road); if (!s || !road) continue;
    const mid = world(s, [0, b.z, 0]), { i } = road.nearest(mid.x, mid.z), d = road.dir(i), along = Math.sign(d.x * Math.cos(s.rot) - d.z * Math.sin(s.rot)) || 1;
    const pass = (k: number) => [world(s, [0, b.z, k * Q, true])], turn = (k: number) => [world(s, [k * 5, b.z, -k * Q]), world(s, [-k * 1.5, b.z, -k * Q, true])];
    out.push({ id: b.site, road, i, room: b.room, end: false, run: b.run, rejoin: 0, through: { 1: pass(along), [-1]: pass(-along) }, back: { 1: turn(along), [-1]: turn(-along) }, x: mid.x, z: mid.z, by: null });
  }
  return out;
}

export type Move = { kind: 'on' } | { kind: 'turn'; arm: Arm } | { kind: 'pull' | 'back'; yard: Yard };

/** Every road anyone else uses, where they meet, and which of them lead anywhere. */
export class RoadNet {
  readonly yards: Yard[];
  readonly marks = new Map<Road, Mark[]>();

  constructor(readonly roads: Road[]) {
    for (const r of roads) this.marks.set(r, []);
    const meets: { x: number; z: number; y: number; at: Map<Road, number> }[] = [];
    for (const road of roads) if (!road.def.closed) for (const end of [0, road.count - 1]) {
      const p = road.at(end);
      let m = meets.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 9 && Math.abs(q.y - p.y) < 2.5);
      if (!m) meets.push((m = { x: p.x, z: p.z, y: p.y, at: new Map() }));
      m.at.set(road, end);
      for (const host of roads) { const hit = m.at.has(host) ? null : host.within(p.x, p.z, host.half + 4.5); if (hit && Math.abs(hit.p.y - p.y) < 2.5) m.at.set(host, hit.i); }
    }
    for (const m of meets) {
      const meet: Meet = { arms: [], marks: [] };
      for (const [road, i] of m.at) for (const way of [1, -1] as const) if (road.def.closed || (way > 0 ? road.count - 1 - i : i) > CORNER * 2 + 4) meet.arms.push({ road, i, way });
      if (meet.arms.length < 2) continue;
      for (const [road, i] of m.at) { const mark: Mark = { road, i, reach: CORNER, meet }; meet.marks.push(mark); this.marks.get(road)!.push(mark); }
    }
    this.yards = yards(roads);
    for (const yard of this.yards) this.marks.get(yard.road)!.push({ road: yard.road, i: yard.i, reach: yard.run, yard });
    for (const l of this.marks.values()) l.sort((a, b) => a.i - b.i);
  }

  /** The next thing along, and how far. Not `past`, which has been dealt with. */
  ahead(road: Road, i: number, dir: number, past: Mark | null) {
    let best: Mark | null = null, d = Infinity; const n = road.count;
    for (const m of this.marks.get(road)!) {
      if (m === past) continue;
      let k = (m.i - i) * dir; if (road.def.closed) k = ((k % n) + n) % n;
      if (k >= 0 && k < d) { d = k; best = m; }
    }
    return best ? { mark: best, d } : null;
  }

  /** Everything somebody could do on coming to a mark, if they fit. */
  moves(mark: Mark, dir: number, fits: (r: Road) => boolean, size: number): Move[] {
    const { road, meet, yard } = mark, out: Move[] = [];
    if (yard) { if (!yard.end) out.push({ kind: 'on' }); if (size <= yard.room) out.push({ kind: 'back', yard }); return out; }
    for (const arm of meet!.arms) {
      if (arm.road === road) { if (arm.way === dir) out.push({ kind: 'on' }); } else if (fits(arm.road) && this.easy(mark, dir, arm)) out.push({ kind: 'turn', arm });
    }
    return out;
  }

  /** Nobody doubles back round a corner that's nearly a hairpin. */
  private easy(mark: Mark, dir: number, arm: Arm) {
    const a = mark.road.dir(this.along(mark.road, mark.i - dir * CORNER)), b = arm.road.dir(this.along(arm.road, arm.i + arm.way * CORNER));
    return (a.x * b.x + a.z * b.z) * dir * arm.way > -0.55;
  }
  private along(r: Road, i: number) { return r.def.closed ? (i + r.count) % r.count : Math.max(0, Math.min(r.count - 1, i)); }

  private known = new Map<string, Set<string>>();
  /** Call when roads have opened or shut. */
  forget() { this.known.clear(); }
  private key(m: Mark, dir: number) { return `${m.road.def.id}|${m.i}|${m.yard?.id ?? ''}|${dir}`; }
  /** What comes after doing that: the next mark and the way it's come at, or true for a road that just goes round. */
  private then(mark: Mark, dir: number, m: Move): [Mark, number] | boolean {
    const [road, i, way, past] = m.kind === 'turn' ? [m.arm.road, m.arm.i, m.arm.way, this.marks.get(m.arm.road)!.find((q) => q.meet === mark.meet) ?? null] as const : [mark.road, mark.i, m.kind === 'back' ? -dir : dir, mark] as const;
    const next = this.ahead(road, i, way, past);
    return next ? [next.mark, way] : !!road.def.closed;
  }
  /** Does it lead anywhere, for somebody this size? Found by crossing off whatever only runs out, until nothing more does. */
  private good(who: string, fits: (r: Road) => boolean, size: number) {
    let alive = this.known.get(who); if (alive) return alive;
    alive = new Set(); const all: [Mark, number][] = [];
    for (const r of this.roads) if (fits(r)) for (const m of this.marks.get(r)!) for (const dir of [1, -1]) { all.push([m, dir]); alive.add(this.key(m, dir)); }
    for (let cut = true; cut;) {
      cut = false;
      for (const [m, dir] of all) { const k = this.key(m, dir); if (alive.has(k) && !this.moves(m, dir, fits, size).some((q) => { const t = this.then(m, dir, q); return t === true || (t && alive!.has(this.key(...t))); })) { alive.delete(k); cut = true; } }
    }
    this.known.set(who, alive); return alive;
  }
  leads(who: string, fits: (r: Road) => boolean, size: number, mark: Mark, dir: number, m: Move) { const t = this.then(mark, dir, m); return t === true || (!!t && this.good(who, fits, size).has(this.key(...t))); }
  /** Is there any way on from here, going this way? */
  open(who: string, fits: (r: Road) => boolean, size: number, road: Road, i: number, dir: number) { const next = this.ahead(road, i, dir, null); return next ? this.good(who, fits, size).has(this.key(next.mark, dir)) : !!road.def.closed; }
}
