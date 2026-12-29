import { Game } from './Game';
import { FIXES } from './game/fixes';
import { PLACE } from './game/places';
import { RAPIER } from './core/Physics';
import { crash } from './ui/Crash';
import './style.css';

async function boot() {
  await RAPIER.init();
  // Let the title screen paint before the island is built.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  const game = new Game(document.getElementById('game') as HTMLCanvasElement);
  await game.meet();
  // `?debug` exposes the game and leaves the loop to the caller (handy for automated tests).
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { game, PLACE, FIXES });
  else game.run();
}

boot().catch((e) => {
  console.error(e);
  crash(document.createElement('canvas').getContext('webgl2') ? 'start' : 'webgl', e);
});
