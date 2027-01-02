import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, Vector2, type Vector3 } from 'three';
import { seeded } from '../core/math';
import { patch, shared, throughLeaves, unflippedNormals, WIND } from '../world/materials';
import { GROUND_GLSL, type Terrain } from '../world/Terrain';
import { canvasTexture } from '../world/textures';
import { grown } from './look';

const COUNT = 15000, PATCH = 92;

/** Four plants side by side: silver grass, fleabane, vetch, buttercups. */
const sheet = () => canvasTexture(1024, 512, (g, w, h) => {
  const r = seeded(991), q = w / 4; g.clearRect(0, 0, w, h); g.lineCap = 'round';
  const stem = (x0: number, x1: number, y1: number, t: number, c: string) => { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0, (h + y1) / 2, x1, y1); g.stroke(); };
  const blade = (x0: number, x1: number, y1: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x0 - 2, h); g.quadraticCurveTo(x0, (h + y1) / 2, x1, y1); g.quadraticCurveTo(x0 + 5, (h + y1) / 2, x0 + 3, h); g.fill(); };
  // Silver grass: a loose plume of fine threads off the top of a stem, hanging over to one side
  for (let s = 0; s < 4; s++) {
    const x = q * (0.3 + s * 0.11 + r() * 0.05), top = h * (0.2 + r() * 0.2), lean = 8 + r() * 26; stem(x, x + lean, top, 2.2, '#a8965f');
    for (let i = 0; i < 64; i++) {
      const k = i / 64, y = top - 74 + k * 92, sx = x + lean + (1 - k) * (1 - k) * 30 + (r() - 0.5) * 4, l = (12 + Math.sin(Math.min(1, k * 1.15) * 3.1) * 30) * (0.7 + r() * 0.5), side = r() < 0.72 ? 1 : -0.45, t = 176 + r() * 62;
      g.strokeStyle = `rgba(${t},${t * 0.93},${t * 0.8},${0.55 + r() * 0.4})`; g.lineWidth = 1 + r() * 1.1; g.beginPath(); g.moveTo(sx, y + 18); g.quadraticCurveTo(sx + l * 0.3 * side, y - 4, sx + l * side, y + 10 + l * 0.5); g.stroke();
    }
  }
  for (let i = 0; i < 9; i++) blade(q * (0.3 + r() * 0.36), q * (0.05 + r() * 0.9), h * (0.45 + r() * 0.35), `rgb(${150 + r() * 40},${142 + r() * 30},${86 + r() * 20})`);
  const plant = (n: number, flowers: number, head: (x: number, y: number, s: number) => void, green: string) => {
    for (let i = 0; i < flowers; i++) { const x = q * (n + 0.2 + r() * 0.6), y = h * (0.1 + r() * 0.42); stem(q * (n + 0.5) + (r() - 0.5) * 50, x, y, 2.2, green); head(x, y, 0.8 + r() * 0.5); }
    for (let i = 0; i < 12; i++) blade(q * (n + 0.32 + r() * 0.36), q * (n + 0.12 + r() * 0.76), h * (0.5 + r() * 0.3), green);
  };
  plant(1, 9, (x, y, s) => { g.strokeStyle = '#f4f0ec'; g.lineWidth = 1.6; for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 17 * s, y + Math.sin(a) * 9.5 * s); g.stroke(); } g.fillStyle = '#e0b83c'; g.beginPath(); g.ellipse(x, y - 1, 6.5 * s, 4.5 * s, 0, 0, 7); g.fill(); }, '#7f9450');
  plant(2, 8, (x, y, s) => { for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#8d6fb4' : '#b9a2d0'; g.beginPath(); g.ellipse(x + (i % 2 ? 5 : -5) * s, y + i * 6 * s, 6.5 * s, 3.4 * s, i % 2 ? 0.5 : -0.5, 0, 7); g.fill(); } }, '#6f8a48');
  plant(3, 9, (x, y, s) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.fillStyle = i % 2 ? '#e8c63a' : '#f2d655'; g.beginPath(); g.ellipse(x + Math.cos(a) * 6 * s, y + Math.sin(a) * 3.6 * s, 6.5 * s, 4.2 * s, a, 0, 7); g.fill(); } }, '#7f9a4c');
});

/** Taller things that stand up out of the grass, in drifts, and go with the wind. Follows the eye, one draw call. */
export class Meadow {
  readonly mesh: Mesh;
  private centre = { value: new Vector2() };
  constructor(terrain: Terrain) {
    const g = new InstancedBufferGeometry(), r = seeded(313), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let k = 0; k < 2; k++) { const c = k ? 0 : 0.5, s = k ? 0.5 : 0; for (let y = 0; y < 3; y++) for (const u of [-1, 1]) { pos.push(u * c, y / 2, u * s); uv.push(u * 0.5 + 0.5, y / 2); } const n = k * 6; idx.push(n, n + 1, n + 3, n, n + 3, n + 2, n + 2, n + 3, n + 5, n + 2, n + 5, n + 4); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); g.setIndex(idx);
    const seed = new Float32Array(COUNT * 4); for (let i = 0; i < COUNT; i++) seed.set([r() * PATCH, r() * PATCH, r(), r()], i * 4);
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = COUNT;
    const map = sheet(); map.anisotropy = 4;
    const m = patch(new MeshLambertMaterial({ map, alphaTest: 0.3, side: DoubleSide }), 'meadow', (s) => {
      Object.assign(s.uniforms, { uBreeze: shared.uBreeze, uGust: shared.uGust, uCentre: this.centre, uTruck: grown.uTruck, uPlumes: grown.uPlumes, uFlowers: grown.uFlowers, uRoom: grown.uRoom }, terrain.maps);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${WIND}\n${GROUND_GLSL}\nattribute vec4 aSeed; uniform vec2 uCentre; uniform mat4 uTruck; uniform float uPlumes, uFlowers, uRoom; varying vec3 vWash;
          float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.0), f.x), f.y); }`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec2 at = uCentre + mod(aSeed.xy - uCentre + ${PATCH / 2}.0, ${PATCH}.0) - ${PATCH / 2}.0; vec4 ground = texture2D(uNear, groundUv(at, uNearAt));
          float silver = gn(at * 0.05 + 30.0) * 0.6 + gn(at * 0.19 + 11.0) * 0.4, bed = gn(at * 0.09 + 50.0) * 0.55 + gn(at * 0.33 + 3.0) * 0.45, kind = 1.0 + floor(min(gn(at * 0.07 + 90.0) * 3.9 - 0.45, 2.99));
          kind = clamp(kind, 1.0, 3.0);
          float plume = step(aSeed.z, smoothstep(0.58 - uPlumes * 0.14, 0.74 - uPlumes * 0.1, silver) * uPlumes * 0.62), bloom = step(aSeed.z, smoothstep(0.42, 0.66, bed) * uFlowers * 0.85) * (1.0 - plume);
          if (uRoom > 0.0) plume *= step(uRoom, distance(at, cameraPosition.xz)); // somebody is taking a photograph
          if (plume > 0.5) kind = 0.0;
          vMapUv = vec2((vMapUv.x * 0.96 + 0.02 + kind) * 0.25, vMapUv.y);`)
        .replace('#include <begin_vertex>', `
          float edge = 1.0 - smoothstep(${PATCH * 0.38}, ${PATCH * 0.49}, distance(at, uCentre)), size = max(plume, bloom) * step(0.4, ground.g) * edge * (0.75 + aSeed.w * 0.55);
          float flat_ = 0.0; { vec3 beneath = (uTruck * vec4(at.x, ground.r, at.y, 1.0)).xyz; flat_ = step(abs(beneath.x), 0.86) * step(abs(beneath.z), 1.85) * step(abs(beneath.y), 1.3); } size *= 1.0 - flat_;
          float ca = cos(aSeed.w * 90.0), sa = sin(aSeed.w * 90.0), tall = plume > 0.5 ? 1.55 : 0.62; vec3 b = position * vec3(plume > 0.5 ? 0.9 : 0.46, tall, plume > 0.5 ? 0.9 : 0.46) * size;
          // Silver grass all leans with the wind; the rest stands how it likes
          vec3 transformed = vec3(b.x * ca - b.z * sa, b.y, b.x * sa + b.z * ca);
          transformed += windSway(vec3(at.x, 0.0, at.y), position.y * position.y * 0.3 * size * tall);
          transformed += vec3(at.x, ground.r - 0.04, at.y);
          vWash = vec3(mix(0.42, 1.08, position.y)) * (plume > 0.5 ? vec3(1.0) : vec3(0.95));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWash;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vWash;').replace('#include <normal_fragment_begin>', unflippedNormals);
      throughLeaves(s, '1.0', '1.0');
    });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  setDensity(k: number) { (this.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.round(COUNT * Math.min(1, k * 1.1)); }
  update(focus: Vector3) { this.centre.value.set(focus.x, focus.z); this.mesh.visible = grown.uPlumes.value + grown.uFlowers.value > 0; }
}
