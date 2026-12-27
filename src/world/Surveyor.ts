import { Land, type Patch } from './Land';
import type { Ask } from './landWorker';

/** Gets ground worked out in the background, or bit by bit here if workers aren't allowed. */
export class Surveyor {
  private worker: Worker | null = null;
  private waiting = new Map<number, { ask: Ask; done: (p: Patch) => void }>();
  private next = 0;

  constructor(private land: Land) {
    try {
      const w = new Worker(new URL('./landWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }: MessageEvent<{ id: number; patch: Patch }>) => {
        const job = this.waiting.get(data.id);
        this.waiting.delete(data.id);
        job?.done(data.patch);
      };
      // Whatever it still owed gets done here instead
      w.onerror = () => { this.worker?.terminate(); this.worker = null; };
      this.worker = w;
    } catch { /* no workers here */ }
  }

  get busy() { return this.waiting.size; }

  ask(x: number, z: number, step: number, cells: number, done: (p: Patch) => void) {
    const ask: Ask = { id: this.next++, x, z, step, cells };
    this.waiting.set(ask.id, { ask, done });
    this.worker?.postMessage(ask);
  }

  /** Without a worker, one square a frame. */
  update() {
    if (this.worker || !this.waiting.size) return;
    const [id, { ask, done }] = this.waiting.entries().next().value!;
    this.waiting.delete(id);
    done(this.land.patch(ask.x, ask.z, ask.step, ask.cells));
  }
}
