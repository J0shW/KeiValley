import { BufferAttribute, BufferGeometry, SphereGeometry, TorusGeometry } from 'three';
import { clamp } from '../core/math';
import { ball, blend, cut, limb, pair, sculpt, type Form, type V3 } from '../player/sculpt';
import type { Kit } from './Kit';

/** Figures carved out of stone: the foxes that wait at Inari shrines, and the little jizo by the road. */

const STONE = '#b4b0a5', CLOTH = '#c8362a';

/** A carving, with how dark each point of it is: shade in the folds, and the lower parts greyer with damp. */
interface Carving { geo: BufferGeometry; tone: Float32Array }
function carve(form: Form, min: V3, max: V3, cell: number, tall: number): Carving {
  const { pos, nor, idx } = sculpt(form, min, max, cell), n = pos.length / 3, geo = new BufferGeometry(), uv = new Float32Array(n * 2), tone = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], [a, b, c] = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
    uv.set([(z + x * 0.6) * 0.45, y * 0.45], i * 2);
    let open = 0; for (const d of [0.02, 0.05, 0.09]) open += clamp(form(x + a * d, y + b * d, z + c * d) / d, 0, 1) / 3;
    tone[i] = (0.5 + 0.5 * open) * (0.86 + 0.14 * clamp(y / (tall * 0.4), 0, 1)) * (1 + 0.08 * Math.max(0, b));
  }
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(idx);
  return { geo, tone };
}
/** Put a copy of one down. Left- and right-handed pairs are the same carving, mirrored. */
function set(kit: Kit, color: string, { geo, tone }: Carving, size: number, flip = false, mat: 'concrete' | 'plain' = 'concrete', patch?: (x: number, y: number, z: number) => string | undefined) {
  const g = geo.clone().scale(flip ? -size : size, size, size);
  if (flip) { const i = g.index!.array as Uint16Array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } }
  kit.geo(mat, color, g, 0, 0, 0, { tone: patch });
  const c = g.attributes.color; for (let i = 0; i < tone.length; i++) c.setXYZ(i, c.getX(i) * tone[i], c.getY(i) * tone[i], c.getZ(i) * tone[i]);
}

/** Cloth over a carving: rows from the neck down, each found by feeling inwards for the stone. `reach` is how far round it goes at each row. */
function drape(form: Form, axis: (y: number) => number, top: number, drop: (a: number) => number, half: number, rows: number, cols: number, proud = 0.012): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], W = cols + 1;
  for (let j = 0; j <= rows + 1; j++) for (let i = 0; i <= cols; i++) {
    const t = Math.min(1, j / rows), u = (i / cols) * 2 - 1, a = u * half, y = top - drop(u) * t, cz = axis(y), sx = Math.sin(a), sz = Math.cos(a);
    let r = 0.34; for (let k = 0; k < 40; k++) { const d = form(sx * r, y, cz + sz * r); if (d < 0.002 || r < 0.02) break; r -= d * 0.8; }
    // Gathered at the neck, hanging free below; the last row is the hem, turned under
    r += j > rows ? 0.001 : proud + t * 0.012 + Math.sin(a * 13) * 0.005 * (1 - t * 0.4);
    pos.push(sx * r, y, cz + sz * r);
  }
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const q = j * W + i; idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Seated, looking along +z: 0.97 to the tips of the ears
const NECK: V3 = [0, 0.66, 0.135];
const foxBody = blend(0.045,
  blend(0.09, ball([0, 0.49, 0.115], [0.088, 0.125, 0.098]), limb([0, 0.44, 0.06], [0, 0.19, -0.12], 0.092, 0.112), limb([0, 0.53, 0.1], NECK, 0.078, 0.056)),
  pair(blend(0.03, limb([0.056, 0.43, 0.125], [0.052, 0.2, 0.17], 0.047, 0.031), limb([0.052, 0.2, 0.17], [0.052, 0.035, 0.178], 0.031, 0.029), ball([0.052, 0.028, 0.2], [0.034, 0.028, 0.05]))),
  pair(blend(0.03, ball([0.088, 0.17, -0.075], [0.05, 0.145, 0.125]), limb([0.108, 0.045, -0.11], [0.104, 0.028, 0.07], 0.034, 0.026), ball([0.104, 0.026, 0.085], [0.032, 0.026, 0.046]))));
/** Up behind it like a flame, wider than its waist, and in to a point. */
const foxTail = blend(0.05, limb([0, 0.07, -0.16], [0, 0.16, -0.285], 0.042, 0.06), ball([0, 0.33, -0.325], [0.072, 0.17, 0.088]), limb([0, 0.44, -0.315], [0, 0.6, -0.235], 0.072, 0.045), limb([0, 0.6, -0.235], [0, 0.72, -0.245], 0.045, 0.007));
const foxHead = (() => {
  const skull = blend(0.035, ball([0, 0.755, 0.165], [0.064, 0.056, 0.074]), limb([0, 0.746, 0.215], [0, 0.72, 0.352], 0.035, 0.0145), pair(ball([0.036, 0.728, 0.17], [0.034, 0.034, 0.046])), limb(NECK, [0, 0.73, 0.145], 0.055, 0.05));
  const brow = pair(limb([0.024, 0.779, 0.222], [0.05, 0.79, 0.185], 0.009, 0.01)), jaw = limb([0, 0.705, 0.2], [0, 0.69, 0.312], 0.021, 0.0095);
  const shell = limb([0.041, 0.79, 0.2], [0.06, 0.925, 0.188], 0.037, 0.004), hollow = limb([0.043, 0.815, 0.158], [0.061, 0.898, 0.134], 0.026, 0.005);
  // Leaf-shaped, and scooped out in front
  const ear = pair(cut(0.006, (x, y, z) => shell(x, y, z * 1.6) / 1.3, hollow));
  return cut(0.008, blend(0.014, skull, brow, ear, jaw), pair(limb([0, 0.705, 0.36], [0.045, 0.716, 0.215], 0.0042, 0.003)));
})();
const whole: Form = (x, y, z) => Math.min(foxBody(x, y, z), foxTail(x, y, z));
const TURN = 0.3;

const carved = new Map<string, Carving>();
const keep = (key: string, make: () => Carving) => { let c = carved.get(key); if (!c) carved.set(key, (c = make())); return c; };
const foxes = {
  body: (small: boolean) => keep(`body${small}`, () => carve(whole, [-0.2, -0.01, -0.46], [0.2, 0.78, 0.3], small ? 0.036 : 0.026, 0.95)),
  head: (small: boolean) => keep(`head${small}`, () => { const c = carve(foxHead, [-0.11, 0.6, 0.05], [0.11, 0.95, 0.37], small ? 0.021 : 0.0135, 0.95); c.geo.translate(0, 0, -NECK[2]).rotateY(TURN).translate(0, 0, NECK[2]); return c; }),
};
/** Carve the foxes ahead of time, a piece at a go, so that driving up to the first one never holds anything up. */
export function* carving(): Generator<void> { for (const small of [false, true]) { foxes.body(small); yield; foxes.head(small); yield; } }
let bib: BufferGeometry | null = null, cord: BufferGeometry | null = null;
/** From the spine of it, leaning back as it goes down. */
const spine = (y: number) => 0.06 + clamp((y - 0.45) / 0.2, 0, 1) * 0.07;

/** One of a pair, sat at (x, y, z) facing `ry`. `hand` is which way it turns its head; one has a jewel at its feet and the other a scroll in its teeth. */
export function stoneFox(kit: Kit, x: number, y: number, z: number, ry: number, hand: 1 | -1, size = 1, color = STONE) {
  const small = size < 0.5, body = foxes.body(small), head = foxes.head(small);
  const at = (g: BufferGeometry) => g.scale(size, size, size), bit = (r: V3, p: V3, rx = 0, rye = 0) => { const g = new SphereGeometry(1, 10, 8).scale(...r).rotateX(rx).rotateY(rye).translate(...p); g.translate(0, 0, -NECK[2]).rotateY(hand * TURN).translate(0, 0, NECK[2]); return at(g); };
  kit.at(x, y, z, ry, () => {
    set(kit, color, body, size, hand < 0); set(kit, color, head, size, hand < 0);
    bib ??= drape(foxBody, spine, 0.655, (u) => 0.2 * Math.sqrt(Math.max(0, 1 - u * u * 0.93)) + 0.02, 1.75, 7, 26); kit.geo('plain', CLOTH, at(bib.clone()));
    cord ??= drape(foxBody, spine, 0.662, () => 0.022, Math.PI, 1, 24, 0.017); kit.geo('plain', '#a92a22', at(cord.clone()));
    if (small) return;
    for (const s of [-1, 1]) { // eyes, cut long and narrow; a knot at the back
      kit.geo('plain', '#3b3833', bit([0.005, 0.0075, 0.021], [s * 0.0405, 0.767, 0.2235], 0.38, -s * 0.5));
      kit.geo('plain', CLOTH, at(new SphereGeometry(1, 9, 6).scale(0.04, 0.02, 0.013).rotateZ(s * 0.35).translate(s * 0.036, 0.657, 0.055)));
    }
    kit.geo('plain', '#4a4640', bit([0.0115, 0.009, 0.008], [0, 0.726, 0.364]));
    if (hand > 0) { // the jewel, between its feet, drawn up to a point
      const g = new SphereGeometry(1, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) - 0.45) / 0.55, k = 1 - t * 0.45; p.setXYZ(i, p.getX(i) * k, p.getY(i) + t * t * 0.55, p.getZ(i) * k); }
      g.scale(0.046, 0.044, 0.046).translate(0, 0.062, 0.265); g.computeVertexNormals(); kit.geo('plain', '#d9d3c2', at(g)); const c = new SphereGeometry(1, 14, 6).scale(0.058, 0.02, 0.058).translate(0, 0.014, 0.265); kit.geo('plain', '#98948a', at(c));
    }
    else { // a rolled scroll, held across
      const rod = (w: number, r: number, c: string) => { const g = new SphereGeometry(1, 12, 9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, clamp(p.getX(i) * 3, -1, 1)); g.scale(w, r, r).translate(0, 0.706, 0.322); g.computeVertexNormals(); g.translate(0, 0, -NECK[2]).rotateY(hand * TURN).translate(0, 0, NECK[2]); kit.geo('plain', c, at(g)); };
      rod(0.085, 0.017, '#d8c89c'); rod(0.098, 0.009, '#8a3a2c'); rod(0.014, 0.0185, CLOTH);
    }
  });
}

/** Cut stone in steps, for something to sit on. Returns how high the top is. */
export function plinth(kit: Kit, x: number, z: number, w: number, d: number, h: number, color = '#a5a196') {
  const block = (bw: number, bh: number, bd: number, y: number, c = color) => kit.box('concrete', c, bw, bh, bd, x, y + bh / 2, z);
  block(w * 1.5, 0.16, d * 1.42, 0, '#969286'); block(w * 1.24, 0.14, d * 1.2, 0.16); block(w * 0.94, h - 0.42, d * 0.94, 0.3, '#aeaa9f'); block(w * 1.12, 0.07, d * 1.1, h - 0.12); block(w, 0.05, d, h - 0.05);
  kit.solid(w * 1.24, h, d * 1.2, x, h / 2, z);
  return h;
}

// Robes, sleeves, hands together, and a round head a little bowed
const jizoForm = blend(0.02,
  blend(0.05, limb([0, 0.03, 0], [0, 0.34, -0.005], 0.118, 0.082), ball([0, 0.36, -0.005], [0.108, 0.07, 0.072]), limb([0, 0.38, 0], [0, 0.47, 0.01], 0.05, 0.042)),
  pair(limb([0.088, 0.35, 0.01], [0.062, 0.245, 0.075], 0.04, 0.036)), pair(limb([0.055, 0.25, 0.085], [0.006, 0.29, 0.1], 0.03, 0.019)), limb([0, 0.27, 0.102], [0, 0.345, 0.096], 0.019, 0.009),
  pair(limb([0.055, 0.22, 0.082], [0.075, 0.07, 0.05], 0.022, 0.03)));
const jizoHead = blend(0.012, ball([0, 0.56, 0.01], [0.094, 0.1, 0.094]), ball([0, 0.53, 0.034], [0.076, 0.062, 0.07]), pair(ball([0.094, 0.545, 0], [0.013, 0.036, 0.02])), limb([0, 0.572, 0.104], [0, 0.538, 0.116], 0.007, 0.014), pair(limb([0.014, 0.59, 0.102], [0.054, 0.588, 0.082], 0.008, 0.005)), pair(ball([0.043, 0.525, 0.082], 0.022)));
let jizoBib: BufferGeometry | null = null;

/** Three little stone figures in red bibs and knitted caps, looking after the road. */
export function jizo(kit: Kit) {
  kit.box('concrete', '#8f8b80', 2, 0.14, 0.62, 0, 0.05, 0);
  for (let i = 0; i < 3; i++) kit.at((i - 1) * 0.58, 0.12, 0, (1 - i) * 0.1, () => {
    const k = [1, 1.14, 0.94][i], tone = ['#cbc7bb', '#d2cec2', '#c4c0b4'][i];
    kit.box('concrete', '#a19d91', 0.44, 0.12, 0.38, 0, 0.06, 0); kit.cyl('concrete', tone, 0.16, 0.185, 0.07, 0, 0.15, 0, { seg: 16 });
    kit.at(0, 0.17, 0, 0, () => {
      set(kit, tone, keep('jizo', () => carve(jizoForm, [-0.17, -0.0, -0.15], [0.17, 0.52, 0.17], 0.03, 0.6)), k); set(kit, tone, keep('jizoHead', () => carve(jizoHead, [-0.12, 0.44, -0.11], [0.12, 0.68, 0.14], 0.0135, 0.6)), k);
      // Eyes shut, and very nearly smiling
      for (const [x, y, z, r, wide, lean] of [[0.034, 0.572, 0.0975, 0.015, 2.5, 0.38], [-0.034, 0.572, 0.0975, 0.015, 2.5, -0.38], [0, 0.525, 0.112, 0.02, 1.5, 0]]) kit.geo('plain', '#57524a', new TorusGeometry(r, 0.0032, 5, 9, wide).rotateZ(-Math.PI / 2 - wide / 2).rotateY(lean).translate(x, y, z).scale(k, k, k));
      jizoBib ??= drape(jizoForm, () => 0, 0.44, (u) => 0.115 * Math.sqrt(Math.max(0, 1 - u * u * 0.9)) + 0.02, 1.5, 6, 20); kit.geo('plain', i === 1 ? '#c23a2c' : CLOTH, jizoBib.clone().scale(k, k, k));
      const cap = new SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.1, 0.078, 0.1).rotateX(-0.3).translate(0, 0.598, 0).scale(k, k, k); kit.geo('plain', i === 2 ? '#b8452f' : CLOTH, cap);
      kit.geo('plain', '#e9dfc8', new SphereGeometry(0.018 * k, 8, 6), 0, 0.678 * k, -0.022);
    });
  });
  // Somebody's been: two cups and a few flowers
  for (const s of [-1, 1]) { kit.cyl('plain', '#dcd8cb', 0.035, 0.03, 0.09, s * 0.29, 0.16, 0.2, { seg: 10 }); for (let n = 0; n < 3; n++) { const a = n * 2.1 + s; kit.cyl('plain', '#5e7d45', 0.005, 0.005, 0.15, s * 0.29 + Math.sin(a) * 0.02, 0.26, 0.2 + Math.cos(a) * 0.02, { seg: 4 }); kit.geo('plain', ['#f3ead2', '#e2b23c', '#d98aa0'][n], new SphereGeometry(0.024, 7, 5).scale(1, 0.7, 1), s * 0.29 + Math.sin(a) * 0.035, 0.34 + n * 0.012, 0.2 + Math.cos(a) * 0.035); } }
}

/** A wayside Inari: a little roofed box on cut stone, a gate just about big enough to duck through, and two small foxes. */
export function wayside(kit: Kit, gate: (kit: Kit) => void) {
  kit.at(0, 0, 1, 0, () => gate(kit));
  kit.at(0, 0, -0.6, 0, () => {
    kit.box('concrete', '#98948a', 2.1, 0.2, 1.5, 0, 0.1, 0.06, { solid: true }); kit.box('concrete', '#a8a498', 1.3, 0.34, 0.9, 0, 0.37, -0.08, { solid: true }); kit.box('concrete', '#b0aca0', 1.4, 0.07, 1, 0, 0.56, -0.08);
    house(kit, 0, 0.6, -0.1);
    for (const s of [-1, 1] as const) { kit.box('concrete', '#a8a498', 0.28, 0.42, 0.34, s * 0.8, 0.41, 0.42); stoneFox(kit, s * 0.8, 0.62, 0.38, -s * 0.15, -s as 1 | -1, 0.49); }
    for (const s of [-1, 1]) kit.cyl('plain', '#efebe0', 0.032, 0.026, 0.1, s * 0.34, 0.65, 0.33, { seg: 10 });
    kit.cyl('plain', '#efebe0', 0.07, 0.05, 0.02, 0, 0.61, 0.34, { seg: 14 }); for (let i = 0; i < 2; i++) kit.box('plain', '#c98f3c', 0.07, 0.022, 0.05, i * 0.02, 0.63 + i * 0.022, 0.34, { ry: i * 0.5 });
  });
}
/** The box itself: doors, a step, and a curved roof with a rope under it. */
export function house(kit: Kit, x: number, y: number, z: number, k = 1) {
  kit.at(x, y, z, 0, () => {
    const wood = '#8a5a40', dark = '#5b3a2a';
    kit.box('planks', wood, 0.78 * k, 0.06 * k, 0.62 * k, 0, 0.05 * k, 0); kit.box('planks', '#7a4e38', 0.62 * k, 0.58 * k, 0.46 * k, 0, 0.36 * k, -0.02 * k);
    for (const s of [-1, 1]) { kit.box('timber', dark, 0.05 * k, 0.62 * k, 0.05 * k, s * 0.31 * k, 0.37 * k, 0.21 * k); kit.box('plain', '#efe6cf', 0.2 * k, 0.4 * k, 0.012, s * 0.125 * k, 0.36 * k, 0.215 * k); for (const b of [-0.06, 0, 0.06]) kit.box('plain', dark, 0.012 * k, 0.4 * k, 0.012, (s * 0.125 + b) * k, 0.36 * k, 0.222 * k); for (const b of [0.2, 0.36, 0.52]) kit.box('plain', dark, 0.2 * k, 0.014 * k, 0.012, s * 0.125 * k, b * k, 0.222 * k); }
    // Each slope in four leaves, easing out towards the eaves
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const p = (t: number): [number, number] => [0.03 + t * 0.5, 1.02 - 0.34 * Math.pow(t, 0.72)], [z0, y0] = p(i / 4), [z1, y1] = p((i + 1) / 4), l = Math.hypot(z1 - z0, y1 - y0) + 0.02;
      kit.box('plain', i % 2 ? '#56605c' : '#4e5854', 1.02 * k, 0.035 * k, l * k, 0, ((y0 + y1) / 2) * k, s * ((z0 + z1) / 2) * k, { rx: s * Math.atan2(y0 - y1, z1 - z0) });
    }
    kit.box('plain', '#3f4744', 1.08 * k, 0.07 * k, 0.1 * k, 0, 1.05 * k, 0);
    kit.cyl('plain', '#d8c07c', 0.022 * k, 0.022 * k, 0.6 * k, 0, 0.64 * k, 0.26 * k, { rz: Math.PI / 2, seg: 8 }); for (const s of [-0.18, 0, 0.18]) kit.box('plain', '#fbfaf4', 0.05 * k, 0.11 * k, 0.008, s * k, 0.575 * k, 0.265 * k);
  });
}

// Not stone, but made the same way: cats, sitting up with their tails round their feet, or asleep in a ring
const sitting = blend(0.03,
  blend(0.05, ball([0, 0.1, -0.055], [0.085, 0.1, 0.095]), limb([0, 0.13, -0.03], [0, 0.235, 0.035], 0.07, 0.05)),
  pair(blend(0.018, limb([0.032, 0.18, 0.06], [0.03, 0.03, 0.085], 0.027, 0.018), ball([0.03, 0.014, 0.1], [0.02, 0.015, 0.028]))), pair(ball([0.062, 0.065, -0.015], [0.036, 0.06, 0.062])),
  limb([0.02, 0.025, -0.15], [0.1, 0.02, -0.09], 0.02, 0.02), limb([0.1, 0.02, -0.09], [0.112, 0.018, 0.03], 0.02, 0.018), limb([0.112, 0.018, 0.03], [0.05, 0.016, 0.125], 0.018, 0.013));
const face = (x: number, y: number, z: number, turn = 0): Form => {
  const c = Math.cos(turn), s = Math.sin(turn), f = blend(0.016, ball([0, 0, 0], [0.056, 0.048, 0.05]), ball([0, -0.014, 0.042], [0.026, 0.019, 0.02]), pair(ball([0.026, -0.016, 0.018], [0.026, 0.022, 0.026])), pair(limb([0.033, 0.03, -0.004], [0.041, 0.073, -0.01], 0.02, 0.004)));
  return (px, py, pz) => { const a = px - x, b = pz - z; return f(a * c - b * s, py - y, a * s + b * c); };
};
const ring = blend(0.03, blend(0.04, limb([-0.085, 0.07, -0.03], [0.03, 0.078, -0.085], 0.066, 0.07), limb([0.03, 0.078, -0.085], [0.1, 0.062, 0], 0.07, 0.055)), limb([-0.1, 0.055, -0.01], [-0.06, 0.05, 0.075], 0.055, 0.04), limb([0.1, 0.05, 0.01], [0.075, 0.04, 0.08], 0.045, 0.03), limb([-0.1, 0.025, 0.05], [-0.02, 0.02, 0.125], 0.022, 0.02), limb([-0.02, 0.02, 0.125], [0.09, 0.018, 0.115], 0.02, 0.012));
const CATS = {
  up: () => keep('cat-up', () => carve(blend(0.02, sitting, face(0, 0.3, 0.058)), [-0.11, -0.005, -0.19], [0.15, 0.4, 0.16], 0.0215, 0.4)),
  down: () => keep('cat-down', () => carve(blend(0.02, ring, face(0.03, 0.085, 0.065, 0.5)), [-0.19, -0.005, -0.18], [0.18, 0.18, 0.17], 0.0225, 0.2)),
};
/** `a` is most of it and `b` is wherever it has patches. */
export function cat(kit: Kit, x: number, y: number, z: number, ry: number, a: string, b: string, n: number, asleep: boolean) {
  kit.at(x, y, z, ry, () => {
    const blot = (px: number, py: number, pz: number) => Math.sin(px * 31 + n * 2.1) + Math.sin(py * 27 + n) + Math.sin(pz * 24 + n * 3.7) > 0.55;
    set(kit, a, asleep ? CATS.down() : CATS.up(), 1, n % 2 === 1, 'plain', (px, py, pz) => (blot(px, py, pz) && !(py < 0.05 && pz > 0.06 && !asleep) ? b : undefined));
    if (asleep) return;
    for (const s of [-1, 1]) { kit.geo('plain', '#c9b24a', new SphereGeometry(0.0095, 8, 6).scale(1, 1, 0.5), s * 0.021, 0.306, 0.1, { ry: s * 0.35 }); kit.geo('plain', '#1b1a18', new SphereGeometry(0.0075, 7, 5).scale(0.5, 1, 0.5), s * 0.0215, 0.306, 0.1032, { ry: s * 0.35 }); }
    kit.geo('plain', '#b9776c', new SphereGeometry(0.006, 7, 5).scale(1.2, 0.8, 0.8), 0, 0.293, 0.12);
  });
}
