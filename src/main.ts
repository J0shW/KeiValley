import { Game } from './Game';
import { FIXES } from './game/fixes';
import { PLACE } from './game/places';
import { RAPIER } from './core/Physics';
import { crash } from './ui/Crash';
import { Loading } from './ui/Loading';
import './style.css';

async function boot() {
  const loading = new Loading();
  await RAPIER.init();
  await loading.show(0.08);
  const game = new Game();
  await game.build(document.getElementById('game') as HTMLCanvasElement, (done) => loading.show(0.08 + done * 0.72));
  await game.meet();
  await loading.show(0.82);
  // The first picture takes longest, so it's taken before anybody is shown it
  game.update(1 / 60); await loading.show(0.88); game.draw();
  await loading.show(1);
  game.hud.ready();
  // `?debug` exposes the game and leaves the loop to the caller (handy for automated tests).
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { game, PLACE, FIXES });
  else game.run();
}

boot().catch((e) => {
  console.error(e);
  crash(document.createElement('canvas').getContext('webgl2') ? 'start' : 'webgl', e);
});
