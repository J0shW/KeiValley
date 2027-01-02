import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { Cargo } from '../cargo/Cargo';
import type { CargoKind } from '../cargo/CrateModels';
import type { Truck } from '../vehicle/Truck';

export interface Drop { x: number; z: number; r: number }

/** Packages set down inside an area: not in your arms, not still in the truck or on the bike, not already handed over. */
export function setDown(cargo: Cargo, truck: Truck, at: Drop, want?: (kind: CargoKind) => boolean) {
  const v = new Vector3();
  return cargo.items.filter((i) => {
    if (i.spent || i.racked || i === cargo.held || !i.body.isEnabled() || (want && !want(i.kind))) return false;
    const t = i.body.translation();
    return Math.hypot(t.x - at.x, t.z - at.z) < at.r && !truck.inBed(truck.toLocal(v.copy(t), v), 0.1);
  });
}

/** Dashed chalk circle, draped over the ground, showing where to set things down. */
export function chalkRing({ x, z, r }: Drop, ground: (x: number, z: number) => number) {
  const pos: number[] = [], idx: number[] = [], N = 72;
  for (let i = 0; i <= N; i++) for (const w of [-0.05, 0.05]) {
    const a = (i / N) * Math.PI * 2, px = x + Math.cos(a) * (r + w), pz = z + Math.sin(a) * (r + w);
    pos.push(px, ground(px, pz) + 0.09, pz);
    if (i < N && i % 6 < 4 && w < 0) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const ring = new Mesh(g, new MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.8, side: DoubleSide, depthWrite: false }));
  ring.userData = { x, z };
  return ring;
}
