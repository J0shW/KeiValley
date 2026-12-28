import type { Material } from 'three';
import { patch, shared } from '../world/materials';

/** How much mud is on the truck, 0 to 1. */
export const muck = { value: 0 };

/**
 * Thirty years of sea air. Rust creeping from edges and seams, scratches down to primer, tired
 * paint and road dust, all worked out per pixel from where a point sits on the truck. The mesh
 * carries that position in its `color` attribute, so it survives merging and hinged parts.
 */
export function wear<T extends Material>(m: T, o: { rust: number; scratches: number; dust: number; bodywork?: boolean }) {
  const f = (n: number) => n.toFixed(3);
  const care = (m.userData.care = { value: 0 }); // 1 once somebody has cut the rust out
  return patch(m, `wear${o.rust}-${o.scratches}-${o.dust}-${!!o.bodywork}`, (s) => {
    s.uniforms.uWet = shared.uWet; s.uniforms.uCare = care; s.uniforms.uMuck = muck;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOn;')
      .replace('#include <color_vertex>', 'vOn = color;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOn; uniform float uWet, uCare, uMuck;
        float wHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float wNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        // How badly each spot suffers, 0..1
        float wExposed(vec3 p) {
          float e = 0.0;
          if (p.z > 0.38) {
            e = max(e, 1.0 - smoothstep(0.0, 0.11, length(p.zy - vec2(0.985, 0.29)) - 0.345)); // wheel arch
            e = max(e, 0.95 - smoothstep(0.36, 0.52, p.y));                                      // sill
            e = max(e, 0.62 - smoothstep(0.0, 0.035, abs(p.y - 0.675)));                         // foot of the door
            e = max(e, 0.6 - smoothstep(0.0, 0.03, abs(p.y - 1.7)));                            // gutter
            e = max(e, 0.55 - smoothstep(0.0, 0.05, abs(p.y - 1.11)) - step(p.z, 1.36));         // below the windscreen
          } else {
            e = max(e, 0.9 - smoothstep(0.0, 0.075, abs(p.y - 0.665)));                          // hinges and lower lip
            e = max(e, 0.66 - smoothstep(0.0, 0.03, abs(p.y - 0.955)));                          // rail, where loads get dragged
            e = max(e, 0.62 - smoothstep(0.0, 0.1, p.z + 1.68));                                 // tail
            e = max(e, 0.7 - smoothstep(0.45, 0.6, p.y));
          }
          return e;
        }
        float wRust = 0.0;`)
      .replace('#include <color_fragment>', `
        vec3 at = vOn;
        float n1 = wNoise(at * 9.0), n2 = wNoise(at * 27.0 + 7.0), n3 = wNoise(at * 85.0), n = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
        float exposed = ${o.bodywork ? 'wExposed(at)' : '0.45'};
        float eaten = exposed * 0.42 + n + ${f(o.rust - 1)} - uCare * 0.5;
        wRust = smoothstep(0.0, 0.035, eaten);
        float stain = smoothstep(-0.1, 0.02, eaten);
        // Rust carried down by rain from whatever is above
        vec3 up = at + vec3(0.0, 0.07, 0.0);
        float run = smoothstep(-0.02, 0.08, ${o.bodywork ? 'wExposed(up)' : '0.3'} * 0.42 + wNoise(up * 9.0) * 0.6 + 0.2 + ${f(o.rust - 1)} - uCare * 0.5) * smoothstep(0.5, 0.85, wNoise(vec3((at.x + at.z) * 75.0, at.y * 3.0, 3.0)));
        // Chalky, uneven old paint
        float broad = wNoise(at * 3.1 + 20.0);
        diffuseColor.rgb *= mix(vec3(0.93, 0.915, 0.87), vec3(1.0), broad) * (0.94 + n2 * 0.09);
        // Scratches: long thin contour lines, only in some places
        float along = at.x + at.z, across = at.y + at.x * 0.31 + along * 0.05;
        float sc = 0.0;
        for (int i = 0; i < 2; i++) {
          float k = float(i), t = across + (k * 0.5 - 0.09) * along + (wNoise(at * 1.7 + k * 9.0) - 0.5) * 0.12;
          float line = wNoise(vec3(along * (1.1 + k * 1.4), t * (34.0 + k * 22.0), 11.0 * k));
          float width = max(0.02, fwidth(line) * 0.8);
          sc = max(sc, (1.0 - smoothstep(width * 0.4, width, abs(line - 0.5))) * smoothstep(0.62, 0.74, wNoise(at * vec3(3.4, 8.0, 3.4) + k * 31.0)));
        }
        sc *= ${f(o.scratches)} * (1.0 - uCare * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.31, 0.28), sc * 0.5);
        // Stone chips
        float chip = smoothstep(0.83, 0.87, n3) * smoothstep(0.52, 0.66, wNoise(at * 6.0 + 40.0)) * ${f(o.scratches)} * (1.0 - uCare);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.12, 0.07), chip * 0.8);
        // Road dust, thicker low down
        float dirt = (1.0 - smoothstep(0.3, 0.95, at.y)) * (0.35 + broad * 0.65) * ${f(o.dust)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.32, 0.215), clamp(dirt, 0.0, 0.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.58, 0.36), max(stain * 0.62, run * 0.55));
        vec3 rusty = mix(vec3(0.10, 0.035, 0.018), vec3(0.32, 0.115, 0.035), n3 * 0.6 + n2 * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, rusty, wRust);
        if (uMuck > 0.01) { // thrown up from the wheels: caked along the bottom, spattered higher up
          float much = pow(uMuck, 0.65);
          float arch = 1.0 - smoothstep(0.3, 1.05, min(length(at.zy - vec2(0.8, 0.3)), length(at.zy - vec2(-1.1, 0.3))));
          float tail = 1.0 - smoothstep(0.0, 0.5, at.z + 1.65), nose = smoothstep(1.35, 1.6, at.z) * 0.6;
          float line = 0.24 + much * (0.34 + arch * 0.34 + tail * 0.3 + nose * 0.14) + (n1 - 0.5) * 0.4;
          float cake = 1.0 - smoothstep(line, line + 0.06, at.y);
          float spat = smoothstep(0.0, 0.035, wNoise(at * 33.0 + 3.0) * 0.62 + wNoise(at * 71.0) * 0.38 + arch * 0.12 + tail * 0.1 - 0.96 + much * 0.33 - smoothstep(0.5, 1.7, at.y) * 0.3);
          float mud = max(cake * smoothstep(0.02, 0.3, much), spat * smoothstep(0.05, 0.35, much)) * (0.86 + n3 * 0.14);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.185, 0.112, 0.058), vec3(0.105, 0.062, 0.031), n2), mud); dirt = max(dirt, mud); wRust *= 1.0 - mud;
        }
        diffuseColor.rgb *= 1.0 - uWet * 0.12 - wRust * uWet * 0.25;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + dirt * 0.4 + broad * 0.12, 0.95, wRust) * (1.0 - uWet * 0.55);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { // Shallow dents, and the scabby surface of the rust itself
          float h = wNoise(at * 4.3 + 50.0) * 0.011 + wRust * (n3 * 0.0022 + 0.0008);
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
          vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
        }`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normal;\n#endif')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1.0 - wRust) * (1.0 - clamp(dirt, 0.0, 1.0)) * (0.5 + broad * 0.5);\n#endif');
  });
}
