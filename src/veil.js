// The dark laid over the picture while one place gives way to another: the darkest asked for is shown.
const asked = new Map(); let shown = 0;
// `who` asks for a share of dark, 0 to 1.
export function dim(who, share) {
  asked.set(who, share); const most = Math.max(...asked.values()); if (most === shown) return; shown = most; document.querySelector('#veil').style.opacity = most;
}
