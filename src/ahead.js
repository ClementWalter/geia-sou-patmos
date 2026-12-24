// Things that need nothing of the island, made while it is still on its way over the line.
const plans = [], made = new Map();
export const plan = (key, make) => { plans.push([key, make]); };
// A thing planned under `key`, given once; one not made yet is made now by `make`.
export function take(key, make) {
  if (made.has(key)) { const thing = made.get(key); made.delete(key); return thing; }
  const k = plans.findIndex(p => p[0] === key); if (k >= 0) plans.splice(k, 1); return make();
}
export const has = key => made.has(key);
// Makes one after the other, the page free to breathe in between, until `until` is settled; what is left then is made when asked for.
export async function work(until, breathe = () => new Promise(r => setTimeout(r))) {
  let over = false; const end = () => { over = true; }; until.then(end, end);
  for (await breathe(); !over && plans.length; await breathe()) { const [key, make] = plans.shift(); try { made.set(key, make()); } catch (e) { console.error(e); } }
}
