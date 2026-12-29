/**
 * Only takes a click that was pressed here as well as let go here. Something that comes up under a finger that's still
 * down would otherwise be handed the end of that touch, and a slow press on Menu would land on Close.
 */
export function ownClicks(root: HTMLElement) {
  let pressed = false;
  addEventListener('pointerdown', (e) => { pressed = root.contains(e.target as Node); }, true);
  // Keys, and clicks the game makes for itself, have no count
  root.addEventListener('click', (e) => { if (e.detail && !pressed) { e.preventDefault(); e.stopImmediatePropagation(); } pressed = false; }, true);
}
