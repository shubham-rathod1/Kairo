/**
 * Trim model text to at most `max` characters without cutting a word in half.
 * Cuts at the last space before the limit and adds "…" only when something was cut.
 */
export function trimWords(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const room = t.slice(0, max - 1);
  const space = room.lastIndexOf(' ');
  // A single very long word has no space to cut at: cut it hard rather than return nothing.
  const cut = (space > 0 ? room.slice(0, space) : room).replace(/[\s,;:.\-–—]+$/, '');
  return `${cut}…`;
}
