// Which of its levels of detail a thing shows, 0 the finest. A change once begun runs by the clock to its end, so that nobody
// stands in the middle of one; going and coming back have some slack between them.
export const TURN = .4, SLACK = .06;
/* Sets `t.lv`, the level of a thing `d` metres away, `t.was`, the one it leaves, and `t.since`, when it began, at time `now`;
   `edges` are the distances from level 0 to 1 and from 1 to 2, `snap` sets the level at once. Says whether what shows changed. */
export function turnTo(t, d, edges, now, snap = false) {
  if (snap || t.lv === undefined) { const lv = edges.filter(e => d > e).length, changed = lv !== t.lv || lv !== t.was; t.lv = t.was = lv; t.since = 0; return changed; }
  if (t.was !== t.lv) { if (now - t.since < TURN) return false; t.was = t.lv; return true; }
  const lv = t.lv < 2 && d > edges[t.lv] * (1 + SLACK) ? t.lv + 1 : t.lv > 0 && d < edges[t.lv - 1] * (1 - SLACK) ? t.lv - 1 : t.lv;
  if (lv === t.lv) return false; t.lv = lv; t.since = now; return true;
}
/* [when, way] of the drawing of a thing at `level`: way 1 coming, -1 going, 0 whole; null where it is not drawn. */
export const shown = (t, level) => t.lv === level ? t.was === level ? [0, 0] : [t.since, 1] : t.was === level ? [t.since, -1] : null;
// The [when, way] of what is not drawn.
export const GONE = [-1e6, -1];
