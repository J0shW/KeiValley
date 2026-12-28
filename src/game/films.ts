import { clamp, lerp, smoothstep } from '../core/math';

export const W = 512, H = 288;
type Pen = CanvasRenderingContext2D;
/** `t` runs 0 to 1 through the scene, `s` in seconds. */
interface Scene { says?: string; for: number; draw: (p: Pen, t: number, s: number) => void }
export interface Film { title: string; by: string; tint: string; ink: string; scenes: Scene[]; /** Somebody in the room, partway through. */ aside: string; after: string }

const INK = '#17120f';
const dot = (p: Pen, x: number, y: number, r: number, ry = r, turn = 0) => { p.beginPath(); p.ellipse(x, y, r, ry, turn, 0, 7); p.fill(); };
const poly = (p: Pen, ...at: number[]) => { p.beginPath(); for (let i = 0; i < at.length; i += 2) p.lineTo(at[i], at[i + 1]); p.closePath(); p.fill(); };
const line = (p: Pen, w: number, ...at: number[]) => { p.lineWidth = w; p.lineCap = p.lineJoin = 'round'; p.beginPath(); for (let i = 0; i < at.length; i += 2) p.lineTo(at[i], at[i + 1]); p.stroke(); };
const shade = (p: Pen, k: number) => { p.fillStyle = p.strokeStyle = `rgba(23,18,15,${k})`; };
const hills = (p: Pen, y: number, tall: number, slip: number, k: number) => { shade(p, k); p.beginPath(); p.moveTo(0, H); for (let x = 0; x <= W; x += 8) p.lineTo(x, y - Math.abs(Math.sin((x + slip) * 0.011) + Math.sin((x + slip) * 0.023) * 0.5) * tall); p.lineTo(W, H); p.fill(); };
const sea = (p: Pen, y: number, s: number, k = 0.55) => { for (let i = 0; i < 5; i++) { shade(p, k * (0.35 + i * 0.16)); p.beginPath(); p.moveTo(0, H); for (let x = 0; x <= W; x += 8) p.lineTo(x, y + i * 17 + Math.sin(x * 0.03 + s * (0.8 + i * 0.2) + i * 2) * (2 + i)); p.lineTo(W, H); p.fill(); } };
const at = (p: Pen, x: number, y: number, size: number, fn: () => void, turn = 0) => { p.save(); p.translate(x, y); p.rotate(turn); p.scale(size, Math.abs(size)); fn(); p.restore(); };

/** A cat, sat facing right, about 40 tall. */
const cat = (p: Pen, x: number, y: number, size: number, s: number, o: { cap?: boolean; walk?: boolean } = {}) => at(p, x, y, size, () => {
  shade(p, 1); const w = o.walk ? Math.sin(s * 9) : 0;
  if (o.walk) { dot(p, 0, -17, 17, 8); dot(p, 19, -25, 8); for (const [lx, k] of [[-11, 1], [-7, -1], [8, -1], [12, 1]]) line(p, 3.4, lx, -13, lx + w * k * 5, 0); line(p, 3.4, -16, -20, -25, -32 + w * 3, -22, -41); poly(p, 13, -30, 14, -39, 19, -32); poly(p, 19, -32, 24, -39, 25, -30); }
  else { dot(p, 0, -11, 11, 12); dot(p, 3, -20, 8, 11); dot(p, 5, -32, 8.5, 7.5); poly(p, -2, -35, -1, -44, 5, -38); poly(p, 6, -38, 11, -44, 12, -35); line(p, 3.4, -8, -3, -18, -4, -22, -12 + Math.sin(s * 2) * 3); }
  if (o.cap) { const cx = o.walk ? 19 : 5, cy = o.walk ? -32 : -39; p.fillStyle = '#f4ecd8'; p.fillRect(cx - 8, cy - 5, 16, 5); shade(p, 1); p.fillRect(cx - 8, cy, 19, 2.4); }
});
const ferry = (p: Pen, x: number, y: number, size: number, s: number) => at(p, x, y, size, () => { shade(p, 0.95); poly(p, -70, -18, 74, -22, 60, 8, -60, 8); p.fillRect(-46, -40, 74, 22); p.fillRect(-28, -54, 36, 15); p.fillRect(-20, -72, 11, 20); p.fillStyle = '#f0e6cc'; for (let i = 0; i < 6; i++) dot(p, -38 + i * 11.5, -29, 3); shade(p, 0.25); for (let i = 0; i < 5; i++) { const q = (s * 0.35 + i / 5) % 1; dot(p, -14 - q * 50, -78 - q * 26, 4 + q * 11); } }, Math.sin(s * 1.2) * 0.025);
const person = (p: Pen, x: number, y: number, size: number, o: { walk?: number; hat?: 'straw' | 'reed'; dress?: boolean; arms?: number; sword?: boolean } = {}) => at(p, x, y, size, () => {
  shade(p, 1); const w = o.walk ?? 0;
  line(p, 5, 0, -26, w * 8, 0); line(p, 5, 0, -26, -w * 8, 0);
  if (o.dress) poly(p, -5, -46, 5, -46, 12, -9, -12, -9); else p.fillRect(-6, -48, 12, 25);
  dot(p, 0, -56, 6.6); const a = o.arms ?? 0; line(p, 3.6, -4, -45, -13, -36 - a * 20); line(p, 3.6, 4, -45, 13, -36 - a * 20);
  if (o.hat) poly(p, o.hat === 'reed' ? -17 : -12, -57, 0, o.hat === 'reed' ? -71 : -68, o.hat === 'reed' ? 17 : 12, -57); if (o.sword) line(p, 2, -14, -23, 11, -33);
});
const truck = (p: Pen, x: number, y: number, size: number, s: number, load = false) => at(p, x, y + Math.sin(s * 17) * 0.6, size, () => { shade(p, 1); p.fillRect(-46, -24, 92, 16); poly(p, 14, -22, 14, -50, 38, -50, 46, -28, 46, -22); p.fillStyle = '#efe4c8'; poly(p, 21, -31, 21, -45, 36, -45, 41, -31); shade(p, 1); for (const k of [-29, 28]) dot(p, k, -6, 9); if (load) { p.fillRect(-40, -40, 17, 16); p.fillRect(-21, -36, 15, 12); p.fillRect(-36, -53, 15, 13); } });
const house = (p: Pen, x: number, y: number, k: number) => { p.fillRect(x, y - 26 * k, 40 * k, 26 * k); poly(p, x - 8 * k, y - 25 * k, x + 20 * k, y - 45 * k, x + 48 * k, y - 25 * k); };
const beast = (p: Pen, x: number, y: number, size: number, s: number) => at(p, x, y, size, () => {
  shade(p, 0.97); poly(p, 0, -190, 48, -112, -48, -112); dot(p, 0, -82, 40, 58);
  p.lineWidth = 12; for (let i = 0; i < 6; i++) { const b = (i - 2.5) * 13; p.beginPath(); p.moveTo(b, -38); p.quadraticCurveTo(b * 2 + Math.sin(s * 2 + i) * 18, -10, b * 2.6 + Math.sin(s * 1.5 + i * 2) * 24, 34); p.stroke(); }
  p.fillStyle = '#f6eccf'; for (const k of [-1, 1]) dot(p, k * 17, -76, 11); shade(p, 1); for (const k of [-1, 1]) dot(p, k * 17 + Math.sin(s) * 4, -74, 4.6);
});
const snow = (p: Pen, s: number, n = 90) => { p.fillStyle = 'rgba(255,253,244,.85)'; for (let i = 0; i < n; i++) dot(p, (i * 97 + Math.sin(s + i) * 9 + s * 22) % W, (i * 53 + s * (26 + (i % 4) * 10)) % H, 1.2 + (i % 3) * 0.7); };

export const FILMS: Film[] = [
  { title: 'The Cat Who Took the Ferry', by: 'a film in five parts, for people with cats', tint: '#efe3c6', ink: INK, aside: 'That is my cat. That is exactly my cat.', after: 'Nobody could agree whether the cat had planned it.', scenes: [
    { says: 'Every morning, the cat watched the ferry leave.', for: 7, draw: (p, t, s) => { hills(p, 130, 34, 0, 0.2); sea(p, 150, s); ferry(p, lerp(250, 460, t), 158, 0.62, s); shade(p, 1); p.fillRect(0, 232, 200, 60); cat(p, 120, 233, 1.7, s); } },
    { says: 'One morning, it did not leave without her.', for: 7, draw: (p, t, s) => { sea(p, 170, s); ferry(p, 380, 190, 1.35, s); shade(p, 1); p.fillRect(0, 226, 290, 70); line(p, 6, 280, 226, 340, 178); cat(p, lerp(-20, 300, t), lerp(226, t > 0.85 ? 200 : 226, smoothstep(0.85, 1, t)), 1.35, s, { walk: true }); } },
    { says: 'The captain was asleep. The sea was not.', for: 8, draw: (p, _t, s) => { p.save(); p.translate(256, 160); p.rotate(Math.sin(s * 1.3) * 0.12); p.translate(-256, -160); sea(p, 150, s * 2.2, 0.32); shade(p, 1); p.fillRect(-60, 226, 640, 120); p.fillRect(110, 0, 12, 230); p.fillRect(400, 0, 12, 230); p.fillRect(-60, 0, 640, 34); at(p, 334, 226, 1.5, () => { shade(p, 1); dot(p, 0, -12, 26, 12); dot(p, 25, -17, 8); poly(p, 17, -20, 25, -32, 34, -20); }); cat(p, 200, 226, 2.1, s, { cap: true }); shade(p, 1); p.fillRect(249, 176, 8, 52); p.lineWidth = 5; p.beginPath(); p.arc(253, 168, 24, 0, 7); p.stroke(); for (let i = 0; i < 3; i++) { const a = s * 1.6 + i * 2.1; for (const e of [0, Math.PI]) line(p, 3.5, 253, 168, 253 + Math.cos(a + e) * 33, 168 + Math.sin(a + e) * 33); } p.restore(); } },
    { says: 'She brought it in without a scratch. The boat, that is.', for: 7, draw: (p, t, s) => { hills(p, 170, 60, 90, 0.3); sea(p, 190, s); ferry(p, lerp(-60, 210, smoothstep(0, 0.9, t)), 206, 1.05, s); shade(p, 1); p.fillRect(320, 222, 200, 70); for (let i = 0; i < 5; i++) person(p, 350 + i * 32, 224, 0.95 + (i % 2) * 0.15, { arms: 0.6 + Math.sin(s * 6 + i) * 0.4, dress: i % 2 > 0 }); } },
    { says: 'They gave her a hat. She has never once worn it on a Sunday.', for: 8, draw: (p, t, s) => { shade(p, 0.12); dot(p, 256, 120, 96 + Math.sin(s) * 3); sea(p, 200, s, 0.5); shade(p, 1); p.fillRect(160, 236, 200, 60); cat(p, 252, 237, lerp(2.4, 2.9, t), s, { cap: true }); } },
  ] },
  { title: 'The Thing off Hamasaki', by: 'with a cast of thousands, and one squid', tint: '#d9e4dc', ink: INK, aside: 'You can see the string. There! On the left arm.', after: 'You could see the string. It did not matter at all.', scenes: [
    { says: 'It came from the deep. Nobody had been rude to it. It just came.', for: 7, draw: (p, t, s) => { hills(p, 120, 26, 40, 0.16); beast(p, 270, lerp(400, 214, smoothstep(0, 1, t)), 0.9, s); sea(p, 176, s * 1.6, 0.7); } },
    { says: '"Has anybody tried talking to it?" said nobody.', for: 7, draw: (p, _t, s) => { p.save(); p.translate(Math.sin(s * 40) * 2, 0); beast(p, 330, 214, 1.15, s); shade(p, 1); for (let i = 0; i < 7; i++) house(p, i * 78 - 20, 246 + (i % 2) * 8, 1.2 + (i % 3) * 0.2); for (let i = 0; i < 9; i++) person(p, (i * 61 + s * 70) % 560 - 20, 286, 0.62, { walk: Math.sin(s * 11 + i), arms: 1 }); p.restore(); } },
    { says: 'They sent the fishing fleet. It ate the bait, and said thank you.', for: 7, draw: (p, _t, s) => { beast(p, 300, 190, 1, s); sea(p, 190, s * 1.4, 0.7); for (let i = 0; i < 4; i++) at(p, 60 + i * 52, 226 + Math.sin(s * 2 + i) * 5, 0.9, () => { shade(p, 1); poly(p, -26, -8, 28, -12, 18, 6, -18, 6); line(p, 2, 0, -8, 0, -34); line(p, 1.2, 0, -34, 60 - i * 8, -70); }, Math.sin(s * 2 + i) * 0.1); } },
    { says: 'Then a small girl gave it an umbrella, because it was raining.', for: 8, draw: (p, t, s) => { beast(p, 330, 232, 1.05, s); shade(p, 1); p.fillRect(0, 252, W, 40); person(p, 170, 254, 1.05, { dress: true, arms: smoothstep(0.1, 0.4, t) }); const x = lerp(186, 300, smoothstep(0.4, 0.8, t)), y = lerp(172, 44, smoothstep(0.4, 0.8, t)); shade(p, 1); p.beginPath(); p.arc(x, y, 34, Math.PI, 0); p.fill(); line(p, 3, x, y, x, y + 34); shade(p, 0.35); for (let i = 0; i < 60; i++) { const q = (i * 71 + s * 260) % 300; line(p, 1, (i * 47) % W, q, (i * 47) % W - 4, q + 12); } } },
    { says: 'It runs the noodle shop now. Eight bowls at a time.', for: 8, draw: (p, _t, s) => { shade(p, 1); p.fillRect(60, 34, 392, 16); for (let i = 0; i < 6; i++) { shade(p, 0.8); p.fillRect(84 + i * 60, 50, 46, 40 + Math.sin(s + i) * 2); } beast(p, 256, 236, 0.92, s); shade(p, 1); p.fillRect(40, 214, 432, 80); for (let i = 0; i < 8; i++) { const x = 84 + i * 49; p.beginPath(); p.arc(x, 200, 15, 0, Math.PI); p.fill(); shade(p, 0.3); const q = (s * 0.5 + i * 0.13) % 1; dot(p, x + Math.sin(s * 2 + i) * 4, 188 - q * 34, 3 + q * 7); shade(p, 1); } } },
  ] },
  { title: 'The Long Way Home', by: 'mostly walking', tint: '#dfe2e4', ink: INK, aside: 'He should have taken the bus.', after: 'It was mostly walking. A few people had something in their eye.', scenes: [
    { says: 'The war was over, so he started to walk.', for: 7, draw: (p, t, s) => { hills(p, 170, 80, t * 60, 0.18); hills(p, 220, 40, t * 160, 0.4); shade(p, 0.9); p.fillRect(0, 246, W, 50); person(p, lerp(80, 220, t), 248, 1.3, { walk: Math.sin(s * 4), hat: 'reed', sword: true }); snow(p, s, 50); } },
    { says: 'At the first river, he gave away his sword, for the ferryman\'s supper.', for: 7, draw: (p, t, s) => { hills(p, 150, 60, 200, 0.2); sea(p, 206, s * 0.6, 0.4); shade(p, 1); const x = lerp(140, 320, t); poly(p, x - 60, 214, x + 66, 210, x + 48, 230, x - 46, 230); person(p, x - 22, 216, 1.05, { hat: 'reed' }); person(p, x + 26, 214, 1.05, { arms: 0.3 }); line(p, 3, x + 40, 160, x + 60, 256); } },
    { says: 'On the mountain, he gave away his hat.', for: 8, draw: (p, t, s) => { hills(p, 260, 190, 300, 0.25); shade(p, 0.95); poly(p, 0, 288, 0, 268, 512, 190, 512, 288); at(p, 330, 218, 1.1, () => { shade(p, 0.75); dot(p, 0, -14, 14, 16); dot(p, 0, -36, 10); if (t > 0.5) { shade(p, 1); poly(p, -19, -40, 0, -56, 19, -40); } }); person(p, lerp(120, 282, smoothstep(0, 0.5, t)), lerp(250, 226, smoothstep(0, 0.5, t)), 1.15, { walk: t < 0.5 ? Math.sin(s * 4) : 0, hat: t < 0.5 ? 'reed' : undefined }); snow(p, s * 1.6, 130); } },
    { says: 'By the time he reached the sea, he had nothing left to carry.', for: 7, draw: (p, t, s) => { shade(p, 0.12); dot(p, 380, 120, 44); sea(p, 176, s * 0.7, 0.45); shade(p, 0.9); poly(p, 0, 288, 0, 226, 512, 262, 512, 288); person(p, lerp(40, 230, t), lerp(232, 244, t), 1.25, { walk: Math.sin(s * 5) }); } },
    { says: 'Which was lucky, because somebody ran at him.', for: 8, draw: (p, t, s) => { shade(p, 1); p.fillRect(0, 246, W, 50); house(p, 350, 248, 3); p.fillStyle = 'rgba(246,236,200,.95)'; p.fillRect(386, 196, 34, 34); person(p, 200, 248, 1.35, { arms: smoothstep(0.35, 0.5, t) * 0.8 }); const x = lerp(400, 224, smoothstep(0.05, 0.5, t)); person(p, x, 248, 0.85, { walk: t < 0.5 ? Math.sin(s * 14) : 0, arms: 0.9, dress: true }); snow(p, s * 0.7, 40); } },
  ] },
  { title: 'Minato, Summer 1974', by: 'found in a biscuit tin, in the hall cupboard', tint: '#f0d9ae', ink: '#2a1a10', aside: 'Oh. Oh, look. Look who it is.', after: 'Nobody spoke for a bit. Then everybody did.', scenes: [
    { says: '(The harbour. Somebody\'s thumb.)', for: 7, draw: (p, t, s) => { hills(p, 140, 44, 20, 0.22); sea(p, 160, s); ferry(p, lerp(330, 270, t), 176, 0.7, s); shade(p, 0.9); p.fillRect(0, 230, W, 60); for (let i = 0; i < 4; i++) person(p, 70 + i * 44, 232, 0.9, { arms: Math.max(0, Math.sin(s * 3 + i)) * 0.9, hat: i % 2 ? 'straw' : undefined, dress: i % 2 === 0 }); shade(p, 0.85); dot(p, 500, 290, 70, 90 - t * 60, -0.4); } },
    { says: '(A truck, very new. A young man, very proud of it.)', for: 8, draw: (p, t, s) => { hills(p, 150, 50, 120, 0.2); shade(p, 0.85); p.fillRect(0, 238, W, 60); truck(p, 270, 240, 1.75, t < 0.05 ? s : 0); person(p, 160, 242, 1.45, { hat: 'straw', arms: 0.35 + Math.max(0, Math.sin(s * 2.4)) * 0.6 }); } },
    { says: '(He is trying to teach her to drive. She is much better at it.)', for: 8, draw: (p, t, s) => { hills(p, 160, 60, s * 26, 0.2); shade(p, 0.55); for (let i = 0; i < 6; i++) { const x = ((i * 120 - s * 90) % 700 + 700) % 700 - 60; p.fillRect(x, 130, 5, 110); dot(p, x + 2, 126, 26, 20); } shade(p, 0.85); p.fillRect(0, 236, W, 60); truck(p, 256 + Math.sin(s * 0.9) * 30, 238, 1.5, s, true); if (t > 0.3) person(p, lerp(140, 40, t), 270, 1.2, { hat: 'straw', walk: Math.sin(s * 12), arms: 1 }); } },
    { says: '(The festival. They are not good dancers.)', for: 9, draw: (p, _t, s) => { shade(p, 0.16); p.fillRect(0, 0, W, H); line(p, 1.5, 0, 50, 256, 84, 512, 50); for (let i = 0; i < 9; i++) { const x = 30 + i * 57; p.fillStyle = 'rgba(255,238,190,.95)'; dot(p, x, 66 + Math.sin((i / 8) * Math.PI) * 28, 11, 13); } shade(p, 0.9); p.fillRect(0, 250, W, 40); for (const [x, d] of [[70, 0], [430, 1], [120, 1], [384, 0]] as const) person(p, x, 250, 0.85, { arms: 0.5 + Math.sin(s * 3 + x) * 0.5, dress: !!d }); const b = Math.abs(Math.sin(s * 3)) * 7; person(p, 236 + Math.sin(s * 1.5) * 9, 254 - b, 1.5, { hat: 'straw', arms: 0.6 + Math.sin(s * 3) * 0.4, walk: Math.sin(s * 3) * 0.7 }); person(p, 282 + Math.sin(s * 1.5) * 9, 254 - (7 - b), 1.4, { dress: true, arms: 0.6 - Math.sin(s * 3) * 0.4 }); } },
    { says: '(She has seen the camera. She waves. The film runs out.)', for: 8, draw: (p, t, s) => { shade(p, 0.12); dot(p, 256, 130, 130); const k = lerp(2.5, 2.9, t); person(p, 256, 330, k, { dress: true, arms: 0.45 + Math.sin(s * 5) * 0.45 }); p.fillStyle = `rgba(255,250,235,${smoothstep(0.72, 1, t)})`; p.fillRect(0, 0, W, H); } },
  ] },
];

const COUNT = 4, CARD = 4.5, END = 4;
export const lasts = (f: Film) => COUNT + CARD + END + f.scenes.reduce((n, s) => n + s.for, 0);

/** Draw one moment of a film. The gate wobbles, there's dust on it, and it's a different print every time. */
export function project(p: Pen, f: Film, s: number) {
  p.setTransform(1, 0, 0, 1, 0, 0); p.globalAlpha = 1; p.fillStyle = f.tint; p.fillRect(0, 0, W, H);
  p.setTransform(1, 0, 0, 1, (Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 1.6);
  const words = (text: string, y: number, size: number, k = 1) => { p.fillStyle = f.ink; p.globalAlpha = k; p.textAlign = 'center'; p.font = `700 ${size}px "Zen Maru", sans-serif`; p.fillText(text, W / 2, y, W - 40); p.globalAlpha = 1; };
  let t = s, black = 0;
  if (t < COUNT) { // Three, two, one
    p.strokeStyle = f.ink; p.lineWidth = 3; for (const r of [96, 84]) { p.beginPath(); p.arc(W / 2, H / 2, r, 0, 7); p.stroke(); }
    p.fillStyle = 'rgba(23,18,15,.22)'; p.beginPath(); p.moveTo(W / 2, H / 2); p.arc(W / 2, H / 2, 300, -Math.PI / 2, -Math.PI / 2 + (t % 1) * Math.PI * 2); p.fill(); line(p, 1.5, 0, H / 2, W, H / 2); line(p, 1.5, W / 2, 0, W / 2, H);
    words(`${COUNT - Math.floor(t)}`, H / 2 + 42, 118);
  } else if ((t -= COUNT) < CARD) { words(f.title, H / 2 - 4, 34, clamp(t * 1.5, 0, 1)); words(f.by, H / 2 + 34, 17, clamp(t * 1.5 - 1, 0, 0.8)); black = smoothstep(CARD - 0.5, CARD, t); }
  else {
    t -= CARD;
    const scene = f.scenes.find((x) => (t < x.for ? true : ((t -= x.for), false)));
    if (scene) { scene.draw(p, t / scene.for, t); black = Math.max(1 - t / 0.5, smoothstep(scene.for - 0.45, scene.for, t)); if (f.scenes.indexOf(scene) === f.scenes.length - 1 && t > 1) black = 0; }
    else { words('おわり', H / 2 + 6, 52, clamp(t, 0, 1)); black = smoothstep(END - 1, END, t); }
  }
  p.setTransform(1, 0, 0, 1, 0, 0);
  p.fillStyle = 'rgba(30,22,16,.5)'; for (let i = 0; i < 3; i++) if (Math.random() < 0.4) p.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 7);
  if (Math.random() < 0.25) { p.fillStyle = 'rgba(255,255,250,.3)'; p.fillRect(Math.random() * W, 0, 1, H); }
  const g = p.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62); g.addColorStop(0, 'rgba(30,18,8,0)'); g.addColorStop(1, 'rgba(30,18,8,.55)'); p.fillStyle = g; p.fillRect(0, 0, W, H);
  if (black > 0) { p.fillStyle = `rgba(12,9,7,${clamp(black, 0, 1)})`; p.fillRect(0, 0, W, H); }
}
/** The line that goes with this moment, if there is one. */
export function caption(f: Film, s: number) { let t = s - COUNT - CARD; if (t < 0) return null; for (const x of f.scenes) { if (t < x.for) return t > 0.4 && t < x.for - 0.3 ? x.says ?? null : null; t -= x.for; } return null; }
