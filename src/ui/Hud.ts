import type { Action } from '../interaction/Interaction';

export type Mode = 'walk' | 'carry' | 'drive';

const GUIDE: Record<Mode, [string, string][]> = {
  walk: [['WASD', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Interact']],
  carry: [['Mouse', 'Aim'], ['E', 'Set down'], ['R', 'Turn box'], ['WASD', 'Walk']],
  drive: [['W S', 'Go / brake'], ['A D', 'Steer'], ['Space', 'Handbrake'], ['H', 'Horn'], ['R', 'Reset truck'], ['E', 'Get out']],
};

const el = (id: string) => document.getElementById(id)!;

/** Thin DOM overlay. Only touches the page when something actually changes. */
export class Hud {
  private guide = el('guide');
  private prompt = el('prompt');
  private promptText = el('prompt-text');
  private speed = el('speed');
  private place = el('place');
  private fader = el('fader');
  private last = '';
  private mode: Mode | null = null;
  private placeTimer = 0;
  private hidden = false;

  constructor(onStart: () => void) {
    const title = el('title');
    const start = () => {
      if (title.classList.contains('gone')) return;
      title.classList.add('gone');
      document.body.classList.add('playing');
      onStart();
    };
    title.addEventListener('click', start);
    addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') start(); });
    el('loading').textContent = document.body.classList.contains('touch') ? 'Tap to start' : 'Click to start';
    title.classList.add('ready');
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.guide.innerHTML = GUIDE[mode].map(([k, v]) => `<div><kbd>${k}</kbd><span>${v}</span></div>`).join('') + '<div class="dim"><kbd>Tab</kbd><span>Hide</span></div>';
    this.speed.classList.toggle('on', mode === 'drive');
  }

  toggleGuide() {
    this.hidden = !this.hidden;
    this.guide.classList.toggle('off', this.hidden);
  }

  setAction(a: Action | null, note?: string) {
    const key = note ?? (a ? a.prompt + (a.type === 'place' && !a.valid) : '');
    if (key === this.last) return;
    this.last = key;
    this.prompt.classList.toggle('on', !!key);
    this.prompt.classList.toggle('bad', a?.type === 'place' && !a.valid);
    this.prompt.classList.toggle('note', !!note);
    if (key) this.promptText.textContent = note ?? a!.prompt;
  }

  setSpeed(metresPerSecond: number) {
    const v = String(Math.round(Math.abs(metresPerSecond) * 3.6));
    if (this.speed.firstElementChild!.textContent !== v) this.speed.firstElementChild!.textContent = v;
  }

  announce(jp: string, name: string) {
    this.place.innerHTML = `<b>${jp}</b><span>${name}</span>`;
    this.place.classList.add('on');
    clearTimeout(this.placeTimer);
    this.placeTimer = window.setTimeout(() => this.place.classList.remove('on'), 3600);
  }

  /** Dip to white, run `between` while hidden, fade back. */
  fade(between: () => void) {
    this.fader.classList.add('on');
    setTimeout(() => { between(); this.fader.classList.remove('on'); }, 380);
  }
}
