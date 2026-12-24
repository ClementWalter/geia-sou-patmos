// A phone out of memory says nothing: its browser kills the page and loads it again. A mark kept while the walk is on the
// screen tells such a load from a page closed properly, and from then on the walk is drawn lighter.
const OPEN = 'patmos-open', LEAN = 'patmos-lean';
const read = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
const write = (key, on) => { try { if (on) sessionStorage.setItem(key, '1'); else sessionStorage.removeItem(key); } catch { /* without memory, the usual tier */ } };

// Whether to spare memory: asked by `?tier=low`, or since a page of this visit was killed.
// Whether this page takes the place of one that was killed in the middle of the walk.
export const killed = !!read(OPEN);
export const lean = new URLSearchParams(globalThis.location?.search).get('tier') === 'low' || !!read(LEAN) || killed;
if (lean) write(LEAN, true);
write(OPEN, false);

// Keeps the mark while the page is shown: one put away or closed is not one that was killed.
export function watch() {
  const mark = () => write(OPEN, document.visibilityState === 'visible');
  addEventListener('visibilitychange', mark); addEventListener('pagehide', () => write(OPEN, false)); addEventListener('pageshow', mark); mark();
}
