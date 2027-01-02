import type { Input } from '../core/Input';
import { ICONS, type Icon } from './icons';
import { itemPicture, pictured } from './itemPictures';
import { ownClicks } from './ownClicks';

export interface Button { label: string; act: () => void; off?: boolean; /** The one in force, out of a set. */ on?: boolean }
/** Something to slide along. `done` is when it's let go of. */
export interface Slide { value: number; set: (v: number) => void; done?: () => void }
export interface Row { title: string; /** Only a line of news, and not a heading for anything. */ small?: boolean; /** How far along something is, 0 to 1. */ bar?: number; slide?: Slide; detail?: string; /** What it is, by name: its picture goes beside the title. */ item?: string; /** A likeness beside the title. */ face?: HTMLElement; /** Something to type into. */ field?: { value: string; hint: string; go: string; input: (v: string) => void; submit: () => void }; /** Stamped on the right. */ stamp?: string; /** Written on the right: what it fetches. */ right?: string; /** Out of five. */ hearts?: number; quiet?: boolean; buttons?: Button[]; /** A set of buttons to choose one from. */ pick?: Button[]; /** Touching anywhere on the row does this. */ go?: () => void; /** Marked out from the rest. */ on?: boolean; /** Section heading. */ head?: boolean }
/** One side of a card that has several, picked along the top. */
export interface Page { label: string; /** How many things there are to do on it. */ count?: number; tone?: 'buy' | 'sell'; rows: Row[]; /** Drawn when the page is turned to, and stays put above the rows. */ picture?: () => HTMLElement }
export interface View {
  title: string;
  /** Right of the title: money, room left. */
  aside?: string;
  /** Touching the title itself. */
  onTitle?: () => void;
  tabs?: { label: string; icon: Icon; on: boolean; go: () => void }[];
  rows?: Row[];
  /** In place of `rows`. */
  pages?: Page[];
  picture?: HTMLElement;
  /** Shown when there are no rows. */
  empty?: string;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** One card that every counter, noticeboard and notebook uses. Works by mouse, touch or keys. */
export class Panel {
  private root = make('div');
  private view: (() => View) | null = null;
  private focus = 0;
  private page = 0;
  private purse = '';
  private tall = 0;
  private opened = 0;
  /** The game waits while this is up. */
  pausing = false;
  onClose: () => void = () => {};

  constructor() {
    this.root.id = 'panel';
    ownClicks(this.root);
    this.root.setAttribute('role', 'dialog');
    document.body.append(this.root);
  }

  get open() { return !!this.view; }

  /** `view` is called again after every action, so rows always show the present state of things. */
  show(view: () => View, pausing = false) {
    this.view = view;
    this.pausing = pausing;
    this.focus = this.page = this.tall = 0;
    this.purse = '';
    this.opened = performance.now();
    document.exitPointerLock?.();
    document.body.classList.add('paneled');
    this.draw();
    this.root.querySelector('.rows')?.scrollTo(0, 0);
  }
  close() {
    if (!this.view) return;
    this.view = null;
    this.pausing = false;
    document.body.classList.remove('paneled');
    this.onClose();
  }

  private buttons() { return [...this.root.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.rows button:not(:disabled), .rows input[type=range]')]; }

  private draw() {
    const v = this.view?.();
    if (!v) return;
    const scroll = this.root.querySelector('.rows')?.scrollTop ?? 0, typing = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text' && this.root.contains(document.activeElement);
    const head = make('header'), title = make('h2', '', v.title), shut = make('button', 'shut', 'Close');
    this.root.setAttribute('aria-label', v.title);
    shut.onclick = () => this.close();
    if (v.onTitle) title.onclick = v.onTitle;
    head.append(title);
    if (v.aside) { const a = make('span', 'aside', v.aside); if (this.purse && this.purse !== v.aside) a.classList.add('new'); this.purse = v.aside; head.append(a); }
    head.append(shut);
    const parts: HTMLElement[] = [head];
    if (v.tabs) {
      const nav = make('nav');
      for (const t of v.tabs) { 
        const b = make('button', t.on ? 'on' : '');
        b.innerHTML = ICONS[t.icon];
        b.append(make('span', '', t.label));
        b.onclick = () => { t.go(); this.focus = 0; this.draw(); this.root.querySelector('.rows')?.scrollTo(0, 0); };
        nav.append(b);
      }
      parts.push(nav);
    }
    const pages = v.pages ?? [], page = pages[this.page = Math.min(this.page, Math.max(0, pages.length - 1))], list = page?.rows ?? v.rows ?? [];
    if (pages.length > 1) {
      const nav = make('div', 'pages');
      nav.setAttribute('role', 'tablist');
      pages.forEach((p, i) => {
        const b = make('button', `${p.tone ?? ''}${i === this.page ? ' on' : ''}`, p.label);
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === this.page));
        if (p.count) b.append(make('i', '', String(p.count)));
        b.onclick = () => { this.page = i; this.focus = 0; this.draw(); this.root.querySelector('.rows')?.scrollTo(0, 0); };
        nav.append(b);
      });
      parts.push(nav);
    }
    this.root.dataset.tone = page?.tone ?? '';
    this.root.classList.toggle('book', !!v.tabs);
    if (page?.picture) parts.push(page.picture());
    const rows = make('div', 'rows');
    let card: HTMLElement | null = null;
    for (const r of list) {
      if (r.head) { rows.append(make('h3', '', r.title)); if (r.detail) rows.append(make('p', 'note', r.detail)); card = null; continue; }
      if (!card) rows.append(card = make('section'));
      const row = make('div', 'row'), text = make('div', 'text'), name = make('b', '', r.title);
      row.classList.toggle('quiet', !!r.quiet);
      row.classList.toggle('on', !!r.on); row.classList.toggle('small', !!r.small);
      if (r.go) { const go = r.go; row.classList.add('go'); row.onclick = (e) => { if (!(e.target as HTMLElement).closest('button')) { go(); this.draw(); } }; }
      if (r.face) row.append(r.face);
      else if (r.item && pictured(r.item)) row.append(itemPicture(r.item));
      text.append(name);
      if (r.hearts !== undefined) { const h = make('div', 'hearts'); h.setAttribute('aria-label', `${r.hearts} of 5 towards the next step`); for (let i = 0; i < 5; i++) h.append(make('i', i < r.hearts ? 'on' : '')); name.append(h); }
      if (r.detail) text.append(make('span', '', r.detail));
      if (r.bar !== undefined) { const bar = make('div', 'far'); bar.style.setProperty('--k', `${Math.round(Math.min(1, r.bar) * 100)}%`); text.append(bar); }
      row.append(text);
      if (r.field) row.append(this.field(r.field));
      if (r.slide) { row.classList.add('choice'); row.append(this.slide(r.title, r.slide)); }
      if (r.right) row.append(make('span', 'right', r.right));
      if (r.stamp) row.append(make('em', 'stamp', r.stamp));
      const labels = (r.buttons ?? []).map((b) => b.label), set = make('div', r.pick ? 'pick' : labels.length > 2 || labels.join('').length > 21 ? 'do many' : 'do');
      if (r.pick) { set.setAttribute('role', 'group'); set.setAttribute('aria-label', r.title); row.classList.add('choice'); }
      for (const b of r.pick ?? r.buttons ?? []) {
        const e = make('button', b.on ? 'on' : '', b.label);
        if (r.pick) e.setAttribute('aria-pressed', String(!!b.on));
        e.disabled = !!b.off;
        e.onclick = () => { b.act(); this.draw(); };
        set.append(e);
      }
      if (set.childElementCount) row.append(set);
      card.append(row);
    }
    if (v.picture) rows.append(v.picture);
    if (!list.length && v.empty) rows.append(make('p', 'empty', v.empty));
    parts.push(rows);
    this.root.replaceChildren(...parts);
    page?.picture?.(); // and again, now that it has a size
    // Turning over to a shorter page doesn't move the tabs out from under your finger
    this.root.style.minHeight = '';
    if (pages.length > 1) this.root.style.minHeight = `${(this.tall = Math.max(this.tall, this.root.offsetHeight))}px`;
    rows.scrollTop = scroll;
    this.mark();
    if (typing) { const box = rows.querySelector<HTMLInputElement>('.field input'); box?.focus({ preventScroll: true }); box?.setSelectionRange(box.value.length, box.value.length); }
  }
  /** Turn to another page of the same card. */
  turn(page: number) { this.page = page; this.focus = 0; this.draw(); this.root.querySelector('.rows')?.scrollTo(0, 0); }
  /** Something has changed that nobody pressed. */
  refresh() { if (this.view && !this.sliding) this.draw(); }
  private sliding = false;
  private slide(title: string, s: Slide) {
    const set = make('label', 'slide'), bar = make('input'), says = make('output');
    const show = () => { const n = Number(bar.value); says.textContent = n ? `${n * 10}%` : 'Off'; bar.setAttribute('aria-valuetext', says.textContent); bar.style.setProperty('--k', `${n * 10}%`); };
    bar.type = 'range'; bar.min = '0'; bar.max = '10'; bar.step = '1'; bar.value = String(Math.round(s.value * 10)); bar.setAttribute('aria-label', title); show();
    bar.oninput = () => { this.sliding = true; show(); s.set(Number(bar.value) / 10); };
    bar.onchange = () => { this.sliding = false; bar.blur(); s.done?.(); };
    set.append(bar, says);
    return set;
  }
  private field(f: NonNullable<Row['field']>) {
    const form = make('form', 'field'), box = make('input'), go = make('button', '', f.go);
    box.type = 'text'; box.value = f.value; box.placeholder = f.hint; box.setAttribute('aria-label', f.hint); box.enterKeyHint = 'search'; box.autocapitalize = 'off'; box.autocomplete = 'off'; box.spellcheck = false;
    box.oninput = () => f.input(box.value);
    // Typing is only typing: the game isn't to hear any of it
    for (const type of ['keydown', 'keyup'] as const) box.addEventListener(type, (e) => { e.stopPropagation(); if (e.key === 'Escape') box.blur(); });
    form.onsubmit = (e) => { e.preventDefault(); box.blur(); f.submit(); this.draw(); };
    form.append(box, go);
    return form;
  }
  private mark(scroll = false) {
    const all = this.buttons();
    this.focus = Math.max(0, Math.min(this.focus, all.length - 1));
    all.forEach((b, i) => b.classList.toggle('focus', i === this.focus));
    if (scroll) all[this.focus]?.scrollIntoView({ block: 'nearest' });
  }

  /** Called once a frame while open. */
  keys(i: Input) {
    if (performance.now() - this.opened < 160) return;
    if (['Escape', 'KeyQ', 'KeyB', 'Backspace'].some((k) => i.hit(k))) { this.close(); return; }
    const down = i.hit('KeyS') || i.hit('ArrowDown'), up = i.hit('KeyW') || i.hit('ArrowUp');
    if (down || up) { this.focus += down ? 1 : -1; this.mark(true); if (!this.buttons().length) this.root.querySelector('.rows')?.scrollBy(0, down ? 70 : -70); }
    const step = (i.hit('KeyD') || i.hit('ArrowRight') || i.hit('Tab') ? 1 : 0) - (i.hit('KeyA') || i.hit('ArrowLeft') ? 1 : 0);
    const on = this.buttons()[this.focus];
    if (step && on instanceof HTMLInputElement && !i.hit('Tab')) {
      const was = on.value; if (step > 0) on.stepUp(); else on.stepDown();
      if (on.value !== was) { on.dispatchEvent(new Event('input')); on.dispatchEvent(new Event('change')); }
    } else if (step) {
      // Through the pages first, and then on to the next tab
      const leaves = [...this.root.querySelectorAll<HTMLButtonElement>('.pages button')], next = leaves[this.page + step];
      if (next && !i.hit('Tab')) { next.click(); return; }
      const tabs = [...this.root.querySelectorAll<HTMLButtonElement>(this.root.querySelector('nav') ? 'nav button' : '.pages button')], at = tabs.findIndex((t) => t.classList.contains('on'));
      if (tabs.length) tabs[(at + step + tabs.length) % tabs.length].click();
    }
    if (i.hit('KeyE') || i.hit('Enter') || i.hit('Space')) this.buttons()[this.focus]?.click();
  }
}
