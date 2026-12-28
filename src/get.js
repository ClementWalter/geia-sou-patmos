// Files of the game over a line that may fail for a moment.
import * as THREE from 'three';
import {show, PHONE} from './spare.js';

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
const ASKED = {premultiplyAlpha: 'none', colorSpaceConversion: 'none'}; let sound = null;
/* Whether the browser decodes beside the script and turns the rows when asked: one that does not know that wish leaves them, and says nothing. Tried once, on a point of red over one of blue. */
export const turns = async () => {
  try {
    const c = document.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true}); c.width = 1; c.height = 2; g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#00f'; g.fillRect(0, 1, 1, 1);
    const im = await createImageBitmap(await new Promise(done => c.toBlob(done)), {...ASKED, imageOrientation: 'flipY'}); g.drawImage(im, 0, 0); im.close(); const [red, , blue] = g.getImageData(0, 0, 1, 1).data; return blue > red;
  } catch { return false; }
};
/* A file decoded beside the main thread, its rows turned when `flip`, no larger than `size` = [w, h] if given; null where the browser cannot. */
export async function decoded(blob, flip, size) {
  if (!await (sound ??= turns())) return null;
  try { return await createImageBitmap(blob, {...ASKED, ...flip && {imageOrientation: 'flipY'}, ...size && {resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'high'}}); } catch (e) { console.warn('not decoded', e.message); return null; }
}
// Pictures decoded that wait for the card. Where no frame calls `send`, none waits.
const queue = []; let sending = false;
/* Sends pictures to the card for about `budget` milliseconds, one at least: the colours first, as a surface without its colour is what one sees. */
export function send(renderer, budget, now = () => performance.now()) {
  sending = true; const end = now() + budget;
  while (queue.length) { const k = queue.findIndex(q => q.color); renderer.initTexture(queue.splice(Math.max(0, k), 1)[0].lay()); if (now() >= end) return; }
}
/* Gives a texture its picture. A phone decodes it beside the main thread, its rows as the texture wants them and, given `size` = [w, h], no larger than that: a frame that met it undecoded would stand still for that. One it cannot decode so is shown as a computer does. */
export async function dress(t, url, size) {
  if (!PHONE) { const im = await picture(url); t.dispose(); return show(t, im); }
  const beside = await decoded(await (await get(url)).blob(), t.flipY, size), im = beside ?? await picture(url);
  const lay = () => { t.dispose(); if (beside) t.flipY = false; show(t, im); return t; }; if (!sending) lay(); else await new Promise(done => queue.push({color: t.colorSpace === THREE.SRGBColorSpace, lay: () => { done(); return lay(); }}));
}
// A texture that shows its picture as soon as it is there; asked for once `after` is settled; `size` as for `dress`.
export function texture(url, after, size) {
  const t = new THREE.Texture(); Promise.resolve(after).then(() => dress(t, url, size)).catch(e => console.warn(e.message)); return t;
}
