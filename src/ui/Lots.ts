export interface LotView {
  over: string; title: string; note: string; price: string; purse: string; call: string; tone: '' | 'now' | 'done';
  who: { name: string; state: 'in' | 'unsure' | 'out' }[];
  /** Missing when it's your own that's being sold. */
  hand: { up: boolean; off: boolean } | null;
  word: { label: string; left: number; off: boolean };
}
const el = (cls: string, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };

/** The slip along the bottom at the auction: what's up, who's still in, and your hand. */
export class Lots {
  private root = document.createElement('div');
  private over = el('over'); private title = el('title', 'h3'); private note = el('note', 'p'); private price = el('price'); private purse = el('purse'); private call = el('call'); private who = el('who');
  private hand = el('hand', 'button') as HTMLButtonElement; private word = el('word', 'button') as HTMLButtonElement; private out = el('out', 'button') as HTMLButtonElement;
  onHand = () => {}; onWord = () => {}; onLeave = () => {};
  constructor() {
    this.root.id = 'lots';
    const left = el('what'), right = el('sum'), top = el('top'), keys = el('keys');
    this.call.setAttribute('aria-live', 'polite');
    left.append(this.over, this.title, this.note); right.append(this.price, this.purse); top.append(left, right);
    keys.append(this.out, this.word, this.hand); this.root.append(top, this.who, this.call, keys);
    for (const [b, go] of [[this.hand, () => this.onHand()], [this.word, () => this.onWord()], [this.out, () => this.onLeave()]] as const) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!b.disabled) go(); });
    this.out.textContent = 'Leave'; this.out.dataset.key = 'Q'; this.word.dataset.key = 'R'; this.hand.dataset.key = 'E';
    document.body.append(this.root);
  }
  draw(v: LotView) {
    this.root.className = `on ${v.tone}`;
    this.over.textContent = v.over; this.title.textContent = v.title; this.note.textContent = v.note; this.call.textContent = v.call;
    if (this.price.textContent !== v.price) { this.price.textContent = v.price; this.price.classList.remove('up'); void this.price.offsetWidth; this.price.classList.add('up'); }
    this.purse.textContent = `You have ${v.purse}`;
    this.who.replaceChildren(...v.who.map((w) => { const s = el(w.state, 'span'); s.textContent = w.state === 'unsure' ? `${w.name}...` : w.name; return s; }));
    this.hand.hidden = !v.hand; if (v.hand) { this.hand.disabled = v.hand.off; this.hand.textContent = v.hand.up ? 'Hand down' : 'Hand up'; this.hand.classList.toggle('up', v.hand.up); }
    this.word.disabled = v.word.off; this.word.textContent = v.word.left > 1 ? `${v.word.label} (${v.word.left})` : v.word.label;
  }
  hide() { this.root.className = ''; }
}
