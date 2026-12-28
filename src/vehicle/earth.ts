import { BufferAttribute, BufferGeometry, MeshStandardMaterial } from 'three';
import { seeded } from '../core/math';
import { heightOf, soil } from '../world/textures';

let mat: MeshStandardMaterial | null = null;
/** Good dark garden earth. */
export function earthMaterial() {
  if (mat) return mat;
  const map = soil();
  return (mat = new MeshStandardMaterial({ map, bumpMap: heightOf(map), bumpScale: 5, roughness: 1 }));
}

/** How wide and how high a heap of `much` comes out: 1 is a truckful. */
export const heapSize = (much: number) => ({ r: 1.22 * Math.cbrt(much), h: 0.62 * Math.cbrt(much) });

/** A heap of earth, lying on whatever ground it's on. `rise` is the ground's height at an offset from the middle. */
export function heapShape(much: number, seed: number, rise: (x: number, z: number) => number, g = new BufferGeometry()) {
  const { r, h } = heapSize(much), RINGS = 9, N = 34, pos = new Float32Array((RINGS * N + 1) * 3), uv = new Float32Array((RINGS * N + 1) * 2), idx: number[] = [], rand = seeded(seed), off = rand() * 6;
  // Every piece that came down still shows as a lump of its own
  const lumps = Array.from({ length: 5 }, (_, i) => ({ a: off + i * 2.4 + rand(), d: 0.18 + rand() * 0.42, w: 0.2 + rand() * 0.12, h: Math.max(0, Math.min(1, much * 5 - i)) * (0.1 + rand() * 0.09) }));
  const lumpy = (x: number, z: number) => lumps.reduce((n, l) => n + l.h * Math.exp(-((x - Math.cos(l.a) * l.d * r) ** 2 + (z - Math.sin(l.a) * l.d * r) ** 2) / (l.w * l.w)), 0);
  const put = (i: number, x: number, y: number, z: number) => { pos.set([x, y, z], i * 3); uv.set([x * 1.1, z * 1.1], i * 2); };
  put(0, 0, rise(0, 0) + h * 0.92 + lumpy(0, 0), 0);
  for (let j = 0; j < RINGS; j++) for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2, t = (j + 1) / RINGS, wob = 1 + 0.09 * Math.sin(a * 3 + off) + 0.05 * Math.sin(a * 7 + off * 2), q = t * r * wob, x = Math.cos(a) * q, z = Math.sin(a) * q;
    const lump = Math.sin(a * 5 + j * 2.1 + off) * 0.022 * (1 - t);
    // Steep in the middle, trailing off at the foot, and tucked just under the ground at the edge
    put(1 + j * N + k, x, rise(x, z) + (j === RINGS - 1 ? -0.03 : h * 0.92 * (Math.sqrt(1.05) - Math.sqrt(t * t + 0.05)) / (Math.sqrt(1.05) - Math.sqrt(0.05)) + lump + lumpy(x, z)), z);
    const n = 1 + j * N + ((k + 1) % N), i = 1 + j * N + k;
    if (!j) idx.push(0, n, i); else idx.push(i - N, n, i, i - N, n - N, n);
  }
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
