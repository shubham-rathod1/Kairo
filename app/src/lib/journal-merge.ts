/**
 * Merging the server's journal into the phone's. Pure and import-free so it runs under `node --test`
 * (see test/journal-merge.test.ts).
 */

/** The server accepts entries up to this many characters; dictation can run past a field's maxLength. */
export const JOURNAL_MAX = 5000;

type Entry = { id: string; day: string; createdAt: number; pending?: boolean };

const newer = (a: Entry, b: Entry) => (a.day === b.day ? a.createdAt > b.createdAt : a.day > b.day);

/**
 * The server's newest `limit` entries merged into the phone's. Entries written here and not sent yet stay,
 * so do ones deleted here (they are not brought back). An entry the server no longer has, inside the range
 * the server answered for, was deleted on another phone and goes here too.
 */
export function mergeJournal<E extends Entry>(local: Record<string, E>, server: E[], limit: number, deletions: string[]): Record<string, E> {
  const ids = new Set(server.map((e) => e.id));
  const oldest = server.length >= limit ? server[server.length - 1] : undefined;
  const out: Record<string, E> = {};
  for (const e of Object.values(local)) {
    const gone = !e.pending && !ids.has(e.id) && (!oldest || newer(e, oldest));
    if (!gone) out[e.id] = e;
  }
  for (const e of server) if (!out[e.id]?.pending && !deletions.includes(e.id)) out[e.id] = e;
  return out;
}
