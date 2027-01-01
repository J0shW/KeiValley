import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Group } from 'three';
import { fbm, seeded } from '../core/math';
import { foliageMaterial } from '../world/materials';
import type { Terrain } from '../world/Terrain';
import { sheaf, upClose } from '../world/Vegetation';

/** What grows between the wheel tracks on roads nobody has surfaced, and creeps in from the sides. */
export function crown(terrain: Terrain, parent: Group) {
  const r = seeded(4117), geo = sheaf(7, 0.0045), mat = foliageMaterial(null, 0.12, 'green'), cells = new Map<string, { m: Matrix4[]; c: Color[] }>(), up = new Vector3(0, 1, 0);
  const green = ['#6f8442', '#82914c', '#949a58', '#617a3c'].map((h) => new Color(h));
  for (const road of terrain.roads) {
    if (road.def.kind === 'steps' || road.def.mainland) continue;
    for (let i = 3; i < road.count - 3; i++) {
      if (road.paved(i)) continue;
      const p0 = road.at(i), n = Math.ceil(road.step * 15);
      for (let k = 0; k < n; k++) {
        const mid = r() < 0.5, off = mid ? (r() + r() - 1) * 0.42 : (r() < 0.5 ? -1 : 1) * (road.half - 0.02 - r() * r() * 0.5), thick = fbm(p0.x * 0.12 + (mid ? 0 : 40), p0.z * 0.12, 2);
        if (thick < (mid ? 0.0 : -0.25) + r() * 0.35) continue;
        const a = road.side(i, off), b = road.side(i + 1, off), t = r(), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
        const key = `${Math.floor(x / 32)},${Math.floor(z / 32)}`; let cell = cells.get(key); if (!cell) cells.set(key, (cell = { m: [], c: [] }));
        const s = (mid ? 0.2 : 0.34) * (0.6 + r() * 0.8);
        cell.m.push(new Matrix4().compose(new Vector3(x, y + 0.03, z), new Quaternion().setFromAxisAngle(up, r() * 6.283), new Vector3(s * 1.5, s, s * 1.5))); cell.c.push(green[Math.floor(r() * 4)].clone().multiplyScalar(0.8 + r() * 0.3));
      }
    }
  }
  for (const { m, c } of cells.values()) { const mesh = new InstancedMesh(geo, mat, m.length); m.forEach((v, i) => { mesh.setMatrixAt(i, v); mesh.setColorAt(i, c[i]); }); mesh.receiveShadow = true; mesh.computeBoundingSphere(); upClose.push({ mesh, reach: 42 }); parent.add(mesh); }
}
