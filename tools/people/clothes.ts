import { ARM_OUT, armAt, body, flank, FORE, hem, legs, only, SHOULDER, span, trunk, UPPER, type Bind, type Look, type PRINT, type Stuff } from '../../src/player/rig';
import type { Part, Pieces, Stroke } from './kinds';
import { mixHex, shaded, tone } from './head';
import { aim, ball, blend, both, box, clamp, curve, cut, grow, hand, layers, lerp, limb, noise, onto, pair, place, ring, rumple, smoothstep, tube, type Form, type Paint, type V3 } from './shapes';

type Print = keyof typeof PRINT;
/** A stitched seam or edge: a shallow groove following a rule across a surface. */
const seam = (f: Form, where: Form, w = 0.0026, d = 0.0017): Form => (x, y, z) => { const v = f(x, y, z); if (Math.abs(v) > 0.02) return v; const q = where(x, y, z) / w; return q > 3 || q < -3 ? v : v + d * Math.exp(-q * q); };
/** Folds that stack up across a sleeve or a trouser leg. */
const folds = (f: Form, along: Form, mid: number, spread: number, amp: number, seed: number, n = 95): Form => (x, y, z) => { const d = f(x, y, z); if (Math.abs(d) > 0.03) return d; const t = along(x, y, z) - mid, w = Math.exp(-((t / spread) ** 2)); return w < 0.02 ? d : d - amp * w * Math.sin(t * n + noise(x * 11 + seed, y * 11, z * 11) * 2.6); };
const shell = (f: Form, inner: number, outer: number): Form => (x, y, z) => { const d = f(x, y, z); return Math.max(d - outer, inner - d); };

export function clothes(L: Look): Pieces {
  const parts: Part[] = [], strokes: Stroke[] = [], g = L.girth ?? 1, fat = Math.max(0, g - 1), b = L.broad ?? 1, fem = L.bust ? 1 : 0, kid = !!L.child, w = span(L), wears = L.wears ?? [];
  const outfit = L.outfit ?? 'overalls', cut_ = L.cut ?? 'straight', layer = L.layer, long = L.sleeves === 'long' || outfit === 'robe' || outfit === 'coat', top = L.top ?? '#e9e2d0', bottoms = L.bottoms ?? '#43597a', accent = L.accent ?? '#a8402f', skin = L.skin ?? '#e2b08c', shoe = L.shoes ?? '#3c5247';
  const print: Print = L.pattern ?? 'none', A = body(L), B = trunk, H = hem, flat = (x: number, y: number, z: number): [number, number] => [Math.atan2(x, z) * 0.155, y];
  const add = (form: Form, min: V3, max: V3, cell: number, stuff: Stuff, paint: Paint, bind: Bind, more: Partial<Part> = {}) => parts.push({ form, min, max, cell, stuff, paint, bind, ...more });
  const sin = Math.sin(ARM_OUT), cos = Math.cos(ARM_OUT), down: V3 = [sin, -cos, 0], arm = (d: number): V3 => [...armAt(L, d), 0] as unknown as V3;
  /** Distance across the arm, up and outwards; and down it, on either side. */
  const across: Form = (x, y) => (Math.abs(x) - w) * cos + (y - SHOULDER) * sin;
  const reach: Form = (x, y) => (Math.abs(x) - w) * sin - (y - SHOULDER) * cos;
  const round = (r: number) => (x: number, y: number, z: number): [number, number] => [Math.atan2(z, (Math.abs(x) - w) * cos + (y - SHOULDER) * sin) * r, reach(x, y, z)];
  const T = 0.93 + fat * 0.7 + (b - 1) * 1.1 - (fem ? 0.05 : 0); // how stout the limbs are

  // ---- the body under it all ----
  const Z = fat * 0.17; // a belly goes forward
  const torso = blend(0.062, ball([0, 1.178, -0.006], [0.134 * b * (1 + fat * 0.45), 0.163, 0.097 * (1 + fat * 1.1)]), ball([0, 1.035, Z], [(fem ? 0.112 : 0.12) * g, 0.135, 0.092 + fat * 0.3]), pair(limb([0.03, 1.338, -0.012], [w - 0.02, SHOULDER - 0.006, -0.003], 0.034, 0.039 * Math.sqrt(T))), ball([0, 0.945, Z * 0.8], [(fem ? 0.129 : 0.124) * g, 0.1, 0.098 + fat * 0.26]), ...(fem ? [pair(ball([0.056, 1.19, 0.055 + fat * 0.12], [0.052, 0.05, 0.043]))] : []));

  const over = (from: number, to: number) => shell(torso, from - 0.013, to);

  // ---- shirt ----
  const robe = outfit === 'robe', elbow = L.sleeves === 'elbow', end = long ? UPPER + FORE - 0.026 : elbow ? 0.222 : 0.165, hemR = elbow ? 0.0688 : 0.0595, flareOut = robe ? 0.034 : 0;
  const tube1 = long ? blend(0.02, ball(arm(0.028), [0.0505 * T, 0.056 * T, 0.05 * T]), limb(arm(0.012), arm(UPPER), 0.044 * T, 0.0455 * T + flareOut * 0.55), limb(arm(UPPER), arm(UPPER + FORE), 0.0455 * T + flareOut * 0.55, 0.0365 * T + flareOut)) : blend(0.02, ball(arm(0.028), [0.0505 * T, 0.056 * T, 0.05 * T]), limb(arm(0.012), arm(elbow ? 0.24 : 0.2), (elbow ? 0.05 : 0.046) * T, (elbow ? 0.0685 : 0.0605) * T));
  const slack = robe ? limb([...armAt(L, 0.3), 0] as unknown as V3, [armAt(L, 0.43)[0] - 0.02, armAt(L, 0.43)[1] - 0.026, 0], 0.036, 0.055) : null;
  const sleeve = pair(both(0.005, slack ? blend(0.04, tube1, slack) : tube1, (x, y, z) => reach(x, y, z) - end));
  // The body of a shirt keeps only the root of each sleeve, or there'd be some left behind when an arm goes up
  const root = (f: Form): Form => both(0.006, f, (x, y, z) => reach(x, y, z) - 0.065), bodice = rumple(folds(blend(0.032, torso, root(sleeve)), (_x, y) => y, 1.0, 0.05, 0.0024, 5, 70), 0.0042, 5, 7, 5, Math.round(g * 40));
  let shirt = blend(0.032, torso, sleeve);
  if (long) shirt = folds(folds(shirt, reach, UPPER, 0.055, 0.0034, 3), reach, end - 0.03, 0.035, 0.0022, 8, 150);
  shirt = rumple(folds(shirt, (_x, y) => y, 1.0, 0.05, 0.0024, 5, 70), 0.0042, 5, 7, 5, Math.round(g * 40));
  const neckHole = both(0.01, elbow ? limb([0, 1.376, 0.008], [0, 1.5, 0.02], 0.047, 0.07) : limb([0, 1.35, 0.022], [0, 1.5, 0.026], 0.045, 0.07), (_x, y, z) => Math.min(-0.03 - z, 1.372 - y)), cloth = shaded(top), X1 = armAt(L, end)[0] + 0.09, Y1 = armAt(L, end)[1] - 0.09;
  const hid = !!layer?.match(/hanten|jacket|cardigan|puffer|raincoat/); // a shirt under something moves just as it does, so as not to poke through
  // Sleeves are cut separately from the body, so a stripe can follow the arm; they lap over it at the armhole
  const pipe = grow(sleeve, 0.008), lap = (f: Form): Form => (x, y, z) => { const d = Math.max(f(x, y, z), pipe(x, y, z)), e = Math.max(-0.014 - (Math.abs(x) - w), (robe ? -0.12 : -0.063) * T - across(x, y, z)); return d > -0.004 && e > -0.004 ? Math.hypot(d + 0.004, e + 0.004) - 0.004 : Math.max(d, e); };
  add(cut(0.006, both(0.006, robe ? both(0.006, grow(bodice, -0.0026), grow(torso, 0.012)) : grow(bodice, -0.0026), (x, y, z) => Math.max(0.93 - y, hid ? Math.abs(x) - w + 0.028 : -1, Math.min(reach(x, y, z) - 0.055, across(x, y, z) + 0.05 * T))), neckHole), [-w - 0.1, 0.9, -0.21], [w + 0.1, 1.4, 0.27], 0.0092, 'cloth', cloth, flank(L, hid ? 'jacket' : layer === 'vest' ? 'vest' : 'shirt'), { print, uv: flat });
  // A wide sleeve hangs well clear of the arm, and still goes where the arm goes
  const hung: Bind = robe ? (x, y, z) => { const d = Math.max(0, -0.06 - across(x, y, z)) * smoothstep(0.12, 0.24, reach(x, y, z)); return A(x + Math.sign(x) * d * cos, y + d * sin, z); } : A;
  if (!hid) add(lap(shirt), [-X1, Y1, -0.11], [X1, SHOULDER + 0.075, 0.11], 0.0085, 'cloth', cloth, hung, { print, uv: round(0.055) });
  const collared: boolean = !robe && !kid && !layer?.match(/hanten|tied|cook|puffer|raincoat/) && L.pattern !== 'stripe' && (outfit === 'trousers' || outfit === 'coat' || outfit === 'skirt' || print === 'check');
  if (!robe) {
    const cuffAt = (d: number, r: number, t: number) => pair(aim(ring([0, 0, 0], r, r, t), arm(d), down, [0, 0, 1]));
    if (hid) { /* up someone else's sleeve */ } else if (long) add(cuffAt(end - 0.004, 0.0372 * T + 0.001, 0.0078), [-X1, Y1 - 0.02, -0.07], [X1, Y1 + 0.19, 0.07], 0.0052, 'cloth', tone(top, -0.07), A);
    else add(blend(0.003, cuffAt(end - 0.013, hemR * T, elbow ? 0.0048 : 0.0074), cuffAt(end - 0.002, (hemR + 0.0003) * T, elbow ? 0.0048 : 0.0074)), [-X1, Y1, -0.09], [X1, Y1 + 0.2, 0.09], 0.0055, 'cloth', tone(top, -0.05), A);
    if (collared) {
      const stand: Form = (x, y, z) => { const t = clamp((y - 1.332) / 0.05, 0, 1), q = Math.hypot(x, (z - 0.006 - t * 0.005) * 0.98) - 0.0585 - t * 0.004; return Math.max(Math.hypot(q, Math.max(0, Math.abs(y - 1.352 + z * 0.22) - 0.021)) - 0.0052, z > 0 ? 0.005 + Math.max(0, 1.36 - y) * 0.2 - Math.abs(x) : -1); };
      const wing = both(0.003, over(0.003, 0.0145), (x, y, z) => { const ax = Math.abs(x); return Math.max(1.29 + (z < 0 ? 0.018 : 0) - Math.max(0, 0.05 - ax) * 0.35 - y, Math.hypot(ax, z - 0.006) - 0.098, z > 0 ? 0.008 + Math.max(0, 1.345 - y) * 0.32 - ax : -1); });
      add(blend(0.006, stand, wing), [-0.12, 1.25, -0.11], [0.12, 1.4, 0.13], 0.0052, 'cloth', outfit === 'coat' && !wears.includes('pens') ? '#efeae0' : tone(top, 0.06), B, { print, uv: flat });
    } else { const loop = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 6.283; return [Math.sin(a) * 0.063, 1.352 - (Math.cos(a) * 0.5 + 0.5) * 0.02, 0.004 + Math.cos(a) * 0.064] as V3; }); if (elbow) add((x, y, z) => Math.hypot(Math.hypot(x, z - 0.003) - 0.0575 - (1.36 - y) * 0.22, Math.max(0, Math.abs(y - 1.3425 + z * 0.26) - 0.0085)) - 0.0058, [-0.09, 1.28, -0.1], [0.09, 1.41, 0.11], 0.0046, 'cloth', tone(top, -0.05), B);
      else add(tube(onto(torso, loop, 0.0015), 0.0066, 0.002).f, [-0.09, 1.29, -0.1], [0.09, 1.39, 0.11], 0.0048, 'cloth', tone(top, -0.05), B); }
  }

  // ---- arms and hands ----
  if (!long || hid) add(both(0.003, pair(blend(0.018, limb(arm(0.05), arm(UPPER), 0.0445 * T, 0.0345 * T), limb(arm(UPPER), arm(UPPER + 0.075), 0.0345 * T, 0.037 * T), limb(arm(UPPER + 0.075), arm(UPPER + FORE + 0.012), 0.037 * T, 0.0232 * Math.sqrt(T)))), (x, y, z) => (!hid ? 0.125 : layer === 'hanten' ? 0.3 : 0.4) - reach(x, y, z)), [-armAt(L, 0.52)[0] - 0.03, armAt(L, 0.52)[1] - 0.03, -0.06], [armAt(L, 0.52)[0] + 0.03, 1.23, 0.06], 0.0072, 'skin', skin, A);
  const size = (0.955 + (b - 1) * 0.5 + fat * 0.2) * (fem ? 0.94 : 1.02), H1 = armAt(L, 0.7), H0 = armAt(L, 0.44);
  add(pair(blend(0.012, aim(hand(size, [0.36, 0.46, 0.54, 0.6], [0.5, 0, 0.42], fem ? 0.94 : 1.1), arm(UPPER + FORE + 0.004), down, [-cos, -sin, 0]), limb(arm(UPPER + FORE - 0.045), arm(UPPER + FORE + 0.004), 0.026 * Math.sqrt(T), 0.0232 * size))), [-H1[0] - 0.03, H1[1] - 0.02, -0.06], [H1[0] + 0.03, H0[1] + 0.03, 0.09], 0.0048, 'skin', layers(skin, [mixHex(skin, '#b85a44', 0.5), (x, y, z) => smoothstep(0.62, 0.68, reach(x, y, z)) * 0.35]), A);

  // ---- legs and feet ----
  const skirted = outfit === 'skirt', gowned = robe, boots = L.boots !== false && !skirted && !gowned, dungs = outfit === 'dungarees', loose = outfit === 'overalls' ? 1.05 : dungs ? 1.13 : 1, K = (0.66 + g * 0.34) * loose;
  const waist = blend(0.05, both(0.02, grow(torso, 0.009), (_x, y) => y - 1.06), ball([0, 0.9, Z * 0.35 - 0.006], [(fem ? 0.141 : 0.133) * (0.35 + g * 0.65), 0.108, 0.108 + fat * 0.2]));
  let trousers: Form | null = null;
  if (!skirted && !gowned) {
    const short = cut_ === 'shorts', wide = cut_ === 'wide', gathered = cut_ === 'gathered', ankle = short ? 0.53 : boots ? 0.27 : wide ? 0.215 : dungs ? 0.15 : 0.128, r3 = boots ? 0.037 : wide ? 0.094 : gathered ? 0.05 : 0.066 * loose, r2 = (wide ? 0.086 : gathered ? 0.088 : short ? 0.09 : 0.068) * K;
    const leg = pair(blend(0.035, limb([0.08, 0.86, -0.002], [wide || gathered || short ? 0.105 : 0.097, 0.475, 0.012], 0.09 * K, r2), gathered ? blend(0.03, limb([0.105, 0.475, 0.012], [0.102, 0.24, 0], r2, 0.075 * K), limb([0.102, 0.24, 0], [0.1, 0.1, -0.008], 0.075 * K, 0.042)) : limb([wide ? 0.105 : 0.095, 0.475, 0.012], [wide ? 0.108 : 0.1, wide ? 0.2 : 0.1, -0.008], r2, r3)));
    let pants = rumple(folds(folds(blend(0.04, waist, leg), (_x, y) => y, 0.475, 0.06, 0.002, 2, 80), (_x, y) => y, ankle + 0.035, 0.05, 0.003, 6, 105), 0.0048, 5, 7, 5, 3);
    if (outfit === 'overalls' || dungs) {
      const bib: Form = (x, y, z) => { const A = Math.abs(x), t = z > 0 ? 1.21 - Math.max(0, A - 0.084 * b) * 3.2 : 1.035 + Math.max(0, 0.08 - A) * 1.2; return (y - t) * 0.45; };
      pants = blend(0.03, both(0.007, grow(torso, 0.0115), bib), pants);
      pants = seam(seam(pants, (x, y, z) => (z > 0 && y > 0.78 && y < 0.99 ? x : 1)), (_x, y) => y - 0.995, 0.003, 0.0018);
    } else pants = both(0.005, seam(pants, (x, y, z) => (z > 0 && y > 0.8 && y < 0.93 ? x : 1)), (_x, y) => y - 0.985);
    pants = seam(pants, (x, y) => (y < 0.86 ? Math.abs(x) - lerp(0.166, 0.158, clamp((0.86 - y) / 0.7, 0, 1)) * K : 1), 0.0024, 0.0014);
    pants = both(0.012, pants, (x, y) => 0.008 - Math.abs(x) - Math.max(0, y - 0.735) * 1.5);
    add(both(0.004, pants, (_x, y) => ankle - y), [-0.27, ankle - 0.02, -0.22], [0.27, 1.26, 0.3], 0.0098, 'cloth', shaded(bottoms), (x, y, z) => (y > 0.93 ? B(x, y, z) : legs(x, y, z)), wears.includes('paint') ? { print: 'paint' } : {});
    if (dungs) {
      // Turned up twice, so the roll stands proud
      const roll = pair(both(0.007, limb([0.0985, 0.3, 0], [0.1, 0.05, -0.012], r3 + 0.0125, r3 + 0.0125), (_x, y) => Math.abs(y - ankle - 0.02) - 0.026)), mouth = pair(limb([0.1, 0.2, -0.004], [0.1, 0.06, -0.01], r3 - 0.006, r3 - 0.006));
      add(cut(0.004, seam(roll, (_x, y) => y - ankle - 0.037, 0.0022, 0.0014), mouth), [-0.22, ankle - 0.02, -0.12], [0.22, ankle + 0.06, 0.12], 0.0062, 'cloth', shaded(tone(bottoms, 0.13)), legs);
      trousers = pants;
    } else if (!boots || short) { const cuffed = (outfit === 'overalls' || wide) && !short, turn = pair(both(0.004, short ? limb([0.102, 0.6, 0.01], [0.105, 0.475, 0.012], r2 + 0.006, r2 + 0.007) : limb([wide ? 0.107 : 0.0985, 0.3, 0], [wide ? 0.108 : 0.1, 0.05, -0.012], (gathered ? 0.043 : r3) + 0.0075, (gathered ? 0.043 : r3) + 0.0075), (_x, y) => Math.abs(y - ankle - (cuffed ? 0.018 : 0.006)) - (cuffed ? 0.023 : 0.013))); add(turn, [-0.23, ankle - 0.03, -0.13], [0.23, ankle + 0.06, 0.13], 0.0062, 'cloth', cuffed ? tone(bottoms, 0.3) : tone(bottoms, -0.08), legs); }
    if ((outfit === 'trousers' && !layer && cut_ !== 'gathered')) { add(both(0.004, grow(both(0.02, blend(0.05, waist, torso), (_x, y) => Math.abs(y - 0.975) - 0.1), 0.0055), (_x, y) => Math.abs(y - 0.972) - 0.0145), [-0.22, 0.94, -0.17], [0.22, 1.0, 0.27], 0.0068, 'hide', '#4a3527', B); add(both(0.002, grow(blend(0.05, waist, torso), 0.011), (x, y, z) => Math.max(Math.max(Math.abs(x) - 0.019, Math.abs(y - 0.972) - 0.0155), 0.011 - Math.max(Math.abs(x), Math.abs(y - 0.972) + 0.003), -z)), [-0.03, 0.945, 0.03], [0.03, 1.0, 0.28], 0.0038, 'metal', '#b99a55', B); }
  }
  if (skirted || cut_ === 'shorts' || cut_ === 'wide') add(pair(blend(0.03, limb([0.078, 0.7, 0], [0.095, 0.475, 0.01], 0.066, 0.0455), ball([0.095, 0.475, 0.022], [0.038, 0.042, 0.034]), limb([0.095, 0.475, 0.006], [0.098, 0.33, -0.012], 0.0445, 0.047), limb([0.098, 0.33, -0.012], [0.1, 0.08, -0.008], 0.047, 0.0275))), [-0.15, 0.06, -0.08], [0.15, 0.64, 0.09], 0.0072, 'skin', skin, legs);
  const [sockL, sockR] = L.socks ?? ['#f0eadc', '#f0eadc'];
  if (cut_ === 'wide' || cut_ === 'shorts' || dungs) for (const [side, c] of [[1, sockL], [-1, sockR]] as const) { const leg = both(0.003, limb([side * 0.098, 0.33, -0.012], [side * 0.1, 0.07, -0.008], 0.0505, 0.0345), (_x, y) => Math.max(y - (boots ? 0.36 : 0.205), 0.06 - y)); add(blend(0.002, leg, aim(ring([0, 0, 0], 0.0445, 0.0445, 0.0055), [side * 0.099, boots ? 0.35 : 0.2, -0.01], [0, -1, 0], [0, 0, 1])), [side * 0.1 - 0.065, 0.05, -0.08], [side * 0.1 + 0.065, 0.38, 0.06], 0.0055, 'knit', c, legs); }
  else if (skirted || (outfit === 'apron' && fem)) { /* ankle socks */ add(pair(both(0.003, limb([0.1, 0.17, -0.008], [0.1, 0.07, -0.008], 0.0365, 0.034), (_x, y) => Math.max(y - 0.132, 0.06 - y))), [-0.14, 0.05, -0.06], [0.14, 0.14, 0.05], 0.0058, 'cloth', '#f0eadc', legs); }
  // Hidden standing up, seen when they sit
  if (gowned) add(pair(blend(0.02, limb([0.097, 0.42, 0], [0.098, 0.33, -0.012], 0.045, 0.045), limb([0.098, 0.33, -0.012], [0.1, 0.07, -0.008], 0.045, 0.036))), [-0.16, 0.05, -0.08], [0.16, 0.44, 0.07], 0.0075, 'cloth', shoe, legs, { ghost: true });
  feet(boots, shoe, gowned || (outfit === 'apron' && !!fem), skirted, add);

  // ---- outer layers ----
  const flare = (low: number, rx1: number, rz1: number, pleats: number, depth: number): Form => (x, y, z) => { const t = clamp((0.975 - y) / (0.975 - low), 0, 1), rx = lerp((fem ? 0.134 : 0.131) * (0.3 + g * 0.7), rx1, t ** 0.8), rz = lerp(0.107 + fat * 0.33, rz1, t ** 0.8), a = Math.atan2(x, z), k = Math.hypot(x / rx, z / rz); return (k - 1) * Math.min(rx, rz) * 0.94 + Math.sin(a * pleats + noise(x * 4, y * 2, z * 4) * 1.4) * depth * t; };
  const straps = (at: number, half: number, front: number, back: number, spread: number, color: Paint) => add(both(0.005, over(-0.004, 0.0152), (x, y, z) => Math.max(Math.abs(Math.abs(x) - at + (z < 0 ? smoothstep(1.33, 1.05, y) * spread : 0)) - half, (z > 0 ? front : back) - y)), [-0.15, 1.0, -0.17], [0.15, 1.41, 0.24], dungs ? 0.0044 : 0.0062, 'cloth', color, B);
  const pocket = (cx: number, cy: number, hx: number, hy: number, lift: number, color: Paint, more: Partial<Part> = {}) => add(both(0.004, over(0.004, lift), (x, y, z) => Math.max(box([cx, cy, 0.2], [hx, hy, 0.2], 0.01)(x, y, z), cy + hy - 0.013 < y && y < cy + hy - 0.0105 ? -0.0006 : -1)), [cx - hx - 0.02, cy - hy - 0.02, 0.02], [cx + hx + 0.02, cy + hy + 0.02, 0.32], 0.0058, 'cloth', color, B, more);
  /** Trousers with room to spare, for whatever hangs over them. */
  const under = blend(0.05, grow(waist, 0.012), pair(limb([0.08, 0.86, -0.002], [0.09, 0.62, 0.004], 0.09 * K + 0.011, 0.08 * K + 0.009)));
  /** Patch pockets, a buttoned front, double knees and a hammer loop, all outlined in stitching. */
  function workwear(pants: Form) {
    const bind: Bind = (x, y, z) => (y > 0.93 ? B(x, y, z) : legs(x, y, z)), thread = tone(bottoms, 0.42), S0 = 0.074 * b;
    const patch = (cx: number, cy: number, hx: number, hy: number, lift: number, twice: boolean, by = 0, side = 1, back = false) => {
      const f = back ? -1 : 1, out = (x: number, y: number) => Math.max(Math.abs((twice ? Math.abs(x) : x) - cx) - hx, Math.abs(y - cy) - hy), c = tone(bottoms, by);
      const paint = layers(c, [thread, (x, y) => { const d = -out(x, y), q = (d - 0.0075) / 0.0013; return Math.exp(-q * q) * 0.75; }], [tone(c, -0.3), (x, y) => smoothstep(0.004, 0, -out(x, y)) * 0.6]);
      add(both(0.003, shell(pants, -0.006, lift), (x, y, z) => Math.max(out(x, y), -z * f + 0.004)), [(twice ? -cx - hx : cx - hx) - 0.012, cy - hy - 0.012, back ? -0.24 : 0], [cx + hx + 0.012, cy + hy + 0.012, back ? 0 : 0.26], 0.0046 * side, 'cloth', paint, bind);
    };
    patch(0, 1.105, 0.058, 0.066, 0.0062, false, 0.05); // on the bib
    patch(0, 0.915, 0.0235, 0.088, 0.0062, false, 0.05); // buttoned front
    patch(0.102, 0.815, 0.052, 0.062, 0.0068, true, 0.05); // hips
    patch(0.1, 0.565, 0.054, 0.125, 0.0038, true, 0.03); // knees
    patch(0.075, 0.84, 0.045, 0.055, 0.0062, true, 0.05, 1, true); // behind
    const stud = (x: number, y: number, z: number, lift: number, r: number, paint = '#b9b2a4') => { const p = onto(pants, [[x, y, z]], lift)[0]; add(ball(p, [r, r, r * 0.75]), [p[0] - 0.014, p[1] - 0.014, p[2] - 0.014], [p[0] + 0.014, p[1] + 0.014, p[2] + 0.014], 0.0032, 'metal', paint, bind); };
    for (const y of [0.965, 0.89]) stud(0, y, 0.25, 0.0075, 0.0088);
    for (const s of [-1, 1]) for (const y of [1.0, 0.965]) stud(s * 0.22, y, 0.012, 0.002, 0.0078);
    // Zip across the bib pocket, and a woven label
    const zip = onto(pants, Array.from({ length: 9 }, (_, i) => [-0.046 + i * 0.0115, 1.152, 0.25] as V3), 0.0068);
    strokes.push({ pts: zip, r: [0.0024], stuff: 'metal', paint: '#6d6458', bind: B }, { pts: [zip[8], [zip[8][0] + 0.001, zip[8][1] - 0.017, zip[8][2] + 0.001]], r: [0.0026, 0.0018], stuff: 'metal', paint: '#cfc6b4', bind: B });
    add(both(0.0015, shell(pants, 0, 0.0088), box([0, 1.133, 0.2], [0.016, 0.0095, 0.2], 0.002)), [-0.024, 1.115, 0], [0.024, 1.15, 0.26], 0.003, 'cloth', layers('#e6cfa0', ['#a5532c', (x, y) => (Math.abs(y - 1.1335) < 0.0028 && Math.abs(x) < 0.0105 && Math.sin(x * 1500) > -0.4 ? 0.85 : 0)]), B);
    // Webbing straps with a slider, clipped to the corners of the bib
    const web = tone(bottoms, -0.2);
    straps(S0, 0.0135, 1.19, 1.03, 0.055, web);
    add(pair(both(0.002, over(0.004, 0.0205), (x, y, z) => Math.max(box([S0, 1.262, 0.2], [0.0185, 0.0095, 0.22], 0.003)(x, y, z), -box([S0, 1.262, 0.2], [0.0125, 0.0036, 0.3], 0.001)(x, y, z)))), [-0.12, 1.245, 0], [0.12, 1.28, 0.2], 0.0034, 'metal', '#5d4a3a', B);
    add(pair(blend(0.002, both(0.002, over(0.006, 0.0215), box([S0, 1.2, 0.2], [0.0165, 0.0065, 0.22], 0.003)), both(0.002, over(0.006, 0.0225), box([S0, 1.184, 0.2], [0.0095, 0.014, 0.22], 0.004)))), [-0.12, 1.16, 0], [0.12, 1.215, 0.24], 0.0034, 'metal', '#4a4138', B);
    // Hammer loop
    const at = onto(pants, [[0.2, 0.73, 0], [0.2, 0.62, 0]], 0.002), mid: V3 = [at[0][0] + 0.02, 0.675, 0.004];
    add(tube(curve([at[0], mid, at[1]], 8), 0.0062, 0.002).f, [0.13, 0.6, -0.03], [0.24, 0.75, 0.04], 0.0046, 'cloth', tone(bottoms, -0.1), bind);
  }
  if (trousers) workwear(trousers);
  if (outfit === 'overalls') {
    const S0 = 0.077 * Math.min(1.12, b);
    straps(S0, 0.0158, 1.15, 1.03, 0.055, tone(bottoms, -0.1));
    pocket(0, 1.105, 0.052 + fat * 0.05, 0.043, 0.0178, tone(bottoms, 0.08), wears.includes('paint') ? { print: 'paint' } : {});
    add(pair(both(0.003, over(0, 0.0205), limb([S0, 1.182, 0], [S0, 1.182, 0.35], 0.0128))), [-0.11, 1.16, 0.03], [0.11, 1.205, 0.25], 0.0042, 'metal', '#d3a24a', B);
  } else if (outfit === 'apron') {
    const low = 0.53, edge = shaded(accent), rz = 0.178 + fat * 0.22, f = blend(0.03, flare(low, 0.186 * (0.4 + g * 0.6), rz, 7, 0.0075), under);
    add((x, y, z) => Math.max(Math.abs(f(x, y, z) + 0.007) - 0.0105, low - y + Math.cos(x * 9) * 0.004, y - 0.978, -z - 0.035 + Math.abs(x) * 0.12), [-0.28, low - 0.03, -0.1], [0.28, 0.99, 0.34], 0.0075, 'cloth', edge, H);
    add(rumple(both(0.004, over(0.0015, 0.0135), (x, y, z) => Math.max(y - 1.185 + Math.abs(x) * 0.08, 0.95 - y, Math.abs(x) - 0.088 - Math.max(0, 1.09 - y) * 0.85, -z)), 0.0022, 6, 6, 6, 5), [-0.19, 0.93, 0], [0.19, 1.21, 0.33], 0.0072, 'cloth', edge, B);
    straps(0.072, 0.0135, 1.15, 0.97, 0.062, tone(accent, -0.09));
    const sash = blend(0.05, torso, both(0.01, f, (_x, y) => Math.abs(y - 0.975) - 0.03)), back = -(0.118 + fat * 0.2);
    add(both(0.004, grow(sash, 0.0105), (_x, y) => Math.abs(y - 0.972) - 0.0145), [-0.22, 0.945, -0.19], [0.22, 1.0, 0.33], 0.0065, 'cloth', tone(accent, -0.2), B);
    add(blend(0.006, ball([0, 0.972, back - 0.012], [0.017, 0.015, 0.013]), pair(place(ball([0, 0, 0], [0.045, 0.024, 0.0105]), [0.048, 0.98, back - 0.013], [0, 0.12, 0.32])), pair(limb([0.008, 0.964, back - 0.012], [0.032, 0.83, back - 0.03], 0.0075, 0.014))), [-0.12, 0.8, back - 0.06], [0.12, 1.02, back + 0.02], 0.0058, 'cloth', tone(accent, -0.09), B);
    add((x, y, z) => Math.max(Math.abs(f(x, y, z) + 0.004) - 0.0135, box([0, 0.79, 0.2], [0.075, 0.054, 0.3], 0.012)(x, y, z)), [-0.1, 0.72, 0.05], [0.1, 0.86, 0.36], 0.0066, 'cloth', tone(accent, 0.12), H);
  } else if (outfit === 'robe') {
    const kimono = bottoms === top, f = kimono ? flare(0.1, 0.15, 0.142, 3, 0.002) : flare(0.115, 0.205, 0.188, 13, 0.0105), obi = blend(0.05, torso, both(0.01, f, (_x, y) => Math.abs(y - 0.97) - 0.05));
    let gown: Form = (x, y, z) => Math.max(f(x, y, z), (kimono ? 0.075 : 0.1) - y, y - 0.985);
    if (kimono) gown = seam(gown, (x, y, z) => (z > 0 ? x - 0.045 - (0.95 - y) * 0.03 : 1), 0.0034, 0.0034);
    add(gown, [-0.26, 0.06, -0.24], [0.26, 1.0, 0.24], 0.0105, 'cloth', shaded(bottoms), H);
    const [mid, half] = kimono ? [1.02, 0.056] : [0.995, 0.026];
    add(seam(both(0.006, grow(obi, 0.0125), (_x, y) => Math.abs(y - mid) - half), (_x, y) => (kimono ? Math.abs(y - mid) - 0.02 : 1), 0.002, 0.0012), [-0.21, mid - 0.08, -0.18], [0.21, mid + 0.08, 0.26], 0.0075, 'cloth', shaded(accent), B);
    if (kimono) { add(blend(0.008, box([0, 1.045, -0.128], [0.066, 0.052, 0.02], 0.014), box([0, 0.985, -0.123], [0.042, 0.035, 0.016], 0.012)), [-0.09, 0.93, -0.17], [0.09, 1.12, -0.09], 0.0068, 'cloth', tone(accent, -0.08), B); add(both(0.003, grow(obi, 0.018), (_x, y) => Math.abs(y - mid) - 0.0058), [-0.21, mid - 0.02, -0.18], [0.21, mid + 0.02, 0.26], 0.0055, 'cloth', '#c8412e', B); }
    else add(blend(0.005, pair(place(ball([0, 0, 0], [0.034, 0.0135, 0.009]), [0.03, 0.995, 0.128 + fat * 0.3], [0, 0.2, 0.3])), ball([0, 0.992, 0.133 + fat * 0.3], [0.012, 0.014, 0.01]), pair(limb([0.006, 0.985, 0.132], [0.018, 0.84, 0.148], 0.006, 0.011))), [-0.08, 0.8, 0.08], [0.08, 1.03, 0.2], 0.0055, 'cloth', tone(accent, 0.12), B);
    // The collar crosses left over right
    for (const s of [-1, 1]) { const d0 = s > 0 ? 0.0135 : 0.0085; add(both(0.004, over(-0.002, d0), (x, y, z) => { const mark = Math.max(0, (y - 1.105) * 0.33); return Math.max(Math.abs(x * s - (z > 0 ? mark : 0.072) + 0.004) - 0.0165, (z > 0 ? mid : 1.3) - y, z < -0.02 ? 1.33 - y : -1); }), [-0.14, 1.0, -0.1], [0.14, 1.41, 0.2], 0.0055, 'cloth', kimono ? (s > 0 ? tone(top, 0.12) : '#f4efe4') : '#f4efe4', B); }
    add(both(0.003, (x, y, z) => Math.hypot(Math.hypot(x, z - 0.004) - 0.0605, Math.max(0, Math.abs(y - 1.362 + z * 0.25) - 0.016)) - 0.0062, (x, _y, z) => (z > 0.02 ? 0.03 - Math.abs(x) : -1)), [-0.09, 1.32, -0.09], [0.09, 1.41, 0.1], 0.0055, 'cloth', kimono ? tone(top, 0.12) : '#f4efe4', B);
  } else if (outfit === 'skirt') {
    const hang = L.longSkirt ? 0.3 : 0.46, f = flare(hang, 0.222, 0.208, 13, 0.0105);
    add((x, y, z) => Math.max(Math.abs(f(x, y, z) + 0.006) - 0.0098, hang - y, y - 0.985), [-0.27, hang - 0.03, -0.26], [0.27, 1.0, 0.26], 0.0078, 'cloth', shaded(bottoms), H);
    add(both(0.005, grow(blend(0.05, torso, both(0.01, f, (_x, y) => Math.abs(y - 0.975) - 0.03)), 0.01), (_x, y) => Math.abs(y - 0.976) - 0.0175), [-0.2, 0.94, -0.17], [0.2, 1.01, 0.22], 0.007, 'cloth', tone(bottoms, -0.12), B);
    if (!layer) add(blend(0.004, ball([0, 1.318, 0.088], [0.0105, 0.0095, 0.008]), pair(place(ball([0, 0, 0], [0.026, 0.013, 0.007]), [0.024, 1.322, 0.086], [0, 0.35, 0.25])), pair(limb([0.005, 1.312, 0.09], [0.017, 1.245, 0.106], 0.0045, 0.0085))), [-0.07, 1.22, 0.05], [0.07, 1.36, 0.13], 0.0046, 'cloth', accent, B);
  } else if (outfit === 'coat') {
    const cardi = wears.includes('pens'), low = cardi ? 0.74 : 0.62, f = blend(0.03, flare(low, 0.172 * (0.4 + g * 0.6), 0.152 + fat * 0.2, 5, 0.004), under), open = (x: number, y: number, z: number) => (z > 0 ? 0.004 + (cardi ? Math.max(0, y - 1.13) * 0.55 : Math.max(0, y - 1.2) * 0.45) + Math.max(0, 0.95 - y) * 0.13 - Math.abs(x) : -1);
    add((x, y, z) => Math.max(Math.abs(f(x, y, z) + 0.004) - 0.0098, low - y, y - 1.0, open(x, y, z)), [-0.24, low - 0.03, -0.2], [0.24, 1.01, 0.28], 0.0078, cardi ? 'knit' : 'cloth', cloth, H);
    add(both(0.004, over(0.001, 0.0125), (x, y, z) => Math.max(0.965 - y, y - 1.33, Math.abs(x) - w + 0.012, open(x, y, z))), [-0.18, 0.95, -0.17], [0.18, 1.35, 0.27], 0.0082, cardi ? 'knit' : 'cloth', cloth, B);
    if (cardi) { add(both(0.004, over(0.001, 0.0165), (x, y, z) => Math.max(0.965 - y, Math.abs(open(x, y, z) + 0.009) - 0.0085, -z)), [-0.13, 0.95, 0], [0.13, 1.39, 0.27], 0.0062, 'knit', tone(top, -0.2), B); add(both(0.003, over(0, 0.0065), (x, y, z) => Math.max(1.0 - y, open(x, y, z) * -1 - 0.002, -z)), [-0.13, 1.0, 0], [0.13, 1.37, 0.24], 0.0078, 'cloth', accent, B, { print: 'none' }); }
    else { add(pair(both(0.004, over(0.006, 0.019), (x, y, z) => Math.max(Math.abs(x - 0.014 - (y - 1.17) * 0.42) - 0.016 - (y - 1.2) * 0.1, 1.17 - y, y - 1.33, -z))), [-0.13, 1.15, 0], [0.13, 1.35, 0.2], 0.0056, 'cloth', tone(top, -0.18), B); add(both(0.003, over(0, 0.0072), (x, y, z) => Math.max(1.18 - y, open(x, y, z) * -1 - 0.004, -z)), [-0.1, 1.16, 0], [0.1, 1.37, 0.2], 0.007, 'cloth', '#f1ece0', B); add(both(0.003, over(0.002, 0.0125), (x, y, z) => Math.max(Math.abs(x) - 0.0095 - Math.max(0, 1.3 - y) * 0.05, 1.185 - y, y - 1.335, -z)), [-0.03, 1.17, 0], [0.03, 1.35, 0.2], 0.0046, 'cloth', '#7a2f2a', B);
      add(pair(both(0.003, (x, y, z) => torso(x, y, z) - 0.017, (x, y, z) => Math.max(Math.abs(x - w + 0.018) - 0.034, Math.abs(z) - 0.02, 1.33 - y - 0.02))), [-w - 0.05, 1.31, -0.04], [w + 0.05, 1.39, 0.04], 0.0052, 'cloth', accent, B); }
    for (let i = 0; i < 4; i++) { const y = (cardi ? 1.115 : 1.15) - i * 0.05; for (const s of cardi ? [1] : [1, -1]) { const p = onto(torso, [[s * (cardi ? 0.0135 : 0.031), y, 0.2]], cardi ? 0.017 : 0.0125)[0]; add(ball(p, [0.0078, 0.0078, 0.0055]), [p[0] - 0.012, p[1] - 0.012, p[2] - 0.012], [p[0] + 0.012, p[1] + 0.012, p[2] + 0.012], 0.0036, cardi ? 'hide' : 'metal', cardi ? '#6b4a34' : '#d8b45c', B); } }
  }
  if ((outfit === 'trousers' || outfit === 'skirt') && collared && layer !== 'cook') {
    add(both(0.003, over(0, 0.0062), (x, y, z) => Math.max(Math.abs(x) - 0.0125, 0.985 - y, y - 1.325, -z)), [-0.025, 0.97, 0], [0.025, 1.34, 0.27], 0.0052, 'cloth', tone(top, 0.05), B, { print, uv: flat });
    for (let i = 0; i < 4; i++) { const p = onto(torso, [[0, 1.27 - i * 0.068, 0.2]], 0.0065)[0]; add(ball(p, [0.0062, 0.0062, 0.0042]), [-0.01, p[1] - 0.01, p[2] - 0.01], [0.01, p[1] + 0.01, p[2] + 0.01], 0.003, 'hide', '#f5f0e2', B); }
    if (outfit === 'trousers' && !layer) pocket(0.062, 1.19, 0.03, 0.032, 0.0082, tone(top, 0.03), { print, uv: flat });
  }
  if (layer) wrap();
  /** Whatever is worn on top. */
  function wrap() {
    const c = L.layerColor ?? accent, trim = L.layerTrim ?? tone(c, -0.3), knit = layer === 'cardigan', stuff: Stuff = knit ? 'knit' : 'cloth';
    if (layer === 'cook') {
      // Two rows of knotted buttons, a flap across the chest, a stand collar and a neckerchief
      add(both(0.004, over(0, 0.0085), (x, y, z) => Math.max(-0.088 - Math.max(0, y - 1.2) * 0.12 - x, x - 0.082 - Math.max(0, y - 1.2) * 0.1, 0.9 - y, y - 1.325, -z)), [-0.12, 0.9, 0], [0.12, 1.34, 0.32], 0.0066, 'cloth', tone(top, 0.1), B);
      add(both(0.003, (x, y, z) => Math.hypot(Math.hypot(x, z - 0.006) - 0.061, Math.max(0, Math.abs(y - 1.358 + z * 0.22) - 0.018)) - 0.006, (x, _y, z) => (z > 0 ? 0.004 - Math.abs(x) : -1)), [-0.09, 1.31, -0.09], [0.09, 1.41, 0.1], 0.0052, 'cloth', tone(top, 0.08), B);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const p = onto(torso, [[s * (0.062 + i * -0.002), 1.24 - i * 0.075, 0.25]], 0.0105)[0]; add(ball(p, [0.0088, 0.0088, 0.0065]), [p[0] - 0.013, p[1] - 0.013, p[2] - 0.012], [p[0] + 0.013, p[1] + 0.013, p[2] + 0.012], 0.0036, 'hide', c, B); }
      add(blend(0.008, (x, y, z) => Math.hypot(Math.hypot(x, z - 0.004) - 0.071, (y - 1.35 + z * 0.3) * 0.9) - 0.0115, ball([0, 1.318, 0.092], [0.017, 0.015, 0.013]), limb([-0.006, 1.31, 0.096], [-0.034, 1.24, 0.118 + fat * 0.12], 0.009, 0.016), limb([0.006, 1.31, 0.096], [0.026, 1.232, 0.12 + fat * 0.12], 0.009, 0.015)), [-0.1, 1.2, -0.1], [0.1, 1.4, 0.2], 0.0058, 'cloth', c, B);
      return;
    }
    if (layer === 'tied') {
      // The top half of a boiler suit, rolled down with its sleeves knotted in front
      const base = blend(0.05, waist, torso), roll: Form = (x, y, z) => Math.hypot(Math.max(0, base(x, y, z) - 0.004), Math.max(0, Math.abs(y - 0.985 - Math.sin(x * 21) * 0.004) - 0.016)) - 0.017 - noise(x * 16, y * 26, z * 16) * 0.006, zf = onto(base, [[0, 0.985, 0.3]], 0.024)[0][2];
      add(roll, [-0.24, 0.92, -0.21], [0.24, 1.05, 0.33], 0.0078, 'cloth', shaded(bottoms), B);
      add(rumple(blend(0.012, ball([0, 0.982, zf], [0.034, 0.028, 0.024]), limb([-0.012, 0.97, zf + 0.004], [-0.062, 0.76, zf + 0.012], 0.019, 0.031), limb([0.012, 0.97, zf + 0.006], [0.044, 0.72, zf + 0.018], 0.019, 0.031), limb([0.03, 0.985, zf - 0.006], [0.12, 0.992, zf - 0.045], 0.02, 0.024), limb([-0.03, 0.985, zf - 0.006], [-0.12, 0.992, zf - 0.045], 0.02, 0.024)), 0.004, 11, 11, 11, 3), [-0.16, 0.66, zf - 0.09], [0.16, 1.04, zf + 0.07], 0.0072, 'cloth', tone(bottoms, 0.06), hem);
      return;
    }
    if (layer === 'puffer' || layer === 'raincoat') return doneUp(c, trim, layer === 'puffer');
    const loose2 = layer === 'hanten', sleeved = layer !== 'vest', low = loose2 ? 0.79 : layer === 'jacket' ? 0.86 : knit ? (skirted ? 0.915 : 0.8) : 0.9, stop = loose2 ? 0.375 : UPPER + FORE - 0.03, r0 = loose2 ? 0.053 : 0.05, rE = loose2 ? 0.07 : 0.0445, gap = loose2 ? 0.013 : 0.01, thick = 0.026;
    const drape: Form = (x, y, z) => { const t = smoothstep(1.24, 0.86, y), a = Math.atan2(x, z), rx = (loose2 ? 0.17 : 0.15) * (0.4 + g * 0.6) + t * (loose2 ? 0.024 : 0.012), rz = (loose2 ? 0.128 : 0.115) + fat * 0.33 + t * 0.018; return Math.max((Math.hypot(x / rx, (z - Z * 0.5) / rz) - 1) * Math.min(rx, rz) * 0.92 + Math.sin(a * 7 + noise(x * 5, y * 3, z * 5) * 2.6) * 0.0055 * t, (y - 1.3) * 0.35); };
    const base = blend(0.05, grow(blend(0.05, torso, both(0.03, waist, (_x, y) => low - 0.05 - y)), gap), drape);
    const arms = pair(both(0.005, blend(0.02, ball(arm(0.028), [0.058 * T, 0.064 * T, 0.058 * T]), limb(arm(0.008), arm(UPPER), r0 * T, (loose2 ? 0.061 : 0.0505) * T), limb(arm(UPPER), arm(UPPER + FORE), (loose2 ? 0.061 : 0.0505) * T, rE * T)), (x, y, z) => reach(x, y, z) - stop));
    let solid = sleeved ? blend(0.032, base, arms) : base;
    if (sleeved) solid = folds(folds(solid, reach, UPPER, 0.055, 0.0036, 4), reach, stop - 0.05, 0.04, 0.0026, 9, 120);
    solid = rumple(solid, 0.0045, 8, 8, 8, 8);
    const front = sleeved ? rumple(blend(0.032, base, both(0.006, arms, (x, y, z) => reach(x, y, z) - 0.065)), 0.0045, 8, 8, 8, 8) : solid;
    const w0 = loose2 ? 0.045 : knit ? 0.022 : 0.03, open: Form = (x, y, z) => (z > 0 ? w0 + Math.max(0, 1.22 - y) * (loose2 ? 0.075 : 0.05) - Math.max(0, y - 1.27) * 0.12 - Math.abs(x) : 1.335 - y > 0 ? -1 : -1);
    const inside: Form = (x, y, z) => -(solid(x, y, z) + thick), body2: Form = (x, y, z) => Math.max(low - y, open(x, y, z), sleeved ? Math.min(reach(x, y, z) - 0.055, across(x, y, z) + 0.05 * T) : Math.abs(x) - w + 0.004 + Math.max(0, 1.24 - y) * -0.25, y - 1.36), print2 = wears.includes('paint') ? { print: 'paint' as Print } : {};
    add(cut(0.005, both(0.004, both(0.004, sleeved ? grow(front, -0.0026) : solid, inside), body2), neckHole), [-w - 0.1, low - 0.03, -0.24], [w + 0.1, 1.39, 0.34], 0.0074, stuff, shaded(c), flank(L, sleeved ? 'jacket' : 'vest'), print2);
    if (sleeved) {
      const end2 = stop, X2 = armAt(L, end2)[0] + 0.11, Y2 = armAt(L, end2)[1] - 0.11, tube2 = grow(arms, 0.009), over2: Form = (x, y, z) => { const d = Math.max(solid(x, y, z), tube2(x, y, z)), e = Math.max(-0.014 - (Math.abs(x) - w), (loose2 ? -0.082 : -0.066) * T - across(x, y, z), 0.02 - reach(x, y, z) - 0.09); return d > -0.004 && e > -0.004 ? Math.hypot(d + 0.004, e + 0.004) - 0.004 : Math.max(d, e); };
      add(cut(0.004, over2, pair(limb(arm(stop - (loose2 ? 0.006 : 0.003)), arm(stop + 0.12), (rE - 0.017) * T, (rE - 0.013) * T))), [-X2, Y2, -0.13], [X2, SHOULDER + 0.085, 0.13], 0.0078, stuff, shaded(c), A, print2);
      add(pair(aim(ring([0, 0, 0], rE * T - 0.001, rE * T - 0.001, 0.0066), arm(stop - 0.003), down, [0, 0, 1])), [-X2, Y2, -0.12], [X2, Y2 + 0.24, 0.12], 0.0054, stuff, loose2 ? trim : tone(c, -0.12), A);
    }
    // A band runs up one side of the opening, round the neck and down the other
    const band = loose2 ? 0.026 : 0.015, lapel = both(0.004, (x, y, z) => Math.abs(solid(x, y, z) + 0.007) - 0.0142, (x, y, z) => Math.max(z > 0 ? -open(x, y, z) - band - 0.002 : Math.max(1.325 - y - z * 0.1, Math.hypot(x, z) - 0.086), z > 0 ? open(x, y, z) - 0.003 : -1, low - y));
    add(cut(0.004, lapel, neckHole), [-0.16, low - 0.02, -0.12], [0.16, 1.41, 0.34], 0.0055, stuff, trim, flank(L));
    if (layer === 'jacket' || layer === 'vest') for (const s of [-1, 1]) {
      const cy = layer === 'vest' ? 1.0 : 0.965, cx = s * 0.105 * (0.5 + g * 0.5);
      add(both(0.004, (x, y, z) => Math.abs(solid(x, y, z) + 0.004) - 0.0135, (x, y, z) => Math.max(box([cx, cy, 0.2], [0.034, 0.036, 0.22], 0.01)(x, y, z), -z)), [cx - 0.05, cy - 0.05, 0.02], [cx + 0.05, cy + 0.05, 0.36], 0.0058, 'cloth', tone(c, 0.09), flank(L));
    }
    if (knit || layer === 'jacket') for (let i = 0; i < 4; i++) { const y = 1.2 - i * 0.082, p = onto(solid, [[w0 + Math.max(0, 1.22 - y) * 0.05 + 0.008, y, 0.3]], 0.0095)[0]; add(ball(p, [0.0078, 0.0078, 0.0055]), [p[0] - 0.012, p[1] - 0.012, p[2] - 0.012], [p[0] + 0.012, p[1] + 0.012, p[2] + 0.012], 0.0036, knit ? 'hide' : 'metal', knit ? '#6b4a34' : '#c9a052', flank(L)); }
  }
  /** Zipped or buttoned to the chin: a quilted jacket to the hip, or a raincoat to the thigh with its hood down. */
  function doneUp(c: string, trim: string, quilted: boolean) {
    const low = quilted ? 0.845 : 0.7, gap = quilted ? 0.021 : 0.0165, stop = UPPER + FORE - 0.02, r0 = quilted ? 0.061 : 0.0535, rE = quilted ? 0.05 : 0.0495, stuff: Stuff = quilted ? 'cloth' : 'hide';
    /** Down bunches between rows of stitching: sharp at the seam, round between. */
    const quilt = (f: Form, along: Form, gapped: number, deep: number): Form => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) > 0.03 ? d : d - deep * (Math.sqrt(Math.abs(Math.sin((along(x, y, z) / gapped) * Math.PI))) - 0.6); };
    const bulk = grow(blend(0.05, torso, both(0.03, waist, (_x, y) => low - 0.16 - y), pair(limb([0.08, 0.92, -0.002], [0.083, 0.76, 0], 0.088 * K, 0.088 * K))), gap);
    let trunkForm: Form = quilted ? blend(0.04, bulk, limb([0, 0.93, Z * 0.8], [0, 1.15, Z * 0.4], 0.135 * (0.5 + g * 0.5), 0.12)) : blend(0.05, both(0.03, bulk, (_x, y) => 0.95 - y), both(0.03, blend(0.03, flare(low, 0.196 * (0.4 + g * 0.6), 0.172 + fat * 0.2, 5, 0.005), under), (_x, y) => y - 1.0));
    let arms = pair(blend(0.02, ball(arm(0.024), [0.064 * T, 0.068 * T, 0.063 * T]), limb(arm(0.008), arm(UPPER), r0 * T, (r0 - 0.002) * T), limb(arm(UPPER), arm(UPPER + FORE), (r0 - 0.002) * T, rE * T)));
    if (quilted) { trunkForm = quilt(trunkForm, (_x, y) => y - low - 0.03, 0.066, 0.0085); arms = quilt(arms, reach, 0.064, 0.0075); } else arms = folds(folds(arms, reach, UPPER, 0.055, 0.0034, 4), reach, stop - 0.05, 0.04, 0.0026, 9, 110);
    arms = both(0.006, arms, (x, y, z) => reach(x, y, z) - stop);
    const all = rumple(blend(0.024, trunkForm, arms), quilted ? 0.003 : 0.0045, 8, 8, 8, 8), front = rumple(blend(0.024, trunkForm, both(0.006, arms, (x, y, z) => reach(x, y, z) - 0.065)), quilted ? 0.003 : 0.0045, 8, 8, 8, 8), paint = quilted ? shaded(c) : layers(c, [tone(c, -0.12), (x, y, z) => smoothstep(0.1, 0.8, noise(x * 6, y * 5, z * 6)) * 0.4]), coat = flank(L, 'jacket');
    const throat = limb([0, 1.335, 0.014], [0, 1.52, 0.03], 0.057, 0.07);
    add(cut(0.006, both(0.008, grow(front, -0.0026), (x, y, z) => Math.max(low - y, y - 1.372, Math.min(reach(x, y, z) - 0.055, across(x, y, z) + 0.05 * T))), throat), [-w - 0.11, low - 0.03, -0.26], [w + 0.11, 1.4, 0.34], 0.0072, stuff, paint, coat);
    const X = armAt(L, stop)[0] + 0.12, Y = armAt(L, stop)[1] - 0.12, wide = grow(arms, 0.009);
    add((x, y, z) => { const d = Math.max(all(x, y, z), wide(x, y, z)), e = Math.max(-0.014 - (Math.abs(x) - w), -0.074 * T - across(x, y, z), -0.07 - reach(x, y, z)); return d > -0.004 && e > -0.004 ? Math.hypot(d + 0.004, e + 0.004) - 0.004 : Math.max(d, e); }, [-X, Y, -0.13], [X, SHOULDER + 0.1, 0.13], 0.0074, stuff, paint, A);
    // Cuffs: a knitted one to keep the wind out, or a strap
    add(pair(blend(0.004, aim(ring([0, 0, 0], quilted ? 0.037 : rE * T - 0.001, quilted ? 0.037 : rE * T - 0.001, quilted ? 0.0085 : 0.0062), arm(stop + (quilted ? 0.005 : -0.006)), down, [0, 0, 1]), ...(quilted ? [aim(ring([0, 0, 0], 0.034, 0.034, 0.008), arm(stop + 0.016), down, [0, 0, 1])] : []))), [-X, Y - 0.02, -0.12], [X, Y + 0.26, 0.12], 0.0052, quilted ? 'knit' : stuff, trim, A);
    // A collar that stands up round the neck, open a little under the chin
    const stand = (r: number, thick: number, tall: number): Form => (x, y, z) => { const q = Math.hypot(x, (z - 0.012) * 0.96) - r - (y - 1.35) * 0.12; return Math.max(Math.hypot(q, Math.max(0, Math.abs(y - 1.36 + z * 0.24) - tall)) - thick, z > 0.03 ? 0.004 + Math.max(0, y - 1.345) * 0.42 - Math.abs(x) : -1); };
    add(quilted ? blend(0.004, stand(0.075, 0.0145, 0.012), (x, y, z) => stand(0.0775, 0.0125, 0.004)(x, y - 0.026, z)) : stand(0.071, 0.0078, 0.024), [-0.12, 1.29, -0.12], [0.12, 1.44, 0.13], 0.0056, stuff, paint, B);
    add(stand(quilted ? 0.0605 : 0.0625, 0.0045, 0.024), [-0.1, 1.3, -0.1], [0.1, 1.42, 0.11], 0.005, 'cloth', trim, B);
    const top2 = 1.318, line = (x: number, lift: number, n = 26) => onto(front, Array.from({ length: n }, (_, i) => [x, lerp(top2, low + 0.012, i / (n - 1)), lerp(0.1, 0.17, Math.min(1, (i / (n - 1)) * 2)) + fat * 0.3] as V3), lift);
    if (quilted) {
      // The zip, its pull, and slanted pockets with a zip each
      strokes.push({ pts: line(0, 0.0012), r: [0.0052], stuff: 'cloth', paint: trim, bind: coat }, { pts: line(0, 0.0052), r: [0.0021], stuff: 'metal', paint: '#cfc8b8', bind: coat });
      const p = onto(front, [[0, 1.3, 0.3]], 0.0085)[0]; add(limb(p, [p[0], p[1] - 0.022, p[2] + 0.005], 0.0036, 0.0046), [-0.012, p[1] - 0.035, p[2] - 0.012], [0.012, p[1] + 0.01, p[2] + 0.018], 0.003, 'metal', '#d8d0bd', B);
      for (const s of [-1, 1]) strokes.push({ pts: onto(front, Array.from({ length: 8 }, (_, i) => [s * lerp(0.082, 0.112, i / 7), lerp(1.02, 0.92, i / 7), 0.3] as V3), 0.0012), r: [0.0042], stuff: 'cloth', paint: trim, bind: coat });
      // A small stitched badge on the chest
      add(both(0.0015, shell(front, -0.004, 0.0042), box([0.082, 1.178, 0.2], [0.017, 0.0115, 0.2], 0.003)), [0.055, 1.155, 0], [0.11, 1.2, 0.26], 0.0034, 'cloth', trim, B);
    } else {
      // A flap over the buttons, two big pockets with lids, and the hood lying down the back
      add(both(0.003, shell(front, -0.006, 0.0068), (x, y, z) => Math.max(Math.abs(x - 0.008) - 0.0225, low + 0.008 - y, y - 1.325, -z)), [-0.03, low, 0], [0.045, 1.34, 0.34], 0.0052, stuff, tone(c, 0.05), coat);
      for (let i = 0; i < 5; i++) { const p = onto(front, [[0.008, 1.27 - i * 0.105, 0.34]], 0.0085)[0]; add(ball(p, [0.0088, 0.0088, 0.0052]), p.map((v) => v - 0.013) as unknown as V3, p.map((v) => v + 0.013) as unknown as V3, 0.0034, 'hide', trim, coat); }
      for (const s of [-1, 1]) { const cx = s * 0.108, slab = (cy: number, hy: number, lift: number, col: string) => add(both(0.004, shell(front, -0.006, lift), (x, y, z) => Math.max(Math.abs(x - cx) - 0.047, Math.abs(y - cy) - hy, -z)), [cx - 0.06, cy - hy - 0.012, 0], [cx + 0.06, cy + hy + 0.012, 0.36], 0.0055, stuff, col, coat); slab(0.845, 0.058, 0.0068, tone(c, 0.03)); slab(0.892, 0.019, 0.0112, tone(c, -0.05)); }
      const pouch = ball([0, 1.29, -0.122], [0.098, 0.082, 0.042]), rim = tube(curve([[0.082, 1.372, 0.02], [0.1, 1.362, -0.055], [0.066, 1.366, -0.135], [0, 1.364, -0.158], [-0.066, 1.366, -0.135], [-0.1, 1.362, -0.055], [-0.082, 1.372, 0.02]], 28), 0.0155, 0.006).f;
      add(rumple(cut(0.012, blend(0.03, pouch, rim), ball([0, 1.395, -0.096], [0.062, 0.042, 0.036])), 0.005, 12, 10, 12, 6), [-0.15, 1.18, -0.21], [0.15, 1.42, 0.07], 0.0068, stuff, paint, B);
    }
  }
  const towel = L.towel === undefined ? '#9db7c0' : L.towel;
  if (towel) {
    const loop: Form = (x, y, z) => { const d = torso(x, y, z), r = Math.hypot(x / 1.1, z - 0.004) - 0.071; return Math.max(Math.hypot(r, (y - 1.366 + z * 0.3) * 0.8) - 0.0215 - Math.sin(Math.atan2(x, z) * 9 + y * 30) * 0.0014, -d - 0.01); };
    const [e1, e2] = [onto(torso, [[0.066, 1.17, 0.2]], layer ? 0.033 : 0.016)[0], onto(torso, [[0.022, 1.215, 0.2]], layer ? 0.031 : 0.016)[0]];
    add(rumple(blend(0.016, loop, limb([0.044, 1.33, 0.08], e1, 0.0195, 0.0225), limb([0.03, 1.335, 0.08], e2, 0.018, 0.0205)), 0.0022, 14, 9, 14, 4), [-0.13, 1.13, -0.13], [0.13, 1.42, 0.21], 0.0066, 'cloth', layers(towel, [tone(towel, 0.55), (_x, y, z) => (z > 0.07 ? smoothstep(0.004, 0.002, Math.abs(y - e1[1] - 0.018)) + smoothstep(0.004, 0.002, Math.abs(y - e1[1] - 0.004)) : 0)]), B);
  }

  // ---- the little things that make someone themselves ----
  const S = onto(torso, [[0.05, 1.15, 0.2]], 0.016)[0], line = (pts: V3[], r: number, stuff: Stuff, paint: string, flatness = 1) => strokes.push({ pts, r: [r], stuff, paint, bind: B, flat: flatness });
  if (wears.includes('pens')) for (const [i, c] of ['#b1392c', '#2b4a78', '#d9b04a'].entries()) line([[S[0] + 0.012 + i * 0.01, 1.165, S[2] - 0.002], [S[0] + 0.013 + i * 0.0105, 1.213, S[2] + 0.0015]], 0.0036, 'hide', c);
  if (wears.includes('pens')) pocket(0.073, 1.15, 0.026, 0.028, 0.0175, tone(top, -0.12));
  if (wears.includes('wrench')) { // tucked in at the waist
    const p = onto(blend(0.05, waist, torso), [[-0.105 * g, 1.0, 0.3]], 0.03)[0], [x, , z] = p;
    add(cut(0.002, blend(0.004, limb([x, 0.93, z - 0.004], [x - 0.006, 1.07, z + 0.004], 0.0068), ball([x - 0.007, 1.082, z + 0.004], [0.0185, 0.0185, 0.0068])), box([x - 0.008, 1.096, z + 0.004], [0.0066, 0.016, 0.02], 0.001)), [x - 0.035, 0.92, z - 0.03], [x + 0.03, 1.11, z + 0.03], 0.0036, 'metal', '#a9aeb0', B);
  }
  if (wears.includes('whistle')) { const cord = (s: number): V3[] => curve([[s * 0.058, 1.35, 0.03], [s * 0.05, 1.3, 0.09], [s * 0.026, 1.2, 0.13], [0, 1.142, 0.135]], 14).map((p) => onto(torso, [p], 0.0085)[0]); line(cord(1), 0.0021, 'cloth', '#c8412e'); line(cord(-1), 0.0021, 'cloth', '#c8412e'); const p = onto(torso, [[0, 1.13, 0.2]], 0.013)[0]; add(blend(0.004, ball(p, [0.0115, 0.0115, 0.0085]), box([p[0] + 0.012, p[1] + 0.005, p[2]], [0.012, 0.005, 0.006], 0.002)), [p[0] - 0.02, p[1] - 0.02, p[2] - 0.016], [p[0] + 0.035, p[1] + 0.02, p[2] + 0.016], 0.0034, 'metal', '#d9dcdc', B); }
  if (wears.includes('satchel')) {
    const strap = both(0.004, over(0.001, 0.0145), (x, y) => { const m = lerp(-0.1, 0.135, clamp((1.34 - y) / 0.36, 0, 1)); return Math.max(Math.abs(x - m) * 0.82 - 0.0135, 0.96 - y); });
    add(strap, [-0.17, 0.94, -0.15], [0.19, 1.4, 0.2], 0.0062, 'hide', '#7a5236', B);
    const c: V3 = [0.178 * (0.4 + g * 0.6), 0.875, 0.012], turn: V3 = [0, 0.06, 0.1], bag = place(box([0, 0, 0], [0.034, 0.075, 0.1], 0.022), c, turn), flap = place(both(0.004, box([0.008, 0.028, 0], [0.034, 0.055, 0.105], 0.02), (_x, y, z) => -0.018 - y + Math.abs(z) * 0.12), c, turn);
    add(bag, [0.08, 0.76, -0.14], [0.27, 0.99, 0.16], 0.0068, 'hide', '#8a5f3f', only('hips')); add(flap, [0.08, 0.8, -0.14], [0.28, 0.99, 0.16], 0.0062, 'hide', '#9c6c47', only('hips')); add(ball([c[0] + 0.043, 0.866, 0.012], [0.007, 0.0085, 0.0085]), [c[0] + 0.02, 0.85, -0.01], [c[0] + 0.07, 0.885, 0.035], 0.0036, 'metal', '#d3a24a', only('hips'));
    add(place(box([0, 0, 0], [0.004, 0.05, 0.036], 0.003), [c[0] - 0.012, 0.945, 0.03], [0.12, 0, 0.1]), [0.08, 0.87, -0.04], [0.25, 1.01, 0.1], 0.0044, 'cloth', '#f6f1e2', only('hips'));
  }
  return { parts, strokes, orbs: [] };
}

function feet(boots: boolean, shoe: string, slip: boolean, pumps: boolean, add: (f: Form, a: V3, b: V3, cell: number, s: Stuff, p: Paint, bind: Bind) => void) {
  if (boots) {
    const f = blend(0.034, limb([0.1, 0.31, -0.008], [0.1, 0.1, -0.014], 0.073, 0.0525), limb([0.1, 0.058, -0.03], [0.096, 0.048, 0.1], 0.0485, 0.046), ball([0.106, 0.05, 0.096], [0.051, 0.046, 0.064]));
    const shaft = pair(folds(cut(0.004, blend(0.005, both(0.005, f, (_x, y) => Math.max(0.006 - y, y - 0.312)), place(ring([0, 0, 0], 0.0745, 0.0745, 0.0062), [0.1, 0.308, -0.008])), limb([0.1, 0.4, -0.008], [0.1, 0.302, -0.008], 0.066, 0.05)), (_x, y) => y, 0.16, 0.05, 0.0026, 1, 80));
    add(shaft, [-0.19, 0.0, -0.11], [0.19, 0.33, 0.18], 0.0082, 'hide', shoe, legs);
    add(pair(both(0.004, blend(0.018, limb([0.1, 0.017, -0.03], [0.106, 0.017, 0.1], 0.0535, 0.0515), ball([0.106, 0.017, 0.094], [0.056, 0.036, 0.0705])), box([0.103, 0.012, 0.04], [0.09, 0.012, 0.2], 0.004))), [-0.17, -0.005, -0.1], [0.17, 0.03, 0.18], 0.0072, 'hide', '#23211e', legs);
    return;
  }
  const s = blend(0.024, limb([0.1, slip || pumps ? 0.09 : 0.115, -0.014], [0.1, 0.068, -0.016], 0.039, 0.038), limb([0.1, 0.05, -0.028], [0.106, 0.043, 0.08], 0.038, 0.037), ball([0.106, 0.042, 0.09], [0.0415, 0.0345, 0.0505]));
  const up = cut(0.004, both(0.004, s, (_x, y) => 0.018 - y), limb([0.1, 0.17, slip || pumps ? 0.008 : -0.012], [0.101, slip || pumps ? 0.078 : 0.106, slip || pumps ? 0.01 : -0.012], 0.0345, 0.032));
  add(pair(seam(up, (_x, y, z) => (z > 0.015 ? z - 0.05 - y * 0.25 : 1), 0.0028, 0.002)), [-0.16, 0.01, -0.09], [0.16, 0.17, 0.16], 0.0058, 'hide', shoe, legs);
  const pale = parseInt(shoe.slice(1, 3), 16) > 200 && parseInt(shoe.slice(5, 7), 16) > 180;
  add(pair(both(0.004, blend(0.01, limb([0.1, 0.017, -0.028], [0.106, 0.017, 0.088], 0.0435, 0.0455)), box([0.103, 0.0135, 0.04], [0.09, 0.0135, 0.2], 0.005))), [-0.16, -0.004, -0.09], [0.16, 0.032, 0.16], 0.0062, 'hide', pale ? '#c9b48c' : '#ece4d2', legs);
  if (!slip && !pumps) for (let i = 0; i < 3; i++) add(pair(tube(onto(s, [[0.082, 0.085 - i * 0.009, 0.03 + i * 0.017], [0.103, 0.1 - i * 0.009, 0.03 + i * 0.017], [0.124, 0.085 - i * 0.009, 0.03 + i * 0.017]], 0.001), 0.0036).f), [-0.13, 0.04, 0.0], [0.13, 0.12, 0.1], 0.0044, 'cloth', '#efe8d8', legs);
}
