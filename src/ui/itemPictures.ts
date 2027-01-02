/** Photographed ahead of time in `tools/pictures`, so a page full of them costs no more than a page of words. */
const files = import.meta.glob<string>('./items/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
export const pictured = (id: string) => `./items/${id}.webp` in files;
export function itemPicture(id: string) {
  const i = document.createElement('img');
  i.className = 'item'; i.alt = ''; i.width = i.height = 64; i.decoding = 'async'; i.draggable = false; i.src = files[`./items/${id}.webp`];
  return i;
}
