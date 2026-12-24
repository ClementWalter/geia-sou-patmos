// Files of the game over a line that may fail for a moment.
import * as THREE from 'three';
import {show} from './spare.js';

const WAIT = 600;
// The response to a request, asked again after a pause when it fails; the error of the last try, if all of them do.
export async function get(url, tries = 4) {
  for (let k = 1; ; k++) {
    // A second try goes past the browser's cache, which may keep the failure.
    try { const r = await fetch(url, k > 1 ? {cache: 'reload'} : {}); if (r.ok) return r; throw Error(`${url}: ${r.status}`); }
    catch (e) { if (k >= tries) throw e; await new Promise(done => setTimeout(done, WAIT * k)); }
  }
}
// An image element, once its file is there. A refused one is fetched through `get`: an element cannot ask past the browser's cache.
export async function picture(url) {
  const im = new Image(), show = src => new Promise((done, fail) => { im.onload = () => done(im); im.onerror = () => fail(Error('no picture ' + url)); im.src = src; });
  try { return await show(url); } catch { await new Promise(done => setTimeout(done, WAIT)); }
  const at = URL.createObjectURL(await (await get(url)).blob());
  try { return await show(at); } finally { URL.revokeObjectURL(at); }
}
// A texture that shows its picture as soon as it is there; asked for once `after` is settled.
export function texture(url, after) {
  const t = new THREE.Texture(); Promise.resolve(after).then(() => picture(url)).then(im => show(t, im), e => console.warn(e.message)); return t;
}
