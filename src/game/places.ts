import { by, near } from '../world/layout';
import type { VillagerId } from '../people/cast';

export type PlaceId = 'home' | 'hall' | 'cafe' | 'shop' | 'garage' | 'restaurant' | 'market' | 'farm' | 'shrine' | 'lighthouse' | 'lookout' | 'beach' | 'haru' | 'northhouse' | 'easthouse'
  | 'kubo' | 'morning' | 'noodles' | 'station' | 'fishhall' | 'depot' | 'konbini' | 'petrol' | 'upstore' | 'grocer' | 'teahouse' | 'boatyard' | 'onsen' | 'observatory' | 'sawmill' | 'school' | 'whale' | 'quay' | 'icehut' | 'pit';

export interface Destination {
  name: string;
  /** Where goods are set down, and where outgoing goods wait. */
  drop: { x: number; z: number; r: number };
  pickup?: [number, number];
  /** Whoever is glad to see them. */
  who?: VillagerId;
}

export const PLACE: Record<PlaceId, Destination> = {
  home: { name: 'home', drop: { ...by('home', 4, 5), r: 3 }, pickup: near('home', 2.4, 3) },
  hall: { name: 'the community hall', drop: { ...by('hall', -2, 7.584), r: 2.6 }, pickup: near('hall', 4.1, 6.092), who: 'riku' },
  cafe: { name: 'the café', drop: { ...by('cafe', -1, 7.6), r: 2.8 }, pickup: near('cafe', 3.4, 7), who: 'sachiko' },
  shop: { name: 'the shop', drop: { ...by('shop', -5.646, 7.275), r: 3 }, pickup: near('shop', -5.83, 3.657), who: 'hayashi' },
  garage: { name: 'the garage', drop: { ...by('garage', 0.2, 7.6), r: 2.8 }, pickup: near('garage', -2.8, 6.4), who: 'daigo' },
  restaurant: { name: 'the Shiokaze restaurant', drop: { ...by('restaurant', 1.4, 6.8), r: 2.8 }, pickup: near('restaurant', 5.4, 5.2), who: 'umeda' },
  market: { name: 'the fish market', drop: { ...by('market', 5.4, 13), r: 2.8 }, pickup: near('market', -3.4, 9.8), who: 'genzo' },
  farm: { name: "Tomoe's farm", drop: { ...by('farm', 9, 12.6), r: 3.4 }, pickup: near('farm', 12, 8.4), who: 'tomoe' },
  shrine: { name: 'the shrine', drop: { ...by('shrine', -3.061, 9.62), r: 3.2 }, who: 'priest' },
  lighthouse: { name: 'the lighthouse', drop: { ...by('lighthouse', 5.6, 9.4), r: 3 }, pickup: near('lighthouse', 0, 9.2), who: 'keeper' },
  lookout: { name: 'the lookout', drop: { ...by('lookout', 2, 7.6), r: 3 }, who: 'mika' },
  beach: { name: 'the West Beach bus stop', drop: { x: -198.4, z: 32.6, r: 3 }, who: 'ono' },
  haru: { name: "Haru's house", drop: { ...by('haru', 0, 8), r: 2.6 }, who: 'haru' },
  northhouse: { name: 'the house on the lane', drop: { ...by('northhouse', 0, 7), r: 2.6 } },
  teahouse: { name: 'the tea hills', drop: { ...by('teahouse', 5, 9), r: 2.8 }, pickup: near('teahouse', -2.6, 8.6), who: 'kiyo' },
  boatyard: { name: 'the Kitaura boatyard', drop: { ...by('boatyard', -13.4, -6.4), r: 2.8 }, pickup: near('boatyard', -5.6, -6), who: 'nagi' },
  onsen: { name: 'the hot spring inn', drop: { ...by('onsen', 7.128, 7.014), r: 2.8 }, pickup: near('onsen', 1.849, 8.216), who: 'setsu' },
  observatory: { name: 'the observatory', drop: { ...by('observatory', -3.6, 9.6), r: 2.8 }, pickup: near('observatory', 6, 5.4), who: 'hoshino' },
  sawmill: { name: 'the sawmill', drop: { ...by('sawmill', 3.96, 8.202), r: 3 }, pickup: near('sawmill', -3.677, 8.485), who: 'kanbe' },
  school: { name: 'the school', drop: { ...by('school', 3.6, 10.6), r: 2.8 }, pickup: near('school', -5.4, 8.6), who: 'aoi' },
  whale: { name: 'Whale Point', drop: { ...by('whale', 2.121, 5.515), r: 3 } },
  station: { name: 'Nogawa roadside station', drop: { ...by('station', 11.6, 1.6), r: 2.8 }, pickup: near('station', 8, 1.4) },
  fishhall: { name: 'Hamasaki fish market', drop: { ...by('fishhall', -6, 7.4), r: 2.8 }, pickup: near('fishhall', 3, 6.6) },
  depot: { name: 'the building yard in Hamasaki', drop: { ...by('depot', 2, 3.6), r: 2.8 }, pickup: near('depot', -4, 3) },
  pit: { name: "the kiln at Iwata's yard", drop: { ...by('pit', 5.4, 2.6), r: 2.3 }, pickup: near('pit', -5, 3.1) },
  konbini: { name: 'the convenience store in Hamasaki', drop: { ...by('konbini', 1.2, 3.4), r: 2.8 }, pickup: near('konbini', 6.6, 2.2) },
  petrol: { name: 'the petrol station in Hamasaki', drop: { ...by('petrol', 5.2, -0.6), r: 2.8 }, pickup: near('petrol', 6.4, -1.8) },
  upstore: { name: 'the Okuyama store', drop: { ...by('upstore', -2.4, 5), r: 2.8 }, pickup: near('upstore', 2.6, 4.4) },
  icehut: { name: 'the ice stand at Hino Beach', drop: { ...by('beachstop', -2.6, 4.2), r: 3 } },
  grocer: { name: 'the greengrocer in Hamasaki', drop: { ...by('grocer', -2, 4.6), r: 2.6 } },
  quay: { name: 'the quay by the pier', drop: { x: 72, z: 140, r: 5 } },
  kubo: { name: 'the Kubos\' house', drop: { ...by('kubo', 0.4, 7), r: 2.6 } },
  morning: { name: 'the morning market', drop: { x: 84.7, z: 134.6, r: 2.4 } },
  noodles: { name: 'the noodle cart', drop: { x: 68.6, z: 135.2, r: 2.4 } },
  easthouse: { name: 'the east house', drop: { ...by('easthouse', -0.347, 7.739), r: 2.6 } },
};
