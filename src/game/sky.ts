import type { SeasonId } from '../world/Season';

export type SkyId = 'moon' | 'saturn' | 'whirlpool' | 'ring' | 'milkyway' | 'jupiter' | 'andromeda' | 'pleiades' | 'orion';
export interface Sight { id: SkyId; name: string; when: SeasonId | 'any'; says: string[] }
/** What's up, and when. Each season has two of its own, and there's always the moon. */
export const SKY: Sight[] = [
  { id: 'moon', name: 'The Moon', when: 'any', says: ['The edge of it, where the light comes in sideways, and every hole has a shadow.', '"Nobody has parked on it since 1972," says Dr. Hoshino. "Plenty of room."'] },
  { id: 'saturn', name: 'Saturn', when: 'spring', says: ['It looks like a drawing of itself. You move your head to check nobody has stuck it on the glass.', '"Everybody does that," says Dr. Hoshino.'] },
  { id: 'whirlpool', name: 'The Whirlpool', when: 'spring', says: ['Two smudges, holding hands. Then you wait, and one of them has arms.', '"Thirty million years on the road, that light," says Dr. Hoshino. "And it never once stopped for petrol."'] },
  { id: 'ring', name: 'The Ring', when: 'summer', says: ['A smoke ring, very small and perfectly still. A star breathed out, once.', '"I had that one on a mug," says Dr. Hoshino. "It is in the sea now. Long story."'] },
  { id: 'milkyway', name: 'The Star Cloud', when: 'summer', says: ['There is no black in it. Every time you think there is a gap, it fills up.', '"That is only the edge of town," says Dr. Hoshino. "We live out in the paddies."'] },
  { id: 'jupiter', name: 'Jupiter', when: 'autumn', says: ['Stripes, and four little lights in a row. They were somewhere else an hour ago.', '"Galileo saw those and got into terrible trouble," says Dr. Hoshino. "Mind how you go."'] },
  { id: 'andromeda', name: 'Andromeda', when: 'autumn', says: ['A long soft light, as if somebody had left a door open at the far end of a very dark house.', '"It is coming this way," says Dr. Hoshino. "Four thousand million years. I have written it on the calendar."'] },
  { id: 'pleiades', name: 'The Seven Sisters', when: 'winter', says: ['Blue, and sharp as frost, and a good many more than seven.', '"In Japanese they are Subaru," says Dr. Hoshino, and looks at your truck, and then at you, for quite some time.'] },
  { id: 'orion', name: 'The Great Cloud in Orion', when: 'winter', says: ['A pale green wing, with four tiny stars in the crook of it.', '"Those are new," says Dr. Hoshino. "They are still unpacking."'] },
];
export const upNow = (s: SeasonId) => SKY.filter((q) => q.when === s || q.when === 'any');
