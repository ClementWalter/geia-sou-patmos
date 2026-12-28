// On a phone, large pictures are held at half their side, a group at a time: a quarter of the card's memory each.
// `?whole=` with names of groups, or `all`, leaves those as they are, to compare.
import {PHONE} from './spare.js';

const whole = new URLSearchParams(globalThis.location?.search).get('whole')?.split(',') ?? [];
// Settled once the start button is live: halving a picture costs time the start does not have.
export let open;
export const opened = new Promise(done => { open = done; });
export const halved = Object.fromEntries(['ground', 'leaves', 'island', 'bed', 'walls'].map(g => [g, PHONE && !whole.includes(g) && !whole.includes('all')]));
