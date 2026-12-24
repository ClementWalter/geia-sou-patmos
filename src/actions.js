// What the walker can do here and now: the prompt that names it, the talk with people, what is carried, the place asked for.
import * as THREE from 'three';
import {V} from './world.js';
import {t, own, onLanguage} from './language.js';

const $ = q => document.querySelector(q), el = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const HIGH = 2.2, SHOWN = 3;

// --- Offers --------------------------------------------------------------------
// An offer is {at: () => [x, y, z] | null, reach, verb, name: () => {n} of the verb's words, when: () => bool, act, in, mark, high, last}. Near ones are listed, the first is under key E; one that is `last` comes after the others.
// `in` lists the ways of moving it is made to (on foot alone by default, null for all); `high` is the height of its dot, `mark: false` leaves the dot out.
const offers = new Set(); let near = [], chosen = null, drawn = '', walker = null;
export function offer(o) { offers.add(o); return () => { offers.delete(o); if (chosen === o) chosen = null; near = near.filter(n => n !== o); }; }
export const nearby = () => near;
// Lists what is within reach, what the walker faces first; the choice holds while it stays within reach.
export function look(me) {
  walker = me; near = [];
  if (!talking()) for (const o of offers) {
    if (o.in !== null && !(o.in ?? [null]).includes(me.way) || o.when && !o.when()) continue; const p = o.at(); if (!p) continue; const dx = p[0] - me.x, dy = p[1] - me.y, d = Math.hypot(dx, dy); if (d > (o.reach ?? 2.5) || Math.abs(p[2] - me.z) > HIGH) continue;
    o.spot = p; o.far = d * (1.4 - .6 * (d < .01 ? 1 : (-Math.sin(me.face) * dx + Math.cos(me.face) * dy) / d)) + (o.last?.() ? 1e3 : 0); near.push(o);
  }
  near.sort((a, b) => a.far - b.far);
  // Of those that say the same, such as two chairs, the one faced stands for all.
  const said = new Set(); near = near.filter(o => { const w = words(o).join(); return !said.has(w) && said.add(w); });
  if (!near.includes(chosen)) chosen = null; list();
}
const first = () => chosen ?? near[0];
export function next() { if (near.length > 1) { chosen = near[(near.indexOf(first()) + 1) % near.length]; list(); } }
// What is within reach is looked for again at once: an act may take one off a boat, or change what is offered.
export function act() { const o = first(); if (o) { o.act(); drawn = ''; look(walker); } return !!o; }

// Verb and name of an offer, as they stand now.
const words = o => [typeof o.verb === 'function' ? o.verb() : o.verb, o.name?.() ?? ''];
const line = (key, verb, n) => [el('kbd', {textContent: key, className: 'keyed'}), t(verb, {n})];
function list() {
  const one = first(), rows = one ? [one, ...near.filter(o => o !== one)].slice(0, SHOWN) : [], used = pocket.ready(), said = rows.map(words), now = JSON.stringify([said, used, document.documentElement.lang]); if (now === drawn) return; drawn = now;
  $('#actions').replaceChildren(...rows.map((o, i) => { const b = el('button', {className: i ? 'other' : 'first'}, ...line(i ? 'Tab' : 'E', ...said[i])); b.addEventListener('click', () => { b.blur(); chosen = o; act(); }); return b; }),
    ...(used ? [(() => { const b = el('button', {className: 'other'}, ...line('G', pocket.uses[used].verb)); b.addEventListener('click', () => { b.blur(); pocket.use(); }); return b; })()] : []));
  crowd();
}
/* Lifts the card of the words above the prompt while the prompt, which grows from the middle, would reach it; to be called when either changes. */
export function crowd() {
  const c = $('#card'), p = $('#actions'); c.classList.remove('high'); if (!p.children.length) return; const {left, height} = p.getBoundingClientRect();
  if (left < c.offsetLeft + c.offsetWidth + 10) { c.style.setProperty('--over', height + 'px'); c.classList.add('high'); }
}
// A dot stands over the thing the first line speaks of.
const dot = new THREE.Vector3();
export function pointOut(camera) {
  const o = first(), s = $('#spot'); if (!o || o.mark === false) { s.hidden = true; return; }
  dot.copy(V(o.spot[0], o.spot[1], o.spot[2] + (o.high ?? 1.95))).project(camera); s.hidden = dot.z > 1 || Math.abs(dot.x) > 1 || Math.abs(dot.y) > 1; if (!s.hidden) s.style.transform = `translate(${(dot.x + 1) / 2 * innerWidth}px,${(1 - dot.y) / 2 * innerHeight}px)`;
}

// --- Talk ------------------------------------------------------------------------
// What an answer sets off: `do: 'name:argument'` calls deeds.name(argument, person).
export const deeds = {add: id => pocket.add(id), take: id => pocket.take(id)};
let talk1 = null;
export const talking = () => !!talk1;
// Id of whoever speaks, or undefined.
export const talker = () => talk1?.id;
const holds = c => !c || (c[0] === '!' ? !holds(c.slice(1)) : c.startsWith('has:') ? pocket.has(c.slice(4)) : !!tests[c]?.());
// Named conditions an answer may ask for with `if`.
export const tests = {};
// A person is {who, start: [{has, node}], nodes: {node: {line, answers: [{text, to, do, if}]}}}, as in data/people.json; the first start whose thing is carried opens the talk.
export function talk(id, person) { talk1 = {id, person}; near = []; chosen = null; list(); $('#talk').hidden = false; $('#hud').classList.add('talking'); say(person.start.find(s => !s.has || pocket.has(s.has)).node); }
export function endTalk() { if (!talk1) return; talk1 = null; $('#talk').hidden = true; $('#hud').classList.remove('talking'); }
function say(key) {
  const {person} = talk1, l = person.nodes[key]; talk1.key = key; talk1.answers = (l.answers ?? []).filter(a => holds(a.if)); if (!talk1.answers.length) talk1.answers = [{text: null, to: null}];
  $('#talk').replaceChildren(el('b', {textContent: own(person.who)}), el('p', {textContent: own(l.line)}), el('ol', {}, ...talk1.answers.map((a, i) => { const b = el('button', {}, el('kbd', {textContent: i + 1, className: 'keyed'}), a.text ? own(a.text) : t('goOn')); /* The second click of a double one would answer the next line unread. */ b.addEventListener('click', ev => { if (ev.detail < 2) answer(i); }); return el('li', {}, b); })),
    (() => { const x = el('button', {className: 'close', textContent: '×'}); x.setAttribute('aria-label', t('do_close')); x.addEventListener('click', endTalk); return x; })());
}
export function answer(i) {
  const a = talk1?.answers[i]; if (!a) return; const {person} = talk1; if (a.do) { const [name, ...rest] = a.do.split(':'); deeds[name]?.(rest.join(':'), person); }
  if (!talk1) return; if (a.to) say(a.to); else endTalk();
}
// Keys while someone speaks; every key of the walk waits.
export function talkKey(code) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (n) answer(n[1] - 1); else if (code === 'Escape') endTalk(); else if ((code === 'KeyE' || code === 'Enter' || code === 'Space') && talk1.answers.length === 1) answer(0); }

// --- Pocket ------------------------------------------------------------------------
const held = new Map();
export const pocket = {
  // What key G does with a thing: {verb, act}.
  uses: {},
  add(id, n = 1) { held.set(id, (held.get(id) ?? 0) + n); show(); }, has: id => held.has(id), all: () => [...held],
  take(id) { if (!held.has(id)) return false; const n = held.get(id) - 1; if (n) held.set(id, n); else held.delete(id); show(); return true; },
  fill(list) { held.clear(); for (const [id, n] of list ?? []) held.set(id, n); show(); },
  ready: () => [...held.keys()].reverse().find(id => pocket.uses[id]), use() { const id = pocket.ready(); if (id) { pocket.uses[id].act(id); list(); } return !!id; }
};
function show() { drawn = ''; $('#pocket').replaceChildren(...[...held].map(([id, n]) => el('li', {textContent: t('it_' + id) + (n > 1 ? ` × ${n}` : '')}))); }

// --- Place asked for ---------------------------------------------------------------
let wanted = null;
// The place someone showed the way to: {x, y, n: {fr, en, el}, r}; it goes before the next stage of the tour until reached.
export function guide(place) { wanted = place; }
export const guided = () => wanted;
// A mark with `done(me)` goes once that holds, without a word.
export function arrived(me) { if (wanted?.done?.(me)) wanted = null; if (!wanted || Math.hypot(wanted.x - me.x, wanted.y - me.y) > (wanted.r ?? 8)) return null; const w = wanted; wanted = null; return w; }

onLanguage(() => { show(); if (talk1) say(talk1.key); });
