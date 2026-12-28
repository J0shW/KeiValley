import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Road } from './Road';
import type { Terrain } from './Terrain';
import { roadPaint } from './textures';

/** Words and stripes on the tarmac. */

/** Where each thing is on the painted sheet: left, top, width, height, out of one. */
const SHEET = { stop: [0, 0, 0.25, 0.5], slow: [0.25, 0, 0.25, 0.5], school: [0.5, 0, 0.25, 0.5], thirty: [0.75, 0, 0.25, 0.5], zebra: [0, 0.5, 1, 0.25], line: [0, 0.75, 1, 0.125], cover: [0, 0.875, 0.125, 0.125] } as const;
type Paint = keyof typeof SHEET;
let coat: MeshStandardMaterial | null = null;
const material = () => (coat ??= new MeshStandardMaterial({ map: roadPaint(), transparent: true, depthWrite: false, roughness: 0.8, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -14 }));

/** Lay one piece of paint on a road: `long` metres of it from sample `i`, read by someone travelling `way`. */
function lay(terrain: Terrain, road: Road, what: Paint, i: number, off: number, wide: number, long: number, way: 1 | -1) {
  const [u, v, w, h] = SHEET[what], n = Math.max(1, Math.round(long)), pos: number[] = [], uv: number[] = [], idx: number[] = [], a = new Vector3(), b = new Vector3();
  for (let k = 0; k <= n; k++) {
    const s = i + ((way * k) / n) * long / road.step, lo = Math.floor(s), t = s - lo;
    for (const e of [-1, 0, 1]) {
      const across = off + (way * e * wide) / 2; road.side(lo, across, a).lerp(road.side(lo + 1, across, b), t);
      pos.push(a.x, terrain.heightAt(a.x, a.z) + 0.085 + 0.03 * (1 - Math.min(1, Math.abs(across) / road.half)), a.z); uv.push(u + ((e + 1) / 2) * w, 1 - (v + h * (1 - k / n)));
    }
    if (k < n) for (const e of [0, 1]) { const c = k * 3 + e; idx.push(c, c + 1, c + 3, c + 1, c + 4, c + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export interface Marking { road: Road; i: number; put: () => BufferGeometry[] }
/** Stop lines where a side road comes out, crossings in town, the odd manhole. */
export function markings(terrain: Terrain): Marking[] {
  const out: Marking[] = [], town = (i: number, road: Road) => { const p = road.at(i); return Math.hypot(p.x - 1740, p.z + 1250) < 220; };
  const crossed: Vector3[] = [], across = new Vector3();
  for (const j of terrain.land.junctions) {
    if (!j.paved) continue;
    const [one, two] = j.arms;
    for (const m of j.arms) {
      if (!m.side || !m.road.paved(m.at + m.way * 3)) continue;
      // Give way just short of the road that runs through
      const { road, at, way } = m, main = one.road.half, clear = (k: number) => { const p = road.side(at + way * k, 0, across), a = one.road.within(p.x, p.z, main + 1.3), b = two.road.within(p.x, p.z, two.road.half + 1.3); return !a && !b; };
      let k = 3; while (k < 24 && !clear(k)) k++;
      const from = at + way * k, off = way * road.half * 0.5, lane = road.half - 0.5, to = (way * -1) as 1 | -1;
      if (road.count < 60) continue;
      out.push({ road, i: from, put: () => [lay(terrain, road, 'line', from, off, lane, 0.4, to), lay(terrain, road, 'stop', from + way * 5.6, off, Math.min(1.7, lane), 4.4, to)] });
    }
    // and somewhere to cross, beside the junction
    for (const m of [one, two]) {
      const main = m.road, k = m.at + m.way * (m.cut + 3);
      if (!town(k, main) || main.half <= 2.9 || crossed.some((c) => c.distanceTo(main.at(k)) < 45)) continue;
      crossed.push(main.at(k));
      out.push({ road: main, i: k, put: () => [lay(terrain, main, 'zebra', k - 1.5, 0, main.def.width - 0.9, 3, 1), lay(terrain, main, 'line', k - 4, -main.half * 0.5, main.half - 0.6, 0.35, 1), lay(terrain, main, 'line', k + 4, main.half * 0.5, main.half - 0.6, 0.35, -1)] });
    }
  }
  for (const road of terrain.roads) {
    if (road.def.kind !== 'paved' || road.def.closed) continue;
    for (let i = 40; i < road.count - 40; i += 61) if (town(i, road)) { const n = i % 4; out.push({ road, i, put: () => [lay(terrain, road, 'cover', i, (n - 1.5) * 0.7, 0.75, 0.75, 1), ...(i % 183 < 61 ? [lay(terrain, road, road.half < 2.3 ? 'school' : 'thirty', i + 9, -road.half * 0.5, 1.5, 3.8, 1)] : [])] }); }
    if (road.def.id === 'pass' || road.def.id === 'valley27') for (const i of [Math.round(road.count * 0.93), Math.round(road.count * 0.3)]) out.push({ road, i, put: () => [lay(terrain, road, 'slow', i, -road.half * 0.5, 1.6, 4.4, 1)] });
  }
  return out;
}
export function paintMesh(marks: Marking[]) {
  const mesh = new Mesh(mergeGeometries(marks.flatMap((m) => m.put()))!, material());
  mesh.receiveShadow = true; mesh.renderOrder = -1;
  return mesh;
}
