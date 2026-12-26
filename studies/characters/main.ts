import { Group, Vector3 } from 'three';
import { carve } from './carved';
import { unpack, type Actor, type Packed, type Who } from './model';
import { Stage } from './stage';
import type { Light, Spot, World } from './world';

type Style = 'real' | 'cute' | 'carved';
const WHO: Who[] = ['genzo', 'haru', 'mika'], STYLES: Style[] = ['real', 'cute', 'carved'];
const NAME: Record<Who, string> = { genzo: 'Genzo', haru: 'Haru', mika: 'Mika' }, LABEL: Record<Style, string> = { real: 'Lifelike', cute: 'Soft toy', carved: 'Carved' };
const WORDS: Record<Style | 'all', [string, string]> = {
  real: ['Lifelike', 'True proportions, pores, creases and working clothes. The closest match to the truck up close, and the hardest to keep charming: faces need the most work, and every new islander takes the longest.'],
  cute: ['Soft toy', 'Big heads, bead eyes, felt and fat wool. The friendliest, and easy to read from the driving seat. The gentlest look, so the rusty truck will feel like the serious one.'],
  carved: ['Carved', 'The surprise. Chiselled from cypress and painted, then worn back to bare wood on the corners, so they have aged like the truck. They move in small steps, like a stop-motion puppet. Quickest to add to.'],
  all: ['Compare', 'One person, three ways, in the same light. Pick who, then step back to game distance: that is how you will see them most of the time.'],
};
/** On the island: what you're seeing with the world as it is, and with the world remade to match. */
const ISLAND: Record<Style, [string, string]> = {
  real: ['This is the game\'s own island, and little would have to change. Houses and truck already have this much wear. Leaves, animals and anything held up close would need more detail to keep up.', ''],
  cute: ['This is the game\'s own island. They are easy to spot, but the stained walls and rusty truck belong to a harder world than theirs. This direction would change the most.', 'A rough sketch: stains washed off, colours lifted, trees like clipped felt. The truck is untouched, and now it is the odd one out. Its rust would have to go soft too.'],
  carved: ['This is the game\'s own island, unchanged. Chipped paint and bare corners are what the houses and truck have already, so nothing in the world would have to change.', 'A rough sketch of an optional step: trees cut from blocks, chisel marks in the ground, paint gone from the corners. The truck and the sea stay exactly as they are.'],
};
const load: Record<string, () => Promise<{ default: unknown }>> = import.meta.glob('./data/*.ts') as never;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view'), stage = new Stage(canvas), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Cast { who: Who; style: Style; a: Actor; spot: Group; rest: Record<string, Vector3>; t: number; blink: number; tag: HTMLElement; seen: number; hello: number }
const cast = new Map<string, Cast>(), pending = new Map<string, Promise<void>>();
let world: World | null = null, at: 'studio' | 'island' = 'studio', spot: Spot = 'yard', hour: Light = 'day', match = false, close: Cast | null = null, places: typeof import('./world').PLACES;
const phone = matchMedia('(pointer: coarse)').matches, out = () => at === 'island' && !!world, cam = () => (out() ? world!.camera : stage.camera);
let style: Style | 'all' = 'real', who: Who | '' = '', zoom: 'face' | 'full' | 'game' = 'full', first = true;

function bring(s: Style, w: Who) {
  const k = `${s}-${w}`;
  let p = pending.get(k);
  if (!p) {
    p = (async () => {
      const a = s === 'carved' ? carve(w) : await unpack((await load[`./data/${k}.ts`]()).default as Packed, s === 'cute');
      const spot = new Group(), tag = document.createElement('span'); spot.add(a.group); spot.visible = false; stage.scene.add(spot); $('names').append(tag);
      if (s === 'cute') spot.scale.setScalar(1.12);
      cast.set(k, { who: w, style: s, a, spot, rest: Object.fromEntries(Object.entries(a.joints).map(([b, j]) => [b, j.position.clone()])), t: WHO.indexOf(w) * 7.3 + STYLES.indexOf(s) * 2.1, blink: 1 + Math.random() * 3, tag, seen: 0, hello: 0 });
    })();
    pending.set(k, p);
  }
  return p;
}
const onStage = () => [...cast.values()].filter((c) => c.spot.visible);
const wanted = (): [Style, Who][] => (style === 'all' ? STYLES.map((s) => [s, who || 'genzo']) : WHO.map((w) => [style as Style, w]));

/** Room taken by the panel and the title, so the people stand in what's left. */
function frame(now = false) {
  const W = innerWidth, H = innerHeight, box = $('panel').getBoundingClientRect(), side = H < 520, top = side ? 10 : 84;
  const w = side ? Math.max(200, box.left) : W, h = side ? H : Math.max(160, box.top - top);
  if (out()) return roam(W, H, w, h, side, top, now);
  // Put the middle of the free area where the camera looks
  stage.camera.setViewOffset(W, H, side ? W / 2 - w / 2 : 0, side ? 0 : H / 2 - (top + h / 2), W, H);
  const tan = Math.tan((stage.camera.fov * Math.PI) / 360), fit = (tall: number, wide: number) => Math.max((tall * H) / (2 * tan * h), (wide * H) / (2 * tan * w));
  const one = who && style !== 'all' ? cast.get(`${style}-${who}`) : null, list = onStage(), tallest = Math.max(1, ...list.map((c) => c.a.height * c.spot.scale.y));
  let at: Vector3, d: number, up = 0.1, turn = 0.1;
  if (one) {
    const k = one.spot.scale.y;
    if (zoom === 'face') { at = one.a.face.clone().multiplyScalar(k).applyAxisAngle(new Vector3(0, 1, 0), one.spot.rotation.y).add(one.spot.position); d = fit(one.style === 'real' ? 0.42 : 0.66, one.style === 'real' ? 0.4 : 0.66); up = 0.03; turn = one.spot.rotation.y + (one.who === 'mika' && one.style === 'real' ? -0.42 : 0.3); }
    else { at = one.spot.position.clone().setY(one.a.height * k * 0.5); d = zoom === 'game' ? 11 : fit(one.a.height * k * 1.12, 1.05); up = zoom === 'game' ? 0.2 : 0.07; turn = zoom === 'game' ? 0.22 : 0.16; }
  } else { at = new Vector3(0, tallest * 0.5, 0); d = zoom === 'game' ? 11 : fit(tallest * 1.14, 2.75); up = zoom === 'game' ? 0.22 : 0.08; turn = zoom === 'game' ? 0.2 : 0.06;
    if (zoom === 'face') { const y = list.length ? list.reduce((s, c) => s + c.a.face.y * c.spot.scale.y, 0) / list.length : 1.3; at.y = y; d = fit(0.95, 2.05); up = 0.03; } }
  stage.go(at.clone().add(new Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up)).multiplyScalar(d)), at, now || calm);
}
/** The same job out on the island, starting from a spot picked for its light. */
function roam(W: number, H: number, w: number, h: number, side: boolean, top: number, now: boolean) {
  const c = world!.camera, P = places[spot], up = (s: readonly number[]) => new Vector3(s[0], world!.ground(s[0], s[2]) + s[1], s[2]); c.aspect = W / H;
  c.setViewOffset(W, H, side ? W / 2 - w / 2 : 0, side ? 0 : H / 2 - (top + h / 2), W, H);
  const tan = Math.tan((c.fov * Math.PI) / 360), fit = (tall: number, wide: number) => Math.max((tall * H) / (2 * tan * h), (wide * H) / (2 * tan * w));
  if (close) {
    const k = close.spot.scale.y, face = close.a.face.clone().multiplyScalar(k).applyAxisAngle(new Vector3(0, 1, 0), close.spot.rotation.y).add(close.spot.position), turn = close.spot.rotation.y + (close.who === 'mika' && close.style === 'real' ? -0.42 : 0.3);
    face.y -= 0.16; world!.go(face.clone().add(new Vector3(Math.sin(turn), 0.06, Math.cos(turn)).multiplyScalar(fit(0.95, 0.8))), face, now || calm);
  } else { const mid = P.stand.reduce((s, p) => s.add(new Vector3(p[0] / 3, 0, p[1] / 3)), new Vector3()), to = up([mid.x, 0.86, mid.z]), from = up(P.eye).sub(to); from.setLength(fit(2.2, 3.5) + 0.3); world!.go(from.add(to), to, now || calm); }
}
/** Only fetched and built when someone wants to go there. */
async function sail() {
  if (world) return;
  $('load').hidden = false; $('load').textContent = 'Building the island';
  const m = await import('./world'); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));
  places = m.PLACES; world ??= new m.World(stage.renderer, phone);
}
let asked = 0;
async function show() {
  const me = ++asked, all = wanted();
  const isle = at === 'island', suits = match && style !== 'real' && style !== 'all';
  document.body.dataset.s = style; document.body.dataset.at = at; $('t').textContent = WORDS[style][0]; $('d').textContent = !isle ? WORDS[style][1] : style === 'all' ? 'One person, three ways, on the game\'s own island as it is today. Drag to look around, tap someone to walk up to them.' : ISLAND[style][suits ? 1 : 0];
  const now = (b: HTMLElement) => { const d = b.dataset; return d.at ? d.at === at : d.p ? d.p === spot : d.l ? d.l === hour : (d.m === '1') === suits; };
  document.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.at || b.dataset.p || b.dataset.l || b.dataset.m ? now(b) : b.dataset.s ? b.dataset.s === style : b.dataset.z ? b.dataset.z === zoom : b.dataset.w === (style === 'all' ? who || 'genzo' : who))));
  $<HTMLButtonElement>('w-everyone').disabled = style === 'all'; document.querySelector<HTMLButtonElement>('[data-m="1"]')!.disabled = style === 'real';
  $('hint').textContent = isle ? 'Drag to look. Tap someone to walk up.' : 'Drag to turn. Tap someone to meet them.';
  const missing = all.filter(([s, w]) => !cast.has(`${s}-${w}`)); let got = 0;
  if (missing.length) { $('load').hidden = false; $('load').textContent = `Unpacking the sculpts, 0 of ${missing.length}`; }
  try { for (const [s, w] of missing) { await bring(s, w); got++; if (me === asked) $('load').textContent = `Unpacking the sculpts, ${got} of ${missing.length}`; } }
  catch (e) { console.error(e); if (me === asked) { $('load').hidden = false; $('load').textContent = 'This browser could not open the sculpts. Try Carved.'; } return; }
  if (isle) try { await sail(); } catch (e) { console.error(e); if (me === asked) $('load').textContent = 'The island could not be built on this device.'; at = 'studio'; }
  if (me !== asked) return;
  $('load').hidden = true;
  for (const c of cast.values()) c.spot.visible = false;
  stage.orbit.enabled = !out(); if (world) world.orbit.enabled = out(); canvas.style.touchAction = 'none';
  if (out()) { world!.light(hour); world!.visit(spot); world!.match(!suits ? 'none' : style === 'cute' ? 'soft' : 'carve'); }
  const gap = style === 'cute' ? 0.84 : 0.88;
  all.forEach(([s, w], i) => {
    const c = cast.get(`${s}-${w}`)!, k = i - 1;
    if (!c.spot.visible) c.seen = 0;
    c.spot.visible = true; c.spot.position.set(k * gap, 0, k ? 0 : style === 'all' ? 0 : 0.16); c.spot.rotation.y = -k * 0.2; c.tag.textContent = style === 'all' ? LABEL[s] : NAME[w];
    (out() ? world!.scene : stage.scene).add(c.spot);
    if (out()) { const [x, z, turn] = places[spot].stand[i]; c.spot.position.set(x, world!.ground(x, z), z); c.spot.rotation.y = turn; }
  });
  if (close && !close.spot.visible) close = onStage().find((c) => c.who === close!.who && style !== 'all') ?? null;
  resize(moved !== `${at}${spot}` || first); moved = `${at}${spot}`; first = false;
}

function animate(c: Cast, dt: number) {
  const { a, rest, style: s } = c, j = a.joints;
  c.t += dt; c.seen += dt; c.hello = Math.max(0, c.hello - dt);
  // Puppets are moved by hand, eight times a second
  const t = calm ? 3 : s === 'carved' ? Math.floor(c.t * 8) / 8 : c.t, jit = s === 'carved' && !calm ? Math.sin(t * 91.7) * 0.004 : 0, k = s === 'real' ? 1 : s === 'cute' ? 1.9 : 1.5;
  const breath = Math.sin(t * 1.7), sway = Math.sin(t * 0.55), nod = c.hello > 0 ? Math.sin((1.3 - c.hello) * 9) * Math.min(1, c.hello * 2) : 0;
  // They notice you: heads follow the camera a little way
  const eye = cam().position.clone().sub(c.spot.position).applyAxisAngle(new Vector3(0, 1, 0), -c.spot.rotation.y), yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(eye.x, Math.max(0.2, eye.z)))), pitch = Math.max(-0.16, Math.min(0.16, Math.atan2(eye.y - a.face.y, Math.hypot(eye.x, eye.z))));
  const q = (v: number) => (s === 'carved' ? Math.round(v * 14) / 14 : v);
  j.spine.rotation.set(breath * 0.004 * k + nod * 0.03, q(yaw) * 0.08, sway * 0.007 * k + jit); j.spine.position.y = rest.spine.y + breath * 0.0014 * k;
  j.head.rotation.set(-q(pitch) * 0.6 + Math.sin(t * 0.8) * 0.014 * k + nod * 0.13 + (c.who === 'haru' && s === 'real' ? 0.02 : 0), q(yaw) * (s === 'real' ? 0.5 : 0.62) + Math.sin(t * 0.37) * 0.03, sway * 0.02 * k - jit * 2);
  a.look?.(yaw * 0.35, -pitch * 0.35);
  if (c.who === 'haru') { j.prop.position.y = rest.prop.y + breath * 0.002 * k; j.prop.rotation.z = sway * 0.006; j.armR.rotation.x = j.armL.rotation.x = -breath * 0.006 * k; }
  if (c.who === 'genzo') { j.prop.rotation.z = Math.sin(t * 1.25) * 0.07 - j.spine.rotation.z; j.prop.rotation.x = Math.sin(t * 0.93 + 1) * 0.05; j.foreL.rotation.x = nod * -0.06; j.armR.rotation.z = -breath * 0.008 * k; }
  if (c.who === 'mika') { const dab = Math.max(0, Math.sin(t * 0.7)) * 0.5 + 0.25; j.foreR.rotation.x = Math.sin(t * 2.6) * 0.045 * dab * k; j.foreR.rotation.z = Math.sin(t * 1.9) * 0.05 * dab * k; j.armL.rotation.x = breath * 0.008 * k; }
  if ((c.blink -= dt) < -0.16) c.blink = 1.8 + Math.random() * 4;
  a.blink(c.blink < 0 && !calm ? Math.sin((-c.blink / 0.16) * Math.PI) : 0);
  const pop = calm || c.style !== 'cute' ? 1 : 1 + Math.exp(-c.seen * 5) * Math.sin(c.seen * 16) * 0.07; c.a.group.scale.set(2 - pop, pop, 2 - pop);
}
let moved = '';
const v = new Vector3();
function label(c: Cast) {
  const on = c.spot.visible && (out() ? !close : !(who && style !== 'all') && zoom !== 'face'); c.tag.style.opacity = on ? '1' : '0'; if (!on) return;
  v.set(c.spot.position.x, c.spot.position.y - 0.07, c.spot.position.z + (out() ? 0 : 0.12)).project(cam()); c.tag.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translateX(-50%)`;
}

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  if (b.dataset.at) { at = b.dataset.at as typeof at; close = null; }
  else if (b.dataset.p) { spot = b.dataset.p as Spot; close = null; }
  else if (b.dataset.l) hour = b.dataset.l as Light;
  else if (b.dataset.m) match = b.dataset.m === '1';
  else if (b.dataset.s) { style = b.dataset.s as typeof style; if (style === 'all' && !who) who = 'genzo'; if (style === 'all' && zoom === 'face') zoom = 'full'; }
  else if (b.dataset.z) zoom = b.dataset.z as typeof zoom;
  else { who = b.dataset.w as typeof who; if (zoom === 'game' && who && style !== 'all') zoom = 'full'; }
  void show();
});
let press = { x: 0, y: 0, t: 0 };
canvas.addEventListener('pointerdown', (e) => (press = { x: e.clientX, y: e.clientY, t: performance.now() }));
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 || performance.now() - press.t > 450) return;
  let best: Cast | null = null, near = 1e9;
  for (const c of onStage()) { const h = c.a.height * c.spot.scale.y, y = (q: number) => ((1 - v.set(c.spot.position.x, c.spot.position.y + q, c.spot.position.z).project(cam()).y) / 2) * innerHeight, top = y(h), foot = y(0), x = ((v.x + 1) / 2) * innerWidth, d = Math.abs(e.clientX - x); if (d < (foot - top) * 0.32 && e.clientY > top - 12 && e.clientY < foot + 26 && d < near) { near = d; best = c; } }
  if (!best) return;
  best.hello = 1.3;
  if (out()) { close = close === best ? null : best; frame(); return; }
  if (style === 'all') { style = best.style; zoom = 'full'; } else if (who === best.who) zoom = zoom === 'face' ? 'full' : 'face'; else { who = best.who; if (zoom === 'game') zoom = 'full'; }
  void show();
});
addEventListener('keydown', (e) => { const i = '1234'.indexOf(e.key); if (i >= 0 && !e.metaKey && !e.ctrlKey) document.querySelectorAll<HTMLButtonElement>('#styles button')[i].click(); });
function resize(now = true) { const s = stage.sharp; if (out()) stage.sharp = Math.min(s, phone ? 1.25 : 1.75); stage.size(innerWidth, innerHeight); stage.sharp = s; frame(now); }
addEventListener('resize', () => resize());

stage.size(innerWidth, innerHeight); stage.park();
void show();
// Slower machines get a slightly softer picture instead of a stutter
let last = performance.now(), slow = 0.016, eased = false;
const tick = (now: number) => { requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; for (const c of onStage()) animate(c, dt); if (out()) world!.render(calm ? 0 : dt); else stage.render(dt); slow = slow * 0.96 + dt * 0.04; if (slow > 0.03 && now > 6000 && !eased) { eased = true; stage.sharp = 1.25; resize(false); } for (const c of cast.values()) label(c); };
requestAnimationFrame(tick);
Object.assign(window, { study: { cast, stage, get world() { return world; }, get state() { return { style, who, zoom }; } } });
