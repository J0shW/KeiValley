import { tall } from '../core/home';
import { CanvasTexture, Group, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { canvasTexture } from '../world/textures';
import type { VillagerId } from './cast';
import type { Villager } from './Villager';

type Mark = 'offer' | 'story' | 'ready';

/** Anyone with something to say, and somewhere to say it from. */
export type Speaker = Pick<Villager, 'position' | 'tall' | 'indoors' | 'talking'>;

/** Over people's heads: a mark when they want you, and whatever they've just said out loud. */
export class Bubbles {
  private marks = new Map<VillagerId, Sprite>();
  private icons: Record<Mark, CanvasTexture> = { offer: icon('…', '#fbf5e4', '#33413d'), story: icon('!', '#c8412e', '#fff6e2'), ready: icon('✓', '#fbf5e4', '#3f7a52') };
  private said: { el: HTMLElement; v: Speaker; t: number }[] = [];
  private layer = document.createElement('div');

  constructor(scene: Scene, private villagers: Map<VillagerId, Villager>) {
    const group = new Group();
    for (const [id, v] of villagers) {
      const s = new Sprite(new SpriteMaterial({ map: this.icons.offer, depthWrite: false, transparent: true }));
      s.scale.setScalar(0.36); s.visible = false;
      this.marks.set(id, s); group.add(s);
      scene.add(v.model.group);
    }
    scene.add(group);
    this.layer.id = 'said';
    document.body.append(this.layer);
  }

  say(v: Speaker, text: string) {
    const old = this.said.findIndex((s) => s.v === v);
    if (old >= 0) this.drop(old); else if (this.said.length > 2) this.drop(0);
    const el = document.createElement('p');
    el.textContent = text; el.style.opacity = '0'; // until it's known where
    this.layer.append(el);
    this.said.push({ el, v, t: 2.4 + text.length * 0.045 });
  }
  private drop(i: number) { this.said[i].el.remove(); this.said.splice(i, 1); }

  update(dt: number, time: number, camera: PerspectiveCamera, eye: Vector3, markFor: (id: VillagerId) => Mark | null) {
    const at = new Vector3();
    for (const [id, s] of this.marks) {
      const v = this.villagers.get(id)!, m = markFor(id);
      s.visible = !!m && !v.talking && !v.indoors && v.position.distanceTo(eye) < 70 && !this.said.some((q) => q.v === v);
      if (!s.visible) continue;
      s.material.map = this.icons[m!];
      s.position.copy(v.position).setY(v.position.y + v.tall + 0.34 + Math.sin(time * 2.2) * 0.03);
    }
    for (let i = this.said.length - 1; i >= 0; i--) {
      const s = this.said[i];
      at.copy(s.v.position).setY(s.v.position.y + s.v.tall + 0.2);
      const far = at.distanceTo(camera.position);
      at.project(camera);
      if ((s.t -= dt) < 0 || s.v.indoors || s.v.talking || at.z > 1 || far > 32) { this.drop(i); continue; }
      const half = s.el.offsetWidth / 2 + 8, x = ((at.x + 1) / 2) * innerWidth;
      s.el.style.transform = `translate(-50%, -100%) translate(${Math.abs(at.x) < 1.15 ? Math.max(half, Math.min(innerWidth - half, x)) : x}px, ${((1 - at.y) / 2) * tall()}px) scale(${Math.max(0.72, Math.min(1, 9 / far)).toFixed(2)})`;
      s.el.style.opacity = String(Math.min(1, s.t * 3));
    }
  }
}

const icon = (mark: string, paper: string, ink: string): CanvasTexture => canvasTexture(128, 128, (g) => {
  g.fillStyle = paper; g.strokeStyle = 'rgba(51,65,61,.35)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(52, 88); g.lineTo(64, 114); g.lineTo(78, 88); g.fill();
  g.beginPath(); g.roundRect(18, 14, 92, 76, 24); g.fill();
  g.fillStyle = g.strokeStyle = ink; g.lineCap = g.lineJoin = 'round';
  if (mark === '…') for (const x of [43, 64, 85]) { g.beginPath(); g.arc(x, 52, 7, 0, 7); g.fill(); }
  else if (mark === '!') { g.lineWidth = 13; g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 54); g.stroke(); g.beginPath(); g.arc(64, 74, 7.5, 0, 7); g.fill(); }
  else { g.lineWidth = 11; g.beginPath(); g.moveTo(44, 53); g.lineTo(58, 67); g.lineTo(86, 37); g.stroke(); }
});
