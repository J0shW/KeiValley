import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { clamp, fbm, noise, seeded } from '../core/math';

/** Painted-on-canvas textures. Swap any of these for image files when real art arrives. */
type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const JP_FONT = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "Noto Sans JP", "IPAGothic", sans-serif';

export function canvasTexture(w: number, h: number, paint: Paint, opts: { data?: boolean; repeat?: [number, number] } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  paint(canvas.getContext('2d', { willReadFrequently: true })!, w, h);
  const t = new CanvasTexture(canvas);
  if (!opts.data) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  if (opts.repeat) t.repeat.set(...opts.repeat);
  t.anisotropy = 8;
  return t;
}

/** The same canvas read as a height map: pale is high, dark joints and gaps are low. */
export function heightOf(t: CanvasTexture) {
  const h = new CanvasTexture(t.image as HTMLCanvasElement);
  h.wrapS = h.wrapT = RepeatWrapping;
  h.repeat.copy(t.repeat);
  h.anisotropy = 4;
  return h;
}

const grey = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

/** Multiply existing pixels by soft noise for a hand-painted feel. */
function mottle(g: CanvasRenderingContext2D, w: number, h: number, scale: number, amount: number, fine = 0) {
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const rnd = seeded(7);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // Blend two offsets so the pattern tiles horizontally and vertically.
    const u = x / w, v = y / h;
    const n = (fbm(x / scale, y / scale, 3) * (1 - u) + fbm((x - w) / scale, y / scale, 3) * u) * (1 - v)
      + (fbm(x / scale, (y - h) / scale, 3) * (1 - u) + fbm((x - w) / scale, (y - h) / scale, 3) * u) * v;
    const k = 1 + n * amount + (rnd() - 0.5) * fine, i = (y * w + x) * 4;
    d[i] = clamp(d[i] * k, 0, 255); d[i + 1] = clamp(d[i + 1] * k, 0, 255); d[i + 2] = clamp(d[i + 2] * k, 0, 255);
  }
  g.putImageData(img, 0, 0);
}

/** Good dark garden earth: clods, crumbs, a few pale stones. */
export const soil = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(63);
  g.fillStyle = '#5b412c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const x = r() * w, y = r() * h, s = 1 + r() * r() * 9, l = 17 + r() * 15;
    // Drawn again across each edge, so it repeats without a seam
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx < -s || x + dx > w + s || y + dy < -s || y + dy > h + s) continue;
      g.fillStyle = `hsl(${24 + (i % 9)} ${30 + (i % 12)}% ${l * 0.6}%)`; g.beginPath(); g.ellipse(x + dx + s * 0.15, y + dy + s * 0.2, s, s * 0.88, i, 0, 7); g.fill();
      g.fillStyle = i % 97 ? `hsl(${25 + (i % 9)} ${32 + (i % 10)}% ${l}%)` : '#a3957f'; g.beginPath(); g.ellipse(x + dx, y + dy, s * 0.9, s * 0.8, i, 0, 7); g.fill();
    }
  }
});

/** Short turf with clover and bare flecks. */
export const grassDetail = () => canvasTexture(1024, 1024, (g, w, h) => {
  const r = seeded(3);
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) {
    const x = r() * w, y = r() * h, l = 5 + r() * 13, a = r() * Math.PI * 2, t = i / 26000;
    g.strokeStyle = grey(95 + t * 105 + r() * 50, 0.55);
    g.lineWidth = 0.8 + r() * 1.3;
    for (const ox of x < 20 ? [0, w] : x > w - 20 ? [0, -w] : [0]) for (const oy of y < 20 ? [0, h] : y > h - 20 ? [0, -h] : [0]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
    }
  }
  mottle(g, w, h, 90, 0.3, 0.06);
});

/** Craggy, layered rock for slopes and boulders. */
export const rockFace = () => canvasTexture(512, 512, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h;
    const f = (px: number, py: number) => {
      const a = fbm(px / 85, py / 38, 5), ridge = 1 - Math.abs(fbm(px / 60 + 9, py / 46 + 4, 4)) * 2.4;
      return a * 0.55 + ridge * 0.35;
    };
    const n = (f(x, y) * (1 - u) + f(x - w, y) * u) * (1 - v) + (f(x, y - h) * (1 - u) + f(x - w, y - h) * u) * v;
    const t = clamp(120 + n * 165, 30, 250), i = (y * w + x) * 4;
    d[i] = t; d[i + 1] = t; d[i + 2] = t; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
});

/** Furrowed bark, vertical. */
export const bark = () => canvasTexture(256, 512, (g, w, h) => {
  const r = seeded(17);
  g.fillStyle = grey(168); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = r() * w, y = r() * h, l = 24 + r() * 90;
    g.strokeStyle = grey(r() < 0.55 ? 60 + r() * 40 : 205 + r() * 45, 0.4); g.lineWidth = 1 + r() * 3;
    for (const oy of [0, -h]) { g.beginPath(); g.moveTo(x, y + oy); g.quadraticCurveTo(x + (r() - 0.5) * 14, y + oy + l / 2, x + (r() - 0.5) * 8, y + oy + l); g.stroke(); }
  }
  mottle(g, w, h, 40, 0.3, 0.08);
}, { repeat: [2, 3] });

/** Woven cloth. */
export const cloth = () => canvasTexture(128, 128, (g, w, h) => {
  const r = seeded(19);
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { g.fillStyle = grey(((x + y) / 2) % 2 ? 214 + r() * 26 : 236 + r() * 19); g.fillRect(x, y, 2, 2); }
  mottle(g, w, h, 40, 0.12, 0.02);
}, { repeat: [5, 5] });

export const plaster = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = grey(244); g.fillRect(0, 0, w, h);
  mottle(g, w, h, 60, 0.12, 0.03);
}, { repeat: [0.3, 0.3] });

/** Vertical boards, 8 per tile. */
export const planks = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(5);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = grey(195 + r() * 55); g.fillRect(i * 32, 0, 32, h);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = grey(r() < 0.5 ? 150 : 255, 0.12); g.fillRect(i * 32 + r() * 30, 0, 1 + r() * 2, h);
    }
    g.fillStyle = grey(70, 0.8); g.fillRect(i * 32, 0, 2, h);
    g.fillStyle = grey(255, 0.25); g.fillRect(i * 32 + 2, 0, 1.5, h);
  }
  mottle(g, w, h, 40, 0.18, 0.04);
}, { repeat: [0.62, 0.62] });

/** Layered reed thatch. */
export const thatch = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(13);
  g.fillStyle = grey(196); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3800; i++) {
    g.fillStyle = grey(r() < 0.45 ? 120 : 245, 0.16 + r() * 0.16);
    const x = r() * w, y = r() * h, l = 14 + r() * 40;
    g.fillRect(x, y, 1 + r(), l); g.fillRect(x, y - h, 1 + r(), l);
  }
  for (let i = 0; i < 4; i++) { g.fillStyle = grey(70, 0.16); g.fillRect(0, i * 64, w, 7); }
  mottle(g, w, h, 50, 0.22, 0.05);
}, { repeat: [0.5, 0.5] });

/** Kawara roof tiles: columns along the slope, courses across it. */
function kawara(g: CanvasRenderingContext2D, w: number, h: number, colour: boolean) {
  const r = seeded(11), cols = 8, rows = 8, cw = w / cols, rh = h / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const tone = colour ? 205 + r() * 45 : 200;
    const grad = g.createLinearGradient(x * cw, 0, (x + 1) * cw, 0);
    // A sangawara tile is an S curve: raised roll on one side, shallow pan on the other.
    grad.addColorStop(0, grey(tone * 0.45)); grad.addColorStop(0.14, grey(tone * 0.95));
    grad.addColorStop(0.26, grey(tone)); grad.addColorStop(0.42, grey(tone * 0.7));
    grad.addColorStop(0.7, grey(tone * 0.66)); grad.addColorStop(1, grey(tone * 0.86));
    g.fillStyle = grad; g.fillRect(x * cw, y * rh, cw + 1, rh);
    const lip = g.createLinearGradient(0, y * rh, 0, (y + 1) * rh);
    lip.addColorStop(0, grey(0, 0.42)); lip.addColorStop(0.16, grey(0, 0.08)); lip.addColorStop(0.86, grey(255, 0.05)); lip.addColorStop(1, grey(255, 0.28));
    g.fillStyle = lip; g.fillRect(x * cw, y * rh, cw + 1, rh);
  }
  if (colour) mottle(g, w, h, 50, 0.2, 0.03);
}
export const roofTiles = () => canvasTexture(512, 512, (g, w, h) => kawara(g, w, h, true), { repeat: [0.46, 0.46] });
export const roofBump = () => canvasTexture(512, 512, (g, w, h) => kawara(g, w, h, false), { data: true, repeat: [0.46, 0.46] });

export const corrugated = () => canvasTexture(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x++) {
    g.fillStyle = grey(200 + Math.sin((x / w) * Math.PI * 2 * 10) * 38); g.fillRect(x, 0, 1, h);
  }
  const r = seeded(9);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(140,82,44,${0.04 + r() * 0.12})`;
    const x = r() * w; g.fillRect(x, r() * h, 2 + r() * 9, 20 + r() * 90);
  }
  mottle(g, w, h, 60, 0.15, 0.03);
}, { repeat: [0.8, 0.8] });

export const concrete = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = grey(226); g.fillRect(0, 0, w, h);
  mottle(g, w, h, 70, 0.22, 0.07);
  const r = seeded(21);
  for (let i = 0; i < 26; i++) { // damp streaks
    g.fillStyle = grey(90, 0.05); const x = r() * w; g.fillRect(x, 0, 3 + r() * 16, h * (0.3 + r() * 0.7));
  }
  g.fillStyle = grey(120, 0.55); g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
}, { repeat: [0.25, 0.25] });

export const blockWall = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(23);
  for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
    g.fillStyle = grey(208 + r() * 34);
    g.fillRect(x * 128 + (y % 2) * 64, y * 64, 128, 64);
    g.strokeStyle = grey(140, 0.8); g.lineWidth = 3;
    g.strokeRect(x * 128 + (y % 2) * 64, y * 64, 128, 64);
  }
  mottle(g, w, h, 50, 0.2, 0.06);
}, { repeat: [1.25, 1.25] });

export const stoneWall = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(29);
  g.fillStyle = grey(150); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 190; i++) {
    const x = r() * w, y = r() * h, s = 11 + r() * 17, t = 190 + r() * 55;
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.7, i, 0, 7);
      g.fillStyle = grey(t); g.fill(); g.strokeStyle = grey(138); g.lineWidth = 2; g.stroke();
    }
  }
  mottle(g, w, h, 40, 0.2, 0.05);
}, { repeat: [0.5, 0.5] });

export const crateWood = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(31);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = grey(216 + r() * 36); g.fillRect(0, i * 64, w, 64);
    for (let k = 0; k < 16; k++) {
      g.strokeStyle = grey(130, 0.16); g.lineWidth = 1 + r() * 1.5;
      const y = i * 64 + r() * 62; g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 12, w * 0.7, y + (r() - 0.5) * 12, w, y); g.stroke();
    }
    g.fillStyle = grey(66, 0.85); g.fillRect(0, i * 64, w, 4);
  }
  mottle(g, w, h, 40, 0.14, 0.04);
});

/** Road surface, one texture repeat = 6 m along (v). Alpha frays the edges into the verge. */
export function roadSurface(kind: 'paved' | 'gravel', width: number, centre = false, plain = false) {
  const W = kind === 'paved' ? 512 : 768, H = kind === 'paved' ? 1024 : 1536;
  return canvasTexture(W, H, (g) => {
    const r = seeded(kind === 'paved' ? 41 : 43);
    const pxm = W / width;
    if (kind === 'paved') {
      g.fillStyle = 'rgb(118,117,115)'; g.fillRect(0, 0, W, H);
      mottle(g, W, H, 60, 0.2, 0.3);
      for (let i = 0; i < 5; i++) { // patched repairs
        g.fillStyle = `rgba(52,52,54,${0.12 + r() * 0.14})`; g.fillRect(r() * W * 0.8, r() * H * 0.85, 26 + r() * 60, 26 + r() * 80);
      }
      if (!plain) for (const x of [0.29, 0.71]) { // tyre-polished tracks
        const grd = g.createLinearGradient((x - 0.12) * W, 0, (x + 0.12) * W, 0);
        grd.addColorStop(0, 'rgba(60,60,64,0)'); grd.addColorStop(0.5, 'rgba(60,60,64,0.16)'); grd.addColorStop(1, 'rgba(60,60,64,0)');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
      }
      g.strokeStyle = 'rgba(66,64,62,0.45)'; g.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 34; y += (r() - 0.3) * 24; g.lineTo(x, y); }
        g.stroke();
      }
      const line = (x: number, y0: number, y1: number) => {
        g.fillStyle = 'rgba(226,223,212,0.8)'; g.fillRect(x - pxm * 0.06, y0, pxm * 0.12, y1 - y0);
        for (let k = 0; k < 150; k++) { // worn paint
          g.fillStyle = 'rgba(118,117,115,0.75)'; g.fillRect(x - pxm * 0.06 + r() * pxm * 0.12, y0 + r() * (y1 - y0), 2, 1 + r() * 4);
        }
      };
      if (!plain) { line(pxm * 0.34, 0, H); line(W - pxm * 0.34, 0, H); }
      if (centre) line(W / 2, H * 0.1, H * 0.6);
    } else {
      g.fillStyle = 'rgb(158,144,120)'; g.fillRect(0, 0, W, H);
      mottle(g, W, H, 80, 0.16, 0.12);
      // Stones, smallest first, each with its own shadow and a lit top
      const N = 60000; for (let i = 0; i < N; i++) {
        const k = i / N, s = 0.7 + Math.pow(k, 14) * 3.2 + r() * 0.9, x = r() * W, y = r() * H, u = x / W, rut = plain ? 0 : Math.max(0, 1 - Math.abs(Math.abs(u - 0.5) - 0.23) / 0.1); if (r() < rut * 0.82) continue;
        const t = 0.8 + r() * 0.4, c = i % 7 ? [172, 160, 138] : i % 2 ? [176, 150, 120] : [146, 144, 140], tilt = r() * 3;
        g.fillStyle = 'rgba(70,58,42,0.34)'; g.beginPath(); g.ellipse(x + s * 0.35, y + s * 0.45, s * 1.05, s * 0.85, tilt, 0, 7); g.fill();
        g.fillStyle = `rgb(${c[0] * t},${c[1] * t},${c[2] * t})`; g.beginPath(); g.ellipse(x, y, s, s * 0.76, tilt, 0, 7); g.fill();
        if (s > 2.4) { g.fillStyle = 'rgba(255,250,238,0.2)'; g.beginPath(); g.ellipse(x - s * 0.22, y - s * 0.25, s * 0.5, s * 0.34, tilt, 0, 7); g.fill(); }
      }
      if (!plain) for (const x of [0.27, 0.73]) {
        const grd = g.createLinearGradient((x - 0.12) * W, 0, (x + 0.12) * W, 0);
        grd.addColorStop(0, 'rgba(92,74,52,0)'); grd.addColorStop(0.5, 'rgba(122,100,72,0.5)'); grd.addColorStop(1, 'rgba(92,74,52,0)');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
      }
      if (!plain) for (let i = 0; i < 2600; i++) { // moss and low weeds down the middle and along the edges
        const e = r() < 0.55, x = e ? W / 2 + (r() + r() - 1) * W * 0.12 : (r() < 0.5 ? r() * r() * 0.16 : 1 - r() * r() * 0.16) * W, y = r() * H; if (noise(x * 0.02, y * 0.012) < -0.05) continue;
        g.strokeStyle = `rgba(${70 + r() * 40},${84 + r() * 36},${44 + r() * 18},0.6)`; g.lineWidth = 1.3; const a = r() * 6.283; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke();
      }
    }
    if (plain) return;
    const img = g.getImageData(0, 0, W, H), d = img.data;
    const fray = kind === 'paved' ? 0.03 : 0.1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, W - 1 - x) / W, side = x < W / 2 ? 0 : 50;
      const v = y / H, wob = noise(v * 14 + side, 3) * (1 - v) + noise((v - 1) * 14 + side, 3) * v + noise(x * 0.3, y * 0.3) * 0.5;
      d[(y * W + x) * 4 + 3] = 255 * clamp((e - fray * (0.5 + wob * 0.5)) * (kind === 'paved' ? 60 : 14), 0, 1);
    }
    g.putImageData(img, 0, 0);
  });
}

/** Sprays of leaves on a transparent card. Near-white so instances can tint it. */
export function leafCard(kind: 'round' | 'needle' | 'bamboo') {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = seeded(kind === 'round' ? 51 : kind === 'needle' ? 53 : 57);
    g.clearRect(0, 0, w, h);
    const blade = (l: number, b: number, t: number) => { // pointed leaf with a paler midrib
      const hue = r();
      g.fillStyle = `rgb(${t * (0.9 + hue * 0.16)},${t},${t * (0.8 + r() * 0.12)})`;
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -b * 1.5, l, 0); g.quadraticCurveTo(-l * 0.1, b * 1.5, -l, 0); g.fill();
      g.strokeStyle = `rgba(255,255,235,0.22)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.9, 0); g.stroke();
    };
    const sprays = kind === 'round' ? 62 : kind === 'needle' ? 74 : 40;
    for (let i = 0; i < sprays; i++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.39, t = 150 + (i / sprays) * 82;
      g.save();
      g.translate(w / 2 + Math.cos(a) * q * w, h / 2 + Math.sin(a) * q * h);
      g.rotate(a + (r() - 0.5) * 1.6);
      if (kind === 'round') {
        for (let k = 0; k < 9; k++) { g.save(); g.translate(k * 6 - 24, 0); g.rotate((k % 2 ? 1 : -1) * (0.7 + r() * 0.5)); g.translate(11, 0); blade(11 + r() * 5, 4.6 + r() * 2, t + r() * 28); g.restore(); }
      } else if (kind === 'needle') {
        g.strokeStyle = `rgb(${t * 0.7},${t * 0.62},${t * 0.5})`; g.lineWidth = 2; g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.stroke();
        for (let k = 0; k < 34; k++) { const n = t + r() * 32; g.strokeStyle = `rgb(${n * 0.92},${n},${n * 0.86})`; g.lineWidth = 2.1; const x = k * 2 - 34; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 10, (k % 2 ? 1 : -1) * (10 + r() * 7)); g.stroke(); }
      } else for (let k = 0; k < 5; k++) { g.save(); g.rotate((k - 2) * 0.42 + r() * 0.2); g.translate(30, 0); blade(28 + r() * 8, 3.4, t + r() * 26); g.restore(); }
      g.restore();
    }
  });
}

let twigs: CanvasTexture | null = null, blossom: CanvasTexture | null = null;
/** What a spray of leaves is growing on, for when they've gone. */
export const twigCard = () => (twigs ??= canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(63);
  g.clearRect(0, 0, w, h); g.lineCap = 'round';
  const grow = (x: number, y: number, a: number, l: number, t: number) => {
    const n = 200 + r() * 55; g.strokeStyle = `rgb(${n},${n},${n})`; g.lineWidth = t;
    const bend = a + (r() - 0.5) * 0.5, x1 = x + Math.cos(bend) * l, y1 = y + Math.sin(bend) * l;
    if (Math.hypot(x1 - w / 2, y1 - h / 2) > w * 0.47) return;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
    if (l < 7) return;
    grow(x1, y1, a + (r() - 0.5) * 0.4, l * 0.84, t * 0.8); if (r() < 0.85) grow(x1, y1, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), l * 0.7, t * 0.66);
  };
  for (let i = 0; i < 6; i++) grow(w / 2 + (r() - 0.5) * 60, h / 2 + (r() - 0.5) * 60, (i / 6) * 6.283 + r(), 26 + r() * 10, 4.4);
}));
/** Cherry blossom, five petals and a notch in each, thick enough to hide the branch. */
export const blossomCard = () => (blossom ??= canvasTexture(512, 512, (g, w, h) => {
  const r = seeded(64);
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round'; const heads: [number, number][] = [];
  for (let i = 0; i < 11; i++) { let x = w / 2 + (r() - 0.5) * 120, y = h / 2 + (r() - 0.5) * 120, a = (i / 11) * 6.283 + r(); g.strokeStyle = 'rgb(118,92,88)';
    for (let k = 0; k < 5; k++) { const nx = x + Math.cos(a) * 40, ny = y + Math.sin(a) * 40; if (Math.hypot(nx - w / 2, ny - h / 2) > w * 0.42) break; g.lineWidth = 5 - k * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 0.8; if (k) heads.push([x, y]); } }
  for (let i = 0; i < 430; i++) {
    const t = 176 + (i / 430) * 79, s = 11.5 + r() * 5, hd = heads[i % heads.length], b0 = r() * 6.283, q0 = Math.sqrt(r()) * 44;
    g.save(); g.translate(hd[0] + Math.cos(b0) * q0, hd[1] + Math.sin(b0) * q0); g.rotate(r() * 6); g.scale(1, 0.6 + r() * 0.4);
    for (let k = 0; k < 5; k++) {
      g.rotate(1.2566); g.fillStyle = `rgb(${t},${t * (0.93 + r() * 0.05)},${t * (0.95 + r() * 0.05)})`;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.4, -s * 0.62, s * 1.15, -s * 0.55, s * 0.98, 0); g.bezierCurveTo(s * 1.15, s * 0.55, s * 0.4, s * 0.62, 0, 0); g.fill();
    }
    g.fillStyle = `rgb(${t},${t * 0.68},${t * 0.74})`; g.beginPath(); g.arc(0, 0, s * 0.2, 0, 7); g.fill();
    g.fillStyle = `rgb(${t},${t * 0.92},${t * 0.6})`; for (let k = 0; k < 5; k++) { const b = k * 1.2566 + 0.6; g.beginPath(); g.arc(Math.cos(b) * s * 0.33, Math.sin(b) * s * 0.33, 1.1, 0, 7); g.fill(); }
    g.restore();
  }
}));

/** A mophead of four-petalled florets. */
export const floretCard = () => canvasTexture(256, 256, (g, w, h) => {
  const r = seeded(61);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 0.4, t = 165 + (i / 130) * 80;
    g.save(); g.translate(w / 2 + Math.cos(a) * q * w, h / 2 + Math.sin(a) * q * h); g.rotate(r() * 3);
    g.fillStyle = `rgb(${t},${t},${t})`;
    for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(7, 0, 7.5, 6, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(120,120,90,0.8)'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill();
    g.restore();
  }
});

/** Painted lettering board. */
export function signTexture(text: string, o: { bg: string; fg: string; w?: number; h?: number; vertical?: boolean; border?: string; size?: number }) {
  const w = o.w ?? 512, h = o.h ?? 128;
  return canvasTexture(w, h, (g) => {
    g.fillStyle = o.bg; g.fillRect(0, 0, w, h);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.min(w, h) * 0.07; g.strokeRect(0, 0, w, h); }
    g.fillStyle = o.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const chars = [...text];
    const size = o.size ?? (o.vertical ? Math.min(w * 0.74, (h * 0.88) / chars.length) : Math.min(h * 0.66, (w * 0.9) / chars.length));
    g.font = `bold ${size}px ${JP_FONT}`;
    if (o.vertical) chars.forEach((c, i) => g.fillText(c, w / 2, h / 2 + (i - (chars.length - 1) / 2) * size * 1.08));
    else g.fillText(text, w / 2, h / 2 + size * 0.04);
  });
}

type Lettering = [text: string, bg: string, fg: string, trim?: string];
/** A sheet of boards: two rows of upright ones, eight of wide ones, a row of door curtains and a row of menus. */
export const paintedSheet = (S: number, upright: Lettering[], wide: Lettering[], cloths: Lettering[], bills: number) => canvasTexture(S, S, (g) => {
  const r = seeded(77);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const board = (x: number, y: number, w: number, h: number, [text, bg, fg, trim]: Lettering, down: boolean) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (trim) { g.strokeStyle = trim; g.lineWidth = 7; g.strokeRect(x + 7, y + 7, w - 14, h - 14); }
    g.fillStyle = fg;
    const chars = [...text], size = down ? Math.min(w * 0.76, (h * 0.86) / chars.length / 1.05) : Math.min(h * 0.72, (w * 0.86) / chars.length);
    g.font = `bold ${size}px ${JP_FONT}`;
    // Long vowels stand on end when written downwards
    if (down) chars.forEach((c, i) => { const cy = y + h / 2 + (i - (chars.length - 1) / 2) * size * 1.06; if (c === 'ー') { g.save(); g.translate(x + w / 2, cy); g.rotate(Math.PI / 2); g.scale(1, -1); g.fillText(c, 0, 0); g.restore(); } else g.fillText(c, x + w / 2, cy); });
    else g.fillText(text, x + w / 2, y + h / 2 + size * 0.04);
    g.restore();
  };
  upright.forEach((b, i) => board((i % 16) * 128, Math.floor(i / 16) * 512, 128, 512, b, true));
  wide.forEach((b, i) => board((i % 4) * 512, 1024 + Math.floor(i / 4) * 96, 512, 96, b, false));
  cloths.forEach((b, i) => {
    const x = i * 256, y = 1792;
    board(x, y, 256, 96, b, false);
    g.fillStyle = 'rgba(0,0,0,0.45)'; for (const k of [1, 2, 3]) g.fillRect(x + k * 64 - 1, y + 14, 3, 82); // slits
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < 8; k++) g.fillRect(x + k * 32 + 6, y, 12, 96);
  });
  for (let i = 0; i < bills; i++) {
    const x = i * 128, y = 1888, dark = i % 4 === 0, ink = dark ? '#f1ead6' : ['#7a2a1c', '#23384f', '#2f4a34'][i % 3];
    g.fillStyle = dark ? '#1f2522' : ['#f3ecd8', '#efe0b6', '#dfe6e2'][i % 3]; g.fillRect(x, y, 128, 160);
    g.fillStyle = ink; g.font = `bold 26px ${JP_FONT}`; g.fillText(['本日の品', 'おすすめ', '夏祭り', '定食'][i % 4], x + 64, y + 24);
    if (i % 4 === 2) { g.fillStyle = '#d8553a'; g.beginPath(); g.arc(x + 64, y + 92, 38, 0, 7); g.fill(); g.fillStyle = '#f7e3a4'; g.beginPath(); g.arc(x + 74, y + 84, 14, 0, 7); g.fill(); } else for (let k = 0; k < 6; k++) { g.globalAlpha = 0.75; g.fillRect(x + 14, y + 48 + k * 17, 44 + r() * 30, 6); g.fillRect(x + 94, y + 48 + k * 17, 20, 6); g.globalAlpha = 1; }
  }
});

/** Everything that gets painted on tarmac, worn by a few winters. */
export const roadPaint = () => canvasTexture(1024, 1024, (g, W, H) => {
  const r = seeded(91); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  ['止まれ', '徐行', '文', '30'].forEach((word, i) => {
    const chars = i === 3 ? [word] : [...word], x = i * 256 + 128, tall = 480 / chars.length;
    g.fillStyle = i === 3 ? '#e2a83a' : '#eceadf';
    // Read from low down, so stretched along the road: the first character is the farthest
    chars.forEach((c, k) => { g.save(); g.translate(x, 16 + tall * (k + 0.5)); g.font = `bold 200px ${JP_FONT}`; g.scale(i === 3 ? 0.95 : 1.12, tall / 205); g.fillText(c, 0, 0); g.restore(); });
  });
  g.fillStyle = '#eceadf'; for (let x = 20; x < W; x += 126) g.fillRect(x, 516, 66, 248);
  g.fillRect(0, 772, W, 110);
  g.fillStyle = '#5a5852'; g.beginPath(); g.arc(64, 960, 58, 0, 7); g.fill(); g.strokeStyle = '#86837a'; g.lineWidth = 5; for (const k of [50, 34, 18]) { g.beginPath(); g.arc(64, 960, k, 0, 7); g.stroke(); } for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(64, 960); g.lineTo(64 + Math.cos(k * 0.785) * 50, 960 + Math.sin(k * 0.785) * 50); g.stroke(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`; g.fillRect(r() * W, r() * 880, 1 + r() * 4, 1 + r() * 7); }
  g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, 0, W, 884);
});

let net: CanvasTexture | null = null;
/** Knotted mesh, one layer lying over another. */
export const netting = () => (net ??= canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#77776f'; g.fillRect(0, 0, w, h); const n = 8, s = w / n;
  const layer = (off: number, color: string, wide: number) => { g.strokeStyle = color; g.lineWidth = wide; for (let i = -n; i <= n * 2; i++) for (const d of [-1, 1]) { g.beginPath(); for (let y = 0; y <= h; y += 4) { const x = i * s + off + d * (y % (h * 2)) + Math.sin(((y + off) / h) * Math.PI * 4) * 3; if (y) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } };
  layer(9, '#a9a99f', 3); layer(0, '#f3f3e8', 3.6); g.fillStyle = '#ffffff'; for (let i = 0; i <= n * 2; i++) for (let k = 0; k <= n * 2; k++) if ((i + k) % 2 === 0) { g.beginPath(); g.arc((i * s) / 2, (k * s) / 2, 3.4, 0, 7); g.fill(); }
}));
