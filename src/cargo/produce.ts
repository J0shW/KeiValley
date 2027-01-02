import { Color, Group, Matrix4, Mesh, Quaternion, Euler, Vector3 } from 'three';
import { baked, type Baked, type Placed } from '../core/baked';

/** Crops and fish, the same as in their pictures, one of each, and what they're packed in. See `tools/pictures`. */
const fetched = baked(new URL('./produce/all.bin', import.meta.url).href, new URL('./produce/all.webp', import.meta.url).href, true);
let ready: Baked | null = null;
export const produce = () => fetched().then((b) => (ready = b));

interface Pack {
  box: 'crate' | 'basket' | 'fishbox' | 'tunabox'; /** What shows between them, lower down. */ bed: string; /** So many along and across. */ n: [number, number];
  /** How far each might be turned about, and tipped. Nothing much, for long things laid side by side. */ turn: number; tip?: number; /** Every other one the other way round. */ ends?: boolean; /** How much of the height's box, for tall things. */ low?: number;
  /** How much of its height counts when it's laid in: less for leaves, which can stand proud. And the same across. */ sunk?: number; close?: number; /** Kept in from the sides this much. */ in?: number;
}
const any = Math.PI;
const PACKS: Record<string, Pack> = {
  mikan: { box: 'crate', bed: '#a85510', n: [5, 4], turn: any, tip: 0.45 }, tomato: { box: 'crate', bed: '#6e1408', n: [5, 3], turn: any, tip: 0.3 }, cucumber: { box: 'crate', bed: '#24421a', n: [2, 6], turn: 0.1 }, eggplant: { box: 'crate', bed: '#1a0c22', n: [3, 4], turn: 0.16, ends: true },
  carrot: { box: 'crate', bed: '#6a3410', n: [2, 5], turn: 0.07, sunk: 0.8 }, daikon: { box: 'crate', bed: '#8a8468', n: [1, 4], turn: 0.02, ends: true, sunk: 0.7, in: 0.8 }, negi: { box: 'crate', bed: '#5a6a3c', n: [1, 8], turn: 0.03 },
  mackerel: { box: 'fishbox', bed: '', n: [1, 3], turn: 0.06 }, seabream: { box: 'fishbox', bed: '', n: [1, 2], turn: 0.05, in: 0.8 }, sardine: { box: 'fishbox', bed: '', n: [2, 5], turn: 0.08 }, trout: { box: 'fishbox', bed: '', n: [1, 3], turn: 0.06 }, yellowtail: { box: 'fishbox', bed: '', n: [1, 2], turn: 0.04 }, squid: { box: 'fishbox', bed: '', n: [1, 3], turn: 0.06, ends: true }, tuna: { box: 'tunabox', bed: '', n: [1, 1], turn: 0 },
  mushroom: { box: 'basket', bed: '#3c2414', n: [5, 4], turn: any, tip: 0.3 }, loquat: { box: 'basket', bed: '#8a4c12', n: [5, 4], turn: any, tip: 0.3 }, persimmon: { box: 'basket', bed: '#70300c', n: [4, 3], turn: any, tip: 0.3 }, yuzu: { box: 'basket', bed: '#7a6412', n: [4, 3], turn: any, tip: 0.35 },
  chestnut: { box: 'basket', bed: '#2c140a', n: [7, 5], turn: any, tip: 0.5 }, shoot: { box: 'basket', bed: '#4a3218', n: [2, 3], turn: 0.08, ends: true }, herb: { box: 'basket', bed: '#2c4a20', n: [2, 3], turn: 0.3, ends: true, sunk: 0.6 }, flower: { box: 'basket', bed: '#2c4a20', n: [3, 2], turn: any, low: 0.62, close: 0.72 },
};
/** What each box was made to, in metres. Each crop's is eased a little from that to its own. */
const MADE = { crate: [0.6, 0.3, 0.42], basket: [0.5, 0.26, 0.38], fishbox: [0.66, 0.26, 0.42], tunabox: [1.34, 0.36, 0.52] };
const some = (i: number, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const packed = new Map<string, Mesh>();
function packing(b: Baked, kind: string, [w, h, d]: number[]) {
  const { box, bed, n: [nx, nz], turn, tip = 0, ends, low = 1, sunk = 1, close = 1, in: tuck = 1 } = PACKS[kind], made = MADE[box], tall = h * low, base = (tall - h) / 2, rim = base + tall / 2, all: Placed[] = [], at = new Vector3(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);
  all.push({ name: box, where: new Matrix4().makeScale(w / made[0], tall / made[1], d / made[2]).setPosition(0, base, 0) });
  if (bed) all.push({ name: 'bed', where: new Matrix4().makeScale(w - (box === 'basket' ? 0.085 : 0.05), 1, d - (box === 'basket' ? 0.085 : 0.05)).setPosition(0, rim - (low < 1 ? 0.05 : 0.115), 0), tint: new Color(bed) });
  if (box !== 'basket' && h > 0.2) for (const s of [0, Math.PI]) all.push({ name: `slip-${kind}`, where: new Matrix4().makeRotationY(s).setPosition(0, box === 'crate' ? -h * 0.02 : h * 0.06, (s ? -1 : 1) * (d / 2 + 0.003)) });
  // The top layer, each with its top just under the rim, so that something can go on top
  const r = b.reach(kind), inX = w - (box === 'basket' ? 0.09 : 0.07), inZ = d - (box === 'basket' ? 0.08 : 0.07), stepX = nx > 1 ? (inX - 2 * r.x * close) / (nx - 1) : 0, stepZ = nz > 1 ? (inZ - 2 * Math.min(r.z * close, inZ / nz / 2)) / (nz - 1) : 0, light = (y: number) => 0.5 + 0.5 * Math.min(1, Math.max(0, (y - (h / 2 - 0.12)) / 0.06)), dark = low < 1 || !bed ? undefined : light;
  for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
    const k = x * 11 + z * 5 + 1, loose = turn === any ? 0.008 : 0.004; e.set((some(k) - 0.5) * 2 * tip, (some(k, 2) - 0.5) * 2 * turn + (ends && (x + z) % 2 ? Math.PI : 0), (some(k, 3) - 0.5) * 2 * tip, 'YXZ');
    at.set((x - (nx - 1) / 2) * stepX + (some(k, 4) - 0.5) * loose * 2, h / 2 - r.y * sunk - 0.006 - some(k, 5) * 0.012, (z - (nz - 1) / 2) * stepZ * tuck + (some(k, 6) - 0.5) * loose * 2);
    all.push({ name: kind, where: new Matrix4().compose(at, q.setFromEuler(e), one), light: dark, tint: new Color().setScalar(0.88 + some(k, 7) * 0.12) });
  }
  return all;
}
const pile = (b: Baked, all: Placed[]) => { const m = b.pile(all); m.geometry.computeBoundingSphere(); return m; };
const fill = (g: Group, make: (b: Baked) => Mesh) => { const add = (b: Baked) => { const m = make(b); m.castShadow = m.receiveShadow = true; g.add(m); }; if (ready) add(ready); else void produce().then(add); return g; };

export const isProduce = (kind: string) => kind in PACKS;
/** A crate, basket or box of it. They're all the same one underneath, so there can be as many as you like. */
export const packOf = (g: Group, kind: string, size: number[]) => fill(g, (b) => { let m = packed.get(kind); if (!m) packed.set(kind, (m = pile(b, packing(b, kind, size)))); return m.clone(); });
/** Just the one, lying on its side along x: what you hold up after a catch. */
export const single = (kind: string, scale = 1) => { const g = fill(new Group(), (b) => b.part(kind).children[0] as Mesh); g.scale.setScalar(scale); return g; };
/** Set out on a table top at y = 0: a box or a tray of something, `size` across, or with no size one by itself with nothing under it. */
export interface Out { kind: string; x: number; z?: number; yaw?: number; size?: number[] }
/** A whole table's worth, drawn as one thing. */
export const setOut = (of: Out[]) => fill(new Group(), (b) => pile(b, of.flatMap(({ kind, x, z = 0, yaw = 0, size }) => {
  const where = new Matrix4().makeRotationY(yaw).setPosition(x, size ? size[1] / 2 : b.reach(kind).y, z);
  return size ? packing(b, kind, size).map((p) => ({ ...p, where: where.clone().multiply(p.where) })) : [{ name: kind, where }];
})));
