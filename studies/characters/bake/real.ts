import { aim, above, armBind, ball, below, blend, bound, both, box, clamp, crease, curve, cut, grow, hand, layers, limb, many, near, neckBind, noise, onto, pair, place, ring, rng, rumple, smoothstep, spineBind, tube, type Form, type Part, type Person, type V3 } from './kit';

/**
 * Real proportions, real cloth. Faces are built the way a sculptor would: skull, then muscle and
 * fat, then the lines a life has left. Head space has its origin between the eyes' centres.
 */
interface Face {
  jaw: number; cheek: number; brow: number; nose: V3; lips: number; smile: number; age: number; fat: number;
  /** null: smiling so hard they've closed. */
  eye: { open: number; r: number } | null;
}
const EYE: V3 = [0.0315, 0, 0.0715];

function face(f: Face): Form {
  const [nw, nl, nh] = f.nose, s = f.smile, a = f.age;
  let d = blend(0.028,
    ball([0, 0.036, -0.014], [0.0745, 0.083, 0.094]), ball([0, -0.034, 0.02], [0.058, 0.076, 0.062]), ball([0, 0.046, 0.03], [0.061, 0.05, 0.053]),
    pair(limb([0.053 * f.jaw, -0.05, 0.0], [0.017 * f.jaw, -0.099, 0.06], 0.0165, 0.015)));
  d = blend(0.018, d, ball([0, -0.1, 0.068], [0.018 * f.jaw, 0.014, 0.0145]),
    pair(ball([0.044, -0.024 + s * 0.004, 0.054], [0.021 + f.fat * 0.003, 0.017 + f.fat * 0.004, 0.0175 + s * (0.001 + a * 0.004) + f.fat * 0.003])),
    pair(ball([0.042 * f.jaw + f.fat * 0.006, -0.055, 0.032], [0.018 + f.fat * 0.01, 0.03, 0.026])));
  d = blend(0.014, d, pair(limb([0.012, 0.0165, 0.079], [0.046, 0.0205, 0.061], 0.0095 * f.brow, 0.009 * f.brow)), ball([0, -0.061, 0.0655 + a * 0.0025], [0.03, 0.024, 0.021]));
  // Sockets
  d = cut(0.017, d, pair(ball([0.0315, -0.001, 0.0985], [0.0195, 0.0135, 0.015])));
  // Nose
  d = blend(0.011, d, limb([0, 0.01, 0.079], [0, -0.03 * nl, 0.0965 + nh], 0.0062, 0.0088 * nw), ball([0, -0.0345 * nl, 0.0985 + nh], [0.0108 * nw, 0.0095, 0.0098]));
  d = blend(0.0065, d, pair(ball([0.0125 * nw, -0.0385 * nl, 0.0885 + nh * 0.6], [0.0082 * nw, 0.0074, 0.0098])));
  d = cut(0.003, d, pair(place(ball([0, 0, 0], [0.0032 * nw, 0.0026, 0.0055]), [0.0066 * nw, -0.0455 * nl, 0.096 + nh * 0.7], [0.5, 0.3, 0])));
  // Mouth: two soft rolls and the line between them
  const w = 0.0205 + a * 0.003 + s * 0.005, up = s * 0.0065, Z = 0.0862 + a * 0.0023;
  d = blend(0.006, d,
    pair(tube(curve([[0, -0.0575, Z + 0.001], [0.006, -0.0565, Z + 0.0012], [w * 0.65, -0.0592 + up * 0.35, Z - 0.0045], [w, -0.0625 + up, Z - 0.0135]], 6), [0.0042 * f.lips, 0.0044 * f.lips, 0.004 * f.lips, 0.0036 * f.lips, 0.0028, 0.002, 0.001]).f),
    pair(tube(curve([[0, -0.0685, Z - 0.0002], [w * 0.5, -0.0672 + up * 0.25, Z - 0.002], [w * 0.92, -0.0635 + up * 0.9, Z - 0.0125]], 5), [0.0056 * f.lips, 0.0054 * f.lips, 0.0045 * f.lips, 0.003, 0.0018, 0.001]).f));
  const lines: { pts: V3[]; w: number; d: number; both?: boolean }[] = [
    { pts: curve([[0, -0.0622, Z + 0.005], [w * 0.55, -0.0626 + up * 0.35, 0.089], [w + 0.002, -0.0622 + up * 1.15, 0.0755]], 6), w: 0.0015, d: 0.0026 + a * 0.001, both: true },
    { pts: [[0, -0.047, 0.09], [0, -0.0535, 0.0915]], w: 0.0028, d: 0.0012 },
    { pts: curve([[0.016 * nw, -0.036, 0.086], [0.0275, -0.051, 0.0805], [0.034 + s * 0.003, -0.068, 0.068]], 6), w: 0.0036, d: 0.0004 + s * (0.0005 + a * 0.0012) + a * 0.0022, both: true },
  ];
  if (a > 0.1) {
    for (let i = 0; i < 4; i++) lines.push({ pts: curve([[0, 0.036 + i * 0.0088, 0.084 - i * 0.002], [0.024, 0.039 + i * 0.009, 0.0785 - i * 0.002], [0.046, 0.033 + i * 0.0092, 0.063 - i * 0.002]], 6), w: 0.0021, d: a * (0.0017 - i * 0.0002), both: true });
    for (let i = 0; i < 4; i++) lines.push({ pts: curve([[0.047, 0.003 - i * 0.0032, 0.0675], [0.056, 0.0085 - i * 0.0072, 0.0585], [0.0645, 0.013 - i * 0.0105, 0.045]], 5), w: 0.0014, d: a * 0.0014, both: true });
    lines.push({ pts: curve([[0.018, -0.0135, 0.08], [0.031, -0.0195, 0.0795], [0.045, -0.0135, 0.0695]], 6), w: 0.0024, d: a * 0.0018, both: true });
    lines.push({ pts: curve([[0.021, -0.0215, 0.0795], [0.034, -0.0275, 0.0765], [0.048, -0.02, 0.067]], 6), w: 0.0024, d: a * 0.0012, both: true });
    lines.push({ pts: [[0.0055, 0.0125, 0.0925], [0.0065, 0.0235, 0.091]], w: 0.002, d: a * 0.002, both: true });
    lines.push({ pts: curve([[0.03, -0.075, 0.0705], [0.031, -0.088, 0.063], [0.026, -0.098, 0.0585]], 4), w: 0.0032, d: a * 0.002, both: true });
    for (let i = 0; i < 5; i++) lines.push({ pts: [[0.003 + i * 0.005, -0.0525, 0.0925 - i * 0.0016], [0.0035 + i * 0.0056, -0.0475, 0.092 - i * 0.002]], w: 0.001, d: a * 0.0007, both: true });
  }
  if (f.eye) {
    const { r, open } = f.eye, [ex, ey, ez] = EYE;
    const lid = blend(0.0025, ball(EYE, [r + 0.0024, r + 0.002, r + 0.0022]), limb([ex - 0.0135, ey - 0.0025, ez + 0.0085], [ex - 0.011, ey - 0.0012, ez + 0.009], 0.0022, 0.0022));
    d = blend(0.006, d, pair(lid));
    // The opening: the lens where two big spheres meet
    const R = 0.019, h = R - open * 0.0062, m = -0.0006, hole = both(0.0012, ball([ex + 0.0005, ey + m - h, ez + 0.011], [R * 1.06, R, 0.03]), ball([ex - 0.0004, ey + m + h, ez + 0.011], [R * 1.06, R, 0.03]));
    d = cut(0.0012, d, pair(both(0.001, hole, (_x, _y, z) => ez + 0.001 - z)));
    lines.push({ pts: curve([[ex - 0.0135, 0.0035, 0.081], [ex, 0.0098 + open * 0.001, 0.0835], [ex + 0.0145, 0.0042, 0.0755]], 8), w: 0.0013, d: 0.0019, both: true });
  } else {
    d = blend(0.008, d, pair(ball([EYE[0], 0, EYE[2]], [0.0148, 0.0112, 0.0128])));
    lines.push({ pts: curve([[0.0175, -0.0055, 0.0815], [0.025, -0.0008, 0.0855], [0.033, 0.0004, 0.085], [0.0405, -0.003, 0.0795], [0.047, -0.0085, 0.071]], 10), w: 0.0014, d: 0.0036, both: true });
    lines.push({ pts: curve([[0.018, 0.005, 0.083], [0.0315, 0.0105, 0.0845], [0.046, 0.003, 0.074]], 8), w: 0.0017, d: 0.0018, both: true });
  }
  d = crease(d, lines);
  // Ears
  const ear = place(cut(0.004, blend(0.006, ball([0, 0.006, 0], [0.0062, 0.0245, 0.0165]), ball([0, -0.02 - a * 0.004, 0.0035], [0.0055, 0.011 + a * 0.004, 0.0085])), ball([0.0075, 0.005, 0.002], [0.0062, 0.0165, 0.0095])), [0.0775, -0.012, -0.004], [0.12, -0.42, -0.1]);
  const e2 = pair(ear); d = blend(0.006, d, e2);
  const pores = d;
  return (x, y, z) => { const v = pores(x, y, z); return Math.abs(v) < 0.01 ? v + noise(x * 42, y * 42, z * 42) * 0.0006 * (0.4 + a) : v; };
}

const complexion = (base: string, red: string, lip: string, o: { spots?: number; ruddy?: number; freckles?: number; stubble?: string }, lipShape: number, smile: number) => {
  const mouth = (x: number, y: number, z: number) => { const X = Math.abs(x), w = 0.021 + smile * 0.005, t = clamp(X / w, 0, 1.2), my = -0.0625 + smile * 0.0065 * t * t; return z > 0.07 && t < 1 ? smoothstep(1, 0.72, t) * smoothstep(0.0098 * lipShape, 0.0072 * lipShape, Math.abs(y - my + (y < my ? 0.0008 : 0)) + t * 0.0045) : 0; };
  return layers(base, [red, (x, y, z) => near([0.043, -0.028, 0.066], 0.034)(x, y, z) * (0.4 + (o.ruddy ?? 0) * 0.5)], [red, (x, y, z) => near([0, -0.035, 0.105], 0.022)(x, y, z) * (0.45 + (o.ruddy ?? 0) * 0.5)],
    [red, (x, _y, z) => smoothstep(0.076, 0.088, Math.abs(x)) * (z < 0.03 ? 0.55 : 0)], ['#8a5a4c', (x, y, z) => near([0.03, -0.01, 0.08], 0.02)(x, y, z) * 0.34],
    [red, (x, y, z) => (noise(x * 60, y * 60, z * 60) * 0.5 + noise(x * 22, y * 22, z * 22)) * 0.16],
    ['#8b5a3c', (x, y, z) => smoothstep(0.66, 0.85, noise(x * 105 + 3, y * 105, z * 105)) * (o.spots ?? 0) * 0.6],
    ['#a8653f', (x, y, z) => smoothstep(0.5, 0.72, noise(x * 210 + 9, y * 210, z * 210)) * 0.8 * (o.freckles ?? 0) * smoothstep(0.034, 0.012, Math.abs(y + 0.02)) * smoothstep(0.05, 0.08, z)],
    [o.stubble ?? base, (_x, y, z) => smoothstep(-0.028, -0.055, y) * smoothstep(-0.02, 0.03, z) * 0.45], [lip, mouth]);
};
const moved = (p: Exclude<Part['color'], string>, at: V3, turn: V3): Part['color'] => { const g = [0, 1, 2].map((i) => place((x, y, z) => [x, y, z][i], at, turn)); return (x, y, z) => p(g[0](x, y, z), g[1](x, y, z), g[2](x, y, z)); };
/** Hair as overlapping locks. Each is a line of points in head space. */
const locks = (list: V3[][], r: number[], k = 0.004) => many(k, list.map((l) => tube(curve(l, 6), r.length === 7 ? r : Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * (r.length - 1), j = Math.min(r.length - 2, Math.floor(t)); return r[j] + (r[j + 1] - r[j]) * (t - j); }), 0.003)));
const flat = (f: Form): Form => f;
const brows = (on: Form, y: number, len: number, thick: number, seed: number, wild = 0) => { const R = rng(seed); return pair(many(0.0015, Array.from({ length: 26 }, (_, i) => { const t = i / 25, x = 0.0125 + t * len, yy = y + 0.0025 + Math.sin(t * 2.7 + 0.35) * 0.0042 - t * t * 0.0075 + (R() - 0.5) * 0.004 * thick, z = 0.0895 - t * t * 0.0245 - t * 0.003; const [root] = onto(on, [[x, yy, z]], -0.0004); return tube([root, [x + 0.005 + R() * 0.003, yy + (0.0035 - t * 0.005) * (1 + wild * R()), root[2] + 0.0012 - t * 0.0022 + wild * R() * 0.004]], [0.0017 * thick, 0.0007]); }))); };

/** The dark line where lashes meet the lid. */
const lashes = (r: number, open: number, thick: number, wing: number): Form => { const R = 0.019, h = R - open * 0.0062; return pair(tube(Array.from({ length: 13 }, (_, i) => { const dx = -0.0118 + (i / 12) * (0.0248 + wing), y = EYE[1] - 0.0006 - h + R * Math.sqrt(Math.max(0, 1 - (dx / (R * 1.06)) ** 2)), q = r + 0.0022; return [EYE[0] + 0.0005 + dx, y + (i > 10 ? wing * 0.5 : 0), EYE[2] + Math.sqrt(Math.max(0, q * q - Math.min(q * q * 0.86, dx * dx) - y * y)) + 0.0004] as V3; }), Array.from({ length: 13 }, (_, i) => thick * (0.45 + 0.55 * Math.sin(Math.min(1, i / 9) * 1.571)) * (i > 11 ? 0.4 : 1)), 0.0005).f); };
// ---- cloth helpers -----------------------------------------------------------------
export const round = (cx: number, cz: number, r: number) => (x: number, y: number, z: number): [number, number] => [Math.atan2(x - cx, z - cz) * r, y];
export const along = (a: V3, b: V3) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = [0, 1, 2].map((i) => (b[i] - a[i]) / l); return (x: number, y: number, z: number): [number, number] => { const t = (x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2], px = x - a[0] - d[0] * t, py = y - a[1] - d[1] * t, pz = z - a[2] - d[2] * t; return [Math.atan2(px, pz + py * 0.5) * 0.06, t]; }; };
export const chain = (a: V3, b: V3, c: V3, r: number[]): Form => blend(0.03, limb(a, b, r[0], r[1]), limb(b, c, r[1], r[2]));
/** Rings of slack where a sleeve is pushed up or a trouser leg stacks. */
export const stack = (f: Form, a: V3, b: V3, amp: number, n: number, seed: number): Form => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return (x, y, z) => { const d = f(x, y, z); if (Math.abs(d) > 0.03) return d; const t = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / l / l, w = smoothstep(-0.05, 0.12, t) * smoothstep(1.08, 0.9, t); return d - amp * w * Math.sin(t * n * 6.283 + noise(x * 9 + seed, y * 9, z * 9) * 3.2); }; };

// ---- Genzo, harbourmaster ----------------------------------------------------------
export function genzo(): Person {
  const H: V3 = [0, 1.545, 0.035], T: V3 = [0.05, 0.1, 0.02], sR: V3 = [-0.172, 1.372, 0], eR: V3 = [-0.285, 1.105, -0.035], wR: V3 = [-0.29, 0.875, 0.075], sL: V3 = [0.172, 1.372, 0], eL: V3 = [0.335, 1.14, 0.01], wL: V3 = [0.155, 1.205, 0.195];
  const skin = complexion('#ac7150', '#99412d', '#8d4a3c', { ruddy: 0.3, spots: 0.4, stubble: '#9c8778' }, 0.85, 0.35);
  const F = face({ jaw: 1.14, cheek: 1, brow: 1.22, nose: [1.3, 1.06, 0.004], lips: 0.85, smile: 0.35, age: 0.85, fat: 0.5, eye: { open: 0.68, r: 0.0122 } });
  const torso = blend(0.06, ball([0, 1.235, -0.005], [0.195, 0.2, 0.135]), ball([0, 1.06, 0.045], [0.186, 0.17, 0.166]), pair(limb([0.03, 1.405, -0.015], [0.15, 1.37, -0.005], 0.046, 0.058)), limb([0, 0.93, 0.01], [0, 1.02, 0.02], 0.16, 0.17));
  const sleeveR = chain(sR, eR, [-0.288, 0.91, 0.058], [0.06, 0.054, 0.043]), sleeveL = chain(sL, eL, [0.185, 1.197, 0.175], [0.06, 0.054, 0.044]);
  const cable: Form = (x, y, z) => { const u = Math.atan2(x, z) * 0.18, c = Math.abs(((u / 0.048 + 100.5) % 1) - 0.5); return z > -0.2 ? Math.max(0, 1 - c * 4.2) * (0.004 + 0.0022 * Math.sin(y * 105 + (Math.floor(u / 0.048 + 100.5) % 2) * 2)) : 0; };
  const knit: Form = rumple(blend(0.026, torso, sleeveR, sleeveL), 0.0045, 7, 13, 7);
  const cuffs = blend(0.004, aim(blend(0.004, ring([0, 0.008, 0], 0.042, 0.041, 0.0115), ring([0, -0.012, 0], 0.042, 0.041, 0.0115)), [-0.288, 0.913, 0.056], [-0.02, -1, 0.42], [0, 0, 1]), aim(blend(0.004, ring([0, 0.008, 0], 0.042, 0.041, 0.0115), ring([0, -0.012, 0], 0.042, 0.041, 0.0115)), [0.193, 1.195, 0.167], [-0.18, 0.05, 0.19], [0, 1, 0]));
  const legs = blend(0.05, pair(limb([0.092, 0.88, 0], [0.118, 0.5, 0.015], 0.112, 0.093)), pair(limb([0.118, 0.5, 0.015], [0.128, 0.26, -0.005], 0.093, 0.082)), ball([0, 0.93, 0.01], [0.182, 0.12, 0.152]));
  const shell = grow(torso, 0.0125);
  const bibCut: Form = (x, y, z) => { const top = z > 0 ? 1.255 - 0.4 * Math.max(0, Math.abs(x) - 0.105) - Math.max(0, Math.abs(x) - 0.12) * 3.2 : 1.02 + Math.max(0, 0.1 - Math.abs(x)) * 1.4; return (y - top) * 0.45; };
  const bib = rumple(blend(0.03, both(0.006, shell, bibCut), legs), 0.0062, 8, 11, 8, 4);
  const strap: Form = both(0.004, grow(torso, 0.0165), (x, y, z) => Math.max(Math.abs(Math.abs(x) - 0.1 + (z < 0 ? smoothstep(1.4, 1.1, y) * 0.07 : 0)) - 0.0185, 1.18 - y, -(torso(x, y, z) + 0.004)));
  const boot = (s: number): Form => { const c = blend(0.035, limb([0.13, 0.345, -0.012], [0.132, 0.1, -0.022], 0.079, 0.056), limb([0.132, 0.062, -0.03], [0.147, 0.05, 0.135], 0.052, 0.05), ball([0.145, 0.055, 0.12], [0.055, 0.05, 0.07])); const o = cut(0.004, both(0.006, c, above(0.006)), limb([0.13, 0.42, -0.012], [0.13, 0.31, -0.012], 0.075, 0.066)); const w = blend(0.004, o, ring([0.13, 0.346, -0.012], 0.079, 0.079, 0.0065)); return s > 0 ? stack(w, [0.13, 0.3, -0.01], [0.132, 0.09, 0], 0.0032, 3, 1) : place(stack(w, [0.13, 0.3, -0.01], [0.132, 0.09, 0], 0.0032, 3, 7), [0, 0, 0], [0, 0, 0], true); };
  const sole = pair(both(0.004, blend(0.02, limb([0.132, 0.018, -0.032], [0.147, 0.018, 0.13], 0.057, 0.055), ball([0.147, 0.018, 0.12], [0.06, 0.04, 0.074])), box([0.14, 0.013, 0.05], [0.09, 0.013, 0.2], 0.003)));
  const R = rng(5), beard: V3[][] = [];
  for (let i = 0; i < 120; i++) { const a = (R() - 0.5) * 2.5, row = R(), y = -0.05 - row * 0.05 + Math.abs(a) * 0.028, rad = 0.0785 - Math.abs(a) * 0.004, x = Math.sin(a) * 0.063, z = 0.006 + Math.cos(a) * rad - row * 0.006, l = 0.052 + R() * 0.03 - Math.abs(a) * 0.017; if (row < 0.28 && Math.abs(a) < 0.42) continue; beard.push([[x, y, z], [x * 1.13, y - l * 0.45, z + 0.013], [x * 0.98 + (R() - 0.5) * 0.013, y - l, z + 0.002 + R() * 0.009]]); }
  const tache: V3[][] = []; for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, t = (i >> 1) / 16; tache.push([[s * (0.002 + t * 0.021), -0.049 - t * 0.003, 0.0955 - t * 0.008], [s * (0.013 + t * 0.022), -0.0565 - t * 0.003, 0.0975 - t * 0.013], [s * (0.022 + t * 0.022 + R() * 0.004), -0.067 - t * 0.006 - R() * 0.004, 0.09 - t * 0.019]]); }
  const side: V3[][] = []; for (let i = 0; i < 90; i++) { const a = 1.25 + (i / 89) * 3.78, y = 0.028 - R() * 0.045; side.push([[Math.sin(a) * 0.074, y + 0.028, -0.012 + Math.cos(a) * 0.092], [Math.sin(a) * 0.081, y, -0.013 + Math.cos(a) * 0.099], [Math.sin(a) * 0.079, y - 0.026 - R() * 0.014, -0.012 + Math.cos(a) * 0.098]]); }
  const cap = blend(0.012, both(0.012, ball([0, 0.07, -0.014], [0.101, 0.058, 0.115]), above(0.056)), both(0.004, cut(0.003, ball([0, 0.06, -0.012], [0.0895, 0.12, 0.107]), ball([0, 0.06, -0.012], [0.083, 0.112, 0.1])), box([0, 0.052, 0], [0.2, 0.0165, 0.2], 0.004)));
  const peak = both(0.003, cut(0.002, place(ball([0, 0, 0], [0.083, 0.03, 0.075]), [0, 0.028, 0.077], [0.32, 0, 0]), place(ball([0, -0.0048, 0], [0.083, 0.03, 0.075]), [0, 0.028, 0.077], [0.32, 0, 0])), (_x, y, z) => Math.max(0.052 - z, 0.03 - y));
  const badge = blend(0.002, ring([0, 0, 0], 0.0085, 0.0085, 0.0018), limb([0, 0, -0.008], [0, 0, 0.012], 0.0016), limb([-0.007, 0, 0.006], [0.007, 0, 0.006], 0.0015));
  const head = place(F, H, T), hr = aim(hand(1.12, [1.35, 1.35, 1.35, 1.3], [0.15, 0, 1.1], 1.16), wR, [-0.02, -1, 0.3], [1, 0, 0.35], true), hl = aim(hand(1.12, [0.62, 0.66, 0.7, 0.75], [0.95, 0, -0.15], 1.16), wL, [-0.95, 0.12, 0.12], [-0.1, 0.1, -1], false);
  const X = bound, HB = bound(-0.13, H[1] - 0.16, -0.12, 0.13, H[1] + 0.15, 0.19);
  const rope: V3[] = [[-0.312, 0.79, 0.115], [-0.312, 0.755, 0.118], [-0.312, 0.7, 0.12]];
  const net: ReturnType<typeof tube>[] = [], fc: V3 = [-0.312, 0.585, 0.12], fr = 0.098;
  for (let i = 0; i < 8; i++) for (const s of [1, -1]) net.push(tube(Array.from({ length: 13 }, (_, j) => { const t = (j / 12) * Math.PI, a = (i / 8) * 6.283 + s * t * 0.75; return [fc[0] + Math.sin(a) * Math.sin(t) * fr, fc[1] + Math.cos(t) * fr, fc[2] + Math.cos(a) * Math.sin(t) * fr] as V3; }), 0.0032, 0.002));
  net.push(tube(rope, 0.0062), tube([[-0.27, 0.8, 0.09], [-0.312, 0.79, 0.115], [-0.35, 0.8, 0.135]], 0.0062), { f: ball(rope[2], [0.014, 0.011, 0.014]), c: rope[2], r: 0.015 });
  return {
    height: 1.72, glass: { at: fc, r: fr - 0.003 }, bones: { hips: [0, 0.92, 0], spine: [0, 1.02, 0], head: [0, 1.44, 0.01], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: [-0.312, 0.79, 0.115] },
    eyes: [-1, 1].map((s) => { const e = pt([s * EYE[0], EYE[1], EYE[2]], H, T); return { at: e, r: 0.0122, iris: '#5d6b62', lid: '#b27a5a' }; }),
    parts: [
      { form: blend(0.02, head, limb([0, 1.36, -0.01], [0, 1.47, 0.01], 0.066, 0.06)), ...HB, cell: 0.0021, color: moved(skin as never, H, T), kind: 'skin', bind: neckBind(1.38, 1.44) },
      { form: place(locks(beard, [0.006, 0.0068, 0.0015], 0.0035), H, T), ...X(-0.12, 1.34, 0, 0.12, 1.54, 0.19), cell: 0.0025, color: layers('#b9b0a4', ['#8c857d', (x, y, z) => noise(x * 60, y * 9, z * 60) * 0.8 + 0.2], ['#e6e0d5', (_x, y) => smoothstep(1.46, 1.39, y) * 0.5]), kind: 'hair', bind: 'head' },
      { form: place(blend(0.002, locks(tache, [0.0042, 0.0046, 0.001], 0.0025)), H, T), ...X(-0.07, 1.44, 0.07, 0.07, 1.53, 0.17), cell: 0.0021, color: '#cbc3b7', kind: 'hair', bind: 'head' },
      { form: place(locks(side, [0.005, 0.006, 0.0015], 0.0035), H, T), ...X(-0.11, 1.48, -0.13, 0.11, 1.62, 0.08), cell: 0.003, color: '#a09890', kind: 'hair', bind: 'head' },
      { form: place(brows(F, 0.0225, 0.036, 1.5, 3, 0.9), H, T), ...X(-0.07, 1.53, 0.05, 0.07, 1.61, 0.18), cell: 0.0012, color: '#a89f94', kind: 'hair', bind: 'head' },
      { form: place(lashes(0.0122, 0.68, 0.0009, 0), H, T), ...X(-0.07, 1.51, 0.05, 0.07, 1.57, 0.16), cell: 0.0011, color: '#5b4338', kind: 'hair', bind: 'head' },
      { form: place(rumple(cap, 0.0022, 22, 16, 22), H, T), ...X(-0.13, 1.56, -0.15, 0.13, 1.71, 0.17), cell: 0.0032, color: '#2b3c52', kind: 'cotton', bind: 'head' },
      { form: place(peak, H, T), ...X(-0.11, 1.53, 0.05, 0.11, 1.63, 0.22), cell: 0.0024, color: '#1d232b', kind: 'leather', bind: 'head' },
      { form: place(place(badge, [0, 0.081, 0.1035], [1.2, 0, 0]), H, T), ...X(-0.02, 1.6, 0.08, 0.02, 1.67, 0.17), cell: 0.0014, color: '#c8a24c', kind: 'metal', bind: 'head' },
      { form: (x, y, z) => { const d = knit(x, y, z); return Math.abs(d) < 0.03 ? d - (y > 0.98 && Math.abs(x) < 0.17 ? cable(x, y, z) : 0) : d; }, ...X(-0.168, 0.9, -0.2, 0.15, 1.47, 0.24), cell: 0.0048, color: '#c9bc9f', kind: 'knit', bind: spineBind(0.95, 1.1), uv: round(0, 0, 0.18) },
      { form: knit, ...X(-0.38, 0.88, -0.12, -0.155, 1.47, 0.14), cell: 0.005, color: '#c9bc9f', kind: 'knit', bind: armBind('R', sR, eR), uv: along(sR, eR) },
      { form: knit, ...X(0.13, 1.04, -0.12, 0.42, 1.47, 0.24), cell: 0.005, color: '#c9bc9f', kind: 'knit', bind: armBind('L', sL, eL), uv: along(sL, eL) },
      { form: cuffs, ...X(-0.35, 0.85, -0.01, -0.22, 0.97, 0.13), cell: 0.0035, color: '#bfb193', kind: 'knit', bind: 'foreR', uv: round(-0.288, 0.056, 0.045) },
      { form: cuffs, ...X(0.13, 1.12, 0.09, 0.27, 1.27, 0.24), cell: 0.0035, color: '#bfb193', kind: 'knit', bind: 'foreL', uv: (x, y, z) => [Math.atan2(y - 1.195, z - 0.167) * 0.045, x] },
      { form: blend(0.006, ring([0, 1.42, 0.004], 0.071, 0.07, 0.0185), ring([0, 1.446, 0.012], 0.067, 0.067, 0.017)), ...X(-0.11, 1.38, -0.1, 0.11, 1.49, 0.12), cell: 0.0035, color: '#c4b798', kind: 'knit', bind: neckBind(1.42, 1.52), uv: round(0, 0, 0.07) },
      { form: bib, ...X(-0.26, 0.18, -0.22, 0.26, 1.28, 0.26), cell: 0.0056, color: layers('#c98d2c', ['#a56f22', (_x, y) => smoothstep(0.6, 0.3, y) * 0.5], ['#e0ad54', (x, y, z) => smoothstep(0.3, 0.7, noise(x * 11, y * 11, z * 11)) * 0.45], ['#6d5433', (x, y, z) => smoothstep(0.35, 0.75, noise(x * 17 + 5, y * 9, z * 17)) * smoothstep(0.8, 0.35, y) * 0.7]), kind: 'rubber', bind: spineBind(0.92, 1.1) },
      { form: strap, ...X(-0.16, 1.17, -0.2, 0.16, 1.47, 0.22), cell: 0.0036, color: '#7d5a2a', kind: 'leather', bind: 'spine' },
      { form: pair(both(0.003, grow(torso, 0.024), box([0.1, 1.225, 0.15], [0.0165, 0.0165, 0.1], 0.004))), ...X(-0.13, 1.2, 0.05, 0.13, 1.25, 0.22), cell: 0.0025, color: '#b8a378', kind: 'metal', bind: 'spine' },
      { form: both(0.004, grow(torso, 0.0215), (x, y, z) => Math.max(box([0, 1.12, 0.2], [0.066, 0.055, 0.2], 0.01)(x, y, z), -(torso(x, y, z) - 0.005))), ...X(-0.08, 1.05, 0.05, 0.08, 1.19, 0.26), cell: 0.0035, color: '#bd8227', kind: 'rubber', bind: 'spine' },
      { form: boot(1), ...X(0.03, 0, -0.12, 0.23, 0.37, 0.22), cell: 0.005, color: '#23312e', kind: 'rubber', bind: 'hips' }, { form: boot(-1), ...X(-0.23, 0, -0.12, -0.03, 0.37, 0.22), cell: 0.005, color: '#23312e', kind: 'rubber', bind: 'hips' },
      { form: sole, ...X(-0.23, -0.002, -0.12, 0.23, 0.03, 0.22), cell: 0.0045, color: '#8c8061', kind: 'rubber', bind: 'hips' },
      { form: hr, ...X(-0.38, 0.74, 0.0, -0.2, 0.92, 0.2), cell: 0.0027, color: layers('#a46a49', ['#9c4f3b', (x, y, z) => noise(x * 50, y * 50, z * 50) * 0.35 + 0.1]), kind: 'skin', bind: 'foreR' },
      { form: hl, ...X(-0.04, 1.1, 0.1, 0.2, 1.31, 0.27), cell: 0.0027, color: layers('#a46a49', ['#9c4f3b', (x, y, z) => noise(x * 50, y * 50, z * 50) * 0.35 + 0.1]), kind: 'skin', bind: 'foreL' },
      { form: many(0.002, net), ...X(-0.43, 0.47, 0.0, -0.2, 0.83, 0.24), cell: 0.0026, color: '#8f7d59', kind: 'straw', bind: 'prop' },
    ],
  };
}
export const pt = (p: V3, at: V3, turn: V3): V3 => { const [a, b, c] = turn; void c; const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); // Rx * Ry * Rz
  let [x, y, z] = p; [x, y] = [x * cc - y * sc, x * sc + y * cc]; [x, z] = [x * cb + z * sb, -x * sb + z * cb]; [y, z] = [y * ca - z * sa, y * sa + z * ca]; return [x + at[0], y + at[1], z + at[2]]; };

// ---- Haru, next door ----------------------------------------------------------------
export function haru(): Person {
  const H: V3 = [0, 1.232, 0.142], T: V3 = [0.02, -0.12, 0.06], sR: V3 = [-0.135, 1.055, 0.055], eR: V3 = [-0.225, 0.865, 0.045], wR: V3 = [-0.168, 0.79, 0.232], sL: V3 = [0.135, 1.055, 0.055], eL: V3 = [0.225, 0.865, 0.045], wL: V3 = [0.168, 0.79, 0.232];
  const skin = complexion('#c9946f', '#b75c44', '#a4574a', { ruddy: 0.5, spots: 0.65 }, 0.75, 1);
  const F = face({ jaw: 0.95, cheek: 1.1, brow: 0.86, nose: [1.08, 0.96, -0.003], lips: 0.72, smile: 1, age: 1, fat: 0.9, eye: null });
  const torso = blend(0.06, ball([0, 0.93, 0.0], [0.15, 0.165, 0.13]), ball([0, 0.78, 0.0], [0.155, 0.13, 0.135]), pair(limb([0.03, 1.075, 0.045], [0.105, 1.05, 0.05], 0.04, 0.046)), ball([0, 1.0, -0.02], [0.13, 0.1, 0.11]));
  const puff = (s: number): Form => { const S: V3 = s < 0 ? sR : sL, E: V3 = s < 0 ? eR : eL, W: V3 = s < 0 ? wR : wL; const m: V3 = [(E[0] * 0.35 + W[0] * 0.65), (E[1] * 0.35 + W[1] * 0.65), (E[2] * 0.35 + W[2] * 0.65)]; return stack(chain(S, E, m, [0.052, 0.063, 0.041]), E, m, 0.004, 2.5, s * 5); };
  const skirt: Form = (x, y, z) => { const t = clamp((0.86 - y) / 0.42, 0, 1), a = Math.atan2(x, z + 0.005), r = 0.15 + t * 0.052 + Math.sin(a * 11 + noise(x * 6, y * 3, z * 6) * 2.2) * 0.0085 * t, R = Math.hypot(x / 1.08, (z + 0.005) / 0.94); return Math.max((Math.abs(R - r + 0.0085) - 0.0085) * 0.9, 0.44 - y + Math.sin(a * 5) * 0.004, y - 0.86); };
  const smock = rumple(blend(0.03, torso, puff(-1), puff(1)), 0.005, 12, 8, 12, 2);
  const leg = (s: number): Form => { const f = blend(0.03, limb([s * 0.07, 0.62, -0.005], [s * 0.078, 0.33, 0.008], 0.092, 0.083), limb([s * 0.078, 0.33, 0.008], [s * 0.077, 0.145, -0.005], 0.083, 0.052)); return rumple(stack(f, [s * 0.077, 0.4, 0], [s * 0.077, 0.13, 0], 0.0055, 2.6, s * 3), 0.0045, 16, 6, 16, s * 4); };
  const sock = pair(blend(0.02, limb([0.077, 0.17, -0.006], [0.077, 0.07, -0.008], 0.037, 0.034), limb([0.077, 0.052, -0.02], [0.084, 0.046, 0.088], 0.032, 0.029), ball([0.085, 0.045, 0.09], [0.036, 0.022, 0.036])));
  const cleft = cut(0.003, sock, pair(box([0.069, 0.055, 0.115], [0.0022, 0.05, 0.032], 0.002)));
  const zori = pair(both(0.004, blend(0.01, limb([0.078, 0.013, -0.045], [0.086, 0.013, 0.1], 0.042, 0.047)), box([0.08, 0.0135, 0.03], [0.09, 0.0125, 0.2], 0.004)));
  const thong = pair(blend(0.004, tube(curve([[0.0685, 0.03, 0.108], [0.066, 0.069, 0.075], [0.044, 0.04, 0.035]], 6), 0.0052).f, tube(curve([[0.0685, 0.03, 0.108], [0.085, 0.074, 0.07], [0.12, 0.036, 0.035]], 6), 0.0052).f));
  const R = rng(9), hair: V3[][] = [];
  for (let i = 0; i < 150; i++) { const a = -2.4 + (i / 149) * 4.8, l = R() * 0.004, f = Math.cos(a); hair.push([[Math.sin(a) * 0.0725, 0.034 + Math.max(0, f) * 0.03 - Math.max(0, -f) * 0.045, -0.008 + f * 0.0865], [Math.sin(a) * (0.0725 + l), 0.09, -0.024 + f * (0.072 + l)], [Math.sin(a) * 0.042, 0.12 + l, -0.044 + f * 0.034], [Math.sin(a) * 0.012, 0.119, -0.06 + f * 0.012]]); }
  const bun: V3[][] = []; for (let i = 0; i < 26; i++) { const p = (i / 26) * 6.283; bun.push(Array.from({ length: 5 }, (_, j) => { const t = (j / 4) * 2.9 + 0.12, a = p + t * 0.9; return [Math.sin(a) * Math.sin(t) * 0.036, 0.137 + Math.cos(t) * 0.028, -0.062 + Math.cos(a) * Math.sin(t) * 0.036] as V3; })); }
  const wisps: V3[][] = []; for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; wisps.push([[s * 0.07, 0.03, 0.026], [s * (0.08 + R() * 0.004), 0.0, 0.03 + R() * 0.01], [s * (0.077 + R() * 0.01), -0.03 - R() * 0.02, 0.022 + R() * 0.012]]); }
  const skull = ball([0, 0.036, -0.014], [0.0855, 0.0965, 0.108]);
  const scarf = both(0.004, rumple(skull, 0.0016, 14, 30, 14), (x, y, z) => Math.max(0.046 - y + z * 0.2, y - 0.084 - z * 0.2, -skull(x, y, z) - 0.012));
  const knot = blend(0.008, ball([0.012, 0.094, 0.0915], [0.0125, 0.0105, 0.0105]), place(ball([0, 0, 0], [0.026, 0.0105, 0.006]), [0.038, 0.105, 0.086], [0.2, 0.3, 0.5]), place(ball([0, 0, 0], [0.024, 0.01, 0.006]), [-0.013, 0.107, 0.09], [0.2, -0.3, -0.62]));
  const bc: V3 = [0, 0.8, 0.265], basket: Form = (x, y, z) => { const X = x / 1.22, Z = z - bc[2], a = Math.atan2(X, Z), r = Math.hypot(X, Z), t = (y - 0.705) / 0.15, R0 = 0.108 + t * 0.018, band = Math.floor(y / 0.0115), weave = Math.cos(a * 22 + (band % 2) * Math.PI) * 0.0032 + Math.cos(((y / 0.0115) % 1) * 6.283) * -0.0016; return Math.max((Math.abs(r - R0) - 0.0035 - weave) * 0.72, 0.703 - y, y - 0.855); };
  const rim = place(blend(0.003, ring([0, 0, 0], 0.155, 0.126, 0.0075), ring([0, -0.012, 0], 0.155, 0.126, 0.0055)), [0, 0.857, bc[2]]), base = both(0.003, ball([0, 0.71, bc[2]], [0.135, 0.03, 0.112]), below(0.713));
  const fruit: { f: Form; c: V3; r: number }[] = [], leaves: { f: Form; c: V3; r: number }[] = []; [[0, 0.885, 0.0], [0.066, 0.872, 0.035], [-0.064, 0.873, 0.03], [0.055, 0.87, -0.04], [-0.058, 0.868, -0.042], [0.0, 0.865, 0.072], [0.0, 0.862, -0.075], [0.107, 0.856, 0.0], [-0.107, 0.856, -0.006], [0.02, 0.937, 0.022], [-0.034, 0.929, -0.02]].forEach(([x, y, z], i) => { const c: V3 = [x, y, bc[2] + z], r = 0.0345 + (i % 3) * 0.0017, tilt: V3 = [R() * 0.8 - 0.4, 0, R() * 0.8 - 0.4]; fruit.push({ f: place(cut(0.006, ball([0, 0, 0], [r, r * 0.84, r]), ball([0, r * 0.92, 0], r * 0.2)), c, tilt), c, r }); if (i === 0 || i > 8 || i === 5) { leaves.push(tube([[x, y + r * 0.7, bc[2] + z], [x + 0.004, y + r * 0.98, bc[2] + z]], 0.0022)); const q: V3 = [x + 0.017, y + r * 0.95, bc[2] + z + 0.008]; leaves.push({ f: place(ball([0, 0, 0], [0.02, 0.0024, 0.009]), q, [0.3, i, 0.25]), c: q, r: 0.021 }); } });
  const hr = aim(hand(0.94, [0.5, 0.5, 0.52, 0.55], [0.5, 0, 0.5], 1), wR, [0.12, -0.3, 0.42], [0.85, 0.5, 0.1], true), hl = aim(hand(0.94, [0.5, 0.5, 0.52, 0.55], [0.5, 0, 0.5], 1), wL, [-0.12, -0.3, 0.42], [-0.85, 0.5, 0.1], false);
  const X = bound, head = place(F, H, T), hm = layers('#bf8963', ['#b9695a', (x, y, z) => noise(x * 50, y * 50, z * 50) * 0.35 + 0.1], ['#8f6044', (x, y, z) => smoothstep(0.6, 0.8, noise(x * 90, y * 90, z * 90)) * 0.5]);
  const collar = blend(0.004, tube(curve([[-0.052, 1.125, 0.02], [-0.045, 1.1, 0.105], [0.018, 1.035, 0.158]], 8), 0.0135).f, tube(curve([[0.052, 1.125, 0.02], [0.045, 1.1, 0.105], [-0.018, 1.035, 0.158]], 8), 0.0135).f, tube(curve([[-0.052, 1.125, 0.02], [0, 1.14, -0.028], [0.052, 1.125, 0.02]], 8), 0.0135).f);
  const elastic = blend(0.004, aim(ring([0, 0, 0], 0.039, 0.039, 0.0068), [wR[0] * 0.7 + eR[0] * 0.3, wR[1] * 0.7 + eR[1] * 0.3, wR[2] * 0.7 + eR[2] * 0.3], [wR[0] - eR[0], wR[1] - eR[1], wR[2] - eR[2]], [0, 1, 0]), aim(ring([0, 0, 0], 0.039, 0.039, 0.0068), [wL[0] * 0.7 + eL[0] * 0.3, wL[1] * 0.7 + eL[1] * 0.3, wL[2] * 0.7 + eL[2] * 0.3], [wL[0] - eL[0], wL[1] - eL[1], wL[2] - eL[2]], [0, 1, 0]));
  const fore = pair(limb([0.187, 0.815, 0.17], wL, 0.026, 0.021));
  const white = layers('#d8cfbc', ['#b8ab92', (x, y, z) => smoothstep(0.1, 0.7, noise(x * 8, y * 8, z * 8)) * 0.4], ['#e0a45c', (x, y, z) => near([0.06, 0.68, 0.19], 0.05, false)(x, y, z) * 0.35]);
  return {
    height: 1.42, bones: { hips: [0, 0.72, 0], spine: [0, 0.8, 0], head: [0, 1.13, 0.08], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: bc },
    parts: [
      { form: blend(0.018, head, limb([0, 1.05, 0.05], [0, 1.16, 0.105], 0.05, 0.046)), ...X(-0.12, 1.07, 0, 0.12, 1.37, 0.28), cell: 0.0021, color: moved(skin as never, H, T), kind: 'skin', bind: neckBind(1.09, 1.14) },
      { form: place(locks(hair, [0.0045, 0.0055, 0.005, 0.003], 0.003), H, T), ...X(-0.12, 1.2, -0.02, 0.12, 1.4, 0.27), cell: 0.0027, color: layers('#cfc9c0', ['#97908a', (x, y, z) => noise(x * 70, y * 9, z * 70) * 0.7]), kind: 'hair', bind: 'head' },
      { form: place(blend(0.004, locks(bun, [0.004, 0.0085, 0.009, 0.0085, 0.004], 0.003), ball([0, 0.136, -0.062], [0.036, 0.027, 0.036])), H, T), ...X(-0.07, 1.31, 0, 0.07, 1.43, 0.15), cell: 0.0026, color: layers('#d5cfc6', ['#a09890', (x, y, z) => noise(x * 60, y * 30, z * 60) * 0.7]), kind: 'hair', bind: 'head' },
      { form: place(locks(wisps, [0.0018, 0.002, 0.0006], 0.001), H, T), ...X(-0.12, 1.15, 0.1, 0.12, 1.28, 0.22), cell: 0.0018, color: '#d9d3ca', kind: 'hair', bind: 'head' },
      { form: place(brows(F, 0.0225, 0.032, 0.95, 4), H, T), ...X(-0.08, 1.23, 0.17, 0.08, 1.29, 0.27), cell: 0.0012, color: '#b3aba2', kind: 'hair', bind: 'head' },
      { form: place(pair(tube(onto(F, curve([[0.0175, -0.0055, 0.0815], [0.025, -0.0008, 0.0855], [0.033, 0.0004, 0.085], [0.0405, -0.003, 0.0795], [0.047, -0.0085, 0.071]], 12), 0.0002), [0.0005, 0.0009, 0.0012, 0.0014, 0.0014, 0.0014, 0.0014, 0.0014, 0.0014, 0.0013, 0.0012, 0.001, 0.0006], 0.0005).f), H, T), ...X(-0.08, 1.19, 0.17, 0.08, 1.27, 0.26), cell: 0.0011, color: '#4a3028', kind: 'hair', bind: 'head' },
      { form: place(blend(0.006, scarf, knot), H, T), ...X(-0.12, 1.24, 0, 0.12, 1.39, 0.28), cell: 0.0025, color: '#33517e', kind: 'cotton', print: 'dots', bind: 'head', uv: (x, y, z) => [Math.atan2(x, z - 0.13) * 0.09, y] },
      { form: collar, ...X(-0.09, 1.0, -0.06, 0.09, 1.17, 0.19), cell: 0.0033, color: '#6b4a78', kind: 'cotton', print: 'kasuri', bind: 'spine' },
      { form: smock, ...X(-0.142, 0.72, -0.18, 0.125, 1.14, 0.18), cell: 0.0045, color: white, kind: 'cotton', bind: spineBind(0.74, 0.88) },
      { form: smock, ...X(-0.32, 0.72, -0.18, -0.128, 1.14, 0.22), cell: 0.0045, color: white, kind: 'cotton', bind: armBind('R', sR, eR) },
      { form: smock, ...X(0.108, 0.72, -0.18, 0.32, 1.14, 0.22), cell: 0.0045, color: white, kind: 'cotton', bind: armBind('L', sL, eL) },
      { form: skirt, ...X(-0.25, 0.42, -0.24, 0.25, 0.87, 0.24), cell: 0.0048, color: white, kind: 'cotton', bind: spineBind(0.74, 0.95) },
      { form: both(0.004, grow(skirt, 0.004), box([0.085, 0.63, 0.17], [0.05, 0.048, 0.08], 0.008)), ...X(0.02, 0.56, 0.08, 0.15, 0.7, 0.25), cell: 0.0035, color: '#dfd6c4', kind: 'cotton', bind: 'hips' },
      { form: leg(1), ...X(-0.03, 0.09, -0.13, 0.19, 0.6, 0.13), cell: 0.0048, color: '#5c3f6b', kind: 'cotton', print: 'kasuri', bind: 'hips', uv: round(0.077, 0, 0.085) }, { form: leg(-1), ...X(-0.19, 0.09, -0.13, 0.03, 0.6, 0.13), cell: 0.0048, color: '#5c3f6b', kind: 'cotton', print: 'kasuri', bind: 'hips', uv: round(-0.077, 0, 0.085) },
      { form: cleft, ...X(-0.14, 0.018, -0.07, 0.14, 0.18, 0.14), cell: 0.0033, color: '#e9e3d6', kind: 'cotton', bind: 'hips' },
      { form: zori, ...X(-0.15, -0.002, -0.1, 0.15, 0.03, 0.16), cell: 0.0036, color: '#b08e58', kind: 'straw', bind: 'hips' }, { form: thong, ...X(-0.14, 0.02, 0, 0.14, 0.09, 0.13), cell: 0.0024, color: '#a83a32', kind: 'cotton', bind: 'hips' },
      { form: elastic, ...X(-0.25, 0.75, 0.1, -0.12, 0.87, 0.24), cell: 0.0027, color: '#ddd5c4', kind: 'cotton', bind: 'foreR' }, { form: elastic, ...X(0.12, 0.75, 0.1, 0.25, 0.87, 0.24), cell: 0.0027, color: '#ddd5c4', kind: 'cotton', bind: 'foreL' },
      { form: blend(0.008, hr, fore), ...X(-0.25, 0.66, 0.14, -0.05, 0.85, 0.4), cell: 0.0025, color: hm, kind: 'skin', bind: 'foreR' }, { form: blend(0.008, hl, fore), ...X(0.05, 0.66, 0.14, 0.25, 0.85, 0.4), cell: 0.0025, color: hm, kind: 'skin', bind: 'foreL' },
      { form: blend(0.004, basket, rim, base), ...X(-0.19, 0.69, 0.11, 0.19, 0.88, 0.42), cell: 0.0029, color: layers('#b88f52', ['#8a6433', (x, y, z) => noise(x * 40, y * 90, z * 40) * 0.6 + 0.15]), kind: 'straw', bind: 'prop' },
      { form: many(0.001, fruit), ...X(-0.16, 0.8, 0.13, 0.16, 0.99, 0.4), cell: 0.0032, color: layers('#e8811c', ['#f0a632', (x, y, z) => noise(x * 14, y * 14, z * 14) * 0.7], ['#8a9a32', (x, y, z) => smoothstep(0.45, 0.8, noise(x * 12 + 7, y * 12, z * 12)) * 0.5]), kind: 'fruit', bind: 'prop' },
      { form: many(0.001, leaves), ...X(-0.08, 0.9, 0.2, 0.09, 1.0, 0.38), cell: 0.0018, color: '#3f6b35', kind: 'leather', bind: 'prop' },
    ],
  };
}

// ---- Mika, came for a weekend -------------------------------------------------------
export function mika(): Person {
  const H: V3 = [0.004, 1.532, 0.03], T: V3 = [0.03, 0.16, -0.09], sR: V3 = [-0.148, 1.335, 0], eR: V3 = [-0.245, 1.105, 0.045], wR: V3 = [-0.175, 1.265, 0.235], sL: V3 = [0.148, 1.342, 0], eL: V3 = [0.25, 1.1, -0.03], wL: V3 = [0.17, 0.99, 0.155];
  const skin = complexion('#d8a07e', '#c4654f', '#a84a45', { freckles: 0.9, ruddy: -0.25 }, 1.05, 0.55);
  const F = face({ jaw: 0.82, cheek: 0.95, brow: 0.74, nose: [0.82, 0.92, -0.003], lips: 0.82, smile: 0.8, age: 0, fat: 0.42, eye: { open: 1.12, r: 0.0138 } });
  const torso = blend(0.06, ball([0, 1.2, -0.005], [0.145, 0.17, 0.102]), ball([0.01, 1.02, 0], [0.128, 0.14, 0.1]), pair(limb([0.03, 1.366, -0.012], [0.122, 1.338, -0.005], 0.034, 0.043)), pair(ball([0.062, 1.225, 0.065], [0.056, 0.055, 0.045])));
  const R = rng(12);
  // An indigo hanten, a size too big and never done up
  const hang: Form = (x, y, z) => { const t = clamp((1.2 - y) / 0.42, 0, 1), a = Math.atan2(x, z), r = 0.158 + t * 0.03 + Math.sin(a * 7 + noise(x * 5, y * 3, z * 5) * 2.6) * 0.0075 * t; return Math.max((Math.hypot(x / 1.12, z / 0.8) - r) * 0.82, y - 1.25); };
  const coatBody = blend(0.05, grow(torso, 0.015), hang), open: Form = (x, y, z) => Math.max(Math.abs(x + 0.004) - (0.05 + Math.max(0, 1.22 - y) * 0.075 - Math.max(0, y - 1.27) * 0.1), 0.0 - z);
  const slR = stack(chain(sR, eR, [-0.198, 1.21, 0.18], [0.056, 0.064, 0.066]), eR, [-0.198, 1.21, 0.18], 0.005, 2, 2), slL = stack(chain(sL, eL, [0.19, 1.025, 0.105], [0.056, 0.064, 0.067]), eL, [0.19, 1.025, 0.105], 0.005, 2, 6);
  const mouthR = limb([-0.206, 1.19, 0.16], [-0.165, 1.29, 0.27], 0.047, 0.056), mouthL = limb([0.2, 1.04, 0.09], [0.15, 0.965, 0.19], 0.047, 0.056);
  const solid = rumple(blend(0.03, coatBody, slR, slL), 0.0052, 9, 9, 9, 8);
  const coat = cut(0.004, cut(0.004, cut(0.005, cut(0.004, both(0.005, solid, above(0.8)), both(0.001, grow(torso, 0.003), above(1.0))), both(0.01, blend(0.03, torso, (x, y, z) => hang(x, y, z) + 0.019), below(1.1))), open), blend(0.002, mouthR, mouthL));
  const lapel: Form = both(0.004, (x, y, z) => Math.abs(solid(x, y, z) - 0.003) - 0.0065, (x, y, z) => Math.max(open(x, y, z) - 0.028, -open(x, y, z) - 0.004, 0.8 - y, -0.02 - z));
  const tee = rumple(blend(0.03, torso, limb([0, 1.35, -0.006], [0, 1.385, 0.0], 0.062, 0.058)), 0.0032, 16, 9, 16, 1);
  const trousers = (() => { const leg = (s: number, kx: number, kz: number, fx: number, fz: number): Form => rumple(stack(cut(0.004, both(0.004, blend(0.03, limb([s * 0.075, 0.88, 0], [kx, 0.52, kz], 0.098, 0.084), limb([kx, 0.52, kz], [fx, 0.16, fz], 0.084, 0.098)), above(0.2)), limb([fx, 0.24, fz], [fx, 0.1, fz], 0.066, 0.078)), [kx, 0.6, 0], [fx, 0.2, 0], 0.005, 2.2, s), 0.006, 12, 5, 12, s * 3); return blend(0.03, leg(1, 0.1, 0.02, 0.1, -0.01), leg(-1, -0.098, 0.035, -0.135, 0.05), ball([0, 0.92, 0], [0.135, 0.11, 0.108])); })();
  const shoe = (s: number, x: number, z: number, turn: number): { up: Form; so: Form } => { const up = blend(0.022, limb([0, 0.15, -0.01], [0, 0.075, -0.012], 0.041, 0.038), limb([0, 0.05, -0.02], [s * 0.006, 0.044, 0.1], 0.038, 0.037), ball([s * 0.006, 0.042, 0.11], [0.041, 0.034, 0.048])); return { up: place(cut(0.004, both(0.004, up, above(0.02)), limb([0, 0.2, -0.01], [0, 0.14, -0.01], 0.034, 0.03)), [x, 0, z], [0, turn, 0]), so: place(both(0.004, blend(0.01, limb([0, 0.02, -0.024], [s * 0.006, 0.02, 0.11], 0.044, 0.046)), box([0, 0.0155, 0.04], [0.09, 0.0155, 0.2], 0.005)), [x, 0, z], [0, turn, 0]) }; };
  const s1 = shoe(1, 0.1, -0.01, 0.18), s2 = shoe(-1, -0.14, 0.05, -0.35);
  const hair: V3[][] = [];
  for (let i = 0; i < 230; i++) { const a = (i / 230) * 6.283 + R() * 0.05, f = Math.cos(a), front = f > 0.45, j = R(), sx = Math.sin(a), rx = 0.077 + j * 0.009, rz = 0.097 + j * 0.008; if (front) { const s = sx > -0.12 ? 1 : -1, t = Math.abs(sx + 0.12); void s; void t; hair.push([[-0.01 + sx * 0.02, 0.126, 0.0], [sx * 0.05, 0.109 + j * 0.005, -0.012 + f * 0.078], [sx * 0.074, 0.066, -0.012 + f * 0.106], [sx * 0.078 + 0.008, 0.022 + j * 0.02 + (sx > 0.55 ? -0.03 : 0), -0.012 + f * 0.1085]]); } else { const len = -0.075 - j * 0.026 + (f < -0.3 ? 0.004 : -0.006); hair.push([[sx * 0.015 - 0.008, 0.127, -0.014 + f * 0.012], [sx * rx * 0.68, 0.112 + j * 0.004, -0.014 + f * rz * 0.66], [sx * (rx + 0.001), 0.066, -0.012 + f * (rz + 0.001)], [sx * (rx + 0.006), 0.01, -0.012 + f * (rz + 0.004)], [sx * (rx + 0.011 + j * 0.008), len * 0.65, -0.01 + f * (rz + 0.006)], [sx * (rx - 0.004 - j * 0.012), len, -0.006 + f * (rz - 0.008)]]); } }
  const under = both(0.01, ball([0, 0.036, -0.016], [0.08, 0.087, 0.099]), (_x, y, z) => Math.max(z - 0.05 - Math.max(0, y - 0.06) * 0.7, -0.05 - y));
  const brush = (() => { const a: V3 = [-0.114, 1.312, 0.365], b: V3 = [-0.03, 1.43, 0.355], m = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; return { stick: tube([m(-0.55), m(0.2), m(0.75)], [0.0028, 0.0058, 0.0044]).f, band: limb(m(0.74), m(0.9), 0.0052, 0.0058), tip: tube([m(0.9), m(1.02), m(1.18)], [0.0062, 0.0078, 0.001]).f }; })();
  const pc: V3 = [0.175, 0.955, 0.262], pt2: V3 = [0.95, 0.15, -0.12];
  const board = place(cut(0.002, both(0.0025, blend(0.02, ball([0, 0, 0], [0.135, 0.5, 0.098]), ball([0.08, 0, 0.03], [0.07, 0.5, 0.07])), box([0, 0, 0], [0.3, 0.0042, 0.3], 0.002)), limb([-0.055, -0.05, -0.05], [-0.055, 0.05, -0.05], 0.015)), pc, pt2);
  const blobs = ['#c8402f', '#e9b22f', '#f0ebdc', '#2f6fa8', '#3d7d5a', '#d9785b'].map((c, i) => { const a = 0.2 + i * 0.62, p: V3 = [Math.cos(a) * 0.092 + 0.012, 0.004, Math.sin(a) * 0.062 + 0.012]; return { c, f: place(blend(0.006, ball(p, [0.0165, 0.0072, 0.014]), ball([p[0] + 0.008, 0.006, p[2] + 0.005], [0.008, 0.0062, 0.007])), pc, pt2) }; });
  const hr = aim(hand(0.98, [0.55, 0.85, 1.05, 1.15], [0.35, 0, 0.75], 0.92), wR, [0.32, 0.32, 0.86], [0.75, -0.55, 0.1], true), hl = aim(hand(0.98, [0.55, 0.58, 0.6, 0.62], [0.35, 0, 0.6], 0.92), wL, [-0.05, -0.42, 0.75], [-0.35, 0.75, 0.5], false);
  const foreR = limb([-0.205, 1.2, 0.165], wR, 0.029, 0.0215), foreL = limb([0.195, 1.035, 0.1], wL, 0.029, 0.0215), band = blend(0.004, pair(limb([0, 0, 0], [0.001, 0, 0], 0.001)));
  void band; void flat;
  const X = bound, head = place(F, H, T), hm = layers('#cf9673', ['#cb7a66', (x, y, z) => noise(x * 50, y * 50, z * 50) * 0.3 + 0.08], ['#2f6fa8', (x, y, z) => smoothstep(0.45, 0.6, noise(x * 75 + 2, y * 75, z * 75)) * 0.75]);
  const indigo = layers('#2e4a72', ['#4d6f99', (x, y, z) => smoothstep(0.0, 0.8, noise(x * 10, y * 7, z * 10)) * 0.55], ['#22365a', (x, y, z) => smoothstep(0.2, 0.7, noise(x * 16 + 4, y * 16, z * 16)) * 0.5]);
  const scarf = place(both(0.003, ball([0, 0.036, -0.014], [0.0915, 0.0985, 0.1105]), (_x, y, z) => Math.abs(y - 0.082 - z * 0.12) - 0.0115), H, T);
  void scarf;
  return {
    height: 1.66, bones: { hips: [0, 0.92, 0], spine: [0, 1.02, 0], head: [0, 1.42, 0.005], armR: sR, foreR: eR, armL: sL, foreL: eL, prop: wR },
    eyes: [-1, 1].map((s) => ({ at: pt([s * EYE[0], EYE[1], EYE[2]], H, T), r: 0.0138, iris: '#6b4a26', lid: '#dba98b' })),
    parts: [
      { form: blend(0.018, head, limb([0, 1.35, -0.005], [0.002, 1.46, 0.008], 0.05, 0.047)), ...X(-0.12, 1.36, -0.1, 0.12, 1.67, 0.17), cell: 0.0021, color: moved(skin as never, H, T), kind: 'skin', bind: neckBind(1.38, 1.44) },
      { form: place(blend(0.006, locks(hair, [0.0055, 0.0075, 0.0078, 0.006, 0.0012], 0.003), under), H, T), ...X(-0.15, 1.4, -0.14, 0.15, 1.69, 0.17), cell: 0.0027, color: layers('#7c3a22', ['#b25f35', (x, y, z) => noise(x * 70, y * 8, z * 70) * 0.8], ['#4f2316', (_x, y) => smoothstep(1.52, 1.44, y) * 0.5]), kind: 'hair', bind: 'head' },
      { form: place(brows(F, 0.0225, 0.03, 0.85, 6), H, T), ...X(-0.08, 1.53, 0.05, 0.08, 1.59, 0.16), cell: 0.0012, color: '#6b321f', kind: 'hair', bind: 'head' },
      { form: place(lashes(0.0138, 1.12, 0.0013, 0.0022), H, T), ...X(-0.08, 1.5, 0.05, 0.08, 1.57, 0.16), cell: 0.0011, color: '#2a1712', kind: 'hair', bind: 'head' },
      { form: tee, ...X(-0.17, 0.95, -0.13, 0.17, 1.44, 0.15), cell: 0.0045, color: '#d6cab0', kind: 'cotton', print: 'stripe', bind: spineBind(0.95, 1.1) },
      { form: coat, ...X(-0.152, 0.79, -0.18, 0.138, 1.43, 0.18), cell: 0.0044, color: indigo, kind: 'cotton', print: 'splash', bind: spineBind(0.86, 1.1) },
      { form: coat, ...X(-0.36, 0.79, -0.18, -0.142, 1.43, 0.27), cell: 0.0044, color: indigo, kind: 'cotton', print: 'splash', bind: armBind('R', sR, eR) }, { form: coat, ...X(0.115, 0.79, -0.18, 0.36, 1.43, 0.24), cell: 0.0044, color: indigo, kind: 'cotton', bind: armBind('L', sL, eL) },
      { form: lapel, ...X(-0.16, 0.79, -0.03, 0.16, 1.43, 0.2), cell: 0.0034, color: '#1d2b45', kind: 'cotton', bind: spineBind(0.86, 1.1) },
      { form: trousers, ...X(-0.26, 0.19, -0.16, 0.24, 1.02, 0.17), cell: 0.0055, color: layers('#c9bda3', ['#b3a68a', (x, y, z) => smoothstep(0, 0.8, noise(x * 9, y * 9, z * 9)) * 0.45]), kind: 'cotton', print: 'splash', bind: spineBind(0.9, 1.1), uv: round(0, 0, 0.15) },
      { form: blend(0.003, s1.up), ...X(0.0, 0.015, -0.1, 0.22, 0.2, 0.2), cell: 0.0034, color: layers('#c8432f', ['#efe6d4', (_x, y) => smoothstep(0.034, 0.03, y)]), kind: 'cotton', bind: 'hips' }, { form: s2.up, ...X(-0.28, 0.015, -0.06, -0.06, 0.2, 0.26), cell: 0.0034, color: '#c8432f', kind: 'cotton', bind: 'hips' },
      { form: blend(0.002, s1.so, s2.so), ...X(-0.29, -0.002, -0.1, 0.22, 0.034, 0.26), cell: 0.004, color: '#efe6d4', kind: 'rubber', bind: 'hips' },
      { form: blend(0.004, limb([0.1, 0.12, -0.02], [0.1, 0.24, -0.015], 0.036, 0.041), limb([-0.14, 0.12, 0.04], [-0.138, 0.24, 0.045], 0.036, 0.041)), ...X(-0.2, 0.1, -0.08, 0.16, 0.26, 0.1), cell: 0.004, color: layers('#4f8a86', ['#e0a92e', (x) => (x > 0 ? 1 : 0)]), kind: 'knit', bind: 'hips' } as Part,
      { form: blend(0.01, hr, foreR), ...X(-0.26, 1.16, 0.12, -0.03, 1.42, 0.43), cell: 0.0025, color: hm, kind: 'skin', bind: 'foreR' }, { form: blend(0.01, hl, foreL), ...X(0.03, 0.86, 0.06, 0.25, 1.08, 0.36), cell: 0.0025, color: hm, kind: 'skin', bind: 'foreL' },
      { form: brush.stick, ...X(-0.2, 1.22, 0.33, 0.0, 1.46, 0.4), cell: 0.0022, color: '#b5402f', kind: 'leather', bind: 'foreR' }, { form: brush.band, ...X(-0.1, 1.37, 0.33, 0, 1.45, 0.38), cell: 0.002, color: '#c9c4b8', kind: 'metal', bind: 'foreR' }, { form: brush.tip, ...X(-0.08, 1.38, 0.33, 0.02, 1.49, 0.38), cell: 0.002, color: '#2f6fa8', kind: 'leather', bind: 'foreR' },
      { form: board, ...X(0.0, 0.8, 0.13, 0.36, 1.12, 0.4), cell: 0.0032, color: layers('#a87443', ['#7d4f2a', (x, y, z) => noise(x * 25, y * 90, z * 25) * 0.6 + 0.1]), kind: 'leather', bind: 'foreL' },
      ...blobs.map((b): Part => ({ form: b.f, ...X(0.0, 0.8, 0.13, 0.36, 1.12, 0.4), cell: 0.0026, color: b.c, kind: 'fruit', bind: 'foreL' })),
    ],
  };
}
