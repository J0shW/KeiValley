import type { Material } from 'three';
import { patch, shared } from '../world/materials';

const NOISE3 = /* glsl */ `
  float pHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float pNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

const LOOKS = {
  // Creases run across where a limb bends and hang downwards elsewhere; hollows gather shade
  cloth: `
    vec3 q = vOn + 20.0;
    float warp = pNoise(q * 7.0), hang = pNoise(vec3(q.x * 26.0, q.y * 5.0 + warp * 2.4, q.z * 26.0)), across = pNoise(vec3(q.x * 9.0, q.y * 30.0 + warp * 7.0, q.z * 9.0));
    float fold = 1.0 - abs(hang * 0.62 + across * 0.38 - 0.5) * 2.0; fold = fold * fold;
    diffuseColor.rgb *= 0.80 + fold * 0.30;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 1.12, smoothstep(0.45, 0.8, warp) * 0.16);
    lift = fold * 0.0042 + warp * 0.0026;`,
  // Warm cheeks and nose, a little weathering
  skin: `
    vec3 q = vOn + 20.0;
    float mottle = pNoise(q * 46.0), fine = pNoise(q * 240.0);
    diffuseColor.rgb *= 0.93 + mottle * 0.10 + (fine - 0.5) * 0.05;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 0.84, 0.78), smoothstep(0.35, 0.7, mottle) * 0.35);
    lift = fine * 0.00022;`,
  hair: `
    vec3 q = vOn + 20.0;
    float lock = pNoise(vec3(q.x * 95.0, q.y * 11.0 + pNoise(q * 14.0) * 3.0, q.z * 34.0)), strand = pNoise(vec3(q.x * 520.0, q.y * 26.0, q.z * 170.0));
    diffuseColor.rgb *= 0.55 + lock * 0.65 + strand * 0.28;
    lift = lock * 0.0042 + strand * 0.0005;`,
};

/** Folds, strands and complexion, per pixel, so everyone holds up beside the truck. */
export function lifelike<T extends Material>(m: T, kind: keyof typeof LOOKS): T {
  return patch(m, `person-${kind}`, (s) => {
    s.uniforms.uWet = shared.uWet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOn; float pLift = 0.0, pNear = 0.0;\n${NOISE3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        pNear = 1.0 - smoothstep(9.0, 22.0, length(vViewPosition));
        if (pNear > 0.0) { vec3 plain = diffuseColor.rgb; float lift = 0.0; ${LOOKS[kind]} diffuseColor.rgb = mix(plain, diffuseColor.rgb, pNear); pLift = lift * pNear; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(pLift) * r1 + dFdy(pLift) * r2));
        }`);
  });
}
