import { by } from '../world/layout';

/** Set out in front of the dome on shower nights. The first is yours, then six for whoever you bring, then two who came by themselves. */
const AT: [number, number][] = [[5.1, 11.5], [4.5, 9.5], [5.8, 9.5], [7.1, 9.5], [7.75, 11.5], [2.6, 11.5], [3.85, 11.5], [3.2, 9.5], [8.4, 9.5]];
export const CHAIRS = AT.map(([x, z], i) => by('observatory', x, z, Math.PI + 0.12 + ((i * 7) % 5 - 2) * 0.05));
