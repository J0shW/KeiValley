import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, type Material, type MeshStandardMaterial } from 'three';
import { patch, shared } from './materials';
import { pooled, type Under } from './pools';
import { SNOW_GLSL, year } from './Season';

/**
 * What thirty years of salt air does to a building, worked out per pixel. The static scenery gets
 * the same treatment as the truck: rust, flaking plaster, silvered timber, moss, chips and stains.
 *
 * Everything reads one small tiling noise texture, so it stays cheap when a wall fills the screen.
 * Kit supplies `aBase`, the ground level each part stands on, and bevelled edges, whose blended
 * normals shorten between faces. That shortening is what marks an edge as worn.
 */
export type Surface = 'plain' | 'auto' | 'timber' | 'plaster' | 'planks' | 'tiles' | 'corrugated' | 'concrete' | 'block' | 'stone' | 'metal' | 'thatch' | 'turf' | 'soil' | 'sign';

let noise: DataTexture | null = null;
/** R broad clouds, G medium grain, B thin meandering cracks, A fine speckle. All tile. */
export function noiseTexture() {
  if (noise) return noise;
  const N = 256, data = new Uint8Array(N * N * 4);
  const hash = (x: number, y: number, k: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  const value = (u: number, v: number, cells: number, k: number) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), w = (n: number) => ((n % cells) + cells) % cells;
    return (hash(w(i), w(j), k) * (1 - f) + hash(w(i + 1), w(j), k) * f) * (1 - g) + (hash(w(i), w(j + 1), k) * (1 - f) + hash(w(i + 1), w(j + 1), k) * f) * g;
  };
  const layered = (u: number, v: number, cells: number, octaves: number, k: number) => {
    let sum = 0, amp = 0.5, total = 0;
    for (let o = 0; o < octaves; o++) { sum += value(u, v, cells << o, k + o) * amp; total += amp; amp *= 0.55; }
    return sum / total;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const bend = layered(u, v, 8, 3, 30) * 0.16, crack = Math.abs(layered((u + bend) % 1, (v + bend * 0.7) % 1, 5, 4, 50) - 0.5);
    data[i] = 255 * Math.min(1, Math.max(0, (layered(u, v, 4, 5, 1) - 0.5) * 1.7 + 0.5));
    data[i + 1] = 255 * Math.min(1, Math.max(0, (layered(u, v, 16, 4, 11) - 0.5) * 1.7 + 0.5));
    data[i + 2] = 255 * Math.max(0, 1 - crack * 26);
    data[i + 3] = 255 * layered(u, v, 64, 2, 21);
  }
  noise = new DataTexture(data, N, N, RGBAFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.magFilter = LinearFilter; noise.minFilter = LinearMipmapLinearFilter;
  noise.generateMipmaps = true; noise.anisotropy = 4; noise.needsUpdate = true;
  return noise;
}

const RUST = 'mix(vec3(0.12, 0.045, 0.022), vec3(0.36, 0.14, 0.05), c.g * 0.7 + c.a * 0.3)';
const MOSS = 'mix(vec3(0.085, 0.10, 0.035), vec3(0.20, 0.23, 0.08), c.g)';

/** Each snippet may change `col`, `rough` and `lift` (surface height, in metres). */
const HOW: Record<Surface, string> = {
  plain: `
    float worn = smoothstep(0.45, 0.7, edge * 0.75 + c.g * 0.3 + b.r * 0.2);
    col *= 0.93 + b.r * 0.12;
    col = mix(col, col * 0.48 + 0.02, worn * 0.7);
    float chip = smoothstep(0.88, 0.94, c.a * 0.5 + b.g * 0.62);
    col = mix(col, col * 0.55, chip * 0.7);
    col = mix(col, vec3(0.30, 0.25, 0.18), low * low * 0.42);
    col *= 1.0 - run * 0.22; lift = -(worn + chip) * 0.0008;`,
  // Cars say how shiny each part is where the texture coordinates would be
  auto: `
    rough = mix(0.78, 0.07, vGrain.x);
    float road = low * low * (0.35 + b.r * 0.4) * (1.0 - step(0.95, vGrain.x) * 0.6);
    col = mix(col * (0.95 + b.r * 0.08), vec3(0.27, 0.23, 0.17), road * 0.55); rough = mix(rough, 0.85, road * 0.8 + a.r * 0.06);`,
  timber: `
    float grain = texture2D(uNoise, vec2(vGrain.x * 3.6, vGrain.y * 0.16)).g, split = texture2D(uNoise, vec2(vGrain.x * 5.3 + 0.4, vGrain.y * 0.11)).r;
    float gap = smoothstep(0.30, 0.18, split) * smoothstep(0.35, 0.6, b.r);
    col *= 0.62 + grain * 0.76;
    col = mix(col, vec3(dot(col, vec3(0.333))) * vec3(1.42, 1.36, 1.26), smoothstep(0.35, 0.8, a.r) * 0.5);
    col *= 1.0 - gap * 0.62;
    col = mix(col, col * 1.55 + 0.018, smoothstep(0.35, 0.8, edge * 0.8 + c.g * 0.25) * 0.45);
    col = mix(col, vec3(0.075, 0.062, 0.045), low * low * 0.5);
    lift = grain * 0.0016 - gap * 0.004; rough = 0.82 + grain * 0.14;`,
  planks: `
    col = mix(col, vec3(dot(col, vec3(0.333))) * vec3(1.45, 1.38, 1.26), smoothstep(0.3, 0.8, a.r + (b.r - 0.5) * 0.5) * 0.55);
    col *= 0.8 + c.g * 0.36;
    col *= 1.0 - run * 0.34;
    col = mix(col, vec3(0.07, 0.058, 0.042), low * 0.45);
    col = mix(col, ${MOSS}, smoothstep(0.62, 0.8, low * 0.5 + b.g * 0.6) * low * 0.55);
    col = mix(col, col * 1.6 + 0.02, edge * 0.4); lift = c.g * 0.0014;`,
  plaster: `
    float bare = b.r * 0.52 + a.r * 0.42 + c.g * 0.13 + low * 0.17 + edge * 0.1, flake = smoothstep(0.785, 0.795, bare), rim = smoothstep(0.755, 0.785, bare) - flake;
    float crack = b.b * smoothstep(0.58, 0.76, a.g);
    col *= 0.88 + b.r * 0.10 + c.g * 0.07;
    col = mix(col, col * vec3(0.60, 0.56, 0.48), run * 0.62);
    col = mix(col, col * vec3(0.72, 0.62, 0.46), low * (0.45 + b.g * 0.5));
    col = mix(col, ${MOSS}, smoothstep(0.55, 0.85, low * 0.7 + b.g * 0.4) * low * 0.4);
    col *= 1.0 - crack * 0.26 - rim * 0.22;
    col = mix(col, mix(vec3(0.30, 0.215, 0.13), vec3(0.42, 0.32, 0.21), c.g) * (0.82 + c.a * 0.4), flake);
    lift = c.a * 0.0007 + b.g * 0.002 - flake * (0.006 - c.a * 0.003) - crack * 0.0025;`,
  tiles: `
    float lichen = smoothstep(0.68, 0.74, c.r * 0.5 + b.g * 0.34 + a.r * 0.24), moss = smoothstep(0.66, 0.78, a.r * 0.6 + b.g * 0.42);
    col *= 0.76 + b.g * 0.28 + c.g * 0.16;
    col = mix(col, vec3(0.42, 0.44, 0.37) * (0.7 + c.a * 0.6), lichen * 0.36);
    col = mix(col, ${MOSS}, moss * 0.62); rough = mix(rough + b.g * 0.14, 0.95, max(lichen, moss));
    lift = c.g * 0.0016 + moss * 0.003;`,
  concrete: `
    float crack = b.b * b.b * smoothstep(0.58, 0.76, a.g);
    col *= 0.80 + a.r * 0.20 + c.g * 0.16;
    col *= 1.0 - run * 0.34;
    col = mix(col, col * vec3(0.55, 0.55, 0.48), smoothstep(0.5, 0.8, b.r * 0.6 + a.g * 0.5) * 0.42);
    col = mix(col, ${MOSS}, smoothstep(0.62, 0.84, low * 0.42 + b.g * 0.62 - (flatTop ? 0.12 : 0.0)) * 0.5);
    col = mix(col, col * 1.28 + 0.02, smoothstep(0.5, 0.8, edge * 0.8 + c.g * 0.25) * 0.55);
    float pit = smoothstep(0.70, 0.78, c.a);
    col *= 1.0 - crack * 0.34 - pit * 0.18; lift = c.g * 0.002 - crack * 0.004 - pit * 0.002;`,
  block: `
    float salt = smoothstep(0.62, 0.8, b.r * 0.7 + a.g * 0.4) * (1.0 - low);
    col *= 0.76 + c.g * 0.28 + a.r * 0.12;
    col *= 1.0 - run * 0.42;
    col = mix(col, vec3(0.62, 0.61, 0.57), salt * 0.24);
    col = mix(col, ${MOSS}, smoothstep(0.5, 0.78, low * 0.5 + b.g * 0.55) * 0.62); lift = c.a * 0.0022;`,
  stone: `
    float lichen = smoothstep(0.63, 0.69, c.r * 0.5 + b.g * 0.36 + a.r * 0.2);
    col *= 0.72 + c.g * 0.34 + a.r * 0.14;
    col = mix(col, vec3(0.50, 0.51, 0.42), lichen * 0.42);
    col = mix(col, ${MOSS}, smoothstep(0.58, 0.78, (flatTop ? 0.24 : 0.0) + low * 0.28 + b.g * 0.62) * 0.62); lift = c.g * 0.003;`,
  corrugated: `
    float eaten = b.r * 0.44 + a.r * 0.34 + c.g * 0.18 + low * 0.20 + edge * 0.1, rust = smoothstep(0.66, 0.70, eaten), stain = smoothstep(0.56, 0.68, eaten + run * 0.10);
    col *= 0.84 + b.g * 0.2;
    col = mix(col, col * vec3(0.82, 0.58, 0.40), stain * 0.65);
    col = mix(col, ${RUST}, rust * 0.92); rough = mix(rough, 0.96, rust); lift = rust * c.a * 0.002;`,
  metal: `
    float eaten = b.r * 0.36 + a.r * 0.26 + c.g * 0.22 + low * 0.14 + edge * 0.24, rust = smoothstep(0.66, 0.70, eaten), stain = smoothstep(0.56, 0.68, eaten);
    col *= 0.86 + b.g * 0.18;
    col = mix(col, col * vec3(0.80, 0.56, 0.38), stain * 0.55);
    col = mix(col, ${RUST}, rust * 0.92); rough = mix(rough + b.g * 0.12, 0.96, rust); lift = rust * c.a * 0.0016;`,
  thatch: `
    col *= 0.66 + c.g * 0.42 + a.r * 0.22;
    col = mix(col, ${MOSS}, smoothstep(0.52, 0.74, a.r * 0.62 + b.g * 0.42) * 0.6); lift = c.g * 0.006;`,
  turf: `col *= 0.78 + b.g * 0.42; lift = c.g * 0.004;`,
  soil: `col *= 0.8 + b.g * 0.3 + a.r * 0.1; lift = c.g * 0.006;`,
  sign: `
    col *= 0.90 + b.r * 0.10; col = mix(col, col * vec3(0.7, 0.62, 0.5), run * 0.4 + smoothstep(0.62, 0.8, b.g) * 0.25);
    float peel = smoothstep(0.80, 0.82, b.r * 0.5 + c.g * 0.3 + a.g * 0.3); col = mix(col, vec3(0.36, 0.30, 0.23), peel * 0.8);`,
};

/** How thickly snow settles on each. What stands under a roof is left alone, since a shader can't tell. */
const HOLDS: Partial<Record<Surface, number>> = { tiles: 1, corrugated: 1, thatch: 1, turf: 1, soil: 1, concrete: 0.55, stone: 0.8, block: 0.8 };

export function aged(m: MeshStandardMaterial, kind: Surface, under?: Under): MeshStandardMaterial;
export function aged<T extends Material>(m: T, kind: Surface, under: Under = 'open'): T {
  return patch(m, `aged-${kind}-${under}`, (s) => {
    // Walls catch less of it than the street does, and it doesn't reach the roofs
    pooled(s, under, under === 'deck' ? '0.85' : '0.65 * (1.0 - smoothstep(2.6, 5.4, vUp))');
    s.uniforms.uWet = shared.uWet; s.uniforms.uSnow = year.uSnow; s.uniforms.uCold = year.uCold; s.uniforms.uStraw = year.uStraw;
    s.uniforms.uNoise = { value: noiseTexture() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBase; varying vec3 vPlace; varying vec2 vGrain; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position; vGrain = uv; vUp = position.y - aBase;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying vec2 vGrain; varying float vUp; uniform float uWet, uStraw; uniform sampler2D uNoise;\nfloat aRough = 0.9, aLift = 0.0, aNear = 0.0;\n' + SNOW_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 face = abs(cross(dFdx(vPlace), dFdy(vPlace)));
          bool flatTop = face.y > max(face.x, face.z) * 1.4;
          vec2 at = flatTop ? vPlace.xz : vec2(face.x > face.z ? vPlace.z : vPlace.x, vPlace.y);
          // Three scales: a wall, an arm's length, a thumbnail
          vec4 a = texture2D(uNoise, at * 0.083 + 0.17), b = texture2D(uNoise, at * 0.41), c = texture2D(uNoise, at * 2.3 + 0.61);
          float away = length(vViewPosition);
          aNear = 1.0 - smoothstep(16.0, 42.0, away);
          float edge = (1.0 - smoothstep(0.76, 0.95, length(vNormal))) * aNear;
          float low = 1.0 - smoothstep(0.0, 0.85, vUp + (b.g - 0.5) * 0.5);
          float run = flatTop ? 0.0 : smoothstep(0.48, 0.78, texture2D(uNoise, vec2(at.x * 0.55, at.y * 0.028)).g) * (0.45 + a.r * 0.75);
          vec3 col = diffuseColor.rgb; float rough = roughness, lift = 0.0;
          ${HOW[kind]}
          col *= 1.0 - uWet * (0.2 + b.r * 0.2);
          ${kind === 'turf' ? 'col = mix(col, dot(col, vec3(0.3, 0.6, 0.1)) * vec3(1.62, 1.2, 0.62), uStraw * 0.8);' : ''}
          ${HOLDS[kind] ? `float deep = snowAt(vPlace.y) * ${HOLDS[kind]!.toFixed(2)};
          if (deep > 0.005) {
            float up = (vec4(normalize(vNormal), 0.0) * viewMatrix).y, lies = smoothstep(0.52, 0.72, up) * smoothstep(0.0, 0.3, deep * 1.3 - b.r * 0.42 - c.g * 0.12);
            col = mix(col, mix(vec3(0.76, 0.81, 0.89), vec3(0.89, 0.91, 0.94), a.r), lies); rough = mix(rough, 0.92, lies); lift = mix(lift, b.r * 0.02, lies);
          }` : ''}
          diffuseColor.rgb = col; aRough = rough * (1.0 - uWet * 0.45); aLift = lift;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(aRough, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (aNear > 0.0) {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1), h = aLift * aNear;
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
        }`);
  });
}

/**
 * Windows with a room behind them. The view ray is walked into an imaginary box behind the glass,
 * so there are floors, back walls, furniture and half-drawn curtains without modelling any of it.
 */
export function windowGlass(m: MeshStandardMaterial) {
  return patch(m, 'window', (s) => {
    Object.assign(s.uniforms, { uLit: shared.uLit, uAir: shared.uAir });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBase; varying vec3 vWorld; varying vec3 vFace; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz; vFace = mat3(modelMatrix) * normal; vUp = position.y - aBase;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld; varying vec3 vFace; varying float vUp; uniform float uLit; uniform vec3 uAir;
        float rHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float inBox(vec2 p, vec2 lo, vec2 hi) { vec2 s = step(lo, p) * step(p, hi); return s.x * s.y; }
        vec3 room() {
          vec3 n = normalize(vFace), v = normalize(vWorld - cameraPosition);
          if (abs(n.y) > 0.5 || vUp > 500.0) return vec3(0.035, 0.045, 0.05);
          vec3 t = normalize(vec3(n.z, 0.0, -n.x));
          float along = dot(vWorld, t), storey = vUp > 3.25 ? 1.0 : 0.0, y = vUp - (storey > 0.5 ? 3.3 : 0.35);
          const float W = 3.7, H = 2.45, D = 2.9;
          vec2 id = vec2(floor(along / W) + storey * 17.0, floor(dot(vWorld, n) * 0.5));
          float x = mod(along, W), h1 = rHash(id), h2 = rHash(id + 5.3), h3 = rHash(id + 9.1);
          vec3 d = vec3(dot(v, t), v.y, max(0.02, -dot(v, n)));
          float tx = ((d.x > 0.0 ? W : 0.0) - x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0.0 ? H : 0.0) - y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = D / d.z;
          float hit = max(0.0, min(min(tx, ty), tz));
          vec3 p = vec3(x, y, 0.0) + d * hit;
          vec3 wall = mix(vec3(0.62, 0.55, 0.42), vec3(0.50, 0.56, 0.50), h1), c;
          if (hit == tz) {
            c = wall;
            vec2 q = p.xy; float cx = 0.5 + h2 * 1.4;
            c = mix(c, vec3(0.20, 0.12, 0.07) * (0.8 + 0.4 * step(0.5, fract(q.x * 2.2))), inBox(q, vec2(cx, 0.0), vec2(cx + 1.1, 1.0 + h3 * 0.9)));  // chest of drawers
            c = mix(c, vec3(0.10, 0.06, 0.04), inBox(q, vec2(cx, 0.48), vec2(cx + 1.1, 0.51)));
            c = mix(c, vec3(0.75, 0.70, 0.60), inBox(q, vec2(2.5, 1.25), vec2(3.0, 1.8)) * step(0.35, h3));            // a calendar
            c = mix(c, mix(vec3(0.5, 0.2, 0.13), vec3(0.2, 0.32, 0.4), h2), inBox(q, vec2(2.54, 1.52), vec2(2.96, 1.77)) * step(0.35, h3));
            c = mix(c, vec3(0.16, 0.10, 0.06), inBox(q, vec2(0.0, 1.88), vec2(W, 1.95)));
          } else if (hit == ty) c = d.y > 0.0 ? wall * 0.72 : mix(vec3(0.42, 0.42, 0.24), vec3(0.34, 0.36, 0.20), step(0.5, fract(p.x / 1.85))) * (1.0 - 0.6 * step(0.985, fract(p.z / 0.9)));
          else c = wall * 0.8;
          float day = 0.42 * exp(-p.z * 0.75) + 0.05, lit = step(0.38, h2) * uLit;
          vec3 light = uAir * day + vec3(1.25, 0.80, 0.42) * lit * (0.85 - 0.22 * length(p - vec3(W * 0.5, 1.9, 1.4)) * 0.6);
          c *= light;
          // Curtains hang just inside
          float open = 0.25 + h3 * 1.5, cz = 0.12 / d.z, qx = x + d.x * cz, fold = 0.72 + 0.28 * sin(qx * 46.0 + sin(qx * 13.0) * 1.6);
          float drawn = smoothstep(open - 0.02, open + 0.02, abs(qx - W * 0.5)) * step(0.25, h1);
          vec3 cloth = mix(vec3(0.72, 0.68, 0.58), mix(vec3(0.42, 0.52, 0.50), vec3(0.62, 0.42, 0.32), h2), step(0.6, h3)) * fold;
          return mix(c, cloth * (uAir * 0.40 + vec3(1.0, 0.62, 0.30) * lit * 0.55), drawn * 0.94);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += room() * 0.62; diffuseColor.rgb *= 0.05;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = material.specularColorBlended = vec3(0.10);');
  });
}
