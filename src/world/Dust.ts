import { shared } from './materials';
import { BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three';

const MAX = 260;

/** Pooled soft puffs: gravel dust, tyre smoke, exhaust, spray. */
export class Dust {
  readonly points: Points;
  private pos = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private data = new Float32Array(MAX * 2); // size, alpha
  private life = new Float32Array(MAX);
  private span = new Float32Array(MAX).fill(1);
  private size = new Float32Array(MAX);
  private strength = new Float32Array(MAX);
  private fall = new Float32Array(MAX);
  private next = 0;
  private c = new Color();

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new BufferAttribute(this.col, 3));
    g.setAttribute('data', new BufferAttribute(this.data, 2));
    this.points = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: NormalBlending,
      uniforms: { uScale: { value: 600 }, uAir: shared.uAir },
      vertexShader: `attribute vec3 tint; attribute vec2 data; varying vec3 vTint; varying float vA; uniform float uScale;
        void main() { vTint = tint; vA = data.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = data.x * uScale / max(0.3, -p.z); }`,
      fragmentShader: `uniform vec3 uAir; varying vec3 vTint; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTint * uAir, vA * smoothstep(1.0, 0.15, d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
  }

  /** `fall` pulls it down again, for things that are heavier than smoke. */
  emit(at: Vector3, v: Vector3, color: string, size: number, alpha: number, life: number, fall = 0) {
    const i = this.next = (this.next + 1) % MAX;
    const j = () => Math.random() - 0.5;
    this.pos.set([at.x + j() * 0.15, at.y + 0.05, at.z + j() * 0.15], i * 3);
    this.vel.set([v.x + j() * 0.7, v.y + Math.random() * 0.4, v.z + j() * 0.7], i * 3);
    this.c.set(color).toArray(this.col, i * 3);
    this.fall[i] = fall;
    this.size[i] = size * (0.7 + Math.random() * 0.6);
    this.strength[i] = alpha; this.life[i] = this.span[i] = life * (0.7 + Math.random() * 0.6);
  }

  get scale() { return (this.points.material as ShaderMaterial).uniforms.uScale; }
  update(dt: number, viewportHeight: number) {
    for (let i = 0; i < MAX; i++) {
      this.life[i] = Math.max(0, this.life[i] - dt);
      const k = this.life[i] / this.span[i];
      this.vel[i * 3 + 1] -= this.fall[i] * dt;
      for (let a = 0; a < 3; a++) { this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt; this.vel[i * 3 + a] *= 1 - 1.6 * dt; }
      this.data[i * 2] = this.size[i] * (this.fall[i] ? 1 : 0.5 + (1 - k) * 1.5);
      this.data[i * 2 + 1] = this.strength[i] * k * Math.min(1, (1 - k) * 6);
    }
    for (const n of ['position', 'tint', 'data']) this.points.geometry.attributes[n].needsUpdate = true;
    (this.points.material as ShaderMaterial).uniforms.uScale.value = viewportHeight;
  }
}
