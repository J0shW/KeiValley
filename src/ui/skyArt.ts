import { seeded } from '../core/math';
import type { SkyId } from '../game/sky';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Everything is drawn on a circle one unit across the half, so the size of the canvas doesn't matter. */
const glow = (g: G, x: number, y: number, r: number, color: string, a = 1) => {
  const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, color); s.addColorStop(1, 'transparent');
  g.globalAlpha = a; g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1;
};
const disc = (g: G, x: number, y: number, r: number, color: string | CanvasGradient) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const star = (g: G, x: number, y: number, r: number, color = '#fff') => { glow(g, x, y, r * 5, color, 0.42); disc(g, x, y, r, '#fff'); };
/** Two arms of soft light, wound round a bright middle. */
function spiral(g: G, r: () => number, x: number, y: number, size: number, flat: number, turn: number, wind: number, warm: string, cool: string) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(1, flat);
  glow(g, 0, 0, size * 1.05, cool, 0.34); glow(g, 0, 0, size * 0.5, warm, 0.6);
  for (let i = 0; i < 760; i++) {
    const t = r() ** 0.7, a = (i % 2) * Math.PI + t * wind + (r() + r() - 1) * (0.5 + t * 0.35), d = size * (0.06 + t * 0.94);
    glow(g, Math.cos(a) * d, Math.sin(a) * d, size * (0.1 + r() * 0.13), t < 0.3 ? warm : cool, 0.07 + 0.08 * (1 - t));
  }
  for (let i = 0; i < 90; i++) { const t = 0.2 + r() * 0.8, a = (i % 2) * Math.PI + t * wind + (r() - 0.5) * 0.25, d = size * (0.06 + t * 0.94); glow(g, Math.cos(a) * d, Math.sin(a) * d, size * 0.03, '#e6eeff', 0.35); }
  glow(g, 0, 0, size * 0.22, '#fff6df', 0.95); g.restore();
}

const DRAW: Record<SkyId, (g: G, r: () => number) => void> = {
  moon: (g, r) => {
    const R = 1.5, cx = 0.62, cy = 0.5, face = g.createRadialGradient(cx + 0.5, cy + 0.2, 0.2, cx, cy, R);
    face.addColorStop(0, '#f4efe0'); face.addColorStop(0.75, '#cfc9ba'); face.addColorStop(1, '#8f8b82');
    disc(g, cx, cy, R, face); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    for (const [x, y, s] of [[0.5, -0.32, 0.4], [0.28, 0.42, 0.46], [0.86, 0.24, 0.34]]) glow(g, x, y, s, '#6f6d6b', 0.62);
    // Light from the right: the near wall of each hole is dark, and the far one shines
    for (let i = 0; i < 95; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.97, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = 0.018 + r() ** 4 * 0.17;
      disc(g, x, y, s, '#a7a296'); g.globalAlpha = 0.75; disc(g, x + s * 0.24, y, s * 0.86, '#57544f'); g.globalAlpha = 1; disc(g, x - s * 0.1, y, s * 0.74, '#b9b4a7');
      g.strokeStyle = '#fffbee'; g.lineWidth = s * 0.16; g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, s, Math.PI * 0.62, Math.PI * 1.38); g.stroke(); g.globalAlpha = 1;
    }
    const night = g.createLinearGradient(cx - R, 0, cx - R * 0.35, 0.1); night.addColorStop(0, '#04070d'); night.addColorStop(0.45, '#04070dd8'); night.addColorStop(1, '#04070d00'); g.fillStyle = night; g.fillRect(-1, -1, 2, 2); g.restore();
  },
  saturn: (g) => {
    g.save(); g.rotate(-0.3);
    const rings = (from: number, to: number) => { for (const [d, w, c] of [[0.5, 0.05, '#8f8064'], [0.575, 0.09, '#e6d3a6'], [0.655, 0.06, '#cdb98c'], [0.735, 0.055, '#a8997a']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, d, d * 0.33, 0, from, to); g.stroke(); } };
    rings(Math.PI, TAU);
    const ball = g.createLinearGradient(0, -0.32, 0, 0.32); for (const [k, c] of [[0, '#b89a68'], [0.2, '#dcc18a'], [0.36, '#c9a971'], [0.5, '#f0dcae'], [0.66, '#d3b57e'], [0.82, '#e0c795'], [1, '#a98c5c']] as const) ball.addColorStop(k, c);
    g.save(); g.scale(1, 0.92); disc(g, 0, 0, 0.34, ball); const dim = g.createRadialGradient(0.1, -0.08, 0.12, 0, 0, 0.35); dim.addColorStop(0, 'transparent'); dim.addColorStop(1, '#1a1208b0'); disc(g, 0, 0, 0.342, dim); g.restore();
    g.save(); g.beginPath(); g.rect(-1, 0, 2, 1); g.clip(); rings(0, Math.PI); g.restore();
    g.restore(); star(g, 0.7, 0.42, 0.012, '#ffe9c0');
  },
  whirlpool: (g, r) => { spiral(g, r, -0.06, 0.1, 0.62, 0.86, 0.4, 4.6, '#ffe2b0', '#8fb4e8'); glow(g, 0.34, -0.5, 0.22, '#ffdcae', 0.85); glow(g, 0.34, -0.5, 0.07, '#fff6e2', 1); for (let i = 0; i < 26; i++) glow(g, 0.34 + (i - 13) * 0.007, -0.45 + i * 0.012, 0.07, '#9ab8e6', 0.12); },
  ring: (g, r) => {
    g.save(); g.rotate(0.5); g.scale(1, 0.74);
    for (let i = 0; i < 520; i++) { const a = r() * TAU, k = (r() + r() + r()) / 3, d = 0.24 + k * 0.32; glow(g, Math.cos(a) * d, Math.sin(a) * d, 0.055 + r() * 0.05, d < 0.35 ? '#7fd8c8' : d < 0.42 ? '#d9d68a' : '#e07a5a', 0.16); }
    glow(g, 0, 0, 0.3, '#5aa8b8', 0.32); g.restore(); disc(g, 0, 0, 0.01, '#fff');
  },
  milkyway: (g, r) => {
    g.save(); g.rotate(-0.7);
    for (let i = 0; i < 90; i++) glow(g, (r() - 0.5) * 2.4, (r() - 0.5) * 0.9, 0.18 + r() * 0.26, i % 3 ? '#b7a68c' : '#8d93b8', 0.12);
    for (let i = 0; i < 1500; i++) { const y = (r() + r() + r() - 1.5) * 0.85; g.globalAlpha = 0.35 + r() * 0.65; disc(g, (r() - 0.5) * 2.4, y, 0.002 + r() ** 5 * 0.009, ['#fff', '#ffe6c2', '#cfdcff'][i % 3]); }
    g.globalAlpha = 1; for (let i = 0; i < 34; i++) glow(g, (r() - 0.5) * 2.2, 0.06 + Math.sin(i) * 0.12, 0.08 + r() * 0.12, '#05070c', 0.55);
    g.restore();
  },
  jupiter: (g, r) => {
    g.save(); g.rotate(0.12);
    const R = 0.36, ball = g.createLinearGradient(0, -R, 0, R); [['0', '#a89880'], ['0.16', '#d9c8a8'], ['0.3', '#efe2c8'], ['0.36', '#a8694a'], ['0.45', '#b87a56'], ['0.49', '#f3e8d2'], ['0.6', '#efe0c4'], ['0.63', '#b07a5a'], ['0.72', '#caa07c'], ['0.77', '#e6d6b8'], ['1', '#9c8c76']].forEach(([k, c]) => ball.addColorStop(+k, c));
    disc(g, 0, 0, R, ball); g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip();
    for (let i = 0; i < 80; i++) { const y = (r() - 0.5) * 2 * R; g.globalAlpha = 0.16; g.fillStyle = i % 2 ? '#fff4dc' : '#7a4a34'; g.beginPath(); g.ellipse((r() - 0.5) * 2 * R, y, 0.05 + r() * 0.1, 0.006, 0, 0, TAU); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#c05a3a'; g.beginPath(); g.ellipse(0.12, 0.13, 0.062, 0.036, 0, 0, TAU); g.fill();
    const dim = g.createRadialGradient(0.08, -0.08, 0.14, 0, 0, R); dim.addColorStop(0, 'transparent'); dim.addColorStop(1, '#160c06b8'); disc(g, 0, 0, R, dim); g.restore();
    for (const [x, c] of [[-0.78, '#ffe9c4'], [-0.52, '#fff'], [0.55, '#ffdf9a'], [0.86, '#e6e2da']] as const) star(g, x, 0, 0.013, c); g.restore();
  },
  andromeda: (g, r) => { spiral(g, r, 0, 0, 0.95, 0.27, -0.62, 5.2, '#ffe6bc', '#93a8d8'); g.save(); g.rotate(-0.62); g.strokeStyle = '#0a0b12'; g.lineWidth = 0.02; for (const [d, a] of [[0.5, 0.4], [0.72, 0.3]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(0, 0, d, d * 0.25, 0, 0.15, Math.PI - 0.15); g.stroke(); } g.globalAlpha = 1; g.restore(); glow(g, 0.24, 0.36, 0.09, '#fff0d6', 0.8); glow(g, -0.12, -0.3, 0.05, '#fff0d6', 0.8); },
  pleiades: (g, r) => {
    const at = [[-0.52, 0.02, 0.026], [-0.18, -0.1, 0.034], [0.06, -0.38, 0.027], [0.2, -0.16, 0.026], [0.3, -0.42, 0.022], [0.42, -0.22, 0.018], [-0.5, -0.12, 0.016], [0.02, 0.18, 0.024]];
    for (const [x, y] of at) { for (let i = 0; i < 9; i++) glow(g, x + (r() - 0.5) * 0.16, y + (r() - 0.5) * 0.16, 0.16 + r() * 0.12, '#5f8fe8', 0.12); }
    for (const [x, y, s] of at) { star(g, x, y, s, '#a9c8ff'); g.strokeStyle = '#cfe0ff'; g.lineWidth = 0.005; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x - s * 5, y); g.lineTo(x + s * 5, y); g.moveTo(x, y - s * 5); g.lineTo(x, y + s * 5); g.stroke(); g.globalAlpha = 1; }
  },
  orion: (g, r) => {
    for (let i = 0; i < 340; i++) { const a = -2.75 + r() * 2.5, d = 0.1 + r() ** 0.7 * 0.62; glow(g, Math.cos(a) * d * 1.05, 0.12 + Math.sin(a) * d * (0.6 + 0.3 * Math.cos(a * 3)), 0.14 + r() * 0.16, d < 0.32 ? '#bfe6cf' : i % 3 ? '#6fae9c' : '#d07a96', 0.075); }
    for (let i = 0; i < 40; i++) glow(g, (r() - 0.5) * 0.8, 0.16 + r() * 0.16, 0.2 + r() * 0.16, '#6f8fa8', 0.05);
    glow(g, 0.02, 0.06, 0.24, '#eafbea', 0.6); for (const [x, y] of [[-0.035, 0.05], [0.015, 0.02], [0.05, 0.06], [0.01, 0.085]]) star(g, x, y, 0.011, '#dff0ff');
    glow(g, -0.14, -0.42, 0.13, '#8fc4b4', 0.5); star(g, -0.14, -0.42, 0.013);
  },
};

/** What you'd see with one eye shut: round, a little unsteady, with the stars behind it never quite still. */
export function eyepiece(id: SkyId, size: number) {
  const c = document.createElement('canvas'), px = Math.min(2, window.devicePixelRatio || 1) * size, still = document.createElement('canvas');
  c.width = c.height = still.width = still.height = Math.round(px); c.style.width = c.style.height = `${size}px`;
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'The view through the telescope');
  const r = seeded(id.length * 97 + id.charCodeAt(0) * 13), s = still.getContext('2d')!, g = c.getContext('2d')!, half = px / 2;
  s.translate(half, half); s.scale(half, half); s.fillStyle = '#04070d'; s.fillRect(-1, -1, 2, 2);
  const few = Array.from({ length: id === 'moon' ? 0 : id === 'milkyway' ? 14 : 70 }, () => ({ x: (r() - 0.5) * 2, y: (r() - 0.5) * 2, s: 0.0025 + r() ** 4 * 0.011, p: r() * 9, c: ['#fff', '#ffe7c8', '#cddcff'][Math.floor(r() * 3)] }));
  DRAW[id](s, r);
  const draw = (t: number) => {
    const sway = 0.012;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.save(); g.translate(half, half); g.scale(half, half); g.beginPath(); g.arc(0, 0, 0.985, 0, TAU); g.clip();
    g.fillStyle = '#04070d'; g.fillRect(-1, -1, 2, 2); g.translate(Math.sin(t * 0.6) * sway, Math.cos(t * 0.43) * sway); g.drawImage(still, -1.03, -1.03, 2.06, 2.06);
    for (const q of few) { g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3 + q.p); disc(g, q.x, q.y, q.s, q.c); } g.globalAlpha = 1; g.restore();
    g.setTransform(half, 0, 0, half, half, half); const rim = g.createRadialGradient(0, 0, 0.8, 0, 0, 1); rim.addColorStop(0, 'transparent'); rim.addColorStop(1, '#000'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = rim; g.fillRect(-1, -1, 2, 2); g.globalCompositeOperation = 'source-over';
  };
  draw(0);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let was = 0, put = false;
  const go = (now: number) => { if (c.isConnected) put = true; else if (put) return; if (now - was > 45) { was = now; draw(now / 1000); } if (c.closest('#card')?.classList.contains('on') || !put) requestAnimationFrame(go); };
  if (!calm) requestAnimationFrame(go);
  return c;
}
