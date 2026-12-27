import { Land } from './Land';

/** Works out ground away from the main thread. Same map, same sums, same answers. */
const land = new Land();
export interface Ask { id: number; x: number; z: number; step: number; cells: number }

self.onmessage = ({ data }: MessageEvent<Ask>) => {
  const patch = land.patch(data.x, data.z, data.step, data.cells);
  const buffers = Object.values(patch).filter((v) => ArrayBuffer.isView(v)).map((v) => (v as Float32Array).buffer);
  self.postMessage({ id: data.id, patch }, { transfer: buffers as Transferable[] });
};
