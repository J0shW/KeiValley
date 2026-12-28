import { clamp, lerp, smoothstep } from '../core/math';

/**
 * How a person gets about. Everything is worked out from the foot up: while a foot is down it travels
 * back under the body exactly as fast as the body travels forward, so it never slides on the ground.
 * Lengths are for somebody of the usual height; speeds should be scaled to match.
 */

/** Ankle to sole, and to the heel and the ball of the foot. */
export const SOLE = 0.088, HEEL = -0.06, TOE = 0.15;

/** Ground covered in one full cycle, left and right. People take longer steps as well as quicker ones. */
export const stride = (v: number) => (v < 1.5 ? 0.6 + v * 0.55 : 1.425 + (v - 1.5) * 0.34);
/** Share of the cycle each foot spends on the ground: over half is walking, under half leaves both in the air. */
const down = (v: number) => (v < 1.5 ? 0.62 : v < 3.1 ? lerp(0.62, 0.43, (v - 1.5) / 1.6) : Math.max(0.27, lerp(0.43, 0.29, (v - 3.1) / 2.8)));
/** 0 walking, 1 running flat out. */
export const running = (v: number) => smoothstep(1.7, 5.2, v);

export interface Step { /** Ankle: ahead of the hip, and above the ground. */ z: number; y: number; /** Heel up, toe down. */ pitch: number; planted: boolean }

/** Ankle position for a foot rolled about its heel or its ball, with the flat foot's ankle at `z`. */
function roll(z: number, pitch: number, out: Step) {
  const about = pitch > 0 ? TOE : HEEL, c = Math.cos(pitch), s = Math.sin(pitch);
  out.z = z + about + SOLE * s - about * c; out.y = SOLE * c + about * s; out.pitch = pitch;
}
const from: Step = { z: 0, y: 0, pitch: 0, planted: false }, to: Step = { z: 0, y: 0, pitch: 0, planted: false };

/** Where a foot is, `at` cycles since the body passed over it (any number; whole cycles repeat). */
export function step(at: number, v: number, out: Step) {
  const w = at - Math.round(at), D = down(v), L = stride(v), run = running(v), half = D / 2;
  // A runner lands nearly flat, close in under the body, and leaves it well behind
  const lead = -0.015 - 0.07 * run, strike = lerp(-0.34, -0.06, run) * Math.min(1, v / 1.2), push = lerp(0.62, 0.95, run) * Math.min(1, 0.35 + v / 2);
  if (Math.abs(w) <= half) {
    const t = (w + half) / D;
    roll(lead - w * L, strike * (1 - smoothstep(0, 0.2, t)) + push * smoothstep(0.52, 1, t), out);
    out.planted = true;
    return out;
  }
  // Through the air, leaving and arriving at the speed of the ground
  const q = (w > 0 ? w - half : w + 1 - half) / (1 - D);
  roll(lead - half * L, push, from); roll(lead + half * L, strike, to);
  const m = -L * (1 - D) * lerp(0.35, 0.55, run), q2 = q * q, q3 = q2 * q, up = Math.sin(Math.PI * Math.pow(q, lerp(0.8, 0.72, run)));
  out.z = from.z * (2 * q3 - 3 * q2 + 1) + m * (q3 - 2 * q2 + q) + to.z * (3 * q2 - 2 * q3) + m * (q3 - q2);
  out.y = lerp(from.y, to.y, smoothstep(0, 1, q)) + up * lerp(0.035, 0.34, run) * Math.min(1, 0.4 + v / 2);
  out.pitch = lerp(push, strike, smoothstep(0.05, 0.85, q)) + up * (1 - q) * 0.9 * run;
  out.planted = false;
  return out;
}

/** Thigh and shin angles that put the ankle `y` below the hip and `z` ahead of it. Thigh `a` long, shin `b`. */
export function bend(a: number, b: number, y: number, z: number): [number, number] {
  const far = clamp(Math.hypot(y, z), Math.abs(a - b) + 0.01, (a + b) * 0.9985);
  const knee = Math.acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1));
  return [Math.atan2(-z, y) - Math.atan2(b * Math.sin(knee), a + b * Math.cos(knee)), knee];
}
