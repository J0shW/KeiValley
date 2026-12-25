import {
  BackSide, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, Vector3, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { shared } from './materials';

export const HORIZON = new Color('#cfe3ea');
export const SUN_DIR = new Vector3(-0.52, 0.62, 0.42).normalize();
const SHADOW_RANGE = 58;

const skyFragment = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform vec3 uSun;
  uniform vec3 uHorizon;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += vnoise(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
    return s;
  }
  // Billowing summer cloud bank sitting on the horizon.
  float bank(vec2 p) {
    float towers = fbm(vec2(p.x * 1.5, 4.0)) * 0.62 - 0.17;
    float puff = fbm(p * vec2(7.0, 10.0)) * 0.24;
    return towers + puff - p.y * 1.35;
  }
  // atan() jumps at +-pi; cross-fade into the wrapped copy just before it does.
  float wrappedBank(float az, vec2 off, float y) {
    vec2 p = vec2((az + uTime * 0.0004) * 1.27, y * 1.7) + off;
    float w = smoothstep(2.4, 3.1415, az);
    float b = bank(p);
    return w > 0.0 ? mix(b, bank(p - vec2(6.28318 * 1.27, 0.0)), w) : b;
  }
  void main() {
    vec3 d = normalize(vDir);
    float y = max(d.y, 0.0);
    vec3 zenith = vec3(0.105, 0.33, 0.68), mid = vec3(0.32, 0.6, 0.86);
    vec3 col = mix(uHorizon, mid, smoothstep(0.0, 0.24, y));
    col = mix(col, zenith, smoothstep(0.16, 0.85, y));
    float sun = max(dot(d, uSun), 0.0);
    col += vec3(1.0, 0.86, 0.62) * (pow(sun, 6.0) * 0.14 + pow(sun, 60.0) * 0.32);

    // Drifting wisps overhead
    vec2 q = d.xz / (y + 0.16) * 0.85 + uTime * vec2(0.0022, 0.0009);
    float c = fbm(q * 1.4);
    float cover = smoothstep(0.53, 0.74, c) * smoothstep(0.1, 0.34, y);
    float lit = clamp((c - fbm(q * 1.4 + uSun.xz * 0.12)) * 3.2 + 0.72, 0.0, 1.0);
    col = mix(col, mix(vec3(0.73, 0.81, 0.91), vec3(1.0, 0.985, 0.95), lit), cover * 0.82);

    // Cumulonimbus along the horizon
    float az = atan(d.z, d.x);
    float b = wrappedBank(az, vec2(0.0), y);
    float shade = clamp((b - wrappedBank(az, vec2(-0.05, 0.05), y)) * 5.0 + 0.5, 0.0, 1.0);
    vec3 cloud = mix(vec3(0.70, 0.80, 0.90), vec3(1.0, 0.985, 0.95), shade);
    cloud = mix(uHorizon, cloud, smoothstep(0.0, 0.16, y));
    col = mix(col, cloud, smoothstep(0.0, 0.05, b) * 0.95);

    // Neighbouring islands and mainland mountains, paler with distance
    float a2 = atan(d.z, d.x);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 r = vec2(cos(a2 + fi * 1.9), sin(a2 + fi * 1.9));
      float land = smoothstep(0.42, 0.62, vnoise(r * (1.7 + fi * 0.5) + fi * 7.0));
      float ridge = (fbm(r * (6.0 + fi * 4.0) + fi * 11.0) * 0.17 + 0.012 - fi * 0.022) * land;
      vec3 haze = mix(vec3(0.60, 0.75, 0.85), vec3(0.33, 0.53, 0.66), fi / 2.0);
      haze = mix(uHorizon, haze, 0.45 + smoothstep(0.0, 0.07, y) * 0.4);
      col = mix(col, haze, smoothstep(0.0, 0.0022, ridge - d.y) * step(0.004, ridge));
    }
    gl_FragColor = vec4(d.y < 0.0 ? uHorizon : col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Sky dome, sun, fog and a shadow camera that follows the player. */
export class Sky {
  readonly group = new Group();
  readonly sun = new DirectionalLight('#ffe9c4', 3.3);
  private dome: Mesh;

  constructor(private scene: Scene) {
    this.dome = new Mesh(
      new SphereGeometry(1, 48, 32),
      new ShaderMaterial({
        side: BackSide, depthWrite: false, fragmentShader: skyFragment,
        uniforms: { uTime: shared.uTime, uSun: { value: SUN_DIR }, uHorizon: { value: HORIZON } },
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
    this.group.add(this.dome, new HemisphereLight('#c4e0f5', '#a49a68', 1.75), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -SHADOW_RANGE; c.right = c.top = SHADOW_RANGE; c.near = 10; c.far = 300;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 2.5;
    scene.fog = new FogExp2(HORIZON, 0.00165);
    scene.add(this.group);
  }

  /** Bake a small reflection map from the dome for the truck's paint and windows. */
  bakeEnvironment(renderer: WebGLRenderer) {
    const pmrem = new PMREMGenerator(renderer);
    const s = new Scene();
    const dome = this.dome.clone();
    dome.scale.setScalar(50);
    s.add(dome);
    this.scene.environment = pmrem.fromScene(s, 0, 0.1, 100).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }

  private focus = new Vector3();
  private right = new Vector3().crossVectors(new Vector3(0, 1, 0), SUN_DIR).normalize();
  private up = new Vector3().crossVectors(SUN_DIR, this.right);
  update(target: Vector3, camera: PerspectiveCamera) {
    this.dome.position.copy(camera.position);
    this.dome.scale.setScalar(100);
    // Snap to shadow texels so edges don't shimmer while moving.
    const texel = (SHADOW_RANGE * 2) / 2048;
    const a = Math.round(target.dot(this.right) / texel) * texel;
    const b = Math.round(target.dot(this.up) / texel) * texel;
    this.focus.copy(this.right).multiplyScalar(a).addScaledVector(this.up, b).addScaledVector(SUN_DIR, target.dot(SUN_DIR));
    this.sun.target.position.copy(this.focus);
    this.sun.position.copy(this.focus).addScaledVector(SUN_DIR, 150);
  }
}
