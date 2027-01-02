import type { XZ } from '../world/layout';
import { CAST, type VillagerId } from '../people/cast';
import { onIsland, PLACES, SITES, QUAY, PIER } from '../world/layout';
import type { Terrain } from '../world/Terrain';

/** What's in view: the middle of it, how far across the shorter side goes in metres, and the size of the paper. */
export interface Frame { cx: number; cz: number; span: number; w: number; h: number }
interface At { x: number; z: number }
export interface Marks { player: At; yaw: number; driving: boolean; truck: At; /** Yours, if you have one and it's standing about somewhere. */ bike?: At | null; people: { id: VillagerId; x: number; z: number }[]; goals: (At & { on: boolean })[]; way?: readonly XZ[] }
interface Sheet { span: number; cx: number; cz: number; whole: boolean }

const ISLAND_SHEET: Sheet = { span: 720, cx: 78, cz: -84, whole: false }, REGION_SHEET: Sheet = { span: 4260, cx: 640, cz: -1190, whole: true };
const SIZE = 900;
export const HOUSE = SITES.find((s) => s.id === 'home');
const BANDS = [[150, 133, 101], [110, 114, 76], [101, 106, 70], [91, 98, 65], [81, 89, 60], [72, 81, 56], [64, 73, 52]];
export const scaleOf = (f: Frame) => Math.min(f.w, f.h) / f.span;

/** The island in low light: dark land and water, pale roads, and lettering that stands off it. */
export class IslandMap {
  private kept = new Map<Sheet, { c: HTMLCanvasElement; /** Made once the far country was all known. */ whole: boolean }>();
  constructor(private terrain: Terrain) {}

  /** The whole of a sheet, in one go. */
  static readonly island = ISLAND_SHEET;
  static readonly region = REGION_SHEET;

  /** Sea, sand and hills, with nothing drawn on them. */
  private ground(cx: number, cz: number, span: number, n: number, whole: boolean) {
    const T = this.terrain, c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!, img = g.createImageData(n, n);
    const high = (x: number, z: number) => (whole ? T.roughAt(x, z) : T.heightAt(x, z)), lean = whole ? 9 : 2, steps = whole ? 26 : 9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * span + cx, z = ((j + 0.5) / n - 0.5) * span + cz, h = high(x, z);
      let col: number[];
      if (h < 0) col = h > -0.9 ? [92, 114, 116] : h > -3 ? [74, 97, 102] : [60, 82, 90];
      else {
        const b = h < 2 ? 0 : Math.min(6, 1 + Math.floor((h - 2) / steps)), lit = Math.max(-1, Math.min(1, (high(x - lean, z - lean) - h) * (whole ? -0.12 : -0.35)));
        col = BANDS[b].map((v) => v * (1 + lit * 0.2));
      }
      img.data.set([col[0], col[1], col[2], 255], (j * n + i) * 4);
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  /** The far country is all known. */
  get sure() { return this.terrain.charted; }
  /** Draw both ahead of time, while nobody is waiting. */
  warm() { this.sheet(ISLAND_SHEET); this.sheet(REGION_SHEET); }
  private sheet(s: Sheet) {
    const old = this.kept.get(s), whole = !s.whole || this.terrain.charted;
    if (old && (old.whole || !whole)) return old.c;
    const c = this.ground(s.cx, s.cz, s.span, SIZE, s.whole);
    this.kept.set(s, { c, whole });
    return c;
  }

  /** Land, fields, rivers, roads and roofs, at any size. The lines are drawn afresh, so they stay sharp close up. */
  land(g: CanvasRenderingContext2D, f: Frame) {
    const T = this.terrain, s = scaleOf(f), px = (x: number) => (x - f.cx) * s + f.w / 2, pz = (z: number) => (z - f.cz) * s + f.h / 2;
    const x0 = f.cx - f.w / 2 / s, x1 = f.cx + f.w / 2 / s, z0 = f.cz - f.h / 2 / s, z1 = f.cz + f.h / 2 / s, inside = (x: number, z: number, m: number) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
    g.fillStyle = 'rgb(60,82,90)'; g.fillRect(0, 0, f.w, f.h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const q of [REGION_SHEET, ISLAND_SHEET]) {
      if (q.cx - q.span / 2 > x1 || q.cx + q.span / 2 < x0 || q.cz - q.span / 2 > z1 || q.cz + q.span / 2 < z0) continue;
      if (q === ISLAND_SHEET && s < 0.25) continue;
      // The island's own sheet stops at its edges, where the bridge goes on
      if (q === REGION_SHEET && x0 > ISLAND_SHEET.cx - 350 && x1 < ISLAND_SHEET.cx + 350 && z0 > ISLAND_SHEET.cz - 350 && z1 < ISLAND_SHEET.cz + 350) continue;
      g.drawImage(this.sheet(q), px(q.cx - q.span / 2), pz(q.cz - q.span / 2), q.span * s, q.span * s);
    }
    g.fillStyle = '#8d9468';
    g.beginPath();
    for (const p of T.land.paddies) if (inside(p.x, p.z, 40)) { for (let i = 0; i < p.edge.length; i += 2) g[i ? 'lineTo' : 'moveTo'](px(p.edge[i]), pz(p.edge[i + 1])); g.closePath(); }
    g.fill();
    g.fillStyle = '#8b8375';
    g.fillRect(px(QUAY.x0), pz(QUAY.z0), (QUAY.x1 - QUAY.x0) * s, (QUAY.z1 - QUAY.z0) * s);
    g.fillRect(px(PIER.x - 2.2), pz(PIER.z0), 4.4 * s, (PIER.z1 - PIER.z0) * s);
    g.lineCap = g.lineJoin = 'round';
    /** Follow a line, leaving out what's off the paper and what's too close together to see. */
    const trace = (line: { count: number; at(i: number): At }, closed = false, skip: (i: number) => boolean = () => false) => {
      const a = line.at(0), b = line.at(1), step = Math.max(1, Math.floor(2 / (Math.hypot(b.x - a.x, b.z - a.z) * s || 1))), n = closed ? line.count + 1 : line.count;
      g.beginPath();
      let pen = false;
      for (let i = 0; i < n; i = i === n - 1 ? n : Math.min(n - 1, i + step)) { const p = line.at(i % line.count); if (skip(i) || !inside(p.x, p.z, 40 + step * 4)) { pen = false; continue; } if (pen) g.lineTo(px(p.x), pz(p.z)); else g.moveTo(px(p.x), pz(p.z)); pen = true; }
      g.stroke();
    };
    g.strokeStyle = '#5d7f88'; g.lineWidth = Math.max(1.8, Math.min(18, 9 * s));
    for (const r of T.land.rivers) trace(r);
    const near = s > 0.3;
    for (const pass of [0, 1]) for (const r of T.roads) {
      const paved = r.def.kind === 'paved', w = Math.max(near ? (paved ? 3.4 : 2.4) : r.def.mainland ? 3 : 1.5, (paved ? 5.4 : 3.6) * s), bores = T.land.spans.filter((q) => q.road === r && q.kind === 'tunnel');
      g.setLineDash(pass && !paved && near ? [w, w * 1.6] : []);
      g.lineWidth = pass ? w * 0.62 : w;
      g.strokeStyle = pass ? (paved ? '#f6e9d2' : '#cdb78e') : '#2f2518';
      const dash = Math.max(8, Math.round(9 / s)), bare = Math.round(dash * 0.57);
      trace(r, r.def.closed, (i) => bores.some((q) => i > q.from && i < q.to && i % dash < bare));
    }
    g.setLineDash([]);
    g.fillStyle = '#2b1f16';
    const size = Math.max(near ? 0.75 : 0.32, s);
    for (const b of T.land.sites) if (!['field', 'sunflowers', 'garden', 'pond'].includes(b.kind) && inside(b.x, b.z, 12)) { g.save(); g.translate(px(b.x), pz(b.z)); g.rotate(-b.rot); g.fillRect(-3.6 * size, -2.9 * size, 7.2 * size, 5.8 * size); g.restore(); }
  }

  /** Names, people, where you're going, and where you are. Always the same size, however close in. */
  marks(g: CanvasRenderingContext2D, f: Frame, o: Marks) {
    const s = scaleOf(f), px = (x: number) => (x - f.cx) * s + f.w / 2, pz = (z: number) => (z - f.cz) * s + f.h / 2, seen = (p: At) => { const x = px(p.x), y = pz(p.z); return x > -8 && x < f.w + 8 && y > -8 && y < f.h + 8; };
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const you = { x: px(o.player.x), y: pz(o.player.z) }, taken: number[][] = [[you.x, you.y, 15]];
    const write = (text: string, x: number, y: number, size: number, color: string, tries = [0, 15, -29, 30, -44]) => {
      g.font = `600 ${size}px Shippori, 'Hiragino Mincho ProN', serif`;
      const w = g.measureText(text).width / 2 + 3, tx = Math.max(w + 4, Math.min(f.w - w - 4, x));
      for (const dy of tries) {
        const ty = y + dy;
        if (taken.some(([a, b, r]) => Math.abs(a - tx) < r + w && Math.abs(b - ty) < size)) continue;
        taken.push([tx, ty, w]);
        g.lineWidth = 3.6; g.strokeStyle = '#1f160ed0'; g.strokeText(text, tx, ty);
        g.fillStyle = color; g.fillText(text, tx, ty);
        return;
      }
    };
    if (o.way && o.way.length > 1) trace(g, o.way, px, pz, 4.4);
    const near = s > 0.3;
    if (s > 0.36) for (const p of o.people) if (seen(p)) taken.push([px(p.x), pz(p.z), 6]);
    // Your own two things: where you live, and where you left the truck. Parked at home, they stand side by side
    const home = HOUSE && { x: px(HOUSE.x), y: pz(HOUSE.z) + 7 }, left = { x: px(o.truck.x), y: pz(o.truck.z) };
    if (home) {
      const dx = left.x - home.x || -1, dy = left.y - home.y, d = Math.hypot(dx, dy);
      if (d < 24) { left.x = home.x + dx / d * 24; left.y = home.y + dy / d * 24; }
      taken.push([home.x, home.y, 11]);
    }
    if (!o.driving) taken.push([left.x, left.y, 12]);
    if (!near) write('Shiomi Island', px(78), pz(330), 14, '#fff7ea');
    for (const p of [...PLACES].sort((a, b) => b.r - a.r)) if (seen(p) && (near || !onIsland(p))) { const town = p.r > 85; write(p.name, px(p.x), pz(p.z) - 14, town ? 18 : 14, town ? '#fff7ea' : '#f0e2ca'); }
    // Before the neighbours' names, so these two get the room
    if (near && home && HOUSE && seen(HOUSE)) write('Home', home.x, home.y + 17, 12, '#fff7ea', [0, 7, 15, 30]);
    if (near && !o.driving && seen(o.truck)) write('Truck', left.x, left.y + 17, 12, '#fff7ea', [0, -35, 15, -50]);
    if (s > 0.36) for (const p of o.people) {
      if (!seen(p)) continue;
      const x = px(p.x), y = pz(p.z);
      g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.fillStyle = '#8cc3da'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fbf5e4'; g.stroke();
      write(CAST.find((v) => v.id === p.id)!.name, x, y + 13, 12, '#bfe0ee');
    }
    // The ones you aren't following, then what's yours, then the red one over the lot
    const goals = o.goals.filter((t) => !Number.isNaN(t.x) && seen(t)), pins = (on: boolean) => { for (const t of goals) if (t.on === on) pin(g, px(t.x), pz(t.z), on); };
    pins(false);
    if (HOUSE && home && seen(HOUSE)) house(g, home.x, home.y);
    if (o.bike && seen(o.bike)) cycle(g, px(o.bike.x), pz(o.bike.z));
    if (!o.driving && seen(o.truck)) parked(g, left.x, left.y);
    pins(true);
    g.beginPath(); g.arc(you.x, you.y, 21, 0, 7); g.fillStyle = '#fff0d626'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff0d6a0'; g.stroke();
    arrow(g, you.x, you.y, Math.PI - o.yaw, 1.25);
  }

  /** A square of land by itself, for the small map to slide about under its window. */
  patch(cx: number, cz: number, span: number, size: number) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = size;
    this.land(g, { cx, cz, span, w: size, h: size });
    return c;
  }
}

export const pin = (g: CanvasRenderingContext2D, x: number, y: number, on: boolean) => {
  g.beginPath(); g.arc(x, y - 13, 7.5, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath();
  g.fillStyle = on ? '#e0663a' : '#9c8d76'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fbf5e4'; g.stroke();
  g.beginPath(); g.arc(x, y - 13, 2.6, 0, 7); g.fillStyle = '#fbf5e4'; g.fill();
};
const ink = (g: CanvasRenderingContext2D, fill: string) => { g.fillStyle = fill; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#1f160e'; g.stroke(); };
/** Where you live. */
export const house = (g: CanvasRenderingContext2D, x: number, y: number, k = 1) => {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round';
  // A pale edge round the lot, so it stands out from the roofs and roads
  g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, -9); g.lineTo(10, 0); g.lineTo(7, 0); g.lineTo(7, 8); g.lineTo(-7, 8); g.lineTo(-7, 0); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#1f160ec0'; g.stroke();
  g.beginPath(); g.rect(-6.5, -1, 13, 9); ink(g, '#fffaf0');
  g.beginPath(); g.rect(-1.8, 2.6, 3.6, 5.4); g.fillStyle = '#1f160e'; g.fill();
  g.beginPath(); g.moveTo(-10, 0.4); g.lineTo(0, -9); g.lineTo(10, 0.4); g.closePath(); ink(g, '#e0663a');
  g.restore();
};
/** The bike, the same way round. */
export const cycle = (g: CanvasRenderingContext2D, x: number, y: number, k = 1) => {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
  const frame = () => { g.beginPath(); g.moveTo(-5.5, 3); g.lineTo(-3.5, -2.5); g.lineTo(1.5, -1.5); g.lineTo(3.6, -5.5); g.lineTo(5.8, 3); g.moveTo(-6.5, -3); g.lineTo(-1, -3); g.moveTo(1.8, -6); g.lineTo(4.4, -5.5); }, wheels = (r: number) => { for (const at of [-5.5, 5.8]) { g.beginPath(); g.arc(at, 3.2, r, 0, 7); g.stroke(); } };
  g.strokeStyle = '#1f160ec0'; g.lineWidth = 5.5; frame(); g.stroke(); wheels(3.1); g.strokeStyle = '#fffaf0'; g.lineWidth = 1.8; wheels(3.1); g.strokeStyle = '#ef6a4c'; g.lineWidth = 2.6; frame(); g.stroke(); g.restore();
};
/** The truck, from the side, with nobody in it. */
export const parked = (g: CanvasRenderingContext2D, x: number, y: number, k = 1) => {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round';
  const body = () => { g.beginPath(); g.moveTo(-11, 4.5); g.lineTo(-11, -1.5); g.lineTo(2, -1.5); g.lineTo(2, -7); g.lineTo(8, -7); g.lineTo(10.5, -1); g.lineTo(10.5, 4.5); g.closePath(); };
  body(); g.lineWidth = 4; g.strokeStyle = '#1f160ec0'; g.stroke(); body(); ink(g, '#fff');
  g.beginPath(); g.moveTo(4, -5.2); g.lineTo(7, -5.2); g.lineTo(8.6, -1.2); g.lineTo(4, -1.2); g.closePath(); g.fillStyle = '#7fb0c4'; g.fill();
  for (const at of [-6.5, 6]) { g.beginPath(); g.arc(at, 5, 2.9, 0, 7); g.fillStyle = '#1f160e'; g.fill(); g.beginPath(); g.arc(at, 5, 1.1, 0, 7); g.fillStyle = '#fbf5e4'; g.fill(); }
  g.restore();
};
/** You. Points up the paper until it's turned. */
export const arrow = (g: CanvasRenderingContext2D, x: number, y: number, turn: number, k = 1) => {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k);
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3.5); g.lineTo(-7, 7); g.closePath();
  g.fillStyle = '#fff7ea'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#1f160e'; g.stroke(); g.restore();
};

/** The way there, along the roads. `reach` leaves off once it's this many metres from the start. */
export function trace(g: CanvasRenderingContext2D, way: readonly XZ[], px: (x: number) => number, pz: (z: number) => number, wide: number, reach = Infinity) {
  const [x0, z0] = way[0];
  g.beginPath(); g.moveTo(px(x0), pz(z0));
  for (const [x, z] of way) { g.lineTo(px(x), pz(z)); if (Math.hypot(x - x0, z - z0) > reach) break; }
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = wide + 2.6; g.strokeStyle = '#1f160eb0'; g.stroke(); g.lineWidth = wide; g.strokeStyle = '#ffb877'; g.stroke();
}
