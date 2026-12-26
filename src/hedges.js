// Hedges and low scrub on the plain behind the beach of Agriolivado, drawn on the aerial photo. Metres, x east, y north.
import {world, ground, inPoly, onRoad, blocked, shore, hash} from './world.js';

// Species drawn in equal shares, and their tint: hedges read dark against the straw of the fields.
const KINDS = {TALL: ['carob', 'mastic', 'pineLow', 'carob', 'olive'], LOW: ['mastic', 'mastic', 'carob'], BELT: ['tamariskRound', 'carob', 'tamariskRound', 'olive']}, DARK = [.62, .72, .6], DRAB = [.95, .9, .78];
// [line, species, mean radius of a bush, metres between two].
export const HEDGES = [
  // Crowns that close the row of tamarisks behind the beach, just inland of their trunks.
  [[[-774, 1994], [-772, 2034], [-767, 2066], [-760, 2095], [-746, 2124], [-727, 2147]], 'BELT', 3.4, 3.4],
  [[[-698, 2183], [-675, 2204], [-655, 2224], [-641, 2235]], 'BELT', 3.2, 3.4],
  // Beside the track from the shore to the farms, tall and closed.
  [[[-786, 2229], [-789, 2206], [-789, 2174], [-792, 2152], [-795, 2122], [-797, 2097]], 'TALL', 2.6, 2.3],
  // Along the wall south of the ploughed fields.
  [[[-877, 2244], [-849, 2253], [-815, 2262], [-778, 2273]], 'LOW', 1.3, 3],
  // On the bend of the track.
  [[[-772, 2268], [-775, 2254], [-782, 2237]], 'LOW', 1.5, 2.4],
  // Beside the track to the north.
  [[[-717, 2329], [-723, 2313], [-735, 2293], [-749, 2281], [-761, 2271]], 'TALL', 2.4, 3.6],
  // Round the farm in the north-west.
  [[[-904, 2326], [-891, 2317], [-878, 2324]], 'TALL', 3, 3],
  // West edge of the ploughed field.
  [[[-928, 2286], [-927, 2273], [-918, 2257], [-911, 2239]], 'LOW', 1.6, 4],
  // Along the lane to the farm.
  [[[-885, 2137], [-866, 2127], [-859, 2113], [-853, 2102]], 'LOW', 1.9, 3],
  // Along the wall north of the bend of the road.
  [[[-845, 2100], [-825, 2098], [-798, 2096]], 'LOW', 1.4, 2.4],
  // Round the garden south of the car park, dense along the road.
  [[[-803, 2039], [-814, 2044], [-832, 2034], [-851, 2030]], 'TALL', 2.2, 2.4],
  [[[-854, 2025], [-852, 2007], [-861, 1990], [-861, 1975], [-869, 1958]], 'TALL', 2.4, 2.4],
  // The path to the shore north of the beach.
  [[[-622, 2273], [-634, 2264], [-643, 2259], [-649, 2252]], 'TALL', 2.4, 2.2],
  // Trees above it.
  [[[-664, 2325], [-652, 2320], [-639, 2317]], 'TALL', 3, 3.4],
  [[[-628, 2295], [-622, 2285], [-619, 2279]], 'TALL', 2.6, 2.8],
  // Rows of dark bushes on the terraces north of the bay.
  [[[-592, 2297], [-583, 2286], [-572, 2276], [-558, 2266]], 'LOW', 2.6, 3.6],
  [[[-566, 2297], [-558, 2287], [-553, 2279]], 'LOW', 2.4, 3.6],
  [[[-558, 2258], [-550, 2247], [-546, 2234]], 'LOW', 2.4, 4],
  [[[-542, 2254], [-534, 2245], [-528, 2238]], 'LOW', 2.2, 4],
  [[[-614, 2302], [-609, 2314], [-601, 2312]], 'LOW', 2.4, 4],
  [[[-579, 2250], [-574, 2241]], 'LOW', 2.4, 3.4],
  [[[-574, 2312], [-568, 2303]], 'LOW', 2.4, 4],
];
// [outline, metres between bushes, share of the places taken, species, mean radius]; low mastic when no species is given.
export const SCRUB = [
  // Orchard and bushes between the track and the beach.
  [[[-778, 2154], [-746, 2153], [-756, 2116], [-767, 2098], [-785, 2097]], 5, .75, 'TALL', 2],
  // Dark grove north of the meadow, up to the first terraces.
  [[[-668, 2336], [-633, 2337], [-625, 2304], [-653, 2312]], 4.6, .85, 'TALL', 2.9],
  [[[-629, 2336], [-533, 2339], [-532, 2314], [-598, 2308], [-626, 2318]], 5.4, .75, 'TALL', 2.6],
  // Gardens round the farm in the south.
  [[[-848, 2027], [-800, 2038], [-795, 1997], [-832, 1998]], 7, .55, 'TALL', 1.8],
  [[[-827, 1991], [-781, 1997], [-794, 1979], [-824, 1976]], 3.4, .7],
  // Edge of the car park.
  [[[-828, 2075], [-801, 2079], [-803, 2051], [-824, 2048]], 4, .6],
  // Olive-grey scrub of the open land west of the farms.
  [[[-929, 2261], [-910, 2230], [-886, 2185], [-872, 2149], [-859, 2113], [-880, 2126], [-927, 2173]], 3.6, 0.62],
  [[[-926, 2148], [-892, 2137], [-857, 2093], [-849, 2082], [-877, 2074], [-862, 2040], [-871, 2013], [-881, 1963], [-908, 1925], [-921, 1925]], 3.8, 0.55],
  // Low dark scrub on the meadow north of the taverna.
  [[[-698, 2316], [-665, 2323], [-651, 2287], [-654, 2260], [-698, 2254]], 3, 0.6],
  [[[-761, 2330], [-718, 2331], [-738, 2296], [-760, 2283], [-781, 2304]], 4, 0.4],
];

const free = (x, y) => { const z = ground(x, y); return z > .8 && shore(x, y) > 10 && !onRoad(x, y, .8) && !blocked(x, y, z, .5); };
// A bush on a wall or a track stands beside it instead: steps to either side of the line, metres.
const ASIDE = [0, 1.3, -1.3, 2.6, -2.6, 4, -4];
/* Every bush as an entry of `world.planted`: [x, y, radius, 0, 0, 0, species, tint, height]. Uneven in size and place, with a gap here and there. */
export function bushes() {
  const out = [];
  HEDGES.forEach(([line, kinds, r, gap], h) => { for (let k = 1; k < line.length; k++) {
    const [p, q] = [line[k - 1], line[k]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / gap)), K = KINDS[kinds];
    for (let i = 0; i < n; i++) { const a = hash(i, k, h + 101), b = hash(i, k, h + 131), c = hash(i, k, h + 161), t = (i + .7 * a) / n, off = r * .9 * (b - .5), at = o => [p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / l * (off + o), p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / l * (off + o)], spot = ASIDE.map(at).find(P => free(...P));
      if (c > .08 && spot) out.push([...spot, r * (.65 + .7 * c), 0, 0, 0, K[Math.floor(a * 97) % K.length], DARK]); }
  } });
  SCRUB.forEach(([P, gap, share, kinds, r], s) => { const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / gap); i * gap < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / gap); j * gap < Math.max(...ys); j++) {
      // Bushes gather in drifts some 20 m across.
      const x = (i + hash(i, j, 171)) * gap, y = (j + hash(i, j, 172)) * gap, drift = .5 + .5 * Math.sin(x * .16 + 2 * Math.sin(y * .09 + s)) * Math.sin(y * .13 + 1.6 * Math.sin(x * .11));
      if (hash(i, j, 173) < share * (.35 + 1.3 * drift) && inPoly(x, y, P) && free(x, y)) { const h = hash(i, j, 174); out.push(kinds ? [x, y, r * (.7 + .6 * h), 0, 0, 0, KINDS[kinds][Math.floor(h * 97) % KINDS[kinds].length], DARK] : [x, y, .6 + 1.1 * h ** 2, 0, 0, 0, 'mastic', DRAB]); } }
  });
  return out;
}
export function plantHedges() { (world.planted ||= []).push(...bushes()); }
// Low garden walls, pale on top, as the aerial photo shows them.
export const WALLS = [
  [[-727, 2215], [-714, 2228], [-711, 2225]],
  [[-851, 2033], [-832, 2038], [-822, 2042]],
  [[-825, 1991], [-809, 1995], [-796, 1998]],
  [[-755, 2166], [-746, 2160], [-736, 2152]],
];
