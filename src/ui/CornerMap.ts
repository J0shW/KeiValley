import type { XZ } from '../world/layout';
import { arrow, cycle, house, HOUSE, parked, trace, type IslandMap } from './IslandMap';

/** Metres across the window, across the piece of land kept behind it, and how far you go before it needs another. */
const SPAN = 300, KEPT = 620, SLACK = 140;
/** Seconds between drawings: it doesn't have to be smoother than the eye can follow. */
const EVERY = 1 / 24;
interface At { x: number; z: number }

/** The small round one on screen. Whatever is ahead of you is at the top. */
export class CornerMap {
  private root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private land: HTMLCanvasElement | null = null;
  private mid = { x: 0, z: 0 };
  private wide = 0; private scale = 1;
  private wait = 0;
  private shown = false;
  private sure = false;

  constructor(private map: IslandMap, onTap: () => void) {
    this.root.id = 'corner'; this.root.append(this.canvas);
    this.root.addEventListener('click', onTap);
    document.body.append(this.root);
    new ResizeObserver(() => { this.wide = 0; }).observe(this.root);
  }

  show(on: boolean) { if (on === this.shown) return; this.shown = on; document.body.classList.toggle('mapped', on); this.wait = 0; }

  /** `ahead` is the way the view faces, and `facing` the way you do. */
  update(dt: number, at: At, ahead: number, facing: number, truck: At | null, goal: At | null, way: readonly XZ[] = [], bike: At | null = null) {
    if (!this.shown || (this.wait -= dt) > 0) return;
    this.wait = EVERY;
    if (!this.wide) {
      this.wide = this.root.clientWidth; if (!this.wide) return;
      this.scale = Math.min(devicePixelRatio, 2.5); this.canvas.width = this.canvas.height = Math.round(this.wide * this.scale); this.land = null;
    }
    const w = this.wide, s = w / SPAN, half = w / 2, size = KEPT * s;
    // Drawn before the far country was known, so it may be nothing but sea
    if (!this.sure && this.map.sure) this.land = null;
    if (!this.land || Math.max(Math.abs(at.x - this.mid.x), Math.abs(at.z - this.mid.z)) > SLACK) { this.sure = this.map.sure; this.mid = { x: at.x, z: at.z }; this.land = this.map.patch(at.x, at.z, KEPT, Math.round(size * this.scale)); }
    const g = this.canvas.getContext('2d')!, turn = ahead - Math.PI;
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.clearRect(0, 0, w, w);
    g.save(); g.beginPath(); g.arc(half, half, half, 0, 7); g.clip();
    g.translate(half, half); g.rotate(turn);
    g.drawImage(this.land, (this.mid.x - at.x) * s - size / 2, (this.mid.z - at.z) * s - size / 2, size, size);
    g.restore();
    /** Where something goes, brought in to the rim if it's further off than that. */
    const place = (p: At, rim: number) => { const x = (p.x - at.x) * s, y = (p.z - at.z) * s, a = x * Math.cos(turn) - y * Math.sin(turn), b = x * Math.sin(turn) + y * Math.cos(turn), d = Math.hypot(a, b), k = d > rim ? rim / d : 1; return [half + a * k, half + b * k, k] as const; };
    if (way.length > 1) {
      g.save(); g.beginPath(); g.arc(half, half, half, 0, 7); g.clip(); g.translate(half, half); g.rotate(turn); trace(g, way, (x) => (x - at.x) * s, (z) => (z - at.z) * s, 3.4, SPAN); g.restore();
    }
    const near = HOUSE && Math.hypot(HOUSE.x - at.x, HOUSE.z - at.z) * s < half - 8, [hx, hy] = near ? place(HOUSE!, half) : [-99, -99];
    if (near) house(g, hx, hy, 0.72);
    if (bike) { const [x, y] = place(bike, half - 10); cycle(g, x, y, 0.75); }
    if (truck) { let [x, y] = place(truck, half - 10); const d = Math.hypot(x - hx, y - hy) || 1; if (d < 17) { x = hx + (x - hx) / d * 17; y = hy + (y - hy) / d * 17; } parked(g, x, y, 0.75); }
    if (goal) { const [x, y] = place(goal, half - 8); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = '#e0663a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fbf5e4'; g.stroke(); }
    const [nx, ny] = [half + Math.sin(turn) * (half - 9), half - Math.cos(turn) * (half - 9)];
    g.font = "600 13px Shippori, serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#1f160ec0'; g.strokeText('N', nx, ny); g.fillStyle = '#fff7ea'; g.fillText('N', nx, ny);
    arrow(g, half, half, ahead - facing, 0.85);
  }
}
