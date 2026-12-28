/** Drawn ahead of time from the same bodies the game uses, so opening the wardrobe doesn't mean fetching all of them. */
const files = import.meta.glob<string>('../people/outfits/*.webp', { eager: true, query: '?url', import: 'default' });
export function pictureOf(wear: string, name: string) {
  const i = document.createElement('img');
  i.className = 'fit'; i.alt = name; i.width = 72; i.height = 96; i.src = files[`../people/outfits/${wear}.webp`];
  return i;
}
