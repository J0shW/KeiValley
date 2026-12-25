import type { VillagerId } from '../people/cast';

export type PlaceId = 'home' | 'hall' | 'cafe' | 'shop' | 'garage' | 'restaurant' | 'market' | 'farm' | 'shrine' | 'lighthouse' | 'lookout' | 'beach' | 'haru' | 'northhouse' | 'easthouse';

export interface Destination {
  name: string;
  /** Where goods are set down, and where outgoing goods wait. */
  drop: { x: number; z: number; r: number };
  pickup?: [number, number];
  /** Whoever is glad to see them. */
  who?: VillagerId;
}

export const PLACE: Record<PlaceId, Destination> = {
  home: { name: 'home', drop: { x: 70, z: 112, r: 3 } },
  hall: { name: 'the community hall', drop: { x: 3.4, z: 118.4, r: 2.6 }, pickup: [9.6, 117.4], who: 'riku' },
  cafe: { name: 'the café', drop: { x: 27, z: 115.6, r: 2.8 }, pickup: [32.6, 114.4], who: 'sachiko' },
  shop: { name: 'the shop', drop: { x: 100.8, z: 121.6, r: 3 }, pickup: [100.4, 118], who: 'hayashi' },
  garage: { name: 'the garage', drop: { x: 124.6, z: 119.6, r: 2.8 }, pickup: [121.6, 118.4], who: 'daigo' },
  restaurant: { name: 'the Shiokaze restaurant', drop: { x: 97, z: 143, r: 2.8 }, pickup: [101, 141.4], who: 'umeda' },
  market: { name: 'the fish market', drop: { x: 45, z: 134.6, r: 2.8 }, pickup: [41.8, 143.4], who: 'genzo' },
  farm: { name: "Tomoe's farm", drop: { x: -49, z: 42.6, r: 3.4 }, pickup: [-46, 38.4], who: 'tomoe' },
  shrine: { name: 'the shrine', drop: { x: 129.6, z: 67.6, r: 3.2 }, who: 'priest' },
  lighthouse: { name: 'the lighthouse', drop: { x: -104.6, z: 206.6, r: 3 }, pickup: [-99, 206.8], who: 'keeper' },
  lookout: { name: 'the lookout', drop: { x: 56, z: -67.4, r: 3 }, who: 'mika' },
  beach: { name: 'the West Beach bus stop', drop: { x: -198.4, z: 32.6, r: 3 }, who: 'ono' },
  haru: { name: "Haru's house", drop: { x: 90, z: 116, r: 2.6 }, who: 'haru' },
  northhouse: { name: 'the house on the lane', drop: { x: 70, z: 87, r: 2.6 } },
  easthouse: { name: 'the east house', drop: { x: 136, z: 120.6, r: 2.6 } },
};
export const apart = (a: PlaceId, b: PlaceId) => Math.hypot(PLACE[a].drop.x - PLACE[b].drop.x, PLACE[a].drop.z - PLACE[b].drop.z);
