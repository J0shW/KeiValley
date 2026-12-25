import { Mesh, PlaneGeometry, ShaderMaterial, type DataTexture } from 'three';
import { shared } from './materials';
import { HORIZON, SUN_DIR } from './Sky';
import { HALF } from './Terrain';

const common = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** One large plane; depth comes from the terrain data texture so the shallows glow turquoise. */
export function createSea(terrainData: DataTexture) {
  const g = new PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2);
  const m = new ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: shared.uTime, uData: { value: terrainData }, uSun: { value: SUN_DIR }, uHorizon: { value: HORIZON },
    },
    vertexShader: `varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vWorld;
      uniform float uTime; uniform sampler2D uData; uniform vec3 uSun; uniform vec3 uHorizon;
      ${common}
      float waves(vec2 p) {
        return vnoise(p * 0.22 + uTime * vec2(0.18, 0.11)) * 0.6 + vnoise(p * 0.55 - uTime * vec2(0.22, 0.3)) * 0.3
          + vnoise(p * 1.7 + uTime * vec2(-0.5, 0.35)) * 0.16 + vnoise(p * 4.3 + uTime * vec2(0.9, 0.6)) * 0.07;
      }
      void main() {
        vec2 p = vWorld.xz;
        vec3 view = cameraPosition - vWorld;
        float dist = length(view); view /= dist;
        vec2 uv = (p + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)};
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float depth = mix(9.0, max(-texture2D(uData, uv).r, 0.0), inside);

        float calm = exp(-dist * 0.006);
        float e = 0.35, h = waves(p);
        vec3 n = normalize(vec3((h - waves(p + vec2(e, 0.0))) * 1.1 * calm, e * 2.0, (h - waves(p + vec2(0.0, e))) * 1.1 * calm));

        vec3 shallow = vec3(0.24, 0.47, 0.42), mid = vec3(0.06, 0.255, 0.30), deep = vec3(0.022, 0.105, 0.17);
        vec3 col = mix(shallow, mid, smoothstep(0.2, 3.2, depth));
        col = mix(col, deep, smoothstep(2.5, 8.5, depth));
        // Painterly bands of darker water further out
        col *= 0.93 + 0.14 * vnoise(p * 0.018 + uTime * 0.01);

        float fres = pow(1.0 - max(dot(view, n), 0.0), 4.0);
        vec3 r = reflect(-view, n);
        vec3 sky = mix(uHorizon, vec3(0.22, 0.38, 0.58), smoothstep(0.0, 0.5, r.y));
        col = mix(col, sky, clamp(fres * 0.85 + 0.05, 0.0, 0.85));
        float glint = pow(max(dot(r, uSun), 0.0), 140.0);
        col += vec3(1.0, 0.9, 0.7) * glint * 1.4;

        // Foam: a moving wash line plus a soft edge right at the shore
        float wobble = vnoise(p * 0.7 + uTime * 0.15) * 0.55 + vnoise(p * 2.6) * 0.3;
        float wash = sin(uTime * 0.75 + vnoise(p * 0.06) * 9.0) * 0.5 + 0.5;
        float foam = smoothstep(0.34, 0.12, depth + wobble * 0.3);
        float line = smoothstep(0.09, 0.0, abs(depth - 0.3 - wash * 0.65 - wobble * 0.22)) * (1.0 - wash * 0.7);
        foam = clamp(foam * 0.75 + line * 0.7, 0.0, 1.0) * inside;
        col = mix(col, vec3(0.93, 0.94, 0.93), foam);

        float alpha = mix(smoothstep(0.0, 1.6, depth) * 0.42 + 0.5, 1.0, max(foam * 0.6, smoothstep(1.2, 4.0, depth)));
        float fog = 1.0 - exp(-pow(dist * 0.00115, 2.0));
        gl_FragColor = vec4(mix(col, uHorizon, fog), max(alpha, fog));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new Mesh(g, m);
  sea.frustumCulled = false;
  return sea;
}

/** Still paddy water: mostly sky reflection over brown mud, broken by tiny ripples. */
export function paddyWaterMaterial() {
  return new ShaderMaterial({
    transparent: true,
    uniforms: { uTime: shared.uTime, uHorizon: { value: HORIZON }, uSun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vWorld; uniform float uTime; uniform vec3 uHorizon; uniform vec3 uSun;
      ${common}
      void main() {
        vec3 view = cameraPosition - vWorld; float dist = length(view); view /= dist;
        vec2 p = vWorld.xz;
        float e = 0.2, h = vnoise(p * 1.1 + uTime * 0.25);
        vec3 n = normalize(vec3((h - vnoise(p * 1.1 + vec2(e, 0.0) + uTime * 0.25)) * 0.09, e, (h - vnoise(p * 1.1 + vec2(0.0, e) + uTime * 0.25)) * 0.09));
        vec3 r = reflect(-view, n);
        float cloud = smoothstep(0.45, 0.8, vnoise(r.xz / (r.y + 0.2) * 1.8 + uTime * 0.003) * 0.7 + vnoise(r.xz / (r.y + 0.2) * 4.5) * 0.3);
        vec3 sky = mix(uHorizon, vec3(0.21, 0.38, 0.58), smoothstep(0.02, 0.6, r.y));
        sky = mix(sky, vec3(0.96, 0.97, 0.97), cloud * 0.6);
        vec3 col = mix(vec3(0.20, 0.19, 0.11), sky, 0.42 + 0.5 * pow(1.0 - max(dot(view, n), 0.0), 2.0));
        col += vec3(1.0, 0.9, 0.7) * pow(max(dot(r, uSun), 0.0), 400.0);
        gl_FragColor = vec4(mix(col, uHorizon, 1.0 - exp(-pow(dist * 0.00165, 2.0))), 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
