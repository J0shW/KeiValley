import { aim, above, armBind, ball, below, blend, both, bound, box, clamp, crease, curve, cut, grow, hand, layers, lerp, limb, many, near, neckBind, noise, onto, pair, place, ring, rng, rumple, smoothstep, spineBind, tube, type Form, type Paint, type Part, type Person, type V3 } from './kit';
import { along, chain, pt, round, stack } from './real';

/**
 * The people already in the game, drawn again with a surer hand: the same clothes and colours and
 * the same clean surfaces, on bodies with weight, hips, shoulders and hands. About six and a half
 * heads tall. Folds are few and big, faces are simple shapes with nothing fussy on them.
 */
const S = 1.115, EYE: V3 = [0.0325, -0.002, 0.0672];
interface Face { jaw: number; wide: number; chin: number; nose: V3; smile: number; age: number; cheek: number; eye: { open: number; r: number } | null }

function face(f: Face): Form {
  const [nw, nl, nh] = f.nose, s = f.smile, a = f.age, W = f.wide;
  let d = blend(0.034, ball([0, 0.036, -0.014], [0.0765 * W, 0.083, 0.094]), ball([0, -0.03, 0.017], [0.0615 * W, 0.074, 0.0625]), pair(limb([0.05 * f.jaw, -0.046, 0], [0.02 * f.jaw, -0.092 * f.chin, 0.05], 0.0185, 0.0175)), limb([-0.02 * f.jaw, -0.092 * f.chin, 0.05], [0.02 * f.jaw, -0.092 * f.chin, 0.05], 0.0175));
  d = blend(0.024, d, ball([0, -0.094 * f.chin, 0.0615], [0.018 * f.jaw, 0.0145, 0.0145]), pair(ball([0.0395, -0.0315 + s * 0.004, 0.0515], [0.0235 * f.cheek, 0.0205, 0.0195 + s * 0.002])), ball([0, -0.06, 0.0625], [0.028, 0.022, 0.02]));
  d = blend(0.02, d, pair(limb([0.013, 0.0195, 0.0765], [0.044, 0.022, 0.0605], 0.0078, 0.0075)));
  d = cut(0.022, d, pair(ball([EYE[0], -0.001, 0.0975], [0.0205, 0.0135, 0.0135])));
  d = blend(0.014, d, limb([0, 0.009, 0.0765], [0, -0.0265 * nl, 0.0915 + nh], 0.0048, 0.0076 * nw), ball([0, -0.031 * nl, 0.093 + nh], [0.0098 * nw, 0.0086, 0.0092]));
  d = blend(0.008, d, pair(ball([0.0108 * nw, -0.0345 * nl, 0.0845 + nh * 0.6], [0.0068 * nw, 0.0062, 0.008])));
  // One clean line for the mouth, and a full lower lip to catch the light
  const w = 0.0185 + s * 0.0065, up = 0.001 + s * 0.0078, Z = 0.0835;
  d = blend(0.01, d, limb([-w * 0.32, -0.0685, Z - 0.0022], [w * 0.32, -0.0685, Z - 0.0022], 0.0048), pair(limb([0.0015, -0.057, Z - 0.0012], [w * 0.55, -0.0585 + up * 0.25, Z - 0.0045], 0.0036, 0.0024)));
  const lines: { pts: V3[]; w: number; d: number; both?: boolean }[] = [
    { pts: curve([[0, -0.0622, 0.09], [w * 0.55, -0.0618 + up * 0.3, 0.086], [w, -0.0622 + up, 0.076], [w + 0.0022, -0.0608 + up * 1.15, 0.073]], 8), w: 0.0026, d: 0.0024, both: true },
    { pts: curve([[0.0165 * nw, -0.0345, 0.083], [0.0275, -0.0485, 0.079], [0.0325 + s * 0.003, -0.063, 0.069]], 6), w: 0.0042, d: a * 0.0028 + s * a * 0.001, both: true },
  ];
  if (a > 0.1) {
    for (let i = 0; i < 2; i++) lines.push({ pts: curve([[0, 0.04 + i * 0.0135, 0.084 - i * 0.003], [0.024, 0.0425 + i * 0.0135, 0.078 - i * 0.003], [0.042, 0.038 + i * 0.013, 0.067]], 6), w: 0.0026, d: a * 0.0011, both: true });
    for (let i = 0; i < 2; i++) lines.push({ pts: curve([[0.0525, 0.0015 - i * 0.0075, 0.063], [0.0585, 0.006 - i * 0.0145, 0.056], [0.0645, 0.01 - i * 0.02, 0.046]], 5), w: 0.0024, d: a * 0.0011, both: true });
    lines.push({ pts: curve([[0.018, -0.0165, 0.079], [0.0315, -0.0225, 0.077], [0.045, -0.0165, 0.068]], 6), w: 0.0028, d: a * 0.0013, both: true });
  }
  if (f.eye) {
    const { r, open } = f.eye, [ex, , ez] = EYE;
    d = blend(0.007, d, pair(ball(EYE, [r + 0.0024, r + 0.0021, r + 0.0022])));
    const hole = lens(r, open), front = both(0.001, hole, (_x, _y, z) => ez + 0.001 - z); d = cut(0.0014, d, pair(front));
    lines.push({ pts: curve([[ex - 0.0155, 0.0045, 0.079], [ex, 0.0115 + open * 0.001, 0.0815], [ex + 0.0165, 0.0046, 0.0725]], 8), w: 0.0015, d: 0.0018, both: true });

  } else {
    d = blend(0.01, d, pair(ball([EYE[0], -0.001, EYE[2]], [0.0165, 0.012, 0.0145])));
    lines.push({ pts: SHUT, w: 0.0028, d: 0.0022, both: true });
  }
  d = crease(d, lines);
  const ear = place(cut(0.005, blend(0.008, ball([0, 0.006, 0], [0.0072, 0.0235, 0.0165]), ball([0, -0.018 - a * 0.003, 0.0035], [0.0065, 0.0112 + a * 0.003, 0.0095])), ball([0.0085, 0.005, 0.002], [0.0062, 0.0155, 0.009])), [0.0785 * W, -0.012, -0.004], [0.12, -0.42, -0.1]);
  return blend(0.009, d, pair(ear));
}
const SHUT: V3[] = curve([[0.0165, -0.006, 0.08], [0.0245, 0.0012, 0.084], [0.0335, 0.003, 0.083], [0.0415, -0.001, 0.0775], [0.0485, -0.0085, 0.069]], 12);
/** Take the shake out of a line that's been laid on a bumpy surface. */
const steady = (p: V3[], n = 6) => { for (let k = 0; k < n; k++) p = p.map((q, i) => (i && i < p.length - 1 ? ([0, 1, 2].map((a) => (p[i - 1][a] + 2 * q[a] + p[i + 1][a]) / 4) as unknown as V3) : q)); return p; };
/** The line between the lips, drawn as one stroke. */
const mouth = (on: Form, smile: number): Form => { const w = 0.0185 + smile * 0.0065, up = 0.001 + smile * 0.0078, half = steady(onto(on, curve([[0, -0.0622, 0.09], [w * 0.55, -0.0618 + up * 0.3, 0.086], [w, -0.0622 + up, 0.076], [w + 0.0025, -0.06 + up * 1.15, 0.073]], 12), 0.0005)); return pair(tube(half, half.map((_, i) => 0.0013 * (1 - (i / 12) ** 3 * 0.75)), 0.0005).f); };
const LR = 0.0195;
/** An almond: where two big circles overlap. */
const lens = (r: number, open: number): Form => { const [ex, ey, ez] = EYE, h = LR - open * r * 0.66; return both(0.0016, ball([ex + 0.0005, ey - h, ez + 0.011], [LR * 1.1, LR, 0.03]), ball([ex - 0.0004, ey + h, ez + 0.011], [LR * 1.1, LR, 0.03])); };
/** The dark of the lashes, thickest over the outer corner. */
const lash = (r: number, open: number, thick: number, wing: number): Form => { const h = LR - open * r * 0.66, W = LR * 1.1 * Math.sqrt(1 - (h / LR) ** 2); return pair(tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14, dx = -W * 0.9 + t * (W * 1.86 + wing), y = EYE[1] - h + LR * Math.sqrt(Math.max(0, 1 - (dx / (LR * 1.1)) ** 2)), q = r + 0.0026; return [EYE[0] + dx, Math.max(y, EYE[1] - 0.001) + Math.max(0, t - 0.86) * wing * 4, EYE[2] + Math.sqrt(Math.max(0, q * q - Math.min(q * q * 0.8, dx * dx) - (y - EYE[1]) ** 2)) + 0.0004] as V3; }), Array.from({ length: 15 }, (_, i) => thick * (0.4 + 0.75 * Math.sin(Math.min(1, i / 11) * 1.571)) * (i > 12 ? 0.55 : 1)), 0.0005).f); };
/** Brows as one brushed stroke each. */
const brow = (on: Form, y: number, len: number, thick: number, lift = 0.004, end = -0.0015): Form => pair(tube(steady(onto(on, curve([[0.0135, y, 0.088], [0.0135 + len * 0.45, y + lift, 0.083], [0.0135 + len, y + end, 0.069]], 9), 0.0003), 3), [0.62, 0.95, 1, 1, 0.98, 0.92, 0.84, 0.7, 0.5, 0.2].map((k) => k * thick), 0.001).f);
const skinOf = (base: string, blush: string, lip: string, o: { ruddy: number; freckles?: number; smile: number; stubble?: string }): Paint => layers(base, [blush, (x, y, z) => near([0.043, -0.0325, 0.066], 0.032)(x, y, z) * (0.42 + o.ruddy * 0.3)], [blush, (x, y, z) => near([0, -0.031, 0.1], 0.021)(x, y, z) * (0.36 + o.ruddy * 0.3)], [blush, (x, _y, z) => smoothstep(0.078, 0.09, Math.abs(x)) * (z < 0.03 ? 0.5 : 0)],
  ['#a8653f', (x, y, z) => smoothstep(0.5, 0.66, noise(x * 170 + 9, y * 170, z * 170)) * 0.42 * (o.freckles ?? 0) * smoothstep(0.03, 0.012, Math.abs(y + 0.022)) * smoothstep(0.05, 0.075, z)], [o.stubble ?? base, (_x, y, z) => smoothstep(-0.028, -0.055, y) * smoothstep(-0.02, 0.03, z) * 0.35],
  [lip, (x, y, z) => { const w = 0.0165 + o.smile * 0.005, X = Math.abs(x) / w, mid = -0.0632 + o.smile * 0.0055 * X * X; return z > 0.068 && X < 1 ? smoothstep(1, 0.6, X) * smoothstep(0.0085, 0.005, Math.abs(y - mid)) * 0.62 : 0; }]);

const sit = (f: Form, H: V3, T: V3): Form => place((x, y, z) => f(x / S, y / S, z / S) * S, H, T);
const tinted = (p: Paint, H: V3, T: V3): Paint => { if (typeof p === 'string') return p; const g = [0, 1, 2].map((i) => place((x, y, z) => [x, y, z][i], H, T)); return (x, y, z) => p(g[0](x, y, z) / S, g[1](x, y, z) / S, g[2](x, y, z) / S); };
const eyesOf = (H: V3, T: V3, r: number, iris: string, lid: string) => [-1, 1].map((s) => ({ at: pt([s * EYE[0] * S, EYE[1] * S, EYE[2] * S], H, T), r: r * S, iris, lid, wide: 1.42 }));
/** Hair in thick locks, laid over a cap so no scalp shows. */
const mane = (list: V3[][], r: number[], k: number) => many(k, list.map((l) => { const n = 15; return tube(curve(l, n - 1), Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * (r.length - 1), j = Math.min(r.length - 2, Math.floor(t)); return lerp(r[j], r[j + 1], t - j); }), 0.0004); }));
const strands = (dark: string, base: string, light: string, tall: number): Paint => layers(base, [dark, (x, y, z) => smoothstep(-0.1, 0.6, noise(x * 46, y * tall, z * 46)) * 0.5], [light, (x, y, z) => smoothstep(0.15, 0.7, noise(x * 40 + 9, y * tall, z * 40)) * 0.55]);
const shaded = (base: string, deep: string, pale: string): Paint => layers(base, [deep, (x, y, z) => smoothstep(0.05, 0.75, noise(x * 5, y * 4, z * 5)) * 0.35], [pale, (x, y, z) => smoothstep(0.1, 0.8, noise(x * 6 + 7, y * 5, z * 6)) * 0.3]);
const X = bound;
/** The part of a shape between two upright planes, so sleeves meet the body at an armhole and don't overlap it. */
const only = (f: Form, x0: number, x1: number): Form => (x, y, z) => { const d = f(x, y, z), e = Math.max(x0 - x, x - x1); return d > -0.004 && e > -0.004 ? Math.hypot(d + 0.004, e + 0.004) - 0.004 : Math.max(d, e); };
/** A stitched seam or edge: a shallow groove following a rule across a surface. */
const seam = (f: Form, where: (x: number, y: number, z: number) => number, w = 0.0024, d = 0.0016): Form => (x, y, z) => { const v = f(x, y, z); if (Math.abs(v) > 0.02) return v; const q = where(x, y, z) / w; return q > 3 || q < -3 ? v : v + d * Math.exp(-q * q); };

// ---- Genzo ---------------------------------------------------------------------------
export function genzo(): Person {
  const H: V3 = [0, 1.556, 0.04], T: V3 = [0.04, 0.1, 0.02], sR: V3 = [-0.186, 1.372, -0.006], eR: V3 = [-0.29, 1.112, -0.035], wR: V3 = [-0.3, 0.878, 0.075], sL: V3 = [0.186, 1.372, -0.006], eL: V3 = [0.345, 1.14, 0.01], wL: V3 = [0.165, 1.207, 0.205];
  const F = face({ jaw: 1.14, wide: 1.02, chin: 1.02, nose: [1.42, 1.06, 0.005], smile: 0.55, age: 0.8, cheek: 1.08, eye: { open: 0.78, r: 0.0135 } });
  const skin = skinOf('#bd8460', '#b4543a', '#8e4a3a', { ruddy: 0.7, smile: 0.5 });
  const torso = blend(0.075, ball([0, 1.235, -0.005], [0.2, 0.2, 0.138]), ball([0, 1.05, 0.045], [0.186, 0.17, 0.165]), pair(limb([0.03, 1.405, -0.015], [0.158, 1.372, -0.008], 0.046, 0.06)), limb([0, 0.93, 0.01], [0, 1.02, 0.02], 0.158, 0.168));
  const sleeveR = stack(chain(sR, eR, [-0.298, 0.915, 0.056], [0.063, 0.055, 0.045]), eR, [-0.298, 0.915, 0.056], 0.0035, 1.6, 2), sleeveL = stack(chain(sL, eL, [0.2, 1.197, 0.182], [0.063, 0.056, 0.046]), eL, [0.2, 1.197, 0.182], 0.0035, 1.6, 5);
  const jersey = rumple(blend(0.03, torso, sleeveR, sleeveL), 0.0045, 4, 7, 4), cuff = aim(ring([0, 0, 0], 0.043, 0.042, 0.0085), [-0.299, 0.908, 0.06], [-0.02, -1, 0.42], [0, 0, 1]), cuffL = aim(ring([0, 0, 0], 0.044, 0.043, 0.0085), [0.192, 1.199, 0.188], [-0.18, 0.02, 0.1], [0, 1, 0]);
  const legs = blend(0.055, pair(limb([0.09, 0.88, 0], [0.114, 0.5, 0.018], 0.114, 0.088)), pair(limb([0.114, 0.5, 0.018], [0.13, 0.27, -0.01], 0.088, 0.057)), ball([0, 0.92, -0.005], [0.182, 0.125, 0.15]));
  const bibTop: Form = (x, y, z) => { const X1 = Math.abs(x), top = z > 0 ? 1.262 - Math.max(0, X1 - 0.108) * 3.4 : 1.03 + Math.max(0, 0.1 - X1) * 1.4; return (y - top) * 0.45; };
  const bib0 = blend(0.034, both(0.008, grow(torso, 0.0125), bibTop), legs), bib = seam(seam(rumple(bib0, 0.0062, 5, 7, 5, 4), (x, y) => (y < 0.9 ? Math.abs(Math.abs(x) - 0.205 + (0.9 - y) * 0.02) : 1)), (x, y, z) => (z > 0 && y > 0.8 && y < 1.02 ? x : 1));
  const strap: Form = both(0.005, grow(torso, 0.0165), (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.098 + (z < 0 ? smoothstep(1.4, 1.1, y) * 0.07 : 0)) - 0.019, 1.18 - y, -(torso(x, y, z) + 0.004)));
  const boot = (m: boolean): Form => { const c = blend(0.04, limb([0.13, 0.33, -0.012], [0.132, 0.1, -0.022], 0.083, 0.058), limb([0.132, 0.062, -0.03], [0.148, 0.05, 0.135], 0.053, 0.05), ball([0.146, 0.055, 0.122], [0.056, 0.05, 0.07])), o = cut(0.004, both(0.006, c, above(0.006)), limb([0.13, 0.42, -0.012], [0.13, 0.3, -0.012], 0.078, 0.07)), w = stack(blend(0.005, o, ring([0.13, 0.331, -0.012], 0.083, 0.083, 0.0068)), [0.13, 0.29, -0.01], [0.132, 0.09, 0], 0.003, 2, 1); return m ? place(w, [0, 0, 0], [0, 0, 0], true) : w; };
  const sole = pair(both(0.004, blend(0.02, limb([0.132, 0.018, -0.032], [0.148, 0.018, 0.13], 0.058, 0.056), ball([0.148, 0.018, 0.12], [0.061, 0.04, 0.076])), box([0.14, 0.013, 0.05], [0.09, 0.013, 0.2], 0.004)));
  // A beard in a dozen good locks, not a hundred hairs
  const R = rng(5), beard: V3[][] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const a = ((i + (row % 2) * 0.5) / 12 - 0.5) * 2.5; if (row === 0 && Math.abs(a) < 0.72) continue; const x = Math.sin(a) * (0.066 - row * 0.004), z = 0.006 + Math.cos(a) * (0.077 - row * 0.003), y = -0.043 - row * 0.023 + Math.abs(a) * 0.022, l = 0.046 + row * 0.005 - Math.abs(a) * 0.012 + R() * 0.006; beard.push([[x, y, z], [x * 1.1, y - l * 0.5, z + 0.013], [x * 0.9 + (R() - 0.5) * 0.006, y - l, z + 0.004]]); }
  const under = both(0.006, blend(0.022, ball([0, -0.082, 0.042], [0.061, 0.044, 0.045]), pair(limb([0.0745, 0.018, -0.006], [0.0665, -0.04, 0.02], 0.0065, 0.0115)), pair(limb([0.0665, -0.04, 0.02], [0.05, -0.07, 0.038], 0.0115, 0.0195))), (x, y, z) => Math.max(y + 0.045 - Math.abs(x) * 0.5 - smoothstep(0.062, 0.07, Math.abs(x)) * 0.05, -z - 0.016, 0.0135 - Math.hypot(x * 0.56, (y + 0.064))));
  const tache = pair(blend(0.004, tube(curve([[0.002, -0.0475, 0.0935], [0.017, -0.0515, 0.0915], [0.034, -0.0625, 0.08], [0.041, -0.0705, 0.071]], 7), [0.0062, 0.0088, 0.0092, 0.0085, 0.0068, 0.0045, 0.0025, 0.001]).f, tube(curve([[0.003, -0.0445, 0.094], [0.02, -0.0465, 0.09], [0.038, -0.056, 0.077]], 5), [0.004, 0.0065, 0.006, 0.0042, 0.0024, 0.001]).f));
  const side = Array.from({ length: 24 }, (_, i) => { const a = 1.22 + (i / 23) * 3.84, y = 0.012 - (i % 3) * 0.006; return [[Math.sin(a) * 0.077, y + 0.045, -0.012 + Math.cos(a) * 0.094], [Math.sin(a) * 0.0835, y, -0.013 + Math.cos(a) * 0.1], [Math.sin(a) * 0.08, y - 0.034, -0.012 + Math.cos(a) * 0.097]] as V3[]; });
  const dome = ball([0, 0.05, -0.012], [0.0935, 0.076, 0.111]), crown = seam(seam(both(0.008, dome, above(0.036)), (x, y) => (y > 0.05 ? Math.abs(x) - 0.0 : 1), 0.0016, 0.0012), (x, y, z) => (y > 0.05 ? Math.abs(z + 0.012) - Math.abs(x) * 0.62 : 1), 0.0016, 0.0012);
  const cap = blend(0.003, crown, both(0.003, grow(dome, 0.0028), (_x, y) => Math.abs(y - 0.045) - 0.0105), ball([0, 0.127, -0.012], [0.0085, 0.005, 0.0085]));
  const P: V3 = [0, 0.031, 0.076], pk = (dy: number) => place(ball([0, dy, 0], [0.083, 0.03, 0.092]), P, [0.34, 0, 0]), peak = both(0.004, cut(0.003, pk(0), pk(-0.0088)), (_x, y, z) => Math.max(0.05 - z, 0.012 - y));
  const hr = aim(hand(1.13, [1.35, 1.35, 1.35, 1.3], [0.15, 0, 1.1], 1.16), wR, [-0.02, -1, 0.3], [1, 0, 0.35], true), hl = aim(hand(1.13, [0.62, 0.66, 0.7, 0.75], [0.95, 0, -0.15], 1.16), wL, [-0.95, 0.12, 0.12], [-0.1, 0.1, -1], false);
  const net: ReturnType<typeof tube>[] = [], fc: V3 = [-0.322, 0.588, 0.12], fr = 0.098, rope: V3[] = [[-0.322, 0.793, 0.115], [-0.322, 0.755, 0.118], [-0.322, 0.703, 0.12]];
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) net.push(tube(Array.from({ length: 13 }, (_, j) => { const t = (j / 12) * Math.PI, a = (i / 7) * 6.283 + s * t * 0.75; return [fc[0] + Math.sin(a) * Math.sin(t) * fr, fc[1] + Math.cos(t) * fr, fc[2] + Math.cos(a) * Math.sin(t) * fr] as V3; }), 0.0037, 0.002));
  net.push(tube(rope, 0.0066), tube([[-0.28, 0.803, 0.09], [-0.322, 0.793, 0.115], [-0.36, 0.803, 0.135]], 0.0066), { f: ball(rope[2], [0.015, 0.012, 0.015]), c: rope[2], r: 0.016 });
  const green = shaded('#456358', '#30493f', '#648176'), hm = layers('#b87c58', ['#ad5a42', near([0, 0, 0], 0.01)]);
  return {
    height: 1.75, glass: { at: fc, r: fr - 0.003 }, bones: { hips: [0, 0.92, 0], spine: [0, 1.02, 0], head: [0, 1.44, 0.01], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: [-0.322, 0.793, 0.115] }, eyes: eyesOf(H, T, 0.0135, '#5c6f68', '#b57b59'),
    parts: [
      { form: blend(0.022, sit(F, H, T), limb([0, 1.36, -0.01], [0, 1.47, 0.012], 0.07, 0.064)), ...X(-0.13, 1.37, -0.12, 0.13, 1.7, 0.19), cell: 0.0018, color: tinted(skin, H, T), kind: 'skin', bind: neckBind(1.38, 1.44) },
      { form: sit(blend(0.012, under, mane(beard, [0.0035, 0.0102, 0.0098, 0.003], 0.009)), H, T), ...X(-0.13, 1.36, 0, 0.13, 1.56, 0.19), cell: 0.0029, color: strands('#8a847c', '#aaa49a', '#cfc9bf', 11), kind: 'hair', bind: 'head' },
      { form: sit(tache, H, T), ...X(-0.08, 1.45, 0.06, 0.08, 1.54, 0.18), cell: 0.0023, color: strands('#98928a', '#b9b3a9', '#d8d2c8', 40), kind: 'hair', bind: 'head' },
      { form: sit(mane(side, [0.0085, 0.0095, 0.003], 0.006), H, T), ...X(-0.13, 1.47, -0.14, 0.13, 1.67, 0.1), cell: 0.0034, color: strands('#7d7770', '#99938a', '#b8b2a8', 11), kind: 'hair', bind: 'head' },
      { form: sit(brow(F, 0.0215, 0.036, 0.0056, 0.0066, 0.002), H, T), ...X(-0.08, 1.55, 0.05, 0.08, 1.62, 0.18), cell: 0.0015, color: '#aaa399', kind: 'hair', bind: 'head' },
      { form: sit(lash(0.0135, 0.78, 0.0012, 0.0005), H, T), ...X(-0.08, 1.52, 0.05, 0.08, 1.59, 0.17), cell: 0.0012, color: '#3d2a22', kind: 'hair', bind: 'head' },
      { form: sit(rumple(cap, 0.0016, 11, 9, 11), H, T), ...X(-0.15, 1.57, -0.16, 0.15, 1.73, 0.17), cell: 0.0033, color: shaded('#33566f', '#264358', '#4b7089'), kind: 'cotton', bind: 'head' },
      { form: sit(peak, H, T), ...X(-0.13, 1.52, 0.05, 0.13, 1.65, 0.26), cell: 0.0024, color: '#2c4b62', kind: 'cotton', bind: 'head' },
      { form: grow(jersey, -0.0028), ...X(-0.18, 0.9, -0.2, 0.18, 1.47, 0.24), cell: 0.0052, color: '#ece6d6', kind: 'cotton', print: 'band', bind: spineBind(0.95, 1.1), uv: round(0, 0, 0.18) },
      { form: only(jersey, -1, -0.158), ...X(-0.39, 0.88, -0.12, -0.148, 1.47, 0.14), cell: 0.0052, color: '#ece6d6', kind: 'cotton', print: 'band', bind: armBind('R', sR, eR), uv: along(sR, eR) }, { form: only(jersey, 0.158, 1), ...X(0.14, 1.04, -0.12, 0.43, 1.47, 0.25), cell: 0.0052, color: '#ece6d6', kind: 'cotton', print: 'band', bind: armBind('L', sL, eL), uv: along(sL, eL) },
      { form: cuff, ...X(-0.36, 0.85, -0.01, -0.23, 0.97, 0.13), cell: 0.0037, color: '#e3dccb', kind: 'cotton', bind: 'foreR' }, { form: cuffL, ...X(0.13, 1.13, 0.12, 0.27, 1.27, 0.26), cell: 0.0037, color: '#e3dccb', kind: 'cotton', bind: 'foreL' },
      { form: ring([0, 1.424, 0.006], 0.074, 0.073, 0.0135), ...X(-0.11, 1.38, -0.1, 0.11, 1.46, 0.12), cell: 0.0037, color: '#ded7c5', kind: 'cotton', bind: neckBind(1.42, 1.52) },
      { form: bib, ...X(-0.26, 0.18, -0.22, 0.26, 1.29, 0.26), cell: 0.006, color: green, kind: 'cotton', bind: spineBind(0.92, 1.1) },
      { form: strap, ...X(-0.16, 1.17, -0.2, 0.16, 1.48, 0.22), cell: 0.0038, color: '#3c574d', kind: 'cotton', bind: 'spine' },
      { form: pair(both(0.003, grow(torso, 0.0235), limb([0.098, 1.232, 0.0], [0.098, 1.232, 0.3], 0.0145))), ...X(-0.13, 1.2, 0.05, 0.13, 1.26, 0.22), cell: 0.0027, color: '#c9a24e', kind: 'metal', bind: 'spine' },
      { form: both(0.005, grow(torso, 0.0195), (x, y, z) => Math.max(box([0, 1.12, 0.2], [0.07, 0.058, 0.2], 0.012)(x, y, z), -(torso(x, y, z) - 0.005))), ...X(-0.09, 1.04, 0.05, 0.09, 1.2, 0.26), cell: 0.0037, color: '#4d6c61', kind: 'cotton', bind: 'spine' },
      ...[false, true].map((m): Part => ({ form: boot(m), ...(m ? X(-0.235, 0, -0.12, -0.03, 0.36, 0.22) : X(0.03, 0, -0.12, 0.235, 0.36, 0.22)), cell: 0.0052, color: '#2d3a35', kind: 'rubber', bind: 'hips' })),
      { form: sole, ...X(-0.235, -0.002, -0.12, 0.235, 0.03, 0.22), cell: 0.0047, color: '#23211e', kind: 'rubber', bind: 'hips' },
      { form: hr, ...X(-0.4, 0.74, 0.0, -0.21, 0.92, 0.2), cell: 0.0028, color: hm, kind: 'skin', bind: 'foreR' }, { form: hl, ...X(-0.04, 1.1, 0.1, 0.21, 1.31, 0.28), cell: 0.0028, color: hm, kind: 'skin', bind: 'foreL' },
      { form: many(0.002, net), ...X(-0.44, 0.47, 0.0, -0.21, 0.83, 0.24), cell: 0.0028, color: '#c2ab78', kind: 'straw', bind: 'prop' },
    ],
  };
}

// ---- Haru ----------------------------------------------------------------------------
export function haru(): Person {
  const H: V3 = [0, 1.262, 0.112], T: V3 = [0.02, -0.12, 0.05], sR: V3 = [-0.142, 1.072, 0.035], eR: V3 = [-0.235, 0.875, 0.035], wR: V3 = [-0.17, 0.79, 0.222], sL: V3 = [0.142, 1.072, 0.035], eL: V3 = [0.235, 0.875, 0.035], wL: V3 = [0.17, 0.79, 0.222];
  const F = face({ jaw: 0.98, wide: 1.03, chin: 0.94, nose: [1.08, 0.9, -0.002], smile: 1, age: 0.75, cheek: 1.22, eye: null }), skin = skinOf('#dcab87', '#d26a54', '#a9544a', { ruddy: 0.75, smile: 1 });
  const torso = blend(0.07, ball([0, 0.945, -0.004], [0.156, 0.165, 0.128]), ball([0, 0.79, 0.0], [0.166, 0.13, 0.14]), pair(limb([0.03, 1.092, 0.025], [0.112, 1.068, 0.03], 0.042, 0.049)), ball([0, 1.0, -0.018], [0.134, 0.1, 0.112]), pair(ball([0.055, 0.945, 0.072], [0.056, 0.052, 0.05])));
  const sleeve = (s: number): Form => { const A = s < 0 ? sR : sL, E = s < 0 ? eR : eL, W = s < 0 ? wR : wL, m: V3 = [E[0] * 0.2 + W[0] * 0.8, E[1] * 0.2 + W[1] * 0.8, E[2] * 0.2 + W[2] * 0.8]; return stack(chain(A, E, m, [0.055, 0.057, 0.04]), E, m, 0.0035, 1.7, s * 5); };
  const blouse = rumple(blend(0.032, torso, sleeve(-1), sleeve(1)), 0.0045, 5, 6, 5, 2);
  const cuffAt = (W: V3, E: V3) => aim(ring([0, 0, 0], 0.036, 0.036, 0.0072), [E[0] * 0.17 + W[0] * 0.83, E[1] * 0.17 + W[1] * 0.83, E[2] * 0.17 + W[2] * 0.83], [W[0] - E[0], W[1] - E[1], W[2] - E[2]], [0, 1, 0]);
  const flare = (x: number, y: number, z: number) => { const t = clamp((0.88 - y) / 0.42, 0, 1), a = Math.atan2(x, z + 0.005); return Math.hypot(x / 1.08, (z + 0.005) / 0.95) - (0.166 + t * 0.05 + Math.sin(a * 7 + noise(x * 4, y * 2, z * 4) * 1.6) * 0.0095 * t); };
  const skirt: Form = (x, y, z) => Math.max((Math.abs(flare(x, y, z) + 0.004) - 0.0062) * 0.88, 0.47 - y + Math.cos(x * 9) * 0.004, y - 0.872, -z - 0.035 + Math.abs(x) * 0.12);
  const bib: Form = both(0.006, both(0.003, grow(torso, 0.0135), (x, y, z) => -grow(torso, 0.001)(x, y, z)), (x, y, z) => Math.max(y - 1.02 + Math.abs(x) * 0.08, 0.85 - y, Math.abs(x) - 0.092 - Math.max(0, 0.95 - y) * 0.9, -z));
  const strap: Form = both(0.004, grow(torso, 0.0135), (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.074 + (z < 0 ? smoothstep(1.1, 0.88, y) * 0.07 : 0)) - 0.0145, 0.99 - (z < 0 ? 0.12 : 0) - y, -(torso(x, y, z) + 0.003))), sash: Form = both(0.004, grow(torso, 0.019), (x, y, z) => Math.max(Math.abs(y - 0.868) - 0.0145, -(torso(x, y, z) + 0.002)));
  const bow = blend(0.006, ball([0, 0.868, -0.153], [0.016, 0.014, 0.012]), pair(place(ball([0, 0, 0], [0.042, 0.022, 0.01]), [0.045, 0.876, -0.157], [0, 0, 0.32])), pair(limb([0.008, 0.86, -0.155], [0.032, 0.735, -0.185], 0.007, 0.013)));
  const legs = blend(0.045, pair(limb([0.076, 0.7, -0.005], [0.083, 0.4, 0.01], 0.09, 0.07)), pair(limb([0.083, 0.4, 0.01], [0.084, 0.12, -0.008], 0.07, 0.056)), ball([0, 0.73, -0.004], [0.148, 0.1, 0.126])), trousers = rumple(both(0.004, legs, above(0.092)), 0.005, 6, 9, 6, 3), hem = pair(both(0.004, limb([0.0835, 0.3, 0.004], [0.084, 0.05, -0.012], 0.066, 0.061), (_x, y) => Math.abs(y - 0.106) - 0.015));
  const shoe = pair(blend(0.024, limb([0.084, 0.05, -0.036], [0.092, 0.042, 0.075], 0.037, 0.037), ball([0.093, 0.041, 0.088], [0.041, 0.034, 0.05]), limb([0.084, 0.1, -0.02], [0.084, 0.06, -0.02], 0.036, 0.036))), upper = seam(cut(0.004, both(0.004, shoe, above(0.018)), pair(limb([0.084, 0.13, 0.002], [0.086, 0.078, 0.002], 0.032, 0.03))), (_x, y, z) => (z > 0.02 ? z - 0.052 - y * 0.2 : 1)), sole = pair(both(0.004, blend(0.012, limb([0.084, 0.012, -0.036], [0.093, 0.012, 0.09], 0.04, 0.0445)), box([0.09, 0.0115, 0.03], [0.09, 0.0115, 0.2], 0.004)));
  const hair: V3[][] = [], bun: V3[][] = [];
  // Combed back from the forehead and temples, up into the knot
  const RH = rng(21);
  for (let i = 0; i < 46; i++) { const a = -Math.PI + (i / 46) * 6.283 + (RH() - 0.5) * 0.07, f = Math.cos(a), s = Math.sin(a), j = RH() * 0.003, low = lerp(-0.048, 0.074, smoothstep(-0.55, 0.75, f)) + (s > 0 ? 0 : -0.002); hair.push([[s * 0.071, low - 0.002, -0.012 + f * 0.083], [s * (0.0815 + j), low + (0.1 - low) * 0.28, -0.016 + f * (0.093 + j)], [s * (0.076 + j), 0.082 + j, -0.026 + f * 0.075], [s * 0.045, 0.108 + j, -0.052 + f * 0.036], [s * 0.014, 0.112, -0.074 + f * 0.012]]); }
  for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.283; bun.push(Array.from({ length: 5 }, (_, j) => { const t = (j / 4) * 2.8 + 0.15, a = p + t * 0.8; return [Math.sin(a) * Math.sin(t) * 0.036, 0.128 + Math.cos(t) * 0.029, -0.084 + Math.cos(a) * Math.sin(t) * 0.036] as V3; })); }
  const scalp = both(0.008, ball([0, 0.036, -0.018], [0.0835, 0.0925, 0.0995]), (_x, y, z) => Math.max(z - 0.024 - Math.max(0, y - 0.04) * 0.75, -0.05 - y + Math.max(0, z + 0.02) * 1.6)), wisp = pair(blend(0.003, tube(curve([[0.077, 0.032, 0.022], [0.0815, 0.004, 0.027], [0.0785, -0.022, 0.026]], 6), [0.0042, 0.0044, 0.004, 0.0034, 0.0026, 0.0018, 0.0008]).f));
  const bc: V3 = [0, 0.8, 0.27], basket: Form = (x, y, z) => { const A = x / 1.22, Z = z - bc[2], a = Math.atan2(A, Z), r = Math.hypot(A, Z), t = (y - 0.705) / 0.15, R0 = 0.108 + t * 0.018, bandN = Math.floor(y / 0.0145), weave = Math.cos(a * 18 + (bandN % 2) * Math.PI) * 0.0036 - Math.cos(((y / 0.0145) % 1) * 6.283) * 0.002; return Math.max((Math.abs(r - R0) - 0.004 - weave) * 0.72, 0.703 - y, y - 0.855); };
  const rim = place(ring([0, 0, 0], 0.155, 0.126, 0.0095), [0, 0.857, bc[2]]), base = both(0.003, ball([0, 0.71, bc[2]], [0.135, 0.03, 0.112]), below(0.713)), R = rng(9), fruit: { f: Form; c: V3; r: number }[] = [], leaves: { f: Form; c: V3; r: number }[] = [];
  [[0, 0.885, 0.0], [0.066, 0.872, 0.035], [-0.064, 0.873, 0.03], [0.055, 0.87, -0.04], [-0.058, 0.868, -0.042], [0.0, 0.865, 0.072], [0.0, 0.862, -0.075], [0.107, 0.856, 0.0], [-0.107, 0.856, -0.006], [0.02, 0.937, 0.022], [-0.034, 0.929, -0.02]].forEach(([x, y, z], i) => { const c: V3 = [x, y, bc[2] + z], r = 0.0352 + (i % 3) * 0.0017; fruit.push({ f: place(cut(0.006, ball([0, 0, 0], [r, r * 0.86, r]), ball([0, r * 0.94, 0], r * 0.2)), c, [R() * 0.8 - 0.4, 0, R() * 0.8 - 0.4]), c, r }); if (i === 0 || i > 8 || i === 5) { const q: V3 = [x + 0.017, y + r * 0.95, bc[2] + z + 0.008]; leaves.push(tube([[x, y + r * 0.7, bc[2] + z], [x + 0.004, y + r, bc[2] + z]], 0.0026), { f: place(ball([0, 0, 0], [0.022, 0.003, 0.0105]), q, [0.3, i, 0.25]), c: q, r: 0.023 }); } });
  const hr = aim(hand(0.96, [0.5, 0.5, 0.52, 0.55], [0.5, 0, 0.5], 1.06), wR, [0.12, -0.3, 0.42], [0.85, 0.5, 0.1], true), hl = aim(hand(0.96, [0.5, 0.5, 0.52, 0.55], [0.5, 0, 0.5], 1.06), wL, [-0.12, -0.3, 0.42], [-0.85, 0.5, 0.1], false), fore = pair(limb([0.195, 0.823, 0.15], wL, 0.026, 0.0225));
  const collar = cut(0.004, both(0.004, limb([0, 1.06, 0.02], [0, 1.16, 0.058], 0.079, 0.064), (_x, y, z) => Math.max(1.092 - y - z * 0.22, y - 1.128 + z * 0.3)), limb([0, 1.03, 0.012], [0, 1.2, 0.07], 0.066, 0.056));
  const check = '#a690b6', cream = shaded('#efe6d1', '#d5c8ac', '#f7f1e2'), hm = '#d9a581';
  return {
    height: 1.46, bones: { hips: [0, 0.74, 0], spine: [0, 0.82, 0], head: [0, 1.15, 0.055], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: bc },
    parts: [
      { form: blend(0.02, sit(F, H, T), limb([0, 1.06, 0.03], [0, 1.18, 0.078], 0.052, 0.049)), ...X(-0.13, 1.08, -0.04, 0.13, 1.41, 0.26), cell: 0.0018, color: tinted(skin, H, T), kind: 'skin', bind: neckBind(1.1, 1.16) },
      { form: sit(blend(0.008, scalp, mane(hair, [0.0062, 0.0088, 0.0092, 0.009, 0.007], 0.0065), wisp), H, T), ...X(-0.14, 1.17, -0.05, 0.14, 1.43, 0.24), cell: 0.0031, color: strands('#bdb7af', '#dcd7cf', '#f1ede6', 9), kind: 'hair', bind: 'head' },
      { form: sit(blend(0.006, mane(bun, [0.004, 0.0115, 0.0125, 0.0115, 0.004], 0.005), ball([0, 0.126, -0.084], [0.036, 0.029, 0.036])), H, T), ...X(-0.08, 1.33, -0.07, 0.08, 1.48, 0.1), cell: 0.0029, color: strands('#bdb7af', '#dcd7cf', '#f1ede6', 20), kind: 'hair', bind: 'head' },
      { form: sit(mouth(F, 1), H, T), ...X(-0.05, 1.16, 0.14, 0.05, 1.23, 0.25), cell: 0.001, color: '#8c4a3e', kind: 'skin', bind: 'head' },
      { form: sit(brow(F, 0.025, 0.03, 0.0036, 0.0055), H, T), ...X(-0.09, 1.26, 0.14, 0.09, 1.32, 0.25), cell: 0.0014, color: '#bfb8af', kind: 'hair', bind: 'head' },
      { form: sit(pair(tube(steady(onto(F, SHUT, 0.0006)), [0.0006, 0.0011, 0.0015, 0.0018, 0.0019, 0.0019, 0.0019, 0.0019, 0.0018, 0.0017, 0.0015, 0.0011, 0.0006], 0.0005).f), H, T), ...X(-0.09, 1.21, 0.14, 0.09, 1.3, 0.25), cell: 0.0012, color: '#3f2a23', kind: 'hair', bind: 'head' },
      { form: collar, ...X(-0.1, 1.04, -0.08, 0.1, 1.16, 0.14), cell: 0.0034, color: check, kind: 'cotton', print: 'check', bind: 'spine', uv: round(0, 0.02, 0.07) },
      { form: grow(blouse, -0.0028), ...X(-0.15, 0.7, -0.18, 0.15, 1.15, 0.18), cell: 0.005, color: check, kind: 'cotton', print: 'check', bind: spineBind(0.76, 0.9), uv: round(0, 0, 0.15) },
      { form: only(blouse, -1, -0.122), ...X(-0.33, 0.7, -0.18, -0.112, 1.15, 0.24), cell: 0.005, color: check, kind: 'cotton', print: 'check', bind: armBind('R', sR, eR), uv: along(sR, eR) }, { form: only(blouse, 0.122, 1), ...X(0.112, 0.7, -0.18, 0.33, 1.15, 0.24), cell: 0.005, color: check, kind: 'cotton', print: 'check', bind: armBind('L', sL, eL), uv: along(sL, eL) },
      { form: cuffAt(wR, eR), ...X(-0.25, 0.74, 0.12, -0.12, 0.87, 0.26), cell: 0.003, color: '#9580a6', kind: 'cotton', bind: 'foreR' }, { form: cuffAt(wL, eL), ...X(0.12, 0.74, 0.12, 0.25, 0.87, 0.26), cell: 0.003, color: '#9580a6', kind: 'cotton', bind: 'foreL' },
      { form: skirt, ...X(-0.26, 0.45, -0.08, 0.26, 0.89, 0.26), cell: 0.0046, color: cream, kind: 'cotton', bind: spineBind(0.76, 0.96) }, { form: rumple(bib, 0.003, 6, 6, 6, 5), ...X(-0.17, 0.84, 0, 0.17, 1.04, 0.2), cell: 0.0042, color: cream, kind: 'cotton', bind: spineBind(0.76, 0.96) },
      { form: strap, ...X(-0.16, 0.85, -0.18, 0.16, 1.15, 0.18), cell: 0.0035, color: '#e6dcc4', kind: 'cotton', bind: 'spine' }, { form: sash, ...X(-0.2, 0.84, -0.18, 0.2, 0.9, 0.19), cell: 0.0038, color: '#d8ccb1', kind: 'cotton', bind: spineBind(0.76, 0.96) }, { form: bow, ...X(-0.1, 0.71, -0.22, 0.1, 0.92, -0.12), cell: 0.0036, color: '#e6dcc4', kind: 'cotton', bind: spineBind(0.76, 0.96) },
      { form: both(0.004, (x, y, z) => (Math.abs(flare(x, y, z) - 0.0025) - 0.0048) * 0.88, box([0.0, 0.715, 0.2], [0.072, 0.052, 0.14], 0.012)), ...X(-0.09, 0.65, 0.06, 0.09, 0.78, 0.26), cell: 0.0036, color: '#f4eddb', kind: 'cotton', bind: 'hips' },
      { form: trousers, ...X(-0.19, 0.08, -0.16, 0.19, 0.84, 0.15), cell: 0.0055, color: shaded('#6d5e51', '#54473d', '#85766a'), kind: 'cotton', bind: 'hips' }, { form: hem, ...X(-0.16, 0.08, -0.08, 0.16, 0.13, 0.07), cell: 0.0038, color: '#5e5046', kind: 'cotton', bind: 'hips' },
      { form: upper, ...X(-0.15, 0.012, -0.09, 0.15, 0.11, 0.15), cell: 0.0034, color: '#69493b', kind: 'leather', bind: 'hips' }, { form: sole, ...X(-0.15, -0.002, -0.1, 0.15, 0.03, 0.15), cell: 0.0036, color: '#e6ddca', kind: 'rubber', bind: 'hips' },
      { form: blend(0.008, hr, fore), ...X(-0.26, 0.66, 0.14, -0.05, 0.86, 0.4), cell: 0.0027, color: hm, kind: 'skin', bind: 'foreR' }, { form: blend(0.008, hl, fore), ...X(0.05, 0.66, 0.14, 0.26, 0.86, 0.4), cell: 0.0027, color: hm, kind: 'skin', bind: 'foreL' },
      { form: blend(0.004, basket, rim, base), ...X(-0.19, 0.69, 0.12, 0.19, 0.88, 0.42), cell: 0.0032, color: '#c09a5c', kind: 'straw', bind: 'prop' },
      { form: many(0.001, fruit), ...X(-0.16, 0.8, 0.13, 0.16, 0.99, 0.41), cell: 0.0036, color: layers('#ec8a22', ['#f4ae3c', (x, y, z) => noise(x * 14, y * 14, z * 14) * 0.6]), kind: 'fruit', bind: 'prop' }, { form: many(0.001, leaves), ...X(-0.08, 0.9, 0.2, 0.09, 1.0, 0.38), cell: 0.002, color: '#4d7a3d', kind: 'leather', bind: 'prop' },
    ],
  };
}

// ---- Mika ----------------------------------------------------------------------------
export function mika(): Person {
  const H: V3 = [0.004, 1.505, 0.03], T: V3 = [0.02, 0.14, -0.07], sR: V3 = [-0.142, 1.305, 0], eR: V3 = [-0.232, 1.085, 0.035], wR: V3 = [-0.178, 1.24, 0.21], sL: V3 = [0.142, 1.311, 0], eL: V3 = [0.24, 1.082, -0.02], wL: V3 = [0.17, 0.975, 0.155];
  const F = face({ jaw: 0.86, wide: 0.985, chin: 0.94, nose: [0.86, 0.88, -0.002], smile: 0.55, age: 0, cheek: 1.04, eye: { open: 0.92, r: 0.0158 } }), skin = skinOf('#edbd9b', '#dd7560', '#c0605a', { ruddy: 0.25, freckles: 0.75, smile: 0.55 });
  const torso = blend(0.06, ball([0, 1.18, -0.005], [0.138, 0.165, 0.098]), ball([0.006, 1.02, 0], [0.12, 0.13, 0.095]), pair(limb([0.03, 1.338, -0.01], [0.118, 1.308, -0.003], 0.034, 0.042)), pair(ball([0.058, 1.195, 0.058], [0.052, 0.052, 0.042])));
  const cutAt = (A: V3, E: V3, t: number): Form => { const l = Math.hypot(E[0] - A[0], E[1] - A[1], E[2] - A[2]), d = [0, 1, 2].map((i) => (E[i] - A[i]) / l); return (x, y, z) => (x - A[0]) * d[0] + (y - A[1]) * d[1] + (z - A[2]) * d[2] - t; };
  const half = (A: V3, E: V3, side: number): Form => both(0.005, limb(A, [A[0] + (E[0] - A[0]) * 0.9, A[1] + (E[1] - A[1]) * 0.9, A[2] + (E[2] - A[2]) * 0.9], 0.05, 0.063), (x, y, z) => (x * side > 0 ? cutAt(A, E, 0.148)(x, y, z) : -1));
  const tee = rumple(blend(0.03, torso, half(sR, eR, -1), half(sL, eL, 1)), 0.0038, 6, 7, 6, 1), P = (A: V3, E: V3): V3 => { const l = Math.hypot(E[0] - A[0], E[1] - A[1], E[2] - A[2]); return [0, 1, 2].map((i) => A[i] + ((E[i] - A[i]) * 0.146) / l) as unknown as V3; };
  const roll = (A: V3, E: V3) => aim(blend(0.004, ring([0, 0.006, 0], 0.0535, 0.0535, 0.0085), ring([0, -0.006, 0], 0.054, 0.054, 0.0085)), P(A, E), [E[0] - A[0], E[1] - A[1], E[2] - A[2]], [0, 0, 1]);
  const armOf = (A: V3, E: V3, W: V3): Form => blend(0.02, limb(A, E, 0.042, 0.0315), limb(E, [E[0] * 0.65 + W[0] * 0.35, E[1] * 0.65 + W[1] * 0.35, E[2] * 0.65 + W[2] * 0.35], 0.0315, 0.0325), limb([E[0] * 0.65 + W[0] * 0.35, E[1] * 0.65 + W[1] * 0.35, E[2] * 0.65 + W[2] * 0.35], W, 0.0325, 0.0208));
  // Work overalls: loose in the leg, turned up twice at the ankle
  const leg = (s: number, kx: number, kz: number, fx: number, fz: number): Form => stack(both(0.004, blend(0.04, limb([s * 0.072, 0.87, -0.004], [kx, 0.5, kz], 0.1, 0.081), limb([kx, 0.5, kz], [fx, 0.12, fz], 0.081, 0.073)), above(0.135)), [kx, 0.5, 0], [fx, 0.13, 0], 0.0035, 1.6, s);
  const legs = blend(0.04, leg(1, 0.094, 0.018, 0.096, -0.012), leg(-1, -0.096, 0.036, -0.13, 0.04), ball([0, 0.9, -0.006], [0.138, 0.115, 0.112])), turn = (x: number, z: number) => blend(0.003, both(0.004, limb([x, 0.3, z], [x, 0.05, z], 0.083, 0.083), (_x, y) => Math.abs(y - 0.152) - 0.024));
  const bibTop: Form = (x, y, z) => { const A = Math.abs(x), top = z > 0 ? 1.215 - Math.max(0, A - 0.084) * 3.2 : 1.03 + Math.max(0, 0.08 - A) * 1.2; return (y - top) * 0.45; };
  const over = seam(seam(rumple(blend(0.03, both(0.007, grow(blend(0.05, torso, ball([0, 1.0, 0], [0.128, 0.13, 0.106])), 0.012), bibTop), legs), 0.0055, 5, 7, 5, 3), (x, y, z) => (z > 0 && y > 0.78 && y < 1.0 ? x : 1)), (_x, y, z) => (z > -1 ? y - 1.0 : 1), 0.003, 0.0018);
  const strap: Form = both(0.005, grow(torso, 0.015), (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.077 + (z < 0 ? smoothstep(1.32, 1.05, y) * 0.055 : 0)) - 0.0155, 1.15 - (z < 0 ? 0.12 : 0) - y, -(torso(x, y, z) + 0.004)));
  const shoe = (s: number): { up: Form; so: Form; lace: Form } => { const up = blend(0.024, limb([0, 0.13, -0.012], [0, 0.07, -0.014], 0.04, 0.038), limb([0, 0.05, -0.022], [s * 0.006, 0.044, 0.095], 0.038, 0.037), ball([s * 0.006, 0.042, 0.105], [0.041, 0.034, 0.05])); return { up: cut(0.004, both(0.004, up, above(0.02)), limb([0, 0.2, -0.012], [0, 0.12, -0.012], 0.034, 0.03)), so: both(0.004, blend(0.01, limb([0, 0.02, -0.026], [s * 0.006, 0.02, 0.107], 0.0445, 0.047)), box([0, 0.0155, 0.04], [0.09, 0.0155, 0.2], 0.005)), lace: many(0.001, [0, 1, 2].map((i) => tube(onto(up, [[-0.02, 0.09 - i * 0.008, 0.038 + i * 0.018], [0, 0.1 - i * 0.008, 0.038 + i * 0.018], [0.02, 0.09 - i * 0.008, 0.038 + i * 0.018]], 0.001), 0.0038))) }; };
  const put = (k: 'up' | 'so' | 'lace') => blend(0.0005, place(shoe(1)[k], [0.097, 0, -0.008], [0, 0.2, 0]), place(shoe(-1)[k], [-0.133, 0, 0.044], [0, -0.35, 0]));
  // A bob in broad locks, a fringe swept to one side, and the band that keeps it off the paint
  const R = rng(12), hair: V3[][] = [], fringe: V3[][] = [];
  for (let i = 0; i < 40; i++) { const a = 0.93 + (i / 39) * (6.283 - 1.86), s = Math.sin(a), f = Math.cos(a), j = R(), len = -0.083 - j * 0.012 - (f > 0.2 ? 0.006 : 0); hair.push([[s * 0.02 - 0.006, 0.124, -0.016 + f * 0.016], [s * 0.055, 0.109, -0.016 + f * 0.06], [s * 0.081, 0.062, -0.012 + f * 0.093], [s * (0.0875 + j * 0.003), -0.004, -0.01 + f * 0.099], [s * (0.0885 + j * 0.003), len * 0.72, -0.008 + f * 0.097], [s * 0.074, len, -0.004 + f * 0.08]]); }
  for (let i = 0; i < 13; i++) { const t = i / 12, x = -0.062 + t * 0.124, d = Math.abs(x + 0.02); fringe.push([[-0.012 + x * 0.25, 0.121, 0.008], [x * 0.75, 0.103, 0.058 - x * x * 3], [x * 1.05 + 0.004, 0.066, 0.0935 - x * x * 7], [x * 1.12 + 0.011, 0.034 - d * 0.14 + ((i * 5) % 3) * 0.0025, 0.0985 - x * x * 8.5]]); }
  const under = both(0.012, ball([0, 0.034, -0.016], [0.0855, 0.09, 0.102]), (_x, y, z) => Math.max(z - 0.034 - Math.max(0, y - 0.05) * 0.9, -0.066 - y)), band: Form = both(0.003, both(0.002, ball([0, 0.036, -0.012], [0.107, 0.1055, 0.128]), (x, y, z) => -ball([0, 0.036, -0.012], [0.09, 0.0915, 0.113])(x, y, z)), (_x, y, z) => Math.abs(y - 0.073 - (z + 0.012) * 0.06) - 0.0098);
  const brush = (() => { const a: V3 = [-0.12, 1.282, 0.34], b: V3 = [-0.036, 1.4, 0.33], m = (t: number): V3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as unknown as V3; return { stick: tube([m(-0.55), m(0.2), m(0.75)], [0.0034, 0.0064, 0.005]).f, band: limb(m(0.74), m(0.9), 0.006, 0.0066), tip: tube([m(0.9), m(1.02), m(1.18)], [0.007, 0.0088, 0.0014]).f }; })();
  const pc: V3 = [0.175, 0.957, 0.285], pt2: V3 = [0.95, 0.15, -0.12], board = place(cut(0.002, both(0.003, blend(0.02, ball([0, 0, 0], [0.135, 0.5, 0.098]), ball([0.08, 0, 0.03], [0.07, 0.5, 0.07])), box([0, 0, 0], [0.3, 0.005, 0.3], 0.002)), limb([-0.055, -0.05, -0.05], [-0.055, 0.05, -0.05], 0.015)), pc, pt2);
  const blobs = ['#c8402f', '#e9b22f', '#f0ebdc', '#2f6fa8', '#3d7d5a', '#d9785b'].map((c, i) => { const a = 0.2 + i * 0.62; return { c, f: place(ball([Math.cos(a) * 0.092 + 0.012, 0.005, Math.sin(a) * 0.062 + 0.012], [0.0175, 0.008, 0.015]), pc, pt2) }; });
  const hr = aim(hand(0.98, [0.55, 0.85, 1.05, 1.15], [0.35, 0, 0.75], 0.95), wR, [0.32, 0.32, 0.86], [0.75, -0.55, 0.1], true), hl = aim(hand(0.98, [0.55, 0.58, 0.6, 0.62], [0.35, 0, 0.6], 0.95), wL, [-0.05, -0.42, 0.75], [-0.35, 0.75, 0.5], false);
  const denim = shaded('#54708f', '#3f597a', '#7690ab'), bare = '#e9b793';
  return {
    height: 1.655, bones: { hips: [0, 0.9, 0], spine: [0, 1.0, 0], head: [0, 1.39, 0.005], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: wR }, eyes: eyesOf(H, T, 0.0158, '#55794f', '#e3ab88'),
    parts: [
      { form: blend(0.02, sit(F, H, T), limb([0, 1.31, -0.005], [0.002, 1.42, 0.008], 0.05, 0.047)), ...X(-0.13, 1.33, -0.1, 0.13, 1.64, 0.18), cell: 0.0018, color: tinted(skin, H, T), kind: 'skin', bind: neckBind(1.36, 1.42) },
      { form: sit(blend(0.008, mane(hair, [0.008, 0.0108, 0.0112, 0.0115, 0.0102, 0.004], 0.006), mane(fringe, [0.008, 0.0102, 0.0088, 0.0038], 0.006), under), H, T), ...X(-0.16, 1.36, -0.15, 0.16, 1.68, 0.18), cell: 0.0027, color: strands('#6d3522', '#94492f', '#c27248', 9), kind: 'hair', bind: 'head' },
      { form: sit(band, H, T), ...X(-0.14, 1.53, -0.15, 0.14, 1.63, 0.17), cell: 0.0031, color: '#4f86a0', kind: 'cotton', bind: 'head' },
      { form: sit(mouth(F, 0.55), H, T), ...X(-0.05, 1.4, 0.08, 0.05, 1.47, 0.18), cell: 0.001, color: '#9c4a42', kind: 'skin', bind: 'head' },
      { form: sit(brow(F, 0.0262, 0.0305, 0.0033, 0.0052), H, T), ...X(-0.09, 1.5, 0.05, 0.09, 1.57, 0.17), cell: 0.0013, color: '#7d3e28', kind: 'hair', bind: 'head' },
      { form: sit(lash(0.0158, 0.92, 0.00165, 0.0032), H, T), ...X(-0.09, 1.47, 0.05, 0.09, 1.55, 0.17), cell: 0.0012, color: '#2a1712', kind: 'hair', bind: 'head' },
      { form: tee, ...X(-0.15, 0.96, -0.13, 0.13, 1.39, 0.15), cell: 0.0048, color: shaded('#f1eada', '#d9cfb9', '#faf6ea'), kind: 'cotton', bind: spineBind(0.93, 1.08) }, { form: tee, ...X(-0.29, 1.1, -0.1, -0.136, 1.39, 0.1), cell: 0.0045, color: '#f1eada', kind: 'cotton', bind: armBind('R', sR, eR) }, { form: tee, ...X(0.116, 1.1, -0.1, 0.29, 1.39, 0.1), cell: 0.0045, color: '#f1eada', kind: 'cotton', bind: armBind('L', sL, eL) },
      { form: roll(sR, eR), ...X(-0.29, 1.08, -0.07, -0.12, 1.24, 0.1), cell: 0.0036, color: '#e6dec9', kind: 'cotton', bind: 'armR' }, { form: roll(sL, eL), ...X(0.12, 1.08, -0.09, 0.29, 1.25, 0.08), cell: 0.0036, color: '#e6dec9', kind: 'cotton', bind: 'armL' },
      { form: tube(onto(torso, Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 6.283; return [Math.sin(a) * 0.066, 1.352 - (Math.cos(a) * 0.5 + 0.5) * 0.022, 0.004 + Math.cos(a) * 0.066] as V3; }), 0.002), 0.0062, 0.002).f, ...X(-0.09, 1.29, -0.09, 0.09, 1.4, 0.1), cell: 0.003, color: '#e6dec9', kind: 'cotton', bind: 'spine' },
      { form: over, ...X(-0.25, 0.12, -0.17, 0.22, 1.24, 0.17), cell: 0.0057, color: denim, kind: 'cotton', bind: spineBind(0.9, 1.08) }, { form: blend(0.002, turn(0.096, -0.012), turn(-0.13, 0.04)), ...X(-0.23, 0.12, -0.11, 0.2, 0.185, 0.14), cell: 0.0042, color: '#8fa6bb', kind: 'cotton', bind: 'hips' },
      { form: strap, ...X(-0.13, 1.02, -0.15, 0.13, 1.4, 0.16), cell: 0.0035, color: '#4a6584', kind: 'cotton', bind: 'spine' },
      { form: pair(both(0.003, grow(torso, 0.0215), limb([0.077, 1.186, 0], [0.077, 1.186, 0.3], 0.0125))), ...X(-0.1, 1.16, 0.04, 0.1, 1.21, 0.17), cell: 0.0026, color: '#d3a24a', kind: 'metal', bind: 'spine' },
      { form: both(0.005, grow(torso, 0.0178), (x, y, z) => Math.max(box([0, 1.105, 0.2], [0.052, 0.042, 0.2], 0.01)(x, y, z), -(torso(x, y, z) - 0.004))), ...X(-0.07, 1.05, 0.04, 0.07, 1.16, 0.18), cell: 0.0035, color: '#5f7c9b', kind: 'cotton', print: 'splash', bind: 'spine' },
      { form: put('up'), ...X(-0.22, 0.015, -0.09, 0.18, 0.17, 0.2), cell: 0.0037, color: '#df6a48', kind: 'cotton', bind: 'hips' }, { form: put('so'), ...X(-0.23, -0.002, -0.1, 0.19, 0.034, 0.21), cell: 0.004, color: '#f1ead9', kind: 'rubber', bind: 'hips' }, { form: put('lace'), ...X(-0.22, 0.05, 0, 0.18, 0.13, 0.15), cell: 0.0026, color: '#f1ead9', kind: 'cotton', bind: 'hips' },
      { form: both(0.003, armOf(sR, eR, wR), (x, y, z) => -cutAt(sR, eR, 0.11)(x, y, z) - (z > 0.07 ? 1 : 0)), ...X(-0.29, 1.03, -0.03, -0.13, 1.27, 0.2), cell: 0.0034, color: bare, kind: 'skin', bind: armBind('R', sR, eR) }, { form: both(0.003, armOf(sL, eL, wL), (x, y, z) => -cutAt(sL, eL, 0.11)(x, y, z)), ...X(0.13, 0.94, -0.07, 0.29, 1.24, 0.16), cell: 0.0034, color: bare, kind: 'skin', bind: armBind('L', sL, eL) },
      { form: blend(0.01, hr, limb([-0.196, 1.188, 0.151], wR, 0.0268, 0.0208)), ...X(-0.26, 1.16, 0.12, -0.03, 1.4, 0.41), cell: 0.0027, color: bare, kind: 'skin', bind: 'foreR' }, { form: blend(0.01, hl, limb([0.194, 1.012, 0.095], wL, 0.0268, 0.0208)), ...X(0.03, 0.84, 0.07, 0.25, 1.06, 0.36), cell: 0.0027, color: bare, kind: 'skin', bind: 'foreL' },
      { form: brush.stick, ...X(-0.21, 1.19, 0.3, 0.0, 1.43, 0.38), cell: 0.0024, color: '#c06a3a', kind: 'leather', bind: 'foreR' }, { form: brush.band, ...X(-0.1, 1.34, 0.3, 0, 1.42, 0.36), cell: 0.0022, color: '#c9c4b8', kind: 'metal', bind: 'foreR' }, { form: brush.tip, ...X(-0.08, 1.36, 0.3, 0.02, 1.46, 0.36), cell: 0.0022, color: '#2f6fa8', kind: 'leather', bind: 'foreR' },
      { form: board, ...X(0.0, 0.78, 0.13, 0.36, 1.1, 0.4), cell: 0.0034, color: '#b98550', kind: 'leather', bind: 'foreL' }, ...blobs.map((b): Part => ({ form: b.f, ...X(0.0, 0.78, 0.13, 0.36, 1.1, 0.4), cell: 0.0028, color: b.c, kind: 'fruit', bind: 'foreL' })),
    ],
  };
}
