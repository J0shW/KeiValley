import { Vector3 } from 'three';
import { smoothstep } from '../core/math';
import { ALL, groups, Layer, RAPIER, type Physics } from '../core/Physics';
import { onIsland } from './layout';
import { openness } from './mainland';
import type { Terrain } from './Terrain';
import { TREES } from './Vegetation';

const CELL = 12, keyOf = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
let grid: Map<number, typeof TREES> | null = null;
/** Trees within a cell or so. */
function around(x: number, z: number) {
  if (!grid) { grid = new Map(); for (const t of TREES) { const k = keyOf(t.x, t.z), l = grid.get(k); if (l) l.push(t); else grid.set(k, [t]); } }
  const out: typeof TREES = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(keyOf(x + i * CELL, z + j * CELL)); if (l) out.push(...l); }
  return out;
}
/** How much of the sun the leaves keep off a spot, 0 to 1. `sun` points at it. */
export function leafShade(x: number, y: number, z: number, sun: Vector3) {
  let k = 0;
  const up = Math.max(0.25, sun.y);
  for (const t of around(x, z)) {
    // Follow the ray up through the leaves, and see how close to the middle it goes
    for (const f of [0.45, 0.65, 0.85]) {
      const h = t.y + t.h * f - y; if (h < 0) continue;
      const d = Math.hypot(x + (sun.x / up) * h - t.x, z + (sun.z / up) * h - t.z);
      k = Math.max(k, smoothstep(t.r * 1.15, t.r * 0.6, d));
    }
  }
  return k;
}

/** Whether you're in the sun: under trees, behind buildings, through tunnels. The same shade you can see. */
export class Shade {
  constructor(private physics: Physics, private terrain: Terrain) {}
  /** 0 out in the open, 1 out of the sun altogether. */
  at(p: Vector3, sun: Vector3) {
    if (this.terrain.indoors(p.x, p.y, p.z) > 0) return 1;
    const leaves = onIsland(p) ? leafShade(p.x, p.y, p.z, sun) : smoothstep(0.6, 0.35, openness(p.x, p.z)) * 0.85;
    if (leaves > 0.8 || sun.y < 0.05) return leaves;
    const hit = this.physics.world.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 2.3, z: p.z }, sun), 60, true, undefined, groups(ALL, Layer.Static));
    return hit ? 1 : leaves;
  }
}
