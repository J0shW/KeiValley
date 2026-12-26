import { BufferAttribute, BufferGeometry, Color, InstancedMesh, MeshStandardMaterial, Vector3, type Material, type Mesh, type Object3D, type WebGLProgramParametersWithUniforms } from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { ball, blend, sculpt, type V3 } from '../../src/player/sculpt';
import { NOISE } from './cloth';

/**
 * What the island might look like if it were remade to match its people. Done by dressing the
 * game's materials and swapping its leaf cards for solid shapes, all while the page is running:
 * a sketch of the direction, not the finished art.
 */
export type Look = 'none' | 'soft' | 'carve';
const uSoft = { value: 0 }, uCarve = { value: 0 };

const WALLS = /* glsl */ `
  { // Soft: grime washed off, colour lifted, a nap like felt
    vec3 felt = diffuseColor.rgb; float g = dot(felt, vec3(.3, .59, .11));
    felt = max(vec3(0.), mix(vec3(g), felt, 1.38)) * 1.12 + .018; felt *= .90 + .10 * b.r + .10 * c.a;
    col = mix(col, felt, uSoft * .94); rough = mix(rough, .92, uSoft * .8); lift = mix(lift, c.a * .0012, uSoft);
    // Carved: flat pigment over cypress, scalloped by the blade, gone from the edges
    vec2 t = at * vec2(5.2, 2.1); t.x += floor(t.y) * .37 + a.r * .8; t.y += floor(t.x) * .21; vec2 q = fract(t) - .5; float bowl = 1. - smoothstep(.0, .5, length(q)), fibre = texture2D(uNoise, vec2(vGrain.x * 4.1, vGrain.y * .17)).g;
    vec3 bare = mix(vec3(.40, .215, .095), vec3(.56, .335, .165), fibre), pig = diffuseColor.rgb; float gp = dot(pig, vec3(.3, .59, .11));
    pig = max(vec3(0.), mix(vec3(gp), pig, 1.22)) * (.84 + .18 * b.r + .10 * fibre + .10 * bowl);
    float gone = smoothstep(.42, .58, edge * .95 + (b.g - .5) * .5 + (c.g - .5) * .3), chip = smoothstep(.70, .725, b.r * .45 + a.g * .30 + c.g * .25);
    vec3 cut = mix(pig, bare * (.8 + .3 * c.g), max(gone, chip) * .92);
    col = mix(col, cut, uCarve); rough = mix(rough, .74, uCarve); lift = mix(lift, bowl * .010 + fibre * .0010 - max(gone, chip) * .0012, uCarve);
  }`;
const TURF = /* glsl */ `
  {
    vec3 base = vColor.rgb; float g = dot(base, vec3(.3, .59, .11));
    vec3 felt = max(vec3(0.), mix(vec3(g), base, 1.3)) * (.86 + .18 * broad) * (.90 + .14 * e2.a) * mix(1.0, 1.12, soil) / max(base, vec3(.01));
    diffuseColor.rgb = mix(diffuseColor.rgb, felt, uSoft * .9); gLift = mix(gLift, e2.a * .006 * near, uSoft);
    vec2 t = mat2(.94, -.34, .34, .94) * vGround.xz * vec2(1.7, .72); t.x += floor(t.y) * .43; vec2 q = fract(t) - .5; q += (vec2(gHash(floor(t)), gHash(floor(t) + 7.)) - .5) * .1;
    float bowl = 1. - smoothstep(.06, .44, length(q)), tone = gHash(floor(t) + 3.);
    vec3 pig = max(vec3(0.), mix(vec3(g), base, 1.16)) * (.76 + .16 * broad + .12 * tone + .08 * bowl), bare = vec3(.46, .27, .13) * (.75 + .4 * e1.g);
    float ridge = smoothstep(.16, .02, bowl) * smoothstep(.50, .66, e3.r * .5 + e1.r * .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(pig, bare, ridge * .75) / max(base, vec3(.01)), uCarve); gLift = mix(gLift, (bowl * .034 + e2.g * .002) * near, uCarve);
  }
  diffuseColor.rgb *= 1.0 - uWet * 0.36;`;

type Patch = (s: WebGLProgramParametersWithUniforms) => void;
const dressed = new Set<Material>();
function dress(m: Material) {
  if (dressed.has(m)) return; dressed.add(m);
  const key = m.customProgramCacheKey?.call(m) ?? '', was = m.onBeforeCompile as unknown as Patch, kind = key.startsWith('aged-') ? 'wall' : key === 'terrain' ? 'turf' : key === 'grass' ? 'grass' : '';
  if (!kind) return;
  m.customProgramCacheKey = () => `${key}+study`;
  m.onBeforeCompile = ((s: WebGLProgramParametersWithUniforms) => {
    was.call(m, s); s.uniforms.uSoft = uSoft; s.uniforms.uCarve = uCarve;
    const put = (from: string, to: string, where: 'vertexShader' | 'fragmentShader' = 'fragmentShader') => { if (!s[where].includes(from)) console.error(`study: ${key} has changed, nothing to dress`); s[where] = s[where].replace(from, to); };
    if (kind === 'grass') {
      s.vertexShader = `uniform float uSoft, uCarve;\n${s.vertexShader}`;
      put('vec3(1.35, 1.0, 1.35)', 'mix(vec3(1.35, 1.0, 1.35), vec3(vec2(mix(3.0, 1.0, aTip)), mix(.72, .92, uCarve)).xzy, max(uSoft, uCarve)) * step(aSeed.w, 1. - uCarve * .45 - uSoft * .3)', 'vertexShader');
      put('vGrass = mix(vGrass, vGrass * vec3(1.45', 'vGrass = mix(vGrass, tint * vec3(1.7, 1.75, .8) * mix(.7, 1.0, aTip), max(uSoft, uCarve * .8)); vGrass = mix(vGrass, vGrass * vec3(1.45', 'vertexShader');
    } else {
      s.fragmentShader = `uniform float uSoft, uCarve;\n${s.fragmentShader}`;
      if (kind === 'wall') put('col *= 1.0 - uWet * (0.2', `${WALLS}\ncol *= 1.0 - uWet * (0.2`); else put('diffuseColor.rgb *= 1.0 - uWet * 0.36;', TURF);
    }
  }) as never;
  m.needsUpdate = true;
}

/** Middle and half-width of each clump in a set of leaf cards. */
function clumps(g: BufferGeometry, n: number) {
  const p = g.attributes.position, cards: { c: Vector3; s: number }[] = [];
  for (let i = 0; i < p.count; i += 4) { const v = [0, 1, 2, 3].map((k) => new Vector3().fromBufferAttribute(p, i + k)); cards.push({ c: v[0].clone().add(v[1]).add(v[2]).add(v[3]).multiplyScalar(0.25), s: v[0].distanceTo(v[2]) * 0.5 }); }
  g.computeBoundingBox(); const b = g.boundingBox!, tall = (b.max.y - b.min.y) / (b.max.x - b.min.x) > 1.5, far = (a: Vector3, q: Vector3) => (tall ? Math.abs(a.y - q.y) : a.distanceTo(q));
  const mid = [cards[0].c.clone()]; while (mid.length < n) mid.push(cards.reduce((x, c) => (Math.min(...mid.map((m) => far(c.c, m))) > Math.min(...mid.map((m) => far(x.c, m))) ? c : x)).c.clone());
  let lots: (typeof cards)[] = [];
  for (let k = 0; k < 9; k++) { lots = mid.map(() => []); for (const c of cards) lots[mid.reduce((x, m, i) => (far(c.c, m) < far(c.c, mid[x]) ? i : x), 0)].push(c); lots.forEach((l, i) => { if (l.length) mid[i].set(0, 0, 0).add(l.reduce((s, c) => s.add(c.c), new Vector3())).multiplyScalar(1 / l.length); }); }
  return { tall, lots: lots.filter((l) => l.length).map((l) => { const c = l.reduce((s, q) => s.add(q.c), new Vector3()).multiplyScalar(1 / l.length), size = l.reduce((s, q) => s + q.s, 0) / l.length, wide = Math.sqrt(l.reduce((s, q) => s + (q.c.x - c.x) ** 2 + (q.c.z - c.z) ** 2, 0) / l.length), high = Math.sqrt(l.reduce((s, q) => s + (q.c.y - c.y) ** 2, 0) / l.length); return { c, w: wide * 1.12 + size * 0.36, h: high * 1.3 + size * 0.34 }; }) };
}
const shadeBy = (g: BufferGeometry) => { g.computeBoundingBox(); const b = g.boundingBox!, p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.fill(0.6 + 0.4 * ((p.getY(i) - b.min.y) / (b.max.y - b.min.y)), i * 3, i * 3 + 3); g.setAttribute('color', new BufferAttribute(a, 3)); return g; };

function puff(from: BufferGeometry, n: number) {
  const { lots } = clumps(from, n), f = blend(0.12 + lots[0].w * 0.3, ...lots.map((l) => ball(l.c.toArray() as V3, [l.w, l.h, l.w]))), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const l of lots) for (let a = 0; a < 3; a++) { const r = (a === 1 ? l.h : l.w) * 1.25; lo[a] = Math.min(lo[a], l.c.getComponent(a) - r); hi[a] = Math.max(hi[a], l.c.getComponent(a) + r); }
  const s = sculpt(f, lo as unknown as V3, hi as unknown as V3, Math.max(hi[0] - lo[0], (hi[1] - lo[1]) * 0.6) / 10), g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(s.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(s.nor), 3)); g.setIndex(s.idx); return shadeBy(g);
}
function block(from: BufferGeometry, n: number, seed: number) {
  const { lots, tall } = clumps(from, n), pos: number[] = [], nor: number[] = [], cut: number[] = [], rnd = (i: number) => { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5; return s - Math.floor(s); };
  lots.forEach((l, q) => {
    const m = tall ? 7 : 15, pts: Vector3[] = [];
    if (tall) for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + q * 0.7, r = l.w * (0.95 + rnd(i + q * 9) * 0.22); pts.push(new Vector3(l.c.x + Math.cos(a) * r, l.c.y - l.h * (0.8 + rnd(i + q) * 0.25), l.c.z + Math.sin(a) * r), new Vector3(l.c.x + Math.cos(a + 0.4) * r * 0.34, l.c.y + l.h * 1.25, l.c.z + Math.sin(a + 0.4) * r * 0.34)); }
    else for (let i = 0; i < m; i++) { const y = 1 - (2 * (i + 0.5)) / m, a = i * 2.39996 + q + rnd(i + q * 17) * 0.7, k = Math.sqrt(1 - y * y), r = 1 + rnd(i * 3 + q) * 0.2; pts.push(new Vector3(l.c.x + Math.cos(a) * k * l.w * r, l.c.y + y * l.h * r, l.c.z + Math.sin(a) * k * l.w * r)); }
    for (const f of new ConvexHull().setFromPoints(pts).faces) {
      const v = [f.edge.tail()!.point, f.edge.head().point, f.edge.next.head().point], area = new Vector3().subVectors(v[1], v[0]).cross(new Vector3().subVectors(v[2], v[0])).length();
      for (let i = 0; i < 3; i++) { pos.push(v[i].x, v[i].y, v[i].z); nor.push(f.normal.x, f.normal.y, f.normal.z); for (let k = 0; k < 3; k++) cut.push(k === i ? area / v[(i + 1) % 3].distanceTo(v[(i + 2) % 3]) : 0); }
    }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aCut', new BufferAttribute(new Float32Array(cut), 3)); return shadeBy(g);
}
/** Clipped felt, or painted cypress with the paint gone from the ridges. */
function solid(look: Look) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.5 }), cut = look === 'carve';
  m.customProgramCacheKey = () => `study-${look}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${cut ? 'attribute vec3 aCut; varying vec3 vCut;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt = position + instanceMatrix[3].xyz * .37; ${cut ? 'vCut = aCut * length(instanceMatrix[0].xyz);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${cut ? 'varying vec3 vCut;' : ''} float gH = 0.;`).replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${NOISE}`)
      .replace('#include <color_fragment>', cut ? `#include <color_fragment>
        { float px = length(fwidth(vAt)) + 1e-5, d = min(vCut.x, min(vCut.y, vCut.z)), n = nN(vAt * 2.6), m = nN(vAt * 11.), f = nN(vAt * vec3(24., 1.8, 24.)), away = smoothstep(.004, .05, px);
          float w = .012 + .05 * smoothstep(.40, .80, n * .6 + m * .4), keep = mix(clamp((d - w) / px + .5, 0., 1.), 1., away * .55);
          vec3 q = vAt * vec3(3.6, 1.7, 3.6); float bowl = nN(q);
          diffuseColor.rgb *= 1.2 * (.80 + .22 * n + .16 * f); diffuseColor.rgb = mix(vec3(.50, .29, .135) * (.7 + .5 * f), diffuseColor.rgb, keep); gH = (bowl * .05 + f * .004) * (1. - away); }`
        : `#include <color_fragment>
        { float far = 1. - smoothstep(.004, .03, length(fwidth(vAt))), n = nN(vAt * 60.), g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = max(vec3(0.), mix(vec3(g), diffuseColor.rgb, 1.15)) * 1.38 * (.86 + .18 * nN(vAt * 1.6) + .16 * (n - .5) * far); gH = (n * .010 + nN(vAt * 7.) * .03) * far; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumped(normal, gH);');
  };
  return m;
}

export class Match {
  private cards: { mesh: InstancedMesh; near: BufferGeometry }[] = [];
  private made: Partial<Record<Look, InstancedMesh[]>> = {};
  look: Look = 'none';
  constructor(private island: Object3D) {
    island.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      for (const k of Array.isArray(m.material) ? m.material : [m.material]) dress(k);
      const i = o as InstancedMesh, map = (i.material as MeshStandardMaterial).map;
      if (i.isInstancedMesh && map && (i.material as Material).alphaTest > 0) this.cards.push({ mesh: i, near: i.geometry });
    });
  }
  set(look: Look) {
    if (look === this.look) return; this.look = look;
    uSoft.value = look === 'soft' ? 1 : 0; uCarve.value = look === 'carve' ? 1 : 0;
    if (look !== 'none' && !this.made[look]) {
      const shapes = new Map<BufferGeometry, BufferGeometry>(), mat = solid(look);
      this.made[look] = this.cards.map(({ mesh, near }, i) => {
        let g = shapes.get(near);
        if (!g) { const n = near.attributes.position.count / 4, k = n > 200 ? 6 : n > 110 ? 5 : n > 80 ? 5 : n > 20 ? 1 : n > 12 ? 4 : 1; near.computeBoundingBox(); const big = near.boundingBox!.max.y > 2.6, c = !big ? (n > 60 ? 7 : 1) : k; shapes.set(near, (g = look === 'soft' ? puff(near, c) : block(near, c, i + 3))); }
        const s = new InstancedMesh(g, mat, mesh.count); s.instanceMatrix = mesh.instanceMatrix; s.instanceColor = mesh.instanceColor; s.castShadow = s.receiveShadow = true; s.computeBoundingSphere(); mesh.parent!.add(s); return s;
      });
    }
    // Leaf cards move to a layer nobody looks at, since the island keeps switching them on itself
    for (const { mesh } of this.cards) mesh.layers.set(look === 'none' ? 0 : 5);
    for (const [k, l] of Object.entries(this.made)) for (const m of l!) m.visible = k === look;
  }
}
export { Color };
