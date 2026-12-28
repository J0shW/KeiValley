import { smoothstep } from '../core/math';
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
  /** Something open over the top: a loose wide-sleeved hanten, a jacket, a waistcoat, a cardigan; or a boiler suit's top half tied round the waist; or a cook's double-breasted front; or done up to the chin, a quilted winter jacket or a hooded raincoat. */
  layer?: 'hanten' | 'jacket' | 'vest' | 'cardigan' | 'tied' | 'cook' | 'puffer' | 'raincoat'; layerColor?: string; layerTrim?: string;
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
/** How high hips end up when somebody sits down of their own accord. */
export const SITTING = HIP - 0.36;
export const ARM_OUT = 0.42; // arms are modelled held away from the body, so sleeves don't fuse to it
export const UPPER = 0.25, FORE = 0.235, SHOULDER = 1.305;
/** Where a face is built from: between the eyes. */
export const FACE: V3 = [0, 1.512, 0.022], FACE_SIZE = 1.1;
const face = (x: number, y: number, z: number): V3 => [FACE[0] + x * FACE_SIZE, FACE[1] + y * FACE_SIZE, FACE[2] + z * FACE_SIZE];
/** A young face is short below the nose, so the mouth sits higher. */
export const mouthUp = (L: Look) => (L.young ? 0.002 : 0);
/** Middle of an eyeball, in face space. */
export const EYE: V3 = [0.0325, -0.002, 0.0672];
export const BONES = ['hips', 'spine', 'chest', 'head', 'jaw', 'eyeR', 'eyeL', 'lids', 'brows', 'mouth', 'clavR', 'deltR', 'armR', 'elbR', 'foreR', 'twistR', 'handR', 'clavL', 'deltL', 'armL', 'elbL', 'foreL', 'twistL', 'handL', 'seatR', 'legR', 'kneeR', 'shinR', 'footR', 'seatL', 'legL', 'kneeL', 'shinL', 'footL'] as const;
export type Bone = (typeof BONES)[number];
/**
 * Alongside the joints that really turn are ones that only go halfway: `delt` at the shoulder, `elb`, `twist` above
 * the wrist, `seat` at the hip and `knee`. Skin passes from one side of a joint to the other by way of them, so it
 * bends round in a curve and doesn't pinch.
 */
export const PARENT: Record<Bone, Bone | null> = {
  hips: null, spine: 'hips', chest: 'spine', head: 'chest', jaw: 'head', eyeR: 'head', eyeL: 'head', lids: 'head', brows: 'head', mouth: 'jaw',
  clavR: 'chest', deltR: 'clavR', armR: 'clavR', elbR: 'armR', foreR: 'armR', twistR: 'foreR', handR: 'foreR', clavL: 'chest', deltL: 'clavL', armL: 'clavL', elbL: 'armL', foreL: 'armL', twistL: 'foreL', handL: 'foreL',
  seatR: 'hips', legR: 'hips', kneeR: 'legR', shinR: 'legR', footR: 'shinR', seatL: 'hips', legL: 'hips', kneeL: 'legL', shinL: 'legL', footL: 'shinL',
};
/** Half the distance between the shoulder joints. */
export const span = (L: Look) => 0.147 * (L.broad ?? 1);
export const armAt = (L: Look, d: number): [number, number] => [span(L) + Math.sin(ARM_OUT) * d, SHOULDER - Math.cos(ARM_OUT) * d];
export function rest(L: Look): Record<Bone, V3> {
  const w = span(L), [ex, ey] = armAt(L, UPPER), [hx, hy] = armAt(L, UPPER + FORE), eye = face(...EYE);
  return {
    hips: [0, HIP, 0], spine: [0, 0.985, 0], chest: [0, 1.135, 0], head: [0, 1.392, 0.004], jaw: face(0, -0.03, 0.005), eyeR: [-eye[0], eye[1], eye[2]], eyeL: eye, lids: [0, eye[1], eye[2]], brows: face(0, 0.025, 0.08), mouth: face(0, -0.0635 + mouthUp(L), 0.08),
    clavR: [-0.022, SHOULDER + 0.012, 0], deltR: [-w, SHOULDER, 0], armR: [-w, SHOULDER, 0], elbR: [-ex, ey, 0], foreR: [-ex, ey, 0], twistR: [-hx, hy, 0], handR: [-hx, hy, 0],
    clavL: [0.022, SHOULDER + 0.012, 0], deltL: [w, SHOULDER, 0], armL: [w, SHOULDER, 0], elbL: [ex, ey, 0], foreL: [ex, ey, 0], twistL: [hx, hy, 0], handL: [hx, hy, 0],
    seatR: [-0.084, HIP, 0], legR: [-0.084, HIP, 0], kneeR: [-0.095, 0.475, 0.006], shinR: [-0.095, 0.475, 0.006], footR: [-0.1, 0.088, -0.006],
    seatL: [0.084, HIP, 0], legL: [0.084, HIP, 0], kneeL: [0.095, 0.475, 0.006], shinL: [0.095, 0.475, 0.006], footL: [0.1, 0.088, -0.006],
  };
}
/** How far down an arm a point is, and how far off its line: up and outwards is positive. */
export const onArm = (L: Look, x: number, y: number) => {
  const ax = Math.abs(x) - span(L), ay = y - SHOULDER, s = Math.sin(ARM_OUT), c = Math.cos(ARM_OUT);
  return { along: ax * s - ay * c, across: ax * c + ay * s };
};

export type Weights = [Bone, number][];
export type Bind = (x: number, y: number, z: number) => Weights;
export const only = (b: Bone): Bind => () => [[b, 1]];
/** From one side of a joint, by way of its halfway bone, to the other. `t` runs 0..1. */
const through = (a: Bone, mid: Bone, b: Bone, t: number, w: number): Weights => [[a, w * Math.max(0, 1 - 2 * t)], [mid, w * (1 - Math.abs(2 * t - 1))], [b, w * Math.max(0, 2 * t - 1)]];
/** Arms, sleeves and hands: everything from the collarbone out. */
export const body = (L: Look): Bind => (x, y) => {
  const { along, across } = onArm(L, x, y), side = x < 0 ? 'R' : 'L', S = smoothstep(-0.05, 0.095, along + across * 0.15);
  if (along < UPPER - 0.07) return through(`clav${side}`, `delt${side}`, `arm${side}`, S, 1);
  if (along < UPPER + 0.07) return through(`arm${side}`, `elb${side}`, `fore${side}`, smoothstep(UPPER - 0.062, UPPER + 0.062, along), 1);
  const hand = smoothstep(UPPER + FORE - 0.02, UPPER + FORE + 0.018, along), turn = smoothstep(UPPER + 0.07, UPPER + FORE - 0.03, along);
  return [[`fore${side}`, (1 - hand) * (1 - turn)], [`twist${side}`, (1 - hand) * turn], [`hand${side}`, hand]];
};
/** Things worn on the body that the arms don't carry with them: straps, sashes, aprons, collars. The tops of the shoulders go with the collarbones. */
export const trunk: Bind = (x, y) => {
  const sp = smoothstep(0.91, 1.02, y), ch = smoothstep(1.03, 1.18, y), hd = smoothstep(1.35, 1.415, y), cl = smoothstep(0.045, 0.13, Math.abs(x)) * smoothstep(1.16, 1.28, y);
  return [['hips', 1 - sp], ['spine', sp * (1 - ch)], ['chest', ch * (1 - hd) * (1 - cl)], [x < 0 ? 'clavR' : 'clavL', ch * (1 - hd) * cl], ['head', hd]];
};
/** The body of a shirt or jacket: it's drawn up a little at the armpit, and otherwise lets the arms get on with it. */
export const flank = (L: Look, wear: 'shirt' | 'jacket' | 'vest' = 'shirt'): Bind => {
  const arms = body(L);
  return (x, y, z) => {
    const { along, across } = onArm(L, x, y), k = smoothstep(-0.05, 0.03, along) * smoothstep(0.2, 0.07, along) * (wear === 'jacket' ? smoothstep(-0.095, -0.015, across) : smoothstep(-0.105, -0.045, across)) * (wear === 'vest' ? 0.3 : 0.35 + 0.65 * smoothstep(-0.035, 0.025, across)), low = y > 0.98 ? trunk(x, y, z) : hem(x, y, z);
    return k < 0.004 ? low : [...arms(x, y, z).map(([b, w]): [Bone, number] => [b, w * k]), ...low.map(([b, w]): [Bone, number] => [b, w * (1 - k)])];
  };
};
/** The head's own skin: neck, skull, and a jaw that opens a little. */
export const visage = (L: Look): Bind => (_x, y, z) => {
  const hd = smoothstep(1.34, 1.41, y), low = (FACE[1] - y) / FACE_SIZE + mouthUp(L), jaw = smoothstep(0.058, 0.068, low) * smoothstep(-0.005, 0.045, (z - FACE[2]) / FACE_SIZE) * smoothstep(0.128, 0.104, low);
  return [['chest', 1 - hd], ['head', hd * (1 - jaw)], ['jaw', hd * jaw]];
};
export const legs: Bind = (x, y) => {
  const side = x < 0 ? 'R' : 'L', t = smoothstep(0.95, 0.765, y + Math.max(0, 0.06 - Math.abs(x)) * 1.2), foot = smoothstep(0.13, 0.08, y);
  if (y > 0.6) return through('hips', `seat${side}`, `leg${side}`, t, 1);
  return [...through(`leg${side}`, `knee${side}`, `shin${side}`, smoothstep(0.545, 0.405, y), 1 - foot), [`foot${side}`, foot]];
};
/** Hanging cloth follows both legs, more on its own side. */
export const hem: Bind = (x, y, z) => {
  if (y > 0.98) return trunk(x, y, z);
  const t = smoothstep(0.93, 0.62, y), left = smoothstep(-0.13, 0.13, x), low = smoothstep(0.52, 0.24, y) * 0.8, out: Weights = [];
  for (const [side, w] of [['L', left], ['R', 1 - left]] as const) out.push(...through('hips', `seat${side}`, `leg${side}`, t, w * (1 - low)), [`shin${side}`, w * low]);
  return out.filter((q) => q[1] > 0.002);
};

/** What a bit of a person is made of. Stored per vertex, so a whole person is one draw call. */
export const STUFF = { skin: 0, cloth: 1, hair: 2, hide: 3, wet: 4, straw: 5, metal: 6, knit: 7, eye: 8 } as const;
export type Stuff = keyof typeof STUFF;
/** Patterns in the cloth, drawn per pixel. */
export const PRINT = { none: 0, stripe: 1, check: 2, paint: 3 } as const;
