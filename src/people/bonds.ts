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
      ['Your grandfather and I went to school together. All eleven of us in one room.', 'He sat by the window so he could watch the road. There has only ever been one truck on it. You can guess the rest.'],
      ['That truck was bought to carry mikan. The first week, he used it to carry the whole class to the beach.', 'Eleven children and a watermelon. Nobody was sitting on anything you would call a seat.', 'This sat on the dashboard. I kept it safe. It should go home.'],
      ['When the doctor stopped him driving, he would still go and sit in it. I brought tea out. We talked about where we would go.', 'Then one morning he said, if they will not let me drive, I shall walk. And off he went, the old goat. In that hat.', 'Keep it running for him, dear. I like hearing it come up the road.'],
    ],
    present: { owned: 'lucky-cat', says: 'Haru gave you a lucky cat for the dashboard' },
  },
  hayashi: {
    loves: ['mushroom', 'negi'], likes: ['tomato', 'cucumber', 'carrot', 'loquat'],
    stories: [
      ['The shop was my mother\'s, and her mother\'s. The till is older than the harbour wall.', 'It only rounds up. We have all agreed not to mention it.'],
      ['I left, you know. Eight years in the city, in an office with a carpet.', 'Then one day the ferry timetable came up on my screen by mistake. I looked at it for an hour.', 'Take these. I ordered too many. I did not, but take them.'],
      ['People think I run a shop. I run a place where everyone has to talk to each other once a week.', 'You do the same thing, with wheels. Seeds and supplies are a tenth off for you from now on.'],
    ],
    present: { seeds: ['eggplant', 6], says: 'Mrs. Hayashi gave you 6 aubergine seeds' }, perk: 'A tenth off at the shop',
  },
  genzo: {
    loves: ['negi', 'tomato'], likes: ['daikon', 'mushroom', 'herb', 'yellowtail'],
    stories: [
      ['Fifty-one years on this water. It has never once done what I told it to.', 'That is why I like it.'],
      ['I was caught out once. Fog, no engine, no radio. I heard a truck horn. Three long ones, every minute, all night.', 'Only one truck here, so I knew who it was. Your grandfather, parked at the end of the pier. I rowed to it.', 'I painted the boat for that. There was paint left over. Put this on your doors.'],
      ['You know what I sell at that market? Mornings. The fish are how I charge for them.', 'I will tell you where they are biting. Keep it to yourself. They will come quicker now.'],
    ],
    present: { owned: 'sticker-wave', says: 'Genzo gave you a wave stripe for the truck' }, perk: 'Fish bite sooner',
  },
  tomoe: {
    loves: ['sardine', 'squid'], likes: ['flower', 'trout', 'loquat'],
    stories: [
      ['I retired from farming four years ago. You can see how that is going.', 'I retired from the forms. The rice was never the problem.'],
      ['Every paddy up here has a name. That one is Little Sister. The crooked one is Grandfather\'s Hat.', 'A field with a name gets looked after. Nobody weeds Field Six.', 'Here. Daikon. Slow, stubborn, worth it. Name the bed first.'],
      ['My children want me to come and live with them. They have an elevator.', 'I said I would think about it. I have been thinking about it since last year, in a field, very slowly.', 'I walk past your garden most mornings. I will see to the watering. Do not argue.'],
    ],
    present: { seeds: ['daikon', 6], says: 'Tomoe gave you 6 daikon seeds' }, perk: 'Waters your garden each morning',
  },
  priest: {
    loves: ['herb', 'loquat'], likes: ['mushroom', 'flower', 'daikon'],
    stories: [
      ['I was an accountant. The shrine needed someone to look at the roof fund for one afternoon.', 'That was nineteen years ago. The roof is still not quite paid for.'],
      ['Visitors ask what I pray for. Mostly drains.', 'And safe roads, every morning. You are quite a large part of my morning.', 'These hung at the gate for sixty summers. They would like to see more of the island.'],
      ['Someone leaves one perfect mikan on the step each new year. I have never found out who.', 'I suspect several people. I suspect, some years, all of them.', 'It is a good island for not finding things out.'],
    ],
    present: { owned: 'bed-lanterns', says: 'Father Asahi gave you a string of lanterns for the truck bed' },
  },
  keeper: {
    loves: ['mackerel', 'mushroom'], likes: ['tomato', 'negi', 'shell'],
    stories: [
      ['There is a logbook. I write in it every night. "Light on. Sea present."', 'Someone may need to know.'],
      ['When they automated the light they gave me a clock and a handshake.', 'The next evening I came up anyway and found the new machine doing it perfectly. So I stayed, to tell it so.', 'I put a little aside from my pension for the road. The road is you. Please.'],
      ['One night the power failed across the whole island. The machine went out with it. I lit the old lamp by hand.', 'Next morning, four boats tied up at the quay. Nobody said anything. Genzo left me a fish.', 'I have had medals described to me. I would rather have the fish.'],
    ],
    present: { goods: ['mackerel', 3], says: 'Mr. Shimizu gave you 3 mackerel, wrapped in the newspaper' },
  },
  mika: {
    loves: ['flower', 'shell'], likes: ['loquat', 'tomato', 'eggplant'],
    stories: [
      ['I used to draw kettles for a catalogue. Eleven years of kettles.', 'I still dream about spouts.'],
      ['I sent a painting home. My mother rang and said, "It is very blue." Then she said nothing for a while. Then she asked when the ferry runs.', 'I made this from the leftovers. It is for the truck. It has no kettles on it.'],
      ['I have finished it. The big one. The whole village from up here.', 'There is a tiny white truck on the coast road. I put it in first, and everything else had to fit around it.', 'It is hanging in the café. Do not look at it while I am in the room.'],
    ],
    present: { owned: 'sticker-sakura', says: 'Mika painted you cherry blossoms for the truck' },
  },
  ono: {
    loves: ['cucumber', 'shell'], likes: ['sardine', 'loquat', 'carrot'],
    stories: [
      ['I drove the island bus for thirty-eight years. Now I wait for it. It is much more relaxing from this side.'],
      ['The new driver is very good. She waves. I taught her where to slow down so people can see the sea.', 'It is not on the timetable. It adds four minutes. Nobody has ever complained.', 'My garden does better than I do. Take some with you.'],
      ['My wife and I met on that bus. She rang the bell for a stop that did not exist.', 'I stopped anyway. This is where. They put the shelter up later.'],
    ],
    present: { goods: ['cucumber', 6], says: 'Old Ono gave you 6 cucumbers' },
  },
  sachiko: {
    loves: ['loquat', 'herb'], likes: ['tomato', 'carrot', 'flower', 'mushroom'],
    stories: [
      ['The menu says "today\'s cake". There is only ever one cake. It is very freeing.'],
      ['The building was empty when I came. Tomoe left vegetables on the step every day for a month before she ever said hello.', 'I thought I was being haunted by a farmer.', 'So now I leave things on steps. Here.'],
      ['I keep a list behind the counter of how everyone takes their coffee. Yours is on it. It has been for a while.', 'That is when you live somewhere. When you are on the list.'],
    ],
    present: { seeds: ['tomato', 8], says: 'Sachiko gave you 8 tomato seeds' },
  },
  umeda: {
    loves: ['seabream', 'mushroom', 'yellowtail'], likes: ['squid', 'trout', 'daikon', 'negi', 'herb'],
    stories: [
      ['I trained in a kitchen with nineteen chefs and no windows. I can open the back door here and touch my ingredients.'],
      ['A critic came once. He wrote that the soup was "honest". I had it framed.', 'Then Haru read it and said, "Well, what else would it be?" I took it down again.', 'Bream. From this morning. Eat it yourself, do not deliver it to anyone.'],
      ['I was offered a place in Osaka last year. Forty seats. I went to look at it.', 'I asked where the fish came from. They showed me a phone.', 'I was on the evening ferry. The last of them, as it turned out.'],
    ],
    present: { goods: ['seabream', 2], says: 'Chef Umeda gave you 2 sea bream' },
  },
  daigo: {
    loves: ['eggplant', 'mackerel'], likes: ['tomato', 'squid', 'carrot'],
    stories: [
      ['I failed the exam for the shipyard twice. Then I fixed the examiner\'s boat.', 'I did not pass. But he comes here now.'],
      ['Your truck was the first engine I ever took apart. I was nine. Your grandfather let me.', 'He sat right there and waited while I found out how it went back together. It took until Thursday.', 'These came over the bridge, off a much nicer truck. They always looked wrong on it.'],
      ['People keep asking when I will get a bigger workshop.', 'Everything I like is within reach of this stool.', 'You pay fifteen in the hundred less from now on. Family rate.'],
    ],
    present: { owned: 'mirrors', says: 'Daigo gave you a pair of chrome mirrors' }, perk: '15% off at the garage',
  },
  riku: {
    loves: ['trout', 'carrot'], likes: ['tomato', 'cucumber', 'shell', 'loquat'],
    stories: [
      ['There were four of us in my school year. Three went to the mainland. I went for a week.', 'I came back because nobody there said good morning. I counted.'],
      ['The board used to be all notices from the council. Then someone pinned up "Can anyone take a chair to the cape?"', 'By lunch it was done. By the weekend there were nine more. I just supply the pins.', 'We had a whip-round. It is for petrol. Do not make a speech.'],
      ['I had to write a report on what the island needs. I put a trumpet, a second bench, and more people who say yes to things.', 'They sent the bench. I think we are doing all right for the last one.'],
    ],
    present: { goods: ['trout', 3], says: 'Riku gave you 3 trout from the whip-round' },
  },
  kiyo: {
    loves: ['mackerel', 'carrot'], likes: ['herb', 'loquat', 'mushroom'],
    stories: [
      ['Forty years I have been picking tea. The first thirty-nine were practice.'],
      ['Your grandfather asks for the second flush every June, and pays in mikan. We never wrote it down.', 'I have thought about it, and I believe I still owe him a tin.', 'You had better have it. He would only drop it down a mountain.'],
      ['People say the mist ruins the view. The mist is the crop. The view is what is left over.', 'Come up at six one morning. I will show you nothing at all. It is lovely.'],
    ],
    present: { goods: ['herb', 5], says: 'Kiyo gave you 5 bunches of mountain herbs' },
  },
  nagi: {
    loves: ['squid', 'negi'], likes: ['sardine', 'tomato', 'daikon'],
    stories: [
      ['That boat in the shed? Eleven years. People ask when it will be finished. I ask them when they will be.'],
      ['I build other people\'s boats all week and mine on Sundays. Mine is the good one.', 'Genzo pretends he is not waiting for it.', 'Here, some sardines. They are the closest thing I have to a wage.'],
      ['Do you know why I started her? My father said this island did not need another boat.', 'He was right. It is not for the island. Some things are allowed to be just for you.'],
    ],
    present: { goods: ['sardine', 6], says: 'Nagi gave you 6 sardines' },
  },
  setsu: {
    loves: ['trout', 'flower'], likes: ['daikon', 'mushroom', 'loquat', 'seabream'],
    stories: [
      ['The water has been coming up at forty-two degrees since before there was anyone to complain about it.'],
      ['We used to be full from October to March. The ferry came twice a day then. Now there is a bridge, and people drive straight past the turning.', 'Now I make up eleven beds each morning. For the practice. Three were slept in last week.', 'Some bream from the kitchen. It was ordered for guests who missed the boat.'],
      ['My grandmother said an inn is only a promise that somebody will be there.', 'So I light the lanterns whether anyone is coming or not. You can see them right across the bay. That is what they are for.'],
    ],
    present: { goods: ['seabream', 2], says: 'Setsu gave you 2 sea bream' },
  },
  hoshino: {
    loves: ['squid', 'loquat'], likes: ['mushroom', 'cucumber', 'shell'],
    stories: [
      ['I came to measure one star. It is taking rather longer than I put on the form.'],
      ['The city sky is orange now. Did you know that? Orange. You could count eight stars.', 'Here I gave up at six thousand and had some soup.', 'I found these on the shore while walking about being pleased.'],
      ['Every light I look at left before I was born. It is a kind of post, really. Very slow. Never lost.', 'I thought of you, actually. You are quicker.'],
    ],
    present: { goods: ['shell', 6], says: 'Dr. Hoshino gave you 6 shells' },
  },
  kanbe: {
    loves: ['eggplant', 'mushroom'], likes: ['mackerel', 'negi', 'carrot'],
    stories: [
      ['Hm.', '...That means hello. People say I should mention it.'],
      ['Your truck bed. The boards. I cut those. 1992. Good cedar.', '...They have worn well. So did he.', 'Mushrooms. From behind the mill. Good ones. I ate one yesterday and I am here.'],
      ['I plant two for each one I cut. The ones I plant now, nobody will saw until I have been gone sixty years.', '...I like that. It is like posting a letter.'],
    ],
    present: { goods: ['mushroom', 5], says: 'Kanbe gave you 5 mushrooms' },
  },
  aoi: {
    loves: ['flower', 'cucumber'], likes: ['loquat', 'carrot', 'shell', 'tomato'],
    stories: [
      ['Nine pupils, six year groups, one teacher. On sports day everybody gets a medal, because everybody was in the race.'],
      ['The council writes every spring to ask if we still need a school. I send them the children\'s drawings.', 'Last year Kenta drew the truck. They extended us for two years.', 'The class grew these. They would like you to have some.'],
      ['I asked them all what they want to be. One astronomer, one pirate, and seven who said they want to drive the truck.', 'So do be careful on the corners. You are being studied.'],
    ],
    present: { seeds: ['carrot', 8], says: 'Aoi gave you 8 carrot seeds' },
  },
  kenta: {
    loves: ['shell', 'squid'], likes: ['loquat', 'tomato', 'trout'],
    stories: [
      ['I can do the horn. Do you want to hear? BAAARP. That is exactly what it sounds like.'],
      ['I saw a whale. Aoi says it was a wave. It LOOKED at me.', 'I go every day after school in case it comes back. Sometimes I take it a shell. You can have some of the ones it did not want.'],
      ['When I am ten I will be allowed to sit in the front. When I am eighteen I will be allowed to drive it.', 'That is only nine years. Can you look after it until then?'],
    ],
    present: { goods: ['shell', 5], says: 'Kenta gave you 5 very good shells' },
  },
};
