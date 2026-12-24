// Several fingers at once on the glass: the browser makes a click of the first one alone, and the view may be held by two.

// Milliseconds within which a click of the browser's own would repeat the one made here.
const TWICE = 400;
// A button under `root`, or what else is marked `data-tap`, answers a second finger too, while another rests on the stick or the view.
export function everyFinger(root) {
  const down = new Map(), made = new Map(), AT = 'button, [data-tap]', button = ev => ev.target.closest?.(AT);
  root.addEventListener('pointerdown', ev => { if (ev.pointerType === 'touch' && !ev.isPrimary && button(ev)) down.set(ev.pointerId, button(ev)); });
  root.addEventListener('pointerup', ev => { const b = down.get(ev.pointerId); down.delete(ev.pointerId); if (!b || document.elementFromPoint(ev.clientX, ev.clientY)?.closest(AT) !== b) return; made.set(b, ev.timeStamp); b.click(); });
  root.addEventListener('pointercancel', ev => down.delete(ev.pointerId));
  root.addEventListener('click', ev => { if (ev.isTrusted && ev.timeStamp - (made.get(button(ev)) ?? -1e9) < TWICE) { ev.stopPropagation(); ev.preventDefault(); } }, true);
}
/* What the fingers on the view ask for: `turn(dx, dy)` by the first, in pixels; `spread(k)` by two, the share by which they went apart since the last time. */
export function grip({turn, spread}) {
  const held = new Map(), apart = () => { const [a, b] = [...held.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  return {
    down(id, x, y) { if (held.size < 2) held.set(id, {x, y}); },
    move(id, x, y) { const p = held.get(id); if (!p) return; if (held.size === 1) { turn(x - p.x, y - p.y); Object.assign(p, {x, y}); return; } const was = apart(); Object.assign(p, {x, y}); if (was > 20) spread(apart() / was); },
    up(id) { held.delete(id); },
  };
}
