import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, SphereGeometry, TorusGeometry, Uint16BufferAttribute } from 'three';
import { clamp, lerp, smoothstep } from '../core/math';
import { ball, blend, both, cut, grow, limb, pair, sculpt, type Form, type V3 } from './sculpt';
import { STUFF, type Stuff } from './skin';

/** What someone looks like. Everything is optional; the defaults are the player. */
export interface Look {
  skin?: string; hair?: string; hairStyle?: 'short' | 'bob' | 'bun' | 'none' | 'tail' | 'long' | 'curly' | 'plaits' | 'tuft';
  hat?: 'straw' | 'cap' | 'scarf' | 'beanie' | 'band' | 'none'; hatColor?: string;
  top?: string; pattern?: 'stripe' | 'check'; sleeves?: 'short' | 'long'; bottoms?: string;
  outfit?: 'overalls' | 'trousers' | 'apron' | 'robe' | 'skirt' | 'coat'; accent?: string;
  shoes?: string; boots?: boolean; towel?: string | null; beard?: string; moustache?: string; glasses?: boolean;
  height?: number; girth?: number;
  /** Forward lean of an older back, in radians. */
  stoop?: number;
  umbrella?: string;
  hands?: 'loose' | 'behind' | 'hips' | 'lap';
  /** Eyes creased shut in a smile, wide open, or half asleep. */
  eyes?: 'open' | 'smile' | 'sleepy'; iris?: string;
  /** Face shape: 1 is average. */
  jaw?: number; nose?: number; cheeks?: number;
  /** Lines around the eyes and mouth. 0..1. */
  age?: number;
  /** A child's proportions. */
  child?: boolean;
}

/** Bones, their parents, and where they sit in the modelling pose (metres, feet at the origin). */
export const HIP = 0.82;
export const ARM_OUT = 0.75; // arms are modelled held away from the body, so sleeves don't fuse to it
const armAt = (d: number): [number, number] => [0.142 + Math.sin(ARM_OUT) * d, 1.262 - Math.cos(ARM_OUT) * d];
const [EX, EY] = armAt(0.235), [WX, WY] = armAt(0.44), [TX, TY] = armAt(0.6);
export const BONES = ['hips', 'spine', 'chest', 'head', 'eyes', 'brows', 'mouth', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'] as const;
export type Bone = (typeof BONES)[number];
export const PARENT: Record<Bone, Bone | null> = {
  hips: null, spine: 'hips', chest: 'spine', head: 'chest', eyes: 'head', brows: 'head', mouth: 'head', armR: 'chest', foreR: 'armR', handR: 'foreR', armL: 'chest', foreL: 'armL', handL: 'foreL',
  legR: 'hips', shinR: 'legR', footR: 'shinR', legL: 'hips', shinL: 'legL', footL: 'shinL',
};
export const REST: Record<Bone, V3> = {
  hips: [0, HIP, 0], spine: [0, 0.93, 0], chest: [0, 1.1, 0], head: [0, 1.345, 0], eyes: [0, 1.492, 0.09], brows: [0, 1.53, 0.1], mouth: [0, 1.431, 0.1],
  armR: [-0.142, 1.262, 0], foreR: [-EX, EY, 0], handR: [-WX, WY, 0], armL: [0.142, 1.262, 0], foreL: [EX, EY, 0], handL: [WX, WY, 0],
  legR: [-0.084, 0.82, 0], shinR: [-0.086, 0.45, 0], footR: [-0.088, 0.085, 0], legL: [0.084, 0.82, 0], shinL: [0.086, 0.45, 0], footL: [0.088, 0.085, 0],
};
const id = (b: Bone) => BONES.indexOf(b);

type Weights = [Bone, number][];
type Bind = (x: number, y: number, z: number) => Weights;
/** Two limits met with a rounded edge rather than a sharp one. */
const blunt = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const only = (b: Bone): Bind => () => [[b, 1]];
/** How far down which arm a point is, if it's on one. */
const onArm = (x: number, y: number) => {
  const ax = Math.abs(x) - 0.142, ay = y - 1.262, s = Math.sin(ARM_OUT), c = Math.cos(ARM_OUT), along = ax * s - ay * c, off = Math.abs(ax * c + ay * s);
  return { along, k: smoothstep(-0.03, 0.065, along) * (1 - smoothstep(0.072, 0.115, off)) };
};
const body: Bind = (x, y) => {
  const { along, k } = onArm(x, y), side = x < 0 ? 'R' : 'L', out: Weights = [];
  if (k > 0.001) {
    const low = smoothstep(0.195, 0.275, along), hand = smoothstep(0.425, 0.455, along);
    out.push([`arm${side}`, k * (1 - low)], [`fore${side}`, k * low * (1 - hand)], [`hand${side}`, k * low * hand]);
  }
  const t = 1 - k, sp = smoothstep(0.85, 0.96, y), ch = smoothstep(0.98, 1.14, y), hd = smoothstep(1.3, 1.37, y);
  out.push(['hips', t * (1 - sp)], ['spine', t * sp * (1 - ch)], ['chest', t * ch * (1 - hd)], ['head', t * hd]);
  return out;
};
const legs: Bind = (x, y) => {
  const side = x < 0 ? 'R' : 'L', hip = smoothstep(0.74, 0.88, y + Math.max(0, 0.06 - Math.abs(x)) * 1.2), low = smoothstep(0.5, 0.4, y), foot = smoothstep(0.125, 0.075, y);
  return [['hips', hip], [`leg${side}`, (1 - hip) * (1 - low)], [`shin${side}`, (1 - hip) * low * (1 - foot)], [`foot${side}`, (1 - hip) * low * foot]];
};
/** Hanging cloth follows both legs, more on its own side. */
const hem: Bind = (x, y) => {
  if (y > 0.93) return body(x, y, 0);
  const hip = smoothstep(0.58, 0.86, y), left = smoothstep(-0.13, 0.13, x), low = smoothstep(0.5, 0.25, y) * 0.55;
  return [['hips', hip], ['legL', (1 - hip) * left * (1 - low)], ['legR', (1 - hip) * (1 - left) * (1 - low)], ['shinL', (1 - hip) * left * low], ['shinR', (1 - hip) * (1 - left) * low]].filter((w) => (w[1] as number) > 0.002).slice(0, 4) as Weights;
};

type Tint = string | ((x: number, y: number, z: number) => string);
interface Part { form: Form; min: V3; max: V3; cell: number; stuff: Stuff; tint: Tint; bind: Bind }

const HX = 0, HY = 1.487; // middle of the head
const at = (x: number, y: number, z: number): V3 => [HX + x, HY + y, z];

/** The head without hair: skull, jaw, cheeks, nose, ears and hollows for the eyes. */
function headForm(L: Look): { form: Form; bare: Form } {
  const jaw = L.jaw ?? 1, nose = L.nose ?? 1, cheek = L.cheeks ?? 1, age = L.age ?? 0;
  const bare = blend(0.055, ball(at(0, 0.03, -0.008), [0.108, 0.113, 0.114]), ball(at(0, -0.05, 0.016), [0.079 * jaw, 0.071, 0.082]), ball(at(0, -0.092, 0.05), [0.034 * jaw, 0.026, 0.032]));
  const soft = blend(0.03, bare, pair(ball(at(0.05, -0.036, 0.062), [0.036 * cheek, 0.03, 0.03])));
  const shaped = blend(0.022, cut(0.03, soft, pair(ball(at(0.041, 0.006, 0.123), [0.027, 0.02, 0.022]))), limb(at(0, 0.016, 0.1), at(0, -0.018, 0.1115 + nose * 0.004), 0.006, 0.0105 * nose));
  const nosed = blend(0.01, shaped, pair(ball(at(0.0095 * nose, -0.0215, 0.108), 0.0068 * nose)));
  const eared = blend(0.012, nosed, pair(cut(0.008, ball(at(0.107, -0.008, -0.012), [0.013, 0.031 + age * 0.004, 0.021]), ball(at(0.12, -0.005, -0.006), [0.009, 0.019, 0.011]))));
  const lips = blend(0.008, eared, limb(at(-0.013, -0.0615, 0.094), at(0.013, -0.0615, 0.094), 0.0052));
  return { form: blend(0.035, lips, limb([0, 1.27, -0.012], [0, 1.41, -0.004], 0.043, 0.041)), bare };
}

const swirl = (f: Form, n: number, depth: number, y0 = HY): Form => (x, y, z) => f(x, y, z) + Math.sin(Math.atan2(x, z) * n + (y - y0) * 24) * depth;

function hairForm(L: Look, bare: Form): Form | null {
  const style = L.hairStyle ?? 'short', hatted = L.hat !== 'none' && L.hat !== 'band';
  const line = (x: number, z: number) => HY + lerp(-0.075, 0.068 - x * x * 3, smoothstep(-0.035, 0.05, z));
  const cap = (thick: number, low = 0): Form => both(0.016, grow(bare, thick), (x, y, z) => line(Math.abs(x), z) + low * smoothstep(0.03, -0.03, z) - y);
  // Locks are brushed from the crown; hats keep only what would show under the brim
  const lock = (a: number, reach: number, r = 0.021, out = 0): Form => {
    const s = Math.sin(a), c = Math.cos(a);
    const o = 0.1125 + out + (hatted ? 0.004 : 0);
    return limb(at(s * 0.062, hatted ? 0.06 : 0.098, c * 0.066 - 0.006), at(s * o, reach, c * (o + 0.004) - 0.006), r, 0.0125);
  };
  const fringe = (reach: number, spread = 1.0, n = 7) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1) - 0.5; return lock(u * 2 * spread + 0.07, reach + 0.008 - Math.abs(u) * 0.03 + ((i * 5) % 3) * 0.01, 0.025); });
  if (style === 'none') return both(0.012, both(0.012, grow(bare, 0.006), (x, y, z) => line(Math.abs(x), z) - 0.01 - y), (_x, y, z) => Math.max(y - HY - 0.038, z - 0.028));
  if (style === 'curly') {
    const curls = Array.from({ length: 46 }, (_, i) => { const y = 1 - ((i + 0.5) / 46) * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return [Math.sin(a) * r * 0.112, 0.03 + y * 0.112, Math.cos(a) * r * 0.112 - 0.012] as const; }).filter(([x, y, z]) => y > line(Math.abs(x), z) - HY + 0.008 && (!hatted || y < 0.07));
    return blend(0.012, cap(0.012), ...curls.map(([x, y, z]) => ball(at(x, y, z), 0.032)));
  }
  if (style === 'tuft') return swirl(blend(0.014, cap(0.008), ...fringe(0.066, 0.75, 5), limb(at(0, 0.12, -0.01), at(0.02, 0.165, 0.02), 0.024, 0.004), limb(at(0.02, 0.12, -0.03), at(0.06, 0.155, -0.04), 0.022, 0.004), limb(at(-0.02, 0.12, -0.02), at(-0.05, 0.158, 0), 0.022, 0.004)), 13, 0.0012);
  if (style === 'short') return swirl(blend(0.014, cap(0.013, -0.012), ...fringe(0.05, 1.05), ...[1.45, 1.8].flatMap((a) => [lock(a, 0.0), lock(-a, 0.0)])), 15, 0.0015);
  if (style === 'bun') return swirl(blend(0.016, cap(0.012, 0.005), ...fringe(0.058, 0.95, 5), pair(limb(at(0.1, 0.05, 0.03), at(0.108, -0.035, 0.028), 0.012, 0.004)), ...(hatted ? [] : [ball(at(0, 0.115, -0.085), [0.05, 0.046, 0.048])])), 17, 0.0013);
  const drop = style === 'long' ? -0.235 : style === 'bob' ? -0.09 : -0.02;
  const curtain = both(0.016, both(0.02, blend(0.05, grow(bare, 0.022), ball(at(0, -0.05 + drop * 0.35, -0.032), [0.112, 0.105 - drop * 0.42, 0.085])), (x, y) => HY + drop + Math.abs(x) * 0.1 - y), (x, y, z) => z - lerp(0.036, 0.016, smoothstep(0.0, -0.08, y - HY)) - Math.max(0, y - HY - 0.03) * 1.6 + (Math.abs(x) < 0.06 && y < HY - 0.02 ? 0.03 : 0));
  const back = cut(0.012, curtain, limb([0, 1.24, 0.02], [0, 1.42, 0.03], 0.062, 0.072));
  if (style === 'bob' || style === 'long') return swirl(blend(0.014, cap(0.018), back, ...fringe(0.034, 1.0)), 19, 0.0015);
  if (style === 'tail') return swirl(blend(0.016, cap(0.013), ...fringe(0.046, 0.95), pair(limb(at(0.1, 0.04, 0.036), at(0.106, -0.05, 0.036), 0.013, 0.004)), limb(at(0, 0.05, -0.115), at(0, 0.035, -0.165), 0.02, 0.034), limb(at(0, 0.035, -0.165), at(0.012, -0.13, -0.15), 0.036, 0.008)), 15, 0.0014);
  // plaits
  return swirl(blend(0.01, cap(0.013), ...fringe(0.04, 0.95), ...[1, -1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => ball(at(s * (0.1 + i * 0.004), -0.055 - i * 0.034, -0.012 + i * 0.012), [0.021 - i * 0.0018, 0.022, 0.02 - i * 0.0018])))), 15, 0.0013);
}

function parts(L: Look): Part[] {
  const g = L.girth ?? 1, outfit = L.outfit ?? 'overalls', out: Part[] = [], long = L.sleeves === 'long' || outfit === 'robe' || outfit === 'coat', fat = Math.max(0, g - 1);
  const top = L.top ?? '#e9e2d0', bottoms = L.bottoms ?? '#43597a', accent = L.accent ?? '#a8402f', skin = L.skin ?? '#e2b08c', shoe = L.shoes ?? '#3c5247';
  const cloth: Stuff = L.pattern ?? 'cloth';
  const add = (form: Form, min: V3, max: V3, cell: number, stuff: Stuff, tint: Tint, bind: Bind) => out.push({ form, min, max, cell, stuff, tint, bind });

  // ---- head ----
  const { form: head, bare } = headForm(L);
  const blush = new Color(skin).lerp(new Color('#d9604c'), 0.36), lip = new Color(skin).lerp(new Color('#a8463c'), 0.42), base = new Color(skin), c = new Color();
  add(cut(0.01, head, (_x, y) => y - 1.27), [-0.13, 1.255, -0.135], [0.13, 1.62, 0.14], 0.0062, 'skin', (x, y, z) => {
    const ax = Math.abs(x), hy = y - HY, warm = Math.max(smoothstep(0.036, 0.008, Math.hypot(ax - 0.06, hy + 0.036, (z - 0.088) * 0.7)) * 0.8, smoothstep(0.02, 0.006, Math.hypot(ax, hy + 0.02, z - 0.116)) * 0.7, smoothstep(0.104, 0.118, ax) * 0.75);
    c.copy(base).lerp(blush, warm * 0.75).lerp(lip, smoothstep(0.012, 0.003, Math.abs(hy + 0.068)) * smoothstep(0.02, 0.004, ax) * smoothstep(0.08, 0.09, z) * 0.5);
    // Smile lines come with age, as a soft shadow either side of the mouth
    if (L.age) { const t = clamp((-0.032 - hy) / 0.032, 0, 1); c.multiplyScalar(1 - 0.2 * L.age * smoothstep(0.009, 0.001, Math.abs(ax - 0.023 - t * 0.014)) * smoothstep(-0.02, -0.036, hy) * smoothstep(-0.078, -0.06, hy) * smoothstep(0.07, 0.085, z)); }
    return `#${c.getHexString()}`;
  }, body);
  const hair = hairForm(L, bare);
  const hatForm = hat(L, bare);
  if (hair) add(hatForm && L.hat !== 'band' ? both(0.004, hair, (_x, y, z) => y - (HY + 0.066 + (L.hat === 'scarf' ? -0.12 : 0) * smoothstep(0.06, -0.02, z) + z * (L.hat === 'straw' ? 0.1 : -0.1))) : hair, [-0.17, 1.2, -0.215], [0.17, 1.67, 0.15], 0.0066, 'hair', L.hair ?? '#3a2a22', only('head'));
  if (hatForm) add(hatForm.form, [-0.26, 1.42, -0.27], [0.26, 1.72, 0.3], L.hat === 'straw' ? 0.0085 : 0.0075, hatForm.stuff, hatForm.tint, only('head'));
  if (L.beard) add(swirl(both(0.008, blend(0.02, grow(bare, 0.012), ball(at(0, -0.1, 0.056), [0.05, 0.05, 0.04]), pair(ball(at(0.052, -0.045, 0.052), [0.04, 0.036, 0.04]))), (x, y, z) => Math.max(y - HY + 0.034 - Math.abs(x) * 0.28, -z + 0.02, 0.0125 - Math.hypot(x * 0.55, y - HY + 0.062))), 21, 0.0014), [-0.12, 1.31, 0], [0.12, 1.48, 0.15], 0.0066, 'hair', L.beard, only('head'));
  if (L.moustache ?? L.beard) add(pair(limb(at(0.004, -0.044, 0.108), at(0.032, -0.056, 0.095), 0.0095, 0.004)), [-0.05, 1.4, 0.07], [0.05, 1.47, 0.13], 0.005, 'hair', (L.moustache ?? L.beard)!, only('head'));

  // ---- torso ----
  const chest = blend(0.07, ball([0, 1.17, -0.004], [0.145 * (1 + fat * 0.6), 0.155, 0.098 * (1 + fat * 0.8)]), ball([0, 0.985, 0.002 + fat * 0.12], [0.128 * g, 0.13, 0.092 + fat * 0.24]), ball([0, 0.915, fat * 0.12], [0.122 * g, 0.12, 0.094 + fat * 0.22]), limb([-0.1, 1.262, -0.006], [0.1, 1.262, -0.006], 0.047));
  const sleeve = (r0: number, r1: number, to: number): Form => { const [x, y] = armAt(to); return pair(limb([0.125, 1.262, 0], [x, y, 0], r0, r1)); };
  const collar = limb([0, 1.24, 0.004], [0, 1.44, 0.012], 0.058, 0.074);
  const wrinkled = (f: Form, k = 0.0022): Form => (x, y, z) => { const { along } = onArm(x, y); return f(x, y, z) - Math.sin(along * 95 + z * 40) * k * smoothstep(0.1, 0.03, Math.abs(along - 0.235)) - Math.sin(y * 75 + Math.abs(x) * 34) * k * 0.7 * smoothstep(0.09, 0.02, Math.abs(y - 0.97)); };
  const cuff = armAt(long ? 0.43 : 0.2), sin = Math.sin(ARM_OUT), cos = Math.cos(ARM_OUT);
  const beyond = (d: number): Form => (x, y) => (Math.abs(x) - 0.142) * sin - (y - 1.262) * cos - d;
  const wide = outfit === 'robe' ? 0.035 : 0;
  const torso = blend(0.045, chest, both(0.006, sleeve(0.047, (long ? 0.036 : 0.05) + wide, long ? 0.47 : 0.24), beyond(long ? 0.43 : 0.2)));
  const shirt = cut(0.008, both(0.006, wrinkled(torso), (_x, y) => 0.9 - y), collar);
  const wide2: V3 = [-Math.max(cuff[0] + 0.07, 0.24), 0.84, -0.2], wide3: V3 = [Math.max(cuff[0] + 0.07, 0.24), 1.35, 0.24];
  add(shirt, wide2, wide3, 0.0125, cloth, top, body);
  // Hems and collar are bands of doubled cloth
  const band = (d: number, w: number, r: number) => pair(both(0.004, both(0.004, limb([...armAt(d - 0.05), 0], [...armAt(d + 0.05), 0], r), beyond(d + w)), (x, y, z) => -beyond(d)(x, y, z)));
  if (outfit !== 'robe') {
    add(band(long ? 0.412 : 0.183, 0.022, long ? 0.041 : 0.0555), [-cuff[0] - 0.07, cuff[1] - 0.06, -0.07], [cuff[0] + 0.07, cuff[1] + 0.09, 0.07], 0.009, cloth, top, body);
    // A soft standing collar
    if (outfit !== 'overalls' || L.towel === null) add((x, y, z) => { const t = clamp((y - 1.268) / 0.05, 0, 1), q = Math.hypot(x, z - 0.006 - t * 0.004) - 0.0635 - t * 0.007; return (Math.hypot(q, Math.max(0, Math.abs(y - 1.292 + z * 0.3) - 0.02)) - 0.0088); }, [-0.1, 1.23, -0.1], [0.1, 1.36, 0.12], 0.0072, cloth, top, body);
  }
  const arm = pair(blend(0.02, limb([0.142, 1.262, 0], [EX, EY, 0], 0.043, 0.033), limb([EX, EY, 0], [WX, WY, 0], 0.033, 0.022)));
  if (!long) add(both(0.004, arm, (x, y, z) => -beyond(0.17)(x, y, z)), [-WX - 0.04, WY - 0.04, -0.06], [WX + 0.04, 1.22, 0.06], 0.0095, 'skin', skin, body);
  add(hands(), [-TX - 0.05, TY - 0.05, -0.05], [TX + 0.05, WY + 0.05, 0.075], 0.0062, 'skin', skin, body);

  const shell0 = (by: number) => grow(chest, by);
  // ---- legs and feet ----
  const bare2 = outfit === 'skirt';
  const leg = (r: number): Form => blend(0.03, limb([0.082, 0.83, 0], [0.086, 0.45, 0.004], 0.068 * (0.6 + g * 0.4) + r, 0.054 + r), limb([0.086, 0.45, 0.004], [0.088, 0.09, 0], 0.054 + r, 0.05 + r));
  if (!bare2 && outfit !== 'robe') {
    const boot = L.boots !== false, pelvis = blend(0.07, both(0.02, shell0(0.011), (_x, y) => 0.88 - y), ball([0, 0.875, -0.006 + fat * 0.05], [0.118 * g, 0.105, 0.09 + fat * 0.16]), (x, y, z) => blend(0.012, leg(0), (a, b, c2) => leg(0)(a + 0.17, b, c2))(Math.abs(x), y, z));
    const creased: Form = (x, y, z) => pelvis(x, y, z) - Math.sin(y * 105 + z * 30) * 0.0024 * (smoothstep(0.1, 0.02, Math.abs(y - 0.45)) + smoothstep(0.13, 0.03, Math.abs(y - (boot ? 0.33 : 0.14))));
    add(both(0.005, creased, (_x, y) => Math.max((boot ? 0.24 : 0.085) - y, y - (outfit === 'overalls' ? 1.0 : 0.958))), [-0.22, 0.06, -0.17], [0.22, 1.02, 0.22], 0.0125, 'cloth', bottoms, legs);
    if (!boot) add(pair(both(0.004, limb([0.0865, 0.3, 0.002], [0.088, 0.05, 0], 0.057, 0.0565), (_x, y) => Math.max(0.082 - y, y - 0.116))), [-0.16, 0.07, -0.07], [0.16, 0.13, 0.07], 0.009, 'cloth', bottoms, legs);
    if (outfit === 'trousers' || outfit === 'coat') add(both(0.003, grow(pelvis, 0.006), (_x, y) => Math.max(0.922 - y, y - 0.954)), [-0.22, 0.88, -0.17], [0.22, 0.95, 0.24], 0.01, 'hide', '#4a3527', legs);
  }
  if (bare2) add(pair(both(0.004, leg(-0.012), (_x, y) => Math.max(y - 0.6, 0.1 - y))), [-0.17, 0.08, -0.08], [0.17, 0.62, 0.08], 0.011, 'skin', skin, legs);
  feet(L, shoe, add);

  // ---- outer layers ----
  const shell = shell0;
  const pleat = (f: Form, k: number, n = 9): Form => (x, y, z) => f(x, y, z) + Math.sin(Math.atan2(x, z) * n + 0.6) * k * smoothstep(0.92, 0.45, y);
  const flare = (low: number, r: number, rz: number): Form => (x, y, z) => {
    const t = clamp((0.95 - y) / (0.95 - low), 0, 1), rx = lerp(0.142 * g, r, t), rr = lerp(0.122 + fat * 0.22, rz, t), k = Math.hypot(x / rx, z / rr);
    return Math.max((k - 1) * Math.min(rx, rr) * 0.92, low - y, y - 0.965);
  };
  const hollow = (f: Form): Form => cut(0.008, f, (x, y, z) => f(x, y, z) + 0.019 + (y > 0.93 ? 0.2 : 0));
  if (outfit === 'overalls') {
    const bib: Form = (x, y, z) => Math.max(y - 1.165 + (z < 0 ? 0.16 - Math.abs(x) * 0.3 : 0), Math.abs(x) - 0.098 - (y < 1.0 ? (1.0 - y) * 1.1 : 0));
    add(both(0.011, shell(0.011), bib), [-0.2, 0.86, -0.18], [0.2, 1.2, 0.26], 0.0105, 'cloth', bottoms, body);
    add(both(0.011, shell(0.0175), (x, y, z) => Math.max(Math.abs(x) - 0.05, Math.abs(y - 1.085) - 0.036, -z)), [-0.07, 1.03, 0], [0.07, 1.14, 0.22], 0.0085, 'cloth', bottoms, body);
    add(both(0.011, shell(0.013), (x, y, z) => { const ax = Math.abs(x), want = z > 0 ? 0.082 : 0.082 - (1.3 - y) * 0.24; return Math.max(Math.abs(ax - want) - 0.0165, (z > 0 ? 1.13 : 0.99) - y); }), [-0.13, 0.97, -0.16], [0.13, 1.34, 0.17], 0.0085, 'cloth', bottoms, body);
    add(pair(ball([0.082, 1.143, 0.101 + fat * 0.06], [0.0115, 0.0115, 0.009])), [-0.11, 1.12, 0.07], [0.11, 1.17, 0.14], 0.0055, 'hide', '#c9a24e', body);
  } else if (outfit === 'apron') {
    add(both(0.011, shell(0.012), (x, y, z) => Math.max(y - 1.17 + Math.abs(x) * 0.12, Math.abs(x) - 0.092 - Math.max(0, 1.03 - y) * 0.75, -z)), [-0.2, 0.88, -0.02], [0.2, 1.2, 0.28], 0.0105, 'cloth', accent, body);
    add(both(0.011, shell(0.011), (x, y, z) => { const ax = Math.abs(x), want = z > 0 ? 0.078 : 0.078 - (1.3 - y) * 0.2; return Math.max(Math.abs(ax - want) - 0.013, (z > 0 ? 1.14 : 0.95) - y); }), [-0.13, 0.94, -0.16], [0.13, 1.34, 0.17], 0.0085, 'cloth', accent, body);
    add(both(0.006, hollow(pleat(flare(0.5, 0.182 * g, 0.172 + fat * 0.12), 0.006)), (x, _y, z) => -z - 0.035 + Math.abs(x) * 0.05), [-0.25, 0.48, -0.08], [0.25, 0.98, 0.27], 0.012, 'cloth', accent, hem);
    add(blend(0.006, both(0.011, shell(0.018), (_x, y) => Math.abs(y - 0.948) - 0.014), pair(limb([0.004, 0.945, -0.118 - fat * 0.2], [0.05, 0.965, -0.128 - fat * 0.2], 0.007, 0.017)), pair(limb([0.004, 0.94, -0.12 - fat * 0.2], [0.03, 0.83, -0.135 - fat * 0.2], 0.007, 0.011))), [-0.21, 0.8, -0.2], [0.21, 0.98, 0.26], 0.0085, 'cloth', `#${new Color(accent).multiplyScalar(0.8).getHexString()}`, body);
    add(both(0.004, grow(pleat(flare(0.5, 0.182 * g, 0.172 + fat * 0.12), 0.006), 0.006), (x, y, z) => Math.max(Math.abs(x) - 0.075, Math.abs(y - 0.79) - 0.05, -z)), [-0.09, 0.72, 0.05], [0.09, 0.86, 0.27], 0.0095, 'cloth', `#${new Color(accent).lerp(new Color('#ffffff'), 0.1).getHexString()}`, hem);
  } else if (outfit === 'robe') {
    add(pleat(flare(0.11, 0.2, 0.185), 0.013, 11), [-0.27, 0.09, -0.24], [0.27, 0.98, 0.24], 0.013, 'cloth', bottoms, hem);
    add(both(0.011, shell(0.013), (_x, y) => Math.abs(y - 0.958) - 0.034), [-0.21, 0.91, -0.18], [0.21, 1.01, 0.26], 0.0105, 'cloth', accent, body);
    for (const s of [1, -1]) add(both(0.011, shell(s > 0 ? 0.013 : 0.009), (x, y, z) => Math.max(Math.abs(x * s - (y - 1.09) * 0.42 + 0.006) - 0.02, 0.97 - y, z < -0.02 ? 1.28 - y : -1)), [-0.14, 0.95, -0.1], [0.14, 1.36, 0.17], 0.0085, 'cloth', '#f4efe4', body);
  } else if (outfit === 'skirt') {
    add(hollow(pleat(flare(0.44, 0.215 * g, 0.2), 0.009, 12)), [-0.28, 0.42, -0.25], [0.28, 0.98, 0.26], 0.0125, 'cloth', bottoms, hem);
    add(both(0.011, shell(0.009), (_x, y) => Math.abs(y - 0.95) - 0.02), [-0.2, 0.92, -0.18], [0.2, 0.99, 0.24], 0.0095, 'cloth', bottoms, body);
  } else if (outfit === 'coat') {
    add(both(0.006, hollow(pleat(flare(0.6, 0.182 * g, 0.165 + fat * 0.12), 0.006)), (x, y, z) => (z > 0 ? 0.012 + (0.95 - y) * 0.12 - Math.abs(x) : -1)), [-0.25, 0.58, -0.22], [0.25, 0.98, 0.27], 0.012, cloth, top, hem);
    add(both(0.011, shell(0.012), (x, y, z) => Math.max(Math.abs(x) - 0.013, -z, 0.93 - y)), [-0.03, 0.92, 0.04], [0.03, 1.3, 0.25], 0.008, 'cloth', accent, body);
  }
  if (outfit !== 'overalls' && outfit !== 'robe' && outfit !== 'apron') for (let i = 0; i < 4; i++) add(ball([0, 1.2 - i * 0.075, 0.1 + (outfit === 'coat' ? 0.008 : 0) + fat * (0.09 + i * 0.05)], [0.0088, 0.0088, 0.0075]), [-0.02, 1.18 - i * 0.075, 0.07], [0.02, 1.22 - i * 0.075, 0.2], 0.0055, 'hide', outfit === 'coat' ? '#c9a24e' : '#f5f0e2', body);
  const towel = L.towel === undefined ? '#9db7c0' : L.towel;
  if (towel) {
    const ring: Form = (x, y, z) => { const r = Math.hypot(x / 1.12, z - 0.004) - 0.07; return Math.hypot(r, (y - 1.312 + z * 0.3) * 0.8) - 0.0215 - Math.sin(Math.atan2(x, z) * 14) * 0.0018; };
    add(blend(0.018, ring, limb([0.045, 1.275, 0.088], [0.062, 1.12, 0.112 + fat * 0.07], 0.021, 0.024), limb([0.03, 1.285, 0.09], [0.022, 1.17, 0.113 + fat * 0.06], 0.018, 0.02)), [-0.12, 1.08, -0.12], [0.12, 1.36, 0.17], 0.0082, 'cloth', towel, body);
  }
  return out;
}

/** Relaxed hands: palm, four fingers gently curled, and a thumb. Modelled in line with the arm. */
function hands(): Form {
  const s = Math.sin(ARM_OUT), c = Math.cos(ARM_OUT);
  // (along the arm, towards the palm, towards the thumb) -> world
  const w = (a: number, p: number, t: number): V3 => [0.142 + s * a - c * p, 1.262 - c * a - s * p, t];
  const palm = blend(0.02, limb(w(0.41, 0, 0), w(0.455, 0, 0), 0.0225, 0.022), limb(w(0.47, 0.002, 0.016), w(0.505, 0.004, 0.019), 0.0165, 0.0145), limb(w(0.47, 0.002, -0.014), w(0.505, 0.004, -0.017), 0.0165, 0.0135));
  const fingers = [0.026, 0.0085, -0.009, -0.025].map((t, i) => { const l = [0.034, 0.04, 0.036, 0.026][i]; return blend(0.006, limb(w(0.505, 0.004, t), w(0.505 + l, 0.011, t), 0.0098, 0.0092), limb(w(0.505 + l, 0.011, t), w(0.505 + l * 1.65, 0.026, t * 0.94), 0.0092, 0.0078)); });
  const thumb = blend(0.008, limb(w(0.462, 0.006, 0.022), w(0.494, 0.019, 0.042), 0.0118, 0.0102), limb(w(0.494, 0.019, 0.042), w(0.522, 0.027, 0.042), 0.0102, 0.0085));
  let all = fingers[0];
  for (const f of fingers.slice(1)) all = blend(0.0025, all, f);
  return pair(blend(0.012, palm, all, thumb));
}

function feet(L: Look, shoe: string, add: (f: Form, a: V3, b: V3, cell: number, s: Stuff, t: Tint, bind: Bind) => void) {
  const boot = L.boots !== false && L.outfit !== 'skirt' && L.outfit !== 'robe';
  const foot = blend(0.035, ball([0.09, 0.052, 0.088], [0.05, 0.044, 0.062]), limb([0.089, 0.052, -0.028], [0.09, 0.05, 0.08], 0.04, 0.041), limb([0.088, 0.06, -0.012], [0.088, boot ? 0.27 : 0.1, -0.004], boot ? 0.052 : 0.046, boot ? 0.066 : 0.044));
  add(pair(both(0.006, foot, (_x, y) => Math.max(0.018 - y, y - (boot ? 0.275 : 0.105)))), [-0.17, 0.005, -0.1], [0.17, boot ? 0.3 : 0.13, 0.17], 0.0095, 'hide', shoe, legs);
  add(pair(both(0.005, grow(foot, 0.006), (_x, y) => Math.max(0.0 - y, y - 0.026))), [-0.17, -0.01, -0.1], [0.17, 0.04, 0.17], 0.0085, 'hide', boot ? '#2a2826' : '#efe9dc', legs);
  if (boot) add(pair(both(0.004, limb([0.088, 0.24, -0.004], [0.088, 0.3, -0.004], 0.0715, 0.0725), (_x, y) => Math.max(0.254 - y, y - 0.281))), [-0.18, 0.24, -0.09], [0.18, 0.3, 0.09], 0.009, 'hide', shoe, legs);
}

function hat(L: Look, bare: Form): { form: Form; stuff: Stuff; tint: Tint } | null {
  const kind = L.hat ?? 'straw', accent = L.accent ?? '#a8402f';
  const crown = (thick: number, rim: number, tip = 0): Form => both(0.008, grow(bare, thick), (_x, y, z) => HY + rim - z * tip - y);
  if (kind === 'straw') {
    const color = L.hatColor ?? '#e0c383';
    const top = both(0.02, both(0.008, grow(bare, 0.022), (_x, y, z) => HY + 0.07 - z * -0.1 - y), (_x, y) => y - HY - 0.17);
    const brim: Form = (x, y, z) => { const r = Math.hypot(x, (z + 0.008) * 0.95), lie = HY + 0.074 + z * 0.1 - smoothstep(0.1, 0.235, r) * 0.03 + Math.sin(Math.atan2(x, z) * 3 + 1) * 0.004 * smoothstep(0.12, 0.23, r); return blunt(Math.abs(y - lie) * 0.92 - 0.0075, r - 0.225, 0.011); };
    return { form: blend(0.012, top, brim), stuff: 'straw', tint: (_x, y, z) => { const h = y - (HY + 0.074 + z * 0.1); return h > 0.012 && h < 0.04 ? accent : color; } };
  }
  if (kind === 'cap') {
    const color = L.hatColor ?? '#355576';
    const peak: Form = (x, y, z) => { const r = Math.hypot(x * 1.12, z - 0.045), lie = HY + 0.079 - (z - 0.09) * 0.16 - x * x * 2.6; return Math.max(blunt(Math.abs(y - lie) * 0.9 - 0.0068, r - 0.138, 0.01), 0.075 - z); };
    return { form: blend(0.008, crown(0.02, 0.062, 0.1), peak, ball(at(0, 0.164, -0.01), 0.009)), stuff: 'cloth', tint: color };
  }
  if (kind === 'scarf') return { form: blend(0.012, both(0.01, swirl(grow(bare, 0.0195), 11, 0.0018), (_x, y, z) => HY + lerp(-0.062, 0.062, smoothstep(-0.03, 0.06, z)) - y), ball(at(0, -0.035, -0.128), [0.026, 0.017, 0.017]), limb(at(0.01, -0.045, -0.13), at(0.04, -0.1, -0.135), 0.008, 0.018), limb(at(-0.01, -0.045, -0.13), at(-0.03, -0.108, -0.13), 0.008, 0.018)), stuff: 'cloth', tint: L.hatColor ?? '#ded6c2' };
  if (kind === 'beanie') return { form: blend(0.01, swirl(crown(0.02, 0.05, 0.16), 34, 0.0014), both(0.006, grow(bare, 0.028), (_x, y, z) => Math.abs(y - HY - 0.062 + z * 0.16) - 0.017)), stuff: 'cloth', tint: L.hatColor ?? '#8a4a3c' };
  if (kind === 'band') return { form: blend(0.006, both(0.005, grow(bare, 0.023), (_x, y, z) => Math.abs(y - HY - 0.062 + z * 0.08) - 0.0135), ball(at(0.03, 0.062, -0.135), [0.018, 0.014, 0.013]), limb(at(0.03, 0.062, -0.135), at(0.055, 0.01, -0.15), 0.006, 0.013)), stuff: 'cloth', tint: L.hatColor ?? '#f1ece0' };
  return null;
}

/** Eyes, brows and mouth: crisp little shapes that move. */
function features(L: Look, put: (g: BufferGeometry, color: string, stuff: Stuff, bone: Bone) => void) {
  const eyes = L.eyes ?? 'open', iris = L.iris ?? '#4a3020', dark = '#1d1512', brow = L.beard ?? (L.hair ?? '#3a2a22'), old = L.age ?? 0;
  const arc = (r: number, tube: number, span: number, mid: number) => new TorusGeometry(r, tube, 6, 18, span).rotateZ(mid - span / 2);
  const E: V3 = [0.041, 0.005, 0.0945];
  for (const s of [-1, 1]) {
    const turn = s * 0.27, place = (g: BufferGeometry, x = 0, y = 0, z = 0) => g.translate(x, y, z).rotateY(turn).translate(s * E[0], HY + E[1], E[2]);
    if (eyes === 'smile') put(place(arc(0.0165, 0.0026, 2.3, Math.PI / 2).scale(1, 0.72, 1), 0, -0.0065, 0.0085), dark, 'hide', 'eyes');
    else {
      const tall = eyes === 'sleepy' ? 0.72 : 1;
      put(place(new SphereGeometry(1, 20, 14).scale(0.0178, 0.0165 * tall, 0.0105)), '#f3eee4', 'wet', 'eyes');
      put(place(new SphereGeometry(1, 20, 12).scale(0.0124, 0.0142 * tall, 0.005), -s * 0.0012, -0.0012, 0.0078), iris, 'wet', 'eyes');
      put(place(new SphereGeometry(1, 14, 10).scale(0.0076, 0.0092 * tall, 0.0035), -s * 0.0012, -0.0012, 0.0106), dark, 'wet', 'eyes');
      put(place(new SphereGeometry(1, 10, 8).scale(0.0031, 0.0035, 0.0016), 0.0032, 0.0054 * tall, 0.0131), '#ffffff', 'wet', 'eyes');
      // Upper lid and lashes
      put(place(new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, 1.12).scale(0.0194, 0.0188 * tall, 0.0128).rotateX(0.12), 0, 0.0004, 0), `#${new Color(L.skin ?? '#e2b08c').multiplyScalar(0.86).getHexString()}`, 'skin', 'eyes');
      put(place(arc(0.0186, 0.002, 2.2, Math.PI / 2).scale(1.0, 0.62 * tall, 1), 0, -0.0014, 0.0104), dark, 'hide', 'eyes');
      put(place(new CylinderGeometry(0.0006, 0.0019, 0.008, 6).rotateZ(-s * 0.95), s * 0.0185, 0.0052 * tall, 0.0075), dark, 'hide', 'eyes');
    }
    put(new TorusGeometry(0.03, 0.004 + old * 0.0012, 6, 14, 0.95).rotateZ(Math.PI / 2 - 0.475).scale(0.84, 0.5, 1).translate(0, -0.013, 0).rotateZ(-s * 0.1).rotateY(s * 0.36).translate(s * 0.0425, HY + 0.045, 0.1005), brow, 'hair', 'brows');
    if (L.glasses) {
      put(place(new TorusGeometry(0.0255, 0.0019, 6, 26), 0, -0.002, 0.0215), '#3b2c24', 'hide', 'head');
      put(new CylinderGeometry(0.0017, 0.0017, 0.112, 5).rotateX(Math.PI / 2).rotateY(-s * 0.36).translate(s * 0.0865, HY + 0.003, 0.052), '#3b2c24', 'hide', 'head');
    }
  }
  if (L.glasses) put(new CylinderGeometry(0.0017, 0.0017, 0.021, 5).rotateZ(Math.PI / 2).translate(0, HY + 0.006, 0.1235), '#3b2c24', 'hide', 'head');
  put(new TorusGeometry(0.032, 0.0021, 6, 16, 1.15).rotateZ(-Math.PI / 2 - 0.575).scale(1, 0.8, 1).rotateX(-0.12).translate(0, HY - 0.0335, 0.1055), '#8a4438', 'hide', 'head');
  put(new SphereGeometry(1, 16, 10).scale(0.0135, 0.0105, 0.004).translate(0, HY - 0.0605, 0.1015), '#5d211f', 'wet', 'mouth');
}

/** Build someone's mesh a garment at a time. Fineness is 1 up close, more for further away. */
export function* figureSteps(L: Look, coarse = 1): Generator<void, BufferGeometry> {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], stuff: number[] = [], bone: number[] = [], weight: number[] = [], idx: number[] = [], c = new Color(), all = parts(L);
  const bindTo = (w: Weights) => {
    const top = w.filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((n, q) => n + q[1], 0);
    for (let i = 0; i < 4; i++) { bone.push(top[i] ? id(top[i][0]) : 0); weight.push(top[i] ? top[i][1] / sum : 0); }
  };
  // Shade gathers where parts crowd together: under a chin, a brim, an arm
  const crowd = all.filter((p) => p.cell > 0.006);
  for (const p of all) {
    const m = sculpt(p.form, p.min, p.max, p.cell * coarse * 1.12), start = pos.length / 3;
    for (let i = 0; i < m.pos.length; i += 3) {
      const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], nx = m.nor[i], ny = m.nor[i + 1], nz = m.nor[i + 2];
      let shade = 1;
      for (const h of [0.02, 0.055]) {
        const ax = x + nx * h, ay = y + ny * h, az = z + nz * h;
        let d = h;
        for (const o of crowd) if (ax > o.min[0] - h && ax < o.max[0] + h && ay > o.min[1] - h && ay < o.max[1] + h && az > o.min[2] - h && az < o.max[2] + h) d = Math.min(d, o.form(ax, ay, az));
        shade -= clamp(1 - d / h, 0, 1) * 0.27;
      }
      c.set(typeof p.tint === 'string' ? p.tint : p.tint(x, y, z)).multiplyScalar(shade);
      if (p.stuff === 'skin') { c.g *= 0.86 + shade * 0.14; c.b *= 0.82 + shade * 0.18; }
      col.push(c.r, c.g, c.b); stuff.push(STUFF[p.stuff]); bindTo(p.bind(x, y, z));
    }
    for (const v of m.pos) pos.push(v);
    for (const v of m.nor) nor.push(v);
    for (const v of m.idx) idx.push(v + start);
    yield;
  }
  features(L, (g, color, kind, b) => {
    const start = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, ix = g.index!;
    c.set(color);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); stuff.push(STUFF[kind]); bone.push(id(b), 0, 0, 0); weight.push(1, 0, 0, 0); }
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + start);
    g.dispose();
  });
  const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n);
  g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(col, 3)); g.setAttribute('aStuff', f(stuff, 1));
  g.setAttribute('skinIndex', new Uint16BufferAttribute(bone, 4)); g.setAttribute('skinWeight', f(weight, 4));
  g.setIndex(idx);
  return g;
}
/** The same, all at once. */
export function figure(L: Look, coarse = 1) {
  const work = figureSteps(L, coarse);
  for (;;) { const r = work.next(); if (r.done) return r.value; }
}
