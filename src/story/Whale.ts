import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3, type Scene } from 'three';
import { ball, blend, limb, sculpt } from '../player/sculpt';

const AT = new Vector3(306, 0, -404), LEAP = 4.6;

/** She comes up three times: far off, closer, and then all the way out. */
export class Whale {
  private group = new Group();
  private body: Mesh | null = null;
  private spray: Mesh[] = [];
  private t = -1;
  private splash: () => void = () => {};
  private hits = 0;

  constructor(private scene: Scene) { this.group.visible = false; }

  private build() {
    const hull = blend(0.9, ball([0, 0, 1.2], [1.35, 1.2, 3.1]), ball([0, -0.1, -2], [0.85, 0.8, 2.6]), limb([0, 0, -3.6], [0, 0.15, -5.4], 0.42, 0.2)), form = blend(0.2, hull, blend(0.2, ball([0.95, 0.2, -6], [1.05, 0.12, 0.55]), ball([-0.95, 0.2, -6], [1.05, 0.12, 0.55])));
    const fins = blend(0.25, limb([1, -0.3, 1.6], [2.8, -0.9, 0.2], 0.28, 0.12), limb([-1, -0.3, 1.6], [-2.8, -0.9, 0.2], 0.28, 0.12)), g = sculpt(blend(0.25, blend(0.25, form, fins), limb([0, 1, -1.4], [0, 1.4, -1.9], 0.18, 0.08)), [-3.4, -1.9, -6.9], [3.4, 1.9, 4.8], 0.16), skin = new BufferGeometry();
    skin.setAttribute('position', new Float32BufferAttribute(g.pos, 3)); skin.setAttribute('normal', new Float32BufferAttribute(g.nor, 3)); skin.setIndex(g.idx);
    this.body = new Mesh(skin, new MeshStandardMaterial({ color: '#2f4351', roughness: 0.28, metalness: 0.05 }));
    this.body.castShadow = true;
    this.group.add(this.body);
    const drops = new MeshStandardMaterial({ color: '#f2f8f8', transparent: true, opacity: 0.8, roughness: 0.4 });
    for (let i = 0; i < 26; i++) { const m = new Mesh(new SphereGeometry(0.3 + (i % 4) * 0.14, 8, 6), drops); m.visible = false; this.spray.push(m); this.group.add(m); }
    this.scene.add(this.group);
  }

  surface(splash: () => void, at = AT, facing = -1.1) { if (!this.body) this.build(); this.splash = splash; this.t = 0; this.hits = 0; this.group.visible = true; this.group.position.copy(at); this.group.rotation.y = facing; }

  update(dt: number) {
    if (this.t < 0) return;
    this.t += dt;
    const n = Math.floor(this.t / LEAP), k = (this.t % LEAP) / 2.4, b = this.body!;
    if (n > 2) { this.t = -1; this.group.visible = false; return; }
    const high = [0.2, 0.7, 1.7][n], up = k < 1 ? Math.sin(k * Math.PI) : -1;
    b.position.set(0, -2.6 + up * (2.6 + high), -7 + Math.min(1, k) * 14);
    b.rotation.set(k < 1 ? -Math.cos(k * Math.PI) * (n === 2 ? 0.95 : 0.35) : 0.4, 0, n === 2 ? k * 1.1 : 0);
    const hit = n * 2 + (k > 0.82 ? 2 : k > 0.1 ? 1 : 0);
    if (hit > this.hits) { this.hits = hit; this.splash(); }
    const since = this.t % LEAP - 1.95, on = since > 0 && since < 1.5;
    this.spray.forEach((m, i) => { m.visible = on; if (!on) return; const a = i * 2.4, r = (0.8 + (i % 5) * 0.5) * (1 + since * 1.6), v = 3.4 + (i % 7) * (0.5 + n * 0.45); m.position.set(Math.cos(a) * r, v * since - 5 * since * since, 6 + Math.sin(a) * r); m.scale.setScalar(Math.max(0.05, 1 - since / 1.6)); });
  }
}
