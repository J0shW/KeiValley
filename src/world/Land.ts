import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { fbm, lerp, noise, smoothstep } from '../core/math';
import { HILLS, LANDS, PADDIES, QUAY, ROADS, SITES, TUNNEL_HEIGHT, type Landmass, type Site } from './layout';
import { Road } from './Road';

/** Metres between points of the finest ground, the one everything stands on. */
export const CELL = 2;
/** Cells along each side of a patch, whatever its scale. */
export const CELLS = 64;

/**
 * A square of worked-out ground. Arrays hold (cells + 3) points a side: one extra all the way
 * round, so neighbouring patches agree on their slopes.
 */
export interface Patch {
  x: number; z: number; step: number; cells: number;
  height: Float32Array;
  /** Distance inland, negative out at sea. */
  coast: Float32Array;
  /** Distance to the nearest road, plot and paddy edge; negative inside. */
  paved: Float32Array; gravel: Float32Array; plot: Float32Array; paddy: Float32Array;
  /** Grass, 0 to 1. */
  grass: Float32Array;
  normal: Float32Array;
  /** Linear colour. */
  color: Float32Array;
  /** Cells cut away for a tunnel mouth, or null when there are none. */
  holes: Uint8Array | null;
}

/** How far a tunnel's bore sticks out of its hill, so the slope starts out of sight behind the face. */
export const MOUTH = 3;

/** A stretch of road that leaves the ground. */
export interface Span { road: Road; kind: 'bridge' | 'tunnel'; from: number; to: number; box: Box; /** Metres built beyond each end. */ out: number }
interface Box { x0: number; x1: number; z0: number; z1: number }

/** Signed distance to a rotated rectangle (negative inside). */
function rectDistance(x: number, z: number, s: Pick<Site, 'x' | 'z' | 'w' | 'd' | 'rot'>) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  const dx = x - s.x, dz = z - s.z;
  const lx = Math.abs(dx * c - dz * n) - s.w / 2;
  const lz = Math.abs(dx * n + dz * c) - s.d / 2;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
}

/** One edge of a shoreline. */
interface Shore { x: number; z: number; ex: number; ez: number; land: Landmass }
/** The shore as seen from one square of the map, so no point has to look at all of it. */
interface Bucket { near: Shore[]; cross: Map<Landmass, Shore[]> }
const BUCKET = 64;

/** Out here the sea bed is flat. */
const OFFING = -80, SEABED = -9;

const QUAY_RECT = { x: (QUAY.x0 + QUAY.x1) / 2, z: (QUAY.z0 + QUAY.z1) / 2, w: QUAY.x1 - QUAY.x0, d: QUAY.z1 - QUAY.z0, rot: 0 };
const PADDY_RECTS = PADDIES.map((p) => ({ x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, w: p.x1 - p.x0, d: p.z1 - p.z0, rot: 0, level: p.level }));

/**
 * The shape of the ground, as a function of the map alone: no scene, no physics, no state. Any
 * square of it can be worked out at any scale, here or in a worker, and always comes out the same.
 * Natural relief comes first, then roads, building plots and paddies are levelled into it.
 */
export class Land {
  readonly roads: Road[] = [];
  readonly spans: Span[] = [];
  private shores: Shore[] = [];
  private buckets = new Map<string, Bucket>();
  private siteHeights = new Map<Site, number>();
  private known = new Map<number, number>();
  /** Runs of road with a box round each, to skip whatever is out of reach. */
  private runs: { road: Road; from: number; to: number; box: Box }[] = [];

  constructor() {
    for (const land of LANDS) {
      const outline = new CatmullRomCurve3(land.coast.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal').getPoints(land.edges);
      outline.pop();
      outline.forEach((p, i) => { const q = outline[(i + outline.length - 1) % outline.length]; this.shores.push({ x: p.x, z: p.z, ex: q.x - p.x, ez: q.z - p.z, land }); });
    }
    this.layRoads();
    for (const site of SITES) this.siteHeights.set(site, this.plotHeight(site));
    this.known.clear();
  }

  siteHeight(site: Site) { return this.siteHeights.get(site)!; }
  road(id: string) { return this.roads.find((r) => r.def.id === id)!; }

  // ---- natural relief ------------------------------------------------------

  private bucket(x: number, z: number) {
    const bx = Math.floor(x / BUCKET), bz = Math.floor(z / BUCKET), key = `${bx},${bz}`;
    let b = this.buckets.get(key);
    if (b) return b;
    const cx = (bx + 0.5) * BUCKET, cz = (bz + 0.5) * BUCKET, z0 = bz * BUCKET, z1 = z0 + BUCKET, x0 = bx * BUCKET;
    const far = this.shores.map((s) => Math.sqrt(shoreDistance(cx, cz, s))), limit = Math.min(...far) + BUCKET * Math.SQRT2 + 0.1;
    const cross = new Map<Landmass, Shore[]>();
    for (const s of this.shores) {
      if (Math.min(s.z, s.z + s.ez) > z1 || Math.max(s.z, s.z + s.ez) < z0 || Math.max(s.x, s.x + s.ex) < x0) continue;
      const list = cross.get(s.land);
      if (list) list.push(s); else cross.set(s.land, [s]);
    }
    this.buckets.set(key, (b = { near: this.shores.filter((_, i) => far[i] <= limit), cross }));
    return b;
  }

  /** Height before anyone built anything, and how far inland. Writes [height, coast]. */
  private natural(x: number, z: number, out: [number, number]) {
    const { near, cross } = this.bucket(x, z);
    let best = Infinity, land = near[0].land;
    for (const s of near) { const d = shoreDistance(x, z, s); if (d < best) { best = d; land = s.land; } }
    let inside = false;
    for (const s of cross.get(land) ?? []) if (s.z > z !== s.z + s.ez > z && x < (s.ex * (z - s.z)) / s.ez + s.x) inside = !inside;
    let d = Math.sqrt(best) * (inside ? 1 : -1);
    if (d < OFFING) { out[0] = SEABED; out[1] = d; return; }
    // Wobbled so it isn't a perfect curve, except along built harbour fronts
    let calm = 0;
    for (const c of land.calm) calm = Math.max(calm, smoothstep(c.r, c.r / 2, Math.hypot(x - c.x, z - c.z)));
    d += fbm(x * 0.03, z * 0.03, 3) * 7 * (1 - calm);
    out[1] = d;
    if (d < 0) { out[0] = Math.max(SEABED, d * 0.13 - 0.25); return; }

    let h = lerp(-0.25, 2.3, smoothstep(0, 20, d)) + smoothstep(14, 130, d) * 5;
    h += land.cliff(x, z) * smoothstep(1, 13, d) * (5 + noise(x * 0.05, z * 0.05) * 1.6);
    let hills = 0;
    for (const k of HILLS) hills += k.h * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (2 * k.r * k.r));
    hills *= smoothstep(4, 55, d);
    h += hills * (1 + fbm(x * 0.022, z * 0.022, 4) * 0.35);
    out[0] = h + fbm(x * 0.035 + 40, z * 0.035, 3) * smoothstep(16, 60, d) * 1.3;
  }

  /** Natural height, read off the finest grid. Only used while setting out roads and plots. */
  private before(x: number, z: number) {
    const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), fx = x / CELL - ix, fz = z / CELL - iz, pair: [number, number] = [0, 0];
    const at = (i: number, j: number) => {
      const key = i * 65536 + j;
      let h = this.known.get(key);
      if (h === undefined) { this.natural(i * CELL, j * CELL, pair); this.known.set(key, (h = pair[0])); }
      return h;
    };
    return lerp(lerp(at(ix, iz), at(ix + 1, iz), fx), lerp(at(ix, iz + 1), at(ix + 1, iz + 1), fx), fz);
  }

  // ---- setting out ---------------------------------------------------------

  private layRoads() {
    for (const def of ROADS) {
      const points = [...def.points];
      if (!def.closed) for (const end of [0, points.length - 1]) for (const parent of this.roads) {
        const hit = parent.nearest(points[end][0], points[end][1]);
        if (hit.dist < 9) { points[end] = [hit.p.x, hit.p.z]; break; }
      }
      const road = new Road(def, points);
      this.gradeRoad(road);
      this.roads.push(road);
      for (const s of def.spans ?? []) {
        const a = road.nearest(...s.from).i, b = road.nearest(...s.to).i, from = Math.min(a, b), to = Math.max(a, b);
        this.spans.push({ road, kind: s.kind, from, to, box: around(road, from, to, road.half + 6), out: s.kind === 'tunnel' ? MOUTH : 0 });
      }
      for (let i = 0; i < road.count; i += 40) { const to = Math.min(road.count - 1, i + 39); this.runs.push({ road, from: i, to, box: around(road, i, to, road.half + 13) }); }
    }
  }

  /** Smooth a road's profile, keeping it level with any road it touches. */
  private gradeRoad(road: Road) {
    const n = road.count, pinned = new Uint8Array(n);
    let y = new Float32Array(n);
    road.pts.forEach((p, i) => {
      y[i] = Math.max(2.1, this.before(p.x, p.z));
      for (const other of this.roads) {
        const hit = other.nearest(p.x, p.z);
        // A road overhead or underneath is not a junction
        if (hit.dist < other.half + 1.2 && !this.spans.some((s) => s.road === other && hit.i > s.from && hit.i < s.to)) { y[i] = hit.p.y; pinned[i] = 1; }
      }
    });
    if (road.def.kind === 'steps') {
      // Straight flight from the lane up to the shrine terrace.
      const top = this.before(138, 62) + 0.4, start = y[0];
      road.pts.forEach((p, i) => (p.y = lerp(start, top, i / (n - 1))));
      return;
    }
    if (road.def.profile) { this.setProfile(road, y); return; }
    const at = (i: number) => road.def.closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i));
    for (let pass = 0; pass < 420; pass++) {
      const next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = pinned[i] ? y[i] : y[i] * 0.5 + (y[at(i - 1)] + y[at(i + 1)]) * 0.25;
      y = next;
    }
    road.pts.forEach((p, i) => (p.y = y[i]));
  }

  /** Heights drawn on the map: a smooth line through them, meeting other roads level at the ends. */
  private setProfile(road: Road, ground: Float32Array) {
    const n = road.count, marks = road.def.profile!.map(([x, z, y]) => [road.nearest(x, z).i, y]).sort((a, b) => a[0] - b[0]);
    if (marks[0][0] > 0) marks.unshift([0, ground[0]]);
    if (marks[marks.length - 1][0] < n - 1) marks.push([n - 1, ground[n - 1]]);
    let y = new Float32Array(n), k = 0;
    for (let i = 0; i < n; i++) {
      while (k < marks.length - 2 && i > marks[k + 1][0]) k++;
      const [a, ya] = marks[k], [b, yb] = marks[k + 1];
      y[i] = lerp(ya, yb, (i - a) / Math.max(1, b - a));
    }
    // Round off the corners where one slope meets the next
    for (let pass = 0; pass < 160; pass++) {
      const next = y.slice();
      for (let i = 1; i < n - 1; i++) next[i] = y[i] * 0.5 + (y[i - 1] + y[i + 1]) * 0.25;
      y = next;
    }
    road.pts.forEach((p, i) => (p.y = y[i]));
  }

  private plotHeight(site: Site) {
    if (site.kind === 'coop' || site.kind === 'restaurant') return QUAY.y;
    // At the top of the road that leads to it
    if (site.end) { const r = this.road(site.end); return r.at(r.count - 1).y; }
    // Sit level with the road outside when there is one.
    let near = { dist: 16, y: this.before(site.x, site.z) };
    for (const road of this.roads) {
      const hit = road.nearest(site.x + Math.sin(site.rot) * site.d / 2, site.z + Math.cos(site.rot) * site.d / 2);
      if (hit.dist < near.dist) near = { dist: hit.dist, y: hit.p.y + 0.08 };
    }
    return near.y;
  }

  // ---- working out a square ------------------------------------------------

  /** Ground from (x, z) towards +x and +z, `cells` squares a side and `step` metres each. */
  patch(x0: number, z0: number, step = CELL, cells = CELLS): Patch {
    const W = cells + 3, n = W * W, bx = x0 - step, bz = z0 - step, x1 = bx + (W - 1) * step, z1 = bz + (W - 1) * step;
    const field = (v = 99) => new Float32Array(n).fill(v);
    const height = field(0), coast = field(0), paved = field(), gravel = field(), plot = field(), paddy = field();
    const ground: (Site | null)[] = new Array(n).fill(null);
    const pair: [number, number] = [0, 0];
    for (let iz = 0, i = 0; iz < W; iz++) for (let ix = 0; ix < W; ix++, i++) { this.natural(bx + ix * step, bz + iz * step, pair); height[i] = pair[0]; coast[i] = pair[1]; }

    const each = (b: Box, fn: (i: number, x: number, z: number) => void) => {
      const ix0 = Math.max(0, Math.floor((b.x0 - bx) / step)), ix1 = Math.min(W - 1, Math.ceil((b.x1 - bx) / step));
      const iz0 = Math.max(0, Math.floor((b.z0 - bz) / step)), iz1 = Math.min(W - 1, Math.ceil((b.z1 - bz) / step));
      for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) fn(iz * W + ix, bx + ix * step, bz + iz * step);
    };
    const apart = (b: Box) => b.x0 > x1 || b.x1 < bx || b.z0 > z1 || b.z1 < bz;
    const box = (s: { x: number; z: number }, r: number): Box => ({ x0: s.x - r, x1: s.x + r, z0: s.z - r, z1: s.z + r });

    // Everything that wants the ground at its own level, weighed against its neighbours
    const sum = new Float32Array(n), sumH = new Float32Array(n), most = new Float32Array(n);
    const mark = (i: number, h: number, w: number, priority = 1) => {
      if (w <= 0) return;
      const k = w * w * w * priority;
      sum[i] += k; sumH[i] += h * k; most[i] = Math.max(most[i], w);
    };

    for (const road of this.roads) {
      const near = this.nearby(road, apart, each);
      if (!near) continue;
      const dist = road.def.kind === 'paved' ? paved : gravel, flat = road.half + 2.1, falloff = road.def.kind === 'steps' ? 5 : 10;
      for (const [i, [d2, s]] of near) {
        // Refine the 1 m samples to a true distance from the centreline.
        const x = bx + (i % W) * step, z = bz + Math.floor(i / W) * step, p = road.pts[s], dir = road.dir(s);
        const along = (x - p.x) * dir.x + (z - p.z) * dir.z;
        const d = Math.abs(along) < 1 ? Math.abs((x - p.x) * dir.z - (z - p.z) * dir.x) : Math.sqrt(d2);
        if (spanOf(this.spans, road, s)) continue; // the hill above carries on as it was
        const slope = (road.at(s + 1).y - road.at(s - 1).y) / (2 * road.step);
        dist[i] = Math.min(dist[i], d - road.half);
        mark(i, p.y + slope * Math.max(-1, Math.min(1, along)), 1 - smoothstep(0, falloff, d - flat), 6);
      }
    }
    for (const site of SITES) {
      const b = box(site, Math.hypot(site.w, site.d) / 2 + 9);
      if (apart(b)) continue;
      const y = this.siteHeight(site);
      each(b, (i, x, z) => {
        const d = rectDistance(x, z, site);
        mark(i, y, 1 - smoothstep(0, 7, d - 1.4));
        if (d < plot[i]) { plot[i] = d; ground[i] = site; }
      });
    }
    const wet = PADDY_RECTS.filter((r) => !apart(box(r, Math.hypot(r.w, r.d) / 2 + 12)));
    for (const r of wet) each({ x0: r.x - r.w / 2 - 12, x1: r.x + r.w / 2 + 12, z0: r.z - r.d / 2 - 12, z1: r.z + r.d / 2 + 12 }, (i, x, z) => {
      const d = rectDistance(x, z, r);
      paddy[i] = Math.min(paddy[i], d - 1);
      mark(i, r.level, 1 - smoothstep(0, 9, d - 2));
    });
    for (let i = 0; i < n; i++) if (sum[i] > 0) height[i] = lerp(height[i], sumH[i] / sum[i], most[i]);

    // Final overrides: paddy beds sit below their banks, and the quay drops straight into the harbour.
    for (const r of wet) each({ x0: r.x - r.w / 2 - 4, x1: r.x + r.w / 2 + 4, z0: r.z - r.d / 2 - 4, z1: r.z + r.d / 2 + 4 }, (i, x, z) => {
      if (rectDistance(x, z, r) < 2.1) height[i] = Math.min(height[i], r.level - 0.36);
    });
    each({ x0: QUAY.x0 - 28, x1: QUAY.x1 + 28, z0: QUAY.z0 - 2, z1: QUAY.z1 + 76 }, (i, x, z) => {
      const d = rectDistance(x, z, QUAY_RECT);
      if (d < 1) {
        height[i] = z > QUAY.z1 - 1.5 ? -2.6 : QUAY.y - 0.12;
        plot[i] = Math.min(plot[i], d);
      } else if (z > QUAY.z1) {
        // Dredged basin, easing up to the natural sea bed either side
        const w = smoothstep(26, 2, Math.max(QUAY.x0 - x, x - QUAY.x1, 0)) * smoothstep(75, 40, z - QUAY.z1);
        height[i] = Math.min(height[i], lerp(height[i], -2.6 - (z - QUAY.z1) * 0.06, w));
      }
    });

    const holes = this.clearSpans(height, plot, bx, bz, step, W, apart, each);
    const normal = new Float32Array(n * 3), v = new Vector3();
    for (let iz = 0, i = 0; iz < W; iz++) for (let ix = 0; ix < W; ix++, i++) {
      const l = height[ix ? i - 1 : i], r = height[ix < W - 1 ? i + 1 : i], u = height[iz ? i - W : i], d = height[iz < W - 1 ? i + W : i];
      v.set(l - r, step * 2, u - d).normalize().toArray(normal, i * 3);
    }
    const p: Patch = { x: x0, z: z0, step, cells, height, coast, paved, gravel, plot, paddy, normal, holes, color: new Float32Array(n * 3), grass: new Float32Array(n) };
    paint(p, ground);
    return p;
  }

  /** The closest sample of a road to every point it could reach, or null if none are close. */
  private nearby(road: Road, apart: (b: Box) => boolean, each: (b: Box, fn: (i: number, x: number, z: number) => void) => void) {
    const reach = road.half + 2.1 + (road.def.kind === 'steps' ? 5 : 10), near = new Map<number, [number, number]>();
    for (const run of this.runs) {
      if (run.road !== road || apart(run.box)) continue;
      for (let s = run.from; s <= run.to; s++) {
        // A bridge starts from a rounded bank; only what's on the ground shapes it
        if (spanOf(this.spans, road, s)?.kind === 'bridge') continue;
        const p = road.pts[s];
        each({ x0: p.x - reach, x1: p.x + reach, z0: p.z - reach, z1: p.z + reach }, (i, x, z) => {
          const d2 = (x - p.x) ** 2 + (z - p.z) ** 2, cur = near.get(i);
          if (!cur) near.set(i, [d2, s]); else if (d2 < cur[0]) { cur[0] = d2; cur[1] = s; }
        });
      }
    }
    return near.size ? near : null;
  }

  /** Keep hillsides out from over bridges, and off the road at a tunnel's mouth. */
  private clearSpans(height: Float32Array, plot: Float32Array, bx: number, bz: number, step: number, W: number, apart: (b: Box) => boolean, each: (b: Box, fn: (i: number, x: number, z: number) => void) => void) {
    let holes: Uint8Array | null = null;
    for (const s of this.spans) {
      if (apart(s.box)) continue;
      each(s.box, (i, x, z) => {
        const at = locate(s, x, z);
        if (!at) return;
        if (s.kind === 'bridge' || at.in < 7 || height[i] < at.y + TUNNEL_HEIGHT + 4) plot[i] = Math.min(plot[i], at.across - s.road.half - 1);
        // The first of the slope stays below the parapet
        if (s.kind === 'tunnel' && at.in < MOUTH && at.across < s.road.half + 5) height[i] = Math.min(height[i], at.y + TUNNEL_HEIGHT + 1.5);
        if (at.across > s.road.half + 2) return;
        if (s.kind === 'bridge') height[i] = Math.min(height[i], at.y - 1.5);
        else if (at.in > 1) height[i] = Math.max(height[i], at.y + TUNNEL_HEIGHT + 1.2);
      });
      if (s.kind !== 'tunnel') continue;
      // Where the slope at the mouth passes through the bore, take the ground away altogether
      for (let iz = 0; iz < W - 1; iz++) for (let ix = 0; ix < W - 1; ix++) {
        const at = locate(s, bx + (ix + 0.5) * step, bz + (iz + 0.5) * step, MOUTH);
        if (!at || at.in > 6 || at.across > s.road.half + 2) continue;
        const i = iz * W + ix, hs = [height[i], height[i + 1], height[i + W], height[i + W + 1]];
        if (Math.max(...hs) > at.y + 0.25 && Math.min(...hs) < at.y + TUNNEL_HEIGHT) (holes ??= new Uint8Array(W * W))[i] = 1;
      }
    }
    return holes;
  }
}

const spanOf = (spans: Span[], road: Road, i: number) => spans.find((s) => s.road === road && i >= s.from && i <= s.to);

/**
 * Where a point lies along a span: metres in from the nearer end, metres off the centreline, road level.
 * `over` counts that much beyond each end as well.
 */
export function locate(s: Span, x: number, z: number, over = 0) {
  if (x < s.box.x0 || x > s.box.x1 || z < s.box.z0 || z > s.box.z1) return null;
  const from = Math.max(0, s.from - over), to = Math.min(s.road.count - 1, s.to + over);
  let best = from, bd = Infinity;
  for (let i = from; i <= to; i++) { const p = s.road.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  const p = s.road.pts[best], a = s.road.pts[Math.max(0, best - 1)], b = s.road.pts[Math.min(s.road.count - 1, best + 1)], l = Math.hypot(b.x - a.x, b.z - a.z);
  const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, along = (x - p.x) * dx + (z - p.z) * dz;
  if ((best === from && along < -0.01) || (best === to && along > 0.01)) return null;
  return { in: Math.min(best + along - s.from, s.to - best - along), across: Math.abs((x - p.x) * dz - (z - p.z) * dx), y: p.y + ((b.y - a.y) / l) * along };
}

function shoreDistance(x: number, z: number, s: Shore) {
  const t = Math.min(1, Math.max(0, ((x - s.x) * s.ex + (z - s.z) * s.ez) / (s.ex * s.ex + s.ez * s.ez)));
  return (s.x + s.ex * t - x) ** 2 + (s.z + s.ez * t - z) ** 2;
}

function around(road: Road, from: number, to: number, r: number): Box {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = from; i <= to; i++) { const p = road.pts[i]; b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); }
  return { x0: b.x0 - r, x1: b.x1 + r, z0: b.z0 - r, z1: b.z1 + r };
}

const pal = (hex: string) => new Color(hex);
const PAL = {
  meadow: pal('#7b8a4c'), lush: pal('#5c743c'), dry: pal('#9f985f'), forest: pal('#544f33'), sand: pal('#d6c6a0'), wetSand: pal('#9c8a66'), seabed: pal('#7d8a62'),
  rock: pal('#99907f'), rockDark: pal('#7a7368'), verge: pal('#a3935f'), dirt: pal('#b09a70'), soil: pal('#7a5a3c'), gravel: pal('#b9ae98'), mud: pal('#5d4c34'),
};
const WOODED = HILLS.filter((k) => k.h > 10);

/** Colour every point, and say how much grass grows there. */
function paint(p: Patch, ground: (Site | null)[]) {
  const W = p.cells + 3, c = new Color();
  for (let i = 0; i < W * W; i++) {
    const x = p.x + ((i % W) - 1) * p.step, z = p.z + (Math.floor(i / W) - 1) * p.step;
    const h = p.height[i], d = p.coast[i], ny = p.normal[i * 3 + 1];
    if (d < OFFING) { c.copy(PAL.seabed).toArray(p.color, i * 3); continue; }
    const n1 = fbm(x * 0.025, z * 0.025, 4), n2 = noise(x * 0.21, z * 0.21);
    c.copy(PAL.meadow).lerp(PAL.lush, smoothstep(-0.25, 0.35, n1)).lerp(PAL.dry, smoothstep(0.1, 0.55, -n1) * 0.7);
    let wood = 0;
    for (const g of WOODED) wood = Math.max(wood, smoothstep(g.r * 1.5, g.r * 0.7, Math.hypot(x - g.x, z - g.z)));
    c.lerp(PAL.forest, wood * 0.75);
    c.multiplyScalar(1 + n2 * 0.06);
    let grass = 1;

    const steep = smoothstep(0.84, 0.7, ny + n2 * 0.04);
    c.lerp(n2 > 0 ? PAL.rock : PAL.rockDark, steep);
    grass *= 1 - steep;

    const beach = smoothstep(17, 9, d + n1 * 9) * smoothstep(3.4, 2, h);
    c.lerp(PAL.sand, beach);
    c.lerp(PAL.wetSand, smoothstep(0.7, 0.1, h) * smoothstep(8, 3, d) * 0.7);
    if (h < 0) c.lerp(PAL.seabed, smoothstep(-0.4, -5, h));
    grass *= 1 - smoothstep(0.1, 0.7, beach);

    const roadD = Math.min(p.paved[i], p.gravel[i]);
    c.lerp(PAL.verge, smoothstep(1.6, 0.1, roadD + n2 * 0.5) * 0.75);
    grass *= smoothstep(-0.1, 1.1, roadD);

    const site = ground[i], pd = p.plot[i];
    if (site && pd < 1.5) {
      const t = smoothstep(1.2, -0.8, pd + n2 * 0.7);
      const g = site.ground === 'soil' ? PAL.soil : site.ground === 'gravel' ? PAL.gravel : PAL.dirt;
      if (site.kind === 'pond') { const w = smoothstep(1.25, 1, Math.hypot((x - site.x) / 5.7, (z - site.z) / 3.95)); c.lerp(PAL.mud, w); grass *= 1 - w; }
      if (site.ground !== 'grass') { c.lerp(g, t); grass *= 1 - t; }
    }
    if (p.paddy[i] < 1) { c.lerp(PAL.mud, smoothstep(1, 0, p.paddy[i])); grass *= smoothstep(0, 1, p.paddy[i]); }
    if (x > QUAY.x0 - 1 && x < QUAY.x1 + 1 && z > QUAY.z0 - 1 && z < QUAY.z1 + 60) grass = 0;

    c.toArray(p.color, i * 3);
    p.grass[i] = grass * (h > 0.8 ? 1 : 0) * lerp(1, 0.55, wood);
  }
}
