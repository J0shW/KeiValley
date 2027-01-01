import { lerp } from '../core/math';
import type { Road } from './Road';

/** A road leaving a junction: `way` is which direction its samples run outwards, from sample `at`. */
export interface Arm { road: Road; at: number; way: 1 | -1; /** Samples out to where the road is just a road again. */ cut: number; /** Gives way to the others. */ side: boolean }

const REACH = 34, SMOOTH = 12;
interface Track { xs: number[]; zs: number[]; /** Half width, at each point. */ half: number[] }
/** Nearest place on a track: distance from the middle and from its edge, and how far to the left (negative = right). */
function off(t: Track, x: number, z: number, out: { dist: number; out: number; left: number }) {
  let best = Infinity, left = 0, half = 0;
  for (let i = 0; i < t.xs.length - 1; i++) {
    const ax = t.xs[i], az = t.zs[i], ex = t.xs[i + 1] - ax, ez = t.zs[i + 1] - az, l = ex * ex + ez * ez || 1e-9, k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)), dx = x - ax - ex * k, dz = z - az - ez * k, d = dx * dx + dz * dz;
    if (d < best) { best = d; left = (dx * ez - dz * ex) / Math.sqrt(l); half = lerp(t.half[i], t.half[i + 1], k); }
  }
  out.dist = Math.sqrt(best); out.out = out.dist - half; out.left = left;
}
/** Two shapes run together, with the corner between them filled to a quarter circle. */
const join = (a: number, b: number, r: number) => Math.max(r, Math.min(a, b)) - Math.hypot(Math.max(0, r - a), Math.max(0, r - b));

/**
 * Where roads meet. The whole meeting is one shape: whichever pair of roads runs on through it, with
 * the others run into that and every corner rounded. Its edge lies exactly along the edge of each
 * road by the time that road's own surface takes over.
 */
export class Junction {
  readonly arms: Arm[] = [];
  readonly paved: boolean;
  readonly x: number; readonly z: number;
  /** Nothing of this junction is further away than this. */
  readonly reach: number;
  private main: Track;
  private sides: { track: Track; left: number; r: number }[] = [];
  private q = { dist: 0, out: 0, left: 0 };

  constructor(through: [Arm, Arm], sides: Arm[], near: (x: number, z: number) => (x: number, z: number) => boolean) {
    const p = through[0].road.at(through[0].at), [a, b] = through;
    this.x = p.x; this.z = p.z;
    const blocked = near(p.x, p.z);
    this.arms.push(a, b, ...sides);
    this.paved = through.some((m) => m.road.paved(m.at + m.way * 3));
    // The road that runs on: one road, or two that happen to end here, eased round the bend between them
    const back = track(a).reverse(), far = track(b);
    const line = a.road === b.road ? [...back, ...far.slice(1)] : [...back.slice(0, -SMOOTH), ...bend(back[back.length - 1 - SMOOTH], back[back.length - 1], far[SMOOTH]), ...far.slice(SMOOTH + 1)];
    this.main = { xs: line.map((q) => q[0]), zs: line.map((q) => q[1]), half: line.map((_, i) => lerp(a.road.half, b.road.half, Math.max(0, Math.min(1, (i - back.length + SMOOTH) / (line.length - back.length - far.length + 2 * SMOOTH + 2))))) };
    for (const s of sides) {
      const pts = track(s), t: Track = { xs: pts.map((q) => q[0]), zs: pts.map((q) => q[1]), half: pts.map(() => s.road.half) }, [x, z] = pts[9];
      off(this.main, x, z, this.q);
      // At a sharp angle a wide corner would run half way down the road
      const lean = Math.asin(Math.min(1, Math.abs(this.q.left) / Math.hypot(x - p.x, z - p.z))), most = 8.5 * Math.tan(lean / 2);
      this.sides.push({ track: t, left: Math.sign(this.q.left) || 1, r: Math.min(most, s.road.paved(s.at + s.way * 3) ? 5 : 3.4) });
    }
    // Drawn in wherever somebody has built right up to the corner
    for (const s of this.sides) for (let hit = true; hit && s.r > 0.8;) {
      hit = false;
      for (let u = -14; u <= 14 && !hit; u++) for (let v = -14; v <= 14 && !hit; v++) { const x = this.x + u, z = this.z + v; if (!blocked(x, z)) continue; const d = this.edge(x, z); hit = d < 0.25 && d < this.plain(x, z) - 0.3; }
      if (hit) s.r -= 0.6;
    }
    for (const m of this.arms) {
      // Out along both edges until they've agreed with the road's own for a few metres running
      let k = 4;
      for (let same = 0; k < REACH - 4 && same < 4; k++) same = [-1, 1].every((e) => { const q = m.road.side(m.at + m.way * k, e * m.road.half); return Math.abs(this.edge(q.x, q.z)) < 0.035; }) ? same + 1 : 0;
      m.cut = Math.max(4, k - 4);
    }
    this.reach = Math.max(...this.arms.map((m) => m.cut)) + 6;
  }
  /** Metres outside the edge of the junction; negative inside. */
  edge(x: number, z: number) {
    off(this.main, x, z, this.q);
    let d = this.q.out;
    const { left } = this.q;
    for (const s of this.sides) {
      off(s.track, x, z, this.q);
      // A side road stops at the middle of the road it meets
      d = join(d, this.q.out + 4 * Math.max(0, -left * s.left), s.r);
    }
    return d;
  }
  /** The same without the corners. */
  private plain(x: number, z: number) {
    off(this.main, x, z, this.q);
    let d = this.q.out;
    for (const s of this.sides) { off(s.track, x, z, this.q); d = Math.min(d, this.q.out); }
    return d;
  }
  /** The road a spot belongs to, and how many metres past the point where that road takes over. */
  owner(x: number, z: number) {
    let arm = this.arms[0], best = Infinity, past = 0;
    for (const m of this.arms) for (let k = 0; k < REACH; k++) { const p = m.road.at(m.at + m.way * k), d = Math.hypot(p.x - x, p.z - z) - m.road.half; if (d < best) { best = d; arm = m; past = k - m.cut; } }
    return { arm, past };
  }
}

const track = (m: Arm) => { const out: [number, number][] = []; for (let k = 0; k <= REACH; k++) { const p = m.road.at(m.at + m.way * k); if (k && p.x === out[out.length - 1][0] && p.z === out[out.length - 1][1]) break; out.push([p.x, p.z]); } return out; };
const bend = (a: [number, number], m: [number, number], b: [number, number]) => { const out: [number, number][] = []; for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]); } return out; };

/** Find every place where roads meet on the level. */
export function findJunctions(roads: Road[], onSpan: (r: Road, i: number) => boolean, blocked: (x: number, z: number) => (x: number, z: number) => boolean) {
  const open = roads.filter((r) => r.def.kind !== 'steps'), out: Junction[] = [], ends: { road: Road; at: number; way: 1 | -1 }[] = [];
  for (const road of open) if (!road.def.closed) ends.push({ road, at: 0, way: 1 }, { road, at: road.count - 1, way: -1 });
  while (ends.length) {
    const first = ends.shift()!, p = first.road.at(first.at), here = [first];
    for (let i = ends.length - 1; i >= 0; i--) { const e = ends[i], q = e.road.at(e.at); if (Math.hypot(q.x - p.x, q.z - p.z) < 5 && Math.abs(q.y - p.y) < 1.5) here.push(...ends.splice(i, 1)); }
    const arms: Arm[] = here.map((e) => ({ ...e, cut: 0, side: true }));
    const host = open.find((r) => { const hit = !here.some((e) => e.road === r) && r.within(p.x, p.z, 1.5); return hit && Math.abs(hit.p.y - p.y) < 1.5 && !onSpan(r, hit.i) && (r.def.closed || (hit.i > 14 && hit.i < r.count - 15)); });
    let through: [Arm, Arm];
    if (host) { const at = host.nearest(p.x, p.z).i; through = [{ road: host, at, way: -1, cut: 0, side: false }, { road: host, at, way: 1, cut: 0, side: false }]; }
    else {
      if (arms.length < 2) continue;
      // Nothing runs through, so the two that line up best do
      const head = (m: Arm) => { const q = m.road.at(m.at + m.way * 12), l = Math.hypot(q.x - p.x, q.z - p.z); return [(q.x - p.x) / l, (q.z - p.z) / l]; };
      let best = 2, pair = [arms[0], arms[1]];
      for (const a of arms) for (const b of arms) if (a !== b) { const u = head(a), v = head(b), dot = u[0] * v[0] + u[1] * v[1] - (a.road.paved(a.at) && b.road.paved(b.at) ? 0.5 : 0); if (dot < best) { best = dot; pair = [a, b]; } }
      pair.forEach((m) => { m.side = false; arms.splice(arms.indexOf(m), 1); });
      through = pair as [Arm, Arm];
    }
    if ([...through, ...arms].some((m) => onSpan(m.road, m.at + m.way * 6))) continue;
    out.push(new Junction(through, arms, blocked));
  }
  // Crossroads, where neither of them ends. The one laid first has the right of way
  open.forEach((a, n) => open.slice(n + 1).forEach((b) => {
    for (let i = 20; i < b.count - 20; i += 6) {
      const q = b.at(i), near = a.within(q.x, q.z, 6); if (!near || near.i < 20 || near.i > a.count - 21 || Math.abs(near.p.y - q.y) > 1.5 || out.some((j) => Math.hypot(j.x - q.x, j.z - q.z) < 24)) continue;
      let at = i, on = near.i, d = near.dist; for (let k = i - 6; k <= i + 6; k++) { const r = b.at(k), h = a.within(r.x, r.z, d); if (h && h.dist < d) { d = h.dist; at = k; on = h.i; } }
      if (d > 1.2 || onSpan(a, on) || onSpan(b, at)) continue;
      const arm = (road: Road, m: number, way: 1 | -1, side: boolean): Arm => ({ road, at: m, way, cut: 0, side });
      out.push(new Junction([arm(a, on, -1, false), arm(a, on, 1, false)], [arm(b, at, -1, true), arm(b, at, 1, true)], blocked));
    }
  }));
  return out;
}

/** How much of a road's own surface shows at a sample: none inside a junction, all of it a little way out. */
export function showing(junctions: Junction[], road: Road, i: number) {
  let a = 1;
  for (const j of junctions) for (const m of j.arms) {
    if (m.road !== road) continue;
    let k = (i - m.at) * m.way;
    if (road.def.closed) { const n = road.count; k = ((k % n) + n) % n; if (k > n / 2) k -= n; }
    // On a road that runs through, the other arm looks after the other side
    if (k < 0) { if (k > -0.5) a = 0; continue; }
    if (k < m.cut + 2) a = Math.min(a, Math.max(0, lerp(0, 1, (k - m.cut) / 2)));
  }
  return a;
}
