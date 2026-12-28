import type { XZ } from './layout';

/** Where the two summit tracks went when they wound round and round, for finding things that were left on them. */
export const OLD_TRACKS: Record<'summit' | 'star', XZ[]> = {
  summit: [
    [-33, -80], [-18, -103], [6, -126], [36, -139], [68, -136], [95, -116], [103, -85], [91, -58], [64, -45],
    [36, -53], [21, -78], [30, -103], [53, -112], [74, -100], [72, -84], [62, -77],
  ],
  star: [[236, -270], [262, -250], [286, -218], [282, -178], [256, -152], [224, -152], [202, -174], [204, -204], [226, -218], [252, -208], [254, -190], [244, -184]],
};
