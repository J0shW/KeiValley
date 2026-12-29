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
  { jp: '峠の向こう', title: 'Over the Pass', opening: ['Riku has read the notice from the county twice, in case it improved.', 'The new bridge opened in April, and the ferry stopped the same evening. Now they are counting what crosses. If the village sends too little, it loses its post office and its school in October.', 'There is a whole coast over there, and the tea hills behind us, and nobody has driven to any of it since your grandfather did.'] },
  { jp: '六年ぶりの夏祭り', title: 'Six Summers', opening: ['Tea has gone over the hill. Planks have come down it. The school has a telescope.', 'People have started to say "we could" about things.', 'Father Asahi has gone to look for the lanterns.'] },
  { jp: '海の道', title: 'The Way by Sea', letter: true, opening: ['Dear you,', 'So you found the ledger. I left it where Daigo would hear it.', 'I could have finished that last page. I had the time. But I thought, if I leave five things undone, somebody from the city will have to go and knock on five doors. That is all the job ever was. The rice was only an excuse.', 'I am nearly out of temples. I do not want the truck back. I want a lift from the harbour, and somebody to complain to about the driving.', 'I know, I know, there is a bridge. I did not walk round Shikoku to come home by bridge. Ask Genzo about the boat.', 'Grandpa Isamu'] },
];

const [site, x, z] = STAMPS[0].at, STATION_STAMP: Parameters<typeof near> = [site, x, z];
export const QUESTS: Quest[] = [
  // ---- 1. The Only Truck ----
  {
    id: 'mikan', chapter: 0, title: 'Mikan for the café', from: 'haru', after: [],
    offer: [
      'You are here! And look at those shoes. So clean! Oh, you poor boy. Isamu said you would come, and he is never wrong about anything except the weather.',
      'The house is yours until he gets back, and so is that. The only truck in the village. Everyone else sold up when they were told a bridge was coming. That was 1992.',
      'You will want to try it out, so I have a small job for you. Two crates of mikan, for Sachiko at the café.',
      'I have just put them down beside the truck. Out of the drive and turn right. It has a red parasol. You cannot miss it. He did once, but that was fog.',
    ],
    steps: [{
      kind: 'carry', need: { mikan: 2 }, from: near('home', 4, 2), to: 'cafe', who: 'sachiko', remind: 'Two crates of mikan, next to your truck. The café is just along the road, on the right.',
      says: ['Haru\'s mikan! And the truck! I heard it start and thought, well. It cannot be.', 'It has been sitting in that yard all winter. We have been carrying rice home on bicycles.', 'You should see Riku, at the community hall next door. He keeps the delivery board. It is very full.'],
    }],
    entry: 'Two crates of mikan to the café. One mikan short. Nobody said anything.',
  },
  {
    id: 'board', chapter: 0, title: 'The delivery board', from: 'riku', after: ['mikan'],
    offer: ['The truck runs? The actual truck? Hold on, I need to sit down.', 'There is a board, outside the hall. Anyone who needs something moved pins a note on it. There are notes under the notes.', 'Take one you like the look of. It pays, too. Not a lot. It is a village. New ones go up every morning, and nothing goes stale once you have taken it.', 'No need to come back and tell me. I will hear about it. Everybody will. Haru wants you when you are home again, something about the vegetable beds.'],
    steps: [
      { kind: 'do', deed: 'accept', n: 1, task: 'Take a job from the board', at: near('hall', -2.91, 6.253) },
      { kind: 'do', deed: 'deliver', n: 1, task: 'Finish any job from the board' },
    ],
    entry: 'First job off the board. Riku wrote the time down, and then the date, and then underlined both.',
  },
  {
    id: 'garden', chapter: 0, title: 'Three small beds', from: 'haru', after: ['board'],
    offer: ['There you are. Isamu grows half of what the café cooks, in those beds beside your house.', 'Put three seeds in, and give each one a drink. There are some in your bag. I may have put them there.', 'When six of anything is ripe you can box it up and sell it. But that is for later in the week. Vegetables cannot be hurried. I have tried.'],
    steps: [
      { kind: 'do', deed: 'plant', n: 3, task: 'Plant three seeds in the beds by your house', at: near('haru', -10.4, 2) },
      { kind: 'do', deed: 'water', n: 3, task: 'Water them', at: near('haru', -10.4, 2) },
      { kind: 'do', deed: 'sleep', n: 1, task: 'Go home and sleep', at: near('home', -0.5, 1.2) },
      { kind: 'talk', who: 'haru', task: 'Say good morning to Haru', says: ['Did you sleep? Good. The house creaks at two in the morning. That is only the stairs, asking where he has got to.', 'Look, they are up already. Everything grows overnight here. Mushrooms, herbs, gossip. You will not have had that in your apartment.', 'Genzo down at the harbour says you ought to learn to fish. He says it like a threat, but he means it kindly.'] },
    ],
    entry: 'Three beds planted. Haru watched from her window and pretended to be dusting.',
  },
  {
    id: 'stamps', chapter: 0, side: true, title: 'The other book', from: 'haru', after: ['garden'],
    offer: [
      'Isamu rang last night. They stamp your book at every temple, he says, very big and very red, and he is being insufferable about it.',
      'It put me in mind of his other book. It lives in the glovebox, under the string. Every place on this coast has a stamp of its own, and you are meant to stop, get out, and collect it.',
      'He filled the six for the island on his days off. There are twelve more over the water. He drove past every one of them for thirty-one years, and he always had something in the back that could not wait.',
      'Nogawa is the nearest. Over the bridge, and up the first valley. I have put two crates of mikan by the truck for them, so that you can call it work. He always did.',
    ],
    steps: [
      { kind: 'carry', need: { mikan: 2 }, from: near('home', 4, 2), to: 'station', remind: 'Two crates of mikan, beside your truck. North over the big bridge, then left up the valley to Nogawa.', says: ['Mikan! From the island! Nobody has brought us those since Isamu.', 'He never even switched the engine off, you know. "Cannot stop, Ogawa." Thirty-one years.', 'You have his book? Then go on. The stamp is under the little roof out front. There is no hurry whatsoever.'] },
      { kind: 'do', deed: 'stamp', n: 1, task: 'Stamp the book at Nogawa roadside station', at: near(...STATION_STAMP) },
    ],
    entry: 'Two crates of mikan to Nogawa. Switched the engine off.',
  },
  {
    id: 'line', chapter: 0, title: 'A line in the water', from: 'genzo', after: ['garden'],
    offer: ['You are the one with the truck. Good. Mine is in the harbour. Do not ask.', 'Take this rod. Stand at the edge, face the sea, and cast. Then wait. When the float goes under, pull. Not before.', 'Catch one and come and show me. A small one is fine. I will be rude about it either way.'],
    steps: [
      { kind: 'do', deed: 'catch', n: 1, task: 'Catch a fish off the pier', at: [72.6, 173] },
      { kind: 'talk', who: 'genzo', task: 'Show Genzo what you caught', says: ['Hm. I have seen bigger. I have also seen people go home with nothing for a month, so.', 'Three of a kind make a box, and I buy boxes. Chef Umeda does too, if you want to hear somebody cry about a mackerel.', 'Daigo wants the truck, by the way. He says the engine has a cough.'] },
    ],
    entry: 'One fish. Genzo said "hm". Haru says that is his highest mark.',
  },
  {
    id: 'ledger', chapter: 0, title: 'A cough in the engine', from: 'daigo', after: ['line'],
    offer: ['I could hear that thing from the harbour! Bring her round, would you? I have not had her on the bench since your grandfather went off.', 'Just park out front. I will have a look while she is warm.'],
    steps: [
      { kind: 'go', to: 'garage', r: 9, task: 'Park the truck outside the garage' },
      { kind: 'talk', who: 'daigo', task: 'Talk to Daigo', says: ['There is your cough. This was wedged behind the seat, flapping against the fan.', 'It is a notebook. No. It is THE notebook. His delivery ledger.', 'Every trip for thirty-one years. He ticked them off when they were done. Except, look. The last page.', 'Five he never got to. Funny thing, I could tell you who every one of them is.', 'I think you had better hang on to this.'] },
    ],
    entry: 'Found the ledger behind the seat. I am going to keep writing in it, if that is all right.',
  },
  // ---- 2. The Last Page ----
  {
    id: 'fish', chapter: 1, title: 'Tomoe: two boxes, on ice', from: 'genzo', after: ['ledger'],
    offer: ['Let me see that. "Genzo to Tomoe. Two boxes, on ice." Hah. He remembered.', 'It was February. He was going to run them over after his cough cleared up. I ate them in the end. Took me a week.', 'I owe her two boxes, then. I will put them by the co-op door. She is at the farm, inland, past the paddies.'],
    steps: [{ kind: 'carry', need: { fish: 2 }, from: near('market', 0.4, 9.6), to: 'farm', who: 'tomoe', remind: 'Two boxes, by the co-op door. Tomoe\'s farm is inland, past the paddies.', says: ['From Genzo? From FEBRUARY?', 'Oh. No, I see. These are new ones. He kept the promise and changed the fish.', 'Your grandfather parks just there and tells me what is wrong with my scarecrow. I moved the hat. You can tell him that, when you write. If he ever gives you an address.'] }],
    entry: 'Genzo to Tomoe, two boxes, on ice. Ticked.',
  },
  {
    id: 'bento', chapter: 1, title: 'Mika: lunch, the usual', from: 'hayashi', after: ['ledger'],
    offer: ['"Mika. Lunch. The usual." That was every Thursday. He drove it all the way up to the lookout and said he was passing.', 'You cannot be passing the lookout. It is a dead end.', 'I will make one up now. Take the pass road, then the gravel, right to the top. Go gently. There is soup.'],
    steps: [{ kind: 'carry', need: { parcelSmall: 1 }, from: 'shop', to: 'lookout', who: 'mika', remind: 'The small parcel, up to Mika at the lookout. Mind the soup.', says: ['Is it Thursday? It is not even Thursday.', 'He never said anything about the paintings. He would just stand there with his hands behind him, and then say, "That one has the wind right."', 'I have been trying to get the wind right ever since. Stay a minute. You drove all the way up, you may as well have the view.'] }],
    entry: 'Lunch to Mika. The usual. It is a dead end, so I was not passing. Ticked.',
  },
  {
    id: 'lamp', chapter: 1, title: 'Shimizu: GLASS GLASS GLASS', from: 'hayashi', after: ['bento'],
    offer: ['"Shimizu. Glass, glass, glass." That will be the pane for the lighthouse. It has been under my counter since the winter.', 'Nobody else could get it there. You try carrying a window on a bicycle.', 'It is out at Cape Hino, over the water. Take the new bridge, follow Route 27 through Hamasaki, and keep going until you run out of road. Make a morning of it.'],
    steps: [{ kind: 'carry', need: { parcel: 1 }, from: 'shop', to: 'lighthouse', who: 'keeper', remind: 'The parcel marked GLASS. Over the bridge, through Hamasaki on Route 27, then right out to the end of Cape Hino.', says: ['The new pane? I had given it up. I have been using a tea tray.', 'The light has been automatic for twenty years, you know. It does not need me. Isamu always says, "No, but it likes the company."', 'Tonight, when it comes round, look up. That will be your window.'] }],
    entry: 'Glass to the lighthouse, unbroken. It likes the company. Ticked.',
  },
  {
    id: 'rice', chapter: 1, title: 'Asahi: first sack', from: 'tomoe', after: ['fish'],
    offer: ['"Asahi. First sack." The first of the harvest goes to the shrine. It has done for two hundred years, and then last autumn it did not.', 'It is by the barn, tied with red string. Well, it was red.', 'You can drive as far as the steps. After that it is you, the sack, and your conscience.'],
    steps: [{ kind: 'carry', need: { rice: 1 }, from: 'farm', to: 'shrine', who: 'priest', remind: 'One sack of rice for the hilltop shrine. The steps start from the lane behind the village.', says: ['You carried that up all of the steps? Sit. Breathe. The view is free.', 'I left the space for it empty. People asked me why. I said it was not empty, it was early.', 'He is not a religious man, your grandfather. Eighty-eight temples, and he told me he was going for the noodles. But he never once sent this up with anybody else.'] }],
    entry: 'First sack to the shrine. Forty-one steps. He never mentioned the steps. Ticked.',
  },
  {
    id: 'tools', chapter: 1, title: 'Ono: his tools, finally', from: 'keeper', after: ['lamp'],
    offer: ['"Ono. His tools, FINALLY." Underlined. Oh dear.', 'Ono lent them to me the spring before last. He has been too polite to mention it, so he mentions it to everyone else.', 'The crate is packed. He will be at West Beach, by the bus stop, not taking the bus.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'lighthouse', to: 'beach', who: 'ono', remind: 'The wooden crate, to old Ono at West Beach.', says: ['My tools! Shimizu had them? I never said a word.', 'Isamu and I built this bench. There is one plank he cut too short. He said it was so the bench would remember him.', 'I was going to replace it. I do not think I will.'] }],
    entry: 'Tools to Ono, finally. One short plank, left as it is. Ticked. That is the last of them.',
  },
  {
    id: 'notice', chapter: 1, title: 'A letter from the county', from: 'riku', after: ['rice', 'tools'],
    offer: ['You did the last page. The whole village knows. Mrs. Hayashi cried on the till.', 'I wish I had better timing. This came over the bridge this morning, in a van, which then left.', '"In view of light traffic on the new crossing, services to Minato will be reviewed at the end of the summer."', 'The ferry stopped the day the bridge opened. Now they count what crosses it. If nothing does, there is no reason for a post office, or a school, or a shop with bread in it. Or me.'],
    steps: [{ kind: 'talk', who: 'haru', task: 'Ask Haru about the letter', says: ['Reviewed! We were reviewed in 1987 as well. Isamu filled the ferry with watermelons until they went away.', 'The trouble is that we have forgotten everybody. Kitaura, the sawmill, the tea hills, the hot spring. They used to send us things every week, and we sent things back.', 'Then his eyes got too poor for the long roads, and the ferry thinned out, and they got used to managing. People do. It is a terrible habit.', 'Take the roads. All of them. Remind people we are here.', 'It is steep, mind. If you have a bit put by, let Daigo rebuild that engine before you load up. He has been itching to.'] }],
    entry: 'We are under review. They count what crosses the bridge. Well, then. We will give them something to count.',
  },
  // ---- 3. Over the Pass ----
  {
    id: 'north', chapter: 2, title: 'North post', from: 'riku', after: ['notice'],
    offer: ['There is a crate for the boatyard in Kitaura. Brass fittings. It has been here so long that I have been using it as a chair.', 'It is over the bridge now, not round by the boat. Turn left at the far side and follow the west road to the end. You will smell the varnish.', 'The boatbuilder is called Nagi. She will pretend she was not waiting.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'hall', to: 'boatyard', who: 'nagi', remind: 'The crate of brass fittings outside the hall. Over the bridge, turn left, and follow the west road to Kitaura.', says: ['...That is the truck. I know that engine. But you are not him.', 'Walking? All eighty-eight? At his age? Nobody told us. We thought he had just stopped coming.', 'These are the cleats for my boat. I ordered them with him, when I was sure I would finish her. Eleven years ago.', 'Well. Now I have no excuse, do I? Go and see Kiyo up at the tea hills. She will want to know. She will not say so.'] }],
    entry: 'Brass to Kitaura. They did not know. I should have come sooner.',
  },
  {
    id: 'tea', chapter: 2, title: 'Second flush', from: 'kiyo', after: ['north'],
    offer: ['So it is true. I heard you change gear on the hill and thought, that is not Isamu, that is somebody who learned on a train.', 'I have a chest of second flush here for Setsu, at the hot spring inn. She has been serving her guests barley tea. She thinks I do not know.', 'It is on the bay road, this side of Hamasaki. You may have to go round by the big bridge, the hill came down in the rains. Tell her it is a gift. Tell her not to argue.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'teahouse', to: 'onsen', who: 'setsu', remind: 'The tea chest, down by the drying trays. The inn is on the bay road, just outside Hamasaki.', says: ['Kiyo sent this? As a gift? Then I shall have to argue.', 'We had words, she and I. It was about a teapot. It was six years ago, and I cannot now remember which side I was on.', 'I will put the kettle on, and then I will write to her. Would you wait? No. No, I will need a week for the letter.'] }],
    entry: 'Tea to the inn. It was about a teapot. Letters have resumed.',
  },
  {
    id: 'cedar', chapter: 2, title: 'One long plank', from: 'nagi', after: ['north'],
    offer: ['The hull wants one more plank. One. I have been one plank away for two years.', 'Kanbe at the sawmill cut it for me. He rang to say so. He said "Plank" and then he hung up.', 'His mill is up on the Cedar Road now, where the trees are. Through Hamasaki and up the hill. It is a long one. Lay it across the bed, up against the cab.'],
    steps: [
      { kind: 'talk', who: 'kanbe', task: 'Ask Kanbe for the plank', says: ['...Hm.', '...That truck. I cut the boards for the bed.', '...Plank is there. Best one I have done. Do not tell her I said so.'] },
      { kind: 'carry', need: { longCrate: 1 }, from: 'sawmill', to: 'boatyard', who: 'nagi', remind: '...There. The long one.', says: ['Look at that grain. He must have gone through forty logs to find it.', 'Did he say anything? He said it was his best? He told you not to tell me?', 'You are a terrible secret keeper. Thank you. She will be in the water before the month is out.'] },
    ],
    entry: 'One plank from Kanbe to Nagi. He told me not to say it was his best. I said.',
  },
  {
    id: 'supper', chapter: 2, title: 'Supper for the stars', from: 'setsu', after: ['tea'],
    offer: ['There is a man on top of the mountain who forgets to eat. Dr. Hoshino, at the observatory.', 'He comes down on Sundays and apologises to the soup.', 'This is a proper supper. The gravel track goes up from the Cedar Road, just past Okuyama. Mind the edge. There is rather a lot of edge.'],
    steps: [{ kind: 'carry', need: { parcelSmall: 1 }, from: 'onsen', to: 'observatory', who: 'hoshino', remind: 'The small parcel, for Dr. Hoshino. The gravel track off the Cedar Road, just past Okuyama, all the way up.', says: ['Is it Sunday? No? Then this is an unscheduled event. How marvellous.', 'I logged your headlamps all the way up. I have you down as a very slow comet.', 'Since you have the truck, there is something I have been meaning to send down. I will need a moment to pack it.'] }],
    entry: 'Supper to the observatory. Logged as a very slow comet.',
  },
  {
    id: 'scope', chapter: 2, title: 'Something to look through', from: 'hoshino', after: ['supper'],
    offer: ['This was my first telescope. I was nine. I saw the moon, and then I fell off the shed.', 'There are nine children at the school on Shiomi Island. That is a whole class of people who have not fallen off a shed yet.', 'Would you take it to Aoi? She teaches there. Carry it as though it can see you.'],
    steps: [{ kind: 'carry', need: { parcel: 1 }, from: 'observatory', to: 'school', who: 'aoi', remind: 'The telescope, in the parcel. The school is back on Shiomi Island, on the east shore. Drive gently.', says: ['He is GIVING it to us? Does he know what they will do to it?', 'The council wrote again. They wanted to know what a school this size could possibly need. I am going to send them a photograph of nine children and Saturn.', 'Somebody wants a word with you, by the way. He is by the swings. He has been rehearsing.'] }],
    entry: 'One telescope to the school. Nine children, one Saturn.',
  },
  {
    id: 'whale', chapter: 2, title: 'Official whale business', from: 'kenta', after: ['scope'],
    offer: ['Hello. I am Kenta. I have official business.', 'I saw a whale. Aoi says it was a wave. Nobody will drive me to check, because nobody HAS a drive.', 'You go. Whale Point, right on the corner of the island. Stand at the rail and look really hard. Then come and tell everybody I was right.'],
    steps: [
      { kind: 'go', to: 'whale', r: 7, task: 'Look for the whale at Whale Point', whale: true },
      { kind: 'talk', who: 'kenta', task: 'Report to Kenta', says: ['Well? WELL?', 'I KNEW it. I knew it I knew it I knew it.', 'Did it look at you? It looks at you. Can you write it in your book? With the time? Then it is official.'] },
    ],
    entry: 'One whale. Official. It looked at me.',
  },
  // ---- 4. Six Summers ----
  {
    id: 'plan', chapter: 3, title: 'We could', from: 'priest', after: ['cedar', 'whale'],
    offer: ['I have been hearing your engine on both sides of the water. So has everyone else, and it has given them ideas.', 'We have not held the harbour festival in six years. Too few hands. Too few wheels.', 'I would like to hold it again. All of us, both ends of the bridge. Riku says someone from the county comes to count at the end of the month. I say, let us give her something to count.'],
    steps: [{ kind: 'talk', who: 'riku', task: 'Take the idea to Riku', says: ['The festival? The night she comes? That is either brilliant or the worst thing I have ever agreed to.', 'Right. A list. I love a list. Lanterns: Tomoe\'s barn. The big drum: Kanbe has it, nobody knows why. Food: ask Sachiko.', 'Everything goes to the quay by the pier. You have the only truck, so. No pressure. Some pressure.'] }],
    entry: 'We are holding the festival. There is a list.',
  },
  {
    id: 'lanterns', chapter: 3, title: 'Forty lanterns', from: 'tomoe', after: ['plan'],
    offer: ['The lanterns! They are in the long crate, up in the barn. I dust them every New Year. I do not know what I was expecting.', 'This, apparently.', 'And take a sack of rice down with you. Nobody has ever been sorry there was more rice.'],
    steps: [{ kind: 'carry', need: { longCrate: 1, rice: 1 }, from: 'farm', to: 'quay', who: 'genzo', remind: 'The long crate and a sack of rice, by the barn. They go to the quay by the pier.', says: ['Lanterns. Right. I will need the ladder, and somebody to stand under it.', 'I hung these the last time. Isamu held the ladder. He talked the whole time so that I would not look down.'] }],
    entry: 'Forty lanterns. I held the ladder. I talked the whole time.',
  },
  {
    id: 'drum', chapter: 3, title: 'The big drum', from: 'kanbe', after: ['plan'],
    offer: ['...Festival. Hm.', '...I have the drum. I re-cut the frame. Took five winters.', '...I will come too. If there is room to stand at the back.'],
    steps: [{ kind: 'carry', need: { crate: 1 }, from: 'sawmill', to: 'quay', who: 'genzo', remind: '...The crate. Heavy. Drive soft.', says: ['The drum! Kanbe had it? FIVE WINTERS?', 'He is coming down for it? Kanbe is? Somebody warn the sea.'] }],
    entry: 'The drum is home. Kanbe is coming. He may even say something.',
  },
  {
    id: 'feast', chapter: 3, title: 'Enough for everybody', from: 'sachiko', after: ['plan'],
    offer: ['How many people? Both ends of the bridge? So, everyone. I have never cooked for everyone.', 'Umeda is doing the fish. Setsu is sending pickles. Kiyo is bringing tea, and she and Setsu are TALKING, did you know?', 'These two crates are the start of it. Tomatoes and mikan. If you eat one, I will know.'],
    steps: [{ kind: 'carry', need: { tomato: 1, mikan: 1 }, from: 'cafe', to: 'quay', who: 'umeda', remind: 'Tomatoes and mikan, outside the café. They go to the quay by the pier.', says: ['Food! Finally! Put it there. No, THERE. It is perfect. I am not crying, it is the charcoal.', 'I have waited six years to be this busy.'] }],
    entry: 'Two crates for the feast. I did not eat one. It was two.',
  },
  {
    id: 'festival', chapter: 3, title: 'The harbour festival', from: 'priest', after: ['lanterns', 'drum', 'feast'],
    offer: ['Everything is down there. I have seen to the weather, as far as one can.', 'There is only one thing left, and it needs the person who carried it all.', 'Go and tell Genzo to light them.'],
    steps: [
      { kind: 'talk', who: 'genzo', task: 'Tell Genzo to light the lanterns', says: ['That is everything. Stand back a moment. No, further. Mind the rope.', 'EVERYONE! LANTERNS!'] },
      { kind: 'talk', who: 'riku', task: 'Find Riku at the festival', says: ['She came. The lady from the county. She is over there with a skewer in each hand, talking to Kiyo about bus routes.', 'I showed her the count. I had to use a second sheet of paper. She read it, and looked at all this, and she said...', '"We may need the bigger bus."', 'THE BIGGER BUS. I have to go and tell everyone. I have told everyone. I am going to tell them again.'] },
      { kind: 'talk', who: 'haru', task: 'Find Haru', says: ['Come here, out of the noise. I have something of yours.', 'He gave it to me the morning he left. He said, "When they have finished the last page, and not before."', 'I have wanted to steam it open every single day. I am eighty-one, I should be allowed. But here it is.'] },
    ],
    entry: 'The harbour festival, the first in six years. The bigger bus.',
  },
  // ---- 5. The Way by Sea ----
  {
    id: 'coast', chapter: 4, title: 'A lift from the harbour', from: 'genzo', after: ['festival'],
    offer: ['He wants to come home by BOAT? To MY pier? Give me that. Let me read it. ...Hm.', 'He means the Shiomi-maru. The coast boat. Minato, Kitaura, the cape, and home again, with one truck on her. It was always the same truck.', 'She is up on the slip at Kitaura, by Nagi\'s yard. She wants a hull, an engine, a deck, paint, and more money than I have ever seen in one place.', 'You could do it a bit at a time. That is how he did everything.'],
    steps: [
      { kind: 'do', deed: 'boat', n: 1, task: 'Put the coast boat back in the water, with Nagi at Kitaura', at: [-1160.2, -1233] },
      { kind: 'talk', who: 'nagi', task: 'Talk to Nagi about the boat', says: ['My mother built her, the spring before I was born. She used to say I was launched second.', 'I looked at that sheet every morning on my way to work. Eleven years. I do not know what I am going to look at now.', '...The sea, I suppose. There it is. Go on, take her out. And bring her BACK.'] },
    ],
    entry: 'The Shiomi-maru is in the water. Nagi says I may drive on her. Slowly.',
  },
  {
    id: 'maiden', chapter: 4, title: 'Round by sea', from: 'nagi', after: ['coast'],
    offer: ['Drive aboard, stop in the middle, and ring the bell. That is all there is to it.', 'Take her to Minato. Genzo has been standing on the end of that pier since Tuesday, pretending to look at the weather.'],
    steps: [
      { kind: 'do', deed: 'cross', n: 1, task: 'Drive aboard the coast boat, and take her to Minato', at: [-1176, -1264] },
      { kind: 'talk', who: 'genzo', task: 'Tell Genzo she is running', says: ['I saw her. I saw her come round the point. I am not crying. It is the wind. It is from the south.', 'Thirty-one years I tied that boat up, twice a week, and he used to shout at me about the knots.', 'The TEMPLE rang, by the way. He is on his way back. You had better go and see Haru. She is cleaning things that are already clean.'] },
    ],
    entry: 'Round by sea. Genzo says it was the wind.',
  },
  {
    id: 'homecoming', chapter: 4, title: 'Somebody at the cape', from: 'haru', after: ['maiden'],
    offer: ['He is at Cape Hino! He got the bus as far as the lighthouse and he is sitting on the landing with his stick. He says he will not move until there is a boat.', 'He is eighty-three. He has walked eleven hundred kilometres. And he will not walk to a BUS STOP.', 'Go and fetch him, dear. Take the truck. He will say something about how you have looked after it. Let him.'],
    steps: [
      { kind: 'do', deed: 'meet', n: 1, task: 'Fetch Grandpa from the landing at Cape Hino', at: [2330, -668] },
      { kind: 'do', deed: 'home', n: 1, task: 'Take Grandpa home, by sea', at: near('home', 4, 5) },
      { kind: 'talk', who: 'haru', task: 'Tell Haru he is back', says: ['I heard the truck. I heard two people arguing about second gear. I had to put the kettle down.', 'He looks well. He looks like a mushroom. I shall tell him so when I have finished not crying.', 'You brought him home, dear. You brought rather a lot of things home. Go on. He will want to show you what you have been doing wrong.'] },
    ],
    entry: 'One grandfather, Cape Hino to Minato. Arrived in good order. Complained throughout.',
  },
];

/** Read when it's all done. */
export const ENDING: Chapter = {
  jp: '次の頁', title: 'The Next Page',
  opening: ['He walked round the truck once, with his hands behind his back. He looked at the tyres. He looked at the bed. He ran a finger along the door where the rust is.', '"She still pulls to the left," he said.', 'Then he sat down on the step with the ledger, and read the whole of it, from the mikan onwards. It took him until dark. He laughed four times. Once he stopped, and looked at the harbour for a while.', 'At the end he took the pencil from behind his ear and ticked the last line himself.', 'Then he turned to a clean page, wrote tomorrow\'s date at the top, and held it out to you. "Well?" he said. "I am retired."'],
};
