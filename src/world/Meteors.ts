import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { clamp, smoothstep } from '../core/math';
import { shared } from './materials';

const ROOM = 5, FAR = 1500;
export interface Meteor {
  /** Where it starts and stops, as directions. */
  from: Vector3; to: Vector3;
  /** Seconds to cross, and how long it has been. */
  lasts: number; t: number;
  width: number; bright: number;
  /** The one everybody talks about: slow, with a trail that hangs there. */
  great: boolean;
  seen: boolean;
}
const A = new Vector3(), B = new Vector3(), SIDE = new Vector3();
/** A direction, from a compass bearing and a height above the horizon. Both in radians. */
export const aloft = (bearing: number, up: number, out = new Vector3()) => out.set(Math.sin(bearing) * Math.cos(up), Math.sin(up), Math.cos(bearing) * Math.cos(up));

/** Shooting stars. A few thin ribbons a long way off, in one draw, and nothing at all when there aren't any. */
export class Meteors {
  readonly live: Meteor[] = [];
  private geometry = new BufferGeometry(); private mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private at = new Float32Array(ROOM * 12); private lit = new Float32Array(ROOM * 4);
  private next = 40;

  constructor(scene: Scene) {
    const uv = new Float32Array(ROOM * 8), index: number[] = [];
    for (let i = 0; i < ROOM; i++) { uv.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8); const v = i * 4; index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
    this.geometry.setAttribute('position', new BufferAttribute(this.at, 3)); this.geometry.setAttribute('uv', new BufferAttribute(uv, 2)); this.geometry.setAttribute('aLit', new BufferAttribute(this.lit, 1)); this.geometry.setIndex(index);
    this.mesh = new Mesh(this.geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uTint: { value: new Color('#ffffff') } },
      vertexShader: 'attribute float aLit; varying vec2 vUv; varying float vLit; void main() { vUv = uv; vLit = aLit; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying float vLit; uniform vec3 uTint;
        void main() {
          float across = abs(vUv.y), core = smoothstep(1.0, 0.0, across / (0.12 + 0.5 * vUv.x)), tail = vUv.x * vUv.x, tip = smoothstep(1.0, 0.985, vUv.x);
          gl_FragColor = vec4(mix(uTint, vec3(1.0), tail * 0.7) * core * tail * tip * vLit, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false; scene.add(this.mesh);
  }
  tint(color: string) { this.mesh.material.uniforms.uTint.value.set(color); }

  /** Away from `out`, starting at a bearing and a height, for so many radians. */
  add(bearing: number, up: number, out: Vector3, long: number, great = false) {
    if (this.live.length >= ROOM) return null;
    const from = aloft(bearing, up), way = from.clone().sub(out);
    way.addScaledVector(from, -way.dot(from)).normalize();
    const to = from.clone().multiplyScalar(Math.cos(long)).addScaledVector(way, Math.sin(long)), k = Math.random();
    // Nothing worth looking at happens underground
    if (to.y < 0.1) { to.y = 0.1; to.normalize(); }
    const m: Meteor = { from, to, lasts: great ? 3 : 0.62 + k * 0.5, t: 0, width: great ? 0.0105 : 0.0032 + k * 0.0022, bright: great ? 1.7 : 0.75 + k * 0.5, great, seen: false };
    this.live.push(m);
    return m;
  }

  /** `clear`: 0 when there's nothing to be seen for cloud or daylight. `alone`: nobody is putting on a show, so now and then one goes by. */
  update(dt: number, camera: PerspectiveCamera, alone: boolean) {
    const clear = shared.uNight.value * (1 - smoothstep(0.55, 0.9, shared.uCover.value)) * (1 - shared.uMist.value);
    if (alone && clear > 0.5 && (this.next -= dt) < 0) { this.next = (shared.uStars.value > 0.5 ? 6 : 45) * (0.6 + Math.random()); const a = Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]) + (Math.random() - 0.5) * 1.6; this.add(a, 0.35 + Math.random() * 0.5, aloft(a + (Math.random() - 0.5) * 4, 1.3), 0.3 + Math.random() * 0.2); }
    for (let i = this.live.length - 1; i >= 0; i--) { const m = this.live[i]; m.t += dt; if (m.t > m.lasts + (m.great ? 2.2 : 0.35)) this.live.splice(i, 1); }
    this.mesh.visible = this.live.length > 0 && clear > 0.02;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(camera.position); this.at.fill(0); this.lit.fill(0);
    this.live.forEach((m, i) => {
      const k = clamp(m.t / m.lasts, 0, 1), over = Math.max(0, m.t - m.lasts), head = 1 - (1 - k) ** 1.25, tail = m.great ? Math.max(0, head - 0.72) + over * 0.05 : Math.max(0, head - 0.62) + over * 1.1;
      A.copy(m.from).lerp(m.to, Math.min(tail, head)).normalize(); B.copy(m.from).lerp(m.to, head).normalize(); SIDE.crossVectors(A, B).normalize();
      const w = m.width * FAR, j = i * 12, fade = smoothstep(0, 0.12, m.t) * (1 - smoothstep(0, m.great ? 2.2 : 0.35, over)) * m.bright * clear;
      for (const [q, p, s] of [[0, A, -1], [1, A, 1], [2, B, -1], [3, B, 1]] as const) { this.at[j + q * 3] = p.x * FAR + SIDE.x * w * s; this.at[j + q * 3 + 1] = p.y * FAR + SIDE.y * w * s; this.at[j + q * 3 + 2] = p.z * FAR + SIDE.z * w * s; this.lit[i * 4 + q] = fade; }
    });
    for (const a of ['position', 'aLit']) this.geometry.attributes[a].needsUpdate = true;
  }
}
