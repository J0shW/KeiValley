import { AdditiveBlending, BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial, Vector3 } from 'three';
import { seeded } from '../core/math';
import { shared } from './materials';

/** Things that drift about in the air around you: snow, petals, leaves and fireflies. Each is one draw call, and hidden when there are none. */
export class Flurry {
  readonly group = new Group();
  private centre = { value: new Vector3() };
  private floor = { value: 0 };
  private clear = { value: 0 };
  set covered(m: number) { this.clear.value = m; }
  /** How much of each, 0 to 1. */
  readonly amount = { snow: { value: 0 }, petals: { value: 0 }, leaves: { value: 0 }, motes: { value: 0 }, fireflies: { value: 0 } };
  private sets: { mesh: Mesh; count: number; much: { value: number } }[] = [];

  constructor() {
    const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    const make = (much: { value: number }, count: number, box: [number, number, number], body: string, fragment: string, glow = false) => {
      const g = new InstancedBufferGeometry(), r = seeded(count + 3);
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
      g.instanceCount = count;
      const m = new Mesh(g, new ShaderMaterial({
        uniforms: { ...shared, uCentre: this.centre, uClear: this.clear, uMuch: much, uFloor: this.floor }, transparent: true, depthWrite: false, side: 2, blending: glow ? AdditiveBlending : NormalBlending,
        vertexShader: `
          attribute vec4 aSeed; uniform vec3 uCentre, uLightDir; varying vec3 vRay; uniform float uTime, uBreeze, uGust, uClear, uMuch, uFloor; varying float vA; varying vec2 vQ; varying float vWho;
          void main() {
            vec3 box = vec3(${box.map((v) => v.toFixed(1)).join(', ')}), p = aSeed.xyz * box, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), at;
            float t = uTime, w = aSeed.w * 6.283; vQ = position.xy; vWho = fract(aSeed.w * 13.7);
            #define PLACE p = mod(p - uCentre + box * 0.5, box) - box * 0.5 + uCentre; float dist = length(cameraPosition - p); vA = step(fract(aSeed.x * 53.0) * 0.999, uMuch) * smoothstep(0.5 + uClear, 1.8 + uClear, dist) * (1.0 - smoothstep(box.x * 0.34, box.x * 0.5, dist));
            ${body}
            vRay = at - cameraPosition;
            gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: `varying float vA; varying vec2 vQ; varying float vWho; uniform vec3 uAir, uHorizon, uLightDir, uLightCol; varying vec3 vRay; uniform float uTime;\nvoid main() { ${fragment} ${out} }`,
      }));
      m.frustumCulled = false; m.renderOrder = 19; m.visible = false;
      this.group.add(m); this.sets.push({ mesh: m, count, much });
    };
    make(this.amount.snow, 4200, [24, 13, 24], `
      p += vec3(uBreeze * 0.9 * (0.6 + aSeed.w), -t * (0.9 + aSeed.w * 0.7), uBreeze * 0.35);
      p += vec3(sin(t * 0.9 + w), 0.0, cos(t * 0.7 + w * 2.0)) * 0.35;
      PLACE
      at = p + (right * position.x + up * position.y) * (0.014 + aSeed.w * 0.014 + dist * 0.0015);`,
    'float d = dot(vQ, vQ); if (d > 1.0) discard; gl_FragColor = vec4(uAir * 1.02 + 0.03, vA * (1.0 - d) * 0.95);');
    const tumble = (size: string, fall: string) => `
      p += vec3(uBreeze * 0.75 * (0.5 + aSeed.w), -t * ${fall}, uBreeze * 0.3);
      p += vec3(sin(t * 1.3 + w), sin(t * 2.1 + w) * 0.25, cos(t * 1.1 + w * 1.7)) * 0.42;
      PLACE
      float a = t * (1.6 + aSeed.w * 1.7) + w, b = t * (1.1 + aSeed.y) + w * 3.0;
      vec3 x = normalize(vec3(cos(a), sin(b) * 0.7, sin(a))), y = normalize(cross(x, vec3(sin(b), 0.6, cos(b))));
      at = p + (x * position.x + y * position.y * 0.62) * ${size};`;
    make(this.amount.petals, 5200, [36, 8, 36], tumble('(0.015 + aSeed.w * 0.009)', '(0.34 + aSeed.w * 0.3)'),
      'if (length(vQ * vec2(1.0, 1.0 + vQ.x * 0.35)) > 1.0 || (vQ.x > 0.72 && abs(vQ.y) < (vQ.x - 0.72) * 1.4)) discard; vec3 tone = mix(vec3(0.86, 0.50, 0.58), vec3(0.97, 0.80, 0.82), vWho); float b = max(dot(normalize(vRay), uLightDir), 0.0); gl_FragColor = vec4(tone * (uAir * 0.62 + uLightCol * (0.35 + 1.1 * b * b * b)), vA);');
    make(this.amount.leaves, 620, [32, 11, 32], tumble('(0.034 + aSeed.w * 0.02)', '(0.62 + aSeed.w * 0.4)'),
      'if (abs(vQ.y) > (1.0 - vQ.x * vQ.x) * 0.95) discard; vec3 c = vWho < 0.35 ? vec3(0.62, 0.35, 0.05) : vWho < 0.7 ? vec3(0.52, 0.13, 0.035) : vec3(0.42, 0.2, 0.05); float b = max(dot(normalize(vRay), uLightDir), 0.0); gl_FragColor = vec4(c * (uAir * 0.55 + uLightCol * (0.5 + 1.3 * b * b * b)) * (0.85 + 0.3 * step(0.0, vQ.y)), vA);');
    make(this.amount.motes, 900, [22, 7, 22], `
      p += vec3(uBreeze * 0.22 * (0.4 + aSeed.w), sin(t * 0.3 + w) * 0.5, uBreeze * 0.12) + vec3(sin(t * 0.5 + w), 0.0, cos(t * 0.41 + w)) * 0.4;
      PLACE
      at = p + (right * position.x + up * position.y) * (0.008 + aSeed.w * aSeed.w * 0.012 + dist * 0.0006);`,
    'float d = length(vQ), b = max(dot(normalize(vRay), uLightDir), 0.0); gl_FragColor = vec4(uLightCol * (0.1 + 3.2 * pow(b, 6.0)) * smoothstep(1.0, 0.2, d), vA * step(d, 1.0) * 0.6);', true);
    make(this.amount.fireflies, 260, [34, 3.2, 34], `
      p += vec3(sin(t * 0.31 + w) * 1.6, sin(t * 0.53 + w * 2.0) * 0.5, cos(t * 0.27 + w * 3.0) * 1.6);
      p.xz = mod(p.xz - uCentre.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + uCentre.xz; p.y = uFloor + 0.5 + aSeed.y * 1.6 + sin(t * 0.53 + w * 2.0) * 0.4;
      float dist = length(cameraPosition - p); vA = step(aSeed.x, uMuch) * smoothstep(1.0, 2.5, dist) * (1.0 - smoothstep(12.0, 17.0, dist)) * pow(max(0.0, sin(t * 1.15 + w)), 2.0);
      at = p + (right * position.x + up * position.y) * (0.07 + dist * 0.008);`,
    'float d = length(vQ); gl_FragColor = vec4(vec3(0.62, 1.0, 0.22) * (exp(-d * d * 22.0) * 3.4 + exp(-d * d * 4.5) * 0.35 * (1.0 - d)), vA * step(d, 1.0));', true);
  }
  setDetail(k: number) { for (const { mesh, count } of this.sets) (mesh.geometry as InstancedBufferGeometry).instanceCount = Math.round(count * k); }
  update(eye: Vector3, look: Vector3, ground: number) {
    this.floor.value = ground;
    for (const { mesh, much } of this.sets) mesh.visible = much.value > 0.01;
    this.centre.value.copy(eye).addScaledVector(look, 8);
  }
}
