import {
  BufferAttribute, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Scene,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Spots } from '../interaction/Spots';
import { SITES } from '../world/layout';
import { foliageMaterial } from '../world/materials';
import { heightOf, grassDetail } from '../world/textures';
import type { Terrain } from '../world/Terrain';
import { count, cropIds, CROPS, GOODS, GROWING, type CropId } from './goods';
import type { Plot, State } from './State';
import { season } from '../world/Season';
import { sulks, thrives } from './seasonal';

/** Hours the ground stays wet after watering. */
const SOAK = 20;
const PLOTS = 8, MORE = 4, COLS = 2, STEP = 1.85;

const paint = (g: BufferGeometry, color: string) => {
  const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const blade = (l: number, w: number, y: number, turn: number, lean: number, color: string) => paint(new SphereGeometry(1, 7, 4).scale(l / 2, w * 0.16, w / 2).translate(l / 2, 0, 0).rotateZ(lean).rotateY(turn).translate(0, y, 0), color);

/** One plant at 0 sprout, 1 half grown, 2 ready. */
function plant(crop: CropId, stage: number) {
  const parts: BufferGeometry[] = [], g = GOODS[crop].color, leaf = { tomato: '#5b8a3c', cucumber: '#6a9a45', eggplant: '#5a7f48', carrot: '#6fa044', daikon: '#6b9a42', negi: '#5f9240' }[crop];
  if (stage === 0) {
    for (let i = 0; i < 4; i++) parts.push(blade(0.11, 0.06, 0.05 + i * 0.008, i * 1.6, 0.7, leaf));
    return mergeGeometries(parts)!;
  }
  const k = stage === 1 ? 0.62 : 1;
  if (crop === 'negi') {
    for (let i = 0; i < 7; i++) parts.push(paint(new CylinderGeometry(0.006, 0.013, 0.5 * k, 6).translate(0, 0.25 * k, 0).rotateZ((((i * 37) % 7) - 3) * 0.06).rotateY(i * 0.9).translate(Math.cos(i * 2.4) * 0.045, 0, Math.sin(i * 2.4) * 0.045), i % 3 ? leaf : '#7dac55'));
    if (stage === 2) parts.push(paint(new CylinderGeometry(0.05, 0.055, 0.1, 8).translate(0, 0.05, 0), '#edf0de'));
  } else if (crop === 'carrot' || crop === 'daikon') {
    const n = crop === 'carrot' ? 12 : 10, l = (crop === 'carrot' ? 0.3 : 0.4) * k;
    for (let i = 0; i < n; i++) parts.push(blade(l, crop === 'carrot' ? 0.06 : 0.13, 0.06, i * 2.4, 1.15 - (i / n) * 0.6, i % 3 ? leaf : '#83ad55'));
    if (stage === 2) parts.push(paint(new CylinderGeometry(crop === 'carrot' ? 0.028 : 0.05, crop === 'carrot' ? 0.026 : 0.05, 0.12, 10).translate(0, 0.02, 0), g));
  } else {
    // Canes, leaves up the stem, and fruit hanging where you can see it
    const h = (crop === 'eggplant' ? 0.75 : 1.15) * k;
    parts.push(paint(new CylinderGeometry(0.011, 0.011, h + 0.25, 5).translate(0.03, (h + 0.25) / 2, 0), '#b59a66'), paint(new CylinderGeometry(0.009, 0.014, h, 6).translate(0, h / 2, 0), '#6b8a45'));
    const n = stage === 1 ? 8 : 15;
    for (let i = 0; i < n; i++) parts.push(blade(0.24 * (0.7 + k * 0.3), 0.15, 0.1 + (h - 0.12) * (i / n), i * 2.4, -0.1 - (i % 3) * 0.18, i % 4 ? leaf : '#7fa653'));
    if (stage === 2) for (let i = 0; i < 6; i++) {
      const a = i * 2.1 + 0.5, y = 0.22 + (i / 6) * (h - 0.3), r = 0.13;
      const f = crop === 'tomato' ? new SphereGeometry(0.046, 9, 7) : new SphereGeometry(0.03, 9, 7).scale(1, crop === 'cucumber' ? 3.4 : 2.4, 1).translate(0, -0.06, 0);
      parts.push(paint(f.translate(Math.cos(a) * r, y, Math.sin(a) * r), i === 5 && crop === 'tomato' ? '#e0913a' : g));
    }
  }
  return mergeGeometries(parts)!;
}

/** The vegetable beds beside the house. Plants grow by the hour while they're wet, and never die; they just wait. */
export class Garden {
  readonly group = new Group();
  private beds: { soil: Mesh; plants: InstancedMesh | null; x: number; z: number; key: string }[] = [];
  private shapes = new Map<string, BufferGeometry>();
  private leaf = foliageMaterial(null, 0.05);
  private dry: MeshStandardMaterial;
  private wet: MeshStandardMaterial;
  private y: number;
  private seed: CropId = 'tomato';
  say: (text: string) => void = () => {};
  onWork: (what: 'plant' | 'water' | 'harvest') => void = () => {};

  constructor(private state: State, scene: Scene, terrain: Terrain, spots: Spots) {
    const site = SITES.find((s) => s.kind === 'garden')!, grain = grassDetail();
    this.y = terrain.siteHeight(site);
    this.dry = new MeshStandardMaterial({ color: '#80603f', map: grain, bumpMap: heightOf(grain), bumpScale: 6, roughness: 1 });
    this.wet = this.dry.clone(); this.wet.color.set('#4a3524'); this.wet.roughness = 0.7;
    const mound = new CylinderGeometry(0.78, 1, 0.22, 24, 3).scale(1.08, 1, 0.68);
    const p = mound.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 9 + i) * 0.012); // turned by hand
    mound.computeVertexNormals();
    for (let i = 0; i < PLOTS + MORE; i++) {
      const x = site.x + ((i % COLS) - 0.5) * 2.6, z = site.z + 4.3 - Math.floor(i / COLS) * STEP;
      const soil = new Mesh(mound, this.dry);
      soil.position.set(x, this.y + 0.07, z);
      soil.receiveShadow = true;
      this.group.add(soil);
      this.beds.push({ soil, plants: null, x, z, key: '' });
      spots.add({ x, z, y: this.y, r: 1.5, prompt: () => this.prompt(i), use: () => this.use(i), alt: () => this.nextSeed(i) });
    }
    scene.add(this.group);
  }

  get size() { return PLOTS + (this.state.s.home.includes('beds') ? MORE : 0); }
  private seedsLeft() { return cropIds.filter((c) => (this.state.s.seeds[c] ?? 0) > 0); }
  /** Hours in wet ground before it's ready. */
  private needs({ crop, luck }: Plot) { const warm = this.state.s.home.includes('greenhouse'); return Math.max(1, CROPS[crop].days - (warm ? 1 : 0) + (luck === -1 && !warm ? 1 : 0)) * GROWING; }

  private prompt(i: number) {
    if (i >= this.size) return null;
    const p = this.state.s.plots[i];
    if (!p) {
      const have = this.seedsLeft();
      if (!have.length) return null;
      if (!have.includes(this.seed)) this.seed = have[0];
      return `Plant ${GOODS[this.seed].name} (${this.state.s.seeds[this.seed]})${thrives(this.seed, season.id) ? ' · in season' : sulks(this.seed, season.id) ? ' · slow in the cold' : ''}`;
    }
    if (p.grown >= this.needs(p)) return `Harvest ${GOODS[p.crop].many}`;
    return p.wet > 3 ? null : `Water the ${GOODS[p.crop].many}`;
  }
  /** Is there another kind of seed to switch to at this bed? */
  canSwitch(i = 0) { return !this.state.s.plots[i] && this.seedsLeft().length > 1; }
  private nextSeed(i: number) {
    const have = this.seedsLeft();
    if (!this.state.s.plots[i] && have.length) this.seed = have[(have.indexOf(this.seed) + 1) % have.length];
  }

  private use(i: number) {
    const s = this.state.s, p = s.plots[i];
    if (!p) {
      if (!s.seeds[this.seed]) return;
      s.seeds[this.seed]!--;
      s.plots[i] = { crop: this.seed, grown: 0, wet: 0, ...(thrives(this.seed, season.id) ? { luck: 1 as const } : sulks(this.seed, season.id) ? { luck: -1 as const } : {}) };
      this.onWork('plant');
    } else if (p.grown >= this.needs(p)) {
      const n = CROPS[p.crop].yield + (p.luck === 1 ? 1 : 0), got = this.state.add(p.crop, n);
      if (!got) { this.say('Your bag is full'); return; }
      s.plots[i] = null;
      this.say(`${count(got, p.crop)}, straight from the ground`);
      this.onWork('harvest');
    } else if (p.wet <= 3) { p.wet = SOAK; this.onWork('water'); }
  }

  /** Let time pass, a moment or a night. Returns what's become ready. */
  grow(hours: number) {
    const ready = new Set<CropId>(), always = this.state.s.home.includes('sprinkler');
    for (const p of this.state.s.plots) {
      if (!p) continue;
      if (always) p.wet = Math.max(p.wet, hours + 1);
      const need = this.needs(p), was = p.grown;
      p.grown += Math.min(hours, p.wet);
      p.wet = Math.max(0, p.wet - hours);
      if (was < need && p.grown >= need) ready.add(p.crop);
    }
    return [...ready];
  }
  waterAll() { for (const p of this.state.s.plots) if (p) p.wet = SOAK; }

  update() {
    for (let i = 0; i < this.beds.length; i++) {
      const b = this.beds[i], p = this.state.s.plots[i] ?? null, open = i < this.size;
      b.soil.visible = open;
      const stage = !p ? -1 : p.grown >= this.needs(p) ? 2 : p.grown > GROWING * 0.5 ? 1 : 0, wet = !!p && p.wet > 0, key = `${open}${p?.crop}${stage}${wet}`;
      if (key === b.key) continue;
      b.key = key;
      b.soil.material = wet ? this.wet : this.dry;
      if (b.plants) { this.group.remove(b.plants); b.plants.dispose(); b.plants = null; }
      if (!p) continue;
      const shape = `${p.crop}${stage}`;
      if (!this.shapes.has(shape)) this.shapes.set(shape, plant(p.crop, stage));
      const m = new InstancedMesh(this.shapes.get(shape)!, this.leaf, 6);
      for (let k = 0; k < 6; k++) m.setMatrixAt(k, new Matrix4().compose(new Vector3(b.x + ((k % 3) - 1) * 0.52, this.y + 0.14, b.z + (Math.floor(k / 3) - 0.5) * 0.56), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), k * 2.1 + i), new Vector3().setScalar(0.88 + ((k * 7 + i) % 5) * 0.06)));
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      this.group.add((b.plants = m));
    }
  }
}

/** Hoops and film over the beds, for those who can't wait. */
export function greenhouseFrame(x: number, y: number, z: number) {
  const g = new Group(), steel = new MeshStandardMaterial({ color: '#cfd6d2', roughness: 0.4, metalness: 0.6 }), hoops: BufferGeometry[] = [];
  for (let i = 0; i <= 6; i++) hoops.push(new TorusGeometry(2.75, 0.028, 6, 24, Math.PI).scale(1, 0.86, 1).translate(0, 0, -6 + i * 2));
  for (const a of [0.5, Math.PI / 2, Math.PI - 0.5]) hoops.push(new CylinderGeometry(0.02, 0.02, 12, 5).rotateX(Math.PI / 2).translate(Math.cos(a) * 2.75, Math.sin(a) * 2.36, 0));
  const film = new Mesh(new CylinderGeometry(2.74, 2.74, 12, 28, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.86, 1), new MeshStandardMaterial({ color: '#eef5f2', transparent: true, opacity: 0.2, roughness: 0.25, side: 2, depthWrite: false }));
  g.add(new Mesh(mergeGeometries(hoops)!, steel), film);
  g.position.set(x, y, z);
  return g;
}
