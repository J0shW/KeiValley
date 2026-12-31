import type { SeasonId } from '../world/Season';

export type SkyId = 'moon' | 'saturn' | 'whirlpool' | 'ring' | 'milkyway' | 'jupiter' | 'andromeda' | 'pleiades' | 'orion';
export interface Sight { id: SkyId; name: string; when: SeasonId | 'any'; says: string[] }
/** What's up, and when. Each season has two of its own, and there's always the moon. */
export const SKY: Sight[] = [
  { id: 'moon', name: 'The Moon', when: 'any', says: ['You\'re looking along the edge, where the light comes in from the side. Every hole has a shadow.', '"That big one\'s eighty-five kilometres across," says Dr. Hoshino. "It\'d take you an hour and a half!"'] },
  { id: 'saturn', name: 'Saturn', when: 'spring', says: ['It has rings. You can see the gap between them and the planet. It doesn\'t look real.', '"I check the glass sometimes," says Dr. Hoshino. "In case somebody\'s drawn it on!"'] },
  { id: 'whirlpool', name: 'The Whirlpool', when: 'spring', says: ['Two faint smudges, side by side. After a minute you can see that one of them has arms.', '"That light\'s been travelling for thirty million years," says Dr. Hoshino. "And it\'s landed in your eye!"'] },
  { id: 'ring', name: 'The Ring', when: 'summer', says: ['A tiny grey ring, like smoke. It\'s what was left when a star died.', '"Ours will do that one day," says Dr. Hoshino. "Not for ages. Don\'t worry about it!"'] },
  { id: 'milkyway', name: 'The Star Cloud', when: 'summer', says: ['There are stars in all the gaps. The longer you look, the more there are.', '"That\'s our own galaxy, from the inside," says Dr. Hoshino. "We live out near the edge, where it\'s quiet."'] },
  { id: 'jupiter', name: 'Jupiter', when: 'autumn', says: ['It has stripes, and there are four small lights in a row beside it.', '"Those are its moons," says Dr. Hoshino. "Come back in an hour and they\'ll have moved. Will you? Come back?"'] },
  { id: 'andromeda', name: 'Andromeda', when: 'autumn', says: ['A long, soft patch of light. It\'s another galaxy, as big as ours.', '"It\'s coming towards us," says Dr. Hoshino. "It\'ll be here in four thousand million years. I\'d love to see it!"'] },
  { id: 'pleiades', name: 'The Seven Sisters', when: 'winter', says: ['Blue stars, very sharp and close together. There are a lot more than seven.', '"In Japanese, that\'s Subaru," says Dr. Hoshino. "Like the badge on your truck! Go and look, it\'s got the stars on it!"'] },
  { id: 'orion', name: 'The Great Cloud in Orion', when: 'winter', says: ['A pale green cloud, with four small stars in the middle of it.', '"Those stars are brand new," says Dr. Hoshino. "You\'re looking at some being born. Isn\'t that something?"'] },
];
export const upNow = (s: SeasonId) => SKY.filter((q) => q.when === s || q.when === 'any');
