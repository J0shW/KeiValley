import { SEASON_NAMES, type SeasonId } from '../world/Season';
import type { Action } from '../interaction/Interaction';
import type { Task } from '../story/Story';

export type Mode = 'walk' | 'carry' | 'drive' | 'row' | 'ride';
/** `short` is where it is in a word or two, for when there's little room. */
export type Slip = Task & { distance: number; bearing: number; short?: string };

const GUIDE: Record<Mode, [string, string][]> = {
  walk: [['WASD', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['E', 'Interact'], ['F', 'Next note'], ['B', 'Bag'], ['L', 'Notebook'], ['J', 'Map']],
  carry: [['Mouse', 'Aim'], ['E', 'Set down'], ['R', 'Turn box'], ['WASD', 'Walk']],
  row: [['W S', 'Row'], ['A D', 'Turn'], ['Shift', 'Pull hard'], ['E', 'Cast, or ashore'], ['Mouse', 'Look'], ['B', 'Bag'], ['J', 'Map']],
  ride: [['WASD', 'Ride'], ['Space', 'Brake'], ['V', 'View'], ['F', 'Next note'], ['R', 'Reset'], ['E', 'Get off']],
  drive: [['WASD', 'Drive'], ['Space', 'Handbrake'], ['H', 'Horn'], ['C', 'Cruise'], ['Q', 'Radio'], ['V', 'View'], ['F', 'Next note'], ['R', 'Reset'], ['E', 'Get out']],
};

const el = (id: string) => document.getElementById(id)!;
/** Long shaft, one head: only one way to read it. Swaps to a dot on arrival. */
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 20 11h-5.4v11.5H9.4V11H4z"/><circle cx="12" cy="12" r="5"/></svg>';
/** Speedometer: 0 to 80 across 240 degrees. */
const SWEEP = 240, TOP = 90;
const DIAL = (() => {
  const at = (v: number, r: number) => { const a = ((-SWEEP / 2 + (v / TOP) * SWEEP) * Math.PI) / 180; return [60 + Math.sin(a) * r, 60 - Math.cos(a) * r]; };
  let marks = '';
  for (let v = 0; v <= TOP; v += 5) { const [x0, y0] = at(v, 50), [x1, y1] = at(v, v % 20 ? 46 : 41); marks += `<path class="${v > 60 ? 'hot' : ''}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/>`; if (v % 20 === 0) { const [x, y] = at(v, 32); marks += `<text x="${x.toFixed(1)}" y="${(y + 3.4).toFixed(1)}">${v}</text>`; } }
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56"/><g class="marks">${marks}</g><g class="needle"><path d="M58.4 66 60 15l1.6 51z"/></g><circle class="hub" cx="60" cy="60" r="5"/></svg>`;
})();

/** The speed runs round the small map when there is one. */
const ROUND = 2 * Math.PI * 40;
const RING = `<svg class="ring" viewBox="0 0 90 90" aria-hidden="true"><g transform="rotate(135 45 45)"><circle cx="45" cy="45" r="40" stroke-dasharray="${ROUND * 0.75} ${ROUND}"/><circle class="now" cx="45" cy="45" r="40" stroke-dasharray="0 ${ROUND}"/></g></svg><p><strong>0</strong> km/h</p>`;

interface Note { text: string; stamp: string; news: boolean; at: number }

/** Thin DOM overlay. Only touches the page when something actually changes. */
export class Hud {
  private guide = el('guide');
  private prompt = el('prompt');
  private promptText = el('prompt-text');
  private hold = el('hold');
  private holdText = el('hold-text');
  private speed = el('speed');
  private speedText = document.createElement('b');
  private needle: SVGGElement;
  private ring: SVGCircleElement;
  private pill: HTMLElement;
  private place = el('place');
  private fader = el('fader');
  private tasks = el('tasks');
  private notes = el('toast');
  private clock = el('clock');
  private purse = el('purse');
  private coach = el('coach');
  private pin = el('pin');
  private tasksKey = '';
  private hint: string | null = null;
  private last = '';
  private mode: Mode | null = null;
  private placeTimer = 0;
  private shownPlace = 0;
  private money = NaN;

  /** `saved` names the game waiting to be continued, if there is one. */
  constructor(saved: string | null, onStart: (fresh: boolean) => void, onOptions: () => void, onBring: (() => void) | null) {
    this.speed.innerHTML = DIAL;
    const unit = document.createElement('span');
    unit.textContent = 'km/h';
    this.speed.append(this.speedText, unit);
    this.speed.insertAdjacentHTML('beforeend', RING);
    this.ring = this.speed.querySelector('.now')!; this.pill = this.speed.querySelector('strong')!;
    this.needle = this.speed.querySelector('.needle')!;
    this.speedText.textContent = '0';
    this.clock.innerHTML = '<i></i><div><b></b><span></span></div>';

    const title = el('title'), choices = document.createElement('div');
    choices.className = 'choices';
    const start = (fresh = false) => {
      if (title.classList.contains('gone')) return;
      title.classList.add('gone');
      document.body.classList.add('playing');
      onStart(fresh);
    };
    let since = -1e9;
    const offer = (say: string, ...list: [string, () => void][]) => {
      title.classList.toggle('asking', !!say);
      choices.replaceChildren(...(say ? [Object.assign(document.createElement('p'), { textContent: say })] : []), ...list.map(([text, act]) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
        // Not the second half of a double tap on what was here before
        b.addEventListener('click', () => { if (performance.now() - since > 450) { since = performance.now(); act(); } });
        return b;
      }));
    };
    const front = () => saved
      ? offer('', ['Carry on', () => start()], ['New game', () => offer(`Start from the first morning? Your game on ${saved} will be kept, in Options.`, ['Go back', front], ['Start again', () => start(true)])], ['Options', onOptions])
      : offer('', ['Start', () => start()], ...(onBring ? [['Bring my game', onBring] as [string, () => void]] : []), ['Options', onOptions]);
    front();
    addEventListener('keydown', (e) => { if ((e.code === 'Enter' || e.code === 'Space') && title.classList.contains('ready') && !title.classList.contains('aside') && !(e.target instanceof HTMLButtonElement)) start(); });
    title.querySelector('.card')!.append(choices);
  }

  /** The island is there behind the picture, so the picture can go. */
  ready() { el('title').classList.add('ready'); el('loading').setAttribute('aria-hidden', 'true'); setTimeout(() => el('still').remove(), 2000); }
  /** Out of the way of a page opened from the title, and back again. */
  aside(on: boolean) { el('title').classList.toggle('aside', on); }

  private extra: string | null = null;
  /** `extra` is whatever the T key does in the truck just now: a song, or tipping the bed. */
  setMode(mode: Mode, extra: string | null = null) {
    if (mode === this.mode && extra === this.extra) return;
    this.mode = mode; this.extra = extra;
    const keys = [...GUIDE[mode]]; if (extra && mode === 'drive') keys.splice(4, 0, ['T', extra]);
    this.guide.innerHTML = '<div data-key="Tab"><kbd>Tab</kbd><span>Hide</span></div>' + keys.map(([k, v]) => `<div data-key="${k}"><kbd>${k}</kbd><span>${v}</span></div>`).join('');
    this.speed.classList.toggle('on', mode === 'drive' || mode === 'ride');
    document.body.classList.toggle('wheel', mode === 'drive' || mode === 'ride');
  }

  showGuide(on: boolean) { this.guide.classList.toggle('off', !on); }

  setAction(a: Action | null, note?: string) {
    const bad = (a?.type === 'place' && !a.valid) || (a?.type === 'use' && !!a.off), key = note ?? (a ? a.prompt + bad : '');
    if (key === this.last) return;
    this.last = key;
    this.prompt.classList.toggle('on', !!key);
    this.prompt.classList.toggle('bad', bad);
    this.prompt.classList.toggle('note', !!note);
    if (key) this.promptText.textContent = note ?? a!.prompt;
  }

  /** Something done by holding a key down, and how far through it is. */
  setHold(what: string | null, k: number) {
    this.hold.classList.toggle('on', !!what);
    if (what && this.holdText.textContent !== what) this.holdText.textContent = what;
    this.hold.style.setProperty('--k', String(k));
  }

  setSpeed(metresPerSecond: number) {
    const v = Math.abs(metresPerSecond) * 3.6, text = String(Math.round(v));
    if (this.speedText.textContent !== text) {
      this.speedText.textContent = this.pill.textContent = text;
      this.ring.setAttribute('stroke-dasharray', `${((Math.min(v, TOP) / TOP) * ROUND * 0.75).toFixed(1)} ${ROUND}`);
    }
    this.needle.style.transform = `rotate(${(-SWEEP / 2 + (Math.min(v, TOP + 4) / TOP) * SWEEP).toFixed(1)}deg)`;
  }

  /** Everything there is to read, run together: it changes when any of it does. */
  get said() { return `${this.hint}|${this.tasksKey}|${this.money}`; }
  /** What to try next. Words in [brackets] are drawn as keys. */
  setHint(text: string | null) {
    if (text === this.hint) return;
    this.hint = text;
    this.coach.classList.toggle('on', !!text);
    if (!text) return;
    this.coach.replaceChildren(...text.split(/(\[[^\]]+\])/).filter(Boolean).map((bit) => {
      if (bit[0] !== '[') return document.createTextNode(bit);
      const k = document.createElement('kbd');
      k.textContent = bit.slice(1, -1);
      return k;
    }));
    // Nudge the eye when the advice changes
    this.coach.classList.remove('fresh'); void this.coach.offsetWidth; this.coach.classList.add('fresh');
  }

  /** Delivery slips: what, for whom, how far and which way. `more` is how many others are waiting in the notebook. */
  setTasks(tasks: Slip[], more = 0) {
    const key = `${more}|${tasks.map((t) => t.title + t.detail + t.ready + t.short).join('|')}`;
    if (key !== this.tasksKey) {
      this.tasksKey = key;
      this.tasks.replaceChildren(...tasks.map((t) => {
        const row = document.createElement('div'), arrow = document.createElement('i'), body = document.createElement('div'), title = document.createElement('b'), detail = document.createElement('span'), far = document.createElement('em');
        arrow.innerHTML = ARROW; title.textContent = t.title; detail.textContent = t.detail;
        row.classList.toggle('ready', t.ready);
        row.classList.toggle('lead', !!t.lead);
        // The distance follows the words, and there's a short way of saying it for when things settle
        const brief = document.createElement('p');
        brief.append(Object.assign(document.createElement('strong'), { textContent: t.short ?? t.title }), document.createElement('small'));
        body.append(title, detail, document.createElement('small')); row.append(arrow, body, brief, far);
        return row;
      }));
      if (more) { const p = document.createElement('p'), k = document.createElement('kbd'); k.textContent = 'F'; p.append(k, `${more} more`); this.tasks.append(p); }
      this.fit();
    }
    tasks.forEach((t, i) => {
      const row = this.tasks.children[i] as HTMLElement, far = row.lastElementChild!, known = !Number.isNaN(t.distance), text = !known ? '' : t.distance < 6 ? 'here' : t.distance > 950 ? `${(t.distance / 1000).toFixed(1)} km` : `${Math.round(t.distance / 5) * 5} m`;
      if (known) {
        // Carrying on from where it was, or it would go the long way round to cross due south
        const was = Number(row.dataset.turn ?? t.bearing), turn = was + Math.atan2(Math.sin(t.bearing - was), Math.cos(t.bearing - was));
        row.dataset.turn = String(turn); (row.firstElementChild as HTMLElement).style.transform = `rotate(${turn.toFixed(2)}rad)`;
      }
      row.classList.toggle('here', !known || t.distance < 6);
      if (far.textContent !== text) { far.textContent = text; for (const s of row.querySelectorAll('small')) s.textContent = text; if (!i) this.fit(); }
    });
  }

  /** The followed note changes size as things settle, and can only slide between sizes it's been told. */
  fit() {
    const row = this.tasks.firstElementChild as HTMLElement | null, body = row?.querySelector('div'), brief = row?.querySelector('p');
    const tall = body && brief ? Math.max(50, body.offsetHeight + 14) : 50, style = document.body.style;
    if (tall !== this.tall) { this.tall = tall; style.setProperty('--note', `${tall}px`); }
    const all = tall + [...this.tasks.children].slice(1).reduce((sum, c) => sum + (c as HTMLElement).offsetHeight + 6, 0);
    if (all !== this.all) { this.all = all; style.setProperty('--notes', `${all}px`); }
    const wide = brief ? brief.offsetWidth + 58 : 120;
    if (wide !== this.brief) { this.brief = wide; style.setProperty('--brief', `${wide}px`); }
  }
  private tall = 0;
  private all = 0;
  private brief = 0;

  /** A marker over the place you're heading for, in screen coordinates. Null when it's out of view. */
  setPin(at: { x: number; y: number } | null) {
    this.pin.classList.toggle('on', !!at);
    if (at) this.pin.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
  }

  /** `night` runs 0 to 1. */
  setClock(time: string, day: number, weather: string, night: number, falling: 'rain' | 'snow' | null, season: SeasonId, day_: number) {
    const [icon, words] = this.clock.children, t = words.children[0], d = words.children[1], text = `${SEASON_NAMES[season].name} ${day_} · ${weather}`;
    if (t.textContent !== time) t.textContent = time;
    if (d.textContent !== text) d.textContent = text;
    if (this.clock.dataset.season !== season) this.clock.dataset.season = season;
    this.clock.title = `Day ${day}`;
    const look = falling ? falling : night > 0.5 ? 'moon' : 'sun';
    if (icon.className !== look) icon.className = look;
  }

  setMoney(yen: number, text: string) {
    if (yen === this.money) return;
    if (!Number.isNaN(this.money)) { const cls = yen > this.money ? 'up' : 'down'; this.purse.classList.remove('up', 'down'); void this.purse.offsetWidth; this.purse.classList.add(cls); }
    this.money = yen;
    this.purse.textContent = text;
  }

  /** Days are going by too quickly to talk about. */
  hush = false;
  /** Told about everything worth looking up later. */
  onNews: (text: string, stamp: string) => void = () => {};
  private waiting: Note[] = [];
  private up: { note: Note; p: HTMLElement; until: number; since: number } | null = null;
  private clear = 0;
  /** Some of it was only counted, and not read out. */
  private missed = false;
  private dot() { document.body.classList.toggle('unread', this.missed || this.waiting.some((n) => n.news)); }
  /** The notebook's been opened at today's page, so there's nothing left to tell. */
  read() { this.missed = false; this.waiting = this.waiting.filter((n) => !n.news); this.dot(); }
  /** Something that's just happened, because of something you did. It's said straight away. */
  toast(text: string, stamp = '') { this.say({ text, stamp, news: false, at: performance.now() }); if (stamp && !this.hush) this.onNews(text, stamp); }
  /** Something you'd like to know, but not at sixty on a bend: it waits for a quiet moment, and it's in the notebook either way. */
  news(text: string, stamp = '') { if (this.hush) return; this.say({ text, stamp, news: true, at: performance.now() }); this.onNews(text, stamp); }
  private say(n: Note) {
    if (this.hush || this.waiting.some((w) => w.text === n.text)) return;
    if (this.up?.note.text === n.text) { this.up.until = Math.max(this.up.until, n.at + 2200); return; }
    this.waiting.push(n); this.dot();
  }
  /** One note at a time, and never two. `busy` is driving along, or talking; `covered` is anything over the whole screen. */
  flow(busy: boolean, covered: boolean) {
    const now = performance.now(), { up } = this;
    if (up) {
      const next = this.waiting.some((n) => !n.news), quick = up.since + 1500 + up.note.text.length * 20;
      if (now < (next ? Math.min(up.until, quick) : up.until) && !covered) return;
      up.p.classList.remove('on'); setTimeout(() => up.p.remove(), 350); this.up = null; this.clear = now + 300; document.body.classList.remove('noting');
    }
    if (covered || now < this.clear || !this.waiting.length) return;
    this.waiting = this.waiting.filter((n) => n.news || now - n.at < 12000);
    let note = this.waiting.find((n) => !n.news);
    if (note) this.waiting.splice(this.waiting.indexOf(note), 1);
    else {
      // Give the rest of the morning's news a moment to arrive, so it can all be counted
      if (!this.waiting.length || busy || this.announcing || now - this.waiting[this.waiting.length - 1].at < 500) return;
      const n = this.waiting.length; note = n > 2 ? { text: `${n} new things in your notebook`, stamp: '新', news: true, at: now } : this.waiting.shift()!; if (n > 2) { this.waiting = []; this.missed = true; }
    }
    this.dot();
    const p = document.createElement('p');
    if (note.stamp) { const s = document.createElement('i'); s.textContent = note.stamp; p.append(s); }
    p.append(note.text); this.notes.replaceChildren(p); document.body.classList.add('noting');
    requestAnimationFrame(() => p.classList.add('on'));
    this.up = { note, p, since: now, until: now + Math.min(7500, 2600 + note.text.length * 45) };
  }

  announce(jp: string, name: string) {
    this.place.replaceChildren(Object.assign(document.createElement('b'), { textContent: jp }), Object.assign(document.createElement('span'), { textContent: name }));
    this.place.classList.add('on');
    this.shownPlace = performance.now();
    clearTimeout(this.placeTimer);
    this.placeTimer = window.setTimeout(() => this.place.classList.remove('on'), 3600);
  }
  /** Something is already across the top of the screen. */
  get announcing() { return performance.now() - this.shownPlace < 3600; }

  /** Dip to paper, run `between` while hidden, fade back. */
  fade(between: () => void) {
    this.fader.classList.add('on');
    setTimeout(() => { between(); this.fader.classList.remove('on'); }, 380);
  }
}
