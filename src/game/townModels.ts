import { SphereGeometry } from 'three';
import { seeded } from '../core/math';
import { busStop, laundry, pottedPlants, signFace, vendingMachine } from '../world/Buildings';
import { netPile } from '../world/lumps';
import { bicycle } from '../world/Details';
import type { Kit } from '../world/Kit';
import { QUAY, site } from '../world/layout';
import { board } from '../world/MainlandBuildings';
import { registerSign } from '../world/materials';
import { awning, chochin, crateStack, display, stool } from '../world/streetThings';
import { canvasTexture, signTexture } from '../world/textures';
import { planter, plant } from './fixModels';
import type { ChangeId } from './growth';

type Ground = (x: number, z: number) => number;
const LAMPS = [46, 55, 64, 73, 82], POST = 134.4;

/** Rain shutters: old boards slid across a window, and left there. */
export function shutter(kit: Kit, w: number, h: number, x: number, y: number, z: number) {
  const n = Math.max(2, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) kit.box('planks', i % 2 ? '#7c6c5a' : '#73634f', w / n + 0.02, h + 0.12, 0.04, x - w / 2 + ((i + 0.5) * w) / n, y, z + (i % 2) * 0.03);
  for (const s of [-1, 1]) kit.box('timber', '#4b3d32', w + 0.16, 0.07, 0.11, x, y + s * (h / 2 + 0.08), z);
}
/** The Kubos' house, from the front: windows are where the house itself has them. */
const FRONT = { z: 1.12, up: 0.36 }, WINDOWS: [w: number, h: number, x: number, y: number, z: number][] = [[4.4, 1.95, -1.4, 1.47, FRONT.z], [1.7, 2.05, 2.5, 1.46, FRONT.z], [2.6, 1.15, -1.65, 4.77, FRONT.up], [1.8, 1.15, 1.75, 4.77, FRONT.up]];
const kubo = (kit: Kit, ground: Ground, fn: () => void) => { const s = site('kubo'); kit.at(s.x, ground(s.x, s.z), s.z, s.rot, fn); };

/** Ten children, one whale. */
const mural = () => canvasTexture(1536, 440, (g, w, h) => {
  const r = seeded(17), sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f6d9a4'); sky.addColorStop(0.3, '#f3b98a'); sky.addColorStop(0.34, '#4f9fb4'); sky.addColorStop(1, '#1f5876');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ef6b45'; g.beginPath(); g.arc(w * 0.83, h * 0.3, 74, Math.PI, 0); g.fill();
  g.strokeStyle = '#ef6b45'; g.lineWidth = 9; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) * Math.PI) / 9; g.beginPath(); g.moveTo(w * 0.83 + Math.cos(a) * 92, h * 0.3 + Math.sin(a) * 92); g.lineTo(w * 0.83 + Math.cos(a) * 122, h * 0.3 + Math.sin(a) * 122); g.stroke(); }
  g.lineWidth = 6;
  for (let row = 0; row < 7; row++) { g.strokeStyle = ['#8fd0d6', '#6fb8c6', '#dff1ee'][row % 3]; g.globalAlpha = 0.55; g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, h * (0.38 + row * 0.095) + Math.sin(x / 34 + row * 1.7) * 7); g.stroke(); } g.globalAlpha = 1;
  // The whale, nose to the left
  const body = () => { g.beginPath(); g.moveTo(330, 230); g.bezierCurveTo(330, 110, 560, 84, 760, 130); g.bezierCurveTo(900, 164, 980, 214, 1064, 170); g.bezierCurveTo(1050, 128, 1060, 92, 1104, 70); g.bezierCurveTo(1122, 110, 1140, 132, 1186, 138); g.bezierCurveTo(1168, 184, 1126, 208, 1096, 214); g.bezierCurveTo(1010, 300, 830, 356, 620, 350); g.bezierCurveTo(430, 344, 330, 320, 330, 230); g.closePath(); };
  body(); g.fillStyle = '#23465f'; g.fill();
  g.save(); body(); g.clip(); g.fillStyle = '#eef0e4'; g.beginPath(); g.ellipse(560, 366, 300, 76, 0.04, 0, 7); g.fill();
  g.strokeStyle = '#9db6bd'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(360 + i * 12, 300 + i * 6); g.quadraticCurveTo(540, 318 + i * 6, 760, 306 + i * 7); g.stroke(); }
  for (let i = 0; i < 34; i++) { g.fillStyle = ['#7fb7c4', '#f0c65a', '#ee8f7a', '#eef0e4'][i % 4]; g.beginPath(); g.arc(470 + r() * 500, 134 + r() * 120, 4 + r() * 8, 0, 7); g.fill(); } g.restore();
  g.fillStyle = '#fbf8ec'; g.beginPath(); g.arc(436, 222, 21, 0, 7); g.fill(); g.fillStyle = '#1a2a36'; g.beginPath(); g.arc(431, 224, 11, 0, 7); g.fill();
  g.fillStyle = '#1c3a50'; g.beginPath(); g.moveTo(600, 290); g.quadraticCurveTo(640, 390, 740, 404); g.quadraticCurveTo(724, 330, 690, 284); g.fill();
  g.strokeStyle = '#eaf6f4'; g.lineWidth = 10; for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(560, 98); g.quadraticCurveTo(560 + s * 14, 42, 560 + s * 62, 46 - (s ? 0 : 26)); g.stroke(); }
  // One fish each
  for (let i = 0; i < 10; i++) {
    const x = [96, 190, 262, 120, 226, 1230, 1330, 1290, 1440, 1400][i], y = [212, 282, 190, 356, 396, 262, 210, 356, 300, 396][i], s = 17 + ((i * 7) % 5) * 4, c = ['#f0c65a', '#ee7f5f', '#f3efe0', '#9fd08a', '#e7a0b8'][i % 5];
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s * 1.5, s * 0.85, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + s * 1.2, y); g.lineTo(x + s * 2.2, y - s * 0.8); g.lineTo(x + s * 2.2, y + s * 0.8); g.fill();
    g.fillStyle = '#26323a'; g.beginPath(); g.arc(x - s * 0.8, y - s * 0.15, 4, 0, 7); g.fill();
  }
  // And a small white truck
  g.save(); g.translate(872, 396); g.fillStyle = '#f7f4ea'; g.fillRect(0, -44, 38, 40); g.fillRect(38, -24, 70, 20); g.fillStyle = '#6fa9bb'; g.fillRect(5, -38, 22, 16); g.fillStyle = '#e08a3c'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(56 + i * 17, -31, 8, 0, 7); g.fill(); }
  g.fillStyle = '#22282c'; for (const x of [20, 86]) { g.beginPath(); g.arc(x, 0, 11, 0, 7); g.fill(); } g.restore();
  for (let i = 0; i < 10; i++) { const x = 1190 + i * 33, y = 30 + (i % 2) * 14; g.fillStyle = ['#d9523c', '#2f6f9a', '#3f8a72', '#efb73e'][i % 4]; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x - 9 + k * 6, y - 14 + Math.abs(k - 1.5) * 2, 2.8, 7, 0, 0, 7); g.fill(); } }
});

function stall(kit: Kit, x: number, n: number) {
  // Facing the road, with its back to the sea
  kit.at(x, 0, 138, Math.PI, () => {
    for (const s of [-1, 1]) for (const [z, h] of [[-0.9, 2.93], [0.75, 2.2]] as const) kit.cyl('metal', '#c9ccc6', 0.025, 0.025, h, s * 1.5, h / 2, z, { seg: 7, thin: true });
    awning(kit, 3.3, 0, 3, -1, 2.3, ['#c8412e', '#2f6f9a', '#3f8a72'][n], true);
    display(kit, 2.8, 0, 0.1, n * 5 + 2, n === 1);
    kit.at(1, 0.98, 0.36, 0, () => { kit.box('plain', '#f4efe0', 0.62, 0.3, 0.02, 0, 0, 0); signFace(kit, registerSign(`stall${n}`, signTexture(['朝どれ', '浜の魚', '産直'][n], { bg: '#fbf6e6', fg: '#c8412e', w: 320, h: 150 })), 0.58, 0.26, 0, 0, 0.013); });
    crateStack(kit, -1.1, -1.4, 2 + n); crateStack(kit, 1.2, -1.5, 3 - n);
  });
}

/** What each change adds, and what was there before it. `on` is whether it has happened. */
export const TOWN_MODELS: Record<ChangeId, (kit: Kit, on: boolean, ground: Ground) => void> = {
  flowers: (kit, on, ground) => {
    if (!on) return;
    kit.at(0, QUAY.y, 0, 0, () => { LAMPS.forEach((x, i) => planter(kit, x + 1.35, POST, 1.7, true, i * 3)); });
    const r = seeded(5);
    for (let i = 0; i < 74; i++) { const x = 38 + (i / 74) * 57, z = 127.6 + Math.sin(x * 0.4) * 0.7 + (r() - 0.5) * 1.3; if (Math.abs(x - 62.2) < 4.4) continue; kit.at(x, ground(x, z), z, r() * 6, () => plant(kit, i, i % 5 !== 0, 1.1 + r() * 0.5)); }
  },
  boats: (kit, on) => {
    if (on) kit.at(0, QUAY.y, 0, 0, () => { netPile(kit, 90.95, 146.3, 0.95); crateStack(kit, 85.6, 146.5, 4); crateStack(kit, 85.1, 146.3, 2); kit.cyl('plain', '#4a86a0', 0.3, 0.26, 0.55, 84.3, 0.28, 146.4, { seg: 12, thin: true }); });
  },
  kubo: (kit, on, ground) => kubo(kit, ground, () => {
    if (!on) {
      for (const [w, h, x, y, z] of WINDOWS) shutter(kit, w, h, x, y, z);
      kit.box('timber', '#6d5a46', 0.08, 1.5, 0.08, 4.4, 0.7, 5.2, { thin: true });
      board(kit, 'akiya', '空き家', 4.4, 1.35, 5.26, 1.3, '#efe6cc', '#7a4a3a', 0.5);
      for (let i = 0; i < 16; i++) kit.at(-4.6 + (i * 1.37) % 7.6, 0, 2.4 + ((i * 0.83) % 3), i, () => plant(kit, i, false, 1.5));
      return;
    }
    kit.lamp(-1.4, 1.5, 1.95, 0.8); kit.lamp(2.5, 2.4, 1.6, 0.5); kit.lamp(-1.6, 4.8, 1.2, 0.35);
    laundry(kit, -3.7, 4.6); pottedPlants(kit, 0.65, 2.6, 4);
    bicycle(kit, 3.7, 2.9, 0.4, '#3f7f9a'); kit.at(5, 0, 2.4, 0.9, () => { kit.at(0, 0, 0, 0, () => bicycle(kit, 0, 0, 0, '#e0668a')); });
    kit.geo('plain', '#f4f1e6', new SphereGeometry(0.12, 14, 10), 2.4, 0.12, 5.4);
    board(kit, 'kubo', '久保', 3.75, 1.9, FRONT.z + 0.06, 0.55, '#e7d4a8', '#33281f', 0.24);
    kit.box('planks', '#c69a6a', 1.5, 0.05, 0.4, -1.4, 0.55, 2.7); // the engawa wanted a step
  }),
  mural: (kit, on, ground) => {
    if (!on) return;
    const s = site('market');
    kit.at(s.x, ground(s.x, s.z), s.z, s.rot, () => { signFace(kit, registerSign('mural', mural()), 11.7, 3.35, 0, 1.86, -4.68, Math.PI); });
    kit.at(20.4, ground(20.4, 138.2), 138.2, 0.4, () => { for (let i = 0; i < 5; i++) { const c = ['#d9523c', '#2f6f9a', '#efb73e', '#3f8a72', '#f3efe0'][i]; kit.cyl('metal', '#b9beba', 0.09, 0.09, 0.2, (i % 3) * 0.27, 0.1, i > 2 ? 0.26 : 0, { seg: 12 }); kit.cyl('plain', c, 0.08, 0.08, 0.02, (i % 3) * 0.27, 0.205, i > 2 ? 0.26 : 0, { seg: 12 }); } });
  },
  morning: (kit, on) => {
    if (on) kit.at(0, QUAY.y, 0, 0, () => { [79, 82.8, 86.6].forEach((x, i) => stall(kit, x, i)); board(kit, 'asaichi', '朝市', 77.2, 1.5, 136.6, 0.6, '#c8412e', '#fbf3df', 0.9); kit.box('timber', '#6d5a46', 0.07, 1.9, 0.07, 77.2, 0.95, 136.66, { thin: true }); });
  },
  bus: (kit, on, ground) => {
    if (!on) return;
    kit.at(62.5, ground(62.5, 125.4), 125.4, Math.PI, () => { kit.box('concrete', '#c4beb0', 6.8, 0.5, 2.9, 0.4, -0.2, 0.2); busStop(kit, '港村'); vendingMachine(kit, -2.6, -0.6, '#c43c32'); });
  },
  noodles: (kit, on) => {
    if (!on) return;
    kit.at(66.1, QUAY.y, 138.3, Math.PI, () => {
      // Counter, cupboards, two big wheels and a roof
      kit.box('planks', '#7a4a2e', 2.5, 0.9, 0.8, 0, 0.62, 0, { solid: true }); kit.box('planks', '#c69a6a', 2.8, 0.06, 0.62, 0, 1.08, 0.46);
      for (const s of [-1, 1]) { kit.cyl('timber', '#3c2c22', 0.36, 0.36, 0.07, s * 1.32, 0.36, -0.1, { rz: Math.PI / 2, seg: 18 }); for (const z of [-0.36, 0.7]) kit.box('timber', '#5a3a28', 0.07, 2.2, 0.07, s * 1.24, 1.2, z); }
      for (const s of [-1, 1]) kit.box('corrugated', '#7c3428', 3, 0.05, 1.05, 0, 2.42, 0.17 + s * 0.46, { rx: s * 0.36 });
      kit.cyl('metal', '#b9beba', 0.24, 0.22, 0.42, -0.6, 1.2, -0.12, { seg: 18 }); kit.cyl('metal', '#9aa3a2', 0.25, 0.25, 0.03, -0.6, 1.42, -0.12, { seg: 18 });
      for (let i = 0; i < 5; i++) kit.cyl('plain', i % 2 ? '#e9e4d4' : '#c8412e', 0.1, 0.06, 0.08, 0.3 + i * 0.16, 1.15, -0.1, { seg: 14 });
      const cloth = registerSign('ramen', signTexture('らーめん', { bg: '#b8352a', fg: '#fbf3df', w: 768, h: 128, size: 104 }));
      signFace(kit, cloth, 2.4, 0.4, 0, 2, 0.74); signFace(kit, cloth, 2.4, 0.4, 0, 2, 0.73, Math.PI);
      chochin(kit, -1.42, 1.9, 0.82, 0.2, '#e2502f', 0.7); chochin(kit, 1.42, 1.9, 0.82, 0.2, '#e2502f', 0.7); kit.lamp(0, 1.9, 0.3, 0.9);
      for (const x of [-1.1, 0, 1.1]) stool(kit, x, 1.25);
    });
  },
  lights: (kit, on) => {
    if (!on) return;
    const at = [[37.6, 5.2], ...LAMPS.map((x) => [x, 4.75]), [90.4, 4.7]], tints = ['#ffd58a', '#ffb27a', '#fff0cc', '#f7a07a'];
    for (let i = 0; i < at.length - 1; i++) {
      const [ax, ay] = at[i], [bx, by] = at[i + 1], n = 14;
      const p = (t: number) => [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * 0.75] as const;
      for (let k = 0; k < n; k++) {
        const [x0, y0] = p(k / n), [x1, y1] = p((k + 1) / n), len = Math.hypot(x1 - x0, y1 - y0);
        kit.box('plain', '#33302c', len, 0.018, 0.018, (x0 + x1) / 2, (y0 + y1) / 2, POST, { rz: Math.atan2(y1 - y0, x1 - x0) });
        if (k) { kit.geo('glow', tints[(i + k) % 4], new SphereGeometry(0.075, 9, 7), x0, y0 - 0.1, POST); }
      }
      const [mx, my] = p(0.5); kit.lamp(mx, my - 0.1, POST, 0.8);
    }
  },
};

/** The board on the way in, with a number on it that somebody keeps repainting. */
export function welcome(kit: Kit, people: number) {
  for (const s of [-1, 1]) kit.box('timber', '#6d4f38', 0.12, 2.1, 0.12, s * 1.15, 1, 0, { thin: true });
  kit.box('planks', '#8a6a4c', 2.7, 1.1, 0.07, 0, 1.55, 0); kit.box('tiles', '#4a5d6e', 3, 0.07, 0.5, 0, 2.2, 0);
  const face = registerSign(`people${people}`, canvasTexture(768, 300, (g, w, h) => {
    g.fillStyle = '#f5eeda'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2f4a5c';
    g.font = 'bold 92px "Zen Maru", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", sans-serif'; g.fillText('港村へようこそ', w / 2, h * 0.31);
    g.fillStyle = '#c8412e'; g.font = 'bold 88px "Zen Maru", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", sans-serif'; g.fillText(`人口 ${people} 人`, w / 2, h * 0.73);
  }));
  for (const s of [0, Math.PI]) signFace(kit, face, 2.5, 0.98, 0, 1.55, s ? -0.045 : 0.045, s);
}
