import { DataTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three';
import { clamp, lerp, seeded, smoothstep } from '../core/math';
import { year } from './Season';

/** Texels along each side of a square that repeats, and how many metres each covers. */
const N = 128, TEXEL = 1.1, SPAN = N * TEXEL;

/** Where the ground lies low and stays soft. The wheels and the shaders read the very same numbers. */
const low = (() => {
  const r = seeded(29), out = new Uint8Array(N * N), octave = (cells: number) => { const v = Float32Array.from({ length: cells * cells }, r); return (x: number, y: number) => {
    const u = (x / N) * cells, w = (y / N) * cells, i = Math.floor(u), j = Math.floor(w), a = smoothstep(0, 1, u - i), b = smoothstep(0, 1, w - j), at = (p: number, q: number) => v[(q % cells) * cells + (p % cells)];
    return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
  }; };
  const big = octave(16), small = octave(48);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = 255 * (big(x, y) * 0.66 + small(x, y) * 0.34);
  return out;
})();
const map = new DataTexture(low, N, N, RedFormat);
map.wrapS = map.wrapT = RepeatWrapping; map.magFilter = map.minFilter = LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
export const mudUniforms = { uLow: { value: map } };

/** How deep an unmade road is at a spot, 0 to 1: soft all over, with real holes in the low places, and more of them the wetter it has been. The same sum as `mudIn`. */
export function mudAt(x: number, z: number) {
  const m = year.uMud.value; if (m < 0.02) return 0;
  const u = x / TEXEL - 0.5, w = z / TEXEL - 0.5, i = Math.floor(u), j = Math.floor(w), at = (p: number, q: number) => low[(((q % N) + N) % N) * N + (((p % N) + N) % N)] / 255;
  const v = lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), w - j);
  return clamp(m * lerp(0.26, 1, smoothstep(0.68 - m * 0.16, 0.78 - m * 0.14, v)), 0, 1);
}
/** `mudIn` gives how soft it is in x, and how much of a hole in y. */
export const MUD_GLSL = `uniform sampler2D uLow; uniform float uMud;
  vec2 mudIn(vec2 p) { float v = texture2D(uLow, p / ${SPAN.toFixed(1)}).r, hole = smoothstep(0.68 - uMud * 0.16, 0.78 - uMud * 0.14, v); return vec2(uMud * mix(0.26, 1.0, hole), hole); }`;
