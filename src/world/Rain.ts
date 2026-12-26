import { BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { seeded } from '../core/math';
import { QUAY } from './layout';
import { shared } from './materials';
import { HALF, type Terrain } from './Terrain';

const DROPS = 3600, SPLASHES = 900;

/** Rain around the camera: streaks that wrap in a box, and little rings where they land. Two draw calls. */
export class Rain {
  readonly group = new Group();
  private centre = { value: new Vector3() };
  /** No drops nearer than this: there's a roof overhead. */
  private clear = { value: 0 };
  set covered(on: boolean) { this.clear.value = on ? 1.1 : 0; }
  private density = 1;
  private meshes: [Mesh, number][] = [];

  constructor(terrain: Terrain) {
    const uniforms = { ...shared, uCentre: this.centre, uClear: this.clear, uData: { value: terrain.dataTexture } };
    const make = (count: number, vertexShader: string, fragmentShader: string) => {
      const g = new InstancedBufferGeometry(), r = seeded(count), seed = new Float32Array(count * 4).map(() => r());
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
      g.instanceCount = count;
      const m = new Mesh(g, new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: 2 }));
      m.frustumCulled = false;
      m.renderOrder = 18;
      this.group.add(m);
      this.meshes.push([m, count]);
    };
    const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    make(DROPS, `
      attribute vec4 aSeed; uniform vec3 uCentre; uniform float uTime; uniform float uRain; uniform float uGust; uniform float uClear; varying float vA; varying vec2 vQ;
      void main() {
        vec3 box = vec3(30.0, 17.0, 30.0), dir = normalize(vec3(0.05 + uGust * 0.09, -1.0, uGust * 0.05));
        vec3 p = aSeed.xyz * box + dir * (9.5 + aSeed.w * 3.0) * uTime;
        p = mod(p - uCentre + box * 0.5, box) - box * 0.5 + uCentre;
        vec3 toCam = cameraPosition - p; float dist = length(toCam);
        vec3 side = normalize(cross(dir, toCam));
        p += dir * position.y * (0.28 + uRain * 0.3) + side * position.x * (0.002 + dist * 0.00055);
        vA = step(aSeed.w, uRain * 0.95 + 0.02) * smoothstep(0.0, 0.1, uRain) * smoothstep(0.6 + uClear, 2.2 + uClear, dist) * (1.0 - smoothstep(10.0, 16.0, dist));
        vQ = position.xy;
        gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`, `
      varying float vA; varying vec2 vQ; uniform vec3 uHorizon;
      void main() { gl_FragColor = vec4(uHorizon * 1.5 + 0.02, vA * 0.62 * (1.0 - vQ.x * vQ.x) * sin(vQ.y * 3.14)); ${out} }`);
    make(SPLASHES, `
      attribute vec4 aSeed; uniform vec3 uCentre; uniform float uTime; uniform float uRain; uniform sampler2D uData; varying float vA; varying vec2 vQ; varying float vAge;
      float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main() {
        float t = uTime * 2.6 + aSeed.z * 17.0, k = mod(floor(t), 289.0); vAge = fract(t);
        vec2 at = vec2(h(aSeed.xy + k * 0.013), h(aSeed.yx + k * 0.017)) * 26.0;
        at = mod(at - uCentre.xz + 13.0, 26.0) - 13.0 + uCentre.xz;
        vec2 uv = ((at + ${HALF}.0) / 2.0 + 0.5) / ${HALF + 1}.0;
        float y = max(texture2D(uData, uv).r + 0.1, 0.1);
        if (at.x > ${QUAY.x0.toFixed(1)} && at.x < ${QUAY.x1.toFixed(1)} && at.y > ${QUAY.z0.toFixed(1)} && at.y < ${QUAY.z1.toFixed(1)}) y = ${(QUAY.y + 0.02).toFixed(3)};
        vQ = vec2(position.x, position.y * 2.0 - 1.0);
        vec2 q = vQ * (0.03 + vAge * 0.08);
        vA = step(aSeed.w, uRain) * (1.0 - vAge);
        gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(at.x + q.x, y, at.y + q.y, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`, `
      varying float vA; varying vec2 vQ; varying float vAge; uniform vec3 uHorizon;
      void main() { float d = length(vQ); gl_FragColor = vec4(uHorizon * 1.4 + 0.02, vA * 0.55 * smoothstep(0.45, 0.8, d) * (1.0 - smoothstep(0.82, 1.0, d))); ${out} }`);
  }

  setDetail(k: number) { this.density = k; for (const [m, n] of this.meshes) (m.geometry as InstancedBufferGeometry).instanceCount = Math.round(n * this.density); }

  update(eye: Vector3, look: Vector3) {
    this.group.visible = shared.uRain.value > 0.02;
    this.centre.value.copy(eye).addScaledVector(look, 9);
  }
}
