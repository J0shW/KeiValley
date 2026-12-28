import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, HalfFloatType, OrthographicCamera, Points, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget,
  type WebGLProgramParametersWithUniforms, type WebGLRenderer,
} from 'three';
import type { Lamp } from './Kit';

/** Metres covered by the plan of lamplight, and how finely. */
const SPAN = 420, SIZE = 512;
/** How far a lamp can throw light, how that falls off, and how strong a lamp of power 1 is. */
export const THROW = 26, FADE = 1.6, STRENGTH = 17;
export const LAMP_COLOR = '#ffc27a';

const plan = { uPools: { value: null as WebGLRenderTarget['texture'] | null }, uPlan: { value: new Vector4(0, 0, 1 / SPAN, 0) }, uPoolTint: { value: new Color(LAMP_COLOR).multiplyScalar(1 / Math.PI) } };

/** What a surface is lit by: lamps out in the open, or the ones that belong to a bridge or a tunnel and light nothing below or above it. */
export type Under = 'open' | 'deck' | 'both';

/** Let a surface be lit by every lamp in sight, not only the few that are real lights. `keep` can dim it, in GLSL. */
export function pooled(s: WebGLProgramParametersWithUniforms, under: Under, keep = '1.0') {
  Object.assign(s.uniforms, plan);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool; uniform vec4 uPlan;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvPool = ((modelMatrix * vec4(transformed, 1.0)).xz - uPlan.xy) * uPlan.z + 0.5;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool; uniform vec4 uPlan; uniform sampler2D uPools; uniform vec3 uPoolTint;')
    .replace('#include <opaque_fragment>', `if (uPlan.w > 0.0) {
        vec2 rim = abs(vPool - 0.5) * 2.0, lit = texture2D(uPools, vPool).rg * (1.0 - smoothstep(0.86, 0.98, max(rim.x, rim.y)));
        lit /= 1.0 + 0.22 * (lit.r + lit.g); // a street full of lamps is still night
        outgoingLight += diffuseColor.rgb * uPoolTint * ${under === 'both' ? '(lit.r + lit.g)' : under === 'deck' ? 'lit.g' : 'lit.r'} * (${keep});
      }
      #include <opaque_fragment>`);
}

/**
 * A plan of the lamplight round about, drawn from above and laid over the ground. A phone can only
 * afford a lamp or two of real light, so the rest are lit from this; whatever share of a lamp is
 * being cast for real is left out of it, and nothing changes as one hands over to the other.
 */
export class Pools {
  private target = new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, depthBuffer: false });
  private scene = new Scene();
  private camera = new OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 2000);
  private material = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { uOn: { value: 0 }, uFrom: { value: new Vector3() }, uCut: { value: 1 } },
    vertexShader: `attribute vec4 lamp; varying float vPower; varying float vUp; varying float vDeck; varying float vWide; uniform float uOn, uCut; uniform vec3 uFrom;
      void main() {
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        vPower = lamp.x * max(uOn, lamp.z) * ${STRENGTH.toFixed(1)} * smoothstep(uCut * 0.72, uCut, distance(position, uFrom));
        vUp = lamp.y; vDeck = lamp.w; vWide = ${(THROW * 0.72).toFixed(1)};
        gl_PointSize = 2.0 * vWide * ${(SIZE / SPAN).toFixed(4)};
        if (vPower < 0.01) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);
      }`,
    fragmentShader: `varying float vPower; varying float vUp; varying float vDeck; varying float vWide;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0 * vWide, d = sqrt(r * r + vUp * vUp), k = d / ${THROW.toFixed(1)}, w = max(0.0, 1.0 - k * k * k * k);
        float e = vPower * pow(d, -${FADE}) * w * w * vUp / d * (1.0 - smoothstep(vWide * 0.7, vWide, r));
        gl_FragColor = vec4(e * (1.0 - vDeck), e * vDeck, 0.0, 1.0);
      }`,
  });
  private points = new Points(new BufferGeometry(), this.material);
  private was = new Vector4(NaN);

  constructor() {
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this.camera.up.set(0, 0, 1); // so that the picture's v runs with z
    plan.uPools.value = this.target.texture;
  }

  /** The lamps there are now. The small ones over doors and in shop fronts count for less, being mostly for show. */
  gather(lamps: Lamp[]) {
    const g = new BufferGeometry(), of = new Float32Array(lamps.length * 4);
    lamps.forEach((l, i) => of.set([l.power * ((l.up ?? 3) < 2.7 && !l.deck ? 0.3 : 1), Math.max(0.9, l.up ?? 3), l.always ? 1 : 0, l.deck ? 1 : 0], i * 4));
    g.setAttribute('position', new BufferAttribute(new Float32Array(lamps.flatMap((l) => l.at.toArray())), 3));
    g.setAttribute('lamp', new BufferAttribute(of, 4));
    this.points.geometry.dispose(); this.points.geometry = g;
    this.was.x = NaN;
  }

  /** `from` is where the real lights are gathered, and `cut` how far off they give out. `ahead` is the middle of what's worth lighting. */
  paint(renderer: WebGLRenderer, ahead: Vector3, from: Vector3, cut: number, on: number) {
    // In whole texels, or the edges would crawl
    const texel = SPAN / SIZE, x = Math.round(ahead.x / texel) * texel, z = Math.round(ahead.z / texel) * texel, u = this.material.uniforms;
    const same = this.was.x === x && this.was.y === z && Math.abs(this.was.z - cut) < 0.05 && Math.abs(this.was.w - on) < 0.002 && from.distanceToSquared(u.uFrom.value) < 0.01;
    if (same) return;
    this.was.set(x, z, cut, on);
    plan.uPlan.value.set(x, z, 1 / SPAN, 1);
    u.uFrom.value.copy(from); u.uCut.value = cut; u.uOn.value = on;
    this.camera.position.set(x, -1000, z); // from underneath, or it would come out mirrored
    this.camera.lookAt(x, 0, z);
    const target = renderer.getRenderTarget(), color = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(target); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows;
  }
}
