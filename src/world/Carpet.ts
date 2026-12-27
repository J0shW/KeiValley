import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, type InstancedMesh, type Vector3 } from 'three';
import { patch, shared } from './materials';
import { SNOW_GLSL, withYear, year } from './Season';
import { GROUND_GLSL, type Terrain } from './Terrain';

const MOST = 220, REACH = 58, RINGS = 4, SPOKES = 14;

/** Trees that drop things, wherever they're planted: put them in here, and take them out again. */
export const shedding = new Map<InstancedMesh, 'leaf' | 'cherry'>();

/**
 * Petals in spring and leaves in autumn, lying under the trees they came from. One mesh follows the
 * eye and hugs the ground, so it costs a single draw call, and nothing at all out of season.
 */
export class Carpet {
  readonly mesh: Mesh;
  private spots = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private x = Infinity; private z = 0; private count = -1;
  /** How thickly the cherries stand here, 0 to 1: petals in the air go by it. The same for the rest. */
  cherries = 0; leaves = 0;

  constructor(terrain: Terrain) {
    const pos: number[] = [0, 0, 0], idx: number[] = [];
    for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SPOKES; s++) {
      const a = (s / SPOKES) * 6.2832, n = 1 + (r - 1) * SPOKES, b = (s + 1) % SPOKES;
      pos.push(Math.cos(a) * r / RINGS, 0, Math.sin(a) * r / RINGS);
      if (r === 1) idx.push(0, 1 + b, 1 + s); else idx.push(n - SPOKES + s, n - SPOKES + b, n + s, n - SPOKES + b, n + b, n + s);
    }
    const g = new InstancedBufferGeometry(), flat = new BufferGeometry();
    flat.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('position', flat.attributes.position); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    g.setIndex(idx); g.setAttribute('aSpot', this.spots); g.instanceCount = 0;
    const m = patch(new MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -20 }), 'carpet', (s) => {
      Object.assign(s.uniforms, terrain.maps, { uWet: shared.uWet }); withYear(s.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aSpot; varying vec2 vAt; varying vec3 vSpot; varying float vClear;\n${GROUND_GLSL}\n${SNOW_GLSL}`)
        .replace('#include <begin_vertex>', `
          vec2 at = aSpot.xy + position.xz * aSpot.z;
          vAt = at; vSpot = vec3(length(position.xz), step(0.0, aSpot.w), abs(aSpot.w));
          vec3 transformed = vec3(at.x, texture2D(uNear, groundUv(at, uNearAt)).r + 0.105, at.y); vClear = 1.0 - smoothstep(0.05, 0.4, snowAt(transformed.y));`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vAt; varying vec3 vSpot; varying float vClear; uniform float uPetals, uLitter, uWet;
          vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
          // One petal or leaf to a cell, turned any way: how much of it covers this spot, and which it was
          vec2 fallen(vec2 p, float size, float amount) {
            vec2 c = floor(p), f = fract(p) - 0.5, r = h2(c), o = (h2(c + 7.7) - 0.5) * 0.5; float a = r.x * 6.283;
            f -= o; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f;
            return vec2(step(r.y, amount) * (1.0 - smoothstep(size * 0.8, size, length(f * vec2(1.0, 1.9)))), fract(r.x * 17.0));
          }`)
        .replace('#include <color_fragment>', `
          float pink = vSpot.y * step(uLitter, uPetals), amount = mix(uLitter * mix(vSpot.z, 0.7, vSpot.y), uPetals, pink) * vClear * (1.0 - smoothstep(0.42, 1.0, vSpot.x + (h2(floor(vAt * 2.0)).x - 0.5) * 0.12)), far = smoothstep(9.0, 26.0, length(vViewPosition));
          float scale = mix(6.5, 13.0, pink);
          vec2 one = fallen(vAt * scale, 0.46, amount), two = fallen(vAt * scale * 1.27 + 31.0, 0.46, amount), top = one.x > two.x ? one : two;
          vec3 petal = mix(vec3(0.74, 0.40, 0.48), vec3(0.88, 0.66, 0.70), top.y), leaf = top.y < 0.3 ? vec3(0.60, 0.33, 0.05) : top.y < 0.6 ? vec3(0.44, 0.10, 0.03) : top.y < 0.85 ? vec3(0.50, 0.20, 0.04) : vec3(0.24, 0.13, 0.06);
          // Too far to make out singly, they run together
          diffuseColor.rgb = mix(mix(leaf, vec3(0.46, 0.20, 0.045), far), mix(petal, vec3(0.86, 0.66, 0.70), far), pink) * (1.0 - uWet * 0.25);
          diffuseColor.a = mix(top.x, amount * 0.62, far);
          if (diffuseColor.a < 0.02) discard;`);
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.visible = false;
  }

  update(eye: Vector3) {
    const on = year.uPetals.value > 0.01 || year.uLitter.value > 0.01;
    this.mesh.visible = on && this.spots.count > 0;
    if (Math.hypot(eye.x - this.x, eye.z - this.z) < 7 && this.count === shedding.size) return;
    this.x = eye.x; this.z = eye.z; this.count = shedding.size;
    const found: [number, number, number, number, number][] = [];
    let cherries = 0, leaves = 0;
    for (const [mesh, kind] of shedding) {
      const b = mesh.boundingSphere; if (!b || Math.hypot(b.center.x - eye.x, b.center.z - eye.z) - b.radius > REACH) continue;
      const a = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) {
        const x = a[i * 16 + 12], z = a[i * 16 + 14], d = Math.hypot(x - eye.x, z - eye.z);
        if (d > REACH) continue;
        // The same sum as the shader's: about a third of the broadleaves keep their leaves
        const h = Math.sin(Math.floor(x * 4) * 12.9898 + Math.floor(z * 4) * 78.233) * 43758.5453, who = h - Math.floor(h), near = 1 - d / REACH, size = Math.hypot(a[i * 16], a[i * 16 + 2]);
        if (kind === 'cherry') cherries += near; else { if (who < 0.28) continue; leaves += near; }
        found.push([d, x, z, size * (kind === 'cherry' ? 4.6 : 3.3), kind === 'cherry' ? 1 : -0.85]);
      }
    }
    found.sort((p, q) => p[0] - q[0]);
    const n = Math.min(MOST, found.length), out = this.spots.array as Float32Array;
    for (let i = 0; i < n; i++) out.set(found[i].slice(1), i * 4);
    this.spots.needsUpdate = true;
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = n;
    this.cherries = Math.min(1, cherries / 3.2); this.leaves = Math.min(1, leaves / 7);
  }
}
