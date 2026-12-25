import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DataTexture, DataUtils, Group, HalfFloatType,
  LinearFilter, Mesh, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector3,
} from 'three';
import { fbm, lerp, noise, smoothstep } from '../core/math';
import { Physics, RAPIER } from '../core/Physics';
import { COAST, HILLS, PADDIES, QUAY, ROADS, SITES, type Site } from './layout';
import { terrainMaterial } from './materials';
import { Road } from './Road';

export const CELL = 2;
export const CELLS = 440;
export const HALF = (CELL * CELLS) / 2;
const SIDE = CELLS + 1;

export type Surface = 'paved' | 'gravel' | 'grass' | 'sand' | 'mud';

/** Signed distance to a rotated rectangle (negative inside). */
function rectDistance(x: number, z: number, s: Pick<Site, 'x' | 'z' | 'w' | 'd' | 'rot'>) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  const dx = x - s.x, dz = z - s.z;
  const lx = Math.abs(dx * c - dz * n) - s.w / 2;
  const lz = Math.abs(dx * n + dz * c) - s.d / 2;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
}

/**
 * Height field for the whole island. Natural relief comes first, then roads,
 * building plots and paddies are levelled into it.
 */
export class Terrain {
  readonly heights = new Float32Array(SIDE * SIDE);
  readonly coast = new Float32Array(SIDE * SIDE);
  readonly roads: Road[] = [];
  readonly group = new Group();
  /** R = height, G = grass density. Shared with the water and grass shaders. */
  readonly dataTexture: DataTexture;
  readonly colorTexture: DataTexture;

  /** Distance to nearest road edge / plot edge / paddy edge, per vertex. */
  private paved = new Float32Array(SIDE * SIDE).fill(99);
  private gravel = new Float32Array(SIDE * SIDE).fill(99);
  private plot = new Float32Array(SIDE * SIDE).fill(99);
  private paddy = new Float32Array(SIDE * SIDE).fill(99);
  private plotGround: (Site | null)[] = new Array(SIDE * SIDE).fill(null);
  private siteHeights = new Map<Site, number>();

  constructor(physics: Physics) {
    this.shapeLand();
    this.layRoads();
    const normals = this.computeNormals();
    const { colors, density } = this.paint(normals);
    this.buildMesh(normals, colors);

    const data = new Uint16Array(SIDE * SIDE * 4);
    const tint = new Uint8Array(SIDE * SIDE * 4);
    const c = new Color();
    for (let i = 0; i < SIDE * SIDE; i++) {
      data[i * 4] = DataUtils.toHalfFloat(this.heights[i]);
      data[i * 4 + 1] = DataUtils.toHalfFloat(density[i]);
      data[i * 4 + 3] = DataUtils.toHalfFloat(1);
      c.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]).convertLinearToSRGB();
      tint.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4);
    }
    this.dataTexture = new DataTexture(data, SIDE, SIDE, RGBAFormat, HalfFloatType);
    this.colorTexture = new DataTexture(tint, SIDE, SIDE, RGBAFormat, UnsignedByteType);
    this.colorTexture.colorSpace = SRGBColorSpace;
    for (const t of [this.dataTexture, this.colorTexture]) {
      t.magFilter = t.minFilter = LinearFilter;
      t.needsUpdate = true;
    }

    // Rapier wants column-major heights: x across columns, z down rows.
    const hf = new Float32Array(SIDE * SIDE);
    for (let iz = 0; iz < SIDE; iz++) for (let ix = 0; ix < SIDE; ix++) hf[ix * SIDE + iz] = this.heights[iz * SIDE + ix];
    physics.addStatic(
      RAPIER.ColliderDesc.heightfield(CELLS, CELLS, hf, { x: HALF * 2, y: 1, z: HALF * 2 }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES),
    );
  }

  // ---- queries -------------------------------------------------------------

  /** Height of the rendered/collidable triangle surface. */
  heightAt(x: number, z: number) {
    const gx = Math.min(CELLS - 0.001, Math.max(0, (x + HALF) / CELL));
    const gz = Math.min(CELLS - 0.001, Math.max(0, (z + HALF) / CELL));
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz;
    const i = iz * SIDE + ix, h = this.heights;
    // Each cell is split along the (1,0)-(0,1) diagonal, matching Rapier.
    if (fx + fz <= 1) return h[i] + (h[i + 1] - h[i]) * fx + (h[i + SIDE] - h[i]) * fz;
    const d = h[i + SIDE + 1];
    return d + (h[i + SIDE] - d) * (1 - fx) + (h[i + 1] - d) * (1 - fz);
  }

  private sample(field: Float32Array, x: number, z: number) {
    const gx = Math.min(CELLS - 0.001, Math.max(0, (x + HALF) / CELL));
    const gz = Math.min(CELLS - 0.001, Math.max(0, (z + HALF) / CELL));
    const ix = Math.floor(gx), iz = Math.floor(gz), i = iz * SIDE + ix;
    return lerp(lerp(field[i], field[i + 1], gx - ix), lerp(field[i + SIDE], field[i + SIDE + 1], gx - ix), gz - iz);
  }
  coastAt(x: number, z: number) { return this.sample(this.coast, x, z); }
  roadClearance(x: number, z: number) { return Math.min(this.sample(this.paved, x, z), this.sample(this.gravel, x, z)); }
  /** Free space around a point: distance to the nearest road, plot or paddy. */
  clearance(x: number, z: number) {
    return Math.min(this.roadClearance(x, z), this.sample(this.plot, x, z), this.sample(this.paddy, x, z));
  }
  slopeAt(x: number, z: number) {
    return Math.hypot(this.heightAt(x + 1.5, z) - this.heightAt(x - 1.5, z), this.heightAt(x, z + 1.5) - this.heightAt(x, z - 1.5)) / 3;
  }
  siteHeight(site: Site) { return this.siteHeights.get(site)!; }
  road(id: string) { return this.roads.find((r) => r.def.id === id)!; }

  surfaceAt(x: number, z: number): Surface {
    if (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0) return 'paved';
    if (this.sample(this.paved, x, z) < 0) return 'paved';
    if (this.sample(this.gravel, x, z) < 0 || this.sample(this.plot, x, z) < 0) return 'gravel';
    if (this.sample(this.paddy, x, z) < 0) return 'mud';
    if (this.coastAt(x, z) < 13 && this.heightAt(x, z) < 2.4) return 'sand';
    return 'grass';
  }

  // ---- construction --------------------------------------------------------

  private forEach(fn: (i: number, x: number, z: number) => void, x0 = -HALF, x1 = HALF, z0 = -HALF, z1 = HALF) {
    const ix0 = Math.max(0, Math.floor((x0 + HALF) / CELL)), ix1 = Math.min(CELLS, Math.ceil((x1 + HALF) / CELL));
    const iz0 = Math.max(0, Math.floor((z0 + HALF) / CELL)), iz1 = Math.min(CELLS, Math.ceil((z1 + HALF) / CELL));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) fn(iz * SIDE + ix, ix * CELL - HALF, iz * CELL - HALF);
  }

  private shapeLand() {
    const outline = new CatmullRomCurve3(COAST.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal').getPoints(320);
    outline.pop();
    this.forEach((i, x, z) => {
      // Signed distance to the shoreline, wobbled so it isn't a perfect curve.
      if (Math.max(Math.abs(x - 78), Math.abs(z + 84)) > 356) { this.coast[i] = -60; this.heights[i] = -9; return; } // open sea
      let best = Infinity, inside = false;
      for (let a = 0, b = outline.length - 1; a < outline.length; b = a++) {
        const p = outline[a], q = outline[b];
        const ex = q.x - p.x, ez = q.z - p.z;
        const t = Math.min(1, Math.max(0, ((x - p.x) * ex + (z - p.z) * ez) / (ex * ex + ez * ez)));
        best = Math.min(best, (p.x + ex * t - x) ** 2 + (p.z + ez * t - z) ** 2);
        if (p.z > z !== q.z > z && x < (ex * (z - p.z)) / ez + p.x) inside = !inside;
      }
      const nearHarbour = smoothstep(80, 40, Math.hypot(x - 68, z - 150));
      const d = Math.sqrt(best) * (inside ? 1 : -1) + fbm(x * 0.03, z * 0.03, 3) * 7 * (1 - nearHarbour);
      this.coast[i] = d;

      let h: number;
      if (d < 0) {
        h = Math.max(-9, d * 0.13 - 0.25);
        // Rock shelves offshore of the cliffs
      } else {
        const cliff = Math.max(
          smoothstep(-120, -180, z) * smoothstep(-150, -60, x) * smoothstep(34, 78, Math.hypot(x - 96, z + 342)),
          smoothstep(120, 200, x) * smoothstep(20, -40, z),
          smoothstep(40, 14, Math.hypot(x + 98, z - 222)));
        const beach = lerp(-0.25, 2.3, smoothstep(0, 20, d));
        h = beach + smoothstep(14, 130, d) * 5;
        h += cliff * smoothstep(1, 13, d) * (5 + noise(x * 0.05, z * 0.05) * 1.6);
        let hills = 0;
        for (const k of HILLS) hills += k.h * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (2 * k.r * k.r));
        hills *= smoothstep(4, 55, d);
        h += hills * (1 + fbm(x * 0.022, z * 0.022, 4) * 0.35);
        h += fbm(x * 0.035 + 40, z * 0.035, 3) * smoothstep(16, 60, d) * 1.3;
      }
      this.heights[i] = h;
    });
  }

  private layRoads() {
    const n = SIDE * SIDE;
    const sum = new Float32Array(n), sumH = new Float32Array(n), max = new Float32Array(n);
    const base = this.heights.slice();
    const mark = (i: number, h: number, w: number, priority = 1) => {
      if (w <= 0) return;
      const k = w * w * w * priority;
      sum[i] += k; sumH[i] += h * k; max[i] = Math.max(max[i], w);
    };

    // The quay is a hard-edged platform; the slab itself is geometry.
    const quayRect = { x: (QUAY.x0 + QUAY.x1) / 2, z: (QUAY.z0 + QUAY.z1) / 2, w: QUAY.x1 - QUAY.x0, d: QUAY.z1 - QUAY.z0, rot: 0 };

    for (const def of ROADS) {
      const points = [...def.points];
      if (!def.closed) {
        for (const end of [0, points.length - 1]) {
          for (const parent of this.roads) {
            const hit = parent.nearest(points[end][0], points[end][1]);
            if (hit.dist < 9) { points[end] = [hit.p.x, hit.p.z]; break; }
          }
        }
      }
      const road = new Road(def, points);
      this.gradeRoad(road, base);
      this.roads.push(road);

      const dist = def.kind === 'paved' ? this.paved : this.gravel;
      const flat = road.half + 2.1, falloff = def.kind === 'steps' ? 5 : 10;
      const near = new Map<number, [number, number]>();
      const reach = flat + falloff;
      for (let s = 0; s < road.count; s++) {
        const p = road.pts[s];
        this.forEach((i, x, z) => {
          const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
          const cur = near.get(i);
          if (!cur || d2 < cur[0]) near.set(i, [d2, s]);
        }, p.x - reach, p.x + reach, p.z - reach, p.z + reach);
      }
      for (const [i, [d2, s]] of near) {
        // Refine the 1 m samples to a true distance from the centreline.
        const x = (i % SIDE) * CELL - HALF, z = Math.floor(i / SIDE) * CELL - HALF;
        const p = road.pts[s], dir = road.dir(s);
        const along = (x - p.x) * dir.x + (z - p.z) * dir.z;
        const d = Math.abs(along) < 1 ? Math.abs((x - p.x) * dir.z - (z - p.z) * dir.x) : Math.sqrt(d2);
        const slope = (road.at(s + 1).y - road.at(s - 1).y) / (2 * road.step);
        dist[i] = Math.min(dist[i], d - road.half);
        mark(i, p.y + slope * Math.max(-1, Math.min(1, along)), 1 - smoothstep(0, falloff, d - flat), 6);
      }
    }

    for (const site of SITES) {
      const y = this.plotHeight(site, base);
      this.siteHeights.set(site, y);
      const r = Math.hypot(site.w, site.d) / 2 + 9;
      this.forEach((i, x, z) => {
        const d = rectDistance(x, z, site);
        mark(i, y, 1 - smoothstep(0, 7, d - 1.4));
        if (d < this.plot[i]) { this.plot[i] = d; this.plotGround[i] = site; }
      }, site.x - r, site.x + r, site.z - r, site.z + r);
    }
    for (const p of PADDIES) {
      const rect = { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, w: p.x1 - p.x0, d: p.z1 - p.z0, rot: 0 };
      this.forEach((i, x, z) => {
        const d = rectDistance(x, z, rect);
        this.paddy[i] = Math.min(this.paddy[i], d - 1);
        mark(i, p.level, 1 - smoothstep(0, 9, d - 2));
      }, p.x0 - 12, p.x1 + 12, p.z0 - 12, p.z1 + 12);
    }

    for (let i = 0; i < n; i++) if (sum[i] > 0) this.heights[i] = lerp(base[i], sumH[i] / sum[i], max[i]);

    // Final overrides: paddy beds sit below their banks, and the quay drops straight into the harbour.
    for (const p of PADDIES) {
      const rect = { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, w: p.x1 - p.x0, d: p.z1 - p.z0, rot: 0 };
      this.forEach((i, x, z) => {
        if (rectDistance(x, z, rect) < 2.1) this.heights[i] = Math.min(this.heights[i], p.level - 0.36);
      }, p.x0 - 4, p.x1 + 4, p.z0 - 4, p.z1 + 4);
    }
    this.forEach((i, x, z) => {
      const d = rectDistance(x, z, quayRect);
      if (d < 1) {
        this.heights[i] = z > QUAY.z1 - 1.5 ? -2.6 : QUAY.y - 0.12;
        this.plot[i] = Math.min(this.plot[i], d);
      } else if (z > QUAY.z1) {
        // Dredged basin, easing up to the natural sea bed either side
        const w = smoothstep(26, 2, Math.max(QUAY.x0 - x, x - QUAY.x1, 0)) * smoothstep(75, 40, z - QUAY.z1);
        this.heights[i] = Math.min(this.heights[i], lerp(this.heights[i], -2.6 - (z - QUAY.z1) * 0.06, w));
      }
    });
  }

  /** Smooth a road's profile, keeping it level with any road it touches. */
  private gradeRoad(road: Road, base: Float32Array) {
    const n = road.count;
    let y = new Float32Array(n);
    const pinned = new Uint8Array(n);
    road.pts.forEach((p, i) => {
      y[i] = Math.max(2.1, this.sample(base, p.x, p.z));
      for (const other of this.roads) {
        const hit = other.nearest(p.x, p.z);
        if (hit.dist < other.half + 1.2) { y[i] = hit.p.y; pinned[i] = 1; }
      }
    });
    if (road.def.kind === 'steps') {
      // Straight flight from the lane up to the shrine terrace.
      const top = this.sample(base, 138, 62) + 0.4, start = y[0];
      for (let i = 0; i < n; i++) y[i] = lerp(start, top, smoothstep(0, 1, 0) + i / (n - 1));
      road.pts.forEach((p, i) => (p.y = y[i]));
      return;
    }
    const at = (i: number) => road.def.closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i));
    for (let pass = 0; pass < 420; pass++) {
      const next = new Float32Array(n);
      for (let i = 0; i < n; i++) next[i] = pinned[i] ? y[i] : y[i] * 0.5 + (y[at(i - 1)] + y[at(i + 1)]) * 0.25;
      y = next;
    }
    road.pts.forEach((p, i) => (p.y = y[i]));
  }

  private plotHeight(site: Site, base: Float32Array) {
    if (site.kind === 'coop' || site.kind === 'restaurant') return QUAY.y;
    if (site.kind === 'shrine') { const r = this.road('shrineSteps'); return r.at(r.count - 1).y; }
    if (site.kind === 'lookout') { const r = this.road('summit'); return r.at(r.count - 1).y; }
    if (site.kind === 'observatory') { const r = this.road('star'); return r.at(r.count - 1).y; }
    if (site.kind === 'lighthouse') { const r = this.road('cape'); return r.at(r.count - 1).y; }
    // Sit level with the road outside when there is one.
    let near = { dist: 16, y: this.sample(base, site.x, site.z) };
    for (const road of this.roads) {
      const hit = road.nearest(site.x + Math.sin(site.rot) * site.d / 2, site.z + Math.cos(site.rot) * site.d / 2);
      if (hit.dist < near.dist) near = { dist: hit.dist, y: hit.p.y + 0.08 };
    }
    return near.y;
  }

  private computeNormals() {
    const normals = new Float32Array(SIDE * SIDE * 3);
    const v = new Vector3(), h = this.heights;
    for (let iz = 0; iz < SIDE; iz++) for (let ix = 0; ix < SIDE; ix++) {
      const l = h[iz * SIDE + Math.max(0, ix - 1)], r = h[iz * SIDE + Math.min(CELLS, ix + 1)];
      const u = h[Math.max(0, iz - 1) * SIDE + ix], d = h[Math.min(CELLS, iz + 1) * SIDE + ix];
      v.set(l - r, CELL * 2, u - d).normalize().toArray(normals, (iz * SIDE + ix) * 3);
    }
    return normals;
  }

  private paint(normals: Float32Array) {
    const colors = new Float32Array(SIDE * SIDE * 3);
    const density = new Float32Array(SIDE * SIDE);
    const pal = (hex: string) => new Color(hex);
    const meadow = pal('#7b8a4c'), lush = pal('#5c743c'), dry = pal('#9f985f'), forest = pal('#544f33');
    const sand = pal('#d6c6a0'), wetSand = pal('#9c8a66'), seabed = pal('#7d8a62'), rock = pal('#99907f'), rockDark = pal('#7a7368');
    const verge = pal('#a3935f'), dirt = pal('#b09a70'), soil = pal('#7a5a3c'), gravel = pal('#b9ae98'), mud = pal('#5d4c34');
    const groves: { x: number; z: number; r: number }[] = HILLS.filter((k) => k.h > 10);
    const c = new Color();
    this.forEach((i, x, z) => {
      const h = this.heights[i], d = this.coast[i], ny = normals[i * 3 + 1];
      const n1 = fbm(x * 0.025, z * 0.025, 4), n2 = noise(x * 0.21, z * 0.21);
      c.copy(meadow).lerp(lush, smoothstep(-0.25, 0.35, n1)).lerp(dry, smoothstep(0.1, 0.55, -n1) * 0.7);
      let wood = 0;
      for (const g of groves) wood = Math.max(wood, smoothstep(g.r * 1.5, g.r * 0.7, Math.hypot(x - g.x, z - g.z)));
      c.lerp(forest, wood * 0.75);
      c.multiplyScalar(1 + n2 * 0.06);
      let grass = 1;

      const steep = smoothstep(0.84, 0.7, ny + n2 * 0.04);
      c.lerp(n2 > 0 ? rock : rockDark, steep);
      grass *= 1 - steep;

      const beach = smoothstep(17, 9, d + n1 * 9) * smoothstep(3.4, 2, h);
      c.lerp(sand, beach);
      c.lerp(wetSand, smoothstep(0.7, 0.1, h) * smoothstep(8, 3, d) * 0.7);
      if (h < 0) c.lerp(seabed, smoothstep(-0.4, -5, h));
      grass *= 1 - smoothstep(0.1, 0.7, beach);

      const roadD = Math.min(this.paved[i], this.gravel[i]);
      c.lerp(verge, smoothstep(1.6, 0.1, roadD + n2 * 0.5) * 0.75);
      grass *= smoothstep(-0.1, 1.1, roadD);

      const site = this.plotGround[i], pd = this.plot[i];
      if (site && pd < 1.5) {
        const t = smoothstep(1.2, -0.8, pd + n2 * 0.7);
        const g = site.ground === 'soil' ? soil : site.ground === 'gravel' ? gravel : dirt;
        if (site.kind === 'pond') { const w = smoothstep(1.25, 1, Math.hypot((x - site.x) / 5.7, (z - site.z) / 3.95)); c.lerp(mud, w); grass *= 1 - w; }
        if (site.ground !== 'grass') { c.lerp(g, t); grass *= 1 - t; }
      }
      if (this.paddy[i] < 1) { c.lerp(mud, smoothstep(1, 0, this.paddy[i])); grass *= smoothstep(0, 1, this.paddy[i]); }

      if (x > QUAY.x0 - 1 && x < QUAY.x1 + 1 && z > QUAY.z0 - 1) grass = 0;

      c.toArray(colors, i * 3);
      density[i] = grass * (h > 0.8 ? 1 : 0) * lerp(1, 0.55, wood);
    });
    return { colors, density };
  }

  private buildMesh(normals: Float32Array, colors: Float32Array) {
    const chunk = 40;
    for (let cz = 0; cz < CELLS; cz += chunk) for (let cx = 0; cx < CELLS; cx += chunk) {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
      for (let z = 0; z <= chunk; z++) for (let x = 0; x <= chunk; x++) {
        const i = (cz + z) * SIDE + cx + x;
        pos.push((cx + x) * CELL - HALF, this.heights[i], (cz + z) * CELL - HALF);
        nor.push(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
        col.push(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
        if (x < chunk && z < chunk) {
          const a = z * (chunk + 1) + x, b = a + 1, c = a + chunk + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
      g.setIndex(idx);
      const mesh = new Mesh(g, terrainMaterial());
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.group.add(mesh);
    }
  }
}
