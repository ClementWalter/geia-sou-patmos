// Files of the game over a line that may fail for a moment.
const WAIT = 600;
// The response to a request, asked again after a pause when it fails; the error of the last try, if all of them do.
export async function get(url, tries = 4) {
  for (let k = 1; ; k++) {
    // A second try goes past the browser's cache, which may keep the failure.
    try { const r = await fetch(url, k > 1 ? {cache: 'reload'} : {}); if (r.ok) return r; throw Error(`${url}: ${r.status}`); }
    catch (e) { if (k >= tries) throw e; await new Promise(done => setTimeout(done, WAIT * k)); }
  }
}
