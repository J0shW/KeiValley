import { MeshStandardMaterial } from 'three';
import { patch, shared } from '../world/materials';

const NOISE3 = /* glsl */ `
  float pHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float pNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

let made: MeshStandardMaterial | null = null;
/**
 * One material for everyone. What each point is made of, and any pattern in the cloth, comes from
 * STUFF and PRINT in rig.ts; the grain is worked out per pixel from where it sits on the body.
 */
export function personMaterial() {
  if (made) return made;
  const m = (made = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.45 }));
  return patch(m, 'person', (s) => {
    s.uniforms.uWet = shared.uWet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aStuff; varying vec3 vOn; varying vec2 vCloth; varying float vStuff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position; vCloth = uv; vStuff = aStuff;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOn; varying vec2 vCloth; varying float vStuff; uniform float uWet; float pLift = 0.0;\n${NOISE3}`)
      .replace('#include <color_fragment>', /* glsl */ `
        int all = int(vStuff + 0.5), print = all / 16, stuff = all - print * 16;
        vec3 q = vOn + 20.0, base = pow(vColor.rgb, vec3(2.2));
        float ao = vColor.a, px = length(fwidth(vOn)) + 1e-6, near = 1.0 - smoothstep(0.0012, 0.0045, px), gloss = 0.94;
        if (print == 1) { float t = fract(vCloth.y / 0.058), e = 0.012 + px * 12.0; base = mix(base, vec3(0.20, 0.27, 0.36), smoothstep(0.56 - e, 0.56 + e, t) * smoothstep(1.0, 1.0 - e * 2.0, t)); }
        if (print == 2) { vec2 c = abs(fract(vCloth / 0.042) - 0.5); float e = 0.01 + px * 12.0; c = smoothstep(0.25 - e, 0.25 + e, c); base *= mix(1.16, 0.62, (c.x + c.y) * 0.5) * vec3(1.02, 0.99, 1.0); }
        if (print == 3) for (int i = 0; i < 4; i++) { // flicked, dripped and wiped on over the years
          float f = float(i), v = pNoise(q * (30.0 + f * 9.0) + f * 17.0) * 0.7 + pNoise(q * (93.0 + f * 28.0) + f) * 0.3, k = smoothstep(0.757, 0.772, v) * smoothstep(0.42, 0.6, pNoise(q * 5.0 + f * 3.0) + (vOn.z > 0.0 ? 0.08 : -0.2));
          base = mix(base, i == 0 ? vec3(0.62, 0.07, 0.035) : i == 1 ? vec3(0.80, 0.45, 0.05) : i == 2 ? vec3(0.03, 0.18, 0.40) : vec3(0.78, 0.72, 0.60), k * 0.92);
        }
        if (stuff == 0) { gloss = 0.56; if (near > 0.0) base *= 1.0 + (pNoise(q * 180.0) - 0.5) * 0.035 * near; }
        else if (stuff == 1 || stuff == 7) {
          base *= 0.955 + 0.09 * pNoise(q * 7.0);
          if (near > 0.0) { float v = pNoise(q * vec3(380.0, 60.0, 380.0)) * 0.5 + pNoise(q * vec3(60.0, 380.0, 60.0)) * 0.5; base *= 1.0 + (v - 0.5) * 0.1 * near; pLift = v * 0.0003 * near; }
          if (stuff == 7) { vec2 k = vOn.y > 1.3 ? vec2(atan(vOn.x, vOn.z) * 0.1, vOn.y) : vec2(vOn.x, vOn.y); k /= vec2(0.0088, 0.0074); float x = fract(k.x) - 0.5; k.y += abs(x) * 1.5; float st = sqrt(max(0.0, 1.0 - pow(abs(abs(x) - 0.25) * 3.4, 2.0))) * (1.0 - pow(abs(fract(k.y) - 0.5) * 1.75, 2.0)), keep = smoothstep(0.005, 0.0016, px); pLift += st * 0.0014 * keep; base *= mix(1.0, 0.76 + 0.32 * st, keep); }
        }
        else if (stuff == 2) { gloss = 0.56; float st = pNoise(q * vec3(420.0, 34.0, 420.0)); base *= 1.0 + (st - 0.5) * 0.3 * near; pLift = st * 0.0003 * near; }
        else if (stuff == 3) { gloss = 0.46; base *= 0.95 + 0.1 * pNoise(q * 40.0); }
        else if (stuff == 4) gloss = 0.08;
        else if (stuff == 5) { gloss = 0.85; vec3 h = vOn - vec3(0.0, 1.57, 0.01); float r = length(h.xz) + max(0.0, h.y) * 0.9, k = smoothstep(0.004, 0.0014, px), w = sin(r * 720.0) * 0.5 + 0.5, x = sin(atan(h.x, h.z) * 84.0 + floor(r * 114.6) * 3.14159) * 0.5 + 0.5; base *= mix(0.92, 0.72 + 0.24 * w + 0.12 * x, k); pLift = (w + x * 0.5) * 0.0006 * k; }
        else if (stuff == 6) gloss = 0.32;
        else if (stuff == 8) {
          // An eye: white, iris with a dark rim and a pupil, and a window's reflection
          float r = length(vCloth), e = px * 60.0 + 0.012, a = atan(vCloth.y, vCloth.x), rays = 0.8 + 0.4 * pNoise(vec3(cos(a) * 7.0, sin(a) * 7.0, r * 5.0));
          vec3 iris = base * mix(1.65, 0.75, smoothstep(0.1, 0.42, r)) * rays * (1.0 + 0.7 * smoothstep(0.05, -0.3, vCloth.y));
          vec3 eye = mix(vec3(0.72, 0.68, 0.63), base * 0.22, smoothstep(0.445 + e, 0.445 - e, r));
          eye = mix(eye, iris, smoothstep(0.392 + e, 0.392 - e, r)); eye = mix(eye, vec3(0.012), smoothstep(0.19 + e, 0.19 - e, r));
          base = mix(eye * (vCloth.y > 0.12 ? 0.8 : 1.0), vec3(1.5), smoothstep(0.075 + e, 0.075 - e, length(vCloth - vec2(0.13, 0.17)))); gloss = 0.12;
        }
        // Shade inside skin stays warm, never grey
        float occ = mix(0.34, 1.0, smoothstep(0.0, 0.95, ao));
        base *= stuff == 0 ? mix(vec3(0.62, 0.30, 0.22), vec3(1.0), occ) : vec3(occ);
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = stuff == 6 ? 0.8 : 0.0;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(pLift) * r1 + dFdy(pLift) * r2));
        }`)
      // Light passes a little way into skin, and catches the nap of cloth and hair at the edges
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0) * ao;
        if (stuff == 0) outgoingLight += diffuseColor.rgb * vec3(0.16, 0.045, 0.02) * (0.35 + rim) * dot(outgoingLight, vec3(0.5));
        else if (stuff == 1 || stuff == 2 || stuff == 7) outgoingLight += outgoingLight * rim * 0.3;
        #include <opaque_fragment>`);
  });
}
