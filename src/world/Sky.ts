import {
  BackSide, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, Vector3, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { shared } from './materials';
import { year } from './Season';
import { filmed } from '../look/look';
import type { Weather } from './Weather';

const SHADOW_RANGE = 58;

const skyFragment = /* glsl */ `
  varying vec3 vDir;
  uniform float uFilmed, uTowers, uTime, uDrift, uCover, uMist, uNight, uDusk, uFlash, uStars;
  uniform vec3 uLightCol, uSunDir, uMoonDir, uHorizon, uMid, uZenith, uAir;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += vnoise(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
    return s;
  }
  // Billowing summer cloud bank sitting on the horizon.
  float bank(vec2 p) {
    float towers = fbm(vec2(p.x * 1.5, 4.0)) * 0.62 - 0.17;
    float puff = (uTowers - 1.0) * 0.17 + fbm(p * vec2(7.0, 10.0)) * 0.24;
    return towers + puff - p.y * 1.35;
  }
  // atan() jumps at +-pi; cross-fade into the wrapped copy just before it does.
  float wrappedBank(float az, vec2 off, float y) {
    vec2 p = vec2((az + uDrift * 0.0004) * 1.27, y * 1.7) + off;
    float w = smoothstep(2.4, 3.1415, az);
    float b = bank(p);
    return w > 0.0 ? mix(b, bank(p - vec2(6.28318 * 1.27, 0.0)), w) : b;
  }
  void main() {
    vec3 d = normalize(vDir);
    float y = max(d.y, 0.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, y));
    col = mix(col, uZenith, smoothstep(0.16, 0.85, y));
    float clear = 1.0 - smoothstep(0.55, 1.0, uCover);

    // Stars and moon
    if (uNight > 0.0) {
      vec3 s = d * 175.0, id = floor(s);
      float pick = hash(id.xy + id.z * 7.13);
      float star = smoothstep(0.42, 0.05, length(fract(s) - 0.5)) * step(0.988, pick) * (0.35 + 0.65 * hash(id.yz + 3.1));
      star *= 0.75 + 0.25 * sin(uTime * 2.0 + pick * 900.0);
      col += vec3(0.85, 0.92, 1.0) * star * uNight * clear * smoothstep(0.02, 0.25, y) * 1.3;
      if (uStars > 0.0) { // far more of them, thickest along one band, on the nights people go up a mountain for
        vec3 n = normalize(vec3(0.62, 0.42, -0.66)), f = d * 330.0, fi = floor(f);
        float band = exp(-pow(dot(d, n) * 3.6, 2.0)), dust = fbm(d.xz * 3.1 + d.y * 2.3), few = hash(fi.xy + fi.z * 3.71);
        col += vec3(0.8, 0.88, 1.0) * smoothstep(0.45, 0.05, length(fract(f) - 0.5)) * step(0.986 - band * 0.03, few) * (0.12 + 0.38 * hash(fi.yz)) * uStars * uNight * clear * smoothstep(0.04, 0.3, y);
        col += mix(vec3(0.09, 0.11, 0.17), vec3(0.19, 0.17, 0.2), dust) * band * smoothstep(0.22, 0.72, dust) * uStars * uNight * clear * smoothstep(0.03, 0.4, y) * 0.75;
      }
      float m = dot(d, uMoonDir);
      vec3 side = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
      vec2 face = vec2(dot(d, side), dot(d, cross(side, uMoonDir))) * 60.0;
      float disc = smoothstep(0.99955, 0.99965, m);
      col = mix(col, vec3(0.95, 0.94, 0.86) * (0.62 + 0.45 * vnoise(face * 2.2 + 9.0)), disc * uNight * (0.15 + clear * 0.85));
      col += vec3(0.35, 0.45, 0.65) * (pow(max(m, 0.0), 220.0) * 0.4 + pow(max(m, 0.0), 14.0) * 0.07) * uNight * (0.3 + clear * 0.7);
    }
    float sun = max(dot(d, uSunDir), 0.0), up = smoothstep(-0.14, 0.02, uSunDir.y), through = up * (0.12 + clear * 0.88);
    col += mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.5, 0.2), uDusk) * (pow(sun, 6.0) * 0.12 + pow(sun, 60.0) * 0.32 + smoothstep(mix(0.9996, 0.99988, uFilmed), mix(0.9998, 0.999995, uFilmed), sun) * mix(6.0, 26.0, uFilmed)) * through;
    // Evening and morning glow, strongest on the sun's side
    float side = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)) * 0.5 + 0.5;
    col += vec3(0.95, 0.34, 0.1) * uDusk * exp(-y * 7.0) * side * side * side * 0.5 * up;

    // Drifting wisps overhead
    vec2 q = d.xz / (y + 0.16) * 0.85 + uDrift * vec2(0.0022, 0.0009);
    float c = fbm(q * 1.4);
    float cover = smoothstep(0.62 - uCover * 0.24, 0.8 - uCover * 0.2, c) * smoothstep(0.1, 0.34, y);
    float lit = clamp((c - fbm(q * 1.4 + uSunDir.xz * 0.12)) * 3.2 + 0.72, 0.0, 1.0);
    col = mix(col, mix(vec3(0.52, 0.59, 0.68), vec3(1.0, 0.98, 0.95), lit) * uAir + uFlash * 0.4, cover * 0.8);
    if (uFilmed > 0.5 && uCover < 0.9) {
      // Broken cloud at two heights, thin at the edges so the sun gets into them
      vec2 k = d.xz / (y + 0.11) * 0.55 + uDrift * vec2(0.0016, 0.0007); float body = fbm(k * 1.15 + 4.0) * 0.75 + fbm(k * 3.4 + 9.0) * 0.25;
      float amt = smoothstep(0.66 - uCover * 0.42, 0.86 - uCover * 0.34, body) * smoothstep(0.015, 0.13, y), toward = pow(sun, 5.0);
      float inner = fbm((k + uSunDir.xz * 0.07) * 1.15 + 4.0) * 0.75 + fbm((k + uSunDir.xz * 0.07) * 3.4 + 9.0) * 0.25, litc = clamp((body - inner) * 5.0 + 0.55, 0.0, 1.0);
      vec3 dim = mix(uMid, uHorizon, 0.45) * 0.78, lightc = mix(uHorizon * 1.15, uLightCol * 0.95 + 0.25, 0.55);
      vec3 cc = mix(dim, lightc, litc) + uLightCol * toward * (1.0 - amt) * 1.5;
      col = mix(col, cc, amt * 0.88);
    }
    // A lid of cloud
    float deck = smoothstep(0.62, 1.0, uCover);
    float lumps = fbm(q * 0.8 + 11.0) * 0.6 + c * 0.4;
    vec3 lid = mix(uHorizon, uHorizon * mix(0.62, 1.12, smoothstep(0.3, 0.68, lumps)), smoothstep(0.02, 0.3, y));
    col = mix(col, lid * (1.0 + uFlash * (0.4 + lumps)), deck);

    // Cumulonimbus along the horizon
    float az = atan(d.z, d.x);
    float b = wrappedBank(az, vec2(0.0), y);
    float shade = clamp((b - wrappedBank(az, vec2(-0.05, 0.05), y)) * 5.0 + 0.5, 0.0, 1.0);
    vec3 cloud = mix(vec3(0.5, 0.58, 0.68), vec3(0.97, 0.945, 0.91), shade) * uAir;
    cloud = mix(uHorizon, cloud, smoothstep(0.0, 0.16, y));
    col = mix(col, cloud, smoothstep(0.0, 0.05, b) * 0.95 * (1.0 - deck));

    // Neighbouring islands and mainland mountains, paler with distance
    float a2 = atan(d.z, d.x);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 r = vec2(cos(a2 + fi * 1.9), sin(a2 + fi * 1.9));
      float land = smoothstep(0.42, 0.62, vnoise(r * (1.7 + fi * 0.5) + fi * 7.0));
      float ridge = (fbm(r * (6.0 + fi * 4.0) + fi * 11.0) * 0.17 + 0.012 - fi * 0.022) * land;
      vec3 haze = mix(vec3(0.55, 0.66, 0.74), vec3(0.30, 0.42, 0.50), fi / 2.0) * uAir;
      haze = mix(haze, uHorizon * (0.86 - fi * 0.1), deck);
      haze = mix(uHorizon, haze, 0.45 + smoothstep(0.0, 0.07, y) * 0.4);
      col = mix(col, haze, smoothstep(0.0, 0.0022, ridge - d.y) * step(0.004, ridge));
    }
    col = mix(col, uHorizon, uMist * (1.0 - smoothstep(0.05, 0.7, y)));
    gl_FragColor = vec4(d.y < 0.0 ? uHorizon : col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Sky dome, sun, fog and a shadow camera that follows the player. */
export class Sky {
  readonly group = new Group();
  readonly sun = new DirectionalLight('#ffe6c6', 1);
  private ambient = new HemisphereLight('#b9d0e6', '#7d7455', 1);
  private fog = new FogExp2('#ffffff', 0.0016);
  private pmrem: PMREMGenerator;
  /** Daylight left: 1 outside, less under a hill. */
  shade = 1;
  private baked: { texture: { dispose(): void }; look: number[] } | null = null;
  private dome: Mesh;

  constructor(private scene: Scene, renderer: WebGLRenderer) {
    this.pmrem = new PMREMGenerator(renderer);
    this.dome = new Mesh(
      new SphereGeometry(1, 48, 32),
      new ShaderMaterial({
        side: BackSide, depthWrite: false, fragmentShader: skyFragment,
        uniforms: { ...shared, ...year, uFilmed: filmed },
        vertexShader: `varying vec3 vDir;
          void main() {
            vDir = position;
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww; // always at the far plane
          }`,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 10;
    this.group.add(this.dome, this.ambient, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -SHADOW_RANGE; c.right = c.top = SHADOW_RANGE; c.near = 10; c.far = 300;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 2.5;
    scene.fog = this.fog;
    scene.add(this.group);
  }

  /**
   * Reflections for paint, windows and wet roads, baked small from the dome. Refreshed only when
   * the sky has visibly changed, which is every few seconds at dusk and hardly ever at noon.
   */
  private reflect(w: Weather) {
    const h = shared.uHorizon.value, m = shared.uMid.value;
    const look = [h.r, h.g, h.b, m.r, m.g, m.b].map((v) => Math.log(v + 0.03)).concat(w.now.cover * 0.8);
    if (this.baked && look.every((v, i) => Math.abs(v - this.baked!.look[i]) < 0.13)) return;
    const s = new Scene(), dome = this.dome.clone();
    dome.position.set(0, 0, 0);
    dome.scale.setScalar(50);
    s.add(dome);
    const target = this.pmrem.fromScene(s, 0, 0.1, 100);
    this.scene.environment = target.texture;
    this.baked?.texture.dispose();
    this.baked = { texture: target, look };
  }

  /** For a picture that isn't going through the film. */
  set haze(v: number) { this.fog.density = v; }
  private every = 1;
  private frame = 0;
  /** Shadow sharpness, and how many frames each shadow map is good for. */
  setShadows(size: number, every: number) {
    const s = this.sun.shadow;
    this.every = every;
    if (s.mapSize.x === size) return;
    s.mapSize.set(size, size);
    s.map?.dispose();
    s.map = null;
  }

  private focus = new Vector3();
  private right = new Vector3();
  private up = new Vector3();
  update(target: Vector3, camera: PerspectiveCamera, w: Weather) {
    const { dir, color, intensity, sky, soil, ambient } = w.light;
    this.sun.color.copy(color);
    this.sun.intensity = intensity;
    // Under heavy cloud there are no shadows to speak of, so don't spend time drawing them.
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.needsUpdate = !this.sun.shadow.map || (intensity > 0.12 && this.frame++ % this.every === 0);
    this.ambient.color.copy(sky);
    this.ambient.groundColor.copy(soil);
    this.ambient.intensity = ambient * this.shade;
    this.fog.color.copy(shared.uHorizon.value);
    this.fog.density = shared.uFog.value;
    this.scene.environmentIntensity = 0.6 * this.shade;
    this.reflect(w);

    this.dome.position.copy(camera.position);
    this.dome.scale.setScalar(100);
    // Snap to shadow texels so edges don't shimmer while moving.
    this.right.set(0, 1, 0).cross(dir).normalize();
    this.up.crossVectors(dir, this.right);
    const texel = (SHADOW_RANGE * 2) / this.sun.shadow.mapSize.x;
    const a = Math.round(target.dot(this.right) / texel) * texel;
    const b = Math.round(target.dot(this.up) / texel) * texel;
    this.focus.copy(this.right).multiplyScalar(a).addScaledVector(this.up, b).addScaledVector(dir, target.dot(dir));
    this.sun.target.position.copy(this.focus);
    this.sun.position.copy(this.focus).addScaledVector(dir, 150);
  }
}
