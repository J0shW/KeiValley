import {
  Color, DoubleSide, Material, MeshLambertMaterial, MeshStandardMaterial, ShaderChunk, Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import * as tex from './textures';

/** Uniforms shared by every animated shader. */
export const shared = {
  uTime: { value: 0 },
};

type Patch = (s: WebGLProgramParametersWithUniforms) => void;
export function patch<T extends Material>(m: T, key: string, fn: Patch): T {
  m.onBeforeCompile = fn;
  m.customProgramCacheKey = () => key;
  return m;
}

/** Leaf cards are double sided but should always be lit by their authored normal. */
export const unflippedNormals = ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');

const cache = new Map<string, Material>();
function once<T extends Material>(key: string, make: () => T): T {
  let m = cache.get(key);
  if (!m) cache.set(key, (m = make()));
  return m as T;
}

const NOISE = /* glsl */ `
  float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** Take the toy-box edge off a colour: a little greyer and deeper. */
export function mute(c: Color, amount = 0.24) {
  const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  c.r += (l - c.r) * amount; c.g += (l - c.g) * amount; c.b += (l - c.b) * amount;
  return c.multiplyScalar(0.93);
}

export const terrainMaterial = () => once('terrain', () => {
  const m = new MeshLambertMaterial({ vertexColors: true, map: tex.grassDetail() });
  return patch(m, 'terrain', (s) => {
    s.uniforms.uRock = { value: tex.rockFace() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround; varying vec3 vUpish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position; vUpish = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGround; varying vec3 vUpish; uniform sampler2D uRock;\n${NOISE}`)
      .replace('#include <map_fragment>', `
        // Turf at two rotated scales hides the tiling; a third, broad one breaks up large areas.
        float near = exp(-length(vViewPosition) * 0.022);
        float d1 = texture2D(map, vGround.xz * 0.34).g;
        float d2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vGround.xz * 0.061).g;
        float broad = gNoise(vGround.xz * 0.045) * 0.6 + gNoise(vGround.xz * 0.19) * 0.4;
        float turf = mix(d2, d1 * 0.62 + d2 * 0.42, 0.35 + near * 0.65);
        // Rock faces are mapped from the side so strata run level.
        float steep = 1.0 - smoothstep(0.72, 0.86, normalize(vUpish).y);
        vec3 w = abs(normalize(vUpish)); w /= w.x + w.z + 0.001;
        float crag = texture2D(uRock, vGround.zy * 0.13).g * w.x + texture2D(uRock, vGround.xy * 0.13).g * w.z;
        diffuseColor.rgb *= mix(0.36 + turf * 1.02, 0.28 + crag * 1.25, steep) * (0.8 + broad * 0.36);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.0, 0.78), (1.0 - steep) * smoothstep(0.52, 0.8, broad) * 0.7);`);
  });
});

type SurfaceName = 'plain' | 'plaster' | 'planks' | 'tiles' | 'corrugated' | 'concrete' | 'block' | 'stone' | 'glass' | 'glow' | 'metal' | 'thatch' | 'turf';
export type BuildMaterial = SurfaceName | `sign:${string}`;

const signs = new Map<string, Texture>();
/** Register a one-off texture (shop signs, noren...) for use as a build material. */
export function registerSign(name: string, texture: Texture): BuildMaterial {
  signs.set(name, texture);
  return `sign:${name}`;
}

/** Rain streaks, sun-bleaching and grime, in world space so neighbouring parts never match. */
function weathered<T extends Material>(m: T, key: string, amount: number) {
  return patch(m, `weathered${key}${amount}`, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = vPlace.x + vPlace.z;
        float patchy = gNoise(vec2(side, vPlace.y) * 0.7 + 3.0) * 0.6 + gNoise(vec2(vPlace.x - vPlace.z, vPlace.y) * 2.9) * 0.4;
        float streak = gNoise(vec2(side * 5.0, vPlace.y * 0.45));
        float grime = smoothstep(0.42, 0.95, patchy * 0.6 + streak * 0.45);
        diffuseColor.rgb *= 1.0 + (patchy - 0.5) * ${(amount * 0.5).toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.58, 0.5), grime * ${amount.toFixed(3)});`);
  });
}

/** Materials used by the static scenery. All of them multiply by vertex colour. */
export const buildMaterial = (name: BuildMaterial): Material => once(`build:${name}`, () => {
  if (name.startsWith('sign:')) return weathered(new MeshLambertMaterial({ vertexColors: true, map: signs.get(name.slice(5))! }), 'sign', 0.4);
  const rough = (map: ReturnType<typeof tex.plaster>, bumpScale: number, grime: number, roughness = 0.92) =>
    weathered(new MeshStandardMaterial({ vertexColors: true, map, bumpMap: tex.heightOf(map), bumpScale, roughness, envMapIntensity: 0.4 }), name, grime);
  switch (name) {
    case 'plaster': return rough(tex.plaster(), 0.8, 0.62);
    case 'turf': { const m = tex.grassDetail(); m.repeat.set(0.4, 0.4); return rough(m, 5, 0.3, 1); }
    case 'thatch': return rough(tex.thatch(), 5, 0.5, 1);
    case 'planks': return rough(tex.planks(), 3, 0.5);
    case 'tiles': return weathered(new MeshStandardMaterial({ vertexColors: true, map: tex.roofTiles(), bumpMap: tex.roofBump(), bumpScale: 3.4, roughness: 0.55, envMapIntensity: 0.6 }), 'tiles', 0.5);
    case 'corrugated': return rough(tex.corrugated(), 3, 0.6, 0.6);
    case 'concrete': return rough(tex.concrete(), 1.2, 0.55);
    case 'block': return rough(tex.blockWall(), 2.5, 0.7);
    case 'stone': return rough(tex.stoneWall(), 5, 0.6);
    case 'glass': return new MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.3 });
    case 'metal': return weathered(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), 'metal', 0.45);
    case 'glow': return new MeshLambertMaterial({ vertexColors: true, emissive: new Color('#ffe9c0'), emissiveIntensity: 0.22 });
    default: return weathered(new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, envMapIntensity: 0.4 }), 'plain', 0.4);
  }
});

const WIND = `
  uniform float uTime;
  vec3 windSway(vec3 at, float amount) {
    float gust = sin(at.x * 0.055 + uTime * 0.9) * 0.6 + sin(at.z * 0.08 - uTime * 0.7) * 0.4;
    float flutter = sin(uTime * 2.6 + at.x * 1.7 + at.z * 2.1 + at.y * 1.3);
    return vec3(gust * 0.7 + 0.25 + flutter * 0.22, flutter * 0.08, gust * 0.4 - flutter * 0.18) * amount;
  }`;

/** Alpha-tested foliage that sways. `sway` is metres of movement per metre of height. */
export function foliageMaterial(map: Texture | null, sway: number) {
  const m = new MeshLambertMaterial({ map, alphaTest: map ? 0.42 : 0, side: DoubleSide, vertexColors: true });
  return patch(m, `foliage${sway}${!!map}`, (s) => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windAt = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vec3 windAt = position;
        #endif
        transformed += windSway(windAt, max(position.y, 0.0) * ${sway.toFixed(4)});`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', unflippedNormals)
      // Sun glowing through leaves when looking towards it.
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float through = pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * vec3(0.9, 1.0, 0.35) * through * 0.55;
        #endif
        #include <opaque_fragment>`);
  });
}

export { WIND };
