import { PLACES } from '../world/layout';
import { season, type SeasonId } from '../world/Season';
import type { GoodId } from './goods';

/** What it's like to stay somewhere: while you're sitting up, and when you wake. Sometimes there's something by the tent the first time. */
export interface Night { night: string; dawn: string; left?: GoodId }
export const NIGHTS: Record<string, Night> = {
  'Minato Village': { night: 'You can see your own roof from here. Haru\'s kitchen light is still on.', dawn: 'A boat goes out of the harbour while you\'re still in the sleeping bag.' },
  'Tanada Paddies': { night: 'You can see the stars in the water, one field below another.', dawn: 'There\'s mist on the paddies, and a heron standing in it.' },
  'Lantern Point': { night: 'The beam goes over the tent, and out to sea, and round again.', dawn: 'The lamp goes off by itself when it gets light. It\'s very quiet without it going round.' },
  'Mt. Shiomi Lookout': { night: 'You can see every light in Minato. You try to work out whose is whose.', dawn: 'The sun comes up out of the sea, and the whole island turns orange below you.' },
  'Hilltop Shrine': { night: 'It\'s very quiet. The bell rope knocks against its post when there\'s any wind.', dawn: 'Somebody has already swept the steps. They went round the tent.' },
  'West Beach': { night: 'Every wave sounds as if it\'s going to reach the tent. None of them do.', dawn: 'The tide came right up in the night, and it has gone out again. There are shells just outside the tent.', left: 'shell' },
  'Cedar Pass': { night: 'It smells of cedar. There\'s an owl calling, a long way down the hill.', dawn: 'There are mushrooms beside the tent. They weren\'t there last night.', left: 'mushroom' },
  'Kawasemi Pool': { night: 'You can hear the water the whole time. After a while you stop noticing.', dawn: 'Something bright blue goes past, very low over the water. It\'s a kingfisher.' },
  'The Old Tea Slopes': { night: 'Nobody has picked here for years. The bushes are taller than the tent.', dawn: 'The slope gets the sun first, and it smells of leaves. There\'s wild herb all round the tent.', left: 'herb' },
  'North Cove': { night: 'You can see the lights of the mainland. They look closer at night.', dawn: 'The cove is so still that you can see the hills in it. There are shells by the tent.', left: 'shell' },
  'Mt. Kasumi': { night: 'A cloud comes through, and for a few minutes you can\'t even see the truck.', dawn: 'You\'re above the clouds. There are just the tops of the other hills, like islands.' },
  'Shiomi Island School': { night: 'You can see into the classroom. The chairs are all up on the desks.', dawn: 'You\'ll have to be packed up before Kenta gets here, or he\'ll want to see everything.' },
  'Whale Point': { night: 'Something breathes out, a long way off in the dark. You sit very still.', dawn: 'You look for whales until the tea goes cold. There\'s one, or it might be a rock.' },
  'Shiomi Bridge': { night: 'The lights on the bridge stay on all night, even with nobody on it.', dawn: 'There\'s mist under the bridge, all the way across.' },
  'Bay Bridge': { night: 'You can hear every lorry on the bridge. There aren\'t many.', dawn: 'The first lorries are already on their way to Hamasaki. One of the drivers waves.' },
  'Hamasaki': { night: 'The town never goes quite dark. You can hear a radio through somebody\'s window.', dawn: 'The fish lorries are coming in. You\'re already here, and they\'ve been driving since two.' },
  'Nogawa Valley': { night: 'You can hear the river from here, and a dog on the far side of the valley.', dawn: 'There\'s mist all along the river, and a tractor going somewhere in it.' },
  'Nogawa Roadside Station': { night: 'One of the machines by the wall hums all night. You get used to it.', dawn: 'The farmers are bringing their boxes in. One of them asks if you slept there. You did.' },
  'Kasumi Tea Hills': { night: 'The rows go down the hill in the moonlight, all exactly the same width.', dawn: 'There\'s dew on every row. Kiyo says this is when the tea smells best, and she\'s right.' },
  'Kitaura': { night: 'You can hear the boats knocking together in the harbour.', dawn: 'The boats have gone out already, and the door of Nagi\'s shed is open.' },
  'Okuyama': { night: 'It gets cold up here as soon as the sun goes. You put your other jumper on.', dawn: 'There\'s smoke from every chimney, and the sun hasn\'t reached the village yet.' },
  'Yunohana Hot Spring': { night: 'The steam comes over the wall and goes past the tent. It smells of eggs.', dawn: 'The baths open at six. You\'ll be the first one in.' },
  'Star Observatory': { night: 'It\'s so dark up here that you can see your hand only when it covers some stars.', dawn: 'Dr. Hoshino is only just going to bed. The two of you say good night, and good morning.' },
  'Fox Shrine': { night: 'Something walks round the tent, very lightly. Then it sits down for a while.', dawn: 'There are small footprints all round the tent, and a few chestnuts by the door.', left: 'chestnut' },
  'Okuyama Pass': { night: 'You can see both sides from here: a few lights to the north, and a lot to the south.', dawn: 'The sun comes up over the ridge and goes down the valley one bend at a time.' },
  'Kanbe Sawmill': { night: 'It smells of cut wood. The river is louder now that the saw has stopped.', dawn: 'Kanbe has left a flask of tea by the tent. He didn\'t say anything.' },
  'Kanbe\'s Clearing': { night: 'It\'s black in under the trees. The lantern reaches as far as the first row.', dawn: 'A deer is standing in the clearing. It looks at the tent, and then goes on eating.' },
  'Cape Hino': { night: 'There\'s nothing after this but sea. You can see one ship.', dawn: 'You\'re the furthest east you can drive, so you get the sun before anybody.' },
  'Hino Beach': { night: 'There\'s sand in the mug, and in the sleeping bag, and in your hair.', dawn: 'Yours are the only footprints on the beach, and there are shells everywhere.', left: 'shell' },
};
const ANY: Record<SeasonId, [string, string]> = {
  spring: ['It\'s cool enough to want both hands round the mug.', 'The birds start before it\'s light, all at once.'],
  summer: ['There are crickets everywhere. The stove is only for the tea.', 'It\'s warm already. You sleep with the door of the tent open.'],
  autumn: ['There\'s a smell of leaves, and somebody burning straw.', 'The tent is wet with dew. You shake it out and hang it over the truck.'],
  winter: ['You sit as near to the stove as you can. It isn\'t near enough.', 'There\'s ice on the outside of the tent. You make tea before you do anything else.'],
};
const WET: [string, string] = ['The rain is loud on the tent. You\'ve pulled the stool in as far as it\'ll go.', 'It rained in the night. The tent only leaks in one corner.'];

/** The smallest place that takes in this spot, if it has a name. */
export function placeAt(x: number, z: number) {
  let best: (typeof PLACES)[number] | null = null;
  for (const p of PLACES) if (Math.hypot(p.x - x, p.z - z) < p.r + 25 && (!best || p.r < best.r)) best = p;
  return best && NIGHTS[best.name] ? best.name : null;
}
export function sitting(x: number, z: number, o: { night: boolean; rain: boolean; fireflies: boolean }) {
  const at = placeAt(x, z);
  if (o.rain) return WET[0];
  if (o.fireflies && at?.includes('Nogawa')) return 'The fireflies have come right up to the tent. One is sitting on the pot.';
  if (o.night) return at ? NIGHTS[at].night : ANY[season.id][0];
  return 'The water takes a while to boil. You\'ve nothing to do but wait for it.';
}
export const waking = (at: string | null, rain: boolean) => (at ? NIGHTS[at].dawn : rain ? WET[1] : ANY[season.id][1]);
