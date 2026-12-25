import { MeshStandardMaterial } from 'three';
import { patch, shared } from '../world/materials';

/** What a bit of a person is made of. Stored per vertex, so a whole person is one draw call. */
export const STUFF = { skin: 0, cloth: 1, hair: 2, hide: 3, wet: 4, stripe: 5, check: 6, straw: 7 } as const;
export type Stuff = keyof typeof STUFF;

const NOISE3 = /* glsl */ `
  float pHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float pNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

let made: MeshStandardMaterial | null = null;
/** One material for everyone: complexion, cloth, hair and boots, told apart per vertex. */
export function personMaterial() {
  if (made) return made;
  const m = (made = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.45 }));
  return patch(m, 'person', (s) => {
    s.uniforms.uWet = shared.uWet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aStuff; varying vec3 vOn; varying float vStuff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position; vStuff = aStuff;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOn; varying float vStuff; float pLift = 0.0, pNear = 0.0;\n${NOISE3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        pNear = 1.0 - smoothstep(7.0, 18.0, length(vViewPosition));
        int stuff = int(vStuff + 0.5);
        vec3 q = vOn + 20.0;
        if (stuff == 5) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.30, 0.38, 0.52), smoothstep(0.42, 0.5, abs(fract(q.y * 27.0) - 0.5) + 0.16));
        if (stuff == 6) { vec2 c = smoothstep(0.2, 0.26, abs(fract(vec2(q.x, q.y) * 21.0) - 0.5)); diffuseColor.rgb *= 1.0 - (c.x + c.y) * 0.24; }
        if (stuff == 7) { float a = atan(vOn.x, vOn.z), r = length(vOn.xz) + vOn.y; float w = sin(r * 620.0) * 0.5 + 0.5; diffuseColor.rgb *= 0.78 + 0.2 * w + 0.1 * sin(a * 90.0) * (1.0 - w); pLift = w * 0.0012 * pNear; }
        if (pNear > 0.0) {
          vec3 c = diffuseColor.rgb;
          if (stuff == 1 || stuff == 5 || stuff == 6) {
            float broad = pNoise(vec3(q.x * 13.0, q.y * 9.0, q.z * 13.0)), weave = sin(q.x * 1500.0) * sin(q.y * 1500.0);
            c *= 0.93 + broad * 0.13 + weave * 0.03 * smoothstep(3.0, 1.0, length(vViewPosition));
            pLift = broad * 0.0035 * pNear;
          } else if (stuff == 0) {
            c *= 0.985 + pNoise(q * 60.0) * 0.03;
          } else if (stuff == 2) {
            float lock = pNoise(vec3(q.x * 90.0, q.y * 9.0, q.z * 60.0));
            c *= 0.82 + lock * 0.4;
            pLift = lock * 0.0016 * pNear;
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, c, pNear);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = stuff == 0 ? 0.58 : stuff == 2 ? 0.5 : stuff == 3 ? 0.42 : stuff == 4 ? 0.08 : 0.94;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(pLift) * r1 + dFdy(pLift) * r2));
        }`)
      // Light passes a little way into skin, and catches the nap of cloth and hair at the edges
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        if (stuff == 0) outgoingLight += diffuseColor.rgb * vec3(0.16, 0.045, 0.02) * (0.35 + rim) * dot(outgoingLight, vec3(0.5));
        else if (stuff != 4) outgoingLight += outgoingLight * rim * 0.35;
        #include <opaque_fragment>`);
  });
}
