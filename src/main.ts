import { Game } from './Game';
import { RAPIER } from './core/Physics';
import './style.css';

async function boot() {
  await RAPIER.init();
  // Let the title screen paint before the island is built.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  const game = new Game(document.getElementById('game') as HTMLCanvasElement);
  // `?debug` exposes the game and leaves the loop to the caller (used by scripts/playtest.mjs).
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { game });
  else game.run();
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('loading')!.textContent = 'Could not start: this game needs WebGL 2.';
});
