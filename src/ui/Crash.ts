import { giveFile, glance, saves } from '../game/Saves';

const TIMES = 'kei-truck-island-falls', SOON = 3 * 60e3;
let up = false;

const SAYS = {
  start: ['The island didn\'t wake up', 'It might only be the connection. Your game is safe.'],
  picture: ['The picture went out', 'Your phone or computer needed the room for something else. Your game is saved.'],
  broken: ['Something came loose', 'The truck is fine. The game tripped over something, and needs a moment. You\'ll be back where it last saved.'],
  webgl: ['This browser can\'t draw the island', 'The game needs WebGL 2. Try a newer browser, or turn on hardware acceleration in its settings.'],
} as const;

/** Whatever happens, there's something to read and a way back in. Uses nothing from the game itself but its saves. */
export function crash(kind: keyof typeof SAYS, error?: unknown) {
  if (up) return;
  up = true;
  document.exitPointerLock?.();
  const now = Date.now();
  let falls: number[] = [];
  try { falls = [...(JSON.parse(sessionStorage.getItem(TIMES) ?? '[]') as number[]).filter((t) => now - t < SOON), now]; sessionStorage.setItem(TIMES, JSON.stringify(falls)); } catch { /* counts as the first */ }

  const root = document.createElement('div'), sheet = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'), row = document.createElement('div');
  root.id = 'crash'; root.setAttribute('role', 'alertdialog'); sheet.className = 'sheet paper'; row.className = 'choices';
  [h.textContent, p.textContent] = SAYS[kind];
  const button = (label: string, act: () => void, main = false) => { const b = document.createElement('button'); b.textContent = label; b.className = main ? 'main' : ''; b.onclick = act; row.append(b); return b; };
  const main = button(kind === 'webgl' || kind === 'start' ? 'Try again' : 'Carry on', () => location.reload(), true);
  // The same trouble straight away again might be something in the save itself
  const spare = saves.spare ?? saves.before, from = glance(spare);
  if (from && kind !== 'webgl' && kind !== 'picture' && falls.length > 1) {
    p.textContent = `It has happened ${falls.length === 2 ? 'twice' : `${falls.length} times`} now. If it goes on, an earlier copy of your game might get you past it.`;
    button(`Go back to day ${from.day}`, () => { if (saves.swap(spare!)) { try { sessionStorage.removeItem(TIMES); } catch { /* never mind */ } location.reload(); } });
  }
  if (saves.testing) button('End the test', () => { saves.endTest(); try { sessionStorage.removeItem(TIMES); } catch { /* never mind */ } location.reload(); });
  const last = saves.now;
  if (glance(last)) button('Keep a copy', () => void giveFile(`kei-truck-island-day-${glance(last)!.day}.json`, saves.pack(last!), matchMedia('(pointer: coarse)').matches));
  sheet.append(h, p, row);
  if (error) {
    const d = document.createElement('details'), s = document.createElement('summary'), pre = document.createElement('pre'), e = error as Error;
    s.textContent = 'What went wrong'; pre.textContent = `${e.message ?? e}\n${(e.stack ?? '').split('\n').slice(0, 6).join('\n')}`.slice(0, 900);
    d.append(s, pre); sheet.append(d);
  }
  root.append(sheet); document.body.append(root); main.focus();
}

/** Trips in a short while. One is let go; a run of them, or nothing but them, isn't going to right itself. */
let trips: number[] = [], since = 0;
export function tripped(error: unknown) {
  const now = performance.now();
  if (!trips.length || now - trips[trips.length - 1] > 1000) console.error(error);
  trips = [...trips.filter((t) => now - t < 10e3), now];
  since ||= now;
  if (trips.length >= 12 || now - since > 2500) crash('broken', error);
  return up;
}
/** A frame went by without one. */
export const steady = () => { since = 0; };
