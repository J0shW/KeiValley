import { ownClicks } from './ownClicks';
export interface CardText { jp: string; title: string; lines: string[]; /** Above the title. */ over?: string; /** A letter is set in a hand, and signed. */ letter?: boolean; /** Seen in the dark, so nothing on it is white. */ dark?: boolean; button?: string; /** Something printed on it, brought down with a thump. */ print?: HTMLElement; /** Who came where: place, name and time, with yours picked out. */ table?: { cells: string[]; you: boolean }[]; /** Under that. */ notes?: string[] }

/** A sheet of paper held up in front of you: chapter openings and letters. */
export class Card {
  private root = document.createElement('div');
  private after?: () => void;
  private since = 0;
  open = false;

  constructor() {
    this.root.id = 'card';
    ownClicks(this.root);
    this.root.setAttribute('role', 'dialog');
    document.body.append(this.root);
    this.root.addEventListener('click', () => this.next());
  }

  show(c: CardText, after?: () => void) {
    const add = (tag: string, cls: string, text: string, i = 0) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; e.style.setProperty('--i', String(i)); return e; };
    const sheet = document.createElement('div'), body = document.createElement('div'), words = document.createElement('div');
    sheet.className = `sheet${c.letter ? ' letter' : ''}${c.dark ? ' dark' : ''}`;
    words.className = 'words';
    c.lines.forEach((l, i) => words.append(add('p', i === c.lines.length - 1 && c.letter ? 'sign' : '', l, i + 1)));
    if (c.table) { const t = document.createElement('ol'); t.className = 'places'; c.table.forEach(({ cells, you }, i) => { const li = document.createElement('li'); li.classList.toggle('you', you); li.style.setProperty('--i', String(i + 1)); li.append(...cells.map((x) => Object.assign(document.createElement('span'), { textContent: x }))); t.append(li); }); words.append(t); (c.notes ?? []).forEach((n, i) => words.append(add('p', 'note', n, c.table!.length + 1 + i * 0.5))); }
    body.append(...(c.over ? [add('span', 'over', c.over)] : []), add('h2', '', c.title), words, add('button', '', c.button ?? 'Begin', c.lines.length + (c.table?.length ?? 0) + 2));
    if (c.print) { const page = document.createElement('div'); page.className = 'print'; page.append(c.print); sheet.append(page, body); } else sheet.append(add('div', 'jp', c.jp), body);
    this.root.replaceChildren(sheet);
    this.root.setAttribute('aria-label', c.title);
    this.root.classList.add('on');
    document.body.classList.add('reading');
    document.exitPointerLock?.();
    this.after = after;
    this.open = true;
    this.since = performance.now();
  }

  next() {
    if (!this.open || performance.now() - this.since < 500) return;
    this.open = false;
    this.root.classList.remove('on');
    document.body.classList.remove('reading');
    const { after } = this;
    this.after = undefined;
    after?.();
  }
}
