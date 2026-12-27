import { InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { clamp, seeded, smoothstep } from '../core/math';
import { shared } from './materials';
import type { Terrain } from './Terrain';

const BANKS = 84;
/** Where mist collects, how widely, and how many banks of it: the paddies, the tea, the head of the bay, the pass. */
const HOLLOWS = [
  { x: 60, z: -1400, r: 230, n: 40 }, { x: 250, z: -1080, r: 120, n: 9 }, { x: -190, z: -1420, r: 100, n: 12 }, { x: 860, z: -1420, r: 170, n: 9 }, { x: 480, z: -2330, r: 200, n: 14 },
];

/** Long low banks of mist that lie in the valley at first light, and again when the rain stops. */
export class ValleyMist {
  readonly mesh: Mesh;
  private amount = { value: 0 };

  constructor(terrain: Terrain) {
    const g = new InstancedBufferGeometry(), r = seeded(808), at = new Float32Array(BANKS * 4), seed = new Float32Array(BANKS);
    let i = 0;
    for (const h of HOLLOWS) for (let k = 0; k < h.n; k++, i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * h.r, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d;
      at.set([x, Math.max(0, terrain.heightAt(x, z)), z, 34 + r() * 40], i * 4); seed[i] = r() * 50;
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 1));
    this.mesh = new Mesh(g, new ShaderMaterial({
      uniforms: { ...shared, uAmount: this.amount }, transparent: true, depthWrite: false, side: 2,
      vertexShader: `attribute vec4 aAt; attribute float aSeed; uniform float uTime; varying vec2 vQ; varying float vS, vA;
        void main() {
          vec3 p = aAt.xyz; p.xz += vec2(sin(uTime * 0.011 + aSeed), cos(uTime * 0.009 + aSeed * 1.7)) * 14.0;
          vec3 to = cameraPosition - p; float d = length(to.xz); vec2 side = vec2(-to.z, to.x) / max(d, 0.01);
          p.xz += side * position.x * aAt.w; p.y += position.y * aAt.w * 0.17 - 1.4;
          vQ = position.xy; vS = aSeed; vA = smoothstep(16.0, 60.0, d) * (1.0 - smoothstep(420.0, 620.0, d));
          gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `uniform vec3 uHorizon; uniform float uAmount, uTime; varying vec2 vQ; varying float vS, vA;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
        void main() {
          vec2 q = vec2(vQ.x * 2.2 + vS + uTime * 0.02, vQ.y * 1.6 + vS);
          float n = vn(q) * 0.6 + vn(q * 2.7) * 0.4, soft = (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.34, vQ.y) * (1.0 - smoothstep(0.3, 1.0, vQ.y));
          gl_FragColor = vec4(uHorizon * 1.08, clamp(soft * (0.35 + n) * uAmount * vA * 0.72, 0.0, 0.8));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 16; this.mesh.visible = false;
  }

  update(hour: number, wet: number, rain: number, wind: number, mist: number) {
    const dawn = smoothstep(3.6, 5, hour) * (1 - smoothstep(7.4, 9, hour)), after = wet * (1 - clamp(rain * 2.5, 0, 1));
    const want = clamp(Math.max(dawn * 0.85, after * 0.8, mist * 0.9) * (1 - clamp((wind - 1.2) * 0.8, 0, 0.8)), 0, 1);
    this.amount.value += (want - this.amount.value) * 0.01;
    this.mesh.visible = this.amount.value > 0.01;
  }
  /** Straight to how it should be, after sleeping or loading. */
  settle(hour: number, wet: number, rain: number, wind: number, mist: number) { for (let i = 0; i < 400; i++) this.update(hour, wet, rain, wind, mist); }
}
