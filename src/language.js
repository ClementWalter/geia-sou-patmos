// Words of the page and the game, in the walker's language.
import {get} from './get.js';
const SAVE = 'patmos-langue'; let text = {fr: {}}, lang = 'fr';
// Language asked in the address, else kept from last time, else the browser's, else English.
function wished() {
  let kept; try { kept = localStorage.getItem(SAVE); } catch { /* the browser's language will do */ }
  return [new URLSearchParams(location.search).get('lang'), kept, ...navigator.languages.map(l => l.slice(0, 2)), 'en'].find(l => l in text);
}
export const t = (key, values = {}) => (text[lang][key] ?? key).replace(/{(\w+)}/g, (_, k) => values[k]);
// The current language's side of a {fr, en, el} text.
export const own = o => o[lang];
export const greek = () => lang === 'el';
const listeners = [];
export const onLanguage = f => listeners.push(f);
function apply(l) {
  lang = l; document.documentElement.lang = l; document.title = t('tab');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  const menu = document.querySelector('#lang'); menu.value = l; menu.setAttribute('aria-label', t('language')); listeners.forEach(f => f());
}
export async function loadLanguage() {
  text = await (await get('data/text.json')).json(); const menu = document.querySelector('#lang');
  menu.replaceChildren(...Object.entries(text).map(([l, w]) => Object.assign(new Option(w.name, l), {lang: l})));
  menu.addEventListener('change', () => { try { localStorage.setItem(SAVE, menu.value); } catch { /* asked again next time */ } apply(menu.value); menu.blur(); });
  menu.hidden = false; apply(wished());
}
