// Human gait: joint angles over a stride, from heel strike to heel strike of the same foot.
const RAD = Math.PI / 180;
// Degrees at every tenth of the stride. Hip and knee: flexion; ankle: toes up.
export const GAIT = {
  walk: {hip: [28, 24, 13, 3, -6, -11, -3, 14, 27, 31], knee: [4, 15, 14, 8, 5, 12, 38, 61, 46, 13], ankle: [0, -4, 4, 8, 11, 3, -17, -8, 1, 2]},
  run: {hip: [38, 32, 18, 2, -9, -12, 6, 32, 50, 48], knee: [18, 42, 38, 22, 18, 45, 90, 108, 70, 28], ankle: [4, 16, 22, 8, -20, -26, -14, -2, 4, 6]},
};
// Smooth periodic reading of a table at t, in strides.
export function read(table, t) {
  const n = table.length, u = (t - Math.floor(t)) * n, i = Math.floor(u) % n, f = u - Math.floor(u), [a, b, c, d] = [-1, 0, 1, 2].map(k => table[(i + k + n) % n]);
  return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}
// Hip, knee and ankle angles (rad) of a leg at t; `amount` 0 at rest to 1 at pace, `run` 0-1.
export function leg(t, amount, run) {
  const at = k => RAD * amount * (read(GAIT.walk[k], t) * (1 - run) + read(GAIT.run[k], t) * run);
  return {hip: at('hip'), knee: at('knee'), ankle: at('ankle')};
}
