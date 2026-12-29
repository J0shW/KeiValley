import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import { by } from '../world/layout';

export type Need = Partial<Record<CargoKind, number>>;
/** One round of work: what it takes, and what your hands are doing. */
export interface Stage { need: Need; /** What it took before materials came from all over. Anyone who had already bought that can still use it. */ was?: Need; verb: string; says?: string; /** Money it takes as well, when it's for yourself and nobody is paying you. */ cost?: number }
export interface Fix {
  id: string;
  title: string;
  /** Things that wanted fitting, mending or furnishing, or something the whole place takes on together. */
  kind: 'fit' | 'repair' | 'furnish' | 'project';
  /** Where you stand to do it, and where the materials go. */
  at: { x: number; z: number };
  /** In a sentence: "the lighthouse". */
  where: string;
  /** What you'd stop to look at. */
  sight: string;
  /** What you make of it, walking up unasked. */
  notice: string[];
  /** Whoever would ask, and how well they'd have to know you first. */
  who?: VillagerId; tier?: number; /** The quest that has to come first. */ since?: string;
  ask?: string[];
  thanks: string[];
  stages: Stage[];
  /** Metres it can be seen from, when it's a big one. */
  seen?: number;
  /** Everyone who will remember it, for projects. */
  all?: VillagerId[];
  /** What it changes, for the notebook. */
  after: string;
}

/** Things that need doing. Every one of them stays done. */
export const FIXES: Fix[] = [
  // ---- Minato ----
  {
    id: 'cafeseats', title: 'Somewhere to sit', kind: 'furnish', at: by('cafe', 4.4, 5.4), where: 'the café', sight: 'the empty terrace', who: 'sachiko', tier: 0,
    notice: ['A gravel terrace in the sun, and nowhere on it to sit.', 'Some timber and a pot of paint would make two good tables.'],
    ask: ['Can I ask you something practical? People keep standing up to drink their coffee.', 'There is a perfectly good terrace out there with nothing on it. If somebody with a truck fetched timber and paint, I know how to hold a paintbrush.'],
    thanks: ['Oh, look at it. It looks like a place.', 'You get the first coffee. You have to sit down for it. That is the rule now.'],
    stages: [{ need: { lumber: 1, paint: 1 }, verb: 'Build the tables' }], after: 'Two tables on the café terrace, and people at them. Sachiko brings coffee until six.',
  },
  {
    id: 'hallroof', title: 'The hall roof', kind: 'repair', at: by('hall', 6.2, 2.4), where: 'the community hall', sight: 'the tarpaulin on the roof', who: 'riku', tier: 0,
    notice: ['A blue tarpaulin, tied down with rope and hope.', 'Two stacks of tiles ought to do it.'],
    ask: ['You have seen the hall roof. Everyone has seen the hall roof.', 'It has been under that tarpaulin since the typhoon, the year before last. Two stacks of tiles, and it is a roof again. Mrs. Iwata bakes them, at the kiln in the earth yard, just over the bridge. The hall fund will pay you back, and then some.'],
    thanks: ['It is a roof! I can put the bucket away!', 'I am keeping the bucket nearby. But I am putting it away.'],
    stages: [{ need: { tiles: 2 }, verb: 'Lay the tiles' }], after: 'The tarpaulin is gone from the hall, and Riku has found the projector. Film night is every third day, from seven.',
  },
  {
    id: 'quaylight', title: 'Lights on the quay', kind: 'fit', at: { x: 59.5, z: 135.6 }, where: 'the quay', sight: 'the dark lamps', who: 'genzo', tier: 0,
    notice: ['A row of lamp posts along the front, and every one of them dead.', 'One box of lamps would do the lot.'],
    ask: ['See those posts? Lamps. They were lamps.', 'I have tied up in the dark for three winters. I know where the edge is. I found it twice. One box. Nagi has boat lamps, over in Kitaura. If you are going that way.'],
    thanks: ['Hm. I can see my own boat.', 'Needs painting. I was happier before.', 'Squid like a lamp. Bring a rod down after dark, and stand at the edge.'],
    stages: [{ need: { bulbs: 1 }, verb: 'Change the lamps' }], after: 'The quay is lit after dark, and squid come in under the lamps to look.',
  },
  {
    id: 'farmfence', title: 'Tomoe\'s fence', kind: 'repair', at: by('farm', 1, 13.6), where: "Tomoe's farm", sight: 'the broken fence', who: 'tomoe', tier: 1,
    notice: ['Half of it is fence. The other half is an idea the wild boar had.', 'Two bundles of bamboo would mend it.'],
    ask: ['A boar came through the front fence. Straight through. He did not even look sorry.', 'Timber only makes him run faster. Bamboo gives, and gives, and then gives it all back. Two bundles. Kiyo cuts it, up in the tea hills. Could you?'],
    thanks: ['That is a proper fence. Let him try it now.', 'He will, you know. But he will have to think about it first.'],
    stages: [{ need: { bamboo: 2 }, was: { lumber: 2 }, verb: 'Mend the fence' }], after: 'A new bamboo fence along the front of the farm. The boar has noticed. He comes by after seven, some nights, to see what it is made of.',
  },
  {
    id: 'busstop', title: 'The West Beach stop', kind: 'furnish', at: { x: -202.6, z: 19.2 }, where: 'the West Beach bus stop', sight: 'the empty flower boxes', who: 'ono', tier: 1,
    notice: ['The bench is fine. Everything round it has given up.', 'Some bamboo for the planters, and rope to bind it.'],
    ask: ['It is a good bench. But a bench likes company.', 'Isamu and I always meant to put flowers either side. Some bamboo, some rope to lash it with. Kiyo has the one and Nagi has the other. I would do it myself, but then I would have to stand up.'],
    thanks: ['Well now. That is what we meant.', 'The bus driver will want to stop. She will not have to. But she will want to.'],
    stages: [{ need: { bamboo: 1, rope: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Build the planters' }], after: 'Flowers either side of the bench at West Beach. Ono sits there most afternoons, and there is room beside him.',
  },
  {
    id: 'goals', title: 'Two goals', kind: 'furnish', at: by('playground', 0.5, 8.4), where: 'the school', sight: 'the two pairs of shoes', who: 'aoi', tier: 0,
    notice: ['Two pairs of shoes on the ground, with a football between them.', 'Bamboo and a bundle of net would make real goals.'],
    ask: ['We have a football now. What we do not have is anything to kick it at.', 'At the moment it is two pairs of shoes, and then nobody can find their shoes. Some bamboo and some net? Kiyo cuts bamboo in the tea hills, and Nagi has nets, over in Kitaura.'],
    thanks: ['Real goals. With nets. I may have to sit down.', 'Kenta has scored eleven times already. There is nobody in the other goal, but he has asked me not to write that down.'],
    stages: [{ need: { bamboo: 1, net: 1 }, was: { lumber: 1, net: 1 }, verb: 'Put up the goals' }], after: 'Proper goals on the school field. Kenta will go in goal for anybody, if he is about.',
  },
  {
    id: 'shrinelights', title: 'Lanterns for the shrine', kind: 'fit', at: by('shrine', 3.4, 9), where: 'the shrine', sight: 'the bare posts', who: 'priest', tier: 1,
    notice: ['Eight bare posts, where lanterns used to hang.', 'Some bamboo for the frames, and a box of lamps.'],
    ask: ['There were lanterns up here once. You could see them from the boats.', 'The frames went first, and then the wiring, and then the habit. Bamboo from the tea hills and a box of lamps from Kitaura would bring all three back. There are still forty-one steps, I am afraid.'],
    thanks: ['Come back after dark, and look up from the harbour.', 'You will not need me to say anything then. It is a great relief, in my profession.', 'I have put the fortune box out as well. One a night, a hundred yen. The bad ones you leave with me.'],
    stages: [{ need: { bamboo: 1, bulbs: 1 }, was: { lumber: 1, bulbs: 1 }, verb: 'Hang the lanterns' }], after: 'Lanterns at the shrine, seen from the sea, and light enough to draw a paper fortune by.',
  },
  // ---- over the bridge ----
  {
    id: 'lamp', title: 'The big lamp', kind: 'fit', at: by('lighthouse', 0, 5), where: 'the lighthouse', sight: 'the tired light', who: 'keeper', tier: 0,
    notice: ['The light is on, just about. It would not guide a moth.', 'It wants a new box of lamps.'],
    ask: ['You will have noticed the light. Or rather, you will not have.', 'It has been fading since March. It needs new lamps, from the boatyard in Kitaura, right at the other end of the coast. They are fragile, and the cape road is not. I would be very glad of them.'],
    thanks: ['Stand here. Wait for it to come round. There.', 'Twenty miles, on a clear night. Somebody out there has just stopped worrying.', 'The door is open, if you like stairs. Go up after dark, and mind your eyes when it comes round.'],
    stages: [{ need: { bulbs: 1 }, verb: 'Carry the lamps up and fit them' }], after: 'The light at Cape Hino can be seen for twenty miles. The tower is not locked, and the stairs go all the way up.',
  },
  {
    id: 'skiff', title: 'A small boat', kind: 'repair', at: by('boatyard', -11.6, 1.6), where: 'the Kitaura boatyard', sight: 'the upturned skiff', who: 'nagi', tier: 1,
    notice: ['A little boat, upside down, with daylight coming through it.', 'Two good cedar beams and some paint, and she would float.'],
    ask: ['That skiff was the first boat I ever built. It shows.', 'I would like to put her right. Two cedar beams from Kanbe, and some paint. It would be nice to finish something for once.'],
    thanks: ['She floats! I mean, she would. She will. I am so pleased.', 'I have named her after the truck. She is in the water by the shed, and she is yours whenever you want her.', 'There are three little islands out there. When you see birds going round over the water, there are fish under them. That is all I know about fishing.'],
    stages: [{ need: { beam: 2, paint: 1 }, was: { lumber: 2, paint: 1 }, verb: 'Plank and paint the skiff' }], after: 'Nagi\'s first boat is tied up at the Kitaura boatyard, for you to take out. There are three islets, and better fish than you can reach from the shore.',
  },
  {
    id: 'upstoreroof', title: 'The Okuyama store roof', kind: 'repair', at: by('upstore', 5.8, 5.4), where: 'the Okuyama store', sight: 'the note on the roof tarpaulin', 
    notice: ['There is a note: "Roof leaks. We know. Tiles are at Iwata\'s kiln, down by the big bridge, and so is the last person who said they would bring them."', 'Two stacks would cover it.'],
    thanks: ['The note has gone. There is a new one: "Roof does not leak. Thank you, whoever you are, with the little truck."', 'And under it: "There is a dry shelf by the window now. It is yours. Fill it with whatever you have grown, caught or picked, and come back for the money."'],
    stages: [{ need: { tiles: 2 }, verb: 'Lay the tiles' }], after: 'The store in Okuyama is dry, and the shelf under the window is yours to fill. It sells while you are away.',
  },
  {
    id: 'stationseats', title: 'Shade at the station', kind: 'furnish', at: by('station', -7, 6.4), where: 'Nogawa roadside station', sight: 'the note on the forecourt',
    notice: ['There is a note: "Seats and shade wanted. We have the ice cream. We do not have the seats."', 'Two bundles of timber and some paint.'],
    thanks: ['Somebody has already sat down. They have ice cream, and they are not getting up.'],
    stages: [{ need: { lumber: 2, paint: 1 }, verb: 'Build the seats' }], after: 'Tables and parasols at the roadside station, for sitting at with an ice cream.',
  },
  {
    id: 'foxgate', title: 'The fox shrine gates', kind: 'repair', at: by('foxshrine', 3.2, 5.6), where: 'the fox shrine on the pass', sight: 'the faded gates',
    notice: ['The gates have gone the colour of old tea, and one has lost its top.', 'A beam of cedar and some red paint. Nobody has asked. It just seems wrong to drive past.'],
    thanks: ['There is a rice cake on the step that was not there before. Nobody is about.'],
    stages: [{ need: { beam: 1, paint: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Mend and paint the gates' }], after: 'The gates on the pass are red again. There is a flat stone beside them, and something small has been keeping it clean.',
  },
  {
    id: 'passrail', title: 'The rail at the viewpoint', kind: 'repair', at: by('passview', 5.6, -1), where: 'the viewpoint on the pass', sight: 'the rope across the gap',
    notice: ['A piece of rope, where some railing used to be. It is a long way down.', 'One good cedar beam would close it, and Kanbe\'s mill is not far.'],
    thanks: ['You can lean on it now, and look. It is the best place on the whole road to lean on something.'],
    stages: [{ need: { beam: 1 }, was: { lumber: 1 }, verb: 'Mend the rail' }], after: 'A new rail at the viewpoint on the pass, to lean on and look out over the valley.',
  },
  {
    id: 'beachhut', title: 'The beach hut', kind: 'repair', at: by('beachstop', -4.6, 3.4), where: 'the beach on the cape road', sight: 'the note on the old hut',
    notice: ['A note on a hut with no roof: "Shaved ice, every summer since 1968." Someone has crossed out "every".', 'Two bundles of timber and some paint.'],
    thanks: ['By the afternoon there was a flag out: 氷. Ice.', 'Natsue opens at half past nine, every day of the summer. There is a bench round the back, facing the sea.'],
    stages: [{ need: { lumber: 2, paint: 1 }, verb: 'Put the hut back together' }], after: 'Natsue sells shaved ice at Hino Beach every summer day, and buys the ice from the ice house.',
  },
  {
    id: 'grocer', title: 'The empty greengrocer', kind: 'repair', at: by('grocer', 0, 5.6), where: 'the shopping street in Hamasaki', sight: 'the note on the shutter',
    notice: ['A shutter, and a note: "Closed. I would open again tomorrow, if there were shelves, and light, and anything to sell."', 'Shelves and light can be arranged. Two bundles of timber, some paint and a box of lamps. The rest grows.'],
    thanks: ['The shutter went up at four o\'clock. She cried, and then she charged somebody for a cabbage.', 'She will take vegetables from you, whenever you have them, and she pays better than the market.'],
    stages: [{ need: { lumber: 2, paint: 1, bulbs: 1 }, verb: 'Fit out the shop' }], after: 'The greengrocer in Hamasaki is open, and buying.',
  },
  // ---- Things a whole place takes on together, a bit at a time ----
  {
    id: 'coastboat', title: 'The coast boat', kind: 'project', at: { x: -1160.2, z: -1233 }, where: 'the slip at Kitaura', sight: 'the old boat', who: 'nagi', tier: 0, since: 'north', seen: 520, all: ['nagi', 'genzo', 'keeper', 'haru', 'riku', 'umeda', 'sachiko'],
    notice: ['A boat under a sheet, long enough for one small truck and not much else. SHIOMI-MARU, it says, where the paint is still holding on.', 'She used to go round the coast: Minato, Kitaura, the cape, and home again. The big ferry finished her, and then the bridge finished the ferry.', 'It would take cedar, an engine, timber, paint, and rather a lot of money. A bit at a time, though.'],
    ask: ['You keep looking at the boat under the sheet. Everyone does. My mother built her. The coast boat: Minato, here, the cape. One truck at a time.', 'Your grandfather put his truck on her every week. He said the bridge was for people in a hurry.', 'I can do the work. I cannot do the money. But if you were saving up for something, I would sooner it was her.'],
    thanks: ['She floats! She actually floats. I have been saying she would for eleven years, and I did not believe a word of it.', 'Drive aboard and ring the bell. She will take you to Minato, or round to Cape Hino. There is a bell post at every landing if she is somewhere else.', 'Genzo\'s cousin has the wheel. He has been waiting since 1998 for somebody to ask.'],
    stages: [
      { need: { beam: 3 }, was: { lumber: 3 }, cost: 4000, verb: 'Mend the hull', says: 'Sound! Every plank. You can take the sheet home, it was your grandfather\'s. Now she wants an engine. The building yard in Hamasaki can get one. It is heavy, so drive like it.' },
      { need: { diesel: 1 }, cost: 5000, verb: 'Lower the engine in', says: 'Listen to that. No, it is not running. I just like to stand near it. Decks next, and a wheelhouse. Plain timber will do for that.' },
      { need: { lumber: 3 }, cost: 7000, verb: 'Lay the deck', says: 'You could park on that. You are GOING to park on that. Paint now, and glass, and lamps.' },
      { need: { paint: 2, bulbs: 1 }, cost: 8000, verb: 'Paint her and light her', says: 'I had forgotten she was that blue. Last thing: the landings. Somewhere to tie up at Minato, and here, and in the cove under the cape.' },
      { need: { lumber: 2 }, cost: 10000, verb: 'Build the landings and launch her' },
    ], after: 'The coast boat is running again: Minato, Kitaura and Cape Hino.',
  },
  {
    id: 'seagarden', title: 'A garden by the harbour', kind: 'project', at: { x: -4, z: 137 }, where: 'the empty ground by the harbour', sight: 'the pegs and string', who: 'riku', tier: 1, all: ['riku', 'haru', 'genzo', 'mika', 'sachiko', 'umeda'],
    notice: ['Pegs, string, and a drawing of a garden in felt-tip. Somebody has a plan.', 'It would want three loads: timber for the beds, then benches and paint, then lights.'],
    ask: ['The ferry queue used to stand on that bit of ground past the hall. Forty years of people standing on it. Now there is nobody to stand there.', 'We voted. It is going to be a garden. Everyone will plant. Nobody can carry timber, except you.'],
    thanks: ['Look at it. LOOK at it.', 'They used to stand there waiting to leave. Now they sit there. I am going to need a minute.'],
    stages: [
      { need: { lumber: 2 }, verb: 'Build the beds', says: 'Four beds, and Haru has already planted one of them. She did not wait. Benches next, and paint.' },
      { need: { lumber: 1, paint: 1 }, verb: 'Build the benches and the arch', says: 'It has an arch! People keep walking through it for no reason. All it wants now is light.' },
      { need: { bulbs: 1 }, verb: 'Hang the lights' },
    ], after: 'A garden by the harbour, with lights in the evening, and somebody on the benches most nights.',
  },
  {
    id: 'landslip', title: 'The landslip on the bay road', kind: 'project', at: { x: 553.6, z: -1360.7 }, where: 'the bay road, past the hot spring', sight: 'the landslip', who: 'setsu', tier: 0, seen: 420, all: ['setsu', 'tomoe', 'umeda', 'kiyo'],
    notice: ['Half the hillside came down in the rain, and most of it is still in the road.', 'Shore up the bank with cedar, clear what is left, then a rail and lamps. Three loads, and the valley and the town are neighbours again.'],
    ask: ['My guests from the valley drive all the way round by the big bridge. Eleven years I have been on a through road, and since the rains I have been on a dead end.', 'It came down just past the last bend, going up. The county sent a man to look at it. He looked at it. If somebody brought cedar beams down from Kanbe, the farmers would dig.'],
    thanks: ['A car came past this morning. From the left! I waved. They must have thought I was mad.', 'It is a road again. Thank you. The bath is yours whenever you like it.'],
    stages: [
      { need: { beam: 2 }, was: { lumber: 2 }, verb: 'Shore up the bank', says: 'That will hold it. The farmers have dug one side out. Two bundles of timber for the wall, and the rest can go.' },
      { need: { lumber: 2 }, verb: 'Build the wall and clear the road', says: 'It is open! The bay road is open, all the way from Nogawa to Hamasaki. It could do with a rail and a lamp or two before somebody finds the edge.' },
      { need: { paint: 1, bulbs: 1 }, verb: 'Fit the rail and the lamps' },
    ], after: 'The bay road runs all the way through, from Nogawa to Hamasaki, and the bath at the hot spring inn is yours whenever you like.',
  },
  {
    id: 'paddylights', title: 'Lanterns through the paddies', kind: 'project', at: { x: -29.6, z: -1321.4 }, where: 'the paddy road at Nogawa', sight: 'the bare posts', who: 'tomoe', tier: 1, seen: 480, all: ['tomoe', 'kiyo', 'haru', 'hoshino', 'aoi'],
    notice: ['There used to be lanterns along here, all the way round the paddies. You can see where the posts stood.', 'Bamboo for posts, then rope and paint, then lamps. Three loads.'],
    ask: ['When I was small there were lanterns all round the paddies at Nogawa. You could see them in the water. Twice as many lanterns as there were lanterns.', 'My cousins still farm there, and they would put them back up tomorrow if anyone brought the posts.'],
    thanks: ['Drive it at night. Slowly, with the window down.', 'I had forgotten how they look in the water. I thought I had made it up.', 'My cousins put a bench by the road. In early summer, sit there and do nothing. They come to you.'],
    stages: [
      { need: { bamboo: 2 }, was: { lumber: 2 }, verb: 'Set the posts', says: 'Posts all the way round. The herons are using them already. Paint, and rope to hang them from, and there can be lanterns.' },
      { need: { rope: 1, paint: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Make the lanterns', says: 'Forty-one paper lanterns, and every child in the valley painted one. Two of them are dogs. Now they need lamps in them.' },
      { need: { bulbs: 1 }, verb: 'Light them' },
    ], after: 'Lanterns all round the paddies, and again in the water. There is a bench, for the fireflies.',
  },
];
export const fixOf = (id: string) => FIXES.find((f) => f.id === id)!;
