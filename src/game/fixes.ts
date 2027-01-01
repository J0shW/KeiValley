import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import { by, inGarden } from '../world/layout';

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
    notice: ['There\'s a sunny terrace here, and nowhere to sit.', 'Some timber and a pot of paint would make two tables.'],
    ask: ['Can I ask you something? I\'ve got all this space outside, and people drink their coffee standing up.', 'If you could bring some timber and a pot of paint, I\'ll help you build the tables. Then they might stay and talk!'],
    thanks: ['Oh, it\'s lovely! Look, somebody\'s sat down already.', 'Come and sit. I\'m getting you a coffee, and you\'re not allowed to drink it in the truck.'],
    stages: [{ need: { lumber: 1, paint: 1 }, verb: 'Build the tables' }], after: 'Two tables on the café terrace. Sachiko brings coffee until six.',
  },
  {
    id: 'hallroof', title: 'The hall roof', kind: 'repair', at: by('hall', 6.2, 2.4), where: 'the community hall', sight: 'the tarpaulin on the roof', who: 'riku', tier: 0,
    notice: ['The roof\'s been leaking under this tarpaulin.', 'It needs two stacks of tiles.'],
    ask: ['It\'s the hall roof. It\'s been under a tarpaulin since the typhoon, two years ago. I\'ve got a bucket in every room.', 'It needs two stacks of tiles. Mrs. Iwata makes them, at the kiln in the earth yard, just over the bridge. The hall fund will pay you back, with a bit extra. I\'ve done the form already.'],
    thanks: ['It\'s dry! I\'ve put the buckets away!', 'And I found the old projector up there. It works! I\'m going to start a film night.'],
    stages: [{ need: { tiles: 2 }, verb: 'Lay the tiles' }], after: 'The hall roof is mended. Riku shows a film every third day, from seven.',
  },
  {
    id: 'quaylight', title: 'Lights on the quay', kind: 'fit', at: { x: 59.5, z: 135.6 }, where: 'the quay', sight: 'the dark lamps', who: 'genzo', tier: 0,
    notice: ['There\'s a row of lamp posts along the front, and none of them work.', 'One box of lamps would do them all.'],
    ask: ['Those lamps have been out for three winters. I\'ve gone off the edge twice, tying up in the dark.', 'One box of lamps would do it. Nagi\'s got them, over in Kitaura. Bring me one if you\'re going that way.'],
    thanks: ['That\'s better. I can see what I\'m doing.', 'Squid come to a light. Bring your rod down after dark and stand at the edge.'],
    stages: [{ need: { bulbs: 1 }, verb: 'Change the lamps' }], after: 'The quay is lit after dark, and squid come in under the lamps.',
  },
  {
    id: 'farmfence', title: 'Tomoe\'s fence', kind: 'repair', at: by('farm', 1, 13.6), where: "Tomoe's farm", sight: 'the broken fence', who: 'tomoe', tier: 1,
    notice: ['Half this fence has been knocked flat. There are hoof prints.', 'Two bundles of bamboo would mend it.'],
    ask: ['That boar\'s been through my fence again. I mended it with timber last time, and he went straight through it.', 'Bamboo\'s better, because it bends. Two bundles. Kiyo cuts it, up in the tea hills. Can you get me some before he comes back?'],
    thanks: ['That\'s a good fence. Now I can get on with something else.', 'He\'ll be back to try it. If you see him, make a lot of noise.'],
    stages: [{ need: { bamboo: 2 }, was: { lumber: 2 }, verb: 'Mend the fence' }], after: 'A new bamboo fence at the farm. The boar still comes to look at it, some nights after seven.',
  },
  {
    id: 'busstop', title: 'The West Beach stop', kind: 'furnish', at: { x: -202.6, z: 19.2 }, where: 'the West Beach bus stop', sight: 'the empty flower boxes', who: 'ono', tier: 1,
    notice: ['The bench is fine, but the flower boxes have rotted.', 'Some bamboo would make new ones, with rope to tie them.'],
    ask: ['Isamu and I always meant to put flowers either side of this bench. We never got round to it.', 'It\'d take some bamboo, and some rope to tie it. Kiyo\'s got bamboo, and Nagi\'s got rope. There\'s no hurry. It\'s waited this long.'],
    thanks: ['That\'s just how we planned it. I\'ll write and tell him.', 'Sit down for a minute, before you go. You\'ve earned the good end.'],
    stages: [{ need: { bamboo: 1, rope: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Build the planters' }], after: 'Flowers either side of the bench at West Beach. Ono sits there most afternoons, and there\'s room beside him.',
  },
  {
    id: 'goals', title: 'Two goals', kind: 'furnish', at: by('playground', 0.5, 8.4), where: 'the school', sight: 'the two pairs of shoes', who: 'aoi', tier: 0,
    notice: ['Two pairs of shoes on the ground, with a football between them.', 'Bamboo and a bundle of net would make real goals.'],
    ask: ['We\'ve got a football now, but no goals. They use their shoes, and then I spend the end of lunch finding shoes.', 'Could you bring some bamboo and a net? Kiyo cuts bamboo in the tea hills, and Nagi makes nets, over in Kitaura.'],
    thanks: ['Real goals! Oh, look at them. They\'ve all run out without their coats.', 'Kenta says he\'s going to be the goalkeeper. Have a go, if you\'ve got time. He\'d love it.'],
    stages: [{ need: { bamboo: 1, net: 1 }, was: { lumber: 1, net: 1 }, verb: 'Put up the goals' }], after: 'Proper goals on the school field. Kenta will go in goal for you, if he\'s about.',
  },
  {
    id: 'shrinelights', title: 'Lanterns for the shrine', kind: 'fit', at: by('shrine', 3.4, 9), where: 'the shrine', sight: 'the bare posts', who: 'priest', tier: 1,
    notice: ['Six bare posts, where lanterns used to hang.', 'It needs bamboo for the frames, and a box of lamps.'],
    ask: ['There used to be lanterns up here. The fishermen steered by them. I looked it up, and we stopped lighting them to save money.', 'I\'ve put a little aside. Bamboo from the tea hills and a box of lamps from Kitaura would be enough. I\'m afraid you\'d have to carry them up the steps.'],
    thanks: ['Come down to the harbour with me tonight, and look back up. I want to see it from there.', 'I\'ve put the paper fortunes out again, too, now there\'s light to read them by. It\'s a hundred yen, one a night. If you get a bad one, tie it to the rack and leave it here.'],
    stages: [{ need: { bamboo: 1, bulbs: 1 }, was: { lumber: 1, bulbs: 1 }, verb: 'Hang the lanterns' }], after: 'The shrine lanterns are lit, and you can see them from the sea. You can draw a paper fortune there after dark.',
  },
  // ---- over the bridge ----
  {
    id: 'lamp', title: 'The big lamp', kind: 'fit', at: by('lighthouse', 0, 5), where: 'the lighthouse', sight: 'the tired light', who: 'keeper', tier: 0,
    notice: ['The light\'s on, but it\'s very dim.', 'It needs a new box of lamps.'],
    ask: ['You may have noticed that the light is weaker than it should be. It has been fading since March. I\'ve written to them four times.', 'It needs new lamps, from the boatyard in Kitaura. That\'s the other end of the coast, I\'m afraid, and they break easily. I would be very grateful.'],
    thanks: ['Stand here with me. It takes twelve seconds to come round. There.', 'That\'s twenty miles again. Somebody out there will have noticed.', 'I leave the door open. Do go up after dark. Hold the rail, and don\'t look straight at it.'],
    stages: [{ need: { bulbs: 1 }, verb: 'Carry the lamps up and fit them' }], after: 'The light at Cape Hino can be seen for twenty miles. The tower\'s open, and you can climb to the top.',
  },
  {
    id: 'skiff', title: 'A small boat', kind: 'repair', at: by('boatyard', -11.6, 1.6), where: 'the Kitaura boatyard', sight: 'the upturned skiff', who: 'nagi', tier: 1,
    notice: ['A small boat, upside down. You can see daylight through the planks.', 'Two cedar beams and some paint would make her sound.'],
    ask: ['That\'s the first boat I built. I was fourteen. The planks are all wrong.', 'I know how to do it properly now. If you brought two cedar beams from Kanbe, and some paint, I could put her right.'],
    thanks: ['She\'s dry inside. I sat in her for an hour to check.', 'You should have her. I\'ve already got a boat. Well, nearly. She\'s by the shed.', 'There are three little islands out there. If you see birds circling, there are fish underneath. Genzo told me that.'],
    stages: [{ need: { beam: 2, paint: 1 }, was: { lumber: 2, paint: 1 }, verb: 'Plank and paint the skiff' }], after: 'Nagi\'s first boat is yours to take out, from the Kitaura boatyard. There are three small islands, and better fish than you can reach from the shore.',
  },
  {
    id: 'upstoreroof', title: 'The Okuyama store roof', kind: 'repair', at: by('upstore', 5.8, 5.4), where: 'the Okuyama store', sight: 'the note on the roof tarpaulin', 
    notice: ['There\'s a note: "Roof leaks. Two stacks of tiles needed. They\'re at Iwata\'s kiln, by the big bridge. I can\'t leave the shop. Okuyama"'],
    thanks: ['There\'s a new note: "Thank you for the roof. The shop is dry for the first time since spring."', '"There\'s an empty shelf by the window. Please use it. Leave anything you\'ve grown, caught or picked, and I\'ll sell it for you. Okuyama"'],
    stages: [{ need: { tiles: 2 }, verb: 'Lay the tiles' }], after: 'The store in Okuyama has a new roof, and a shelf by the window for you. It sells while you\'re away.',
  },
  {
    id: 'stationseats', title: 'Shade at the station', kind: 'furnish', at: by('station', -7, 6.4), where: 'Nogawa roadside station', sight: 'the note on the forecourt',
    notice: ['There\'s a note: "We\'d like some seats and shade out here, so people can eat their ice cream. Two bundles of timber and some paint would do it. Ogawa"'],
    thanks: ['There\'s a family sitting down already. Mrs. Ogawa waved from the window.'],
    stages: [{ need: { lumber: 2, paint: 1 }, verb: 'Build the seats' }], after: 'Tables and parasols at the roadside station, for sitting down with an ice cream.',
  },
  {
    id: 'foxgate', title: 'The fox shrine gates', kind: 'repair', at: by('foxshrine', 3.2, 5.6), where: 'the fox shrine on the pass', sight: 'the faded gates',
    notice: ['The gates have lost their colour, and one has lost its top beam.', 'A cedar beam and some red paint would put them right. Nobody looks after this place.'],
    thanks: ['There\'s a rice cake on the step. It wasn\'t there before, and there\'s nobody about.'],
    stages: [{ need: { beam: 1, paint: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Mend and paint the gates' }], after: 'The gates on the pass are red again. Something has been keeping the flat stone beside them clean.',
  },
  {
    id: 'passrail', title: 'The rail at the viewpoint', kind: 'repair', at: by('passview', 5.6, -1), where: 'the viewpoint on the pass', sight: 'the rope across the gap',
    notice: ['There\'s only a rope where the railing used to be, and it\'s a long way down.', 'One cedar beam would mend it. Kanbe\'s mill is close.'],
    thanks: ['It\'s safe to lean on now. You can see the whole valley from here.'],
    stages: [{ need: { beam: 1 }, was: { lumber: 1 }, verb: 'Mend the rail' }], after: 'A new rail at the viewpoint on the pass.',
  },
  {
    id: 'beachhut', title: 'The beach hut', kind: 'repair', at: by('beachstop', -4.6, 3.4), where: 'the beach on the cape road', sight: 'the note on the old hut',
    notice: ['There\'s a note on the hut: "Shaved ice, every summer since 1968. Closed until I can mend the roof. Natsue"', 'Two bundles of timber and some paint would do it.'],
    thanks: ['By the afternoon there\'s a flag up that says 氷, for ice.', 'Natsue opens at half past nine every day in summer. There\'s a bench round the back, facing the sea.'],
    stages: [{ need: { lumber: 2, paint: 1 }, verb: 'Put the hut back together' }], after: 'Natsue sells shaved ice at Hino Beach every summer day. Her ice comes from the ice house.',
  },
  {
    id: 'grocer', title: 'The empty greengrocer', kind: 'repair', at: by('grocer', 0, 5.6), where: 'the shopping street in Hamasaki', sight: 'the note on the shutter',
    notice: ['There\'s a note on the shutter: "Closed. I\'d like to open again, but I need shelves, lights and somebody to buy vegetables from."', 'Two bundles of timber, some paint and a box of lamps would fit out the shop.'],
    thanks: ['She had the shutter up by four o\'clock, and her first customer by five past.', 'She\'ll buy your vegetables whenever you have some, and she pays more than the market does.'],
    stages: [{ need: { lumber: 2, paint: 1, bulbs: 1 }, verb: 'Fit out the shop' }], after: 'The greengrocer in Hamasaki is open, and buying vegetables.',
  },
  // ---- Things a whole place takes on together, a bit at a time ----
  {
    id: 'coastboat', title: 'The coast boat', kind: 'project', at: { x: -1160.2, z: -1233 }, where: 'the slip at Kitaura', sight: 'the old boat', who: 'nagi', tier: 0, since: 'north', seen: 520, all: ['nagi', 'genzo', 'keeper', 'haru', 'riku', 'umeda', 'sachiko'],
    notice: ['There\'s a boat under this sheet, just big enough for one small truck. The name on her is SHIOMI-MARU.', 'She used to go round the coast, from Minato to Kitaura, then the cape, and home again. She stopped when the big ferry started.', 'She needs cedar, an engine, timber, paint and a lot of money. It could be done a bit at a time.'],
    ask: ['You\'re looking at the boat. Under the sheet. My mother built her. She was the coast boat. Minato, here, the cape. She took one truck.', 'It was always your grandfather\'s. Every week.', 'I can do the work. I can\'t pay for it. If you ever had the money... You don\'t have to. I just thought I\'d say.'],
    thanks: ['She\'s floating. She\'s level. I checked it three times.', 'Drive aboard and ring the bell. She goes to Minato and Cape Hino. If she\'s not here, there\'s a bell post at every landing, and she\'ll come.', 'Genzo\'s cousin is going to steer. He used to do it, before. He didn\'t even ask what we\'d pay him.'],
    stages: [
      { need: { beam: 3 }, was: { lumber: 3 }, cost: 4000, verb: 'Mend the hull', says: 'The hull\'s sound. I went over every plank. That\'s your grandfather\'s sheet, by the way. You can have it back. She needs an engine next. The building yard in Hamasaki can get one. It\'s heavy, so go slowly.' },
      { need: { diesel: 1 }, cost: 5000, verb: 'Lower the engine in', says: 'It fits! I measured it five times, but still. The deck\'s next, and a wheelhouse. Ordinary timber\'s fine for that.' },
      { need: { lumber: 3 }, cost: 7000, verb: 'Lay the deck', says: 'That\'ll hold a truck. I jumped on it. Now she needs paint, and glass, and lamps.' },
      { need: { paint: 2, bulbs: 1 }, cost: 8000, verb: 'Paint her and light her', says: 'That\'s the right blue. I found an old tin and matched it. The landings are last. We need somewhere to tie up here, at Minato, and in the cove under the cape.' },
      { need: { lumber: 2 }, cost: 10000, verb: 'Build the landings and launch her' },
    ], after: 'The coast boat is running again, between Minato, Kitaura and Cape Hino.',
  },
  {
    id: 'seagarden', title: 'A garden by the harbour', kind: 'project', at: inGarden(10.2, 0), where: 'the empty ground by the harbour', sight: 'the pegs and string', who: 'riku', tier: 1, all: ['riku', 'haru', 'genzo', 'mika', 'sachiko', 'umeda'],
    notice: ['Somebody\'s marked out a garden here with pegs and string. There\'s a drawing, in felt-tip.', 'It needs three loads. Timber for the beds, then benches and paint, then lights.'],
    ask: ['You know that empty ground past the hall? It\'s where the ferry queue used to stand. Nobody goes there now, and it\'s a bit sad.', 'We had a vote, and we want to make it a garden. Everybody\'s going to plant something. We just can\'t move the timber. Could you?'],
    thanks: ['It\'s finished! It looks just like the drawing!', 'My mum used to wave people off from there. Last night she sat on the bench until it got dark. Thank you.'],
    stages: [
      { need: { lumber: 2 }, verb: 'Build the beds', says: 'The beds are in! Haru\'s planted one already. I\'d made a rota. The benches are next, and some paint.' },
      { need: { lumber: 1, paint: 1 }, verb: 'Build the benches and the arch', says: 'There\'s an arch! It wasn\'t on the plan, but everybody likes it. Now it only needs lights.' },
      { need: { bulbs: 1 }, verb: 'Hang the lights' },
    ], after: 'A garden by the harbour, with lights in the evening. There\'s usually somebody on the benches.',
  },
  {
    id: 'landslip', title: 'The landslip on the bay road', kind: 'project', at: { x: 553.6, z: -1360.7 }, where: 'the bay road, past the hot spring', sight: 'the landslip', who: 'setsu', tier: 0, seen: 420, all: ['setsu', 'tomoe', 'umeda', 'kiyo'],
    notice: ['Half the hillside has come down across the road.', 'The bank needs cedar beams to hold it. Then timber to clear the road, and a rail and lamps to finish. That\'s three loads.'],
    ask: ['We\'ve had almost nobody from the valley since the hill came down. They\'d have to go all the way round by the big bridge, and I can\'t blame them for not coming.', 'It\'s just past the last bend, going up. The county sent somebody to look, and we haven\'t heard since. The farmers say they\'ll dig, if somebody can bring cedar beams from Kanbe to hold the bank.'],
    thanks: ['A car came through from Nogawa this morning. They were only passing, but they stopped for lunch.', 'I can\'t thank you enough. Please use the bath whenever you like. You\'ll never pay for it here.'],
    stages: [
      { need: { beam: 2 }, was: { lumber: 2 }, verb: 'Shore up the bank', says: 'That should hold it. The farmers have cleared one side already. We need two bundles of timber for the wall, and then they can move the rest.' },
      { need: { lumber: 2 }, verb: 'Build the wall and clear the road', says: 'The road\'s open, all the way from Nogawa to Hamasaki! I\'d feel better if it had a rail, though, and a lamp or two. It\'s a sharp bend in the dark.' },
      { need: { paint: 1, bulbs: 1 }, verb: 'Fit the rail and the lamps' },
    ], after: 'The bay road is open from Nogawa to Hamasaki, and you can use the bath at the inn whenever you like.',
  },
  {
    id: 'paddylights', title: 'Lanterns through the paddies', kind: 'project', at: { x: -29.6, z: -1321.4 }, where: 'the paddy road at Nogawa', sight: 'the bare posts', who: 'tomoe', tier: 1, seen: 480, all: ['tomoe', 'kiyo', 'haru', 'hoshino', 'aoi'],
    notice: ['There used to be lanterns all round these paddies. You can see where the posts stood.', 'It needs bamboo for posts, then rope and paint, then lamps. That\'s three loads.'],
    ask: ['When I was small, there were lanterns all the way round the paddies at Nogawa. My cousins still farm there. They took them down one winter and never put them back.', 'They say they\'d do it tomorrow if somebody brought the posts. I told them I\'d find somebody. That\'s you.'],
    thanks: ['Drive round it at night, with the window down. Go slowly for once.', 'I went over to see it. I stood there for an hour, and I didn\'t do a single job.', 'My cousins have put a bench by the road. Sit there after dark in early summer, and you\'ll see fireflies.'],
    stages: [
      { need: { bamboo: 2 }, was: { lumber: 2 }, verb: 'Set the posts', says: 'The posts are in. I checked they were straight, and two weren\'t, and now they are. Rope and paint next, for the lanterns.' },
      { need: { rope: 1, paint: 1 }, was: { lumber: 1, paint: 1 }, verb: 'Make the lanterns', says: 'The valley children have painted a lantern each. Forty-one of them. Now get me some lamps to put in them.' },
      { need: { bulbs: 1 }, verb: 'Light them' },
    ], after: 'Lanterns all round the paddies at Nogawa. There\'s a bench by the road, for watching the fireflies.',
  },
];
export const fixOf = (id: string) => FIXES.find((f) => f.id === id)!;
