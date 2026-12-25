import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Material, type Scene } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SITES } from '../world/layout';
import type { Terrain } from '../world/Terrain';
import { greenhouseFrame } from './Garden';

/** Improvements to the house that appear once you've bought them. */
export class HomeYard {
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
    this.show([]);
  }

  show(owned: string[]) { for (const id in this.pieces) this.pieces[id].visible = owned.includes(id); }
}
