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

export const terrainMaterial = () => once('terrain', () => {
  const m = new MeshLambertMaterial({ vertexColors: true, map: tex.grassDetail() });
  return patch(m, 'terrain', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      // Two rotated scales of the same brush texture hide the tiling.
      .replace('#include <map_fragment>', `
        float d1 = texture2D(map, vGround * 0.23).g;
        float d2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vGround * 0.047).g;
        diffuseColor.rgb *= mix(0.62, 1.42, d1 * d2 * 1.02);`);
  });
});

type SurfaceName = 'plain' | 'plaster' | 'planks' | 'tiles' | 'corrugated' | 'concrete' | 'block' | 'stone' | 'glass' | 'glow' | 'metal' | 'thatch';
export type BuildMaterial = SurfaceName | `sign:${string}`;

const signs = new Map<string, Texture>();
/** Register a one-off texture (shop signs, noren...) for use as a build material. */
export function registerSign(name: string, texture: Texture): BuildMaterial {
  signs.set(name, texture);
  return `sign:${name}`;
}

/** Materials used by the static scenery. All of them multiply by vertex colour. */
export const buildMaterial = (name: BuildMaterial): Material => once(`build:${name}`, () => {
  if (name.startsWith('sign:')) return new MeshLambertMaterial({ vertexColors: true, map: signs.get(name.slice(5))! });
  switch (name) {
    case 'plaster': return new MeshLambertMaterial({ vertexColors: true, map: tex.plaster() });
    case 'thatch': return new MeshLambertMaterial({ vertexColors: true, map: tex.thatch() });
    case 'planks': return new MeshLambertMaterial({ vertexColors: true, map: tex.planks() });
    case 'tiles': return new MeshStandardMaterial({ vertexColors: true, map: tex.roofTiles(), bumpMap: tex.roofBump(), bumpScale: 2.2, roughness: 0.62, envMapIntensity: 0.55 });
    case 'corrugated': return new MeshLambertMaterial({ vertexColors: true, map: tex.corrugated() });
    case 'concrete': return new MeshLambertMaterial({ vertexColors: true, map: tex.concrete() });
    case 'block': return new MeshLambertMaterial({ vertexColors: true, map: tex.blockWall() });
    case 'stone': return new MeshLambertMaterial({ vertexColors: true, map: tex.stoneWall() });
    case 'glass': return new MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.1 });
    case 'metal': return new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5 });
    case 'glow': return new MeshLambertMaterial({ vertexColors: true, emissive: new Color('#fff2d0'), emissiveIntensity: 0.45 });
    default: return new MeshLambertMaterial({ vertexColors: true });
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
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', unflippedNormals);
  });
}

export { WIND };
