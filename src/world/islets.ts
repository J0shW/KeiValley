import { smoothstep } from '../core/math';
import type { Landmass, XZ } from './layout';

export type IsletId = 'turtle' | 'cats' | 'bell';
/** Three scraps of land off Kitaura, near enough to row to and too small for anything else. */
export const ISLETS: Record<IsletId, { x: number; z: number; rx: number; rz: number; name: string; jp: string }> = {
  turtle: { x: -1292, z: -1172, rx: 21, rz: 17, name: 'Turtle Islet', jp: '亀島' },
  cats: { x: -1340, z: -1304, rx: 25, rz: 21, name: 'Cat Islet', jp: '猫島' },
  bell: { x: -1364, z: -1078, rx: 20, rz: 23, name: 'Bell Rock', jp: '鐘岩' },
};

function outline(x: number, z: number, rx: number, rz: number, seed: number): XZ[] {
  return Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, k = 1 + Math.sin(a * 2 + seed) * 0.09 + Math.sin(a * 5 + seed * 2.3) * 0.07; return [x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k] as const; });
}
export const ISLET_LANDS: Landmass[] = (Object.keys(ISLETS) as IsletId[]).map((id, i) => {
  const { x, z, rx, rz } = ISLETS[id];
  return {
    id, coast: outline(x, z, rx, rz, i * 1.7 + 0.6), edges: 90, calm: [{ x, z, r: 90 }],
    // The bell stands on a lump of rock, with one side you can walk up
    cliff: (px, pz) => (id === 'bell' ? 0.72 * smoothstep(16, 3, Math.hypot(px - x + 4, pz - z)) : 0),
  };
});
/** Is this one of them, or the water round it? */
export const onIslet = (x: number, z: number) => x < -1258 && Object.values(ISLETS).some((i) => Math.hypot(x - i.x, z - i.z) < 34);
export const ISLET_PLACES = Object.values(ISLETS).map(({ x, z, name, jp }) => ({ x, z, r: 25, name, jp }));
