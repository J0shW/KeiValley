import type { CropId, GoodId } from '../game/goods';
import type { Doing } from '../player/CharacterModel';
import type { VillagerId } from './cast';

/** Points needed for each step of a friendship, and what we call it. */
export const TIERS = [20, 50, 90];
export const TIER_NAMES = ['New face', 'Neighbour', 'Friend', 'Old friend'];
export const tierOf = (points: number) => TIERS.filter((t) => points >= t).length;

export interface Present { seeds?: [CropId, number]; goods?: [GoodId, number]; owned?: string; says: string }
export interface Hours { from: number; to: number; x: number; z: number; yaw: number; doing?: Doing | Doing[]; /** Only once this has been mended. */ needs?: string; /** Whatever the time, and whoever is looking for them. */ firm?: boolean; /** On a seat this high. */ seat?: number }
export interface Character {
  loves: GoodId[];
  likes: GoodId[];
  /** Told one at a time as you get to know them. */
  stories: [string[], string[], string[]];
  /** Handed over with the second story. */
  present: Present;
  /** What an old friend does for you, if anything. */
  perk?: string;
}

export const CHARACTER: Record<VillagerId, Character> = {
  haru: {
    loves: ['daikon', 'flower'], likes: ['eggplant', 'loquat', 'herb'],
    stories: [
      ['Your grandfather and I went to school together. There were eleven of us, all in one room.', 'He always took the desk by the window so he could watch the road. He wanted to drive even then.'],
      ['Isamu bought that truck to carry mikan. The first week he had it, he took our whole class to the beach in the back.', 'This cat sat on the dashboard that day. I\'ve been keeping it safe for him. You should put it back.'],
      ['After the doctor stopped him driving, he\'d still sit in the truck every evening. I\'d bring tea out and we\'d talk. I think that\'s when he decided to go on his walk.', 'I miss him, but I\'m glad he went. Keep the truck running for him, dear. I like hearing it come up the road.'],
    ],
    present: { owned: 'lucky-cat', says: 'Haru gave you a lucky cat for the dashboard' },
  },
  hayashi: {
    loves: ['mushroom', 'negi'], likes: ['tomato', 'cucumber', 'carrot', 'loquat'],
    stories: [
      ['The shop was my mother\'s, and my grandmother\'s before that. I still use the same till.', 'The drawer jams if you slam it, so nobody else is allowed to touch it.'],
      ['I left when I was twenty. I did eight years in an office in the city.', 'One day I looked up the ferry times home, and I\'d packed by the evening. I\'ve never told my mother it was that sudden.', 'I ordered too many aubergine seeds. Take some, or they\'ll go to waste.'],
      ['I know who\'s ill, who\'s fallen out and who\'s had good news, all from what they buy. If somebody stops coming in, I go round.', 'Now they ask you to bring things, so you see it too. You can have a tenth off from now on. Tell me if anybody needs checking on.'],
    ],
    present: { seeds: ['eggplant', 6], says: 'Mrs. Hayashi gave you 6 aubergine seeds' }, perk: 'A tenth off at the shop',
  },
  genzo: {
    loves: ['negi', 'tomato'], likes: ['daikon', 'mushroom', 'herb', 'yellowtail'],
    stories: [
      ['Fifty-one years I\'ve fished here. I still get it wrong one day in three.', 'Anybody who says they know the sea hasn\'t been out much.'],
      ['I got caught in fog once. No engine, no radio. Then I heard a truck horn. Three long ones, every minute, all night.', 'That was your grandfather, parked at the end of the pier. I rowed towards the sound.', 'I painted a stripe on the boat after that, the same as I\'d have put on his truck. There\'s paint left. It\'s yours.'],
      ['I don\'t show people where the fish are. I showed your grandfather, and he never told anybody.', 'I\'ll show you. Same rule. You\'ll get bites quicker now.'],
    ],
    present: { owned: 'sticker-wave', says: 'Genzo gave you a wave stripe for the truck' }, perk: 'Fish bite sooner',
  },
  tomoe: {
    loves: ['sardine', 'squid'], likes: ['flower', 'trout', 'loquat'],
    stories: [
      ['I said I\'d retire four years ago. Then I saw how the man who wanted the land was going to plant it.', 'So I\'m still here. He\'d have put the rows in the wrong way.'],
      ['All my paddies have names. The small one\'s Little Sister, and the bent one\'s Grandfather\'s Hat. My mother named them.', 'It\'s easier to look after something with a name. I\'d do it with your beds, if I were you.', 'Here\'s some daikon seed. Dig deep first. They won\'t grow straight in hard ground.'],
      ['My children want me to move to the city with them. It\'s a nice flat. I stayed a week and I didn\'t know what to do with my hands.', 'I\'ve told them no. It was easier to say than I thought.', 'I walk past your garden every morning anyway, so I\'ll water it. Don\'t argue, it takes me five minutes.'],
    ],
    present: { seeds: ['daikon', 6], says: 'Tomoe gave you 6 daikon seeds' }, perk: 'Waters your garden each morning',
  },
  priest: {
    loves: ['herb', 'loquat'], likes: ['mushroom', 'flower', 'daikon'],
    stories: [
      ['I was an accountant. The shrine asked me to look over the roof fund for one afternoon, nineteen years ago.', 'The fund was short, so I said I\'d stay until it wasn\'t. It\'s still short.'],
      ['People ask what I pray for. Usually that nobody gets hurt, and that the roof lasts another winter.', 'I add you to it when I see you go over the pass.', 'These lanterns hung on the gate for sixty years. I can\'t use them now, and I\'d like them to be on something that moves.'],
      ['Every New Year somebody leaves one mikan on the step. There\'s never a name with it.', 'I could work out who. There are only so many trees. But I\'ve decided I\'d rather not know, and that\'s unusual for me.'],
    ],
    present: { owned: 'bed-lanterns', says: 'Father Asahi gave you a string of lanterns for the truck bed' },
  },
  keeper: {
    loves: ['mackerel', 'mushroom'], likes: ['tomato', 'negi', 'shell'],
    stories: [
      ['I\'ve written in the logbook every night for forty years. The time, the weather, and anything that passes.', 'You\'re in it now, too. I hope that\'s all right.'],
      ['When they made the light automatic they gave me a clock and sent me home.', 'I came back the next evening, because I didn\'t know what else to do at that time of day. Nobody told me to stop, so I haven\'t.', 'I had some mackerel put by for supper. There\'s too much for one. Please take it.'],
      ['One night the power failed over the whole island, and the light went out. I lit the old lamp and kept it going by hand until morning.', 'Four boats came in on it. Genzo\'s was one of them. He\'s brought me a fish every Friday since.'],
    ],
    present: { goods: ['mackerel', 3], says: 'Mr. Shimizu gave you 3 mackerel, wrapped in the newspaper' },
  },
  mika: {
    loves: ['flower', 'shell'], likes: ['loquat', 'tomato', 'eggplant'],
    stories: [
      ['I used to draw kettles for a catalogue. Eleven years. You had to get the shine right.', 'I was good at it. I just didn\'t want to do another one.'],
      ['I sent a painting home, and my mother rang. She said it was very blue. Then she asked how you get here.', 'She\'s never asked that before. I think she might come.', 'I made you something. It\'s cherry blossom, for the doors. If you don\'t like it, please don\'t tell me.'],
      ['I\'ve finished it. The whole village, from up here. It took a year, and I\'ve stopped wanting to change it.', 'Your truck\'s on the coast road. I painted that first and fitted the rest around it.', 'It\'s in the café. Will you go and look? Not while I\'m there.'],
    ],
    present: { owned: 'sticker-sakura', says: 'Mika painted you cherry blossoms for the truck' },
  },
  ono: {
    loves: ['cucumber', 'shell'], likes: ['sardine', 'loquat', 'carrot'],
    stories: [
      ['I drove the island bus for thirty-eight years. I still wake up at ten to five for the first one.', 'I come down here so I\'ve got a reason to be up.'],
      ['I trained the new driver. She\'s better than I was. She slows down on the headland so people can see the sea, because I asked her to.', 'It costs her four minutes, and she makes them up after the school.', 'I\'ve got more cucumbers than I can eat. Take some for the road.'],
      ['I met my wife on that bus. She rang the bell here, and there wasn\'t a stop here. She wanted to look at the beach.', 'I pulled in and waited for her. We were married the next spring, and they put the stop in later. I still wait for her here, in a way.'],
    ],
    present: { goods: ['cucumber', 6], says: 'Old Ono gave you 6 cucumbers' },
  },
  sachiko: {
    loves: ['loquat', 'herb'], likes: ['tomato', 'carrot', 'flower', 'mushroom'],
    stories: [
      ['I only make one cake a day. I tried making three kinds, and people took so long to choose that nobody talked to each other.', 'So now there\'s one, and everybody has the same, and they talk.'],
      ['This place was empty when I took it on. I didn\'t know anybody. Every morning that first month, there were vegetables on the step.', 'It was Tomoe. She didn\'t say so until I caught her at it.', 'I try to do the same for new people. These are for you. They\'re tomato seeds, from those first ones.'],
      ['I keep a list of how everybody takes their coffee, so I can start it when I see them coming. Yours has been on there for weeks.', 'I wrote you down as visiting. I\'ve crossed that out.'],
    ],
    present: { seeds: ['tomato', 8], says: 'Sachiko gave you 8 tomato seeds' },
  },
  umeda: {
    loves: ['seabream', 'mushroom', 'yellowtail'], likes: ['squid', 'trout', 'daikon', 'negi', 'herb'],
    stories: [
      ['I trained in a kitchen with nineteen other cooks and no window. I never saw where anything came from.', 'Here I open the back door and there\'s the boat. I nearly cried, the first morning. I did cry.'],
      ['A critic came once. He wrote that my soup was honest. One word! I thought about it for a year.', 'Then I decided he was right, and that\'s what I try to make.', 'This is bream, from this morning. Don\'t sell it! Take it home, a little salt, a hot grill, nothing else.'],
      ['Last year I was offered a restaurant in Osaka. Forty seats. I asked to meet the fisherman, and they gave me a phone number for a warehouse.', 'I got the last ferry home. I told everybody I\'d missed the food. I\'d missed Genzo, but don\'t tell him.'],
    ],
    present: { goods: ['seabream', 2], says: 'Chef Umeda gave you 2 sea bream' },
  },
  daigo: {
    loves: ['eggplant', 'mackerel'], likes: ['tomato', 'squid', 'carrot'],
    stories: [
      ['I failed the shipyard exam twice. It\'s all writing. I can\'t write down how I know a bearing\'s gone. I can just hear it.', 'The examiner brings me his own boat now, so I don\'t mind.'],
      ['Your truck was the first engine I ever took apart. I was nine. Your grandfather let me do it on my own.', 'I had a bolt left over at the end, so he made me start again. He sat there the whole time and never touched it.', 'These mirrors came off a much newer truck. I polished them up for her.'],
      ['People ask why I don\'t get a bigger place. I did look at one. You couldn\'t reach anything without walking.', 'I don\'t like charging you, to be honest. She\'s half my truck too. Call it fifteen per cent off.'],
    ],
    present: { owned: 'mirrors', says: 'Daigo gave you a pair of chrome mirrors' }, perk: '15% off at the garage',
  },
  riku: {
    loves: ['trout', 'carrot'], likes: ['tomato', 'cucumber', 'shell', 'loquat'],
    stories: [
      ['There were four of us in my year at school, and the other three moved to the mainland. I tried it too. I lasted a week.', 'I didn\'t know anybody\'s name, and nobody asked mine. I came home and applied for this job.'],
      ['The board was just council notices, until somebody asked for help moving a chair. It was done by lunch. I couldn\'t believe it.', 'I\'ve kept every note since. I\'ve got two folders.', 'We had a collection for you, at the hall. People gave what they had, so it\'s mostly trout.'],
      ['I have to send the county a report on what we need. I used to write a long one about money.', 'This year I put that we need people to stay. I used you as an example. I hope that\'s OK.'],
    ],
    present: { goods: ['trout', 3], says: 'Riku gave you 3 trout from the whip-round' },
  },
  kiyo: {
    loves: ['mackerel', 'carrot'], likes: ['herb', 'loquat', 'mushroom'],
    stories: [
      ['I\'ve picked tea on this hill for forty years. I\'d say I\'ve understood it for about ten.', 'There\'s no trick. You do the same thing every day, and one day you notice something new.'],
      ['Every June your grandfather came for the second picking, and he paid me in mikan. We never wrote any of it down.', 'He didn\'t come last year. I\'d put his aside, and I drank it myself in the end.', 'I picked these herbs this morning. Take them with you.'],
      ['Visitors are sorry when it\'s misty, because they can\'t see the view. But the mist is why the tea\'s good. It keeps the sun off.', 'If you come up before six, you can stand in it. My husband and I used to do that every morning. I still do.'],
    ],
    present: { goods: ['herb', 5], says: 'Kiyo gave you 5 bunches of mountain herbs' },
  },
  nagi: {
    loves: ['squid', 'negi'], likes: ['sardine', 'tomato', 'daikon'],
    stories: [
      ['I\'ve been building that boat in the shed for eleven years. I took her apart twice, because I wasn\'t happy with the curve.', 'I\'m happy with it now. I think.'],
      ['I mend other people\'s boats all week, and I only get Sundays on mine.', 'Genzo comes to look at her. He says he\'s passing. It\'s an hour each way.', 'People pay me in sardines when they\'re short. Have some. I\'ve got a lot of sardines.'],
      ['My father told me nobody needed another boat. I started her the week after he said it. I was angry, really.', 'I\'m not any more. I just want to see her float. Will you come, when she does?'],
    ],
    present: { goods: ['sardine', 6], says: 'Nagi gave you 6 sardines' },
  },
  setsu: {
    loves: ['trout', 'flower'], likes: ['daikon', 'mushroom', 'loquat', 'seabream'],
    stories: [
      ['This spring has never run cold, not once in three hundred years. My family\'s looked after it for the last hundred and twenty.', 'I\'m the fifth. I\'d rather not be the last.'],
      ['We used to be full all winter, when the ferry came. Now people drive straight past the turning. We had three guests last week.', 'I still get every room ready each morning. If somebody does stop, I don\'t want them to see an empty inn.', 'The kitchen had bream in for a booking, and they cancelled. Please take it.'],
      ['My grandmother lit the lanterns every night, even in the years when nobody came. I asked her why once. She said somebody might be on the road.', 'So I light them too. If you\'re ever driving the bay at night, look for them. You can always stop here.'],
    ],
    present: { goods: ['seabream', 2], says: 'Setsu gave you 2 sea bream' },
  },
  hoshino: {
    loves: ['squid', 'loquat'], likes: ['mushroom', 'cucumber', 'shell'],
    stories: [
      ['I came here for three months, to measure one star. Then I noticed the one next to it was changing, too.', 'That was nine years ago. I\'m on my fourteenth star. It\'s going very well!'],
      ['I grew up in the city, and I could see eight stars from my window. I knew all of them. I thought that was all there were.', 'Then my school took us camping. I didn\'t sleep at all. I\'ve hardly slept since!', 'I walk on the beach when it\'s cloudy, and I picked these up. Would you like them?'],
      ['The light from that one left it eighty years ago. Your grandfather was a little boy. It\'s only just got here!', 'I get a bit lonely up here, and then I think about that, and I feel better. It helps that you come up, too.'],
    ],
    present: { goods: ['shell', 6], says: 'Dr. Hoshino gave you 6 shells' },
  },
  kanbe: {
    loves: ['eggplant', 'mushroom'], likes: ['mackerel', 'negi', 'carrot'],
    stories: [
      ['...Morning.', 'I\'m not cross. People think I am. It\'s just my face.'],
      ['The boards in your truck. I cut those, in 1992. For your grandfather.', '...They\'ve lasted. He looked after them.', 'Here. Mushrooms. From behind the mill. They\'re safe.'],
      ['I cut one, I plant two. They take sixty years. Somebody else will cut them.', 'My father planted the ones I\'m cutting. ...I think about that most days.'],
    ],
    present: { goods: ['mushroom', 5], says: 'Kanbe gave you 5 mushrooms' },
  },
  aoi: {
    loves: ['flower', 'cucumber'], likes: ['loquat', 'carrot', 'shell', 'tomato'],
    stories: [
      ['I teach nine children, in six different years, all at once. The big ones help the small ones, and I help whoever\'s crying.', 'I had a class of thirty-five in the city. I know these nine much better.'],
      ['The council writes every spring to ask whether we still need a school. I used to send them figures.', 'Last year I sent the children\'s drawings instead. Kenta did your truck. We got two more years.', 'The class grew these seeds, and they voted to give you some. It was eight to one. Kenta wanted to give you all of them.'],
      ['I asked them what they\'d like to be. One said an astronomer and one said a pirate. The other seven want to drive the truck.', 'A year ago most of them said they\'d move away. I thought you should know that.'],
    ],
    present: { seeds: ['carrot', 8], says: 'Aoi gave you 8 carrot seeds' },
  },
  kenta: {
    loves: ['shell', 'squid'], likes: ['loquat', 'tomato', 'trout'],
    stories: [
      ['I can do the horn! Listen! BAAARP! Is that good? I\'ve been practising. Miss Aoi says I have to do it outside.'],
      ['I saw a whale. I really did! Everybody says it was a wave, but waves don\'t have an EYE.', 'I come every day so I can prove it. I bring it shells in case it likes them. You can have these ones, because you didn\'t laugh.'],
      ['When I\'m eighteen I\'m going to drive the truck. That\'s only nine years. Can you make it last nine years?', 'You could teach me. I know where all the gears are already. I drew them.'],
    ],
    present: { goods: ['shell', 5], says: 'Kenta gave you 5 very good shells' },
  },
};
