import { Land, type Patch } from './Land';
import type { Ask } from './landWorker';

interface Job { ask: Ask; done: (p: Patch) => void }
/** Squares the worker is given at once, so something urgent never waits long. */
const AHEAD = 3;

/** Gets ground worked out in the background, or bit by bit here if workers aren't allowed. */
export class Surveyor {
  private worker: Worker | null = null;
  private waiting = new Map<number, Job>();
  /** Not sent yet: what's wanted soonest first. */
  private queue: [Job[], Job[]] = [[], []];
  private next = 0;

  constructor(private land: Land) {
    try {
      const w = new Worker(new URL('./landWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }: MessageEvent<{ id: number; patch: Patch }>) => {
        const job = this.waiting.get(data.id);
        this.waiting.delete(data.id);
        this.send();
        job?.done(data.patch);
      };
      // Whatever it still owed gets done here instead
      w.onerror = () => { this.worker?.terminate(); this.worker = null; this.queue[0].unshift(...this.waiting.values()); this.waiting.clear(); };
      this.worker = w;
    } catch { /* no workers here */ }
  }

  get busy() { return this.waiting.size + this.queue[0].length + this.queue[1].length; }

  /** `someday` work waits until there's nothing better to do. */
  ask(x: number, z: number, step: number, cells: number, done: (p: Patch) => void, someday = false) {
    this.queue[someday ? 1 : 0].push({ ask: { id: this.next++, x, z, step, cells }, done });
    this.send();
  }
  private send() {
    while (this.worker && this.waiting.size < AHEAD) {
      const job = this.queue[0].shift() ?? this.queue[1].shift();
      if (!job) return;
      this.waiting.set(job.ask.id, job);
      this.worker.postMessage(job.ask);
    }
  }

  /** Without a worker, one square a frame. */
  update() {
    if (this.worker) return;
    const job = this.queue[0].shift() ?? this.queue[1].shift();
    if (job) job.done(this.land.patch(job.ask.x, job.ask.z, job.ask.step, job.ask.cells));
  }
}
