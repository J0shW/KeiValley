import { SNOW_GLSL, year } from './Season';
import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { mirror, MIRROR, shared, LAMPLIGHT } from './materials';
import { GROUND_GLSL, type GroundMap } from './Terrain';

const common = /* glsl */ `
  uniform float uTime, uGust, uRain, uFog; uniform vec3 uHorizon, uMid, uAir, uLightDir, uLightCol;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // Rings where raindrops land
  float drops(vec2 p) {
    vec2 i = floor(p); float t = fract(uTime * 1.4 + hash(i));
    float d = length(fract(p) - 0.3 - 0.4 * vec2(hash(i + 3.0), hash(i + 8.0)));
    return smoothstep(0.05, 0.0, abs(d - t * 0.3)) * (1.0 - t);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** One large plane; depth comes from the ground map so the shallows glow turquoise. */
export function createSea(ground: GroundMap) {
  const g = new PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2);
  const m = new ShaderMaterial({
    transparent: true,
    uniforms: {
      ...shared, ...ground,
    },
    vertexShader: `varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vWorld;
      ${GROUND_GLSL}
      ${common}
      float waves(vec2 p) {
        return vnoise(p * 0.22 + uTime * vec2(0.18, 0.11)) * 0.6 + vnoise(p * 0.55 - uTime * vec2(0.22, 0.3)) * 0.3
          + vnoise(p * 1.7 + uTime * vec2(-0.5, 0.35)) * 0.16 + vnoise(p * 4.3 + uTime * vec2(0.9, 0.6)) * 0.07;
      }
      void main() {
        vec2 p = vWorld.xz;
        vec3 view = cameraPosition - vWorld;
        float dist = length(view); view /= dist;
        vec2 far = groundUv(p, uFarAt), near = groundUv(p, uNearAt);
        float inside = step(0.0, far.x) * step(far.x, 1.0) * step(0.0, far.y) * step(far.y, 1.0);
        vec2 rim = min(near, 1.0 - near);
        float close = smoothstep(0.01, 0.05, min(rim.x, rim.y));
        float bed = mix(mix(-9.0, texture2D(uFar, far).r, inside), texture2D(uNear, near).r, close);
        float depth = max(-bed, 0.0);

        float rough = exp(-dist * 0.006) * (0.45 + uGust * 0.62);
        float e = 0.35, h = waves(p);
        vec3 n = normalize(vec3((h - waves(p + vec2(e, 0.0))) * 1.1 * rough, e * 2.0, (h - waves(p + vec2(0.0, e))) * 1.1 * rough));

        vec3 shallow = vec3(0.24, 0.47, 0.42), mid = vec3(0.06, 0.255, 0.30), deep = vec3(0.022, 0.105, 0.17);
        vec3 col = mix(shallow, mid, smoothstep(0.2, 3.2, depth));
        col = mix(col, deep, smoothstep(2.5, 8.5, depth));
        // Painterly bands of darker water further out
        col *= 0.93 + 0.14 * vnoise(p * 0.018 + uTime * 0.01);

        // Whitecaps when it blows
        col = mix(col, vec3(0.8), smoothstep(0.72, 0.9, vnoise(p * 0.35 + uTime * vec2(0.5, 0.3)) * 0.6 + vnoise(p * vec2(1.2, 2.2)) * 0.4) * smoothstep(1.2, 2.2, uGust) * 0.6);
        col *= uAir;
        float fres = pow(1.0 - max(dot(view, n), 0.0), 4.0);
        vec3 r = reflect(-view, n);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.5, r.y));
        col = mix(col, sky, clamp(fres * 0.85 + 0.05, 0.0, 0.85));
        float glint = pow(max(dot(r, uLightDir), 0.0), 140.0);
        col += uLightCol * glint * 1.6;
        col += uLightCol * pow(max(dot(normalize(r * vec3(1.0, 0.55, 1.0)), normalize(uLightDir * vec3(1.0, 0.55, 1.0))), 0.0), 26.0) * smoothstep(0.58, 0.86, vnoise(p * vec2(1.6, 2.3) + uTime * vec2(0.7, 0.9)) * 0.6 + vnoise(p * 5.0 - uTime * 1.3) * 0.4) * 2.6;
        col += uAir * drops(p * 2.2) * uRain * 0.3 * exp(-dist * 0.05);

        // Foam: a moving wash line plus a soft edge right at the shore
        float wobble = vnoise(p * 0.7 + uTime * 0.15) * 0.55 + vnoise(p * 2.6) * 0.3;
        float wash = sin(uTime * 0.75 + vnoise(p * 0.06) * 9.0) * 0.5 + 0.5;
        float foam = smoothstep(0.34, 0.12, depth + wobble * 0.3);
        float line = smoothstep(0.09, 0.0, abs(depth - 0.3 - wash * 0.65 - wobble * 0.22)) * (1.0 - wash * 0.7);
        foam = clamp(foam * 0.75 + line * 0.7, 0.0, 1.0) * inside;
        col = mix(col, vec3(0.93, 0.94, 0.93) * uAir, foam);

        float alpha = mix(smoothstep(0.0, 1.6, depth) * 0.42 + 0.5, 1.0, max(foam * 0.6, smoothstep(1.2, 4.0, depth)));
        float fog = 1.0 - exp(-pow(dist * uFog * 0.7, 2.0));
        gl_FragColor = vec4(mix(col, uHorizon, fog), max(alpha, fog));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new Mesh(g, m);
  sea.frustumCulled = false;
  return sea;
}

/** How far off rice stops being drawn a plant at a time. */
export const RICE_TO = { value: 118 };

/** Still paddy water: mostly sky reflection over brown mud, broken by tiny ripples. */
/** Still water. With `field`, it's a paddy, let go dry for the harvest and through the winter. */
export function paddyWaterMaterial(field = false): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    uniforms: { ...shared, ...year, ...mirror, uRiceTo: RICE_TO },
    vertexShader: `varying vec3 vWorld; ${field ? 'attribute vec3 aRow; varying vec3 vRow;' : ''}
      void main() { ${field ? 'vRow = aRow;' : ''} vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vWorld;
      ${common}
      ${LAMPLIGHT}
      ${MIRROR}
      ${SNOW_GLSL} uniform float uDrained, uRiceTo; uniform vec2 uRice; ${field ? 'varying vec3 vRow;' : ''}
      void main() {
        vec3 view = cameraPosition - vWorld; float dist = length(view); view /= dist;
        vec2 p = vWorld.xz;
        float e = 0.2, h = vnoise(p * 1.1 + uTime * 0.25);
        vec3 n = normalize(vec3((h - vnoise(p * 1.1 + vec2(e, 0.0) + uTime * 0.25)) * 0.09, e, (h - vnoise(p * 1.1 + vec2(0.0, e) + uTime * 0.25)) * 0.09));
        vec3 r = reflect(-view, n);
        float cloud = smoothstep(0.45, 0.8, vnoise(r.xz / (r.y + 0.2) * 1.8 + uTime * 0.003) * 0.7 + vnoise(r.xz / (r.y + 0.2) * 4.5) * 0.3);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.02, 0.6, r.y));
        sky = mix(sky, vec3(0.96, 0.97, 0.97) * uAir, cloud * 0.5);
        if (uMirror > 0.0) { vec3 q = normalize(vec3(r.x, abs(r.y) + 0.02, r.z)); vec4 seen = reflected(vWorld, q, hash(gl_FragCoord.xy)); sky = mix(sky, seen.rgb, seen.a); }
        vec3 col = mix(vec3(0.20, 0.19, 0.11) * uAir, sky, 0.42 + 0.5 * pow(1.0 - max(dot(view, n), 0.0), 2.0));
        col += uLightCol * pow(max(dot(r, uLightDir), 0.0), 400.0);
        col += vec3(1.0, 0.62, 0.3) * lamplight(vWorld, normalize(view + vec3(n.x, 0.0, n.z) * 0.5), 0.05, 0.24) * 1.7;
        col += uAir * drops(p * 2.6) * uRain * 0.45 * exp(-dist * 0.05);
        ${field ? `float across = dot(p, vec2(-vRow.y, vRow.x));
        vec3 lit = uAir * 0.42 + uLightCol * max(uLightDir.y, 0.0) * 0.72;
        // Shade and stalks between the plants; and too far off to draw them, the tops of them all run together
        float away = smoothstep(uRiceTo - 45.0, uRiceTo - 8.0, dist), low = 1.0 - max(view.y, 0.0), full = uRice.x * mix(0.45, 0.62 + low * 0.6, away);
        vec3 crop = mix(vec3(0.20, 0.27, 0.075), vec3(0.50, 0.36, 0.11), uRice.y) * (0.86 + vRow.z * 0.26) * (0.8 + 0.34 * vnoise(p * 0.5) + 0.14 * sin(across * 7.48) * (1.0 - away)) * mix(0.55, 1.0, away);
        col = mix(col, crop * lit, clamp(full, 0.0, 0.97));
        if (uDrained > 0.0) {
          // Cracked earth between the rows, then stubble, then snow
          float clod = vnoise(p * 3.1) * 0.6 + vnoise(p * 9.0) * 0.4, row = 0.5 + 0.5 * sin(across * 7.48);
          vec3 earth = mix(vec3(0.17, 0.12, 0.075), vec3(0.32, 0.245, 0.15), clod * 0.75 + row * 0.25);
          earth = mix(earth, vec3(0.74, 0.82, 0.95), smoothstep(0.1, 0.55, snowAt(vWorld.y) * 1.2 - clod * 0.35 - row * 0.12));
          col = mix(col, earth * lit, smoothstep(0.0, 0.35, uDrained * 1.35 - clod) * (1.0 - away * min(1.0, uRice.x * 1.2)));
        }` : ''}
        gl_FragColor = vec4(mix(col, uHorizon, 1.0 - exp(-pow(dist * uFog, 2.0))), ${field ? 'mix(0.93, 1.0, uDrained)' : '0.93'});
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
