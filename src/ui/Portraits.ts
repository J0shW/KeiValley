import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { CAST, type VillagerId } from '../people/cast';
import type { Villager } from '../people/Villager';

const SIZE = 168;
const BACKS = ['#c9d6c2', '#e3cfa8', '#bcd0d6', '#dfc1b0', '#cfc8dc'];

/** Little painted likenesses for the notebook and for whoever is speaking. Drawn once each, when first wanted. */
export class Portraits {
  private done = new Map<VillagerId, Promise<HTMLCanvasElement>>();
  private scene = new Scene();
  private camera = new PerspectiveCamera(14, 1, 0.1, 10);

  constructor(private renderer: WebGLRenderer, private villagers: Map<VillagerId, Villager>) {
    const sun = new DirectionalLight('#fff0d8', 2.6), rim = new DirectionalLight('#bcd4e8', 1.1);
    sun.position.set(1.4, 1.6, 2.2); rim.position.set(-2, 1, -1);
    this.scene.add(new HemisphereLight('#f2f4f0', '#a08a70', 1.9), sun, rim);
  }

  /** A fresh image of someone, filled in as soon as their body has arrived. */
  of(id: VillagerId): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = out.height = SIZE;
    out.className = 'portrait';
    let likeness = this.done.get(id);
    if (!likeness) {
      const m = this.villagers.get(id)!.model;
      this.done.set(id, (likeness = Promise.all([m.sketch(), m.refine()]).then(() => { if (!m.here) this.done.delete(id); return this.paint(id); })));
    }
    void likeness.then((c) => out.getContext('2d')!.drawImage(c, 0, 0));
    return out;
  }

  private paint(id: VillagerId) {
    const n = CAST.findIndex((c) => c.id === id), { look } = CAST[n], c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const model = this.villagers.get(id)!.model, { group } = model, home = group.parent, was = { visible: group.visible, p: group.position.clone(), ry: group.rotation.y }, tall = (look.height ?? 1) * (look.child ? 0.72 : 1), r = this.renderer;
    model.pose(true);
    this.scene.background = new Color(BACKS[n % BACKS.length]);
    this.scene.add(group);
    group.visible = true; group.position.set(0, 0, 0); group.rotation.y = 0.3;
    this.camera.position.set(0, 1.52 * tall, 2.35 * tall);
    this.camera.lookAt(0, 1.485 * tall, 0);
    // Borrow a corner of the main canvas; the next frame paints over it
    const k = r.getPixelRatio(), h = r.domElement.height, side = Math.min(SIZE, h, r.domElement.width);
    r.setScissorTest(true);
    r.setViewport(0, 0, side / k, side / k); r.setScissor(0, 0, side / k, side / k);
    r.render(this.scene, this.camera);
    c.getContext('2d')!.drawImage(r.domElement, 0, h - side, side, side, 0, 0, SIZE, SIZE);
    r.setScissorTest(false);
    r.setViewport(0, 0, r.domElement.width / k, r.domElement.height / k);
    model.pose(false);
    group.visible = was.visible; group.position.copy(was.p); group.rotation.y = was.ry;
    home?.add(group);
    return c;
  }
}
