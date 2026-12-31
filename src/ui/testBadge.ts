/** Always there while it's only a test game, so nobody takes it for the real one. Opens the testing page. */
export function testBadge(open: () => void) {
  const b = document.createElement('button');
  b.id = 'testing'; b.textContent = 'Testing'; b.onclick = open;
  document.body.append(b);
  return b;
}
