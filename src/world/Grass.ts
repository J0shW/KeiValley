import {
  BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, Vector2, type Vector3,
} from 'three';
import { seeded } from '../core/math';
import { patch, shared, throughLeaves, unflippedNormals, WIND } from './materials';
import { grown } from '../look/look';
import { SNOW_GLSL, withYear } from './Season';
import { GROUND_GLSL, type Terrain } from './Terrain';

const COUNT = 90000;
const PATCH = 76;
/** How many people the grass makes way for. */
const WALKERS = 6;

/**
 * A square patch of tufts that follows the camera. Each tuft wraps around the patch in the
 * vertex shader and looks up its height, colour and density from the terrain textures,
 * so the whole island is grassy for a single draw call.
 */
export class Grass {
  readonly mesh: Mesh;
  private centre = { value: new Vector2() };
  private feet = { value: Array.from({ length: WALKERS }, () => new Vector2(1e4, 1e4)) };

  private density = 1;
  private seen = new Vector2(1e6, 1e6);
  private age = 0;

  constructor(private terrain: Terrain) {
    const r = seeded(77);
    const g = new InstancedBufferGeometry();
    const pos: number[] = [], nor: number[] = [], tip: number[] = [];
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + r(), lean = 0.06 + r() * 0.13, h = 0.13 + r() * 0.2, w = 0.007 + r() * 0.006;
      const ox = Math.cos(a) * 0.1 * r(), oz = Math.sin(a) * 0.1 * r();
      const px = Math.cos(a + 1.57) * w, pz = Math.sin(a + 1.57) * w;
      const lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
      const quad = [
        [ox - px, 0, oz - pz, 0], [ox + px, 0, oz + pz, 0], [ox + px * 0.7 + lx * 0.4, h * 0.6, oz + pz * 0.7 + lz * 0.4, 0.6],
        [ox - px, 0, oz - pz, 0], [ox + px * 0.7 + lx * 0.4, h * 0.6, oz + pz * 0.7 + lz * 0.4, 0.6], [ox - px * 0.7 + lx * 0.4, h * 0.6, oz - pz * 0.7 + lz * 0.4, 0.6],
        [ox - px * 0.7 + lx * 0.4, h * 0.6, oz - pz * 0.7 + lz * 0.4, 0.6], [ox + px * 0.7 + lx * 0.4, h * 0.6, oz + pz * 0.7 + lz * 0.4, 0.6], [ox + lx, h, oz + lz, 1],
      ];
      for (const v of quad) { pos.push(v[0], v[1], v[2]); tip.push(v[3]); nor.push(0, 1, 0); }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setAttribute('aTip', new BufferAttribute(new Float32Array(tip), 1));
    const seed = new Float32Array(COUNT * 4);
    // Hardiest tufts first, so where nothing grows thickly the rest needn't be drawn
    for (let i = 0; i < COUNT; i++) seed.set([r() * PATCH, r() * PATCH, i / COUNT, r()], i * 4);
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    g.instanceCount = COUNT;

    const m = patch(new MeshLambertMaterial({ side: DoubleSide }), 'grass', (s) => {
      Object.assign(s.uniforms, { uBreeze: shared.uBreeze, uGust: shared.uGust });
      withYear(s.uniforms);
      s.uniforms.uCentre = this.centre; s.uniforms.uTall = grown.uTall; s.uniforms.uTruck = grown.uTruck; s.uniforms.uGrassTint = grown.uGrassTint; s.uniforms.uWrap = grown.uWrap;
      s.uniforms.uFeet = this.feet;
      Object.assign(s.uniforms, terrain.maps);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          ${WIND}
          attribute float aTip; attribute vec4 aSeed;
          uniform vec2 uCentre; uniform vec2 uFeet[${WALKERS}];
          ${GROUND_GLSL}
          ${SNOW_GLSL} uniform float uFresh, uStraw;
          uniform mat4 uTruck; uniform float uTall, uWrap; uniform vec3 uGrassTint; varying vec3 vGrass;
          float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.0), f.x), f.y); }`)
        .replace('#include <begin_vertex>', `
          vec2 at = uCentre + mod(aSeed.xy - uCentre + ${PATCH / 2}.0, ${PATCH}.0) - ${PATCH / 2}.0;
          vec2 guv = groundUv(at, uNearAt);
          vec4 ground = texture2D(uNear, guv);
          float edge = 1.0 - smoothstep(${PATCH * 0.36}, ${PATCH * 0.49}, distance(at, uCentre));
          float grow = step(aSeed.z * 0.95 + 0.04, ground.g) * edge * (0.65 + aSeed.w * 0.75);
          float deep = snowAt(ground.r);
          // Left alone it grows in drifts: knee high here, cropped there
          float drift = smoothstep(0.3, 0.72, gn(at * 0.11) * 0.62 + gn(at * 0.43 + 7.0) * 0.38) * smoothstep(0.35, 0.95, ground.g);
          float taller = 1.0 + uTall * (0.25 + drift * 1.75) * (0.55 + aSeed.w * 0.7);
          grow *= mix(1.0, 0.5 + 0.5 * smoothstep(0.15, 0.7, ground.g), step(0.001, uTall)); grow *= (1.0 - deep * 0.45 * step(aSeed.w, 0.8)) * (1.0 - deep * 0.5 * step(aSeed.z, 0.7)) * (1.0 - uStraw * 0.12);
          float flat_ = 0.0; { vec3 beneath = (uTruck * vec4(at.x, ground.r, at.y, 1.0)).xyz; flat_ = step(abs(beneath.x), 0.86) * step(abs(beneath.z), 1.85) * step(abs(beneath.y), 1.3); } grow *= 1.0 - 0.85 * flat_;
          // Trodden down and pushed aside around people's feet
          vec2 aside = vec2(0.0);
          for (int i = 0; i < ${WALKERS}; i++) {
            vec2 off = at - uFeet[i]; float d = length(off), press = 1.0 - smoothstep(0.22, 0.62, d);
            grow *= 1.0 - 0.86 * press; aside += off / max(d, 0.05) * press;
          }
          float ca = cos(aSeed.z * 40.0), sa = sin(aSeed.z * 40.0);
          vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * vec3(mix(1.35, 1.25, min(uTall, 1.0)), taller, mix(1.35, 1.25, min(uTall, 1.0))) * grow;
          transformed += windSway(vec3(at.x, 0.0, at.y), aTip * aTip * 0.16 * grow * taller);
          transformed.xz += aside * aTip * 0.14 * step(0.001, grow);
          transformed += vec3(at.x, ground.r - 0.03, at.y);
          vec3 tint = mix(texture2D(uTint, guv).rgb, vec3(0.17, 0.23, 0.07), 0.3);
          vGrass = tint * mix(0.52, 1.42, aTip) * (0.88 + 0.24 * aSeed.w);
          vGrass = mix(vGrass, vGrass * vec3(1.45, 1.18, 0.75), aTip * step(0.68, aSeed.w) * 0.8);
          vGrass = mix(vGrass, vGrass * vec3(1.05, 1.28, 0.62), uFresh * 0.6);
          vGrass *= mix(vec3(1.0), uGrassTint * 1.25, step(0.001, uTall)); vGrass *= mix(1.0, mix(0.55, 1.3, aTip), step(0.001, uTall) * drift);
          vGrass = mix(vGrass, dot(vGrass, vec3(0.3, 0.6, 0.1)) * vec3(1.75, 1.25, 0.62), clamp(uStraw * (0.55 + aSeed.w * 0.6), 0.0, 0.95));
          vGrass = mix(vGrass, vec3(0.80, 0.84, 0.90), deep * smoothstep(0.5, 1.0, aTip + aSeed.w * 0.3) * 0.75);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= vGrass;')
        .replace('#include <normal_fragment_begin>', unflippedNormals);
      throughLeaves(s, '1.0', '0.85');
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  /** Fraction of tufts to draw, for slower machines. */
  setDensity(k: number) { this.density = k; this.age = 99; }

  update(focus: Vector3) {
    const at = this.centre.value.set(focus.x, focus.z);
    if (++this.age < 20 && at.distanceTo(this.seen) < 4) return;
    this.age = 0; this.seen.copy(at);
    const most = Math.min(1, (this.terrain.lushest(at.x, at.y, PATCH / 2 + 6) - 0.03) / 0.95);
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.round(COUNT * Math.max(0, Math.min(most, this.density)));
    this.mesh.visible = most > 0;
  }

  /** Who is standing in it, nearest first. */
  tread(people: Vector3[]) { this.feet.value.forEach((f, i) => { const p = people[i]; if (p) f.set(p.x, p.z); else f.set(1e4, 1e4); }); }
}
