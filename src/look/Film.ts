import {
  Color, DepthTexture, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType,
  Vector2, Vector3, WebGLRenderTarget, type DirectionalLight, type PerspectiveCamera, type WebGLRenderer, type IUniform,
} from 'three';
import { mirror, shared } from '../world/materials';
import { film } from './look';

const VERT = `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COMMON = /* glsl */ `
  precision highp float; precision highp sampler2DShadow;
  in vec2 vUv; out vec4 o;
  uniform mat4 uInv; uniform vec3 uEye; uniform vec2 uNearFar; uniform float uTime;
  float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }
  vec3 world(vec2 uv, float d) { vec4 p = uInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }`;

type U = Record<string, IUniform>;

/**
 * What a camera adds to what's in front of it: air with light in it, the glow round bright things, a lens with
 * the sun in it, and the way film holds on to colour. The world is drawn once; all of this works from that picture.
 */
export class Film {
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private stage = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private world: WebGLRenderTarget; private air: WebGLRenderTarget; private lit: WebGLRenderTarget[]; private chain: WebGLRenderTarget[] = []; private ups: WebGLRenderTarget[] = []; private soft: WebGLRenderTarget;
  private base: U = { uInv: { value: new Matrix4() }, uEye: { value: new Vector3() }, uNearFar: { value: new Vector2() }, uTime: shared.uTime, tDepth: { value: null }, tColor: { value: null } };
  private m: Record<string, ShaderMaterial>;
  private size = new Vector2();
  /** Where the ground is under the eye, for the mist to lie on. */
  ground = 0;
  /** Out of focus, which is the dearest of it. */
  lens = true;
  /** Fewer steps through the air and a smaller glow, for phones. At their size it's hard to tell apart. */
  quick = false;
  private seen = false; private was = false;

  constructor(private r: WebGLRenderer, private sun: DirectionalLight) {
    const half = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    this.world = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }); this.world.depthTexture = new DepthTexture(4, 4, UnsignedIntType); this.world.depthTexture.minFilter = this.world.depthTexture.magFilter = NearestFilter;
    this.air = half(); this.lit = [half(), half()]; this.soft = half();
    for (let i = 0; i < 6; i++) { this.chain.push(half()); this.ups.push(half()); }
    this.stage.add(this.quad); this.quad.frustumCulled = false;
    const make = (fragmentShader: string, uniforms: U = {}) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: COMMON + fragmentShader, uniforms: { ...this.base, ...uniforms }, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    const v = <T>(value: T) => ({ value });
    this.m = {
      // Half size: what corners hold in shadow, and how much lit and unlit air there is in front of everything
      light: make(`
        uniform sampler2D tDepth; uniform sampler2DShadow tShadow; uniform mat4 uShadow; uniform vec2 uPx; uniform mat4 uProj; uniform float uThick, uThin, uMist, uTop, uGround, uBreeze, uStep;
        void main() {
          float d = texture(tDepth, vUv).r; vec3 p = world(vUv, d); float z = lin(d); float n = ign(gl_FragCoord.xy);
          // Corners and creases
          float ao = 0.0;
          if (d < 1.0 && z < 160.0) {
            vec3 dx1 = world(vUv + vec2(uPx.x, 0), texture(tDepth, vUv + vec2(uPx.x, 0)).r) - p, dx2 = p - world(vUv - vec2(uPx.x, 0), texture(tDepth, vUv - vec2(uPx.x, 0)).r);
            vec3 dy1 = world(vUv + vec2(0, uPx.y), texture(tDepth, vUv + vec2(0, uPx.y)).r) - p, dy2 = p - world(vUv - vec2(0, uPx.y), texture(tDepth, vUv - vec2(0, uPx.y)).r);
            vec3 nor = normalize(cross(dot(dx1, dx1) < dot(dx2, dx2) ? dx1 : dx2, dot(dy1, dy1) < dot(dy2, dy2) ? dy1 : dy2));
            for (int k = FIRST; k < 2; k++) {
              float R = k == 0 ? 0.42 : 1.7 - 0.6 * float(FIRST), sr = clamp(R * uProj[1][1] * 0.5 / z, uPx.y * 2.0, 0.16), sum = 0.0;
              for (int i = 0; i < TAPS; i++) {
                float a = (float(i) + n) * 2.39996, q = sqrt((float(i) + 0.5) / float(TAPS)) * sr; vec2 uv = vUv + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * q;
                vec3 s = world(uv, texture(tDepth, uv).r) - p; float l = length(s);
                sum += max(0.0, dot(s, nor) / (l + 1e-4) - 0.08 - z * 0.0016) * smoothstep(R * 1.6, R * 0.3, l);
              }
              ao += sum / float(TAPS) * (k == 0 ? 1.1 : 1.2 + 0.5 * float(FIRST));
            }
          }
          // Walk through the air to it
          vec3 ray = p - uEye; float len = d >= 1.0 ? 1500.0 : length(ray); ray = normalize(ray);
          float reach = min(len, 70.0), lit = 0.0, clear = 1.0, at = 0.0; const int N = STEPS;
          for (int i = 0; i < N; i++) {
            float t0 = float(i) / float(N), t1 = float(i + 1) / float(N), a = t0 * t0 * reach, b = t1 * t1 * reach; vec3 s = uEye + ray * mix(a, b, n);
            float low = s.y - uGround, puff = uMist > 0.0 ? smoothstep(0.28, 0.8, vn(s.xz * 0.045 + uBreeze * vec2(0.05, 0.02)) * 0.65 + vn(s.xz * 0.15 + vec2(uBreeze * 0.09, low * 0.4)) * 0.35) : 0.0;
            float dens = uThick * exp(-max(low, -4.0) * uThin) + uMist * puff * exp(-max(low, 0.0) / uTop), gone = 1.0 - exp(-dens * (b - a));
            vec3 sh = (uShadow * vec4(s, 1.0)).xyz; float edge = max(abs(sh.x - 0.5), abs(sh.y - 0.5));
            float sunny = edge < 0.49 && sh.z < 1.0 ? texture(tShadow, vec3(sh.xy, sh.z - 0.002)) : 1.0;
            lit += clear * gone * sunny; at += clear * gone; clear *= 1.0 - gone;
          }
          // The rest of the way, in one go
          if (len > reach) {
            float h0 = uEye.y + ray.y * reach - uGround, k = ray.y * uThin, far = len - reach;
            float depth = uThick * exp(-max(h0, -4.0) * uThin) * (abs(k) > 1e-5 ? (1.0 - exp(-clamp(k * far, -6.0, 40.0))) / k : far), gone = 1.0 - exp(-max(depth, 0.0));
            lit += clear * gone; at += clear * gone;
          }
          o = vec4(clamp(1.0 - ao, 0.0, 1.0), lit, at, z);
        }`, { tShadow: v(null), uShadow: v(new Matrix4()), uPx: v(new Vector2()), uProj: v(new Matrix4()), uThick: v(0), uThin: v(0), uMist: v(0), uTop: v(0), uGround: v(0), uBreeze: shared.uBreeze, uStep: v(0) }),
      quick: null as unknown as ShaderMaterial,
      blur: make(`uniform sampler2D tIn; uniform vec2 uDir;
        void main() { vec4 c = texture(tIn, vUv); vec3 s = c.rgb, all = s; float w = 1.0;
          for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture(tIn, vUv + uDir * float(i)); float k = exp(-float(i * i) * 0.16) * exp(-abs(q.a - c.a) / (0.06 * c.a + 0.05)); s += q.rgb * k; w += k; all += q.rgb; }
          s /= w; all /= 7.0; // among leaves nothing matches its neighbours, so take the lot
          o = vec4(mix(vec3(mix(all.r, 1.0, 0.3), s.gb), s, smoothstep(1.3, 3.2, w)), c.a); }`, { tIn: v(null), uDir: v(new Vector2()) }),
      air: make(`uniform sampler2D tColor, tDepth, tLight; uniform vec3 uSun, uAway, uTowards; uniform float uLobe, uShafts; uniform vec2 uHalf;
        void main() {
          vec3 c = min(texture(tColor, vUv).rgb, vec3(60.0)); float d = texture(tDepth, vUv).r, z = lin(d);
          // Nearest neighbours in depth, so haze doesn't leak round edges
          vec4 l = vec4(0.0); float w = 0.0; vec2 g = floor(vUv / uHalf - 0.5);
          for (int i = 0; i < 4; i++) { vec2 uv = (g + vec2(i & 1, i >> 1) + 0.5) * uHalf; vec4 q = texture(tLight, uv); float k = 1.0 / (0.02 + abs(q.a - z) / z) ; l += q * k; w += k; } l /= w;
          vec3 ray = normalize(world(vUv, d) - uEye); float to = max(dot(ray, uSun), 0.0);
          float ao = d < 1.0 ? mix(l.r, 1.0, clamp(dot(c, vec3(0.3)), 0.0, 0.6)) : 1.0;
          c *= mix(vec3(ao * ao), vec3(ao), vec3(0.5, 0.35, 0.3));
          float lobe = pow(to, uLobe) * 0.75 + pow(to, uLobe * 7.0) * 0.8;
          vec3 gone = uAway * l.b + uTowards * lobe * mix(l.b, l.g, uShafts);
          o = vec4(c * (1.0 - l.b) + gone, 1.0);
        }`, { tLight: v(null), uSun: shared.uLightDir, uAway: v(film.away), uTowards: v(film.towards), uLobe: v(6), uShafts: v(1), uHalf: v(new Vector2()) }),
      down: make(`uniform sampler2D tIn; uniform vec2 uPx; uniform float uFirst;
        vec3 s(vec2 k) { return texture(tIn, vUv + uPx * k).rgb; }
        vec3 tame(vec3 c) { return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.25) : c; }
        void main() { vec3 c = tame(s(vec2(0))) * 0.25 + (tame(s(vec2(-1, -1))) + tame(s(vec2(1, -1))) + tame(s(vec2(-1, 1))) + tame(s(vec2(1, 1)))) * 0.125 + (tame(s(vec2(-2, 0))) + tame(s(vec2(2, 0))) + tame(s(vec2(0, 2))) + tame(s(vec2(0, -2)))) * 0.0625;
          o = vec4(c, 1.0); }`, { tIn: v(null), uPx: v(new Vector2()), uFirst: v(0) }),
      up: make(`uniform sampler2D tIn, tSame; uniform vec2 uPx; uniform float uMix;
        void main() { vec3 c = vec3(0.0); for (int i = 0; i < 9; i++) { vec2 k = vec2(i % 3 - 1, i / 3 - 1); c += texture(tIn, vUv + uPx * k).rgb * (k.x == 0.0 ? 2.0 : 1.0) * (k.y == 0.0 ? 2.0 : 1.0); }
          o = vec4(mix(texture(tSame, vUv).rgb, c / 16.0, uMix), 1.0); }`, { tIn: v(null), tSame: v(null), uPx: v(new Vector2()), uMix: v(0.7) }),
      // Out of focus, at half size: round and even, the way a lens does it
      focus: make(`uniform sampler2D tIn, tDepth; uniform float uNear, uFar, uFrom, uAspect;
        float coc(float z) { return z < uNear ? clamp((uNear - z) / uNear * 1.15 - 0.35, 0.0, 1.0) * 0.9 : uFar * clamp((z - uFrom) / (uFrom * 6.0), 0.0, 1.0); }
        void main() { float z = lin(texture(tDepth, vUv).r), me = coc(z); vec3 c = texture(tIn, vUv).rgb; float w = 1.0, most = me, a0 = ign(gl_FragCoord.xy) * 6.283;
          for (int i = 1; i < 30; i++) { float a = float(i) * 2.39996 + a0, q = sqrt(float(i) / 30.0); vec2 uv = vUv + vec2(cos(a) / uAspect, sin(a)) * q * 0.013;
            float s = coc(lin(texture(tDepth, uv).r)), k = smoothstep(q - 0.12, q + 0.12, s) ; vec3 t = texture(tIn, uv).rgb; k *= 1.0 + min(dot(t, vec3(0.4)), 3.0) * 0.5; c += t * k; w += k; most = max(most, s * step(q, s) * 0.85); }
          o = vec4(c / w, most); }`, { tIn: v(null), uNear: v(1), uFar: v(0), uFrom: v(14), uAspect: v(1) }),
    };
    this.m.light.defines = { FIRST: 0, TAPS: 7, STEPS: 14 }; this.m.quick = this.m.light.clone(); this.m.quick.uniforms = this.m.light.uniforms; this.m.quick.defines = { FIRST: 1, TAPS: 6, STEPS: 8 };
    this.m.print = new ShaderMaterial({
      glslVersion: GLSL3, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
      uniforms: { ...this.base, tIn: v(null), tGlow: v(null), tSoft: v(null), uSoft: v(1), uGlow: v(0), uFlare: v(0), uStreak: v(0), uSun2: v(new Vector3()), uAspect: v(1), uExposure: v(1), uVignette: v(0), uGrain: v(0), uShadows: v(film.shadows), uLights: v(film.lights), uSat: v(1), uContrast: v(1), uWarm: v(0), uFlareCol: v(new Color(1, 0.85, 0.6)) },
      vertexShader: `uniform sampler2D tDepth; uniform vec3 uSun2; uniform float uAspect; out vec2 vUv; flat out float vSun;
        void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0);
          // How much of the sun isn't behind something
          float s = 0.0; for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996, q = sqrt((float(i) + 0.5) / 24.0) * 0.016; vec2 uv = uSun2.xy + vec2(cos(a) / uAspect, sin(a)) * q; s += step(0.99999, textureLod(tDepth, clamp(uv, 0.001, 0.999), 0.0).r); }
          vec2 e = abs(uSun2.xy - 0.5); vSun = uSun2.z * s / 24.0 * (1.0 - smoothstep(0.5, 0.62, max(e.x, e.y))); }`,
      fragmentShader: COMMON.replace('in vec2 vUv;', 'in vec2 vUv; flat in float vSun;') + /* glsl */ `
        uniform sampler2D tIn, tGlow, tSoft; uniform float uSoft, uGlow, uFlare, uStreak, uAspect, uExposure, uVignette, uGrain, uSat, uContrast, uWarm; uniform vec3 uSun2, uShadows, uLights, uFlareCol;
        float disc(vec2 p, float r, float soft) { return smoothstep(r, r - soft, length(p)); }
        // Nine blades, a little rounded
        float iris(vec2 p, float r) { float a = atan(p.y, p.x), n = 0.6981; float e = cos(floor(0.5 + a / n) * n - a) * length(p); e = mix(e, length(p), 0.55); return smoothstep(r, r * 0.93, e) * (0.35 + 0.65 * smoothstep(r * 0.2, r, e)); }
        vec3 flare() {
          if (vSun * uFlare < 0.002) return vec3(0.0);
          vec2 k = vec2(uAspect, 1.0), p = (vUv - 0.5) * k, s = (uSun2.xy - 0.5) * k, d = p - s; float l = length(d), a = atan(d.y, d.x);
          vec3 c = uFlareCol * (exp(-l * 5.5) * 0.42 + exp(-l * 1.7) * 0.09 + exp(-l * 18.0) * 1.5);
          float rays = pow(0.5 + 0.5 * cos(a * 9.0 + 0.6), 26.0) * 0.6 + pow(0.5 + 0.5 * cos(a * 18.0 + 1.9), 60.0) * 0.25; rays *= 0.7 + 0.3 * sin(a * 31.0 + 4.0);
          c += uFlareCol * rays * exp(-l * 8.0) * 0.42;
          float ring = exp(-pow((l - 0.43) * 26.0, 2.0)); c += mix(vec3(0.9, 0.35, 0.16), vec3(0.2, 0.55, 0.75), smoothstep(0.40, 0.46, l)) * ring * 0.045 * (0.6 + 0.4 * sin(a * 3.0));
          #define GHOST(at, r, col, amt) c += vec3(iris(p + s * (at), (r) * 0.985), iris(p + s * (at), r), iris(p + s * (at), (r) * 1.02)) * col * amt;
          GHOST(-0.42, 0.022, vec3(0.9, 0.75, 0.5), 0.10) GHOST(0.28, 0.05, vec3(0.5, 0.8, 0.55), 0.035) GHOST(0.55, 0.026, vec3(0.95, 0.6, 0.35), 0.085) GHOST(0.9, 0.105, vec3(0.45, 0.7, 0.8), 0.028) GHOST(1.35, 0.06, vec3(0.75, 0.5, 0.75), 0.04) GHOST(1.8, 0.19, vec3(0.8, 0.55, 0.35), 0.022)
          c += uStreak * mix(vec3(0.45, 0.65, 1.0), uFlareCol, exp(-abs(d.x) * 6.0)) * exp(-abs(d.y) * 190.0) * exp(-abs(d.x) * 1.6) * 0.35;
          return c * vSun;
        }
        vec3 aces(vec3 x) { const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
          x = A * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081); return clamp(B * x, 0.0, 1.0); }
        void main() {
          vec3 c = texture(tIn, vUv).rgb; vec4 f = texture(tSoft, vUv); c = mix(c, f.rgb, smoothstep(0.08, 0.5, f.a) * uSoft);
          c = mix(c, texture(tGlow, vUv).rgb, uGlow);
          c += flare() * uFlare;
          c *= uExposure; c *= vec3(1.0 + uWarm * 0.12, 1.0, 1.0 - uWarm * 0.14);
          vec2 e = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.4), 1.0); c *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(e) * 1.25);
          c = aces(c / 0.6);
          c = pow(c, vec3(1.0 / 2.2));
          c = mix(vec3(0.5), c, uContrast); float y = dot(c, vec3(0.3, 0.59, 0.11));
          c = mix(vec3(y), c, uSat);
          c += (uShadows - 0.5) * 0.34 * (1.0 - smoothstep(0.0, 0.62, y)) + (uLights - 0.5) * 0.26 * smoothstep(0.35, 1.0, y);
          float n = hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5; c += n * uGrain * (1.0 - y * 0.6);
          o = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
    });
  }

  private fit() {
    const s = this.r.getDrawingBufferSize(this.size), w = s.x, h = s.y; if (this.world.width === w && this.world.height === h && this.was === this.quick) return; this.was = this.quick;
    this.world.samples = w * h > 3.2e6 ? 2 : 4; // the big screens hardly show the difference, and it's a lot of memory
    this.world.setSize(w, h); this.air.setSize(w, h); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    for (const t of [...this.lit, this.soft]) t.setSize(hw, hh);
    for (let i = 0, k = this.quick ? 2 : 1, a = Math.ceil(hw / k), b = Math.ceil(hh / k); i < 6; i++) { this.chain[i].setSize(Math.max(2, a), Math.max(2, b)); this.ups[i].setSize(Math.max(2, a), Math.max(2, b)); a = Math.ceil(a / 2); b = Math.ceil(b / 2); }
  }
  private pass(name: string, to: WebGLRenderTarget | null, u: Record<string, unknown>) {
    const m = this.m[name]; for (const k in u) m.uniforms[k].value = u[k];
    this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.stage, this.cam);
  }

  render(scene: Scene, camera: PerspectiveCamera) {
    const r = this.r; this.fit(); const { width: w, height: h } = this.world, b = this.base;
    mirror.uMirror.value = this.seen ? 1 : 0; r.setRenderTarget(this.world); r.render(scene, camera); mirror.uMirror.value = 0;
    b.uInv.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); b.uEye.value.setFromMatrixPosition(camera.matrixWorld); b.uNearFar.value.set(camera.near, camera.far);
    b.tDepth.value = this.world.depthTexture; b.tColor.value = this.world.texture;
    const shadow = this.sun.shadow, auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const px = new Vector2(1 / this.lit[0].width, 1 / this.lit[0].height);
    if (shadow.map) this.pass(this.quick ? 'quick' : 'light', this.lit[0], { tShadow: shadow.map.depthTexture, uShadow: shadow.matrix, uPx: px, uProj: camera.projectionMatrix, uThick: film.thick, uThin: film.thin, uMist: film.mist, uTop: film.mistTop, uGround: this.ground });
    this.pass('blur', this.lit[1], { tIn: this.lit[0].texture, uDir: new Vector2(px.x, 0) }); this.pass('blur', this.lit[0], { tIn: this.lit[1].texture, uDir: new Vector2(0, px.y) });
    this.pass('air', this.air, { tLight: this.lit[0].texture, uLobe: film.lobe, uShafts: film.shafts, uHalf: px });
    let from = this.air; const last = this.quick ? 4 : 5; this.chain.slice(0, last + 1).forEach((t, i) => { this.pass('down', t, { tIn: from.texture, uPx: new Vector2(1 / from.width, 1 / from.height), uFirst: i ? 0 : 1 }); from = t; });
    let up = this.chain[last]; for (let i = last - 1; i >= 0; i--) { this.pass('up', this.ups[i], { tIn: up.texture, tSame: this.chain[i].texture, uPx: new Vector2(1 / up.width, 1 / up.height), uMix: 0.66 }); up = this.ups[i]; }
    if (this.lens) this.pass('focus', this.soft, { tIn: this.air.texture, uNear: film.near, uFar: film.far, uFrom: film.farFrom, uAspect: w / h });
    const at = shared.uSunDir.value.clone().multiplyScalar(1000).add(b.uEye.value as Vector3).project(camera), front = at.z < 1 ? 1 : 0;
    this.pass('print', null, { tIn: this.air.texture, tGlow: up.texture, tSoft: this.soft.texture, uSoft: this.lens ? 1 : 0, uGlow: film.bloom, uFlare: film.flare, uStreak: film.streak, uSun2: new Vector3(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, front), uAspect: w / h, uExposure: film.exposure, uVignette: film.vignette, uGrain: film.grain, uSat: film.sat, uContrast: film.contrast, uWarm: film.warm });
    (this.m.print.uniforms.uFlareCol.value as Color).copy(film.towards).multiplyScalar(1 / Math.max(film.towards.r, 0.01));
    mirror.tSeen.value = this.air.texture; mirror.tSeenDepth.value = this.world.depthTexture; mirror.uSeen.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); mirror.uSeenNF.value.set(camera.near, camera.far); this.seen = true;
    r.shadowMap.autoUpdate = auto;
  }
  dispose() {
    this.world.depthTexture?.dispose(); for (const t of [this.world, this.air, this.soft, ...this.lit, ...this.chain, ...this.ups]) t.dispose();
    for (const k in this.m) this.m[k].dispose(); this.quad.geometry.dispose(); mirror.tSeen.value = mirror.tSeenDepth.value = null;
  }
}
