/** What's going on, from each point on. */
const DOING: [number, string][] = [[0, 'Raising the hills'], [0.13, 'Laying the roads'], [0.44, 'Filling the paddies'], [0.66, 'Waking the neighbours'], [0.8, 'Starting the truck']];

/** The line along the bottom of the title while the island is built. The page has the picture up before any of this is here. */
export class Loading {
  private title = document.getElementById('title')!;
  private words = document.querySelector('#loading span')!;
  private bar = document.getElementById('loading')!;

  /** Show how far along it is, 0 to 1, and wait for that to reach the screen. */
  async show(done: number) {
    this.title.style.setProperty('--done', done.toFixed(3));
    this.bar.setAttribute('aria-valuenow', String(Math.round(done * 100)));
    const now = DOING.filter(([from]) => done >= from).pop()![1];
    if (this.words.textContent !== now) this.words.textContent = now;
    // A page nobody is looking at never draws, and mustn't wait to
    await new Promise<void>((go) => { const late = setTimeout(go, 80); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); go(); })); });
  }
}
