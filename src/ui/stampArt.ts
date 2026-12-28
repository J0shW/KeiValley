import { seeded } from '../core/math';

type G = CanvasRenderingContext2D;
type Shape = 'round' | 'square' | 'eight' | 'scallop' | 'wide';
interface Art { shape: Shape; draw: (p: Pen) => void }

/** Draws on a square two units across, in ink or by taking ink away. */
class Pen {
  constructor(readonly g: G) {}
  ink() { this.g.globalCompositeOperation = 'source-over'; return this; }
  bare() { this.g.globalCompositeOperation = 'destination-out'; return this; }
  fill(...pts: number[]) { const { g } = this; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); g.closePath(); g.fill(); return this; }
  line(w: number, ...pts: number[]) { const { g } = this; g.lineWidth = w; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); g.stroke(); return this; }
  disc(x: number, y: number, rx: number, ry = rx, turn = 0, a = 0, b = Math.PI * 2) { const { g } = this; g.beginPath(); g.ellipse(x, y, rx, ry, turn, a, b); g.fill(); return this; }
  ring(w: number, x: number, y: number, rx: number, ry = rx, a = 0, b = Math.PI * 2) { const { g } = this; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, rx, ry, 0, a, b); g.stroke(); return this; }
  /** Rows of water. */
  waves(y: number, half: number, rows = 2, w = 0.045) { const { g } = this; g.lineWidth = w; for (let r = 0; r < rows; r++) { g.beginPath(); const h = half - r * 0.1; for (let x = -h; x <= h; x += 0.02) { const v = y + r * 0.12 + Math.sin((x + r * 0.12) * 17) * 0.028; if (x === -h) g.moveTo(x, v); else g.lineTo(x, v); } g.stroke(); } return this; }
  star(x: number, y: number, r: number, n = 5) { const p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI - Math.PI / 2, q = i % 2 ? r * 0.42 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } return this.fill(...p); }
}

const ART: Record<string, Art> = {
  // Terraces of rice, going up to the hills
  station: { shape: 'round', draw: (p) => { p.disc(0.38, -0.5, 0.15).fill(-0.66, -0.12, -0.24, -0.62, 0.06, -0.28, 0.26, -0.42, 0.66, -0.12); for (let i = 0; i < 4; i++) p.line(0.05, -0.68 + i * 0.03, 0.0 + i * 0.105, 0, 0.05 + i * 0.105, 0.68 - i * 0.03, 0.0 + i * 0.105); } },
  // A cup with steam, between two leaves
  teahouse: { shape: 'scallop', draw: (p) => { p.fill(-0.27, -0.16, 0.27, -0.16, 0.21, 0.28, -0.21, 0.28); for (const s of [-1, 1]) { p.disc(s * 0.5, 0.06, 0.27, 0.11, s * -0.95); p.bare().line(0.03, s * 0.4, 0.22, s * 0.6, -0.1).ink(); p.line(0.045, s * 0.1, -0.26, s * 0.1 + 0.05, -0.36, s * 0.1 - 0.04, -0.47, s * 0.1 + 0.03, -0.6); } p.bare().line(0.03, -0.2, -0.04, 0.2, -0.04).ink(); } },
  // A wooden boat on the slip
  boatyard: { shape: 'wide', draw: (p) => { p.fill(-0.66, -0.12, -0.52, 0.16, 0.5, 0.16, 0.7, -0.2, 0.4, -0.08, -0.4, -0.08); p.line(0.05, -0.04, -0.08, -0.04, -0.64).fill(0.02, -0.62, 0.02, -0.16, 0.42, -0.2).fill(-0.1, -0.5, -0.1, -0.16, -0.38, -0.18); p.bare().line(0.03, -0.54, 0.02, 0.58, 0.0).ink().waves(0.27, 0.66, 1); } },
  // The mark for a bath, on every map in the country
  onsen: { shape: 'round', draw: (p) => { p.ring(0.1, 0, 0.06, 0.52, 0.3, -0.45, Math.PI + 0.45); for (const [x, h] of [[-0.24, 0.42], [0, 0.56], [0.24, 0.42]]) p.line(0.1, x, 0.14, x - 0.05, 0.14 - h * 0.35, x + 0.05, 0.14 - h * 0.72, x, 0.14 - h * 1.15); } },
  // One good fish
  fishhall: { shape: 'square', draw: (p) => { p.disc(-0.08, -0.18, 0.5, 0.25).fill(0.32, -0.18, 0.68, -0.46, 0.6, -0.18, 0.68, 0.1).fill(-0.16, -0.38, 0.12, -0.56, 0.2, -0.36); p.bare().disc(-0.38, -0.24, 0.05).ring(0.03, -0.42, -0.18, 0.2, 0.22, -0.9, 0.9); for (let i = 0; i < 3; i++) p.ring(0.026, -0.06 + i * 0.14, -0.18, 0.09, 0.13, -1.1, 1.1); p.ink().waves(0.2, 0.62, 2); } },
  // Peaks, and the road up to them
  passview: { shape: 'eight', draw: (p) => { p.fill(-0.72, 0.22, -0.26, -0.56, 0.02, -0.14, 0.26, -0.42, 0.7, 0.22); p.bare().fill(-0.26, -0.56, -0.38, -0.34, -0.29, -0.38, -0.23, -0.3, -0.16, -0.38, -0.1, -0.33).line(0.06, -0.06, 0.24, 0.22, 0.12, -0.12, 0.02, 0.14, -0.08, 0.06, -0.14).ink(); } },
  // The fox
  foxshrine: { shape: 'round', draw: (p) => { p.fill(-0.46, -0.6, -0.5, -0.08, 0, 0.3, 0.5, -0.08, 0.46, -0.6, 0.18, -0.34, -0.18, -0.34); p.bare().fill(-0.39, -0.45, -0.4, -0.24, -0.26, -0.31).fill(0.39, -0.45, 0.4, -0.24, 0.26, -0.31); for (const s of [-1, 1]) p.line(0.045, s * 0.13, -0.06, s * 0.22, -0.1, s * 0.32, -0.1); p.disc(0, 0.17, 0.05, 0.035).ink(); } },
  // One black house, under a lot of snow
  upstore: { shape: 'square', draw: (p) => { p.fill(-0.66, -0.16, 0, -0.62, 0.66, -0.16, 0.56, -0.08, 0, -0.46, -0.56, -0.08).fill(-0.44, -0.08, 0, -0.38, 0.44, -0.08, 0.44, 0.26, -0.44, 0.26); p.bare().fill(-0.1, 0.02, 0.1, 0.02, 0.1, 0.26, -0.1, 0.26); for (const s of [-1, 1]) p.fill(s * 0.2, 0, s * 0.36, 0, s * 0.36, 0.13, s * 0.2, 0.13); p.ink(); for (const [x, y] of [[-0.52, -0.52], [0.5, -0.56], [0.34, -0.7], [-0.3, -0.68]]) p.disc(x, y, 0.04); } },
  // The dome, open, and what it's looking at
  observatory: { shape: 'round', draw: (p) => { p.disc(0, 0.1, 0.42, 0.42, 0, Math.PI).fill(-0.46, 0.1, 0.46, 0.1, 0.46, 0.26, -0.46, 0.26); p.bare().fill(0.04, 0.02, 0.2, -0.36, 0.32, -0.28, 0.18, 0.02).ink().star(0.46, -0.5, 0.15).star(-0.42, -0.48, 0.1).star(0.02, -0.68, 0.08).star(-0.62, -0.18, 0.06).star(0.68, -0.14, 0.06); } },
  // A cedar in a saw blade
  sawmill: { shape: 'round', draw: (p) => { const pts: number[] = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; pts.push(Math.cos(a) * 0.46, -0.14 + Math.sin(a) * 0.46, Math.cos(a + 0.05) * 0.57, -0.14 + Math.sin(a + 0.05) * 0.57); } p.fill(...pts); p.bare(); for (let i = 0; i < 3; i++) p.fill(0, -0.52 + i * 0.16, 0.13 + i * 0.05, -0.28 + i * 0.17, -0.13 - i * 0.05, -0.28 + i * 0.17); p.fill(-0.04, 0.04, 0.04, 0.04, 0.04, 0.2, -0.04, 0.2).ink(); } },
  // A cone of shaved ice, and the sun it's losing to
  beachstop: { shape: 'scallop', draw: (p) => { p.disc(0.34, -0.42, 0.2); for (let i = 0; i < 8; i++) { const a = i * 0.785; p.line(0.04, 0.34 + Math.cos(a) * 0.25, -0.42 + Math.sin(a) * 0.25, 0.34 + Math.cos(a) * 0.33, -0.42 + Math.sin(a) * 0.33); } p.bare().disc(-0.14, -0.2, 0.36).ink().disc(-0.14, -0.2, 0.3, 0.32, 0, Math.PI).fill(-0.46, -0.17, 0.18, -0.17, 0.02, 0.14, -0.3, 0.14); p.bare().line(0.03, -0.3, -0.34, -0.2, -0.26, -0.1, -0.36, 0.02, -0.28).ink().waves(0.24, 0.66, 1); } },
  // The light, going round
  lighthouse: { shape: 'eight', draw: (p) => { p.fill(-0.13, -0.3, 0.13, -0.3, 0.2, 0.24, -0.2, 0.24).fill(-0.18, -0.36, 0.18, -0.36, 0.18, -0.29, -0.18, -0.29).fill(-0.1, -0.52, 0.1, -0.52, 0.1, -0.36, -0.1, -0.36).fill(-0.15, -0.52, 0, -0.66, 0.15, -0.52); for (const s of [-1, 1]) p.fill(s * 0.16, -0.46, s * 0.72, -0.6, s * 0.72, -0.3, s * 0.16, -0.42); p.bare().fill(-0.155, -0.12, 0.155, -0.12, 0.17, 0.02, -0.17, 0.02).ink().line(0.05, -0.62, 0.26, 0.62, 0.26); } },
  harbour: { shape: 'round', draw: (p) => { p.ring(0.08, 0, -0.52, 0.1).line(0.1, 0, -0.42, 0, 0.2).line(0.09, -0.24, -0.28, 0.24, -0.28).ring(0.1, 0, -0.14, 0.42, 0.36, 0.25, Math.PI - 0.25); } },
  shrine: { shape: 'square', draw: (p) => { p.fill(-0.7, -0.62, 0.7, -0.62, 0.62, -0.46, -0.62, -0.46).fill(-0.5, -0.28, 0.5, -0.28, 0.5, -0.18, -0.5, -0.18); for (const s of [-1, 1]) p.fill(s * 0.42, -0.46, s * 0.3, -0.46, s * 0.36, 0.26, s * 0.5, 0.26); } },
  lookout: { shape: 'eight', draw: (p) => { p.disc(0.3, -0.42, 0.18).fill(-0.72, 0.22, -0.16, -0.4, 0.36, 0.22).fill(0, 0.22, 0.36, -0.1, 0.72, 0.22); } },
  beach: { shape: 'scallop', draw: (p) => { p.disc(0, 0.12, 0.5, 0.62, 0, Math.PI).fill(-0.14, 0.12, 0.14, 0.12, 0.2, 0.26, -0.2, 0.26); p.bare(); for (let i = -2; i <= 2; i++) p.line(0.035, 0, 0.12, i * 0.2, -0.46 + Math.abs(i) * 0.09); p.ink(); } },
  school: { shape: 'round', draw: (p) => { p.disc(0, -0.2, 0.32, 0.36, 0, Math.PI).fill(-0.32, -0.21, 0.32, -0.21, 0.42, 0.12, -0.42, 0.12).disc(0, 0.2, 0.09).ring(0.06, 0, -0.6, 0.07); } },
  whale: { shape: 'wide', draw: (p) => { p.disc(-0.1, 0.06, 0.52, 0.34, 0, Math.PI).fill(-0.62, 0.05, 0.42, 0.05, 0.3, 0.16, -0.46, 0.16).fill(0.32, 0.08, 0.6, -0.2, 0.46, -0.36, 0.64, -0.32, 0.82, -0.4, 0.72, -0.16, 0.42, 0.14); p.bare().disc(-0.4, -0.04, 0.035).ink().line(0.05, -0.2, -0.34, -0.2, -0.46, -0.32, -0.56).line(0.05, -0.2, -0.46, -0.08, -0.56).waves(0.28, 0.6, 1); } },
};

function edge(g: G, shape: Shape, r: number) {
  g.beginPath();
  if (shape === 'round') g.arc(0, 0, r, 0, 7);
  else if (shape === 'square') g.roundRect(-r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.14);
  else if (shape === 'wide') g.roundRect(-r, -r * 0.88, r * 2, r * 1.76, r * 0.5);
  else if (shape === 'eight') for (let i = 0; i < 8; i++) { const a = (i + 0.5) * 0.7854; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02); }
  else for (let a = 0; a < 6.2832; a += 0.02) { const q = r * (0.965 + 0.035 * Math.cos(a * 16)); g[a ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  if (shape !== 'square' && shape !== 'wide') g.closePath();
}

const RED = '#b8301d', FADED = '#a5604c';
/** One stamp, `size` across, about the middle of (x, y). A little uneven, as a rubber stamp always is. */
export function drawStamp(g: G, id: string, jp: string, x: number, y: number, size: number, o: { turn?: number; old?: boolean; /** What it's printed on, if it isn't already on paper. */ paper?: string } = {}) {
  const art = ART[id], n = Math.ceil(size), c = document.createElement('canvas'); c.width = c.height = n;
  const s = c.getContext('2d')!, r = seeded([...id].reduce((k, q) => k * 31 + q.charCodeAt(0), 7) >>> 0), ink = o.old ? FADED : RED;
  s.translate(n / 2, n / 2); s.scale(n / 2.08, n / 2.08); s.strokeStyle = s.fillStyle = ink; s.lineJoin = s.lineCap = 'round';
  s.lineWidth = 0.065; edge(s, art.shape, 0.95); s.stroke(); s.lineWidth = 0.022; edge(s, art.shape, 0.86); s.stroke();
  art.draw(new Pen(s));
  s.globalCompositeOperation = 'source-over';
  s.font = `900 ${jp.length > 2 ? 0.27 : 0.33}px 'Zen Maru', 'Hiragino Maru Gothic ProN', sans-serif`; s.textAlign = 'center'; s.textBaseline = 'middle'; s.fillText(jp, 0, 0.56);
  // Where the rubber didn't quite meet the paper
  s.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 150; i++) { s.globalAlpha = 0.25 + r() * 0.6; s.beginPath(); s.arc((r() - 0.5) * 2, (r() - 0.5) * 2, 0.004 + r() * r() * 0.022, 0, 7); s.fill(); }
  const a = r() * 6.28, fade = s.createRadialGradient(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.1, Math.cos(a) * 0.8, Math.sin(a) * 0.8, 1); fade.addColorStop(0, '#000'); fade.addColorStop(1, '#0000');
  s.globalAlpha = o.old ? 0.6 : 0.34; s.fillStyle = fade; s.fillRect(-1.1, -1.1, 2.2, 2.2);
  g.save(); g.translate(x, y); g.rotate(o.turn ?? 0); if (o.paper) { g.save(); g.scale(size / 2.08, size / 2.08); g.fillStyle = o.paper; edge(g, art.shape, 1.03); g.fill(); g.restore(); } if (o.old) g.globalAlpha *= 0.8; g.drawImage(c, -size / 2, -size / 2, size, size); g.restore();
}
/** Which letters have come is up to the browser, so anything written with them is drawn again once they're here. */
export function lettered(text: string, draw: () => void) { draw(); void document.fonts?.load(`900 20px 'Zen Maru'`, text).then(draw, () => {}); }

/** One on its own, for a page or a card. */
export function stampPicture(id: string, jp: string, name: string, px: number, o: { turn?: number; old?: boolean } = {}) {
  const c = document.createElement('canvas'), k = Math.min(3, window.devicePixelRatio || 1), g = c.getContext('2d')!;
  c.width = c.height = Math.round(px * k); c.style.width = c.style.height = `${px}px`; c.className = 'stamped'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', name);
  lettered(jp, () => { g.clearRect(0, 0, c.width, c.height); drawStamp(g, id, jp, c.width / 2, c.height / 2, c.width * 0.94, o); });
  return c;
}
