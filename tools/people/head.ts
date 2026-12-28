import { EYE, FACE, FACE_SIZE, mouthUp, only, visage, type Look, type Stuff } from '../../src/player/rig';
import type { Orb, Part, Pieces, Stroke } from './kinds';
import { ball, blend, both, clamp, crease, curve, cut, grow, layers, lerp, limb, many, near, noise, onto, pair, place, rng, rumple, smoothstep, tube, type Form, type Paint, type V3 } from './shapes';

/** Everything here is drawn in face space, with the origin between the eyes, and moved into place at the end. */
const S = FACE_SIZE, [HX, HY, HZ] = FACE;
const sit = (f: Form): Form => (x, y, z) => f((x - HX) / S, (y - HY) / S, (z - HZ) / S) * S;
const paintAt = (p: Paint): Paint => (typeof p === 'string' ? p : (x, y, z) => p((x - HX) / S, (y - HY) / S, (z - HZ) / S));
export const lift = ([x, y, z]: V3): V3 => [HX + x * S, HY + y * S, HZ + z * S];

interface Face { jaw: number; wide: number; chin: number; nose: V3; smile: number; age: number; cheek: number; open: number; r: number; young: boolean; /** How much higher than usual the mouth sits. */ my: number }
const LR = 0.0195;
/** The gap between the lids is where two big circles overlap. */
const lens = (r: number, open: number): Form => { const [ex, ey, ez] = EYE, h = LR - open * r * 0.66; return both(0.0016, ball([ex + 0.0005, ey - h, ez + 0.011], [LR * 1.1, LR, 0.03]), ball([ex - 0.0004, ey + h, ez + 0.011], [LR * 1.1, LR, 0.03])); };
const SHUT: V3[] = curve([[0.0165, -0.006, 0.08], [0.0245, 0.0012, 0.084], [0.0335, 0.003, 0.083], [0.0415, -0.001, 0.0775], [0.0485, -0.0085, 0.069]], 14);

/** Half the width of the mouth, and how far its corners lift. */
const mouthOf = (f: Face) => [(f.young ? 0.0192 : 0.0185) + f.smile * 0.0065, (f.young ? 0.0002 : 0.001) + f.smile * 0.0078];
/** Where the lips meet, found by looking straight at the face, so it lies exactly on it. */
const parting = (d: Form, f: Face, n: number): V3[] => { const [w, up] = mouthOf(f); return Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n, x = u * w, y = f.my - 0.0622 + up * u * u; let a = 0.03, b = 0.115; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (d(x, y, m) < 0) a = m; else b = m; }
  return [x, y, a] as V3;
}); };
/** Clean planes and simple shapes: brow, cheeks, nose, one line for the mouth, and no fuss. */
function visageForm(f: Face): Form {
  const [nw, nl, nh] = f.nose, s = f.smile, a = f.age, W = f.wide, shut = f.open === 0;
  let d: Form;
  if (f.young) {
    // One smooth egg from temple to chin: full low cheeks, no brow ridge, no cheekbones, a small soft nose
    d = blend(0.045, ball([0, 0.036, -0.014], [0.0765 * W, 0.083, 0.094]), ball([0, -0.022, 0.0155], [0.063 * W, 0.066, 0.065]));
    d = blend(0.026, d, pair(limb([0.0545 * f.jaw, -0.042, -0.002], [0.0165 * f.jaw, -0.089 * f.chin, 0.0535], 0.0145, 0.0145)), ball([0, -0.0895 * f.chin, 0.0605], [0.0175 * f.jaw, 0.0135, 0.0145]), ball([0, -0.066, 0.044], [0.034, 0.03, 0.032]));
    d = blend(0.03, d, pair(ball([0.03, -0.034, 0.0505], [0.0225 * f.cheek, 0.0225, 0.0205])), ball([0, -0.0585, 0.0625], [0.024, 0.02, 0.0205]));
    d = cut(0.026, d, pair(ball([EYE[0], -0.001, 0.0995], [0.0195, 0.0125, 0.0125])));
    d = blend(0.0115, d, limb([0, 0.01, 0.0775], [0, -0.0225 * nl, 0.0925 + nh], 0.0038, 0.0052 * nw), ball([0, -0.0275 * nl, 0.0945 + nh], [0.0076 * nw, 0.0066, 0.0076]));
    d = blend(0.008, d, pair(ball([0.0085 * nw, -0.0315 * nl, 0.0845 + nh * 0.6], [0.0056 * nw, 0.0048, 0.0066])));
  } else {
    d = blend(0.034, ball([0, 0.036, -0.014], [0.0765 * W, 0.083, 0.094]), ball([0, -0.03, 0.017], [0.0615 * W, 0.074, 0.0625]), pair(limb([0.05 * f.jaw, -0.046, 0], [0.02 * f.jaw, -0.092 * f.chin, 0.05], 0.0185, 0.0175)), limb([-0.02 * f.jaw, -0.092 * f.chin, 0.05], [0.02 * f.jaw, -0.092 * f.chin, 0.05], 0.0175));
    d = blend(0.024, d, ball([0, -0.094 * f.chin, 0.0615], [0.018 * f.jaw, 0.0145, 0.0145]), pair(ball([0.0395, -0.0315 + s * 0.004, 0.0515], [0.0235 * f.cheek, 0.0205, 0.0195 + s * 0.002])), ball([0, -0.06, 0.0625], [0.028, 0.022, 0.02]));
    d = blend(0.02, d, pair(limb([0.013, 0.0195, 0.0765], [0.044, 0.022, 0.0605], 0.0078, 0.0075)));
    d = cut(0.022, d, pair(ball([EYE[0], -0.001, 0.0975], [0.0205, 0.0135, 0.0135])));
    d = blend(0.014, d, limb([0, 0.009, 0.0765], [0, -0.0265 * nl, 0.0915 + nh], 0.0048, 0.0076 * nw), ball([0, -0.031 * nl, 0.093 + nh], [0.0098 * nw, 0.0086, 0.0092]));
    d = blend(0.008, d, pair(ball([0.0108 * nw, -0.0345 * nl, 0.0845 + nh * 0.6], [0.0068 * nw, 0.0062, 0.008])));
  }
  const [w, up] = mouthOf(f), Z = 0.0835;
  if (f.young) {
    // An upper lip that comes forward to a soft bow, and a fuller lower one under it
    const at = (u: number, y: number, z: number): V3 => [u * w, f.my + y + up * u * u, Z + z];
    d = blend(0.007, d, pair(limb(at(0.08, -0.0592, 0.0004), at(0.62, -0.0608, -0.0066), 0.0032, 0.0016)), limb(at(-0.25, -0.0662, -0.0012), at(0.25, -0.0662, -0.0012), 0.0038), pair(limb(at(0.25, -0.0662, -0.0012), at(0.64, -0.0645, -0.0068), 0.0038, 0.0018)));
  } else d = blend(0.01, d, limb([-w * 0.32, f.my - 0.0685, Z - 0.0022], [w * 0.32, f.my - 0.0685, Z - 0.0022], 0.0048), pair(limb([0.0015, f.my - 0.057, Z - 0.0012], [w * 0.55, f.my - 0.0585 + up * 0.25, Z - 0.0045], 0.0036, 0.0024)));
  const lines: { pts: V3[]; w: number; d: number; both?: boolean }[] = [
    { pts: f.young ? parting(d, f, 10) : curve([[0, f.my - 0.0622, 0.09], [w * 0.55, f.my - 0.0618 + up * 0.3, 0.086], [w, f.my - 0.0622 + up, 0.076], [w + 0.0022, f.my - 0.0608 + up * 1.15, 0.073]], 8), w: f.young ? 0.0021 : 0.0026, d: f.young ? 0.0013 : 0.0022, both: true },
    { pts: curve([[0.0165 * nw, -0.0345, 0.083], [0.0275, -0.0485, 0.079], [0.0325 + s * 0.003, -0.063, 0.069]], 6), w: 0.0042, d: a * 0.0028 + s * a * 0.001, both: true },
  ];
  if (a > 0.3) {
    for (let i = 0; i < 2; i++) lines.push({ pts: curve([[0, 0.04 + i * 0.0135, 0.084 - i * 0.003], [0.024, 0.0425 + i * 0.0135, 0.078 - i * 0.003], [0.042, 0.038 + i * 0.013, 0.067]], 6), w: 0.0026, d: (a - 0.2) * 0.0013, both: true });
    for (let i = 0; i < 2; i++) lines.push({ pts: curve([[0.0525, 0.0015 - i * 0.0075, 0.063], [0.0585, 0.006 - i * 0.0145, 0.056], [0.0645, 0.01 - i * 0.02, 0.046]], 5), w: 0.0024, d: a * 0.0011, both: true });
    lines.push({ pts: curve([[0.018, -0.0165, 0.079], [0.0315, -0.0225, 0.077], [0.045, -0.0165, 0.068]], 6), w: 0.0028, d: a * 0.0013, both: true });
  }
  if (!shut) {
    const [ex, , ez] = EYE;
    d = f.young ? blend(0.012, d, pair(ball(EYE, [f.r + 0.0021, f.r + 0.0012, f.r + 0.0019]))) : blend(0.007, d, pair(ball(EYE, [f.r + 0.0024, f.r + 0.0021, f.r + 0.0022])));
    d = cut(f.young ? 0.0024 : 0.0014, d, pair(both(0.001, lens(f.r, f.open), (_x, _y, z) => ez + 0.001 - z)));
    lines.push({ pts: curve([[ex - 0.0155, 0.0045, 0.079], [ex, 0.0115 + f.open * 0.001, 0.0815], [ex + 0.0165, 0.0046, 0.0725]], 8), w: f.young ? 0.0022 : 0.0017, d: f.young ? 0.0008 : 0.0018, both: true });
  } else {
    d = blend(0.01, d, pair(ball([EYE[0], -0.001, EYE[2]], [0.0165, 0.012, 0.0145])));
    lines.push({ pts: SHUT, w: 0.0028, d: 0.0022, both: true });
  }
  d = crease(d, lines);
  const ear = place(cut(0.005, blend(0.008, ball([0, 0.006, 0], [0.0072, 0.0235, 0.0165]), ball([0, -0.018 - a * 0.003, 0.0035], [0.0065, 0.0112 + a * 0.003, 0.0095])), ball([0.0085, 0.005, 0.002], [0.0062, 0.0155, 0.009])), [0.0785 * W, -0.012, -0.004], [0.12, -0.42, -0.1]);
  return blend(0.009, d, pair(ear));
}
/** Take the shake out of a line that's been laid on a bumpy surface. */
const steady = (p: V3[], n = 6) => { for (let k = 0; k < n; k++) p = p.map((q, i) => (i && i < p.length - 1 ? ([0, 1, 2].map((a) => (p[i - 1][a] + 2 * q[a] + p[i + 1][a]) / 4) as unknown as V3) : q)); return p; };
const mirror = (p: V3[]): V3[] => p.map(([x, y, z]) => [-x, y, z]);
function lash(r: number, open: number, wing: number): V3[] {
  const h = LR - open * r * 0.66, W = LR * 1.1 * Math.sqrt(1 - (h / LR) ** 2);
  return Array.from({ length: 15 }, (_, i) => { const t = i / 14, dx = -W * 0.9 + t * (W * 1.86 + wing), y = EYE[1] - h + LR * Math.sqrt(Math.max(0, 1 - (dx / (LR * 1.1)) ** 2)), q = r + 0.0026; return [EYE[0] + dx, Math.max(y, EYE[1] - 0.001) + Math.max(0, t - 0.86) * wing * 4, EYE[2] + Math.sqrt(Math.max(0, q * q - Math.min(q * q * 0.8, dx * dx) - (y - EYE[1]) ** 2)) + 0.0004] as V3; });
}
/** The outline of the lips, seen from the front: less than 0 inside. */
const lips = (f: Face): Form => { const [w, up] = mouthOf(f); return (x, y) => {
  const X = Math.abs(x) / w, v = y - (f.my - 0.0622 + up * X * X); if (X >= 1) return Math.max(Math.abs(x) - w, 0.0002);
  return Math.abs(v) - (v > 0 ? 0.0043 * (1 - X ** 1.9) * (1 - 0.2 * Math.exp(-((X / 0.14) ** 2))) : 0.0056 * (1 - X * X) ** 0.8);
}; };
/** The edge of the lower lid, from corner to corner. */
function rim(r: number, open: number): V3[] {
  const h = LR - open * r * 0.66, W = LR * 1.1 * Math.sqrt(1 - (h / LR) ** 2), q = r + 0.0016;
  return Array.from({ length: 17 }, (_, i) => { const dx = -W + (i / 16) * W * 2, dy = Math.min(0, h - LR * Math.sqrt(Math.max(0, 1 - (dx / (LR * 1.1)) ** 2))); return [EYE[0] + dx, EYE[1] + dy, EYE[2] + Math.sqrt(Math.max(0, q * q - dx * dx - dy * dy))] as V3; });
}
/** A colour made lighter or darker, and warmer in the dark. */
export const tone = (c: string, by: number) => { const n = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), k = by < 0 ? [1 + by * 0.85, 1 + by, 1 + by] : [1, 1, 1]; return '#' + n.map((v, i) => Math.round(clamp(by < 0 ? v * k[i] : v + (255 - v) * by, 0, 255)).toString(16).padStart(2, '0')).join(''); };
export const strands = (base: string, tall = 10): Paint => layers(base, [tone(base, -0.34), (x, y, z) => smoothstep(-0.1, 0.6, noise(x * 46, y * tall, z * 46)) * 0.6], [tone(base, 0.2), (x, y, z) => smoothstep(0.15, 0.7, noise(x * 40 + 9, y * tall, z * 40)) * 0.6]);
const complexion = (L: Look, smile: number): Paint => {
  const base = L.skin ?? '#e2b08c', age = L.age ?? 0, ruddy = L.young ? -0.18 : 0.25 + age * 0.55 + ((L.cheeks ?? 1) - 1) * 2, blush = tone(mixHex(base, '#d2553f', 0.55), 0), lip = mixHex(base, '#a8443c', 0.5);
  return layers(base, [blush, (x, y, z) => near([0.043, -0.0325, 0.066], 0.032)(x, y, z) * (L.young ? 0.3 : 0.42 + ruddy * 0.3)], [blush, (x, y, z) => near([0, -0.031, 0.1], 0.021)(x, y, z) * (L.young ? 0.16 : 0.34 + ruddy * 0.3)], [blush, (x, _y, z) => smoothstep(0.078, 0.09, Math.abs(x)) * (z < 0.03 ? (L.young ? 0.2 : 0.5) : 0)],
    ['#a8653f', (x, y, z) => smoothstep(0.5, 0.66, noise(x * 170 + 9, y * 170, z * 170)) * 0.5 * (L.freckles ?? 0) * smoothstep(0.03, 0.012, Math.abs(y + 0.022)) * smoothstep(0.05, 0.075, z)],
    ...(L.young ? [] : [[lip, (x, y, z) => { const w = 0.0165 + smile * 0.005, X = Math.abs(x) / w, mid = mouthUp(L) - 0.0632 + smile * 0.0055 * X * X; return z > 0.068 && X < 1 ? smoothstep(1, 0.6, X) * smoothstep(0.0085, 0.005, Math.abs(y - mid)) * 0.62 : 0; }] as [string, (x: number, y: number, z: number) => number]]));
};
export function mixHex(a: string, b: string, t: number) { return '#' + [1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join(''); }

/** Hair in thick locks, each swelling and tapering along its length. */
const mane = (list: V3[][], r: number[], k: number) => many(k, list.map((l) => { const n = 15; return tube(curve(l, n - 1), Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * (r.length - 1), j = Math.min(r.length - 2, Math.floor(t)); return lerp(r[j], r[j + 1], t - j); }), 0.0004); }));
const skull = (by: number) => ball([0, 0.036, -0.017], [0.0785 + by, 0.085 + by, 0.0955 + by]);
/** A close cap, so no scalp shows between the locks. `front` is where it stops, `low` how far down the back. */
const scalp = (by: number, front: number, low: number) => both(0.009, skull(by), (x, y, z) => Math.max(z - front - Math.max(0, y - 0.045) * 0.9, low - y + Math.max(0, z + 0.02) * 1.5 - Math.abs(x) * 0.05));

function hair(L: Look): { form: Form; tall: number; low: number } | null {
  const style = L.hairStyle ?? 'short', kind = L.hat ?? 'straw', hatted = kind !== 'none' && kind !== 'band', R = rng(Math.round((L.jaw ?? 1) * 90 + (L.nose ?? 1) * 170)), list: V3[][] = [], W = L.wide ?? 1;
  const under = (f: Form) => (hatted ? both(0.005, f, (_x, y, z) => y - (kind === 'scarf' ? 0.03 + z * 0.55 : 0.044)) : f);
  /** From a parting on the crown, over the skull and down to `low`, out by `out` at the end. */
  const fall = (a: number, low: number, out = 0, tuck = 0): V3[] => { const s = Math.sin(a), f = Math.cos(a), j = R() * 0.003, mid = Math.min(0.05, low * 0.4 + 0.045); return [[s * 0.02 - 0.006, 0.12, -0.016 + f * 0.016], [s * 0.055, 0.106, -0.016 + f * 0.06], [s * (0.079 + j), 0.064, -0.013 + f * 0.092], [s * (0.0835 + j + out * 0.5), Math.max(mid, low + 0.015), -0.012 + f * (0.098 + out * 0.5)], [s * (0.0835 + out - tuck), low, -0.01 + f * (0.098 + out - tuck)]]; };
  const fringe = (low: number, side = 0.011, n = 13): V3[][] => Array.from({ length: n }, (_, i) => { const x = -0.062 + (i / (n - 1)) * 0.124, d = Math.abs(x + 0.02); return [[-0.012 + x * 0.25, 0.119, 0.008], [x * 0.75, 0.102, 0.056 - x * x * 3], [x * 1.05 + side * 0.4, 0.066, 0.0925 - x * x * 7], [x * 1.12 + side, low - d * 0.14 + ((i * 5) % 3) * 0.0025, 0.0975 - x * x * 8.5]]; });
  /** Drawn back from the hairline to a knot. */
  const drawn = (k: V3, n = 46): V3[][] => Array.from({ length: n }, (_, i) => { const a = -Math.PI + (i / n) * 6.283 + (R() - 0.5) * 0.07, f = Math.cos(a), s = Math.sin(a), j = R() * 0.003, low = lerp(-0.048, 0.074, smoothstep(-0.55, 0.75, f)), high = k[1] > 0.09 ? 0.108 : 0.1; return [[s * 0.071 * W, low - 0.002, -0.012 + f * 0.083], [s * (0.0815 + j), low + (0.1 - low) * 0.28, -0.016 + f * (0.093 + j)], [s * (0.076 + j), lerp(0.082, k[1] + 0.02, 0.4) + j, -0.026 + f * 0.075], [s * 0.045 + k[0], lerp(high, k[1], f < 0 ? 0.75 : 0.35) + j, (k[2] + 0.022) * 0.75 + f * 0.036], [s * 0.014 + k[0], k[1], k[2] + f * 0.012]]; });
  const wisps = pair(tube(curve([[0.077, 0.032, 0.022], [0.0815, 0.004, 0.027], [0.0785, -0.022, 0.026]], 6), [0.0042, 0.0044, 0.004, 0.0034, 0.0026, 0.0018, 0.0008]).f);
  if (style === 'none') {
    for (let i = 0; i < 30; i++) { const a = 1.3 + (i / 29) * 3.68, y = 0.008 - (i % 3) * 0.005; list.push([[Math.sin(a) * 0.075 * W, y + 0.034, -0.014 + Math.cos(a) * 0.09], [Math.sin(a) * 0.0825 * W, y, -0.014 + Math.cos(a) * 0.1], [Math.sin(a) * 0.079 * W, y - 0.036, -0.013 + Math.cos(a) * 0.096]]); }
    return { form: under(mane(list, [0.004, 0.0098, 0.003], 0.006)), tall: 11, low: -0.06 };
  }
  if (style === 'bun') {
    const k: V3 = [0, 0.112, -0.074], coil: V3[][] = [];
    for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.283; coil.push(Array.from({ length: 5 }, (_, j) => { const t = (j / 4) * 2.8 + 0.15, a = p + t * 0.8; return [Math.sin(a) * Math.sin(t) * 0.036, 0.128 + Math.cos(t) * 0.029, -0.084 + Math.cos(a) * Math.sin(t) * 0.036] as V3; })); }
    const swept = blend(0.008, scalp(0.004, 0.024, -0.05), mane(drawn(k), [0.0062, 0.0088, 0.0092, 0.009, 0.007], 0.0065), wisps);
    return { form: hatted ? under(swept) : blend(0.004, swept, blend(0.006, mane(coil, [0.004, 0.0115, 0.0125, 0.0115, 0.004], 0.005), ball([0, 0.126, -0.084], [0.036, 0.029, 0.036]))), tall: 9, low: -0.07 };
  }
  if (style === 'tail') {
    const k: V3 = [0, 0.062, -0.118], tail: V3[][] = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, s = Math.sin(a), f = Math.cos(a); tail.push([[s * 0.008, 0.062, -0.12 + f * 0.008], [s * 0.022, 0.05 + f * 0.012, -0.158 + f * 0.012], [s * 0.027, -0.025, -0.166 + f * 0.018], [s * 0.02 + 0.008, -0.092 - R() * 0.012, -0.152 + f * 0.014], [s * 0.004 + 0.014, -0.15 - R() * 0.02, -0.14 + f * 0.003]]); }
    const bits = kind === 'straw' ? [] : [tube(curve([[-0.012, 0.09, 0.066], [-0.034, 0.06, 0.087], [-0.052, 0.028, 0.077]], 6), [0.006, 0.0085, 0.009, 0.008, 0.006, 0.004, 0.0015]).f, tube(curve([[-0.008, 0.09, 0.068], [0.012, 0.064, 0.091], [0.03, 0.044, 0.0895]], 6), [0.006, 0.008, 0.0085, 0.0075, 0.0055, 0.0035, 0.0015]).f];
    return { form: blend(0.005, under(blend(0.008, scalp(0.004, 0.024, -0.05), mane(drawn(k), [0.0062, 0.0088, 0.0092, 0.009, 0.007], 0.0065), wisps, ...bits)), mane(tail, [0.006, 0.0125, 0.0125, 0.011, 0.002], 0.006)), tall: 9, low: -0.19 };
  }
  if (style === 'crop') {
    // Clipped close at the sides and back, a little length on top
    const fine = (f: Form): Form => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) > 0.01 ? d : d + noise(Math.atan2(x, z + 0.015) * 26, y * 34, 3) * 0.0011; };
    const upper = hatted ? [] : [mane(fringe(0.056, 0.012), [0.008, 0.0112, 0.0102, 0.003], 0.006), mane(Array.from({ length: 34 }, (_, i) => fall(0.95 + (i / 33) * 4.38, 0.05)), [0.009, 0.0115, 0.0105, 0.007, 0.002], 0.006)];
    const close = under(blend(0.005, fine(scalp(0.0022, 0.03, -0.043)), ...upper));
    if (!hatted && L.young) {
      // With no hat to hide under: overlapping locks turning out from the crown, pushed over to one side at the front
      const on = (a: number, p: number, h: number): V3 => [Math.sin(a) * Math.sin(p) * (0.0785 + h), 0.036 + Math.cos(p) * (0.085 + h * 1.15), -0.017 + Math.cos(a) * Math.sin(p) * (0.0955 + h)], top: V3[][] = [];
      for (const [from, len, n, lift] of [[0.1, 0.62, 9, 0.0165], [0.38, 0.68, 15, 0.0155], [0.7, 0.62, 21, 0.0125], [0.98, 0.5, 25, 0.0085]]) for (let i = 0; i < n; i++) {
        const a = ((i + R() * 0.5) / n) * 6.283 - 3.1416, f = Math.max(0, Math.cos(a)), end = from + len * (0.88 + R() * 0.24) + (from > 0.6 ? f * f * 0.1 : 0) - (from > 0.9 && f > 0.3 ? 0.06 : 0), sweep = 0.16 + f * 0.24 + R() * 0.12, up = lift + f * 0.004 + R() * 0.0035;
        top.push([on(a, from, 0.002), on(a + sweep * 0.35, lerp(from, end, 0.35), up * 0.85), on(a + sweep * 0.72, lerp(from, end, 0.72), up), on(a + sweep, end, up * 0.62 + R() * 0.003)]);
      }
      return { form: blend(0.004, fine(scalp(0.0022, 0.024, -0.043)), mane(top, [0.0062, 0.0088, 0.0082, 0.0054, 0.0012], 0.0032)), tall: 16, low: -0.075 };
    }
    if (!L.young) return { form: close, tall: 16, low: -0.075 };
    // Longer on top, so a fringe gets out from under the cap, and some over the temples
    const n = 11, locks: V3[][] = Array.from({ length: n }, (_, i) => {
      const x = -0.054 + (i / (n - 1)) * 0.088, lean = 0.017 - (i / n) * 0.009 + ((i * 7) % 3) * 0.0022, low = 0.0245 + ((i * 5) % 4) * 0.0022 + Math.max(0, x) * 0.2, on = (u: number, y: number, out = 0): V3 => [u, y, 0.0875 + out - u * u * 8.6 - Math.max(0, y - 0.04) * 0.25];
      return [on(x - 0.01, 0.066), on(x - 0.004, 0.051, 0.0015), on(x + lean * 0.45, 0.038, 0.0025), on(x + lean, low, 0.0005)];
    });
    const side = (z: number, low: number): Form => tube(curve([[0.0705 - Math.max(0, z - 0.03) * 0.42, 0.058, z + 0.005], [0.0785 - Math.max(0, z - 0.03) * 0.42, 0.032, z], [0.0775 - Math.max(0, z - 0.03) * 0.36, low, z - 0.008]], 12), [0.0062, 0.0068, 0.0072, 0.0074, 0.0074, 0.0072, 0.0068, 0.0062, 0.0055, 0.0046, 0.0036, 0.0025, 0.0014]).f;
    const temples = pair(many(0.004, [side(0.052, 0.013), side(0.041, 0.004), side(0.03, -0.004), side(0.019, 0.005), side(0.008, 0.012)].map((g) => ({ f: g, c: [0.077, 0.03, 0.03] as V3, r: 0.06 }))));
    return { form: blend(0.0035, close, under(blend(0.0035, temples, mane(locks, [0.0052, 0.0066, 0.0066, 0.0052, 0.0034, 0.001], 0.0035)))), tall: 16, low: -0.075 };
  }
  if (style === 'curly') {
    const curls = Array.from({ length: 90 }, (_, i) => { const y = 1 - ((i + 0.5) / 90) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, c: V3 = [Math.sin(a) * r * 0.087, 0.038 + y * 0.094, -0.016 + Math.cos(a) * r * 0.1], q = 0.0155 + R() * 0.006; return { f: ball(c, q), c, r: q }; }).filter(({ c }) => c[2] < 0.03 + Math.max(0, c[1] - 0.05) * 1.5 || c[1] > 0.066);
    return { form: under(blend(0.008, scalp(0.004, 0.02, -0.03), many(0.007, curls))), tall: 40, low: -0.06 };
  }
  if (style === 'bob' || style === 'long') {
    const long = style === 'long';
    for (let i = 0; i < 42; i++) {
      const a = 0.93 + (i / 41) * (6.283 - 1.86), s = Math.sin(a), f = Math.cos(a), j = R(), back = smoothstep(0.35, -0.35, f), len = long ? lerp(-0.105, -0.235, back) - j * 0.02 : -0.083 - j * 0.012 - (f > 0.2 ? 0.006 : 0), in2 = long ? lerp(0.074, 0.05, back) : 0.074;
      list.push([[s * 0.02 - 0.006, 0.124, -0.016 + f * 0.016], [s * 0.055, 0.109, -0.016 + f * 0.06], [s * 0.081, 0.062, -0.012 + f * 0.093], [s * (0.0875 + j * 0.003), -0.004, -0.01 + f * 0.099], [s * (0.0885 + j * 0.003 - (long ? back * 0.014 : 0)), len * 0.72, -0.008 + f * (0.097 + (long ? back * 0.008 : 0))], [s * in2, len, -0.004 + f * (long ? 0.08 + back * 0.03 : 0.08)]]);
    }
    const cap = both(0.012, ball([0, 0.034, -0.016], [0.0855, 0.09, 0.102]), (_x, y, z) => Math.max(z - 0.034 - Math.max(0, y - 0.05) * 0.9, -0.066 - y));
    return { form: under(blend(0.008, mane(list, [0.008, 0.0108, 0.0112, 0.0115, 0.0102, 0.004], 0.006), mane(fringe(long ? 0.03 : 0.034, long ? 0.02 : 0.011), [0.008, 0.0102, 0.0088, 0.0038], 0.006), cap)), tall: 9, low: long ? -0.27 : -0.11 };
  }
  // Cropped: neat at the sides, longer on top; or a mop that won't lie down
  const wild = style === 'tuft';
  for (let i = 0; i < 40; i++) { const a = 0.95 + (i / 39) * (6.283 - 1.9), f = Math.cos(a); list.push(fall(a, lerp(0.004, -0.052, smoothstep(0.3, -0.5, f)) + R() * 0.008, wild ? 0.004 : 0, wild ? 0 : 0.003)); }
  const spikes: V3[][] = [];
  if (wild && !hatted) for (let i = 0; i < 34; i++) { const y = 1 - (i / 34) * 0.8, r = Math.sqrt(1 - y * y), a = i * 2.39996, s = Math.sin(a) * r, f = Math.cos(a) * r, out = 0.022 + R() * 0.018, tilt = 0.012 + R() * 0.012; if (f > 0.72) continue; spikes.push([[s * 0.07, 0.036 + y * 0.075, -0.017 + f * 0.085], [s * 0.088, 0.036 + y * 0.095, -0.017 + f * 0.104], [s * (0.088 + out) + tilt * 0.6, 0.036 + y * (0.095 + out) + 0.004, -0.017 + f * (0.1 + out) + tilt]]); }
  const front = fringe(wild ? 0.036 : 0.05, wild ? -0.008 : 0.016, wild ? 10 : 13).map((l, i) => (wild ? ([l[0], l[1], [l[2][0], l[2][1] + 0.002, l[2][2] + 0.004], [l[3][0] + (i % 2 ? 0.008 : -0.006), l[3][1] + (i % 2) * 0.012, l[3][2] + 0.008]] as V3[]) : l));
  const base = blend(0.007, scalp(0.004, 0.026, -0.045), mane(list, [0.008, 0.0108, 0.0105, 0.0092, 0.003], 0.006), ...(hatted && kind !== 'straw' ? [] : [mane(front, [0.008, 0.0112, 0.0102, 0.003], 0.006)]));
  return { form: under(spikes.length ? blend(0.007, base, mane(spikes, [0.012, 0.0115, 0.0015], 0.006)) : base), tall: 12, low: -0.075 };
}

interface Hat { form: Form; stuff: Stuff; paint: Paint; cell: number; min: V3; max: V3 }
function hats(L: Look): Hat[] {
  const kind = L.hat ?? 'straw', accent = L.accent ?? '#a8402f', dome = ball([0, 0.05, -0.012], [0.0935, 0.076, 0.111]), wide: [V3, V3] = [[-0.13, 0.0, -0.17], [0.13, 0.15, 0.18]];
  const crownCut = (y0: number, tip = 0): Form => (_x, y, z) => y0 + z * tip - y;
  if (kind === 'cap') {
    const c = L.hatColor ?? '#355576', groove = (f: Form): Form => (x, y, z) => { const v = f(x, y, z); if (Math.abs(v) > 0.01 || y < 0.05) return v; const g = Math.min(Math.abs(x), Math.abs(Math.abs(z + 0.012) - Math.abs(x) * 0.62)) / 0.0018; return v + 0.0012 * Math.exp(-g * g); };
    const crown = blend(0.003, groove(both(0.008, dome, crownCut(0.036))), both(0.003, grow(dome, 0.0028), (_x, y) => Math.abs(y - 0.045) - 0.0105), ball([0, 0.127, -0.012], [0.0085, 0.005, 0.0085]));
    const pk = (dy: number) => place(ball([0, dy, 0], [0.083, 0.03, 0.092]), [0, 0.031, 0.076], [0.2, 0, 0]), peak = both(0.004, cut(0.003, pk(0), pk(-0.0088)), (_x, y, z) => Math.max(0.05 - z, 0.018 - y));
    return [{ form: rumple(crown, 0.0016, 11, 9, 11), stuff: 'cloth', paint: shaded(c), cell: 0.0052, min: wide[0], max: wide[1] }, { form: peak, stuff: 'cloth', paint: tone(c, -0.18), cell: 0.0042, min: [-0.1, 0, 0.04], max: [0.1, 0.09, 0.19] }];
  }
  if (kind === 'ballcap') {
    // Six panels, a button on top, and a long peak with a gentle curve
    const c = L.hatColor ?? '#efe6cf', p = L.peak ?? '#1d1c1e', high = ball([0, 0.046, -0.013], [0.0935, 0.0885, 0.1115]);
    const stitched: Form = (x, y, z) => { const v = high(x, y, z); if (Math.abs(v) > 0.01) return v; const X = Math.abs(x), Z = z + 0.013, g = Math.min(X, Math.abs(Math.abs(Z) * 0.866 - X * 0.5) + (y > 0.13 ? 1 : 0)) / 0.0014; return v + 0.0011 * Math.exp(-g * g); };
    const crown = blend(0.002, both(0.005, stitched, crownCut(0.041)), both(0.002, grow(high, 0.0016), (_x, y) => Math.abs(y - 0.0455) - 0.0055));
    const lie = (x: number, z: number) => 0.0575 - x * x * 4.3 - Math.max(0, z - 0.06) * 0.16, plan = (x: number, z: number) => ((Math.abs(x) / 0.0815) ** 2.5 + (Math.max(0, z - 0.04) / 0.136) ** 2.5) ** 0.4;
    const peak = both(0.003, (x, y, z) => (Math.abs(y - lie(x, z)) - 0.0036) * 0.88, (x, _y, z) => Math.max((plan(x, z) - 1) * 0.08, 0.04 - z));
    const rows: Form = (x, y, z) => { const v = peak(x, y, z); if (Math.abs(v) > 0.006) return v; let g = 9; for (let i = 0; i < 4; i++) g = Math.min(g, Math.abs(plan(x, z) - 0.93 + i * 0.075) / 0.0115); return v + 0.0006 * Math.exp(-g * g); };
    return [{ form: rumple(crown, 0.0011, 9, 8, 9, 4), stuff: 'cloth', paint: layers(c, [tone(c, -0.16), (_x, y) => smoothstep(0.05, 0.034, y) * 0.5]), cell: 0.0042, min: wide[0], max: wide[1] },
      { form: rows, stuff: 'cloth', paint: p, cell: 0.0034, min: [-0.095, -0.01, 0.035], max: [0.095, 0.065, 0.19] }, { form: ball([0, 0.1355, -0.013], [0.0088, 0.0046, 0.0088]), stuff: 'cloth', paint: p, cell: 0.0028, min: [-0.012, 0.128, -0.026], max: [0.012, 0.143, 0] }];
  }
  if (kind === 'straw') {
    const c = L.hatColor ?? '#e0c383', lie = (x: number, z: number) => { const r = Math.hypot(x, z + 0.008); return 0.058 + z * 0.04 - smoothstep(0.1, 0.23, r) * 0.026 + Math.sin(Math.atan2(x, z) * 3 + 1) * 0.004 * smoothstep(0.12, 0.23, r); };
    const top = both(0.022, ball([0, 0.056, -0.012], [0.095, 0.1, 0.112]), (_x, y) => y - 0.136), crown = both(0.004, top, (x, y, z) => lie(x, z) - 0.002 - y);
    const brim: Form = (x, y, z) => { const r = Math.hypot(x, (z + 0.008) * 0.96), e = r - 0.206, t = Math.abs(y - lie(x, z)) * 0.94 - 0.0062; return Math.max(t, e, 0.082 - r); }, edge: Form = (x, y, z) => { const r = Math.hypot(x, (z + 0.008) * 0.96); return Math.hypot(r - 0.206, y - lie(x, z)) - 0.0074; };
    const ribbon = both(0.002, grow(top, 0.0032), (x, y, z) => Math.abs(y - lie(x, z) - 0.018) - 0.0125);
    return [{ form: blend(0.006, crown, blend(0.004, brim, edge)), stuff: 'straw', paint: c, cell: 0.0056, min: [-0.23, 0.0, -0.24], max: [0.23, 0.15, 0.23] }, { form: ribbon, stuff: 'cloth', paint: accent, cell: 0.0055, min: [-0.12, 0.04, -0.15], max: [0.12, 0.12, 0.13] }];
  }
  if (kind === 'scarf') {
    const c = L.hatColor ?? '#ded6c2', wrap = both(0.007, rumple(ball([0, 0.046, -0.016], [0.0915, 0.0875, 0.109]), 0.0032, 10, 16, 10, 2), (_x, y, z) => lerp(-0.034, 0.052, smoothstep(-0.05, 0.06, z)) - y);
    const knot = blend(0.007, ball([0, -0.012, -0.124], [0.019, 0.0145, 0.014]), limb([0.008, -0.016, -0.126], [0.03, -0.072, -0.133], 0.0065, 0.013), limb([-0.008, -0.016, -0.126], [-0.022, -0.08, -0.13], 0.0065, 0.012));
    const roll: Form = (x, y, z) => { const d = grow(ball([0, 0.046, -0.016], [0.0915, 0.0875, 0.109]), 0.001)(x, y, z), at = lerp(-0.03, 0.056, smoothstep(-0.05, 0.06, z)); return Math.hypot(d, (y - at) * 0.85) - 0.0068; };
    return [{ form: blend(0.004, wrap, knot, roll), stuff: 'cloth', paint: shaded(c), cell: 0.0052, min: [-0.13, -0.1, -0.17], max: [0.13, 0.15, 0.13] }];
  }
  if (kind === 'beanie') {
    const c = L.hatColor ?? '#8a4a3c', ribs = (f: Form, n: number, d: number): Form => (x, y, z) => f(x, y, z) + Math.sin(Math.atan2(x, z + 0.012) * n) * d;
    const crown = ribs(both(0.01, ball([0, 0.052, -0.014], [0.094, 0.089, 0.112]), crownCut(0.036, 0.12)), 44, 0.0009), cuff = ribs(both(0.007, ball([0, 0.046, -0.014], [0.1, 0.098, 0.118]), (_x, y, z) => Math.abs(y - 0.056 - z * 0.12) - 0.02), 44, 0.0011);
    return [{ form: blend(0.005, crown, cuff), stuff: 'knit', paint: shaded(c), cell: 0.0045, min: wide[0], max: [0.13, 0.17, 0.14] }];
  }
  if (kind === 'band') {
    const c = L.hatColor ?? '#f1ece0', tied = L.hairStyle !== 'bob', o = tied ? 0.0 : 0.004;
    const loop: Form = both(0.003, both(0.002, ball([0, 0.036, -0.012], [0.103 + o, 0.1055, 0.12 + o * 2]), (x, y, z) => -ball([0, 0.036, -0.012], [0.088, 0.091, 0.105 + o * 2])(x, y, z)), (_x, y, z) => Math.abs(y - (tied ? 0.056 : 0.073) - (z + 0.012) * (tied ? 0.16 : 0.06)) - (tied ? 0.0125 : 0.0098));
    const knot = blend(0.006, ball([0.03, 0.036, -0.124], [0.017, 0.0125, 0.012]), limb([0.034, 0.034, -0.128], [0.062, -0.012, -0.142], 0.006, 0.0125), limb([0.028, 0.034, -0.128], [0.03, -0.03, -0.142], 0.006, 0.0125));
    return [{ form: tied ? blend(0.004, loop, knot) : loop, stuff: 'cloth', paint: c, cell: 0.0044, min: [-0.13, -0.06, -0.17], max: [0.13, 0.12, 0.14] }];
  }
  return [];
}
/** Colour that pools a little in places, as washed cloth does. */
export const shaded = (base: string): Paint => layers(base, [tone(base, -0.24), (x, y, z) => smoothstep(0.05, 0.75, noise(x * 5, y * 4, z * 5)) * 0.35], [tone(base, 0.16), (x, y, z) => smoothstep(0.1, 0.8, noise(x * 6 + 7, y * 5, z * 6)) * 0.3]);

export function head(L: Look): Pieces {
  const age = L.age ?? 0, nose = L.nose ?? 1, shut = L.eyes === 'smile', kid = !!L.child;
  const f: Face = { jaw: (L.jaw ?? 1) * (L.bust ? 0.92 : 1.02) * (kid ? 0.86 : 1), wide: (L.wide ?? 1) * (kid ? 1.04 : 1), chin: (L.chin ?? 1) * (L.bust ? 0.95 : 1) * (kid ? 0.88 : 1), nose: [nose * 1.03, 0.72 + nose * 0.24 - (L.young ? 0.08 : 0), (nose - 1) * 0.013], smile: L.smile ?? (shut ? 0.95 : 0.55), age, cheek: L.cheeks ?? 1, open: shut ? 0 : L.eyes === 'sleepy' ? 0.7 : L.eyes === 'calm' ? (L.young ? 0.78 : 0.86) : 0.93, young: !!L.young, my: mouthUp(L), r: L.young ? 0.0162 : kid ? 0.0168 : 0.0136 + clamp(1.28 - nose, 0, 0.42) * 0.0055 };
  const skin = L.skin ?? '#e2b08c', parts: Part[] = [], strokes: Stroke[] = [], orbs: Orb[] = [], F = visageForm(f), locks = L.hair ?? '#3a2a22', inHead = only('head');
  const add = (form: Form, min: V3, max: V3, cell: number, stuff: Stuff, paint: Paint, bind = inHead) => parts.push({ form: sit(form), min: lift(min), max: lift(max), cell, stuff, paint: paintAt(paint), bind });
  const draw = (pts: V3[], r: number[], stuff: Stuff, paint: string, bind = inHead, flat = 1) => strokes.push({ pts: pts.map(lift), r: r.map((q) => q * S), stuff, paint, bind, flat });
  const both2 = (pts: V3[], r: number[], stuff: Stuff, paint: string, bind = inHead, flat = 1) => { draw(pts, r, stuff, paint, bind, flat); draw(mirror(pts), r, stuff, paint, bind, flat); };

  const neck = limb([0, -0.19, L.young ? -0.016 : -0.034], [0, -0.075, -0.014], (L.bust || kid ? 0.0465 : 0.054) * (L.neck ?? 1), (L.bust || kid ? 0.0435 : 0.051) * (L.neck ?? 1));
  // The back of the skull is never seen under hair, so it isn't made
  const covered: Form = L.hairStyle === 'none' ? () => -1 : (_x, y, z) => Math.min(-0.012 - z, y - 0.0) - Math.max(0, 0.01 - y);
  const under = lips(f), face: Form = L.young ? (x, y, z) => { const d = F(x, y, z); return Math.abs(d) > 0.01 || z < 0.03 ? d : d + 0.0014 * smoothstep(-0.0002, -0.0012, under(x, y, z)); } : F;
  add(both(0.002, blend(0.02, face, neck), covered), [-0.115, -0.185, -0.13], [0.115, 0.135, 0.125], L.young && L.hairStyle === 'crop' ? 0.0022 : 0.0031, 'skin', complexion(L, f.smile), visage(L));
  const h = hair(L); if (h) add(h.form, [-0.15, h.low, -0.21], [0.15, 0.185, 0.14], L.young && L.hairStyle === 'crop' ? 0.0029 : 0.0045, 'hair', L.hairStyle === 'crop' ? layers(locks, [tone(locks, 0.16), (x, y, z) => smoothstep(0.1, 0.7, noise(x * 60, y * 22, z * 60)) * 0.5], [mixHex(locks, skin, 0.62), (_x, y, z) => smoothstep(0.012, -0.044, y - Math.max(0, z + 0.02) * 0.9) * (L.young && z > -0.002 ? 0 : 1)]) : strands(locks, h.tall));
  for (const q of hats(L)) add(q.form, q.min, q.max, q.cell, q.stuff, q.paint);

  // Eyes, lids and lashes
  if (!shut) for (const side of [-1, 1]) orbs.push({ at: lift([side * EYE[0], EYE[1], EYE[2]]), r: f.r * S, iris: L.iris ?? '#5a3d28', wide: kid || L.young ? 1.5 : 1.42, lid: tone(skin, -0.08), side });
  if (shut) both2(steady(onto(F, SHUT, 0.0006)), SHUT.map((_, i) => 0.0019 * Math.sin(((i + 1.4) / 16.8) * Math.PI) ** 0.6), 'hide', '#3a2620');
  else { const fem = L.bust ? 1 : 0, l = lash(f.r, f.open, 0.0006 + fem * 0.0026); both2(l, l.map((_, i) => (L.young ? 0.0012 : 0.0011 + fem * 0.0005) * (0.4 + 0.75 * Math.sin(Math.min(1, i / 11) * 1.571)) * (i > 12 ? 0.55 : 1)), 'hide', '#2c1c17'); }
  if (L.young && !shut) both2(rim(f.r, f.open), [0.0004, 0.001, 0.0013, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0013, 0.001, 0.0004], 'skin', mixHex(skin, '#c98468', 0.22));
  // Brows, brushed on in one stroke each
  const heavy = L.beard ? 1.45 : L.bust ? 0.82 : L.young ? 0.92 : 1.15, len = L.bust ? 0.0305 : L.young ? 0.0315 : 0.035, arch = L.young ? 0.0035 : 0.0055, by = L.hat === 'cap' || L.beard ? 0.0225 : L.hat === 'ballcap' ? 0.0218 : 0.0255, browTint = age > 0.75 ? mixHex(L.beard ?? locks, '#8f877c', 0.35) : L.young ? mixHex(locks, skin, 0.1) : tone(L.beard ?? locks, -0.06);
  both2(steady(onto(F, curve([[0.0135, by, 0.088], [0.0135 + len * 0.45, by + arch, 0.083], [0.0135 + len, by - (L.bust ? 0.001 : -0.0008), 0.069]], 11), 0.0003), 3), [0.62, 0.92, 1, 1, 1, 0.97, 0.92, 0.86, 0.76, 0.62, 0.42, 0.15].map((k) => k * 0.0037 * heavy), 'hair', browTint, only('brows'), 0.62);
  if (L.young) {
    const shape = lips(f), my = f.my - 0.0622;
    add(both(0.0018, grow(F, 0.0008), shape), [-0.026, my - 0.0105, 0.045], [0.026, my + 0.0095, 0.099], 0.0011, 'skin', layers(mixHex(skin, '#b9584b', 0.3), [mixHex(skin, '#a34a40', 0.4), (_x, y) => smoothstep(-0.0004, 0.0006, y - my)]), visage(L));
  }
  // One line for the mouth, and a dark behind it for talking
  const [w, up] = mouthOf(f), half = L.young ? parting(F, f, 10).map(([x, y, z]) => [x, y, z + 0.0009] as V3) : steady(onto(F, curve([[0, f.my - 0.0622, 0.09], [w * 0.55, f.my - 0.0618 + up * 0.3, 0.086], [w, f.my - 0.0622 + up, 0.076], [w + 0.0025, f.my - 0.06 + up * 1.15, 0.073]], 10), 0.0004)), line = [...mirror(half).reverse(), ...half.slice(1)];
  draw(line, line.map((_, i) => (L.young ? 0.00085 : 0.00125) * (1 - Math.abs(i / 10 - 1) ** 3 * 0.8)), 'hide', mixHex(skin, L.young ? '#8a3f36' : '#6e2a24', 0.72), visage(L));
  parts.push({ form: sit(ball([0, f.my - 0.0655, 0.0805], [0.0155, 0.0105, 0.0075])), min: lift([-0.02, f.my - 0.08, 0.07]), max: lift([0.02, f.my - 0.05, 0.092]), cell: 0.003, stuff: 'hide', paint: '#5a1f1d', bind: only('mouth'), ghost: true });

  if (L.beard) {
    const R = rng(5), locks2: V3[][] = [], long = age >= 1 ? 1.75 : 1;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const a = ((i + (row % 2) * 0.5) / 12 - 0.5) * 2.5; if (row === 0 && Math.abs(a) < 1.02) continue; const x = Math.sin(a) * (0.066 - row * 0.004) * f.wide, z = 0.006 + Math.cos(a) * (0.077 - row * 0.003), y = -0.043 - row * 0.023 + Math.abs(a) * 0.022, l = (0.046 + row * 0.005 - Math.abs(a) * 0.012 + R() * 0.006) * (row ? lerp(1, long, Math.max(0, 1 - Math.abs(a))) : 1); locks2.push([[x, y, z], [x * 1.1, y - l * 0.5, z + 0.013], [x * 0.9 + (R() - 0.5) * 0.006, y - l, z + 0.004]]); }
    const under = both(0.006, blend(0.022, ball([0, -0.082, 0.042], [0.061 * f.jaw * 0.94, 0.044, 0.045]), pair(limb([0.0745 * f.wide, 0.018, -0.006], [0.0665 * f.wide, -0.04, 0.02], 0.0065, 0.0115)), pair(limb([0.0665 * f.wide, -0.04, 0.02], [0.05, -0.07, 0.038], 0.0115, 0.0195))), (x, y, z) => Math.max(y + 0.045 - Math.abs(x) * 0.5 - smoothstep(0.062, 0.07, Math.abs(x)) * 0.05, -z - 0.016, 0.0135 - Math.hypot(x * 0.56, y + 0.064)));
    add(blend(0.012, under, mane(locks2, [0.0035, 0.0102, 0.0098, 0.003], 0.009)), [-0.12, -0.215, -0.03], [0.12, 0.035, 0.13], 0.0043, 'hair', strands(L.beard, 11), visage(L));
  }
  const tache = L.moustache ?? (L.beard ? mixHex(L.beard, '#ffffff', age > 0.6 ? 0.14 : 0.03) : null);
  if (tache) add(pair(blend(0.004, tube(curve([[0.002, -0.0475, 0.0935], [0.017, -0.0515, 0.0915], [0.034, -0.0625, 0.08], [0.041, -0.0705, 0.071]], 7), [0.0062, 0.0088, 0.0092, 0.0085, 0.0068, 0.0045, 0.0025, 0.001]).f, tube(curve([[0.003, -0.0445, 0.094], [0.02, -0.0465, 0.09], [0.038, -0.056, 0.077]], 5), [0.004, 0.0065, 0.006, 0.0042, 0.0024, 0.001]).f)), [-0.055, -0.085, 0.05], [0.055, -0.03, 0.115], 0.0034, 'hair', strands(tache, 40));

  if (L.glasses) {
    const wire = '#3b2c24', rim = Array.from({ length: 27 }, (_, i) => { const a = (i / 26) * 6.283, x = EYE[0] + 0.001 + Math.cos(a) * 0.0238; return [x, -0.003 + Math.sin(a) * 0.0212, 0.0985 - (x - 0.012) ** 2 * 5.5] as V3; });
    both2(rim, [0.00155], 'metal', wire); both2(curve([[0.0578, 0.004, 0.0865], [0.074, 0.006, 0.052], [0.081, 0.004, 0.006], [0.081, -0.008, -0.012]], 8), [0.0014], 'metal', wire);
    draw(curve([[-0.0098, 0.001, 0.0985], [0, 0.0055, 0.1005], [0.0098, 0.001, 0.0985]], 6), [0.0014], 'metal', wire);
  }
  // Little things
  const wears = L.wears ?? [];
  if (wears.includes('pencil')) { draw([[0.0845, 0.0225, 0.062], [0.0905, 0.0235, -0.045]], [0.0036, 0.0036], 'cloth', '#e0a83a'); draw([[0.0845, 0.0225, 0.062], [0.0838, 0.0224, 0.0705]], [0.0034, 0.0006], 'cloth', '#e6cfa4'); }
  if (wears.includes('comb')) { add(place(both(0.002, ball([0, 0, 0], [0.026, 0.018, 0.0055]), (_x, y) => -y - 0.004), [0.03, 0.148, -0.05], [-0.5, 0.2, -0.35]), [-0.01, 0.12, -0.08], [0.07, 0.18, -0.02], 0.003, 'hide', '#c8412e'); add(ball([0.033, 0.159, -0.049], 0.0062), [0.02, 0.148, -0.06], [0.045, 0.17, -0.036], 0.003, 'metal', '#e3c069'); }
  if (wears.includes('clip')) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; add(ball([-0.0905 + Math.abs(Math.cos(a)) * 0.002, 0.052 + Math.sin(a) * 0.0088, 0.036 + Math.cos(a) * 0.0088], [0.005, 0.0062, 0.0062]), [-0.1, 0.03, 0.015], [-0.08, 0.075, 0.06], 0.0026, 'cloth', '#f6efe0'); if (!i) add(ball([-0.0935, 0.052, 0.036], 0.0048), [-0.1, 0.04, 0.025], [-0.08, 0.065, 0.05], 0.0026, 'cloth', '#e8b23a'); }
  if (wears.includes('plaster')) { const p = steady(onto(F, [[0.031, -0.036, 0.09], [0.0385, -0.0325, 0.085], [0.046, -0.029, 0.078]], 0.0004), 2); draw(p, [0.0062], 'cloth', '#e9cfa6', inHead, 0.22); }
  return { parts, strokes, orbs };
}
