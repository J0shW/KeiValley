import { IslandMap, scaleOf, type Frame, type Marks } from './IslandMap';

/** Metres across: as close as it goes, as far, and how much of the neighbourhood you see first. */
const CLOSEST = 110, WIDEST = 5200, NEARBY = 420;

/** The map in the notebook. Drag to look about; pinch, scroll or press the buttons to go closer. */
export class MapView {
  readonly root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private frame: Frame = { cx: 0, cz: 0, span: NEARBY, w: 0, h: 0 };
  private hands = new Map<number, { x: number; y: number }>();
  private due = false;
  private corner: HTMLButtonElement;

  /** `where` gives the present state of things. `corner` reads the small map's setting, or changes it. */
  constructor(private map: IslandMap, private where: () => Marks, private small: { get: () => boolean; flip: () => void }) {
    this.root.className = 'mapview';
    const set = (cls: string, all: [string, string, () => void][]) => {
      const box = document.createElement('div'); box.className = cls;
      const made = all.map(([label, says, act]) => { const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-label', says); b.onclick = () => { act(); this.draw(); }; box.append(b); return b; });
      this.root.append(box); return made;
    };
    this.root.append(this.canvas);
    set('zoom', [['+', 'Closer', () => this.zoom(1 / 1.6)], ['−', 'Further out', () => this.zoom(1.6)]]);
    set('go', [['Me', 'Where I am', () => this.home()], ['Island', 'The whole island', () => this.go(IslandMap.island)], ['Everywhere', 'Everywhere the roads go', () => this.go(IslandMap.region)]]);
    [this.corner] = set('corner', [['', 'The small map on screen', () => this.small.flip()]]);
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { e.preventDefault(); c.setPointerCapture(e.pointerId); this.hands.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); });
    for (const type of ['pointerup', 'pointercancel'] as const) c.addEventListener(type, (e) => this.hands.delete(e.pointerId));
    c.addEventListener('pointermove', (e) => this.drag(e));
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.offsetX, e.offsetY); }, { passive: false });
    new ResizeObserver(() => this.draw()).observe(this.root);
    addEventListener('keydown', (e) => { if (!this.root.isConnected || !this.root.offsetParent) return; if (['Equal', 'NumpadAdd'].includes(e.code)) this.zoom(1 / 1.4); if (['Minus', 'NumpadSubtract'].includes(e.code)) this.zoom(1.4); });
  }

  /** Around where you are. */
  home() { const { player } = this.where(); Object.assign(this.frame, { cx: player.x, cz: player.z, span: NEARBY }); }
  private go(s: { cx: number; cz: number; span: number }) { Object.assign(this.frame, { cx: s.cx, cz: s.cz, span: s.span }); }

  /** The point under (x, y) stays put. */
  private zoom(by: number, x = this.frame.w / 2, y = this.frame.h / 2) {
    const f = this.frame, was = scaleOf(f), dx = x - f.w / 2, dy = y - f.h / 2;
    f.span = Math.max(CLOSEST, Math.min(WIDEST, f.span * by));
    const now = scaleOf(f);
    f.cx += dx / was - dx / now; f.cz += dy / was - dy / now;
    this.draw();
  }
  private drag(e: PointerEvent) {
    const was = this.hands.get(e.pointerId); if (!was) return;
    const f = this.frame, now = { x: e.offsetX, y: e.offsetY }, other = [...this.hands].find(([id]) => id !== e.pointerId)?.[1], share = (other ? 0.5 : 1) / scaleOf(f);
    f.cx -= (now.x - was.x) * share; f.cz -= (now.y - was.y) * share;
    this.hands.set(e.pointerId, now);
    if (other) { const a = Math.hypot(was.x - other.x, was.y - other.y), b = Math.hypot(now.x - other.x, now.y - other.y); if (a > 10 && b > 10) this.zoom(a / b, (now.x + other.x) / 2, (now.y + other.y) / 2); }
    this.draw();
  }

  /** At most once a frame. */
  draw() {
    if (this.due) return;
    this.due = true;
    requestAnimationFrame(() => {
      this.due = false;
      const f = this.frame, w = this.root.clientWidth, h = this.root.clientHeight, k = Math.min(devicePixelRatio, 2.5);
      if (!w || !h) return;
      f.w = w; f.h = h;
      // Never lose sight of the land, or go past the top of the paper, where it's cut off
      const { cx, cz, span } = IslandMap.region;
      f.cx = Math.max(cx - span / 2, Math.min(cx + span / 2, f.cx)); f.cz = Math.max(cz - span / 2 + h / 2 / scaleOf(f), Math.min(cz + span / 2, f.cz));
      if (this.canvas.width !== Math.round(w * k) || this.canvas.height !== Math.round(h * k)) { this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k); }
      const g = this.canvas.getContext('2d')!;
      g.setTransform(k, 0, 0, k, 0, 0);
      this.map.land(g, f); this.map.marks(g, f, this.where());
      const on = this.small.get(); this.corner.textContent = `Small map: ${on ? 'on' : 'off'}`; this.corner.setAttribute('aria-pressed', String(on));
    });
  }
}
