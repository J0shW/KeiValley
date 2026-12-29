import {
  AdditiveBlending, BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, PointLight, Points, ShaderMaterial, Vector3, type WebGLRenderer,
} from 'three';
import { smoothstep } from '../core/math';
import type { Lamp } from './Kit';
import { buildMaterial, hasSheet, LAMPS, shared } from './materials';
import { FADE, LAMP_COLOR, Pools, STRENGTH, THROW } from './pools';

const AHEAD = new Vector3();

/**
 * Everything that comes on after dark. Every lamp has a halo, but only the nearest few cast real
 * light: each fades to nothing at the distance of the next lamp in line, so swaps never show. The
 * others light the ground from a picture of it.
 */
export class Lamps {
  readonly group = new Group();
  private lights: PointLight[];
  private halos: ShaderMaterial;
  private beam = new Group();
  private beamMaterial: ShaderMaterial;

  private lamps: Lamp[] = [];
  private points: Points;
  private beacon: Lamp;
  private pools = new Pools();
  private drawn = { ahead: new Vector3(), from: new Vector3(), cut: 1, on: 0 };
  /** How well the lighthouse is doing, 0 to 1. */
  brightness = 0.12;

  constructor(lamps: Lamp[], beacon: Vector3, count: number) {
    this.beacon = { at: beacon, power: 5, always: false };
    this.lights = Array.from({ length: count }, () => new PointLight(LAMP_COLOR, 0, THROW, FADE));
    this.group.add(...this.lights);

    this.halos = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uMist: shared.uMist, uRain: shared.uRain, uFog: shared.uFog, uOn: { value: 0 }, uScale: { value: 600 } },
      vertexShader: `attribute float power; attribute float always; varying float vA; uniform float uOn; uniform float uScale; uniform float uMist; uniform float uRain; uniform float uFog;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); float d = length(p.xyz);
          vA = max(uOn, always) * exp(-pow(d * uFog * 0.7, 2.0)); p.xyz *= 1.0 - 0.3 / d;
          gl_Position = projectionMatrix * p; gl_PointSize = clamp((0.9 + (uMist + uRain) * 0.9) * sqrt(power) * uScale / max(0.5, -p.z), 3.0, 260.0); }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d);
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.32), vA * (k * k * k * 0.55 + smoothstep(0.86, 1.0, k) * 0.6));
        #include <colorspace_fragment>
      }`,
    });
    this.points = new Points(new BufferGeometry(), this.halos);
    this.points.frustumCulled = false;
    this.points.renderOrder = 19;
    this.group.add(this.points);
    this.add(lamps);

    // Lighthouse: two opposed shafts of light
    this.beamMaterial = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uOn: { value: 0 } },
      vertexShader: `varying float vL; varying vec3 vN; varying vec3 vV;
        void main() { vL = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying float vL; varying vec3 vN; varying vec3 vV; uniform float uOn;
        void main() { float rim = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.9, 0.7), uOn * vL * vL * rim * rim);
        #include <colorspace_fragment>
      }`,
    });
    for (const k of [1, -1]) {
      const cone = new Mesh(new ConeGeometry(9, 170, 28, 1, true).translate(0, -85, 0).rotateX(-Math.PI / 2 * k), this.beamMaterial);
      cone.renderOrder = 17;
      cone.frustumCulled = false;
      this.beam.add(cone);
    }
    this.beam.position.copy(beacon);
    this.group.add(this.beam);
  }

  /** New lamps in the lighthouse, or old ones. */
  setBeacon(k: number) { if (k === this.brightness) return; this.brightness = k; this.beacon.power = 0.6 + 4.4 * k; this.stale = true; }
  /** Somewhere the street lamps have been put out on purpose. The small ones with a flame in them stay on. */
  get hush() { return this.quiet; }
  set hush(h: { x: number; z: number; r: number } | null) { if (h !== this.quiet) { this.quiet = h; this.stale = true; } }
  private quiet: { x: number; z: number; r: number } | null = null;
  private live: Lamp[] = [];
  add(more: Lamp[]) { this.lamps.push(...more); this.stale = true; }
  remove(some: Lamp[]) { const gone = new Set(some); this.lamps = this.lamps.filter((l) => !gone.has(l)); this.stale = true; }
  private stale = false;
  private gather() {
    this.stale = false;
    const q = this.quiet; this.live = q ? this.lamps.filter((l) => l.always || Math.hypot(l.at.x - q.x, l.at.z - q.z) > q.r) : this.lamps;
    const all = [...this.live, this.beacon], g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(all.flatMap((l) => l.at.toArray())), 3));
    g.setAttribute('power', new BufferAttribute(new Float32Array(all.map((l) => l.power)), 1));
    g.setAttribute('always', new BufferAttribute(new Float32Array(all.map((l) => (l.always ? 0.7 : 0))), 1));
    this.points.geometry.dispose();
    this.points.geometry = g;
    this.pools.gather(this.live);
  }

  /** Lamps that are going somewhere. */
  moving: Lamp[] = [];

  get scale() { return this.halos.uniforms.uScale; }
  /** `look` is the way the camera faces. */
  update(time: number, dark: number, player: Vector3, look: Vector3, viewportHeight: number) {
    if (this.stale) this.gather();
    const focus = this.drawn.from.copy(player);
    const on = smoothstep(0.36, 0.64, dark);
    (buildMaterial('glow') as MeshLambertMaterial).emissiveIntensity = 0.12 + on * 0.85;
    if (hasSheet()) (buildMaterial('sign:town-lit') as MeshLambertMaterial).emissiveIntensity = 0.08 + on * 0.8;
    this.halos.uniforms.uOn.value = on;
    this.halos.uniforms.uScale.value = viewportHeight;
    this.beam.rotation.y = time * 0.42;
    this.beam.visible = on > 0;
    this.beamMaterial.uniforms.uOn.value = on * this.brightness * (1 + 9 * (1 - smoothstep(14, 70, player.distanceTo(this.beacon.at)))) * (0.1 + shared.uMist.value * 0.16 + shared.uRain.value * 0.06);

    const all = this.moving.length && on > 0 ? [...this.live, ...this.moving] : this.live;
    const n = this.lights.length, want = Math.max(n, LAMPS), near: { d: number; i: number }[] = [];
    all.forEach((l, i) => {
      const d = l.at.distanceToSquared(focus);
      if (near.length > want && d >= near[want].d) return;
      let k = near.length;
      while (k && near[k - 1].d > d) k--;
      near.splice(k, 0, { d, i });
      if (near.length > want + 1) near.pop();
    });
    // What shows in the wet, from further off than the light itself carries
    const edge = Math.min(150, Math.sqrt(near[want]?.d ?? 1e6));
    shared.uLamps.value.forEach((v, k) => {
      const q = near[k]; if (!q) { v.w = 0; return; }
      const l = all[q.i]; v.set(l.at.x, l.at.y, l.at.z, (l.always ? 1 : on) * Math.min(1.2, l.power) * (1 - smoothstep(edge * 0.75, edge, Math.sqrt(q.d))));
    });
    const cut = this.drawn.cut = Math.min(48, Math.sqrt(near[n]?.d ?? 1e6));
    this.lights.forEach((light, k) => {
      const l = all[near[k].i], d = Math.sqrt(near[k].d);
      light.position.copy(l.at);
      light.intensity = (l.always ? 1 : on) * STRENGTH * l.power * (1 - smoothstep(cut * 0.72, cut, d));
    });
    this.drawn.ahead.copy(player).addScaledVector(AHEAD.set(look.x, 0, look.z).normalize(), 130); this.drawn.on = on;
  }

  /** Before the scene is drawn. */
  paint(renderer: WebGLRenderer) { const { ahead, from, cut, on } = this.drawn; this.pools.paint(renderer, ahead, from, cut, on); }
}
