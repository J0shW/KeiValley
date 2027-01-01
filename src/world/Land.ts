import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { fbm, lerp, noise, smoothstep } from '../core/math';
import { findJunctions, type Junction } from './Junctions';
import { onIslet } from './islets';
import { HILLS, ISLAND, LANDS, KEPT, QUAY, ROADS, SITES, TUNNEL_HEIGHT, type Box, TERRACES, type Landmass, type Quay, type Site, type SiteKind } from './layout';
import { built, FRONTAGES, HARBOURS, openness, RIVERS } from './mainland';
import { Relief } from './Relief';
import { Road } from './Road';
import { cutTerraces, paddyDistance, together, type Paddy } from './terraces';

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
/** How far a bridge's deck runs back over the bank at each end, so the two never have to meet at an edge. */
const BANK = 3;

/** A stretch of road that leaves the ground. */
export interface Span { road: Road; kind: 'bridge' | 'tunnel'; from: number; to: number; box: Box; /** Metres built beyond each end. */ out: number }

/** Is there a plot within `gap` of here? */
export const sitesNear = (land: Land, x: number, z: number, gap: number) => land.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 30 && rectDistance(x, z, s) < gap);
/** Signed distance to a rotated rectangle (negative inside). */
export function rectDistance(x: number, z: number, s: Pick<Site, 'x' | 'z' | 'w' | 'd' | 'rot'>) {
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

const within = (b: Box, x: number, z: number) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
const rectOf = (b: Box) => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0, rot: 0 });
/** Every harbour front there is. */
export const QUAYS: Quay[] = [QUAY, ...HARBOURS];
/** The harbour front a spot is on, if any. `out` counts that much of the water beyond it too. */
export const quayAt = (x: number, z: number, out = 0) => QUAYS.find((q) => x > q.x0 - (q.sea === 'west' ? out : 0) && x < q.x1 && z > q.z0 && z < q.z1 + (q.sea === 'west' ? 0 : out));

/** How much ground each of the plainer buildings takes: along the road, and back from it. */
const PLOTS: Partial<Record<SiteKind, { w: number; d: number; ground: Site['ground'] }>> = {
  minka: { w: 15, d: 13, ground: 'dirt' }, cottage: { w: 12, d: 11, ground: 'dirt' }, machiya: { w: 7.5, d: 10.6, ground: 'gravel' }, pocket: { w: 4.8, d: 10.6, ground: 'gravel' }, yard: { w: 6.2, d: 9, ground: 'dirt' }, zakkyo: { w: 6.9, d: 10.6, ground: 'gravel' }, townhouse: { w: 7.5, d: 10.6, ground: 'gravel' }, store: { w: 11.1, d: 10.6, ground: 'gravel' }, flats: { w: 12.5, d: 10.6, ground: 'gravel' },
  warehouse: { w: 17, d: 13, ground: 'gravel' }, barnyard: { w: 13, d: 11, ground: 'dirt' },
};
/** These stand right on the street, wall to wall. */
const STREET = new Set<SiteKind>(['machiya', 'zakkyo', 'townhouse', 'store', 'flats', 'pocket', 'yard']);
/** Steepest a road will climb without being told to. Farm tracks may do as they like. */
const GRADE = 0.105, TRACK_GRADE = 0.13;

/**
 * The shape of the ground, as a function of the map alone: no scene, no physics, no state. Any
 * square of it can be worked out at any scale, here or in a worker, and always comes out the same.
 * Natural relief comes first, then roads, building plots and paddies are levelled into it.
 */
export class Land {
  readonly roads: Road[] = [];
  readonly spans: Span[] = [];
  /** Every plot on the map: those laid out by hand, then the rows along the mainland's roads. */
  readonly sites: Site[] = [...SITES];
  readonly paddies: Paddy[] = [];
  readonly rivers: Road[] = [];
  /** Extra rise and fall laid over the land, where it's terraced. */
  private folds: { x0: number; z0: number; step: number; w: number; d: number; h: Float32Array }[] = [];
  /** Where roads meet, each a shape of its own. */
  junctions: Junction[] = [];
  private relief: Relief | null = null;
  private shores: Shore[] = [];
  /** The shore in lengths, with a circle round each. */
  private reaches: { x: number; z: number; r: number; run: Shore[] }[] = [];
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
    for (let i = 0; i < this.shores.length; i += 24) {
      const run = this.shores.slice(i, i + 24).filter((s) => s.land === this.shores[i].land), mid = run[run.length >> 1];
      this.reaches.push({ x: mid.x, z: mid.z, r: Math.max(...run.map((s) => Math.max(Math.hypot(s.x - mid.x, s.z - mid.z), Math.hypot(s.x + s.ex - mid.x, s.z + s.ez - mid.z)))), run });
      i += run.length - 24; // a new coast starts a new run
    }
    this.layRoads();
    this.shape();
    this.settle();
    this.terrace();
    for (const site of this.sites) this.siteHeights.set(site, this.plotHeight(site));
    this.junctions = findJunctions(this.roads, (r, i) => !!spanOf(this.spans, r, i), (jx, jz) => { const by = this.sites.filter((s) => Math.hypot(s.x - jx, s.z - jz) < 44); return (x, z) => by.some((s) => rectDistance(x, z, s) < 0.2); });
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
    // Whole stretches of coast are too far to matter; skip those first
    let least = Infinity;
    const some: Shore[] = [], gaps: number[] = [];
    for (const r of this.reaches) {
      if (Math.hypot(r.x - cx, r.z - cz) - r.r > least + BUCKET * Math.SQRT2 + 0.1) continue;
      for (const s of r.run) { const d = Math.sqrt(shoreDistance(cx, cz, s)); least = Math.min(least, d); some.push(s); gaps.push(d); }
    }
    const limit = least + BUCKET * Math.SQRT2 + 0.1;
    const cross = new Map<Landmass, Shore[]>();
    for (const s of this.shores) {
      if (Math.min(s.z, s.z + s.ez) > z1 || Math.max(s.z, s.z + s.ez) < z0 || Math.max(s.x, s.x + s.ex) < x0) continue;
      const list = cross.get(s.land);
      if (list) list.push(s); else cross.set(s.land, [s]);
    }
    this.buckets.set(key, (b = { near: some.filter((_, i) => gaps[i] <= limit), cross }));
    return b;
  }

  /** Height before anyone built anything, and how far inland. Writes [height, coast]. */
  private natural(x: number, z: number, out: [number, number]) {
    this.lie(x, z, out);
    for (const f of this.folds) {
      const u = (x - f.x0) / f.step, v = (z - f.z0) / f.step;
      if (u < 0 || v < 0 || u >= f.w - 1 || v >= f.d - 1) continue;
      const i = Math.floor(u), j = Math.floor(v), k = j * f.w + i, a = u - i, b = v - j;
      out[0] += Math.max(lerp(lerp(f.h[k], f.h[k + 1], a), lerp(f.h[k + f.w], f.h[k + f.w + 1], a), b), 2.6 - Math.max(2.6, out[0]));
    }
  }
  private lie(x: number, z: number, out: [number, number]) {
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
    if (land.relief && this.relief) { this.country(x, z, d, out); return; }
    let hills = 0;
    for (const k of HILLS) hills += k.h * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (2 * k.r * k.r));
    hills *= smoothstep(4, 55, d);
    h += hills * (1 + fbm(x * 0.022, z * 0.022, 4) * 0.35);
    out[0] = h + fbm(x * 0.035 + 40, z * 0.035, 3) * smoothstep(16, 60, d) * 1.3;
  }

  /** Mainland ground: the relief, roughened up, with rivers cut into it. */
  private country(x: number, z: number, d: number, out: [number, number]) {
    const pair = this.pair;
    this.relief!.at(x, z, pair);
    const wild = pair[1];
    let h = lerp(-0.25, 2.3, smoothstep(0, 20, d));
    h = lerp(h, Math.max(2.4, pair[0]), smoothstep(8, 62, d));
    if (wild > 0.5) h += (fbm(x * 0.011 + 7, z * 0.011, 5) * wild + fbm(x * 0.05, z * 0.05, 2) * Math.min(3, wild * 0.25)) * smoothstep(8, 62, d);
    h += fbm(x * 0.035 + 40, z * 0.035, 3) * smoothstep(16, 60, d) * 0.9;
    for (const r of this.rivers) {
      const near = r.within(x, z, 46);
      if (!near) continue;
      const t = near.dist - r.half, y = near.p.y;
      h = Math.min(Math.max(h, y + 0.8 * smoothstep(16, 3, t)), y - 1.1 + Math.max(0, t + 1.2) * 0.62 + Math.max(0, t - 12) * 1.2);
    }
    out[0] = h;
  }
  private pair: [number, number] = [0, 0];

  /** Natural height, straight from the sums. */
  private ground(x: number, z: number) { const out: [number, number] = [0, 0]; this.natural(x, z, out); return out; }

  /** Is any of the mainland, or a road to it, in a square this wide round here? */
  mainlandNear(x: number, z: number, wide: number) {
    return this.relief!.inland(x, z) > -wide || this.roads.some((r) => r.def.mainland && !!r.within(x, z, wide));
  }

  /** How thickly trees grow on the mainland, 0 to 1. */
  wood(x: number, z: number, coast: number) {
    if (coast < 9 || onIslet(x, z)) return 0;
    const open = openness(x, z);
    return open >= 1 ? 0 : smoothstep(-0.62, -0.38, fbm(x * 0.009, z * 0.009, 3)) * smoothstep(9, 24, coast) * (1 - open);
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
        const hit = parent.within(points[end][0], points[end][1], 9);
        if (hit) { points[end] = [hit.p.x, hit.p.z]; break; }
      }
      const road = new Road(def, points);
      this.gradeRoad(road);
      this.roads.push(road);
      for (const s of def.spans ?? []) {
        const a = road.nearest(...s.from).i, b = road.nearest(...s.to).i, from = Math.min(a, b), to = Math.max(a, b);
        this.spans.push({ road, kind: s.kind, from, to, box: around(road, from, to, road.half + 6), out: s.kind === 'tunnel' ? MOUTH : BANK });
      }
      for (let i = 0; i < road.count; i += 40) { const to = Math.min(road.count - 1, i + 39); this.runs.push({ road, from: i, to, box: around(road, i, to, road.half + 13) }); }
    }
  }

  /** Raise the mainland round its roads, and run the rivers down through it. */
  private shape() {
    for (const land of LANDS) {
      if (!land.relief) continue;
      this.relief = new Relief(land, this.roads.filter((r) => r.def.mainland), (r, i) => !!spanOf(this.spans, r, i), this.shores.filter((s) => s.land === land));
    }
    for (const r of RIVERS) {
      const river = new Road({ id: r.id, kind: 'gravel', width: r.width, points: r.points.map(([x, z]) => [x, z] as const) });
      const marks = r.points.map(([x, z, y]) => [river.nearest(x, z).i, y]);
      for (let i = 0, k = 0; i < river.count; i++) { while (k < marks.length - 2 && i > marks[k + 1][0]) k++; river.pts[i].y = lerp(marks[k][1], marks[k + 1][1], smoothstep(marks[k][0], marks[k + 1][0], i)); }
      this.rivers.push(river);
    }
  }

  /** Put buildings along the mainland's roads, wherever there is room for them. */
  private settle() {
    const taken: Site[] = [...SITES];
    let shuffle = 0;
    for (const f of FRONTAGES) {
      const road = this.road(f.road), [a, b] = road.between(f.from, f.to), way = Math.sign(b - a);
      const put = (kind: SiteKind, i: number, style: number) => {
        const plot = PLOTS[kind]!, tight = STREET.has(kind), mid = i + way * Math.round(plot.w / 2 / road.step), off = road.half + (tight ? 0.75 : 1.7) + (f.back ?? 0) + plot.d / 2;
        if ((b - mid) * way < 0) return 0;
        const p = road.side(mid, f.side * off), d = road.dir(mid);
        // Turned to face the road
        const site: Site = { kind, x: p.x, z: p.z, w: plot.w, d: plot.d, rot: Math.atan2(d.z * f.side, -d.x * f.side), ground: plot.ground, style };
        if (!this.fits(site, road.at(mid).y, taken, tight)) return 0;
        // A narrow lane can slip between the places looked at. Leave the gap, and everybody else where they are
        if (!this.astride(site)) { this.sites.push(site); taken.push(site); }
        return Math.round((plot.w + f.gap) / road.step);
      };
      for (let i = a, k = 0, last = 0; (b - i) * way > 0;) {
        const n = f.kinds.length, style = (shuffle * 5 + k) % 16;
        const kind = f.kinds[(k + (shuffle++ % 7 === 3 ? 1 : 0)) % n], step = put(kind, i, style) || (last > 0 && f.fill ? put(f.fill, i, style + k) : 0);
        if (step) { i += way * step; k++; last = 2; } else { i += way * 3; last--; }
      }
    }
  }
  /** Has it been put down on top of a road? */
  private astride(s: Site) {
    const c = Math.cos(s.rot), n = Math.sin(s.rot);
    for (let u = -s.w / 2; u <= s.w / 2; u += 1) for (let v = -s.d / 2; v <= s.d / 2; v += 1) if (this.roads.some((r) => r.within(s.x + u * c + v * n, s.z - u * n + v * c, r.half))) return true;
    return false;
  }
  private fits(s: Site, level: number, taken: Site[], tight: boolean) {
    const c = Math.cos(s.rot), n = Math.sin(s.rot), at = (u: number, v: number): [number, number] => [s.x + u * c + v * n, s.z - u * n + v * c], edge: [number, number][] = [];
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) edge.push(at(u * (s.w + (tight ? 0 : 1)), v * (s.d + (tight ? 0 : 1))));
    for (const [x, z] of edge) {
      if (this.roads.some((r) => r.within(x, z, r.half + (tight ? 0.6 : 0.9))) || this.rivers.some((r) => r.within(x, z, 14)) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < 28 && rectDistance(x, z, o) < (tight ? 0.05 : 0.8)) || QUAYS.some((q) => rectDistance(x, z, rectOf(q)) < 1)) return false;
    }
    if (taken.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < (tight ? 6 : 9))) return false;
    return edge.every(([x, z]) => { const [h, d] = this.ground(x, z); return d > 13 && Math.abs(h - level) < 6; });
  }

  /** Cut rice terraces into the slopes, clear of everything that's already there. */
  private terrace() {
    const pair: [number, number] = [0, 0], REACH = 40;
    for (const areas of together(TERRACES)) {
      const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      for (const a of areas) { box.x0 = Math.min(box.x0, a.x - a.r - 32); box.x1 = Math.max(box.x1, a.x + a.r + 32); box.z0 = Math.min(box.z0, a.z - a.r - 32); box.z1 = Math.max(box.z1, a.z + a.r + 32); }
      const spots = this.sites.map((s) => ({ s, r: Math.hypot(s.w, s.d) / 2 + REACH })).filter(({ s, r }) => s.x > box.x0 - r && s.x < box.x1 + r && s.z > box.z0 - r && s.z < box.z1 + r);
      // Points along whatever runs past, a few metres apart, with the room each wants either side
      const line: number[] = [], near = new Map<number, number[]>(), cell = (x: number, z: number) => Math.floor(x / REACH) * 65536 + Math.floor(z / REACH);
      for (const [list, room] of [[this.roads, 3.4], [this.rivers, 9]] as const) for (const r of list) for (let i = 0; i < r.count; i += 3) { const p = r.pts[i]; if (p.x < box.x0 - REACH || p.x > box.x1 + REACH || p.z < box.z0 - REACH || p.z > box.z1 + REACH) continue; const k = cell(p.x, p.z), g = near.get(k); if (g) g.push(line.length); else near.set(k, [line.length]); line.push(p.x, p.z, r.half + room); }
      const none: number[] = [], clear = (x: number, z: number) => {
        let c = REACH;
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of near.get(cell(x + i * REACH, z + j * REACH)) ?? none) { const dx = line[k] - x, dz = line[k + 1] - z, d = dx * dx + dz * dz, far = c + line[k + 2]; if (far > 0 ? d < far * far : false) c = Math.sqrt(d) - line[k + 2]; }
        for (const { s, r } of spots) if (Math.abs(s.x - x) < r && Math.abs(s.z - z) < r) c = Math.min(c, rectDistance(x, z, s) - 3);
        for (const k of KEPT) c = Math.min(c, Math.hypot(k.x - x, k.z - z) - k.r);
        return c;
      };
      // The land rolls more here than anywhere near a road
      const STEP = 8, W = Math.ceil((box.x1 - box.x0) / STEP) + 2, D = Math.ceil((box.z1 - box.z0) / STEP) + 2, h = new Float32Array(W * D), room = new Float32Array(W * D).fill(-9);
      for (let j = 0, k = 0; j < D; j++) for (let i = 0; i < W; i++, k++) {
        const x = box.x0 + i * STEP, z = box.z0 + j * STEP; let inside = 0;
        for (const a of areas) { const d = smoothstep(a.r + 26, a.r - 22, Math.hypot(x - a.x, z - a.z)) * (a.roll ?? 7); if (d > inside) inside = d; }
        if (!inside) continue;
        room[k] = clear(x, z);
        h[k] = inside * smoothstep(0, REACH - 4, room[k]) * (0.45 + noise(x * 0.0085 + 3, z * 0.0085 + 11) * 0.9);
      }
      this.folds.push({ x0: box.x0, z0: box.z0, step: STEP, w: W, d: D, h });
      cutTerraces(areas, (x, z) => { const c = clear(x, z); if (c < -4) return { h: 0, clear: c }; this.natural(x, z, pair); return { h: pair[0], clear: Math.min(c, pair[1] - 9) }; }, this.paddies);
    }
  }

  /** Smooth a road's profile, keeping it level with any road it touches. */
  private gradeRoad(road: Road) {
    const n = road.count, pinned = new Uint8Array(n);
    let y = new Float32Array(n);
    road.pts.forEach((p, i) => {
      if (!road.def.profile) y[i] = Math.max(2.1, this.before(p.x, p.z));
      for (const other of this.roads) {
        const hit = other.within(p.x, p.z, other.half + 1.2);
        // A road overhead or underneath is not a junction
        if (hit && !this.spans.some((s) => s.road === other && hit.i > s.from && hit.i < s.to)) { y[i] = hit.p.y; pinned[i] = 1; }
      }
    });
    if (road.def.kind === 'steps') {
      // Straight flight from the lane up to the shrine terrace.
      const top = this.before(138, 62) + 0.4, start = y[0];
      // The first step is where the lane ends, with both its corners clear of the traffic
      const lane = this.roads.filter((o) => o !== road && o.within(road.pts[0].x, road.pts[0].z, o.half)), side = new Vector3();
      let foot = 0; while (foot < n - 2 && lane.some((o) => [-1, 0, 1].some((k) => { road.side(foot, k * (road.half + 0.3), side); return o.within(side.x, side.z, o.half + 0.35); }))) foot++;
      road.foot = foot; road.pts.forEach((p, i) => (p.y = lerp(start, top, Math.max(0, i - foot) / (n - 1 - foot))));
      return;
    }
    if (road.def.profile) { this.setProfile(road, y, pinned); return; }
    const at = (i: number) => road.def.closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i));
    for (let pass = 0; pass < 420; pass++) {
      const next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = pinned[i] ? y[i] : y[i] * 0.5 + (y[at(i - 1)] + y[at(i + 1)]) * 0.25;
      y = next;
    }
    ease(y, pinned, !!road.def.closed, (road.def.kind === 'paved' ? GRADE : TRACK_GRADE) * road.step);
    road.pts.forEach((p, i) => (p.y = y[i]));
  }

  /** Heights drawn on the map: a smooth line through them, meeting other roads level at the ends. */
  private setProfile(road: Road, ground: Float32Array, pinned: Uint8Array) {
    const n = road.count, marks = road.def.profile!.map(([x, z, y]) => [road.nearest(x, z).i, y]).sort((a, b) => a[0] - b[0]);
    const end = (i: number) => (pinned[i] ? ground[i] : Math.max(2.1, this.before(road.pts[i].x, road.pts[i].z)));
    if (marks[0][0] > 0) marks.unshift([0, end(0)]);
    if (marks[marks.length - 1][0] < n - 1) marks.push([n - 1, end(n - 1)]);
    let y = new Float32Array(n), k = 0;
    for (let i = 0; i < n; i++) {
      while (k < marks.length - 2 && i > marks[k + 1][0]) k++;
      const [a, ya] = marks[k], [b, yb] = marks[k + 1];
      y[i] = lerp(ya, yb, (i - a) / Math.max(1, b - a));
      if (road.def.mainland && pinned[i]) y[i] = ground[i];
    }
    // Round off the corners where one slope meets the next
    for (let pass = 0; pass < 160; pass++) {
      const next = y.slice();
      for (let i = 1; i < n - 1; i++) if (!pinned[i] || !road.def.mainland) next[i] = y[i] * 0.5 + (y[i - 1] + y[i + 1]) * 0.25;
      y = next;
    }
    road.pts.forEach((p, i) => (p.y = y[i]));
  }

  private plotHeight(site: Site) {
    const quay = quayAt(site.x, site.z);
    if (quay) return quay.y;
    // At the top of the road that leads to it
    if (site.end) { const r = this.road(site.end); return r.at(r.count - 1).y; }
    // Sit level with the road outside when there is one.
    let near = { dist: 16, y: site.style !== undefined && !within(ISLAND, site.x, site.z) ? this.ground(site.x, site.z)[0] : this.before(site.x, site.z) };
    for (const road of this.roads) {
      const hit = road.within(site.x + Math.sin(site.rot) * site.d / 2, site.z + Math.cos(site.rot) * site.d / 2, near.dist);
      if (hit) near = { dist: hit.dist, y: hit.p.y + 0.08 };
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
      const flat = road.half + 2.1, falloff = road.def.kind === 'steps' ? 5 : 10;
      for (const [i, hits] of near) for (let h = 0; h < hits.length; h += 2) {
        const d2 = hits[h], s = hits[h + 1];
        // Refine the 1 m samples to a true distance from the centreline.
        const x = bx + (i % W) * step, z = bz + Math.floor(i / W) * step, p = road.pts[s], dir = road.dir(s);
        const along = (x - p.x) * dir.x + (z - p.z) * dir.z;
        const d = Math.abs(along) < 1 ? Math.abs((x - p.x) * dir.z - (z - p.z) * dir.x) : Math.sqrt(d2);
        if (spanOf(this.spans, road, s)) continue; // the hill above carries on as it was
        const slope = (road.at(s + 1).y - road.at(s - 1).y) / (2 * road.step);
        const dist = road.paved(s) ? paved : gravel;
        dist[i] = Math.min(dist[i], d - road.half);
        mark(i, p.y + slope * Math.max(-1, Math.min(1, along)), 1 - smoothstep(0, falloff, d - flat), 6);
      }
    }
    for (const j of this.junctions) {
      const b = box(j, j.reach);
      if (apart(b)) continue;
      const dist = j.paved ? paved : gravel;
      each(b, (i, x, z) => { const near = Math.min(paved[i], gravel[i]); if (near > 0 && near < 5) dist[i] = Math.min(dist[i], j.edge(x, z)); });
    }
    for (const site of this.sites) {
      const b = box(site, Math.hypot(site.w, site.d) / 2 + 9);
      if (apart(b)) continue;
      const y = this.siteHeight(site);
      each(b, (i, x, z) => {
        const d = rectDistance(x, z, site);
        mark(i, y, 1 - smoothstep(0, 7, d - 1.4));
        if (d < plot[i]) { plot[i] = d; ground[i] = site; }
      });
    }
    const wide = (p: Paddy, m: number): Box => ({ x0: p.x0 - m, x1: p.x1 + m, z0: p.z0 - m, z1: p.z1 + m }), wet = this.paddies.filter((p) => !apart(wide(p, 9))), beds: number[] = [], edges: number[] = [], near = wet.length ? new Uint8Array(n) : null;
    for (const p of wet) each(wide(p, 9), (i, x, z) => {
      const d = paddyDistance(p, x, z);
      paddy[i] = Math.min(paddy[i], d - 1);
      mark(i, p.level, 1 - smoothstep(0, 7, d - 1.5));
      if (d < 1) beds.push(i, p.level - 0.36); else if (d < 2.1) edges.push(i, p.level - 0.36);
      if (d < 1.5) near![i]++;
    });
    for (let i = 0; i < n; i++) if (sum[i] > 0) height[i] = lerp(height[i], sumH[i] / sum[i], most[i]);

    // Final overrides: paddy beds sit below their banks, and the quay drops straight into the harbour.
    // Just over the bank the ground only has to drop if that's somebody else's field, standing higher
    for (let k = 0; k < edges.length; k += 2) if (near![edges[k]]) beds.push(edges[k], edges[k + 1]);
    for (let k = 0; k < beds.length; k += 2) height[beds[k]] = Math.min(height[beds[k]], beds[k + 1]);
    for (const q of QUAYS) {
      const west = q.sea === 'west', rect = rectOf(q), basin = west ? { x0: q.x0 - 76, x1: q.x1 + 2, z0: q.z0 - 28, z1: q.z1 + 28 } : { x0: q.x0 - 28, x1: q.x1 + 28, z0: q.z0 - 2, z1: q.z1 + 76 };
      if (!apart(basin)) each(basin, (i, x, z) => {
        const d = rectDistance(x, z, rect), out = west ? q.x0 - x : z - q.z1, past = west ? Math.max(q.z0 - z, z - q.z1, 0) : Math.max(q.x0 - x, x - q.x1, 0);
        if (d < 1) {
          height[i] = out > -1.5 ? -2.6 : q.y - 0.12;
          plot[i] = Math.min(plot[i], d);
        } else if (out > 0) {
          // Dredged basin, easing up to the natural sea bed either side
          const w = smoothstep(26, 2, past) * smoothstep(75, 40, out);
          height[i] = Math.min(height[i], lerp(height[i], -2.6 - out * 0.06, w));
        }
      });
    }

    const holes = this.clearSpans(height, plot, bx, bz, step, W, apart, each);
    const normal = new Float32Array(n * 3), v = new Vector3();
    for (let iz = 0, i = 0; iz < W; iz++) for (let ix = 0; ix < W; ix++, i++) {
      const l = height[ix ? i - 1 : i], r = height[ix < W - 1 ? i + 1 : i], u = height[iz ? i - W : i], d = height[iz < W - 1 ? i + W : i];
      v.set(l - r, step * 2, u - d).normalize().toArray(normal, i * 3);
    }
    const p: Patch = { x: x0, z: z0, step, cells, height, coast, paved, gravel, plot, paddy, normal, holes, color: new Float32Array(n * 3), grass: new Float32Array(n) };
    paint(p, ground, (x, z, coast) => this.wood(x, z, coast));
    return p;
  }

  /**
   * The closest sample of a road to every point it could reach, as [distance squared, sample], or null if none are close.
   * Between two legs of a switchback both count, so the bank runs evenly from one down to the other.
   */
  private nearby(road: Road, apart: (b: Box) => boolean, each: (b: Box, fn: (i: number, x: number, z: number) => void) => void) {
    const reach = road.half + 2.1 + (road.def.kind === 'steps' ? 5 : 10), near = new Map<number, number[]>(), LEG = 14, stacked = !!road.def.stacked;
    for (const run of this.runs) {
      if (run.road !== road || apart(run.box)) continue;
      for (let s = run.from; s <= run.to; s++) {
        // A bridge starts from a rounded bank; only what's on the ground shapes it
        if (spanOf(this.spans, road, s)?.kind === 'bridge') continue;
        const p = road.pts[s];
        each({ x0: p.x - reach, x1: p.x + reach, z0: p.z - reach, z1: p.z + reach }, (i, x, z) => {
          const d2 = (x - p.x) ** 2 + (z - p.z) ** 2, cur = near.get(i);
          if (!cur) { near.set(i, [d2, s]); return; }
          // Samples come in order, so anything well past the last one kept is another leg
          const k = stacked && s - cur[cur.length - 1] > LEG ? cur.length : cur.length - 2;
          if (k === cur.length) cur.push(d2, s); else if (d2 < cur[k]) { cur[k] = d2; cur[k + 1] = s; }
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
        const at = locate(s, x, z, s.kind === 'bridge' ? s.out : 0);
        if (!at) return;
        if (s.kind === 'bridge' || at.in < 7 || height[i] < at.y + TUNNEL_HEIGHT + 4) plot[i] = Math.min(plot[i], at.across - s.road.half - 1);
        // The first of the slope stays below the parapet
        if (s.kind === 'tunnel' && at.in < MOUTH && at.across < s.road.half + 5) height[i] = Math.min(height[i], at.y + TUNNEL_HEIGHT + 1.5);
        if (at.across > s.road.half + 2 || at.in < 0) return;
        // The bank only starts to fall away once it's well under the deck
        if (s.kind === 'bridge') height[i] = Math.min(height[i], at.y - 0.12 - Math.min(1.38, Math.max(0, at.in) * 0.7));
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

/** Shave the steep parts off a profile: no two samples may differ by more than `rise` for each step between them. */
function ease(y: Float32Array, pinned: Uint8Array, closed: boolean, rise: number) {
  const n = y.length;
  /** The highest line through these points that never climbs faster than that. */
  const under = (from: Float32Array) => {
    const out = from.slice(), laps = closed ? 2 : 1;
    for (let k = 1; k < n * laps; k++) out[k % n] = Math.min(out[k % n], out[(k - 1) % n] + rise);
    for (let k = n * laps - 2; k >= 0; k--) out[k % n] = Math.min(out[k % n], out[(k + 1) % n] + rise);
    return out;
  };
  const flip = (v: Float32Array) => v.map((h) => -h);
  // Junctions stay where they are, so first bring everything within reach of them
  const top = under(y.map((h, i) => (pinned[i] ? h : 1e6))), bottom = flip(under(y.map((h, i) => (pinned[i] ? -h : 1e6))));
  for (let i = 0; i < n; i++) if (!pinned[i]) y[i] = Math.min(top[i], Math.max(bottom[i], y[i]));
  // Halfway between the gentlest line below and the gentlest above is gentle too
  const low = under(y), high = flip(under(flip(y)));
  for (let i = 0; i < n; i++) if (!pinned[i]) y[i] = (high[i] + low[i]) / 2;
}

/** Where the bridges on a road begin and end, counting the deck laid over the bank. */
export const bridgesOn = (spans: Span[], road: Road) => spans.filter((s) => s.road === road && s.kind === 'bridge').map((s) => [Math.max(0, s.from - s.out), Math.min(road.count - 1, s.to + s.out)] as const);
/** Close enough to the end of a bridge that there's always a guard rail leading up to it. */
export const leadsOn = (bridges: (readonly [number, number])[], i: number) => bridges.some(([a, b]) => (i <= a && i > a - 13) || (i >= b && i < b + 13));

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
function paint(p: Patch, ground: (Site | null)[], forest: (x: number, z: number, coast: number) => number) {
  const W = p.cells + 3, c = new Color(), quays = QUAYS.filter((q) => p.x < q.x1 + 70 && p.x + p.cells * p.step > q.x0 - 70 && p.z < q.z1 + 70 && p.z + p.cells * p.step > q.z0 - 70);
  for (let i = 0; i < W * W; i++) {
    const x = p.x + ((i % W) - 1) * p.step, z = p.z + (Math.floor(i / W) - 1) * p.step;
    const h = p.height[i], d = p.coast[i], ny = p.normal[i * 3 + 1];
    if (d < OFFING) { c.copy(PAL.seabed).toArray(p.color, i * 3); continue; }
    const n1 = fbm(x * 0.025, z * 0.025, 4), n2 = noise(x * 0.21, z * 0.21);
    c.copy(PAL.meadow).lerp(PAL.lush, smoothstep(-0.25, 0.35, n1)).lerp(PAL.dry, smoothstep(0.1, 0.55, -n1) * 0.7);
    let wood = 0;
    if (!within(ISLAND, x, z)) wood = forest(x, z, d);
    else for (const g of WOODED) wood = Math.max(wood, smoothstep(g.r * 1.5, g.r * 0.7, Math.hypot(x - g.x, z - g.z)));
    c.lerp(PAL.forest, wood * 0.75);
    c.multiplyScalar(1 + n2 * 0.06);
    let grass = 1;

    const steep = smoothstep(0.84, 0.7, ny + n2 * 0.04);
    c.lerp(n2 > 0 ? PAL.rock : PAL.rockDark, steep * (1 - wood * 0.7));
    grass *= 1 - steep;

    // Between the buildings in town it's all yards and parking
    const town = smoothstep(0.1, 0.7, built(x, z) + n1 * 0.35) * smoothstep(26, 9, p.plot[i]);
    if (town) { c.lerp(PAL.gravel, town * (0.8 + n2 * 0.12)); grass *= 1 - town * 0.95; }

    // Trodden ground between the houses of the old village
    const lived = smoothstep(1, 0.72, Math.hypot((x - 62) / 128, (z - 112) / 44) + n1 * 0.3) * (within(ISLAND, x, z) ? 1 : 0);
    if (lived) { c.lerp(PAL.dirt, lived * (0.6 + n2 * 0.2)); grass *= 1 - lived * smoothstep(-0.55, 0.15, n2 + n1) * 0.94; }

    const beach = smoothstep(17, 9, d + n1 * 9) * smoothstep(3.4, 2, h);
    c.lerp(PAL.sand, beach);
    c.lerp(PAL.wetSand, smoothstep(0.7, 0.1, h) * smoothstep(8, 3, d) * (onIslet(x, z) ? 0.25 : 0.7));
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
    if (p.paddy[i] < 1) { c.lerp(p.step > CELL ? PAL.lush : PAL.mud, smoothstep(-0.6, -1.2, p.paddy[i])); grass *= smoothstep(0, 1, p.paddy[i]); }
    if (quays.some((q) => x > q.x0 - (q.sea === 'west' ? 60 : 1) && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + (q.sea === 'west' ? 1 : 60))) grass = 0;

    c.toArray(p.color, i * 3);
    p.grass[i] = grass * (h > 0.8 ? 1 : 0) * lerp(1, 0.55, wood);
  }
}
