import { fbm, seeded, smoothstep } from '../core/math';

/**
 * Rice terraces. A hillside is shared out among fields that lie along the slope: long and narrow
 * where it's steep, broad where it's nearly flat, every one a different shape and at its own level.
 */
export interface Paddy {
  level: number;
  /** The water's edge, as x, z, x, z and so on, with the field on the left. */
  edge: Float32Array;
  /** Middle, and the box round it. */
  x: number; z: number; x0: number; x1: number; z0: number; z1: number;
}
/** Somewhere to cut terraces: a rough circle. `broad` makes every field that much bigger. */
export interface Terraces { x: number; z: number; r: number; broad?: number; /** How much the land rises and falls, in metres. */ roll?: number }

/** What the land is like at a point: how high, and how many metres clear of roads, rivers, buildings and the sea. */
type Survey = (x: number, z: number) => { h: number; clear: number };

/** Metres between places surveyed, and between points when shapes are drawn. */
const COARSE = 4, FINE = 1.5;
/** From the middle of a bank to the water. */
export const BANK = 0.75;
/** Steepest ground anybody would dig, and how far the ground may fall under one field. */
const STEEP = 0.62, SPREAD = 4.6;

/** How far to the water's edge; negative standing in the field. */
export function paddyDistance(p: Paddy, x: number, z: number) {
  const e = p.edge, n = e.length;
  let best = Infinity, inside = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = e[j], az = e[j + 1], bx = e[i], bz = e[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (d < best) best = d;
    if (az > z !== bz > z && x < ax + ((z - az) / dz) * dx) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

/** The same edge, moved outwards by `by` metres. */
export function offset(edge: Float32Array, by: number) {
  const n = edge.length, out = new Float32Array(n);
  for (let i = 0; i < n; i += 2) {
    const a = (i + n - 2) % n, b = (i + 2) % n, dx = edge[b] - edge[a], dz = edge[b + 1] - edge[a + 1], l = Math.hypot(dx, dz) || 1;
    out[i] = edge[i] + (dz / l) * by; out[i + 1] = edge[i + 1] - (dx / l) * by;
  }
  return out;
}

interface Seed { x: number; z: number; h: number; /** Downhill. */ gx: number; gz: number; slope: number; /** Half as long, and half as deep, as it would like to be. */ a: number; b: number }

/** Areas that touch are dug together, so their fields fit. */
export function together(areas: Terraces[]) {
  const out: Terraces[][] = [], left = [...areas];
  while (left.length) {
    const group = [left.pop()!];
    for (let i = 0; i < group.length; i++) for (let k = left.length - 1; k >= 0; k--) if (Math.hypot(left[k].x - group[i].x, left[k].z - group[i].z) < left[k].r + group[i].r + 20) group.push(...left.splice(k, 1));
    out.push(group);
  }
  return out;
}

/** Share out every piece of ground among fields. */
export function cutTerraces(areas: Terraces[], survey: Survey, out: Paddy[]) {
  const pad = 12, x0 = Math.floor(Math.min(...areas.map((a) => a.x - a.r)) - pad), z0 = Math.floor(Math.min(...areas.map((a) => a.z - a.r)) - pad), wide = Math.max(...areas.map((a) => a.x + a.r)) + pad - x0, deep = Math.max(...areas.map((a) => a.z + a.r)) + pad - z0;
  /** Metres in from the edge of the land being dug. */
  const within = (x: number, z: number) => { let d = -99; for (const a of areas) { const dx = x - a.x, dz = z - a.z; d = Math.max(d, a.r - Math.sqrt(dx * dx + dz * dz)); } return d; };
  const CW = Math.ceil(wide / COARSE) + 2, CH = Math.ceil(deep / COARSE) + 2, high = new Float32Array(CW * CH), room = new Float32Array(CW * CH).fill(-9);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const x = x0 + i * COARSE, z = z0 + j * COARSE, d = within(x, z);
    if (d < -12) continue;
    const s = survey(x, z); high[j * CW + i] = s.h;
    // Ragged at the edges, with the odd thicket left standing in the middle
    room[j * CW + i] = Math.min(s.clear, d + fbm(x * 0.021 + 7, z * 0.021, 2) * 30, (0.42 - fbm(x * 0.03 - 40, z * 0.03 + 3, 2)) * 40);
  }
  const read = (f: Float32Array, x: number, z: number) => {
    const u = (x - x0) / COARSE, v = (z - z0) / COARSE, i = Math.max(0, Math.min(CW - 2, Math.floor(u))), j = Math.max(0, Math.min(CH - 2, Math.floor(v))), fx = u - i, fz = v - j, k = j * CW + i;
    return (f[k] * (1 - fx) + f[k + 1] * fx) * (1 - fz) + (f[k + CW] * (1 - fx) + f[k + CW + 1] * fx) * fz;
  };
  const fall = (x: number, z: number) => { const e = 7; return [(read(high, x - e, z) - read(high, x + e, z)) / (2 * e), (read(high, x, z - e) - read(high, x, z + e)) / (2 * e)]; };

  // ---- one seed to a field, no two closer than the fields are big
  const seeds: Seed[] = [], HASH = 24, grid = new Map<number, number[]>(), key = (x: number, z: number) => Math.floor((x - x0) / HASH) * 4096 + Math.floor((z - z0) / HASH);
  const around = (x: number, z: number, reach: number, fn: (i: number) => void) => { for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) { const g = grid.get(key(x + i * HASH, z + j * HASH)); if (g) for (const s of g) fn(s); } };
  const r = seeded(Math.round(x0 * 31 + z0 * 17) >>> 0);
  /** Distance from a seed, counting how big a field it wants. Across the slope it's height that matters, so the edges run level. */
  const apart = (s: Seed, x: number, z: number, h: number) => {
    const dx = x - s.x, dz = z - s.z, along = -dx * s.gz + dz * s.gx, across = dx * s.gx + dz * s.gz, drop = (s.h - h) / s.slope, k = smoothstep(0.02, 0.07, s.slope) * 0.8;
    const v = across * (1 - k) + Math.max(-60, Math.min(60, drop)) * k;
    return (along / s.a) ** 2 + (v / s.b) ** 2;
  };
  const tries = Math.round((wide * deep) / 26);
  for (let t = 0; t < tries; t++) {
    const x = x0 + r() * wide, z = z0 + r() * deep, size = 0.8 + r() * 0.5;
    if (read(room, x, z) < 1) continue;
    let [gx, gz] = fall(x, z); const slope = Math.hypot(gx, gz);
    if (slope > STEEP) continue;
    if (slope < 0.004) { gx = 0.3; gz = 1; }
    const l = Math.hypot(gx, gz), near = areas.find((a) => Math.hypot(x - a.x, z - a.z) < a.r), broad = near?.broad ?? 1;
    // Deep enough to be a metre or so down to the next
    const b = Math.max(3.7, Math.min(7, 0.6 / Math.max(slope, 0.02))) * broad * size, a = Math.min(24, 9 + b * 1.7) * broad * (0.75 + r() * 0.6);
    const s: Seed = { x, z, h: read(high, x, z), gx: gx / l, gz: gz / l, slope: Math.max(slope, 0.03), a, b };
    let ok = true;
    around(x, z, 2, (i) => { if (ok && (apart(seeds[i], x, z, s.h) < 2.6 || apart(s, seeds[i].x, seeds[i].z, seeds[i].h) < 2.6)) ok = false; });
    if (!ok) continue;
    const g = grid.get(key(x, z)); if (g) g.push(seeds.length); else grid.set(key(x, z), [seeds.length]);
    seeds.push(s);
  }

  // ---- every point goes to whichever seed is nearest
  const W = Math.ceil(wide / FINE) + 2, H = Math.ceil(deep / FINE) + 2, whose = new Int32Array(W * H).fill(-1), box = seeds.map(() => [W, H, 0, 0]);
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const x = x0 + (i + 0.5) * FINE, z = z0 + (j + 0.5) * FINE;
    if (read(room, x, z) < 0) continue;
    // Nothing anyone dug by hand is quite straight
    const wx = x + fbm(x * 0.045, z * 0.045, 2) * 6, wz = z + fbm(x * 0.045 + 50, z * 0.045 - 20, 2) * 6, h = read(high, wx, wz);
    let best = 11, who = -1;
    around(x, z, 2, (s) => { const d = apart(seeds[s], wx, wz, h); if (d < best) { best = d; who = s; } });
    if (who < 0) continue;
    whose[j * W + i] = who;
    const b = box[who]; b[0] = Math.min(b[0], i); b[1] = Math.min(b[1], j); b[2] = Math.max(b[2], i); b[3] = Math.max(b[3], j);
  }

  // ---- and then each is drawn round
  seeds.forEach((_, who) => {
    const [i0, j0, i1, j1] = box[who], w = i1 - i0 + 3, h = j1 - j0 + 3;
    if (w < 5 || h < 5) return;
    const at = (i: number, j: number) => i + i0 - 1 + (j + j0 - 1) * W, own = new Uint8Array(w * h), core = new Uint8Array(w * h), full = new Uint8Array(w * h);
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) own[j * w + i] = whose[at(i, j)] === who ? 1 : 0;
    // Lose anything too thin to stand in
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { let n = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) n += own[(j + v) * w + i + u]; if (n === 9) core[j * w + i] = 1; }
    const big = largest(core, w, h);
    if (big < 6) return;
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) if (core[j * w + i] === 2) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) full[(j + v) * w + i + u] = 1;
    let low = Infinity, top = -Infinity, sum = 0, n = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (full[j * w + i]) { const y = read(high, x0 + (i + i0 - 0.5) * FINE, z0 + (j + j0 - 0.5) * FINE); low = Math.min(low, y); top = Math.max(top, y); sum += y; n++; }
    if (top - low > SPREAD || n * FINE * FINE < 34) return;
    const line = outline(full, w, h);
    if (!line) return;
    const edge = offset(tidy(line.map((v, k) => (k % 2 ? z0 + (v + j0 - 1) * FINE : x0 + (v + i0 - 1) * FINE))), -BANK);
    const p: Paddy = { level: Math.round((sum / n) * 50) / 50, edge, x: 0, z: 0, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let k = 0; k < edge.length; k += 2) { p.x0 = Math.min(p.x0, edge[k]); p.x1 = Math.max(p.x1, edge[k]); p.z0 = Math.min(p.z0, edge[k + 1]); p.z1 = Math.max(p.z1, edge[k + 1]); }
    p.x = (p.x0 + p.x1) / 2; p.z = (p.z0 + p.z1) / 2;
    out.push(p);
  });
}

/** Mark the biggest connected piece with 2, and say how big it is. */
function largest(f: Uint8Array, w: number, h: number) {
  let best: number[] = [];
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!f[s] || seen[s]) continue;
    const run = [s]; seen[s] = 1;
    for (let q = 0; q < run.length; q++) for (const d of [1, -1, w, -w]) { const k = run[q] + d; if (f[k] && !seen[k]) { seen[k] = 1; run.push(k); } }
    if (run.length > best.length) best = run;
  }
  for (const k of best) f[k] = 2;
  return best.length;
}

/** Walk round the outside of a shape made of squares, or nothing if there's a hole in it. */
function outline(f: Uint8Array, w: number, h: number): number[] | null {
  const next = new Map<number, number[]>(), K = w + 1, edge = (a: number, b: number) => { const n = next.get(a); if (n) n.push(b); else next.set(a, [b]); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!f[j * w + i]) continue;
    const a = j * K + i, b = a + 1, c = b + K, d = a + K;
    if (!f[(j - 1) * w + i]) edge(a, b); if (!f[j * w + i + 1]) edge(b, c); if (!f[(j + 1) * w + i]) edge(c, d); if (!f[j * w + i - 1]) edge(d, a);
  }
  let best: number[] | null = null, loops = 0;
  while (next.size) {
    const start = next.keys().next().value!, pts: number[] = []; let at = start, from = -1;
    do {
      const ways: number[] = next.get(at)!, pick: number = ways.length > 1 && from >= 0 ? ways.findIndex((b) => turn(from, at, b, K) > 0) : 0, to: number = ways.splice(Math.max(0, pick), 1)[0];
      if (!ways.length) next.delete(at);
      pts.push(at % K, Math.floor(at / K)); from = at; at = to;
    } while (at !== start && next.has(at));
    if (pts.length > 24) loops++;
    if (!best || pts.length > best.length) best = pts;
  }
  return loops > 1 ? null : best;
}
const turn = (a: number, b: number, c: number, K: number) => { const ux = (b % K) - (a % K), uz = Math.floor(b / K) - Math.floor(a / K), vx = (c % K) - (b % K), vz = Math.floor(c / K) - Math.floor(b / K); return ux * vz - uz * vx; };

/** Take the steps out of an outline, and space its points evenly. */
function tidy(p: number[]) {
  const n = p.length;
  let a = Float64Array.from(p);
  for (let pass = 0; pass < 5; pass++) { const b = a.slice(); for (let i = 0; i < n; i++) b[i] = a[i] * 0.4 + (a[(i + n - 2) % n] + a[(i + 2) % n]) * 0.3; a = b; }
  let long = 0; const run = [0];
  for (let i = 0; i < n; i += 2) run.push((long += Math.hypot(a[(i + 2) % n] - a[i], a[(i + 3) % n] - a[i + 1])));
  const count = Math.max(10, Math.round(long / 2.3)), out = new Float32Array(count * 2);
  for (let k = 0, i = 0; k < count; k++) { const s = (k / count) * long; while (run[i + 1] < s) i++; const t = (s - run[i]) / (run[i + 1] - run[i]), u = i * 2; out[k * 2] = a[u] + (a[(u + 2) % n] - a[u]) * t; out[k * 2 + 1] = a[u + 1] + (a[(u + 3) % n] - a[u + 1]) * t; }
  return out;
}
