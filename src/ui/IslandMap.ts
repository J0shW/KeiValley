import { CAST, type VillagerId } from '../people/cast';
import { onIsland, PLACES, QUAY, PIER } from '../world/layout';
import type { Terrain } from '../world/Terrain';

const SIZE = 900;
/** Somewhere to look at: the island by itself, or everything the roads reach. */
interface Sheet { span: number; cx: number; cz: number; whole: boolean }
const ISLAND_SHEET: Sheet = { span: 720, cx: 78, cz: -84, whole: false }, REGION_SHEET: Sheet = { span: 4260, cx: 640, cz: -1190, whole: true };
const BANDS = [[222, 205, 160], [178, 196, 128], [158, 182, 112], [137, 167, 98], [118, 152, 88], [102, 137, 80], [90, 123, 74]];

/** The sort of map you'd find on a board at a roadside station: flat colours, big lettering, slightly proud. */
export class IslandMap {
  private kept = new Map<Sheet, HTMLCanvasElement>();
  constructor(private terrain: Terrain) {}

  private background(s: Sheet) {
    const old = this.kept.get(s);
    if (old) return old;
    const c = document.createElement('canvas'), T = this.terrain;
    if (!s.whole || T.charted) this.kept.set(s, c);
    c.width = c.height = SIZE;
    const g = c.getContext('2d')!, img = g.createImageData(SIZE, SIZE), { span, cx, cz } = s;
    const px = (x: number) => ((x - cx) / span + 0.5) * SIZE, pz = (z: number) => ((z - cz) / span + 0.5) * SIZE, len = (v: number) => (v / span) * SIZE;
    const high = (x: number, z: number) => (s.whole ? T.roughAt(x, z) : T.heightAt(x, z)), lean = s.whole ? 9 : 2, steps = s.whole ? 26 : 9;
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const x = (i / SIZE - 0.5) * span + cx, z = (j / SIZE - 0.5) * span + cz, h = high(x, z), k = (j * SIZE + i) * 4, edge = !s.whole && Math.max(Math.abs(x - cx), Math.abs(z - cz)) > 350;
      let col: number[];
      if (h < 0 || edge) { const near = !edge && h > -0.9; col = near ? [172, 211, 213] : h > -3 && !edge ? [146, 194, 203] : [128, 180, 193]; }
      else {
        const b = h < 2 ? 0 : Math.min(6, 1 + Math.floor((h - 2) / steps)), lit = Math.max(-1, Math.min(1, (high(x - lean, z - lean) - h) * (s.whole ? -0.12 : -0.35)));
        col = BANDS[b].map((v) => v * (1 + lit * 0.13));
      }
      img.data.set([col[0], col[1], col[2], 255], k);
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = '#c4d6b4';
    for (const p of T.land.paddies) g.fillRect(px(p.x0), pz(p.z0), len(p.x1 - p.x0), len(p.z1 - p.z0));
    g.fillStyle = '#d5cfbf';
    g.fillRect(px(QUAY.x0), pz(QUAY.z0), len(QUAY.x1 - QUAY.x0), len(QUAY.z1 - QUAY.z0));
    g.fillRect(px(PIER.x - 2.2), pz(PIER.z0), len(4.4), len(PIER.z1 - PIER.z0));
    g.lineCap = g.lineJoin = 'round';
    if (s.whole) for (const r of T.land.rivers) { g.beginPath(); for (let i = 0; i < r.count; i += 6) { const p = r.at(i); g.lineTo(px(p.x), pz(p.z)); } g.lineWidth = 4; g.strokeStyle = '#92c2cb'; g.stroke(); }
    for (const pass of [0, 1]) for (const r of T.roads) {
      g.beginPath();
      const bores = T.land.spans.filter((q) => q.road === r && q.kind === 'tunnel'), dash = s.whole ? [30, 17] : [12, 7];
      let gap = true;
      for (let i = 0; i < r.count; i++) { const p = r.at(i); if (bores.some((q) => i > q.from && i < q.to && i % dash[0] < dash[1])) { gap = true; continue; } if (!gap) g.lineTo(px(p.x), pz(p.z)); else g.moveTo(px(p.x), pz(p.z)); gap = false; }
      if (r.def.closed) g.closePath();
      const paved = r.def.kind === 'paved', w = s.whole ? (r.def.mainland ? 6 : 2.6) : paved ? 6 : 4;
      g.setLineDash(pass && !paved && !s.whole ? [5, 5] : []);
      g.lineWidth = pass ? w * 0.6 : w;
      g.strokeStyle = pass ? (paved ? '#fffaf0' : '#f2e2b8') : '#8d8265';
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = '#8c4a38';
    const size = s.whole ? 0.5 : 1;
    for (const b of T.land.sites) if (!['field', 'sunflowers', 'garden', 'pond'].includes(b.kind)) { g.save(); g.translate(px(b.x), pz(b.z)); g.rotate(-b.rot); g.fillRect(-4.2 * size, -3.4 * size, 8.4 * size, 6.8 * size); g.restore(); }
    return c;
  }

  draw(o: { player: { x: number; z: number }; yaw: number; truck: { x: number; z: number }; people: { id: VillagerId; x: number; z: number }[]; goals: { x: number; z: number; on: boolean }[] }, whole: boolean) {
    const sheet = whole ? REGION_SHEET : ISLAND_SHEET, px = (x: number) => ((x - sheet.cx) / sheet.span + 0.5) * SIZE, pz = (z: number) => ((z - sheet.cz) / sheet.span + 0.5) * SIZE, seen = (p: { x: number; z: number }) => whole || (Math.abs(p.x - sheet.cx) < sheet.span / 2 && Math.abs(p.z - sheet.cz) < sheet.span / 2);
    const c = document.createElement('canvas'), k = 2;
    c.width = c.height = SIZE * k;
    c.className = 'map';
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.drawImage(this.background(sheet), 0, 0, SIZE, SIZE);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const taken: number[][] = [];
    const write = (text: string, x: number, y: number, size: number, color: string, always = false) => {
      g.font = `600 ${size}px 'Avenir Next', 'Nunito Sans', 'Segoe UI', sans-serif`;
      const w = g.measureText(text).width / 2 + 3;
      const tx = Math.max(w + 4, Math.min(SIZE - w - 4, x));
      for (const dy of [0, 15, -29, 30, -44]) {
        const ty = y + dy;
        if (!always && taken.some(([a, b, r]) => Math.abs(a - tx) < r + w && Math.abs(b - ty) < size)) continue;
        taken.push([tx, ty, w]);
        g.lineWidth = 3.4; g.strokeStyle = '#fbf5e4e6'; g.strokeText(text, tx, ty);
        g.fillStyle = color; g.fillText(text, tx, ty);
        return;
      }
    };
    if (whole) {
      write('Minato', px(90), pz(120), 17, '#33413d', true);
      write('Shiomi Island', px(78), pz(330), 13, '#5b6a66', true);
    }
    for (const p of [...PLACES].sort((a, b) => b.r - a.r)) if (whole ? !onIsland(p) : seen(p)) { const town = whole && p.r > 85; write(p.name, px(p.x), pz(p.z) - (p.r > 40 && !whole ? 0 : 14), town ? 17 : 13.5, town ? '#33413d' : '#5b6a66', !whole || town); }
    // The one being followed goes on last, in red, over the others
    for (const t of [...o.goals].filter((t) => !Number.isNaN(t.x) && seen(t)).sort((a, b) => +a.on - +b.on)) {
      const x = px(t.x), y = pz(t.z);
      g.beginPath(); g.arc(x, y - 13, 7.5, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath();
      g.fillStyle = t.on ? '#c8412e' : '#8a7f6c'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fbf5e4'; g.stroke();
      g.beginPath(); g.arc(x, y - 13, 2.6, 0, 7); g.fillStyle = '#fbf5e4'; g.fill();
    }
    if (!whole) for (const p of o.people) {
      if (!seen(p)) continue;
      const x = px(p.x), y = pz(p.z);
      g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.fillStyle = '#3f6f8f'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fbf5e4'; g.stroke();
      write(CAST.find((v) => v.id === p.id)!.name, x, y + 13, 11, '#2c536e');
    }
    const tx = px(o.truck.x), tz = pz(o.truck.z);
    g.beginPath(); g.roundRect(tx - 6, tz - 4, 12, 8, 2); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#33413d'; g.stroke();
    g.save(); g.translate(px(o.player.x), pz(o.player.z)); g.rotate(Math.PI - o.yaw);
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3.5); g.lineTo(-7, 7); g.closePath();
    g.fillStyle = '#e8a52e'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#33413d'; g.stroke(); g.restore();
    return c;
  }
}
