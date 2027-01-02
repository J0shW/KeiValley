import { tall } from '../core/home';
import {
  BufferAttribute, BufferGeometry, FramebufferTexture, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, type Object3D, type WebGLRenderer,
} from 'three';
import { clamp } from '../core/math';
import type { Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';

/** Just above the number plate, looking back and down. */
const AT = new Vector3(0, 0.6, TRUCK.bed.rear - 0.17), AIM = new Vector3(0, -0.12, -5.2);
/** How long it stays up once you stop reversing, in seconds, so that a shunt back and forth doesn't make it blink. */
const LINGER = 0.9;
/** Guide lines: metres behind the truck, and a colour for each stretch. */
const MARKS: [from: number, to: number, color: number][] = [[0.35, 1.1, 0xff5a43], [1.1, 2.4, 0xffc53d], [2.4, 4.6, 0x7fd46a]];
const WIDE = 0.76, THICK = 0.035, STEPS = 8;

/**
 * A reversing camera. The view behind is drawn into a corner of the canvas ahead of the main picture, copied off,
 * and laid back over the top in the shape of a pill. Going by way of the canvas means everything is drawn with the
 * shaders it already has, so there is no hitch the first time.
 */
export class RearView {
  readonly frame = document.createElement('div');
  /** 0 hidden to 1 shown. */
  private shown = 0;
  private wait = 0;
  /** Left out of the picture: too small to make out at this size, and there are thousands of them. */
  private skip: Object3D[] = [];
  private tick = 0;
  private camera = new PerspectiveCamera(58, 3.4, 0.06, 400);
  private picture: FramebufferTexture | null = null;
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private glass = new Scene();
  private pane: ShaderMaterial;
  private guide = new Scene();
  private lines: BufferGeometry[] = [];

  constructor(private truck: Truck, /** Sizes of points on screen, which go by the height of the picture. */ private scales: { value: number }[], private small: () => Object3D[]) {
    this.frame.id = 'rear'; this.frame.setAttribute('aria-hidden', 'true');
    document.body.append(this.frame);
    addEventListener('resize', () => this.measure());
    this.pane = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uSize: { value: new Vector2(1, 1) }, uShown: { value: 0 }, uDark: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // The other way round, as in a mirror
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uSize; uniform float uShown; uniform float uDark;
        void main() {
          vec2 p = (vUv - 0.5) * uSize; float r = uSize.y * 0.5, d = length(vec2(max(abs(p.x) - uSize.x * 0.5 + r, 0.0), p.y)) - r;
          vec3 c = texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb;
          c = mix(c, 1.0 - pow(1.0 - c, vec3(1.9)), uDark) * (1.0 - 0.32 * smoothstep(-r * 0.7, 0.0, d));
          gl_FragColor = vec4(c, uShown * (1.0 - smoothstep(-1.0, 0.5, d)));
        }`,
    });
    const pane = new Mesh(new PlaneGeometry(2, 2), this.pane); pane.frustumCulled = false; this.glass.add(pane);
    for (const [, , color] of MARKS) {
      // Two edges in short lengths, and a bar across at the far end
      const g = new BufferGeometry(), quads = STEPS * 2 + STEPS, idx: number[] = [];
      for (let i = 0; i < quads; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
      g.setAttribute('position', new BufferAttribute(new Float32Array(quads * 12), 3)); g.setIndex(idx); this.lines.push(g);
      const m = new Mesh(g, new MeshBasicMaterial({ color, side: 2, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
      m.frustumCulled = false; this.guide.add(m);
    }
  }

  get on() { return this.shown > 0; }

  /** Out of the way at once: something else has come up on screen. */
  hide() {
    if (!this.shown) return;
    this.shown = this.wait = 0; this.frame.style.opacity = '0';
    document.body.classList.remove('rearing');
  }

  update(dt: number, wanted: boolean, dark: number) {
    this.wait = wanted ? LINGER : this.wait - dt;
    const up = this.wait > 0, was = this.shown;
    this.shown = clamp(this.shown + (up ? dt / 0.18 : -dt / 0.25), 0, 1);
    this.pane.uniforms.uDark.value = clamp(dark * 1.2, 0, 1);
    if (this.shown === was) return;
    if (!was) { this.measure(); this.tick = 0; this.skip = this.small(); }
    this.pane.uniforms.uShown.value = this.shown;
    this.frame.style.opacity = String(this.shown);
    document.body.classList.toggle('rearing', up);
  }
  private measure() {
    const r = this.frame.getBoundingClientRect(), edge = this.frame.clientLeft;
    this.box = { x: r.left + edge, y: r.top + edge, w: r.width - edge * 2, h: r.height - edge * 2 };
    this.pane.uniforms.uSize.value.set(this.box.w, this.box.h);
    document.body.style.setProperty('--rear-end', `${Math.round(r.bottom)}px`);
  }

  /** Where the back wheels would take it from here, on the ground, in the truck's own space. */
  private bend() {
    const L = TRUCK.frontAxle - TRUCK.rearAxle, k = Math.tan(this.truck.steer) / L, start = TRUCK.bed.rear;
    const on = (side: number, back: number, out: number[], n: number) => {
      const s = back + TRUCK.rearAxle - start, a = s * k; // from the axle, round the middle of the turn
      out[n] = Math.abs(k) < 1e-3 ? side : 1 / k - (1 / k - side) * Math.cos(a);
      out[n + 1] = 0.03; out[n + 2] = TRUCK.rearAxle - (Math.abs(k) < 1e-3 ? s : (1 / k - side) * Math.sin(a));
    };
    MARKS.forEach(([from, to], m) => {
      const at = this.lines[m].attributes.position as BufferAttribute, p = at.array as unknown as number[]; let n = 0;
      const quad = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => { for (const [side, back] of [a, b, c, d]) { on(side, back, p, n); n += 3; } };
      for (const e of [-1, 1]) for (let i = 0; i < STEPS; i++) { const b0 = from + ((to - from) * i) / STEPS, b1 = from + ((to - from) * (i + 1)) / STEPS; quad([e * WIDE - THICK, b0], [e * WIDE + THICK, b0], [e * WIDE - THICK, b1], [e * WIDE + THICK, b1]); }
      for (let i = 0; i < STEPS; i++) { const s0 = -WIDE + (WIDE * 2 * i) / STEPS, s1 = s0 + (WIDE * 2) / STEPS; quad([s0, to - THICK * 2], [s1, to - THICK * 2], [s0, to + THICK], [s1, to + THICK]); }
      at.needsUpdate = true;
    });
  }

  /** Ahead of the main picture. Every other frame is plenty at this size. */
  before(r: WebGLRenderer, scene: Scene) {
    if (!this.shown || this.tick++ % 2) return;
    const { w, h } = this.box, ratio = r.getPixelRatio(), W = Math.floor(w * ratio), H = Math.floor(h * ratio), body = this.truck.model.group, cam = this.camera;
    if (W < 2 || H < 2) return;
    if (this.picture?.image.width !== W || this.picture.image.height !== H) {
      this.picture?.dispose();
      this.picture = new FramebufferTexture(W, H); this.picture.minFilter = this.picture.magFilter = LinearFilter;
      this.pane.uniforms.uMap.value = this.picture;
    }
    cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.copy(AT).applyQuaternion(body.quaternion).add(body.position);
    cam.up.set(0, 1, 0).applyQuaternion(body.quaternion);
    cam.lookAt(AIM.clone().applyQuaternion(body.quaternion).add(body.position)); cam.updateMatrixWorld();
    this.bend(); this.guide.position.copy(body.position); this.guide.quaternion.copy(body.quaternion);
    const sizes = this.scales.map((s) => s.value), full = r.domElement.height, { autoUpdate } = r.shadowMap;
    this.scales.forEach((s) => (s.value *= H / full));
    const left = this.skip.filter((o) => o.visible); for (const o of left) o.visible = false;
    // Shadows and places are those of the picture before: nobody could tell, and it halves the work
    r.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false;
    r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true);
    r.render(scene, cam);
    r.autoClear = false; r.render(this.guide, cam); r.autoClear = true;
    r.copyFramebufferToTexture(this.picture);
    for (const o of left) o.visible = true;
    r.setScissorTest(false); r.setViewport(0, 0, innerWidth, tall());
    r.shadowMap.autoUpdate = autoUpdate; scene.matrixWorldAutoUpdate = true;
    this.scales.forEach((s, i) => (s.value = sizes[i]));
  }
  /** And over the top of it. */
  after(r: WebGLRenderer) {
    if (!this.shown || !this.picture) return;
    const { x, y, w, h } = this.box;
    r.autoClear = false; r.setViewport(x, tall() - y - h, w, h);
    r.render(this.glass, this.flat);
    r.setViewport(0, 0, innerWidth, tall()); r.autoClear = true;
  }
}
