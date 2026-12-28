import { BoxGeometry, BufferAttribute, BufferGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { signFace } from './Buildings';
import { Kit, type Lamp } from './Kit';
import { registerSign } from './materials';
import { signTexture } from './textures';

/** Sizes everything else needs to know. The bow is +z, and y = 0 is the waterline. */
export const SKIFF = { half: 0.78, stern: -2.2, bow: 2.45, floor: 0.12, /** Where you stand. */ stand: { x: -0.24, z: -1.25 }, /** Where the oar rides on the stern. */ pin: { x: 0.1, y: 0.62, z: -2.2 } };

const N = 20;
const along = (k: number) => SKIFF.stern + (SKIFF.bow - SKIFF.stern) * k;
/** Half width at the rail, height of the rail, half width and height of the bottom, at a point along her. */
const wide = (k: number) => (k < 0.42 ? 0.56 + 0.22 * Math.sin((k / 0.42) * Math.PI * 0.5) : 0.03 + 0.75 * Math.pow(Math.max(0, 1 - Math.pow((k - 0.42) / 0.58, 2.3)), 0.8));
const rail = (k: number) => 0.44 + 0.1 * Math.pow(Math.abs(k - 0.4) / 0.4, 2) * (k < 0.4 ? 1 : 0) + 0.42 * Math.pow(Math.max(0, (k - 0.4) / 0.6), 2.2);
const flat = (k: number) => wide(k) * (0.74 - 0.3 * k * k);
const keel = (k: number) => -0.2 + 0.4 * Math.pow(k, 5);

type Line = (k: number) => [number, number];
/** A plank from one line to another, all the way along. `out` faces it away from the middle. */
function plank(a: Line, b: Line, side: number, out: boolean) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], flip = side > 0 === out;
  for (let i = 0; i <= N; i++) { const k = i / N, z = along(k); for (const [n, l] of [a, b].entries()) { const [x, y] = l(k); pos.push(x * side, y, z); uv.push(z, n * 0.4); } }
  for (let i = 0; i < N; i++) { const q = i * 2; if (flip) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const mix = (a: Line, b: Line, t: number): Line => (k) => { const p = a(k), q = b(k); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };

/** Nagi's first boat: flat in the bottom, high in the bow, and freshly painted. */
export function skiffModel() {
  const group = new Group(), kit = new Kit(null, Infinity), T = 0.045;
  const top: Line = (k) => [wide(k), rail(k)], low: Line = (k) => [flat(k), keel(k)], inTop: Line = (k) => [Math.max(0, wide(k) - T), rail(k)], inLow: Line = (k) => { const f = (SKIFF.floor - keel(k)) / (rail(k) - keel(k)), t = Math.max(0, Math.min(1, f)); return [Math.max(0, flat(k) + (wide(k) - flat(k)) * t - T), Math.max(SKIFF.floor, keel(k) + 0.03)]; };
  for (const s of [-1, 1]) {
    kit.geo('plain', '#3b7f8f', plank(low, mix(low, top, 0.66), s, true)); kit.geo('plain', '#f4efe0', plank(mix(low, top, 0.66), top, s, true));
    kit.geo('planks', '#c79f6d', plank(inLow, inTop, s, false)); kit.geo('planks', '#b98d60', plank(() => [0, SKIFF.floor], (k) => [inLow(k)[0], SKIFF.floor], s, false));
    kit.geo('plain', '#33707f', plank((k) => [0, keel(k) - 0.01], low, s, true));
    // The rail, and a rubbing strake under it
    const cap = (k: number, dx: number, dy: number): [number, number] => [Math.max(0.01, wide(k) + dx), rail(k) + dy];
    kit.geo('timber', '#c69a6a', plank((k) => cap(k, 0.03, 0.035), (k) => cap(k, -T - 0.025, 0.035), s, true)); kit.geo('timber', '#b98a5a', plank((k) => cap(k, 0.03, -0.03), (k) => cap(k, 0.03, 0.035), s, true)); kit.geo('timber', '#b98a5a', plank((k) => cap(k, -T - 0.025, 0.035), (k) => cap(k, -T - 0.025, -0.02), s, true));
  }
  // The stern, with her name on it: the truck's, in the letters children learn first
  const z = SKIFF.stern;
  const board = new BoxGeometry(2, rail(0) - keel(0), 0.05), v = board.attributes.position;
  for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * ((v.getY(i) > 0 ? wide(0) : flat(0)) + 0.012));
  board.computeVertexNormals(); kit.geo('plain', '#f4efe0', board, 0, (rail(0) + keel(0)) / 2, z + 0.01); kit.box('timber', '#c69a6a', 1.2, 0.06, 0.12, 0, 0.555, z + 0.02);
  signFace(kit, registerSign('skiffname', signTexture('さんば', { bg: '#f4efe0', fg: '#27506a', w: 384, h: 128, size: 92 })), 0.72, 0.24, 0, 0.3, z - 0.02, Math.PI);
  kit.box('timber', '#8a6242', 0.1, 0.8, 0.1, 0, 0.56, SKIFF.bow - 0.01, { rx: 0.1 });
  // Thwarts, ribs, a step for the oar
  for (const [k, w] of [[0.44, 1.42], [0.72, 1.12]] as const) kit.box('planks', '#c69a6a', w, 0.05, 0.28, 0, 0.36, along(k));
  for (let i = 1; i < 9; i++) { const k = i / 10; for (const s of [-1, 1]) kit.box('timber', '#a97c50', 0.035, rail(k) - 0.12, 0.045, s * (inTop(k)[0] + inLow(k)[0]) / 2, (rail(k) + SKIFF.floor) / 2, along(k), { rz: -s * Math.atan2(inTop(k)[0] - inLow(k)[0], rail(k) - SKIFF.floor) }); }
  kit.cyl('metal', '#8d8a80', 0.02, 0.026, 0.12, SKIFF.pin.x, 0.6, z + 0.02);
  // Rope, a bucket for the catch, and a lantern on the bow
  for (let i = 0; i < 4; i++) kit.geo('plain', '#c9b98e', new TorusGeometry(0.15 - i * 0.012, 0.02, 6, 18).rotateX(Math.PI / 2), 0.25, SKIFF.floor + 0.03 + i * 0.034, along(0.58));
  kit.cyl('plain', '#5d8fa8', 0.15, 0.12, 0.26, -0.3, SKIFF.floor + 0.13, along(0.56), { seg: 16 }); kit.cyl('plain', '#1d3440', 0.135, 0.135, 0.01, -0.3, SKIFF.floor + 0.262, along(0.56), { seg: 16 });
  kit.cyl('metal', '#59605f', 0.013, 0.013, 0.5, 0, 0.98, along(0.965)); kit.geo('glow', '#ffe3a6', new SphereGeometry(0.075, 12, 9).scale(1, 1.25, 1), 0, 1.3, along(0.965)); kit.cyl('metal', '#59605f', 0.03, 0.06, 0.04, 0, 1.41, along(0.965));
  kit.lamp(0, 1.3, along(0.965), 0.5);
  kit.build(group);
  const oar = new Group(), o = new Kit(null, Infinity);
  // Pivots at the origin, handle forward and up, blade back and down
  o.cyl('timber', '#c69a6a', 0.021, 0.027, 1.6, 0, 0, 0.75, { rx: Math.PI / 2, seg: 9 }); o.box('timber', '#b98a5a', 0.09, 0.034, 2.5, 0, 0, -1.2); o.box('timber', '#a97c50', 0.17, 0.028, 1.2, 0, 0, -2.1); o.cyl('timber', '#8a6242', 0.016, 0.016, 0.2, 0, 0.05, 1.46);
  o.build(oar); oar.rotation.order = 'YXZ'; oar.position.set(SKIFF.pin.x, SKIFF.pin.y + 0.05, SKIFF.pin.z);
  group.add(oar);
  group.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  return { group, oar, lamps: kit.lamps as Lamp[] };
}
