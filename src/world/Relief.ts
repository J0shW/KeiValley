import { clamp, smoothstep } from '../core/math';
import type { Landmass } from './layout';
import type { Road } from './Road';

/** Metres between the points hills are worked out on. Finer detail is added on top. */
const GRID = 32;
/** How close to a road mountains may stand, and where they reach their full height. */
const KEEP_BACK = 14, FULL = 150;
/** Height of the land just behind a shore. */
const SHELF = 3.2;

/**
 * The lie of big country. It starts as a sheet stretched between the roads and the shore, so every
 * road runs through ground that suits it, and then mountains push up wherever there's room.
 */
export class Relief {
  private height: Float32Array;
  private wild: Float32Array;
  private shore: Float32Array;
  private x0: number; private z0: number; private W: number; private D: number;

  constructor(land: Landmass, roads: Road[], underground: (road: Road, i: number) => boolean, outline: { x: number; z: number; ex: number; ez: number }[]) {
    const r = land.relief!, W = (this.W = Math.ceil((r.x1 - r.x0) / GRID) + 1), D = (this.D = Math.ceil((r.z1 - r.z0) / GRID) + 1), n = W * D;
    this.x0 = r.x0; this.z0 = r.z0;
    const h = (this.height = new Float32Array(n).fill(20)), fixed = new Uint8Array(n), sum = new Float32Array(n), hits = new Float32Array(n), gap = new Float32Array(n).fill(FULL);

    for (const road of roads) for (let i = 0; i < road.count; i += 6) {
      if (underground(road, i)) continue;
      const p = road.pts[i], gx = (p.x - r.x0) / GRID, gz = (p.z - r.z0) / GRID, k = Math.round(gz) * W + Math.round(gx);
      if (gx < 0 || gz < 0 || gx > W - 1 || gz > D - 1) continue;
      sum[k] += p.y; hits[k]++;
      if (i % 12) continue;
      const reach = Math.ceil(FULL / GRID);
      for (let z = Math.max(0, Math.floor(gz) - reach); z <= Math.min(D - 1, gz + reach + 1); z++) for (let x = Math.max(0, Math.floor(gx) - reach); x <= Math.min(W - 1, gx + reach + 1); x++) {
        const d = Math.hypot(x - gx, z - gz) * GRID;
        if (d < gap[z * W + x]) gap[z * W + x] = d;
      }
    }
    const shore = (this.shore = this.survey(outline));
    for (let z = 0, k = 0; z < D; z++) for (let x = 0; x < W; x++, k++) {
      if (hits[k]) { h[k] = sum[k] / hits[k]; fixed[k] = 1; } else if (shore[k] < GRID) { h[k] = SHELF; fixed[k] = 1; }
    }
    // Pull the sheet tight
    for (let pass = 0; pass < 150; pass++) for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
      const k = z * W + x;
      if (!fixed[k]) h[k] += ((h[k - 1] + h[k + 1] + h[k - W] + h[k + W]) / 4 - h[k]) * 1.85;
    }
    this.wild = new Float32Array(n);
    for (let z = 0, k = 0; z < D; z++) for (let x = 0; x < W; x++, k++) {
      const wx = r.x0 + x * GRID, wz = r.z0 + z * GRID, room = smoothstep(KEEP_BACK, FULL, gap[k]) * smoothstep(10, 190, shore[k]);
      let up = 0;
      for (const p of r.peaks) { const q = ((wx - p.x) ** 2 + (wz - p.z) ** 2) / (2 * p.r * p.r); if (q < 8) up += p.h * Math.exp(-q); }
      h[k] += up * room;
      this.wild[k] = (3 + up * 0.25) * room;
    }
  }

  /** Roughly how far each grid point is from the sea, negative out in it. */
  private survey(outline: { x: number; z: number; ex: number; ez: number }[]) {
    const { W, D, x0, z0 } = this, FAR = 200, out = new Float32Array(W * D).fill(FAR), reach = Math.ceil(FAR / GRID);
    outline.forEach((s, i) => {
      if (i % 2) return;
      const gx = (s.x - x0) / GRID, gz = (s.z - z0) / GRID;
      for (let z = Math.max(0, Math.floor(gz) - reach); z <= Math.min(D - 1, gz + reach + 1); z++) for (let x = Math.max(0, Math.floor(gx) - reach); x <= Math.min(W - 1, gx + reach + 1); x++) {
        const k = z * W + x, dx = (x - gx) * GRID, dz = (z - gz) * GRID, d = dx * dx + dz * dz;
        if (d < out[k] * out[k]) out[k] = Math.sqrt(d);
      }
    });
    for (let z = 0; z < D; z++) {
      const wz = z0 + z * GRID, cuts = outline.filter((s) => s.z > wz !== s.z + s.ez > wz).map((s) => (s.ex * (wz - s.z)) / s.ez + s.x).sort((a, b) => a - b);
      for (let x = 0, c = 0; x < W; x++) { while (c < cuts.length && cuts[c] < x0 + x * GRID) c++; if (c % 2 === 0) out[z * W + x] *= -1; }
    }
    return out;
  }

  /** Metres inland, near enough. */
  inland(x: number, z: number) {
    const gx = Math.round((x - this.x0) / GRID), gz = Math.round((z - this.z0) / GRID);
    return gx < 0 || gz < 0 || gx >= this.W || gz >= this.D ? -1e3 : this.shore[gz * this.W + gx];
  }

  /** Smoothly between the grid points: [height, how rough]. */
  at(x: number, z: number, out: [number, number]) {
    const W = this.W, gx = clamp((x - this.x0) / GRID, 1, W - 2.001), gz = clamp((z - this.z0) / GRID, 1, this.D - 2.001), ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const ax = (1 - fx) ** 3 / 6, dx = fx ** 3 / 6, bx = (3 * fx ** 3 - 6 * fx * fx + 4) / 6, cx = 1 - ax - bx - dx;
    const az = (1 - fz) ** 3 / 6, dz = fz ** 3 / 6, bz = (3 * fz ** 3 - 6 * fz * fz + 4) / 6, cz = 1 - az - bz - dz;
    const H = this.height, R = this.wild;
    let h = 0, w = 0;
    for (let j = 0; j < 4; j++) {
      const k = (iz + j - 1) * W + ix, m = j === 0 ? az : j === 1 ? bz : j === 2 ? cz : dz;
      h += m * (ax * H[k - 1] + bx * H[k] + cx * H[k + 1] + dx * H[k + 2]);
      w += m * (ax * R[k - 1] + bx * R[k] + cx * R[k + 1] + dx * R[k + 2]);
    }
    out[0] = h; out[1] = w;
  }
}
