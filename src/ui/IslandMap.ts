import { CAST, type VillagerId } from '../people/cast';
import { PLACES, PADDIES, QUAY, PIER, SITES } from '../world/layout';
import type { Terrain } from '../world/Terrain';

const SIZE = 900, SPAN = 720, CX = 78, CZ = -84;
const at = (v: number, c: number) => ((v - c) / SPAN + 0.5) * SIZE, len = (v: number) => (v / SPAN) * SIZE;
const px = (x: number) => at(x, CX), pz = (z: number) => at(z, CZ);

/** The sort of map you'd find on a board by the ferry: flat colours, big lettering, slightly proud. */
export class IslandMap {
  private base: HTMLCanvasElement | null = null;
  constructor(private terrain: Terrain) {}

  private background() {
    if (this.base) return this.base;
    const c = (this.base = document.createElement('canvas'));
    c.width = c.height = SIZE;
    const g = c.getContext('2d')!, img = g.createImageData(SIZE, SIZE), T = this.terrain;
    const bands = [[222, 205, 160], [178, 196, 128], [158, 182, 112], [137, 167, 98], [118, 152, 88], [102, 137, 80], [90, 123, 74]];
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const x = (i / SIZE - 0.5) * SPAN + CX, z = (j / SIZE - 0.5) * SPAN + CZ, h = T.heightAt(x, z), k = (j * SIZE + i) * 4, edge = Math.max(Math.abs(x - CX), Math.abs(z - CZ)) > 350;
      let col: number[];
      if (h < 0 || edge) { const near = !edge && h > -0.9; col = near ? [172, 211, 213] : h > -3 && !edge ? [146, 194, 203] : [128, 180, 193]; }
      else {
        const b = h < 2 ? 0 : Math.min(6, 1 + Math.floor((h - 2) / 9)), lit = Math.max(-1, Math.min(1, (T.heightAt(x - 2, z - 2) - h) * -0.35));
        col = bands[b].map((v) => v * (1 + lit * 0.13));
      }
      img.data.set([col[0], col[1], col[2], 255], k);
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = '#c4d6b4';
    for (const p of PADDIES) g.fillRect(px(p.x0), pz(p.z0), px(p.x1) - px(p.x0), len(p.z1 - p.z0));
    g.fillStyle = '#d5cfbf';
    g.fillRect(px(QUAY.x0), pz(QUAY.z0), px(QUAY.x1) - px(QUAY.x0), len(QUAY.z1 - QUAY.z0));
    g.fillRect(px(PIER.x - 2.2), pz(PIER.z0), len(4.4), len(PIER.z1 - PIER.z0));
    g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) for (const r of T.roads) {
      g.beginPath();
      const bores = T.land.spans.filter((s) => s.road === r && s.kind === 'tunnel');
      let gap = true;
      for (let i = 0; i < r.count; i++) { const p = r.at(i); if (bores.some((s) => i > s.from && i < s.to && i % 12 < 7)) { gap = true; continue; } if (!gap) g.lineTo(px(p.x), pz(p.z)); else g.moveTo(px(p.x), pz(p.z)); gap = false; }
      if (r.def.closed) g.closePath();
      const w = r.def.kind === 'paved' ? 6 : 4;
      g.setLineDash(pass && r.def.kind !== 'paved' ? [5, 5] : []);
      g.lineWidth = pass ? w - 2.4 : w;
      g.strokeStyle = pass ? (r.def.kind === 'paved' ? '#fffaf0' : '#f2e2b8') : '#8d8265';
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = '#8c4a38';
    for (const s of SITES) if (!['field', 'sunflowers', 'garden', 'pond'].includes(s.kind)) { g.save(); g.translate(px(s.x), pz(s.z)); g.rotate(-s.rot); g.fillRect(-4.2, -3.4, 8.4, 6.8); g.restore(); }
    return c;
  }

  draw(o: { player: { x: number; z: number }; yaw: number; truck: { x: number; z: number }; people: { id: VillagerId; x: number; z: number }[]; goals: { x: number; z: number; on: boolean }[] }) {
    const c = document.createElement('canvas'), k = 2;
    c.width = c.height = SIZE * k;
    c.className = 'map';
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.drawImage(this.background(), 0, 0, SIZE, SIZE);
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
    for (const p of PLACES) write(p.name, px(p.x), pz(p.z) - (p.r > 40 ? 0 : 14), 13.5, '#33413d', true);
    // The one being followed goes on last, in red, over the others
    for (const t of [...o.goals].filter((t) => !Number.isNaN(t.x)).sort((a, b) => +a.on - +b.on)) {
      const x = px(t.x), y = pz(t.z);
      g.beginPath(); g.arc(x, y - 13, 7.5, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath();
      g.fillStyle = t.on ? '#c8412e' : '#8a7f6c'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fbf5e4'; g.stroke();
      g.beginPath(); g.arc(x, y - 13, 2.6, 0, 7); g.fillStyle = '#fbf5e4'; g.fill();
    }
    for (const p of o.people) {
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
