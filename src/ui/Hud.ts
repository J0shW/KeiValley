import type { Action } from '../interaction/Interaction';

export type Mode = 'walk' | 'carry' | 'drive';

const GUIDE: Record<Mode, [string, string][]> = {
  walk: [['WASD', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Interact'], ['B', 'Notebook'], ['J', 'Map']],
  carry: [['Mouse', 'Aim'], ['E', 'Set down'], ['R', 'Turn box'], ['WASD', 'Walk']],
  drive: [['W S', 'Go / brake'], ['A D', 'Steer'], ['Space', 'Handbrake'], ['H', 'Horn'], ['Q', 'Radio'], ['R', 'Reset truck'], ['E', 'Get out']],
};

const el = (id: string) => document.getElementById(id)!;

/** Long shaft, one head: only one way to read it. Swaps to a dot on arrival. */
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 20 11h-5.4v11.5H9.4V11H4z"/><circle cx="12" cy="12" r="5"/></svg>';

/** Thin DOM overlay. Only touches the page when something actually changes. */
export class Hud {
  private guide = el('guide');
  private prompt = el('prompt');
  private promptText = el('prompt-text');
  private speed = el('speed');
  private place = el('place');
  private fader = el('fader');
  private tasks = el('tasks');
  private note = el('toast');
  private clock = el('clock');
  private purse = el('purse');
  private tasksKey = '';
  private toastTimer = 0;
  private last = '';
  private mode: Mode | null = null;
  private placeTimer = 0;
  private hidden = false;

  /** `saved` names the game waiting to be continued, if there is one. */
  constructor(saved: string | null, onStart: (fresh: boolean) => void) {
    const title = el('title');
    const start = (fresh = false) => {
      if (title.classList.contains('gone')) return;
      title.classList.add('gone');
      document.body.classList.add('playing');
      onStart(fresh);
    };
    title.addEventListener('click', () => start());
    if (saved) {
      const again = document.createElement('button');
      again.textContent = 'New game';
      again.addEventListener('click', (e) => { e.stopPropagation(); start(true); });
      el('loading').after(again);
    }
    addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') start(); });
    el('loading').textContent = `${document.body.classList.contains('touch') ? 'Tap' : 'Click'} to ${saved ? `carry on from ${saved}` : 'start'}`;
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

  /** Notes for favours in hand: what, for whom, how far and which way. */
  setTasks(tasks: { title: string; detail: string; ready: boolean; distance: number; bearing: number }[], done: string) {
    const key = tasks.map((t) => t.title + t.detail).join('|') + done;
    if (key !== this.tasksKey) {
      this.tasksKey = key;
      this.tasks.replaceChildren(...tasks.map((t) => {
        const row = document.createElement('div'), arrow = document.createElement('i'), body = document.createElement('div'), title = document.createElement('b'), detail = document.createElement('span'), far = document.createElement('em');
        arrow.innerHTML = ARROW; title.textContent = t.title; detail.textContent = t.detail;
        row.classList.toggle('ready', t.ready);
        body.append(title, detail); row.append(arrow, body, far);
        return row;
      }));
    }
    tasks.forEach((t, i) => {
      const row = this.tasks.children[i] as HTMLElement, far = row.lastElementChild!, text = t.distance < 6 ? 'here' : `${Math.round(t.distance / 5) * 5} m`;
      (row.firstElementChild as HTMLElement).style.transform = `rotate(${t.bearing.toFixed(2)}rad)`;
      row.classList.toggle('here', t.distance < 6);
      if (far.textContent !== text) far.textContent = text;
    });
  }

  setClock(text: string) { if (this.clock.textContent !== text) this.clock.textContent = text; }

  setMoney(text: string) { if (this.purse.textContent !== text) this.purse.textContent = text; }

  toast(text: string) {
    this.note.textContent = text;
    this.note.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.note.classList.remove('on'), 4200);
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
