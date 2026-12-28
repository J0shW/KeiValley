import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, type Material, type Scene } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { by, SITES } from '../world/layout';
import { canvasTexture } from '../world/textures';
import type { Terrain } from '../world/Terrain';
import { WARDROBE } from '../people/wardrobe';
import { greenhouseFrame } from './Garden';

/** Where the post comes: by the road, out of the way of the truck. */
export const LETTERS = { x: -2.6, z: 8.6 };

/** On the veranda, at the far end from the door. */
export const WARDROBE_AT = { x: -6.55, z: 0.44 };

/** Improvements to the house that appear once you've bought them. */
export class HomeYard {
  private hangers: Record<string, Group> = {};
  private pieces: Record<string, Group> = {};

  constructor(scene: Scene, terrain: Terrain) {
    const home = SITES.find((s) => s.kind === 'home')!, plot = SITES.find((s) => s.kind === 'garden')!, y = terrain.siteHeight(home), gy = terrain.siteHeight(plot);
    const wood = new MeshStandardMaterial({ color: '#9c7650', roughness: 0.8 }), cloth = new MeshStandardMaterial({ color: '#d9674e', roughness: 0.9, side: 2 }), cream = new MeshStandardMaterial({ color: '#f1e8d2', roughness: 0.9 }), steel = new MeshStandardMaterial({ color: '#c8ccc8', roughness: 0.35, metalness: 0.7 });
    const piece = (id: string, x: number, py: number, z: number, build: (add: (g: Mesh['geometry'], m: Material, x: number, y: number, z: number, rz?: number, ry?: number) => void) => void) => {
      const g = new Group();
      g.position.set(x, py, z);
      build((geo, m, x, y, z, rz = 0, ry = 0) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); });
      scene.add((this.pieces[id] = g));
    };
    piece('furniture', 61.6, y, 112, (add) => {
      add(new CylinderGeometry(0.62, 0.62, 0.05, 28), wood, 0, 0.72, 0); add(new CylinderGeometry(0.04, 0.05, 0.72, 10), steel, 0, 0.36, 0); add(new CylinderGeometry(0.26, 0.3, 0.05, 18), steel, 0, 0.03, 0);
      add(new CylinderGeometry(0.022, 0.022, 2.4, 8), wood, 0, 1.4, 0); add(new ConeGeometry(1.55, 0.5, 8, 1, true), cloth, 0, 2.5, 0); add(new SphereGeometry(0.05, 8, 6), wood, 0, 2.77, 0);
      for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5, x = Math.cos(a) * 1.05, z = Math.sin(a) * 1.05; add(new RoundedBoxGeometry(0.42, 0.06, 0.42, 2, 0.02), i % 2 ? cream : cloth, x, 0.46, z, 0, -a); add(new RoundedBoxGeometry(0.05, 0.46, 0.4, 2, 0.02), wood, x * 1.2, 0.72, z * 1.2, -0.1, -a); for (const s of [-1, 1]) for (const t of [-1, 1]) add(new CylinderGeometry(0.016, 0.016, 0.45, 6), wood, x + s * 0.16, 0.22, z + t * 0.16); }
      add(new CylinderGeometry(0.07, 0.055, 0.14, 14), cream, 0.2, 0.82, 0.18); add(new CylinderGeometry(0.035, 0.03, 0.07, 12), cream, -0.12, 0.78, 0.22);
    });
    piece('sprinkler', plot.x, gy, plot.z, (add) => {
      for (const z of [3.4, -0.3, -4]) { add(new CylinderGeometry(0.018, 0.018, 0.6, 8), steel, 0, 0.3, z); add(new CylinderGeometry(0.012, 0.012, 0.34, 8), steel, 0, 0.6, z, Math.PI / 2 - 0.1, z); add(new SphereGeometry(0.03, 8, 6), cloth, 0, 0.62, z); }
      add(new CylinderGeometry(0.02, 0.02, 11, 8).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#3f7a5c', roughness: 0.6 }), 0.05, 0.1, 0.6);
    });
    scene.add((this.pieces.greenhouse = greenhouseFrame(plot.x, gy, plot.z)));
    // You've only just got here. Everything you own is still on the veranda
    const card = new MeshStandardMaterial({ color: '#c79a63', roughness: 0.95 }), tape = new MeshStandardMaterial({ color: '#e6d3a6', roughness: 0.6 }), dark = new MeshStandardMaterial({ color: '#23262b', roughness: 0.55 }), shell = new MeshStandardMaterial({ color: '#d8dcdc', roughness: 0.35, metalness: 0.25 }), white = new MeshStandardMaterial({ color: '#f6f5f1', roughness: 0.7 }), leaf = new MeshStandardMaterial({ color: '#4f8443', roughness: 0.8, side: 2 });
    const at = (x: number, z: number) => by('home', x, z), porch = 0.44, box = (x: number, py: number, z: number, w: number, h: number, d: number, ry: number, label: string) => {
      const p = at(x, z), g = new Group(), body = new Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.012), card), strip = new Mesh(new RoundedBoxGeometry(0.07, h + 0.008, d + 0.008, 1, 0.003), tape);
      const words = new Mesh(new PlaneGeometry(w * 0.72, h * 0.42), new MeshStandardMaterial({ roughness: 0.9, transparent: true, map: canvasTexture(256, 96, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#2b2724'; c.font = '700 54px "Hiragino Sans","Noto Sans JP",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2, W * 0.94); }) }));
      words.position.set(0, -0.02, d / 2 + 0.006); for (const m of [body, strip]) m.castShadow = m.receiveShadow = true; g.add(body, strip, words); g.position.set(p.x, y + py + h / 2, p.z); g.rotation.y = p.yaw + ry; return g;
    };
    const boxes = (this.pieces.boxes = new Group()); boxes.add(box(-3.0, porch, 0.62, 0.62, 0.42, 0.44, 0.08, '東京より'), box(-3.05, porch + 0.42, 0.6, 0.5, 0.34, 0.4, -0.14, '本'), box(-3.78, porch, 0.66, 0.6, 0.46, 0.44, -0.1, 'われもの'), box(-3.35, 0, 1.7, 0.55, 0.4, 0.42, 0.3, '冬服')); scene.add(boxes);
    const case_ = at(-4.05, 1.62); piece('case', case_.x, y, case_.z, (add) => {
      add(new RoundedBoxGeometry(0.44, 0.64, 0.27, 3, 0.05), shell, 0, 0.38, 0, 0, 0.35); for (const s of [-0.13, 0, 0.13]) add(new RoundedBoxGeometry(0.03, 0.6, 0.285, 1, 0.01), shell, s * Math.cos(0.35), 0.38, -s * Math.sin(0.35), 0, 0.35);
      for (const s of [-1, 1]) add(new CylinderGeometry(0.009, 0.009, 0.36, 6), dark, s * 0.1, 0.86, -0.04); add(new RoundedBoxGeometry(0.24, 0.03, 0.035, 2, 0.01), dark, 0, 1.04, -0.04); for (const s of [-1, 1]) add(new CylinderGeometry(0.035, 0.035, 0.03, 10).rotateZ(Math.PI / 2), dark, s * 0.16, 0.035, 0.05);
    });
    // These stay: a guitar nobody has heard yet, the white shoes, and a plant that came on the train
    const mine = at(-4.6, 0.36); piece('mine', mine.x, y + porch, mine.z, (add) => {
      add(new RoundedBoxGeometry(0.4, 0.5, 0.13, 4, 0.06), dark, 0, 0.27, 0, 0.09); add(new RoundedBoxGeometry(0.3, 0.36, 0.12, 4, 0.06), dark, -0.045, 0.62, 0, 0.09); add(new RoundedBoxGeometry(0.13, 0.62, 0.09, 3, 0.03), dark, -0.09, 1.02, 0, 0.09);
      add(new CylinderGeometry(0.11, 0.085, 0.17, 14), cream, 0.62, 0.09, 0.2); for (let i = 0; i < 9; i++) { const a = i * 2.4, o = new SphereGeometry(0.075, 8, 5).scale(0.6, 0.12, 1.3); add(o, leaf, 0.62 + Math.cos(a) * 0.08, 0.27 + (i % 3) * 0.05, 0.2 + Math.sin(a) * 0.08, 0.5, -a); }
    });
    // Grandpa's wardrobe, which only shuts if you lean on it, so it stays open. What hangs in it is what you own
    const rail = at(WARDROBE_AT.x, WARDROBE_AT.z), old = new MeshStandardMaterial({ color: '#6f4c33', roughness: 0.72 }), brass = new MeshStandardMaterial({ color: '#c9a052', roughness: 0.35, metalness: 0.7 }), W = 1.36, TALL = 1.62, D = 0.46;
    piece('wardrobe', rail.x, y + porch + 0.03, rail.z, (add) => {
      for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.045, TALL, D, 1, 0.008), old, s * (W / 2 - 0.022), TALL / 2, 0); add(new RoundedBoxGeometry(W / 2 - 0.02, TALL - 0.44, 0.03, 1, 0.006), old, s * (W / 2 + 0.05), TALL / 2 + 0.2, D / 2 + W / 4 - 0.03, 0, s * (Math.PI / 2 - 0.22)); }
      add(new RoundedBoxGeometry(W + 0.08, 0.05, D + 0.06, 1, 0.01), old, 0, TALL, 0); add(new RoundedBoxGeometry(W, 0.4, D - 0.02, 1, 0.008), old, 0, 0.2, 0); add(new RoundedBoxGeometry(W - 0.06, TALL, 0.02, 1, 0.004), dark, 0, TALL / 2, -D / 2 + 0.02);
      for (const s of [-1, 1]) { add(new RoundedBoxGeometry(W / 2 - 0.05, 0.31, 0.02, 1, 0.006), wood, s * W / 4, 0.21, D / 2 - 0.005); add(new CylinderGeometry(0.02, 0.02, 0.03, 10).rotateX(Math.PI / 2), brass, s * W / 4, 0.23, D / 2 + 0.012); }
      add(new CylinderGeometry(0.012, 0.012, W - 0.06, 8).rotateZ(Math.PI / 2), brass, 0, TALL - 0.13, 0);
    });
    this.pieces.wardrobe.rotation.y = rail.yaw;
    WARDROBE.forEach((o, i) => {
      const g = new Group(), [cloth, trim] = o.wears[0].hung.map((color) => new MeshStandardMaterial({ color, roughness: 0.92 })), put = (geo: Mesh['geometry'], m: Material, x: number, yy: number, z: number, rx = 0) => { const e = new Mesh(geo, m); e.position.set(x, yy, z); e.rotation.x = rx; e.castShadow = e.receiveShadow = true; g.add(e); };
      // Edge on, as clothes hang: shoulders sloping either side of the hook
      put(new CylinderGeometry(0.005, 0.005, 0.09, 6), steel, 0, -0.04, 0); put(new RoundedBoxGeometry(0.085, 0.66 + (i % 3) * 0.04, 0.33, 4, 0.04), cloth, 0, -0.44 - (i % 3) * 0.02, 0); put(new RoundedBoxGeometry(0.095, 0.05, 0.2, 3, 0.022), trim, 0, -0.105, 0);
      for (const s of [-1, 1]) put(new RoundedBoxGeometry(0.075, 0.5, 0.1, 3, 0.035), cloth, 0.005, -0.38, s * 0.165, -s * 0.1);
      g.position.set(-W / 2 + 0.15 + i * ((W - 0.3) / (WARDROBE.length - 1)), TALL - 0.13, 0); g.rotation.y = (i % 2 ? 1 : -1) * 0.12;
      this.pieces.wardrobe.add((this.hangers[o.id] = g));
    });
    const mail = at(LETTERS.x, LETTERS.z), red = new MeshStandardMaterial({ color: '#b83a2c', roughness: 0.5 });
    // As they are here: the slot is on the street side, for the postman, and you empty it from a door round the back
    piece('letterbox', mail.x, y, mail.z, (add) => {
      add(new RoundedBoxGeometry(0.075, 1.02, 0.075, 1, 0.01), wood, 0, 0.5, 0); add(new RoundedBoxGeometry(0.4, 0.27, 0.23, 3, 0.025), red, 0, 1.14, 0); add(new RoundedBoxGeometry(0.45, 0.025, 0.3, 2, 0.01), wood, 0, 1.29, 0);
      add(new RoundedBoxGeometry(0.29, 0.03, 0.01, 1, 0.003), dark, 0, 1.2, 0.113); add(new RoundedBoxGeometry(0.31, 0.012, 0.035, 1, 0.004), steel, 0, 1.223, 0.125); add(new RoundedBoxGeometry(0.15, 0.05, 0.008, 1, 0.003), cream, 0, 1.09, 0.115);
      add(new RoundedBoxGeometry(0.32, 0.19, 0.006, 1, 0.002), dark, 0, 1.135, -0.1135);
    });
    piece('shut', mail.x, y, mail.z, (add) => { add(new RoundedBoxGeometry(0.33, 0.2, 0.014, 2, 0.005), red, 0, 1.135, -0.121); add(new RoundedBoxGeometry(0.05, 0.016, 0.016, 1, 0.005), steel, 0, 1.205, -0.133); });
    // Something in it: the door won't close
    piece('post', mail.x, y, mail.z, (add) => {
      add(new RoundedBoxGeometry(0.33, 0.014, 0.2, 2, 0.005), red, 0, 1.037, -0.215); add(new RoundedBoxGeometry(0.05, 0.016, 0.016, 1, 0.005), steel, 0, 1.026, -0.285);
      add(new RoundedBoxGeometry(0.23, 0.15, 0.006, 1, 0.002), white, -0.015, 1.125, -0.128, 0.07); add(new RoundedBoxGeometry(0.2, 0.13, 0.006, 1, 0.002), cream, 0.035, 1.115, -0.121, -0.1); add(new RoundedBoxGeometry(0.03, 0.036, 0.003, 1, 0.001), cloth, 0.066, 1.17, -0.133, 0.07);
    });
    for (const id of ['letterbox', 'shut', 'post']) this.pieces[id].rotation.y = mail.yaw;
    this.show([]); this.settle(0); this.post(false); this.hang([], 'today');
  }

  show(owned: string[]) { for (const id of ['furniture', 'sprinkler', 'greenhouse']) this.pieces[id].visible = owned.includes(id); }
  /** What's on the rail: everything of yours that you haven't got on. */
  hang(owned: string[], on: string) { for (const o of WARDROBE) this.hangers[o.id].visible = (!o.at || owned.includes(o.id)) && !o.wears.some((w) => w.id === on); }
  /** By the second chapter you've finally unpacked. */
  settle(chapter: number) { this.pieces.boxes.visible = this.pieces.case.visible = chapter < 1; }
  post(waiting: boolean) { this.pieces.post.visible = waiting; this.pieces.shut.visible = !waiting; }
}
