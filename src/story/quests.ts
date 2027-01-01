import { near } from '../world/layout';
import type { CargoKind } from '../cargo/CrateModels';
import type { PlaceId } from '../game/places';
import type { VillagerId } from '../people/cast';
import { STAMPS } from '../game/stamps';

/** Things you can be asked to do that aren't carrying or talking. Counted over the whole game. */
export type Deed = 'accept' | 'deliver' | 'plant' | 'water' | 'sleep' | 'catch' | 'boat' | 'cross' | 'meet' | 'home' | 'stamp';

export type Step =
  /** Goods appear at `from` when the step begins, and are done once set down at `to` and `who` has been told. */
  | { kind: 'carry'; need: Partial<Record<CargoKind, number>>; from: PlaceId | [number, number]; to: PlaceId; /** Nobody, if setting it down is all there is to it: then `says` is what whoever is there says. */ who?: VillagerId; says: string[]; remind: string }
  | { kind: 'talk'; who: VillagerId; says: string[]; task: string }
  | { kind: 'do'; deed: Deed; n: number; task: string; at?: [number, number] }
  | { kind: 'go'; to: PlaceId; r: number; task: string; whale?: boolean };

export interface Quest {
  id: string;
  chapter: number;
  /** Worth doing, but the story doesn't wait for it. */
  side?: boolean;
  title: string;
  from: VillagerId;
  /** Quests that must be finished first. */
  after: string[];
  offer: string[];
  steps: Step[];
  /** Written in the ledger once it's done. */
  entry: string;
}

export interface Chapter { jp: string; title: string; opening: string[]; /** Written by hand, by somebody else. */ letter?: boolean }

/** The story, as data. Adding a quest means adding an entry; the engine needs nothing else. */
export const CHAPTERS: Chapter[] = [
  { jp: '一台の軽トラ', title: 'The Only Truck', letter: true, opening: ['Dear you,', 'By now I am on Shikoku with a stick and a silly hat. Eighty-eight temples, on foot. The doctor said no more driving. He did not say anything about walking.', 'Look after the house, and the truck. It is the only one in the village, so it was never entirely mine. It will not be entirely yours either. You will see what I mean by about lunchtime.', 'I know it is a long way from the city. That is rather the idea. Haru next door will show you how things work. Let her.', 'Back when I am back. Grandpa Isamu'] },
  { jp: '最後の頁', title: 'The Last Page', opening: ['Your grandfather wrote down every delivery he ever made. Thirty-one years, in pencil.', 'Each line has a tick beside it, except on the last page.', 'Five lines. No ticks.'] },
  { jp: '峠の向こう', title: 'Over the Pass', opening: ['Riku has read the notice from the county twice, hoping he had misread it.', 'The new bridge opened in April, and the ferry stopped the same evening. Now they are counting what crosses. If the village sends too little, it loses its post office and its school in October.', 'There is a whole coast over there, and the tea hills behind us, and nobody has driven to any of it since your grandfather did.'] },
  { jp: '六年ぶりの夏祭り', title: 'Six Summers', opening: ['Tea has gone over the hill. Planks have come down it. The school has a telescope.', 'People have started making plans again.', 'Father Asahi has gone to look for the lanterns.'] },
  { jp: '海の道', title: 'The Way by Sea', letter: true, opening: ['Dear you,', 'So you found the ledger. I left it where Daigo would hear it.', 'I could have finished that last page. I had the time. But I thought, if I leave five things undone, somebody from the city will have to go and knock on five doors. That is all the job ever was. The rice was only an excuse.', 'I am nearly out of temples. I do not want the truck back. I want a lift from the harbour, and somebody to complain to about the driving.', 'I know, I know, there is a bridge. I did not walk round Shikoku to come home by bridge. Ask Genzo about the boat.', 'Grandpa Isamu'] },
];

const [site, x, z] = STAMPS[0].at, STATION_STAMP: Parameters<typeof near> = [site, x, z];
export const QUESTS: Quest[] = [
  // ---- 1. The Only Truck ----
  {
    id: 'mikan', chapter: 0, title: 'Mikan for the café', from: 'haru', after: [],
    offer: ['You made it! I\'m Haru, from next door. Your grandfather asked me to keep an eye on you while he\'s away.', 'The house is yours until he\'s back, and so is the truck. It\'s the only one left in the village, so people will be glad to see it moving again.', 'Could you take two crates of mikan to Sachiko at the café? They\'re beside the truck. Turn right out of the drive and look for the red parasol.'],
    steps: [{
      kind: 'carry', need: { mikan: 2 }, from: near('home', 4, 2), to: 'cafe', who: 'sachiko', remind: 'Two crates of mikan, next to your truck. The café is just along the road, on the right.',
      says: ['Haru\'s mikan! And the truck! I heard it start up, and I came straight outside. You must be Isamu\'s grandson. I\'m Sachiko.', 'It\'s been parked all winter. We\'ve been carrying our shopping home on bicycles.', 'Go and see Riku, at the community hall next door. He keeps the delivery board, and there are a lot of people waiting.'],
    }],
    entry: 'Two crates of mikan to the café. My first delivery.',
  },
  {
    id: 'board', chapter: 0, title: 'The delivery board', from: 'riku', after: ['mikan'],
    offer: ['Does it run? Really? Oh, that\'s brilliant. I\'m Riku. I look after the hall, and the board outside it.', 'There are forty-one of us left in Minato. I paint the number on the sign. People leave because they can\'t get things here, or get things out.', 'I think a truck could change that. If we can bring the village back to life, some of them might come home. I\'ve made a list. Deliveries are first.', 'People pin up whatever they need moving. Pick any job you like. You get paid when it\'s delivered, and there are new ones every morning.', 'You don\'t have to report back to me. Haru asked for you, though, when you\'re home again. It\'s about the vegetable beds.'],
    steps: [
      { kind: 'do', deed: 'accept', n: 1, task: 'Take a job from the board', at: near('hall', -2.91, 6.253) },
      { kind: 'do', deed: 'deliver', n: 1, task: 'Finish any job from the board' },
    ],
    entry: 'First job off the board. Riku wrote it down in his folder.',
  },
  {
    id: 'garden', chapter: 0, title: 'Three small beds', from: 'haru', after: ['board'],
    offer: ['There you are. See those beds beside your house? Isamu grows vegetables there, and Sachiko cooks half of them.', 'I\'ve put some seeds in your bag. Plant three, water them, and then get some sleep. They\'ll have come on by the morning.', 'Once you\'ve got six of something ripe, you can box it up and sell it. That\'ll take a few days.'],
    steps: [
      { kind: 'do', deed: 'plant', n: 3, task: 'Plant three seeds in the beds by your house', at: near('haru', -10.4, 2) },
      { kind: 'do', deed: 'water', n: 3, task: 'Water them', at: near('haru', -10.4, 2) },
      { kind: 'do', deed: 'sleep', n: 1, task: 'Go home and sleep', at: near('home', -0.5, 1.2) },
      { kind: 'talk', who: 'haru', task: 'Say good morning to Haru', says: ['Did you sleep? The stairs creak at night. It\'s only the wood, so don\'t let it worry you.', 'And look, they\'re growing. You\'ve got his touch. I\'ll tell him when he rings.', 'Genzo\'s down at the harbour, and he says he\'ll teach you to fish. He sounds cross, but it was his idea.'] },
    ],
    entry: 'Planted three beds. Haru watched from her window to see I did it right.',
  },
  {
    id: 'stamps', chapter: 0, side: true, title: 'The other book', from: 'haru', after: ['garden'],
    offer: ['Isamu rang last night. He gets his book stamped at every temple, and he read me the whole list.', 'It reminded me of his other book. It\'s in the glovebox. Every place on this coast has its own stamp, and you have to stop and get out to collect it.', 'He did the six on the island. There are twelve more over the water. He drove past them for thirty-one years, because he always had something to deliver.', 'Nogawa\'s the nearest, over the bridge and up the first valley. I\'ve put two crates of mikan by the truck for them, so you won\'t go empty. Would you start his book again?'],
    steps: [
      { kind: 'carry', need: { mikan: 2 }, from: near('home', 4, 2), to: 'station', remind: 'Two crates of mikan, beside your truck. North over the big bridge, then left up the valley to Nogawa.', says: ['Mikan, from the island! Nobody\'s brought us those since Isamu stopped.', 'I must have asked him in for tea a hundred times. He\'d say, "Can\'t stop, Ogawa."', 'Is that his book? The stamp\'s under the little roof out front. Take as long as you like.'] },
      { kind: 'do', deed: 'stamp', n: 1, task: 'Stamp the book at Nogawa roadside station', at: near(...STATION_STAMP) },
    ],
    entry: 'Two crates of mikan to Nogawa. I stopped, and stamped the book.',
  },
  {
    id: 'line', chapter: 0, title: 'A line in the water', from: 'genzo', after: ['garden'],
    offer: ['You\'re the one with the truck. Take this rod.', 'Stand at the edge, face the sea and cast. When the float goes under, pull. Not before.', 'Catch one and show me. I don\'t care what size it is.'],
    steps: [
      { kind: 'do', deed: 'catch', n: 1, task: 'Catch a fish off the pier', at: [72.6, 173] },
      { kind: 'talk', who: 'genzo', task: 'Show Genzo what you caught', says: ['Hm. That\'ll do. You waited. Most people don\'t.', 'Three of the same fish makes a box. I buy boxes. So does Umeda, at the restaurant.', 'Daigo at the garage wants your truck. He says he can hear something wrong with the engine.'] },
    ],
    entry: 'Caught a fish. Genzo said it would do.',
  },
  {
    id: 'ledger', chapter: 0, title: 'A cough in the engine', from: 'daigo', after: ['line'],
    offer: ['I could hear that from the harbour! There\'s a flapping noise when you pull away. Did you notice?', 'Park her out front and leave the engine warm. I want to have a look.'],
    steps: [
      { kind: 'go', to: 'garage', r: 9, task: 'Park the truck outside the garage' },
      { kind: 'talk', who: 'daigo', task: 'Talk to Daigo', says: ['Found it! This was wedged behind the seat. It\'s been catching on the fan.', 'Hang on. This is your grandfather\'s delivery ledger. I used to see him writing in it.', 'He\'s got every trip in here, for thirty-one years, and he\'s ticked them all off. Except the last page. There are five on there he never did.', 'I know all these people. They\'re all still here. You should have this.'] },
    ],
    entry: 'Daigo found Grandpa\'s ledger behind the seat. I\'m going to keep writing in it.',
  },
  // ---- 2. The Last Page ----
  {
    id: 'fish', chapter: 1, title: 'Tomoe: two boxes, on ice', from: 'genzo', after: ['ledger'],
    offer: ['Let me see. "Genzo to Tomoe. Two boxes, on ice." I remember that.', 'It was February. He was ill, so they never went, and I never said anything to her.', 'I still owe her two boxes. I\'ll put them by the co-op door. Her farm\'s inland, past the paddies.'],
    steps: [{ kind: 'carry', need: { fish: 2 }, from: near('market', 0.4, 9.6), to: 'farm', who: 'tomoe', remind: 'Two boxes, by the co-op door. Tomoe\'s farm is inland, past the paddies.', says: ['From Genzo? I ordered those in February! I thought he\'d forgotten, and I\'ve been short with him ever since.', 'Well. Now I\'ll have to go down there and be nice.', 'Your grandfather used to park right there. He\'d tell me what was wrong with my scarecrow. When he writes, say I\'ve moved it.'] }],
    entry: 'Genzo to Tomoe, two boxes, on ice. Ticked.',
  },
  {
    id: 'bento', chapter: 1, title: 'Mika: lunch, the usual', from: 'hayashi', after: ['ledger'],
    offer: ['"Mika. Lunch. The usual." That was every Thursday. Rice, pickles, grilled fish, and a flask of soup. I put it on his bill.', 'She doesn\'t stop to eat when she\'s painting. He noticed that before I did.', 'I\'ll make one up now. Take the pass road, then the gravel, right to the top. Go gently, or the soup will leak.'],
    steps: [{ kind: 'carry', need: { parcelSmall: 1 }, from: 'shop', to: 'lookout', who: 'mika', remind: 'The small parcel, up to Mika at the lookout. Go gently, there\'s soup in it.', says: ['Oh! Is that lunch? What time is it? I haven\'t had breakfast.', 'Your grandfather used to bring this. He\'d look at whatever I was painting, and he\'d tell me one thing he liked about it. He always picked something real.', 'Thank you for coming all the way up. Stay and look at the view for a bit. I\'ll eat.'] }],
    entry: 'Lunch to Mika. She\'d forgotten to eat. Ticked.',
  },
  {
    id: 'lamp', chapter: 1, title: 'Shimizu: GLASS GLASS GLASS', from: 'hayashi', after: ['bento'],
    offer: ['"Shimizu. Glass, glass, glass." That\'s the new pane for the lighthouse. It\'s been under my counter since the winter.', 'It\'s too big for a bicycle, and the van won\'t go out that far.', 'It\'s at Cape Hino. Take the new bridge, follow Route 27 through Hamasaki, and keep going to the end of the road. It\'ll take you most of a morning.'],
    steps: [{ kind: 'carry', need: { parcel: 1 }, from: 'shop', to: 'lighthouse', who: 'keeper', remind: 'The parcel marked GLASS. Over the bridge, through Hamasaki on Route 27, then right out to the end of Cape Hino.', says: ['Is that the pane? I had given up on it. I have had a tea tray wedged in the frame since January.', 'The light has been automatic since 1988, so nobody else noticed. Your grandfather did. He wrote it down the same day.', 'I\'ll fit it this afternoon. If you\'re out tonight, look this way at about eight. I\'d like somebody to see it.'] }],
    entry: 'Glass to the lighthouse, in one piece. Ticked.',
  },
  {
    id: 'rice', chapter: 1, title: 'Asahi: first sack', from: 'tomoe', after: ['fish'],
    offer: ['"Asahi. First sack." The first sack of the harvest goes up to the shrine. We\'ve done it for two hundred years, and last autumn we didn\'t.', 'I could have carried it myself. I was busy, and then I was embarrassed.', 'It\'s by the barn, with a red string on it. You can drive as far as the steps, and then you\'ll have to carry it.'],
    steps: [{ kind: 'carry', need: { rice: 1 }, from: 'farm', to: 'shrine', who: 'priest', remind: 'One sack of rice for the hilltop shrine. The steps start from the lane behind the village.', says: ['You carried that up all forty-one steps? Please, sit down. I\'ll get you some water.', 'I kept the space for it. I did wonder whether that was foolish of me.', 'Your grandfather always brought this one himself. He told me he wasn\'t religious. He just thought it ought to arrive.'] }],
    entry: 'First sack to the shrine. Forty-one steps. Ticked.',
  },
  {
    id: 'tools', chapter: 1, title: 'Ono: his tools, finally', from: 'keeper', after: ['lamp'],
    offer: ['"Ono. His tools, FINALLY." He has underlined it. I am rather ashamed of this one.', 'Ono lent them to me two springs ago. I meant to return them, and then so much time had passed that I didn\'t know what to say.', 'They\'re packed in this crate. He\'ll be at West Beach, by the bus stop. Would you tell him I\'m sorry?'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'lighthouse', to: 'beach', who: 'ono', remind: 'The wooden crate, to old Ono at West Beach.', says: ['My tools! Shimizu had them? He should have said. I\'d have gone out there on the bus.', 'Your grandfather and I built this bench with these. He cut one plank too short. That\'s it, there, at his end.', 'I was waiting for the tools so I could fix it. Now I\'ve got them, I think I\'ll leave it.'] }],
    entry: 'Ono\'s tools, returned. He\'s leaving the short plank. Ticked. That\'s the last of the five.',
  },
  {
    id: 'notice', chapter: 1, title: 'A letter from the county', from: 'riku', after: ['rice', 'tools'],
    offer: ['You finished the last page! Mrs. Hayashi told me. She had to shut the shop for ten minutes.', 'I\'m sorry, this isn\'t good timing. A letter came from the county this morning. They\'re reviewing our services at the end of the summer.', 'They\'ve stopped the ferry, and now they count what crosses the bridge. If it isn\'t enough, we lose the post office and the school. I\'ve read it four times.', 'I don\'t know what to do. Could you ask Haru? She\'s been through this before.'],
    steps: [{ kind: 'talk', who: 'haru', task: 'Ask Haru about the letter', says: ['We were reviewed in 1987, too. Isamu filled the ferry with watermelons, every day for a month, until they agreed we were busy.', 'We used to trade with everybody. Kitaura, the sawmill, the tea hills, the hot spring. We sent things over every week, and they sent things back.', 'Then his eyes got too bad for the long roads, and it stopped. Nobody meant it to.', 'So go and see them, dear. Take them something, and bring something back. That\'s all it ever was.', 'The hills are steep over there. If you\'ve got some money saved, ask Daigo about the engine first.'] }],
    entry: 'The county is counting what crosses the bridge. I\'m going to start with Kitaura.',
  },
  // ---- 3. Over the Pass ----
  {
    id: 'north', chapter: 2, title: 'North post', from: 'riku', after: ['notice'],
    offer: ['I\'ve got a crate here for the boatyard in Kitaura. It\'s brass fittings. It\'s been waiting since before I started this job.', 'Go over the bridge, turn left at the far side, and follow the west road to the end.', 'It\'s for Nagi, the boatbuilder. She\'s a bit shy. I\'ve only ever spoken to her on the phone, and she mostly said yes and no.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'hall', to: 'boatyard', who: 'nagi', remind: 'The crate of brass fittings outside the hall. Over the bridge, turn left, and follow the west road to Kitaura.', says: ['That\'s the truck. I know the engine. But you\'re not him.', 'He\'s walking? All eighty-eight temples? Nobody told us. We thought he\'d just stopped coming.', 'These are the cleats for my boat. I ordered them from him eleven years ago. I was going to be finished by that summer.', 'Um. Thank you. You should go and see Kiyo, up at the tea hills. She\'s been wondering about him as well.'] }],
    entry: 'Brass fittings to Kitaura. They didn\'t know where Grandpa was. Somebody should have told them.',
  },
  {
    id: 'tea', chapter: 2, title: 'Second flush', from: 'kiyo', after: ['north'],
    offer: ['So he\'s gone walking. Good. He used to talk about that, sitting where you are now.', 'I have a chest of tea for Setsu, at the hot spring inn. We quarrelled six years ago, and I haven\'t sent her any since. I\'d like to stop that.', 'It\'s on the bay road, this side of Hamasaki. There\'s been a landslip, so you may need to go round by the big bridge. Tell her it\'s a present.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'teahouse', to: 'onsen', who: 'setsu', remind: 'The tea chest, down by the drying trays. The inn is on the bay road, just outside Hamasaki.', says: ['From Kiyo? For me? Oh. Would you excuse me a moment?', 'We fell out over a teapot. I broke it, and I said it had been cracked already. It hadn\'t.', 'I\'ll write to her tonight. I should have done it years ago. Thank you for bringing this.'] }],
    entry: 'Tea from Kiyo to Setsu. They\'re writing to each other again.',
  },
  {
    id: 'cedar', chapter: 2, title: 'One long plank', from: 'nagi', after: ['north'],
    offer: ['I need one more plank for the hull. Just one. It has to be long, with no knots, and I couldn\'t find it.', 'Kanbe says he\'s got it. He rang up and said "Plank", and then he hung up. I think that\'s what he meant.', 'The sawmill\'s up the Cedar Road, through Hamasaki. It\'s a long plank. Lay it along the bed, right up against the cab. Please don\'t scratch it.'],
    steps: [
      { kind: 'talk', who: 'kanbe', task: 'Ask Kanbe for the plank', says: ['...For Nagi. Yes.', '...Took me two years to find that tree.', 'It\'s over there. Best plank I\'ve cut. ...Don\'t tell her that.'] },
      { kind: 'carry', need: { longCrate: 1 }, from: 'sawmill', to: 'boatyard', who: 'nagi', remind: '...That one. The long one.', says: ['Look at the grain. There isn\'t one knot in it. Do you know how hard that is to find?', 'Did he say anything? He did? ...He said it was his best?', 'I\'m going to have to ring him up. I hate the phone. Thank you. I can finish her now.'] },
    ],
    entry: 'One plank from Kanbe to Nagi. He told me not to say it was his best. I said it.',
  },
  {
    id: 'supper', chapter: 2, title: 'Supper for the stars', from: 'setsu', after: ['tea'],
    offer: ['Dr. Hoshino works all night at the observatory and forgets to eat. Could you take supper up?', 'Go up the Cedar Road. The gravel track starts just past Okuyama. Be careful, there\'s a steep drop on one side.', 'He\'ll tell you he isn\'t hungry. Please stay until he\'s started.'],
    steps: [{ kind: 'carry', need: { parcelSmall: 1 }, from: 'onsen', to: 'observatory', who: 'hoshino', remind: 'The small parcel, for Dr. Hoshino. Take the gravel track off the Cedar Road, just past Okuyama, all the way up.', says: ['Is that from Setsu? Is it Sunday? I had no idea I was hungry until I smelled that!', 'I watched you come up! Two lights, very slow. I thought I\'d found something, and then you changed gear.', 'You\'ve got a truck! That\'s perfect. There\'s something I\'ve wanted to send down for ages. Give me a minute, I\'ll pack it.'] }],
    entry: 'Supper to the observatory. He ate all of it.',
  },
  {
    id: 'scope', chapter: 2, title: 'Something to look through', from: 'hoshino', after: ['supper'],
    offer: ['This was my first telescope. I got it when I was nine. I saw the moon, and I shouted so loudly that my father came running.', 'There are nine children at the school on Shiomi Island, and I don\'t think they\'ve got one. It\'s no use sitting in my cupboard!', 'Could you take it to Aoi, the teacher? Drive gently, please. The mirror doesn\'t like bumps.'],
    steps: [{ kind: 'carry', need: { parcel: 1 }, from: 'observatory', to: 'school', who: 'aoi', remind: 'The telescope, in the parcel. The school is back on Shiomi Island, on the east shore. Drive gently.', says: ['He\'s giving it to us? To keep? Oh, I\'m not going to tell them until the last lesson, or I\'ll get nothing done.', 'We could never have bought one. I\'m going to write and tell him what each of them sees first.', 'Kenta wants to talk to you, by the way. He\'s over by the swings. He\'s been practising what to say since breakfast.'] }],
    entry: 'One telescope to the school. They\'re having a late night on the first clear evening.',
  },
  {
    id: 'whale', chapter: 2, title: 'Official whale business', from: 'kenta', after: ['scope'],
    offer: ['Hello I\'m Kenta and this is important! I saw a whale!', 'Everybody says it was a wave. I can\'t go and check, because it\'s too far to walk and I\'m not allowed.', 'Can YOU go? It\'s at Whale Point, on the corner of the island. Stand by the rail and look for a long time. Then come and tell me!'],
    steps: [
      { kind: 'go', to: 'whale', r: 7, task: 'Look for the whale at Whale Point', whale: true },
      { kind: 'talk', who: 'kenta', task: 'Report to Kenta', says: ['Did you see it? Did you? DID YOU?', 'I KNEW IT! I told them! I told everybody!', 'Can you write it in your book? With what time it was? And can you tell Miss Aoi? She\'ll believe you.'] },
    ],
    entry: 'One whale, at Whale Point. Kenta was right.',
  },
  // ---- 4. Six Summers ----
  {
    id: 'plan', chapter: 3, title: 'We could', from: 'priest', after: ['cedar', 'whale'],
    offer: ['I\'ve been hearing your truck on both sides of the water. People have started asking me about the harbour festival.', 'We haven\'t held it for six years. We couldn\'t move anything, and there weren\'t enough of us to do the work. I think there might be now.', 'I\'ve been through the costs, and we can manage it. Riku says somebody from the county is coming at the end of the month. I\'d like her to see it. Would you ask him?'],
    steps: [{ kind: 'talk', who: 'riku', task: 'Take the idea to Riku', says: ['The festival? On the night she comes? What if something goes wrong? No. No, let\'s do it. I\'ll make a list.', 'The lanterns are in Tomoe\'s barn. Kanbe\'s got the big drum, up at the sawmill. Sachiko can organise the food.', 'It all has to go to the quay, by the pier. Can you do that? I\'ll do everything else. I\'ve already got a folder.'] }],
    entry: 'We\'re holding the festival. Lanterns, drum and food, all to the quay.',
  },
  {
    id: 'lanterns', chapter: 3, title: 'Forty lanterns', from: 'tomoe', after: ['plan'],
    offer: ['The lanterns? They\'re in the long crate in the barn. I dust them every New Year, so they\'re ready.', 'People told me to throw them out. I\'m glad I don\'t listen.', 'Take a sack of rice as well. There\'ll be more people than Riku thinks.'],
    steps: [{ kind: 'carry', need: { longCrate: 1, rice: 1 }, from: 'farm', to: 'quay', who: 'genzo', remind: 'The long crate and a sack of rice, by the barn. They go to the quay by the pier.', says: ['The lanterns. Right. I\'ll need the ladder, and you to hold it.', 'Your grandfather held it last time. I don\'t like heights. He never told anyone.', 'Don\'t you, either.'] }],
    entry: 'Forty lanterns to the quay. I held the ladder for Genzo.',
  },
  {
    id: 'drum', chapter: 3, title: 'The big drum', from: 'kanbe', after: ['plan'],
    offer: ['...The festival. Good.', 'The drum\'s here. The frame was split. I made a new one. Took five winters.', '...I\'d like to hear it. I\'ll come down.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'sawmill', to: 'quay', who: 'genzo', remind: '...The crate. It\'s heavy. Drive gently.', says: ['The drum! I thought that was firewood years ago. He fixed it? Look at that joint.', 'And he\'s coming? He hasn\'t been down here in ten years. I\'ll find him a seat out of the crowd.'] }],
    entry: 'The big drum to the quay. Kanbe is coming down to hear it.',
  },
  {
    id: 'feast', chapter: 3, title: 'Enough for everybody', from: 'sachiko', after: ['plan'],
    offer: ['Everybody\'s coming, from both sides! I\'ve been counting, and I keep having to start again.', 'Umeda\'s doing the fish, Setsu\'s sending pickles, and Kiyo\'s bringing the tea. Those two are talking again! Did you know that was you?', 'Could you take these two crates to the quay? It\'s tomatoes and mikan. Umeda\'s down there already, and he\'s getting nervous.'],
    steps: [{ kind: 'carry', need: { tomato: 1, mikan: 1 }, from: 'cafe', to: 'quay', who: 'umeda', remind: 'Tomatoes and mikan, outside the café. They go to the quay by the pier.', says: ['At last! Put it there. No, there, in the shade! Let me see those tomatoes. Yes. YES. These are good!', 'I\'ve cooked for forty people a night in a city, and I never met one of them. Tonight I\'ll know everybody. Now go, go, I have to light the charcoal!'] }],
    entry: 'Tomatoes and mikan for the feast. Umeda liked the tomatoes.',
  },
  {
    id: 'festival', chapter: 3, title: 'The harbour festival', from: 'priest', after: ['lanterns', 'drum', 'feast'],
    offer: ['Everything\'s at the quay, and it isn\'t going to rain. I\'ve checked three forecasts.', 'You carried all of it, so I think you should be the one to start it.', 'Would you tell Genzo it\'s time to light the lanterns?'],
    steps: [
      { kind: 'talk', who: 'genzo', task: 'Tell Genzo to light the lanterns', says: ['That\'s the lot, then. Stand back. Mind the rope.', 'EVERYBODY! LANTERNS!'] },
      { kind: 'talk', who: 'riku', task: 'Find Riku at the festival', says: ['She came! The lady from the county! She\'s over there, talking to Kiyo about the bus.', 'I gave her the numbers. Everything you\'ve carried over the bridge since the letter. She read all of it, and then she looked at how many people were here.', 'They\'re keeping the school open. And the post office! She said we might need a bigger bus!', 'I\'ve got to go and tell everybody. Thank you. Really.'] },
      { kind: 'talk', who: 'haru', task: 'Find Haru', says: ['Come over here, where it\'s quieter. I\'ve got something for you.', 'Isamu gave me this the morning he left. He said to wait until you\'d finished his last page.', 'I\'ve been wanting to give it to you for weeks. Go on, open it.'] },
    ],
    entry: 'The harbour festival, the first in six years. The school and the post office are staying.',
  },
  // ---- 5. The Way by Sea ----
  {
    id: 'coast', chapter: 4, title: 'A lift from the harbour', from: 'genzo', after: ['festival'],
    offer: ['He wants to come home by boat? To my pier? Give me that. Let me read it.', 'He means the Shiomi-maru. The coast boat. Minato, Kitaura, the cape, and back, with one truck on her. His.', 'She\'s on the slip at Kitaura, by Nagi\'s yard. She needs a hull, an engine, a deck and paint. It\'s a lot of money.', 'Do it a bit at a time. I\'d like to see her in the water again.'],
    steps: [
      { kind: 'do', deed: 'boat', n: 1, task: 'Put the coast boat back in the water, with Nagi at Kitaura', at: [-1160.2, -1233] },
      { kind: 'talk', who: 'nagi', task: 'Talk to Nagi about the boat', says: ['My mother built her. It was the year before I was born. She\'s older than me.', 'I\'ve walked past her every morning for eleven years, and I couldn\'t look. I couldn\'t afford to mend her, and I couldn\'t take her apart.', 'She\'s floating. Sorry. I just need a minute. ...You take her out. You should be first.'] },
    ],
    entry: 'The Shiomi-maru is back in the water. Nagi let me take her out first.',
  },
  {
    id: 'maiden', chapter: 4, title: 'Round by sea', from: 'nagi', after: ['coast'],
    offer: ['Drive on slowly, stop in the middle, and ring the bell. That\'s all. She\'ll do the rest. I checked everything twice.', 'Take her to Minato. Genzo keeps ringing to ask when she\'s coming. He says he\'s asking about the weather.'],
    steps: [
      { kind: 'do', deed: 'cross', n: 1, task: 'Drive aboard the coast boat, and take her to Minato', at: [-1176, -1264] },
      { kind: 'talk', who: 'genzo', task: 'Tell Genzo she is running', says: ['I saw her come round the point. I didn\'t think I\'d see that again.', 'I tied that boat up twice a week for thirty-one years. Your grandfather would be stood on deck, telling me I\'d done the knot wrong.', 'A temple rang. He\'s finished. He\'s on his way back. Go and see Haru. She\'s been cleaning his house since dawn.'] },
    ],
    entry: 'Round by sea, from Kitaura to Minato. Genzo was waiting on the pier.',
  },
  {
    id: 'homecoming', chapter: 4, title: 'Somebody at the cape', from: 'haru', after: ['maiden'],
    offer: ['He\'s at Cape Hino! He took the bus as far as the lighthouse, and now he\'s sitting on the landing. He says he\'ll wait for the boat.', 'He\'s eighty-three, and he\'s walked eleven hundred kilometres. I told him to stay sitting down.', 'Would you fetch him, dear? Take the truck on the boat, the way he used to. I\'ll have supper ready.'],
    steps: [
      { kind: 'do', deed: 'meet', n: 1, task: 'Fetch Grandpa from the landing at Cape Hino', at: [2330, -668] },
      { kind: 'do', deed: 'home', n: 1, task: 'Take Grandpa home, by sea', at: near('home', 4, 5) },
      { kind: 'talk', who: 'haru', task: 'Tell Haru he is back', says: ['I heard the truck, and then I heard his voice. I had to put the kettle down.', 'He\'s so thin. He\'s brown as a nut, and he\'s got a hole in that hat. But he looks happy, doesn\'t he?', 'Thank you for bringing him home. And for everything else, dear. He\'ll want to go over the truck with you now. Let him, he\'s missed it.'] },
    ],
    entry: 'Grandpa, from Cape Hino to Minato. Home.',
  },
];

/** Read when it's all done. */
export const ENDING: Chapter = {
  jp: '次の頁', title: 'The Next Page',
  opening: ['He walked round the truck once, with his hands behind his back. He looked at the tyres. He looked at the bed. He ran a finger along the door where the rust is.', '"She still pulls to the left," he said.', 'Then he sat down on the step with the ledger, and read the whole of it, from the mikan onwards. It took him until dark. He laughed four times. Once he stopped, and looked at the harbour for a while.', 'At the end he took the pencil from behind his ear and ticked the last line himself.', 'Then he turned to a clean page, wrote tomorrow\'s date at the top, and held it out to you. "Well?" he said. "I am retired."'],
};
