import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Line, LineBasicMaterial, Mesh, MeshStandardMaterial, SphereGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fishParts } from '../cargo/CrateModels';
import { clamp, damp } from '../core/math';
import type { Player } from '../player/Player';
import { PIER, QUAY, SITES } from '../world/layout';
import { LIT } from '../world/Squid';
import type { Terrain } from '../world/Terrain';
import { GOODS, type FishId } from './goods';
import type { State } from './State';
import { season } from '../world/Season';
import { RUN } from './seasonal';

type Water = 'harbour' | 'beach' | 'rocks' | 'pool' | 'open' | 'shoal';
const SIZE: Record<FishId, [number, number]> = { mackerel: [24, 46], seabream: [26, 62], sardine: [11, 22], squid: [18, 44], trout: [18, 48], yellowtail: [52, 98] };

/** Who's about, by place, hour and rain. Bigger numbers bite more often. */
function shoal(water: Water, hour: number, wet: boolean, lamps: boolean): [FishId, number][] {
  const night = hour > 18.5 || hour < 5, dawn = hour > 4.5 && hour < 9;
  switch (water) {
    case 'harbour': return [['sardine', dawn ? 5 : 3], ['mackerel', 4], ['squid', night ? (lamps ? 22 : 6) : wet ? 2 : 0.6]];
    case 'beach': return [['sardine', 4], ['seabream', dawn || night ? 3 : 1.5], ['mackerel', 1.5]];
    case 'rocks': return [['seabream', 4], ['mackerel', 3], ['squid', night ? 4 : 0.5]];
    case 'pool': return [['trout', 1]];
    case 'open': return [['mackerel', 4], ['sardine', 2], ['seabream', 2.5], ['squid', night ? 7 : 0.3], ['yellowtail', dawn ? 0.9 : 0.35]];
    case 'shoal': return [['yellowtail', 4], ['mackerel', 3], ['seabream', 2.4], ['sardine', 1]];
  }
}

/** Cast, wait, pull. One button and a little patience. */
export class Fishing {
  private phase: 'idle' | 'cast' | 'wait' | 'bite' | 'show' = 'idle';
  private t = 0;
  private until = 0;
  private rod = new Group();
  private float = new Mesh(mergeFloat(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  private line = new Line(new BufferGeometry(), new LineBasicMaterial({ color: '#f4f4ee', transparent: true, opacity: 0.75 }));
  private caught: Mesh | null = null;
  private at = new Vector3();
  private from = new Vector3();
  private water: Water = 'harbour';
  private nibble = 0;
  private pool = SITES.find((s) => s.kind === 'pond')!;
  say: (text: string) => void = () => {};
  onCatch: () => void = () => {};
  onSplash: (big: boolean) => void = () => {};
  /** Shortens the wait. Genzo's advice, mostly. */
  luck = 1;
  /** Out in a boat, looking this way: plain water, or water with birds over it. */
  afloat: { yaw: number; birds: boolean } | null = null;
  /** Lamps on the quay, and it's dark: the squid come in to look. */
  lamps = false;
  private get lit() { const { x } = this.at; return this.lamps && this.water === 'harbour' && x > LIT.x0 && x < LIT.x1; }

  constructor(private state: State, private scene: Scene, private player: Player, private terrain: Terrain) {
    const mat = new MeshStandardMaterial({ color: '#3c2f28', roughness: 0.45 }), cork = new MeshStandardMaterial({ color: '#b48a5c', roughness: 0.9 });
    const cane = new Mesh(new CylinderGeometry(0.004, 0.013, 2.3, 7).translate(0, 1.15, 0), mat), grip = new Mesh(new CylinderGeometry(0.017, 0.017, 0.34, 9).translate(0, 0.1, 0), cork);
    const reel = new Mesh(new CylinderGeometry(0.035, 0.035, 0.03, 14).rotateZ(Math.PI / 2).translate(0, 0.32, -0.04), new MeshStandardMaterial({ color: '#b9bdbb', roughness: 0.3, metalness: 0.7 }));
    this.rod.add(cane, grip, reel);
    this.line.geometry.setAttribute('position', new BufferAttribute(new Float32Array(3 * 14), 3));
    this.line.frustumCulled = false;
    for (const o of [this.rod, this.float, this.line]) { o.visible = false; scene.add(o); }
  }

  get busy() { return this.phase !== 'idle'; }
  /** Under the birds, last time you cast. */
  get amongBirds() { return this.water === 'shoal'; }
  get poolLevel() { return this.terrain.siteHeight(this.pool) + 0.07; }

  /** Water in front of you to cast into, if there is any. */
  private aim(): { at: Vector3; water: Water } | null {
    const p = this.player.position, f = this.player.forward(), sea = this.afloat;
    if (sea) { // over the side, whichever way you're looking
      const s = Math.sin(sea.yaw), c = Math.cos(sea.yaw);
      for (const far of [7, 5.5]) if (this.terrain.heightAt(p.x + s * far, p.z + c * far) < -0.8) return { at: new Vector3(p.x + s * far, 0, p.z + c * far), water: sea.birds ? 'shoal' : 'open' };
      return null;
    }
    for (const far of [6.5, 9, 5, 3.6]) {
      const x = p.x + f.x * far, z = p.z + f.z * far;
      if (Math.hypot((x - this.pool.x) / 5.2, (z - this.pool.z) / 3.5) < 0.9) return { at: new Vector3(x, this.poolLevel, z), water: 'pool' };
      const dry = (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1) || (Math.abs(x - PIER.x) < PIER.width / 2 + 0.3 && z > PIER.z0 - 1 && z < PIER.z1);
      if (dry || this.terrain.heightAt(x, z) > -0.22 || p.y > 9) continue;
      const harbour = Math.hypot(p.x - 70, p.z - 162) < 62, cliffy = this.terrain.slopeAt(p.x, p.z) > 0.3 || p.y > 2.6;
      return { at: new Vector3(x, 0, z), water: harbour ? 'harbour' : cliffy ? 'rocks' : 'beach' };
    }
    return null;
  }

  prompt(): string | null {
    if (this.phase === 'idle') return this.aim() ? 'Cast a line' : null;
    if (this.phase === 'bite') return 'Pull!';
    return this.phase === 'wait' ? 'Reel in' : null;
  }

  use(hour: number, wet: boolean) {
    if (this.phase === 'idle') {
      const a = this.aim();
      if (!a) return;
      this.at.copy(a.at); this.water = a.water;
      if (this.afloat) this.player.yaw = this.afloat.yaw;
      this.phase = 'cast'; this.t = 0;
      const quick = (hour > 4.5 && hour < 9) || (hour > 16.5 && hour < 20) || wet ? 0.7 : 1;
      this.until = (5 + Math.random() * 7.5) * quick * this.luck * (this.lit ? 0.6 : 1) * (a.water === 'shoal' ? 0.5 : 1);
      this.player.carrying = true; // both hands forward
      this.rod.visible = this.float.visible = this.line.visible = true;
    } else if (this.phase === 'bite') this.land(hour, wet);
    else if (this.phase === 'wait') this.stop();
  }

  private land(hour: number, wet: boolean) {
    const from = shoal(this.water, hour, wet, this.lit).map(([k, w]) => [k, w * (RUN[season.id][k] ?? 1)] as [FishId, number]), all = from.reduce((n, [, w]) => n + w, 0);
    let r = Math.random() * all;
    const kind = (from.find(([, w]) => (r -= w) < 0) ?? from[0])[0], [a, b] = SIZE[kind], k = Math.random() ** 1.7;
    const cm = Math.round(a + (b - a) * clamp(k + this.state.s.rod * 0.12, 0, 1)), best = this.state.s.caught[kind] ?? 0;
    this.onSplash(true);
    this.phase = 'show'; this.t = 0;
    const name = GOODS[kind].name, title = name[0].toUpperCase() + name.slice(1);
    if (!this.state.add(kind, 1)) { this.say(`${title}, ${cm} cm. No room in the bag, so back it goes`); } else this.say(`${title}, ${cm} cm${!best ? '. A first!' : cm > best ? '. Your biggest yet!' : ''}`);
    this.state.s.caught[kind] = Math.max(best, cm);
    this.onCatch();
    const g = mergeGeometries(fishParts(kind, 0.75 + (cm - a) / (b - a) * 0.5).map(({ g, color }) => tinted(g, color)))!;
    this.caught = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15 }));
    this.caught.castShadow = true;
    this.scene.add(this.caught);
  }

  stop() {
    if (this.phase === 'idle') return;
    this.phase = 'idle';
    this.player.carrying = false;
    this.rod.visible = this.float.visible = this.line.visible = false;
    if (this.caught) { this.scene.remove(this.caught); this.caught.geometry.dispose(); this.caught = null; }
  }

  update(dt: number, time: number) {
    if (this.phase === 'idle') return;
    this.t += dt;
    const p = this.player.position, f = this.player.forward(), side = new Vector3(-f.z, 0, f.x);
    const hand = p.clone().addScaledVector(f, 0.34).addScaledVector(side, 0.16); hand.y += 0.98;
    // Swing back, whip forward, hold low; lift hard on the strike
    const swing = this.phase === 'cast' ? (this.t < 0.35 ? -0.7 * (this.t / 0.35) : -0.7 + 1.75 * Math.min(1, (this.t - 0.35) / 0.22)) : this.phase === 'show' ? 0.35 : 1.05 + (this.phase === 'bite' ? Math.sin(time * 38) * 0.05 + 0.12 : 0);
    this.rod.position.copy(hand);
    this.rod.rotation.set(swing * 0.95, this.player.yaw, 0, 'YXZ');
    this.rod.updateMatrixWorld();
    const tip = new Vector3(0, 2.28, 0).applyMatrix4(this.rod.matrixWorld);

    const fl = this.float.position;
    if (this.phase === 'cast') {
      const k = clamp((this.t - 0.45) / 0.75, 0, 1);
      if (k === 0) this.from.copy(tip);
      fl.lerpVectors(this.from, this.at, k); fl.y += Math.sin(k * Math.PI) * 1.5;
      if (k >= 1) { this.phase = 'wait'; this.t = 0; this.nibble = this.until * 0.55; this.onSplash(false); }
    } else if (this.phase === 'show') {
      const k = damp(9, dt), up = p.clone().addScaledVector(f, 0.42); up.y += 1.5;
      fl.lerp(tip, 0.3);
      if (this.caught) {
        if (this.t <= dt * 1.5) this.caught.position.copy(this.at);
        this.caught.position.lerp(up, k * 0.8);
        this.caught.rotation.set(Math.PI / 2, this.player.yaw + Math.PI, Math.sin(time * 22) * 0.12 * Math.max(0, 1 - this.t));
      }
      if (this.t > 1.7) { this.stop(); return; }
    } else {
      const bob = Math.sin(time * 2.1) * 0.018, tease = this.phase === 'wait' && Math.abs(this.t - this.nibble) < 0.18 ? -0.05 : 0;
      fl.copy(this.at); fl.y += 0.03 + bob + tease - (this.phase === 'bite' ? 0.13 + Math.sin(time * 24) * 0.03 : 0);
      if (this.phase === 'wait' && this.t > this.until) { this.phase = 'bite'; this.t = 0; this.onSplash(true); }
      else if (this.phase === 'bite' && this.t > 1.15 + this.state.s.rod * 0.4) {
        this.say('It let go. They do that');
        this.phase = 'wait'; this.t = 0; this.until = 3 + Math.random() * 5 * this.luck; this.nibble = this.until * 0.5;
      }
    }
    const a = this.line.geometry.attributes.position as BufferAttribute, end = this.phase === 'show' && this.caught ? this.caught.position : fl, slack = this.phase === 'wait' ? 0.5 : 0.08;
    for (let i = 0; i < 14; i++) { const k = i / 13; a.setXYZ(i, tip.x + (end.x - tip.x) * k, tip.y + (end.y - tip.y) * k - Math.sin(k * Math.PI) * slack, tip.z + (end.z - tip.z) * k); }
    a.needsUpdate = true;
  }
}

function tinted(g: BufferGeometry, color: string) {
  const n = g.index ? g.toNonIndexed() : g, c = new Color(color), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  n.setAttribute('color', new BufferAttribute(a, 3)); n.deleteAttribute('uv');
  return n;
}
const mergeFloat = () => mergeGeometries([tinted(new SphereGeometry(0.05, 12, 8, 0, 6.29, 0, 1.57), '#d8402c'), tinted(new SphereGeometry(0.05, 12, 8, 0, 6.29, 1.57, 1.57), '#f6f3ea'), tinted(new CylinderGeometry(0.006, 0.006, 0.13, 5).translate(0, 0.09, 0), '#2c2a28')])!;
