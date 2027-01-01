import { COUNTERS, counter } from './counters';
import * as build from './Buildings';
import type { Kit } from './Kit';
import type { Site, SiteKind } from './layout';
import * as courts from './Forecourts';
import * as main from './MainlandBuildings';
import * as outer from './OuterBuildings';
import * as village from './VillageBuildings';

/** Every building that is one of a kind, by what it is. */
const BUILDERS: Partial<Record<SiteKind, (kit: Kit, site: Site) => void>> = {
  home: (kit, s) => { build.house(kit, s, 0); kit.at(3.4, 0, -2.8, 0, () => village.storeShed(kit)); },
  house: (kit, s) => build.house(kit, s),
  shop: build.shop, coop: build.coop, farmhouse: build.farmhouse, barn: build.barn, greenhouse: build.greenhouse, lighthouse: build.lighthouse, shrine: build.shrine, lookout: build.lookout, shed: build.shed,
  hall: village.hall, cafe: village.cafe, garage: village.garage, restaurant: village.restaurant, garden: village.garden,
  tea: (kit, s) => outer.teaRows(kit, s.w, s.d),
  teahouse: outer.teahouse, boatyard: outer.boatyard, onsen: outer.onsen, observatory: outer.observatory, sawmill: outer.sawmill, felling: outer.felling, school: outer.school, playground: outer.playground, whale: outer.whalePoint,
  pit: main.earthYard, station: main.station, fishhall: main.fishHall, depot: main.depot, petrol: courts.petrol, konbini: courts.konbini, upstore: main.upStore, grocer: main.grocer, startop: outer.starTop, foxshrine: main.foxShrine, passview: main.passView, beachstop: main.beachStop, cape: main.stoneLight,
};
export const isLandmark = (kind: SiteKind) => kind in BUILDERS;
export function raise(kit: Kit, s: Site, y: number) { kit.at(s.x, y, s.z, s.rot, () => { BUILDERS[s.kind]?.(kit, s); const c = s.id && COUNTERS[s.id]; if (c && !c.window && s.id !== 'grocer') counter(kit, c); }); }
