import { clamp, smoothstep } from '../core/math';
import type { V3 } from './sculpt';

/** What someone looks like. Everything is optional; the defaults are the player. */
export interface Look {
  skin?: string; hair?: string; hairStyle?: 'short' | 'bob' | 'bun' | 'none' | 'tail' | 'long' | 'curly' | 'tuft' | 'crop';
  hat?: 'straw' | 'cap' | 'ballcap' | 'scarf' | 'beanie' | 'band' | 'none'; hatColor?: string; /** Peak of a baseball cap. */ peak?: string;
  top?: string; pattern?: 'stripe' | 'check'; sleeves?: 'short' | 'elbow' | 'long'; bottoms?: string;
  outfit?: 'overalls' | 'dungarees' | 'trousers' | 'apron' | 'robe' | 'skirt' | 'coat'; accent?: string;
  shoes?: string; boots?: boolean; towel?: string | null; beard?: string; moustache?: string; glasses?: boolean;
  height?: number; girth?: number;
  /** How trousers are cut. Shorts and skirts show the legs. */
  cut?: 'straight' | 'wide' | 'gathered' | 'shorts'; longSkirt?: boolean;
  /** Something open over the top: a loose wide-sleeved hanten, a jacket, a waistcoat, a cardigan; or a boiler suit's top half tied round the waist; or a cook's double-breasted front. */
  layer?: 'hanten' | 'jacket' | 'vest' | 'cardigan' | 'tied' | 'cook'; layerColor?: string; layerTrim?: string;
  /** Left and right, since not everyone matches. */
  socks?: [string, string];
  /** How thick the neck is, 1 being average. */
  neck?: number;
  /** Width of the shoulders, 1 being average. */
  broad?: number;
  /** A woman's figure. */
  bust?: boolean;
  /** Forward lean of an older back, in radians. */
  stoop?: number;
  umbrella?: string;
  hands?: 'loose' | 'behind' | 'hips' | 'lap' | 'pockets';
  /** Eyes creased shut in a smile, wide open, or half asleep. */
  eyes?: 'open' | 'calm' | 'smile' | 'sleepy'; iris?: string;
  /** Face shape: 1 is average. */
  jaw?: number; nose?: number; cheeks?: number; chin?: number; wide?: number; smile?: number; freckles?: number;
  /** Lines around the eyes and mouth. 0..1. */
  age?: number;
  /** In their twenties: a shorter, slimmer lower face and smooth lids. */
  young?: boolean;
  /** A child's proportions. */
  child?: boolean;
  /** The little things that make someone themselves. */
  wears?: ('pencil' | 'paint' | 'whistle' | 'pens' | 'wrench' | 'plaster' | 'comb' | 'satchel' | 'clip')[];
}

/** Bones, their parents, and where they sit in the modelling pose (metres, feet at the origin). */
export const HIP = 0.875;
export const ARM_OUT = 0.42; // arms are modelled held away from the body, so sleeves don't fuse to it
export const UPPER = 0.25, FORE = 0.235, SHOULDER = 1.305;
/** Where a face is built from: between the eyes. */
export const FACE: V3 = [0, 1.512, 0.022], FACE_SIZE = 1.1;
const face = (x: number, y: number, z: number): V3 => [FACE[0] + x * FACE_SIZE, FACE[1] + y * FACE_SIZE, FACE[2] + z * FACE_SIZE];
/** Middle of an eyeball, in face space. */
export const EYE: V3 = [0.0325, -0.002, 0.0672];
export const BONES = ['hips', 'spine', 'chest', 'head', 'jaw', 'eyeR', 'eyeL', 'lids', 'brows', 'mouth', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'] as const;
export type Bone = (typeof BONES)[number];
export const PARENT: Record<Bone, Bone | null> = {
  hips: null, spine: 'hips', chest: 'spine', head: 'chest', jaw: 'head', eyeR: 'head', eyeL: 'head', lids: 'head', brows: 'head', mouth: 'jaw', armR: 'chest', foreR: 'armR', handR: 'foreR', armL: 'chest', foreL: 'armL', handL: 'foreL',
  legR: 'hips', shinR: 'legR', footR: 'shinR', legL: 'hips', shinL: 'legL', footL: 'shinL',
};
/** Half the distance between the shoulder joints. */
export const span = (L: Look) => 0.147 * (L.broad ?? 1);
export const armAt = (L: Look, d: number): [number, number] => [span(L) + Math.sin(ARM_OUT) * d, SHOULDER - Math.cos(ARM_OUT) * d];
export function rest(L: Look): Record<Bone, V3> {
  const w = span(L), [ex, ey] = armAt(L, UPPER), [hx, hy] = armAt(L, UPPER + FORE), eye = face(...EYE);
  return {
    hips: [0, HIP, 0], spine: [0, 0.985, 0], chest: [0, 1.135, 0], head: [0, 1.392, 0.004], jaw: face(0, -0.03, 0.005), eyeR: [-eye[0], eye[1], eye[2]], eyeL: eye, lids: [0, eye[1], eye[2]], brows: face(0, 0.025, 0.08), mouth: face(0, -0.0635, 0.08),
    armR: [-w, SHOULDER, 0], foreR: [-ex, ey, 0], handR: [-hx, hy, 0], armL: [w, SHOULDER, 0], foreL: [ex, ey, 0], handL: [hx, hy, 0],
    legR: [-0.084, HIP, 0], shinR: [-0.095, 0.475, 0.006], footR: [-0.1, 0.088, -0.006], legL: [0.084, HIP, 0], shinL: [0.095, 0.475, 0.006], footL: [0.1, 0.088, -0.006],
  };
}
/** How far down an arm a point is, and how far off its line. */
export const onArm = (L: Look, x: number, y: number) => {
  const ax = Math.abs(x) - span(L), ay = y - SHOULDER, s = Math.sin(ARM_OUT), c = Math.cos(ARM_OUT), along = ax * s - ay * c, off = Math.abs(ax * c + ay * s);
  return { along, k: smoothstep(-0.035, 0.07, along) * (1 - smoothstep(0.085, 0.13, off)) * smoothstep(-0.02, 0.026, ax + Math.max(0, ay)) };
};

export type Weights = [Bone, number][];
export type Bind = (x: number, y: number, z: number) => Weights;
export const only = (b: Bone): Bind => () => [[b, 1]];
/** Everything from the hips up: back, shoulders, arms and hands. */
export const body = (L: Look): Bind => (x, y) => {
  const { along, k } = onArm(L, x, y), side = x < 0 ? 'R' : 'L', out: Weights = [];
  if (k > 0.001) {
    const low = smoothstep(UPPER - 0.045, UPPER + 0.045, along), hand = smoothstep(UPPER + FORE - 0.018, UPPER + FORE + 0.016, along);
    out.push([`arm${side}`, k * (1 - low)], [`fore${side}`, k * low * (1 - hand)], [`hand${side}`, k * low * hand]);
  }
  const t = 1 - k, sp = smoothstep(0.91, 1.02, y), ch = smoothstep(1.03, 1.18, y), hd = smoothstep(1.35, 1.415, y);
  out.push(['hips', t * (1 - sp)], ['spine', t * sp * (1 - ch)], ['chest', t * ch * (1 - hd)], ['head', t * hd]);
  return out;
};
/** Things worn on the body that the arms don't carry with them: straps, sashes, aprons, collars. */
export const trunk: Bind = (_x, y) => {
  const sp = smoothstep(0.91, 1.02, y), ch = smoothstep(1.03, 1.18, y), hd = smoothstep(1.35, 1.415, y);
  return [['hips', 1 - sp], ['spine', sp * (1 - ch)], ['chest', ch * (1 - hd)], ['head', hd]];
};
/** The sides of a shirt or jacket: the shoulders go with the arms, the waist doesn't. */
export const flank = (L: Look): Bind => {
  const arms = body(L);
  return (x, y, z) => { const k = smoothstep(1.06, 1.19, y), low = y > 0.98 ? trunk(x, y, z) : hem(x, y, z); return k >= 1 ? arms(x, y, z) : k <= 0 ? low : [...arms(x, y, z).map(([b, w]): [Bone, number] => [b, w * k]), ...low.map(([b, w]): [Bone, number] => [b, w * (1 - k)])]; };
};
/** The head's own skin: neck, skull, and a jaw that opens a little. */
export const visage: Bind = (_x, y, z) => {
  const hd = smoothstep(1.34, 1.41, y), low = (FACE[1] - y) / FACE_SIZE, jaw = smoothstep(0.058, 0.068, low) * smoothstep(-0.005, 0.045, (z - FACE[2]) / FACE_SIZE) * smoothstep(0.128, 0.104, low);
  return [['chest', 1 - hd], ['head', hd * (1 - jaw)], ['jaw', hd * jaw]];
};
export const legs: Bind = (x, y) => {
  const side = x < 0 ? 'R' : 'L', hip = smoothstep(0.79, 0.93, y + Math.max(0, 0.06 - Math.abs(x)) * 1.2), low = smoothstep(0.525, 0.425, y), foot = smoothstep(0.13, 0.08, y);
  return [['hips', hip], [`leg${side}`, (1 - hip) * (1 - low)], [`shin${side}`, (1 - hip) * low * (1 - foot)], [`foot${side}`, (1 - hip) * low * foot]];
};
/** Hanging cloth follows both legs, more on its own side. */
export const hem: Bind = (x, y, z) => {
  if (y > 0.98) return trunk(x, y, z);
  const hip = smoothstep(0.62, 0.91, y), left = smoothstep(-0.13, 0.13, x), low = clamp(smoothstep(0.52, 0.24, y) * 0.8, 0, 1), all: Weights = [['hips', hip], ['legL', (1 - hip) * left * (1 - low)], ['legR', (1 - hip) * (1 - left) * (1 - low)], ['shinL', (1 - hip) * left * low], ['shinR', (1 - hip) * (1 - left) * low]];
  return all.filter((w) => w[1] > 0.002);
};

/** What a bit of a person is made of. Stored per vertex, so a whole person is one draw call. */
export const STUFF = { skin: 0, cloth: 1, hair: 2, hide: 3, wet: 4, straw: 5, metal: 6, knit: 7, eye: 8 } as const;
export type Stuff = keyof typeof STUFF;
/** Patterns in the cloth, drawn per pixel. */
export const PRINT = { none: 0, stripe: 1, check: 2, paint: 3 } as const;
