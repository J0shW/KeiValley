import {
  Color, DoubleSide, Material, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, Matrix4, RepeatWrapping, ShaderChunk, Texture, Vector2, Vector3, Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { aged, noiseTexture, windowGlass, type Surface } from './ageing';
import { pooled } from './pools';
import { SNOW_GLSL, withYear } from './Season';
import { MUD_GLSL, mudUniforms } from './mud';
import { TRACKS_GLSL, tracks } from './Tracks';
import * as tex from './textures';
import { grown } from '../look/look';

/** Uniforms shared by every animated shader. Weather sets all but the time. */
/** How many lamps can be seen in wet ground at once. */
export const LAMPS = 10;
/** Lamps standing on their heads in something shiny: narrow side to side, and drawn out towards you. */
export const LAMPLIGHT = `
  uniform vec4 uLamps[${LAMPS}];
  float lamplight(vec3 at, vec3 view, float width, float reach) {
    vec3 r = vec3(-view.x, view.y, -view.z); float sum = 0.0; vec2 ahead = normalize(r.xz + 1e-5);
    for (int i = 0; i < ${LAMPS}; i++) {
      vec4 l = uLamps[i]; if (l.w <= 0.001) continue;
      vec3 d = l.xyz - at; float far = length(d); d /= far;
      float across = ahead.x * d.z - ahead.y * d.x, up = d.y - r.y;
      sum += l.w * step(0.0, dot(ahead, d.xz)) * exp(-across * across / (width * width)) * exp(-up * up / (reach * reach)) / (1.0 + far * far * 0.0009);
    }
    return sum;
  }`;
/** What was on the screen a moment ago, for still water and wet roads to find their reflections in. */
export const mirror = { tSeen: { value: null as Texture | null }, tSeenDepth: { value: null as Texture | null }, uSeen: { value: new Matrix4() }, uSeenNF: { value: new Vector2(0.1, 1000) }, uMirror: { value: 0 } };
export const MIRROR = `
  uniform sampler2D tSeen, tSeenDepth; uniform mat4 uSeen; uniform vec2 uSeenNF; uniform float uMirror;
  vec4 reflected(vec3 at, vec3 r, float jitter) {
    float t = 0.03 + jitter * 0.06, step_ = 0.09, was = 0.0;
    for (int i = 0; i < 22; i++) {
      vec4 q = uSeen * vec4(at + r * t, 1.0); vec3 n = q.xyz / q.w; if (q.w <= 0.0 || abs(n.x) > 1.0 || abs(n.y) > 1.0) break;
      float z = texture2D(tSeenDepth, n.xy * 0.5 + 0.5).r * 2.0 - 1.0, there = 2.0 * uSeenNF.x * uSeenNF.y / (uSeenNF.y + uSeenNF.x - z * (uSeenNF.y - uSeenNF.x)), gap = q.w - there;
      if (gap > 0.0 && gap < step_ * 1.8 + 0.28) { t = mix(was, t, 0.5); q = uSeen * vec4(at + r * t, 1.0); n = q.xyz / q.w; vec2 e = abs(n.xy); return vec4(min(texture2D(tSeen, n.xy * 0.5 + 0.5).rgb, vec3(6.0)), uMirror * (1.0 - smoothstep(0.8, 1.0, max(e.x, e.y)))); }
      was = t; t += step_; step_ *= 1.34;
    }
    return vec4(0.0);
  }`;
export const shared = {
  uTime: { value: 0 },
  /** How far off whoever the camera is following is. Leaves in between thin out. 0 for never mind. */
  uPeer: { value: 0 },
  /** Wind: accumulated phase, strength, and accumulated cloud drift. */
  uBreeze: { value: 0 }, uGust: { value: 1 }, uDrift: { value: 0 },
  /** Lamps on indoors: at night, and when it's wet out. */
  uLit: { value: 0 },
  uWet: { value: 0 }, uRain: { value: 0 }, uMist: { value: 0 }, uFog: { value: 0.0016 }, uCover: { value: 0 }, uFlash: { value: 0 },
  uNight: { value: 0 }, uDusk: { value: 0 }, /** The night of a meteor shower. */ uStars: { value: 0 },
  /** The nearest few lamps, for shining in wet roads and flooded fields: where, and how brightly. */
  uLamps: { value: Array.from({ length: LAMPS }, () => new Vector4()) },
  uSunDir: { value: new Vector3(0, 1, 0) }, uMoonDir: { value: new Vector3(0, -1, 0) },
  /** Whichever of sun and moon is lighting the scene. */
  uLightDir: { value: new Vector3(0, 1, 0) }, uLightCol: { value: new Color() },
  uHorizon: { value: new Color() }, uMid: { value: new Color() }, uZenith: { value: new Color() },
  /** Tint for things that aren't lit by the scene's lights. */
  uAir: { value: new Color(1, 1, 1) },
};

/** Leaves and grass: lit round the side as well as on top, and from behind the light comes through them. */
export const LEAFLIGHT = (wrap: string, through: string) => ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `
  float face = dot(geometryNormal, directLight.direction), behind = max(dot(-geometryViewDir, directLight.direction), 0.0);
  dotNL = mix(dotNL, max(dotNL, (face + 0.9) / 1.9 * 0.75), uWrap * ${wrap});
  vec3 irradiance = dotNL * directLight.color * (1.0 - uThrough * ${through} * 0.25);
  vec3 tint = material.diffuseColor / max(max(material.diffuseColor.r, max(material.diffuseColor.g, material.diffuseColor.b)), 0.02);
  irradiance += directLight.color * mix(vec3(1.0), tint * vec3(1.15, 1.1, 0.55), 0.55) * uThrough * ${through} * (0.25 + 0.75 * pow(behind, 2.0) + 2.2 * pow(behind, 9.0));`);
const throughLeaves = (s: WebGLProgramParametersWithUniforms, wrap = '1.0', through = '1.0') => {
  s.uniforms.uWrap = grown.uWrap; s.uniforms.uThrough = grown.uThrough;
  s.fragmentShader = 'uniform float uWrap, uThrough;\n' + s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', LEAFLIGHT(wrap, through));
};
export { throughLeaves };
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
    pooled(s, 'open');
    s.uniforms.uRock = { value: tex.rockFace() }; s.uniforms.uNoise = { value: noiseTexture() };
    s.uniforms.uWet = shared.uWet; withYear(s.uniforms); Object.assign(s.uniforms, tracks.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround; varying vec3 vUpish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position; vUpish = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGround; varying vec3 vUpish; uniform sampler2D uRock, uNoise; uniform float uWet, uFresh, uStraw, uTurn, uMud; float gLift = 0.0;\n${NOISE}\n${SNOW_GLSL}\n${TRACKS_GLSL}`)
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
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.0, 0.78), (1.0 - steep) * smoothstep(0.52, 0.8, broad) * 0.7);
        // Bare earth: clods, fine gravel and the odd darker damp patch
        float soil = smoothstep(0.015, 0.07, vColor.r - vColor.g) * (1.0 - steep);
        vec4 e1 = texture2D(uNoise, vGround.xz * 0.9), e2 = texture2D(uNoise, vGround.xz * 3.7 + 0.4), e3 = texture2D(uNoise, vGround.xz * 0.12);
        float grit = smoothstep(0.56, 0.66, texture2D(uNoise, vGround.xz * 1.9 + 0.7).a) * smoothstep(0.42, 0.62, e1.r), clod = e1.g * 0.6 + e2.g * 0.4;
        vec3 earth = diffuseColor.rgb * (0.66 + clod * 0.62) * (0.86 + e3.r * 0.26);
        earth = mix(earth, earth * vec3(0.72, 0.70, 0.68), smoothstep(0.55, 0.72, e3.g) * 0.5);
        earth = mix(earth, mix(vec3(0.30, 0.28, 0.25), vec3(0.47, 0.45, 0.41), e2.r), grit * 0.75 * near);
        earth *= 1.0 - e1.b * smoothstep(0.55, 0.7, e3.r) * 0.25 * near;
        diffuseColor.rgb = mix(diffuseColor.rgb, earth, soil);
        gLift = mix(turf * 0.030, clod * 0.026 + grit * 0.004, soil) * near * (1.0 - steep) + steep * crag * 0.12 * near;
        diffuseColor.rgb *= 1.0 - uWet * 0.36;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Turf greens up in spring and goes to straw by winter
        float grassy = (1.0 - steep) * smoothstep(0.03, -0.02, vColor.r - vColor.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 1.2, 0.72), uFresh * 0.65 * grassy);
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, grey * vec3(1.62, 1.18, 0.58), clamp(uStraw * (0.62 + broad * 0.55), 0.0, 0.95) * grassy);
        float deep = snowAt(vGround.y);
        if (uMud > 0.03 && deep < 0.1) { // wheels go through wet turf to what's underneath
          float torn = pressed(vGround.xz) * smoothstep(0.05, 0.6, uMud);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.068, 0.04) * (0.7 + clod * 0.6), torn * 0.85); gLift -= torn * 0.05 * near;
        }
        if (deep > 0.005) {
          float trod = pressed(vGround.xz), hold = smoothstep(0.50, 0.78, normalize(vUpish).y + (crag - 0.5) * 0.25);
          float lies = smoothstep(0.0, 0.42, deep * 1.25 - (1.0 - turf) * 0.42 - broad * 0.3 + 0.06) * hold * smoothstep(0.25, 0.75, vGround.y);
          vec3 snow = mix(vec3(0.62, 0.68, 0.79), vec3(0.82, 0.85, 0.89), broad * 0.75 + turf * 0.4);
          snow = mix(snow, vec3(0.36, 0.40, 0.49), smoothstep(0.08, 0.7, trod) * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, snow, lies * (1.0 - smoothstep(0.55, 1.0, trod) * 0.8));
          gLift = mix(gLift, (turf * 0.012 + broad * 0.06 - trod * 0.09) * near, lies);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(gLift) * r1 + dFdy(gLift) * r2));
        }`);
    throughLeaves(s, '(1.0 - steep)', '0.0');
    s.fragmentShader = s.fragmentShader.replace('(1.0 - steep), ', '0.62, ').replace('uWrap * (1.0 - steep)', 'uWrap * 0.6');
  });
});

type SurfaceName = 'plain' | 'clear' | 'tarmac' | 'auto' | 'leaves' | 'needles' | 'florets' | 'rock' | 'netting' | 'timber' | 'plaster' | 'planks' | 'tiles' | 'corrugated' | 'concrete' | 'lining' | 'block' | 'stone' | 'glass' | 'glow' | 'lit' | 'metal' | 'thatch' | 'turf' | 'soil';
export type BuildMaterial = SurfaceName | `sign:${string}`;

const signs = new Map<string, Texture>();
/** Register a one-off texture (shop signs, noren...) for use as a build material. */
export function registerSign(name: string, texture: Texture): BuildMaterial {
  signs.set(name, texture);
  return `sign:${name}`;
}

/** Have the street signs been painted yet? */
export const hasSheet = () => signs.has('town');

/** Materials used by the static scenery. All of them multiply by vertex colour. */
export const buildMaterial = (name: BuildMaterial): Material => once(`build:${name}`, () => {
  if (name === 'sign:town-lit') { const map = signs.get('town')!; return new MeshLambertMaterial({ vertexColors: true, map, emissiveMap: map, emissive: new Color('#ffe2b8'), emissiveIntensity: 0.1 }); }
  if (name.startsWith('sign:')) return aged(new MeshStandardMaterial({ vertexColors: true, map: signs.get(name.slice(5))!, roughness: 0.75, envMapIntensity: 0.4 }), 'sign');
  const rough = (kind: Surface, map: ReturnType<typeof tex.plaster>, bumpScale: number, roughness = 0.92) =>
    aged(new MeshStandardMaterial({ vertexColors: true, map, bumpMap: tex.heightOf(map), bumpScale, roughness, envMapIntensity: 0.4 }), kind);
  switch (name) {
    case 'plaster': return rough('plaster', tex.plaster(), 0.8);
    case 'turf': { const m = tex.grassDetail(); m.repeat.set(0.4, 0.4); return rough('turf', m, 5, 1); }
    case 'soil': return rough('soil', tex.soil(), 5, 1);
    case 'thatch': return rough('thatch', tex.thatch(), 5, 1);
    case 'planks': return rough('planks', tex.planks(), 3);
    case 'tiles': return aged(new MeshStandardMaterial({ vertexColors: true, map: tex.roofTiles(), bumpMap: tex.roofBump(), bumpScale: 3.4, roughness: 0.55, envMapIntensity: 0.6 }), 'tiles');
    case 'corrugated': return rough('corrugated', tex.corrugated(), 3, 0.6);
    case 'concrete': return rough('concrete', tex.concrete(), 1.2);
    case 'tarmac': { const m = tex.roadSurface('paved', 5.4, false, true).clone(); m.wrapS = m.wrapT = RepeatWrapping; m.repeat.set(1 / 5.4, 1 / 10.8); m.needsUpdate = true; return rough('plain', m, 1.2, 0.95); }
    case 'clear': return new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.04, envMapIntensity: 1.6 });
    case 'lining': return aged(new MeshStandardMaterial({ vertexColors: true, map: tex.concrete(), bumpMap: tex.heightOf(tex.concrete()), bumpScale: 1.2, roughness: 0.92, envMapIntensity: 0.4 }), 'concrete', 'deck');
    case 'block': return rough('block', tex.blockWall(), 2.5);
    case 'stone': return rough('stone', tex.stoneWall(), 5);
    case 'leaves': return foliageMaterial(tex.leafCard('round'), 0);
    case 'needles': return foliageMaterial(tex.leafCard('needle'), 0);
    case 'florets': return foliageMaterial(tex.floretCard(), 0);
    case 'rock': return rough('stone', tex.rockFace(), 8, 1);
    case 'netting': return rough('plain', tex.netting(), 4, 0.95);
    case 'auto': return aged(new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.9 }), 'auto');
    case 'glass': return windowGlass(new MeshStandardMaterial({ vertexColors: true, roughness: 0.05, envMapIntensity: 1.5 }));
    case 'metal': return aged(new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.8 }), 'metal');
    case 'lit': return new MeshLambertMaterial({ vertexColors: true, emissive: new Color('#ffc987'), emissiveIntensity: 1 });
    case 'glow': return new MeshLambertMaterial({ vertexColors: true, emissive: new Color('#ffbe72'), emissiveIntensity: 0.12 });
    case 'timber': return aged(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.35 }), 'timber');
    default: return aged(new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.6 }), 'plain');
  }
});

/** Where roads meet there are no sides to run along, only an edge to follow: it frays, and on tarmac there's a line inside it. */
const MEETING = (paved: boolean) => paved ? `
        float ragged = gNoise(vPlace.xz * 2.3) * 0.5 + gNoise(vPlace.xz * 9.0) * 0.5;
        diffuseColor.a *= clamp((vEdge.x - 0.07 - ragged * 0.07) * 11.0, 0.0, 1.0);
        float soft = max(fwidth(vEdge.x), 0.006), painted = 1.0 - smoothstep(0.06 - soft * 0.5, 0.06 + soft, abs(vEdge.x - 0.34));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.74, 0.66), painted * smoothstep(0.35, 0.75, vEdge.y) * (0.62 + 0.28 * step(0.3, gNoise(vPlace.xz * 14.0))));` : `
        float ragged = gNoise(vPlace.xz * 1.9) * 0.6 + gNoise(vPlace.xz * 6.0) * 0.4;
        diffuseColor.a *= clamp((vEdge.x - 0.2 - ragged * 0.35) * 3.4, 0.0, 1.0);`;

/** Tarmac and gravel: dark when wet, with standing water in the hollows. */
export function roadMaterial(m: MeshStandardMaterial, paved: boolean, meeting = false) {
  return patch(m, `road${paved}${meeting}`, (s) => {
    pooled(s, 'both');
    s.uniforms.uWet = shared.uWet; s.uniforms.uMid = shared.uMid; s.uniforms.uHorizon = shared.uHorizon; s.uniforms.uLamps = shared.uLamps; withYear(s.uniforms); Object.assign(s.uniforms, mirror, { uTime2: shared.uTime }, tracks.uniforms, paved ? {} : mudUniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace; varying float vAcross;${meeting ? ' attribute vec2 aEdge; varying vec2 vEdge;' : ''}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position; ' + (meeting ? 'vAcross = 0.365; vEdge = aEdge;' : 'vAcross = uv.x;'));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace; varying float vAcross; ${meeting ? 'varying vec2 vEdge;' : ''} uniform float uWet; ${SNOW_GLSL}\n${TRACKS_GLSL}\n${paved ? '' : MUD_GLSL}\nuniform vec3 uMid; uniform vec3 uHorizon;\n${NOISE}\n${LAMPLIGHT}\n${MIRROR}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${meeting ? MEETING(paved) : ''}
        float hollow = gNoise(vPlace.xz * 0.55) * 0.6 + gNoise(vPlace.xz * 2.1 + 5.0) * 0.4;
        float puddle = smoothstep(${paved ? '0.58, 0.74' : '0.54, 0.7'}, hollow + (uWet - 1.0) * 0.4) * step(0.01, uWet);
        diffuseColor.rgb *= mix(1.0 - uWet * 0.42, 0.42, puddle);
        float muck = 0.0, mire = 0.0;
        ${paved ? '' : `if (uMud > 0.02) {
          vec2 soft = mudIn(vPlace.xz);
          float near = exp(-length(vViewPosition) * 0.03), trod = pressed(vPlace.xz), clod = gNoise(vPlace.xz * 3.3) * 0.6 + gNoise(vPlace.xz * 11.0) * 0.4;
          // Two lines everybody has used already, down the length of it
          float worn = (1.0 - smoothstep(0.04, 0.13, abs(abs(vAcross - 0.5) - 0.23))) * (0.55 + 0.45 * gNoise(vPlace.xz * 0.8));
          float cut = max(trod, worn * 0.7);
          muck = clamp(smoothstep(0.04, 0.5, uMud) * (0.74 + 0.3 * cut + 0.4 * soft.y) + (clod - 0.5) * 0.3 * (1.0 - trod), 0.0, 1.0);
          vec3 earth = mix(vec3(0.150, 0.088, 0.043), vec3(0.068, 0.038, 0.019), max(max(soft.y, trod), worn * 0.55)) * (0.68 + clod * 0.62);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, muck * 0.96);
          // Water lies in the holes, and in the ruts across them
          float full = smoothstep(0.3, 0.75, uMud);
          puddle = max(puddle * (1.0 - smoothstep(0.1, 0.6, muck)), full * smoothstep(0.75, 1.0, soft.y) * smoothstep(0.46, 0.6, hollow * 0.6 + trod * 0.24 + (1.0 - clod) * 0.32) * 0.92);
          // and a shine along the ruts themselves
          puddle = max(puddle, full * smoothstep(0.55, 0.95, trod) * smoothstep(0.42, 0.6, hollow) * 0.55);
          mire = (clod * 0.06 - cut * 0.11 - soft.y * 0.03) * muck * near * (1.0 - puddle);
        }`}
        float deep = snowAt(vPlace.y), white = 0.0;
        if (deep > 0.005) {
          // Everybody else has been along here too: two worn lines each way, more of them where there's traffic
          float lane = abs(abs(vAcross - 0.5) - 0.25), rut = 1.0 - smoothstep(0.03, 0.07, abs(lane - 0.115)), busy = step(vPlace.z, -460.0);
          float trod = max(pressed(vPlace.xz), rut * mix(0.06, ${paved ? '0.95' : '0.6'}, busy) * smoothstep(0.12, 0.62, gNoise(vPlace.xz * 1.7) * 0.6 + hollow * 0.55));
          white = smoothstep(0.05, 0.6, deep * 1.15 - gNoise(vPlace.xz * 0.9) * 0.3 - gNoise(vPlace.xz * 5.0) * 0.14 + 0.12) * (1.0 - trod * 0.88);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - deep * 0.35), mix(vec3(0.60, 0.64, 0.71), vec3(0.84, 0.87, 0.92), hollow * 0.7 + 0.2) * (1.0 - trod * 0.3), white);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(mix(roughnessFactor * (1.0 - uWet * 0.5), 0.46, muck), 0.07, puddle), 0.85, white);')
      .replace('#include <normal_fragment_maps>', `vec3 flatNormal = normal;
        #include <normal_fragment_maps>
        normal = normalize(mix(normal, flatNormal, max(max(puddle, uWet * 0.4), white * 0.75)));
        ${paved ? '' : `if (muck > 0.0) {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(mire) * r1 + dFdy(mire) * r2));
        }`}`)
      .replace('#include <opaque_fragment>', `
        { // Sky in the puddles, and a sheen on the rest at a glancing angle
          float graze = pow(1.0 - clamp(dot(normalize(vViewPosition), flatNormal), 0.0, 1.0), 4.0);
          outgoingLight = mix(outgoingLight, mix(uMid, uHorizon, 0.35 + graze * 0.65), clamp(graze * uWet * (1.0 - muck * 0.8) * 0.45 + puddle * (0.12 + graze * 0.65), 0.0, 0.85) * (1.0 - muck * 0.42));
          if (uWet > 0.03) {
            vec3 view = normalize(vViewPosition) * mat3(viewMatrix), at = cameraPosition - vViewPosition * mat3(viewMatrix);
            float broken = 0.55 + hollow * 0.9;
            if (uMirror > 0.0) {
              float grain = gHash(gl_FragCoord.xy), sheen = clamp(0.16 + pow(1.0 - clamp(view.y, 0.0, 1.0), 3.0) * 0.95, 0.0, 1.0) * uWet * mix(0.62 * broken, 1.0, puddle) * (1.0 - muck * 0.7);
              vec3 rough = vec3(gNoise(at.xz * 7.0) - 0.5, 0.0, gNoise(at.xz * 7.0 + 9.0) - 0.5) * mix(0.12, 0.012, puddle); rough += vec3(grain - 0.5, 0.0, gHash(gl_FragCoord.yx + 3.0) - 0.5) * mix(0.10, 0.006, puddle);
              vec3 r = normalize(vec3(-view.x, abs(view.y) + 0.02, -view.z) + rough); vec4 seen = reflected(at, r, grain);
              vec3 open_ = mix(uHorizon, uMid, smoothstep(0.0, 0.5, r.y)); outgoingLight = mix(outgoingLight, mix(open_, seen.rgb, seen.a), sheen * uMirror * 0.9);
            }
            outgoingLight += vec3(1.0, 0.6, 0.27) * uWet * broken * (lamplight(at, view, 0.055 - puddle * 0.02, 0.26 - puddle * 0.12) * (0.5 + puddle * 0.8));
          }
        }
        #include <opaque_fragment>`);
  });
}

const WIND = `
  uniform float uBreeze; uniform float uGust;
  vec3 windSway(vec3 at, float amount) {
    float gust = sin(at.x * 0.055 + uBreeze * 0.9) * 0.6 + sin(at.z * 0.08 - uBreeze * 0.7) * 0.4;
    float flutter = sin(uBreeze * 2.6 + at.x * 1.7 + at.z * 2.1 + at.y * 1.3);
    return vec3(gust * 0.7 + 0.25 + flutter * 0.22, flutter * 0.08, gust * 0.4 - flutter * 0.18) * amount * (0.25 + uGust * 0.75);
  }`;

/**
 * What the year does to a plant. `leaf` turns and falls, except for the third of them that are evergreen;
 * `cherry` flowers first; `rice` is planted, ripens and is cut; `green` only collects snow. Or it's a flower,
 * which comes out and goes over with one of the numbers in Season.
 */
export type Habit = 'leaf' | 'cherry' | 'rice' | 'green' | 'bush' | 'uHydrangea' | 'uSunflower' | 'uRape' | 'uLily';
const flower = (h: Habit) => h[0] === 'u';
const TURNING = `
  vec3 autumn(float who, vec2 at) {
    // Whole hillsides lean one way or another, and no two trees agree exactly
    float k = fract(who * 7.31 + sin(at.x * 0.013) * 0.35 + cos(at.y * 0.017) * 0.35 + 1.0);
    return k < 0.3 ? vec3(0.62, 0.40, 0.09) : k < 0.55 ? vec3(0.52, 0.22, 0.06) : k < 0.8 ? vec3(0.40, 0.095, 0.05) : vec3(0.34, 0.17, 0.06);
  }`;
/** Colour by the time of year, worked out once for each corner. Leaves `vBare` at how much this tree has dropped. */
const YEARLY: Record<'leaf' | 'cherry' | 'rice' | 'green' | 'bush' | 'flower', string> = {
  leaf: `
    float keeps = step(who, 0.3), lum = vColor.g * 1.12;
    vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(1.32, 1.36, 0.72), uFresh * (1.0 - keeps * 0.75));
    vColor.rgb = mix(vColor.rgb, autumn(who, root.xz) * lum * 5.2, smoothstep(who * 0.45, who * 0.45 + 0.5, uTurn) * (1.0 - keeps));
    vBare = smoothstep(who * 0.4, who * 0.4 + 0.6, uBare) * (1.0 - keeps);`,
  cherry: `
    float lum = vColor.g * 1.1;
    vBloom = smoothstep(who * 0.25, who * 0.25 + 0.7, uBloom);
    vColor.rgb = mix(mix(vColor.rgb, vColor.rgb * vec3(1.3, 1.3, 0.8), uFresh), mix(vec3(0.50, 0.19, 0.06), vec3(0.40, 0.09, 0.05), who) * lum * 4.2, smoothstep(who * 0.3, who * 0.3 + 0.5, uTurn));
    vColor.rgb = mix(vColor.rgb, mix(vec3(0.96, 0.70, 0.76), vec3(0.98, 0.84, 0.86), who) * (0.42 + aShade * 0.62), vBloom);
    vBare = smoothstep(who * 0.4, who * 0.4 + 0.6, uBare) * (1.0 - vBloom);`,
  rice: `
    vColor.rgb = mix(vColor.rgb, vec3(0.62, 0.43, 0.13) * (0.45 + aShade * 0.75) * (0.86 + who * 0.3), uRice.y);
    vColor.rgb = mix(vColor.rgb, vec3(0.42, 0.33, 0.17) * (0.5 + aShade * 0.6), uRice.y * (1.0 - smoothstep(0.2, 0.32, uRice.x)));`,
  green: '',
  bush: `vColor.rgb = mix(vColor.rgb, mix(vec3(0.72, 0.09, 0.26), vec3(0.80, 0.34, 0.52), fract(who * 5.0)) * (0.35 + aShade * 0.8), uAzalea * step(who, 0.34) * smoothstep(0.62, 0.86, aShade));`,
  flower: '',
};

/** Alpha-tested foliage that sways. `sway` is metres of movement per metre of height. */
export function foliageMaterial(map: Texture | null, sway: number, habit: Habit = 'green') {
  const m = new MeshLambertMaterial({ map, alphaTest: map ? 0.42 : 0, side: DoubleSide, vertexColors: true }), kind = flower(habit) ? 'flower' : (habit as keyof typeof YEARLY), sheds = habit === 'leaf' || habit === 'cherry';
  return patch(m, `foliage${sway}${!!map}${habit}`, (s) => {
    Object.assign(s.uniforms, { uBreeze: shared.uBreeze, uGust: shared.uGust, uPeer: shared.uPeer }); withYear(s.uniforms);
    if (sheds && map) { s.uniforms.uTwigs = { value: tex.twigCard() }; if (habit === 'cherry') s.uniforms.uBlossom = { value: tex.blossomCard() }; }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND}\n${SNOW_GLSL}
        uniform float uBloom, uFresh, uTurn, uBare, uAzalea${flower(habit) ? `, ${habit}` : ''}; uniform vec2 uRice; varying float vBare, vBloom, vWhite;
        ${TURNING}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vBare = 0.0; vBloom = 0.0;
        {
          #ifdef USE_INSTANCING
            vec3 root = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
          #else
            vec3 root = modelMatrix[3].xyz;
          #endif
          float who = fract(sin(dot(floor(root.xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453), aShade = color.g;
          ${YEARLY[kind]}
          ${sheds && !map ? 'vColor.rgb = mix(vColor.rgb, vec3(0.17, 0.145, 0.135) * (0.6 + aShade), vBare * 0.95);' : ''}
          vWhite = snowAt(root.y) * smoothstep(0.05, 0.85, normal.y) * (0.62 + 0.25 * who) * (1.0 - vBare * 0.75);
          vColor.rgb = mix(vColor.rgb, vec3(0.80, 0.84, 0.90), vWhite);
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${habit === 'rice' ? 'transformed *= vec3(0.6 + 0.4 * uRice.x, uRice.x, 0.6 + 0.4 * uRice.x); transformed.xz *= step(0.01, uRice.x);' : flower(habit) ? `transformed *= smoothstep(0.0, 1.0, ${habit});` : ''}
        #ifdef USE_INSTANCING
          vec3 windAt = (instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vec3 windAt = position;
        #endif
        transformed += windSway(windAt, max(position.y, 0.0) * ${sway.toFixed(4)});`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uPeer; varying float vBare, vBloom, vWhite;${sheds && map ? ` uniform sampler2D uTwigs;${habit === 'cherry' ? ' uniform sampler2D uBlossom;' : ''}` : ''}`);
    if (sheds && map) s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `
        vec4 leaf = texture2D(map, vMapUv);
        ${habit === 'cherry' ? 'if (vBloom > 0.02) { vec4 bloom = texture2D(uBlossom, vMapUv); leaf = mix(leaf, bloom, step(fract(bloom.b * 9.0 + leaf.g * 5.0), vBloom)); }' : ''}
        // Leaves let go one spray at a time, and leave the twigs they were on
        if (vBare > 0.01) { float spray = fract(sin(dot(floor(vMapUv * 5.0), vec2(12.9, 78.2))) * 43758.5); leaf.a *= step(vBare * 1.02, spray); vec4 twig = texture2D(uTwigs, vMapUv); if (leaf.a < 0.42) { leaf = twig; diffuseColor.rgb = mix(vec3(0.20, 0.155, 0.125), vec3(0.8, 0.84, 0.9), vWhite) * (0.7 + vColor.g * 0.5) / max(vColor.rgb, vec3(0.02)); } }
        diffuseColor *= leaf;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <alphatest_fragment>', `${map ? `if (uPeer > 0.0 && vViewPosition.z < uPeer) {
          float off = length(vViewPosition.xy), keep = min(smoothstep(0.5, 1.7, length(vViewPosition)), max(smoothstep(0.65, 1.25, off), smoothstep(uPeer - 1.1, uPeer - 0.5, vViewPosition.z)));
          diffuseColor.a *= step(fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), keep);
        }` : ''}
        ${map ? 'if (uThrough > 0.0) { vec3 across = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(0.08, 0.34, abs(dot(across, normalize(vViewPosition)))); }' : ''}
        #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', unflippedNormals)
      // Sun glowing through leaves when looking towards it.
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float through = pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(0.9, 1.0, 0.35) * through * 0.14 * step(uThrough, 0.001);
        #endif
        #include <opaque_fragment>`);
    throughLeaves(s, '1.0', habit === 'cherry' ? '(0.55 + 0.55 * vBloom)' : habit === 'green' ? '0.55' : '1.0');
  });
}

const casts = new Map<string, Material>();
/** The same leaves as the light sees them, so that bare trees throw bare shadows. */
export function foliageShadow(map: Texture, habit: 'leaf' | 'cherry') {
  let m = casts.get(habit);
  if (!m) casts.set(habit, (m = patch(new MeshDepthMaterial({ map, alphaTest: 0.42, side: DoubleSide }), `cast${habit}`, (s) => {
    withYear(s.uniforms); s.uniforms.uTwigs = { value: tex.twigCard() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBare, uBloom; varying float vBare;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBare = 0.0;
        #ifdef USE_INSTANCING
          float who = fract(sin(dot(floor((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453);
          vBare = smoothstep(who * 0.4, who * 0.4 + 0.6, uBare) * ${habit === 'leaf' ? '(1.0 - step(who, 0.3))' : '(1.0 - uBloom)'};
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uTwigs; varying float vBare;')
      .replace('#include <map_fragment>', `vec4 leaf = texture2D(map, vMapUv);
        if (vBare > 0.01) { float spray = fract(sin(dot(floor(vMapUv * 5.0), vec2(12.9, 78.2))) * 43758.5); leaf.a = max(leaf.a * step(vBare * 1.02, spray), texture2D(uTwigs, vMapUv).a); }
        diffuseColor *= leaf;`);
  })));
  return m;
}

export { WIND };
