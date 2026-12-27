// Trees set one by one after the aerial photo: [x, y, radius of the crown, species, height, tint, bearing]; and woods where one species reigns.
import {hash, inPoly} from './world.js';
import {MILLS, bare} from './places/mills.js';
import {clear as CAVE} from './places/cave.js';

const row = (n, x0, y0, x1, y1, r, kind = 'tamarisk') => Array.from({length: n}, (_, k) => { const t = n > 1 ? k / (n - 1) : 0; return [x0 + (x1 - x0) * t + 1.6 * (hash(k, x0) - .5), y0 + (y1 - y0) * t + 1.6 * (hash(k, y0) - .5), r * (.8 + .4 * hash(k, x0, 2)), kind]; });
// Dry grass over an outline, one tuft in each `gap` metres; few and low where `trodden(x, y)` nears 1.
const meadow = (pts, gap, trodden, tall = 1) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), out = [];
  for (let i = Math.floor(Math.min(...xs) / gap); i * gap < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / gap); j * gap < Math.max(...ys); j++) {
    const x = (i + hash(i, j, 71)) * gap, y = (j + hash(i, j, 72)) * gap, h = hash(i, j, 73), b = trodden(x, y); if (!inPoly(x, y, pts) || hash(i, j, 75) <= .96 * b || MILLS.some(([u, v]) => Math.hypot(x - u, y - v) < 6)) continue;
    out.push([x, y, tall * (.3 + .28 * hash(i, j, 74)) * (1 - .55 * b), h < .6 || b > .5 ? 'grass' : h < .93 ? 'oats' : h < .97 ? 'twigs' : 'spurge']);
  } return out;
};
// Low bushes over an outline, one in each `gap` metres.
// Tints of leaves: turned at the end of summer, or dark and well watered.
const RUST = [1.75, 1.08, .75], GOLD = [1.75, 1.45, .75], DEEP = [.76, .84, .66], NIGHT = [.66, .76, .7], RED = [.85, .7, .2], SUNNY = [1.5, 1.34, .55];
// The dusty dark of the trees seen from Profitis Ilias.
const DUSK = [.5, .56, .54];
const bushes = (pts, gap, kinds, lo, hi) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), out = [];
  for (let i = Math.floor(Math.min(...xs) / gap); i * gap < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / gap); j * gap < Math.max(...ys); j++) { const x = (i + hash(i, j, 81)) * gap, y = (j + hash(i, j, 82)) * gap; if (inPoly(x, y, pts)) out.push([x, y, lo + (hi - lo) * hash(i, j, 83), kinds[Math.floor(hash(i, j, 84) * kinds.length)]]); }
  return out;
};
// Bushes gathered in some squares of 9 m and not in others, each as high as its own draw from `low` to `top` metres, in dusk tint.
const clumps = (pts, gap, kinds, share, low, top) => bushes(pts, gap, kinds, 1.4, 2.4).filter(([x, y]) => hash(Math.floor(x / 9), Math.floor(y / 9), 86) < share)
  .map(([x, y, r, kind]) => [x, y, r, kind, low + (top - low) * hash(Math.round(x * 9), Math.round(y * 9), 89), DUSK]);
// Whether a crown at (x, y) hangs over the bare rock before the door of the Cave.
const onRock = ([x, y, r]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => inPoly(x + u * (r + .4), y + v * (r + .4), CAVE[0]));
const MILL_HILL = [[-1150, -1462], [-1128, -1428], [-1092, -1424], [-1064, -1432], [-1064, -1462], [-1080, -1500], [-1112, -1506], [-1138, -1492]];
// The slope east of Chora, before the terraces: high dry grass between low round bushes.
const SLOPE = [[-1000, -1290], [-1045, -1250], [-1190, -1300], [-1150, -1385], [-1090, -1425], [-1045, -1435]];
const GLADE = [[-824, 1850], [-800, 1845], [-795, 1868], [-799, 1880], [-820, 1878]];
export const PLANTED =  [
  // The palm at the head of the beach of Grikos.
  [-148.5, -2222.8, 2.9, 'palm', 3.9], [-148.7, -2222.9, 2.5, 'palm', 3.2, undefined, 2.4],
  // A dark bush at its foot.
  [-147.9, -2223.3, 1.5, 'mastic', 1.5], [-149.5, -2222.3, 1.2, 'mastic', 1.2],
  // Round grey-green tamarisks behind the quay of Grikos.
  [-52, -2178, 2.8, 'tamariskRound', 5], [-47, -2184, 2.4, 'tamariskRound', 4.4], [-57, -2171, 3, 'tamariskRound', 5.4], [-41, -2174, 2.6, 'tamariskRound', 4.8],
  ...meadow(SLOPE, 1.5, () => 0, 1.7),
  // The hill of the mills.
  ...meadow(MILL_HILL, .85, bare),
  // Dark clumps of cypresses and round crowns scattered over the south side of Chora, none of one height.
  ...clumps([[-1540, -1690], [-1430, -1683], [-1430, -1728], [-1530, -1738]], 3.2, ['cypress', 'cypress', 'carob'], .45, 4, 13),
  ...clumps([[-1402, -1690], [-1360, -1688], [-1362, -1726], [-1402, -1728]], 2.6, ['cypress', 'cypress', 'fig'], .3, 4, 11),
  // None against the north-east front of the monastery.
  ...clumps([[-1560, -1665], [-1490, -1560], [-1330, -1560], [-1300, -1680], [-1450, -1682], [-1545, -1695]], 4.5, ['carob', 'carob', 'cypress', 'fig', 'pine'], .3, 4, 9).filter(([x, y]) => x < -1362 || y < -1586),
  ...clumps([[-1650, -1640], [-1620, -1470], [-1480, -1420], [-1440, -1580], [-1540, -1680]], 4.5, ['carob', 'carob', 'cypress', 'fig', 'pine'], .3, 4, 9),
  // Trees between the houses of the northern terraces of Agriolivado.
  // The flat between the foot of the road and the sand of Agriolivado, too low for a wood.
  ...bushes([[-806, 1975], [-796, 1925], [-745, 1888], [-718, 1900], [-722, 1930], [-762, 1962], [-790, 1986]], 5.6, ['tamarisk', 'olive', 'carob', 'pine', 'tamariskTall', 'tamarisk'], 1.8, 3.8),
  // Two dark clumps of cypresses at the left, and the straw field beside them.
  ...[[-821, 1941, 2.2, 13], [-819, 1942.4, 1.8, 11], [-822, 1943.8, 1.7, 9.5], [-828, 1968, 2, 12], [-826, 1969.2, 1.7, 10]].map(([x, y, r, high]) => [x, y, r, 'cypress', high, [.6, .66, .7]]),
  ...meadow([[-840, 1938], [-806, 1932], [-796, 1962], [-828, 1976]], 1.9, () => 0, 1.3),
  ...bushes([[-720, 2230], [-720, 2330], [-520, 2330], [-520, 2230]], 11, ['carob', 'olive', 'carob', 'pine', 'cypress'], 2.2, 3.6),
  // Dark crowns at the edge of the road of Chora, on both sides of the view over Skala.
  [-1480.4, -1424.9, 2.6, 'mastic', 2.0], [-1476.7, -1425.5, 1.9, 'mastic', 1.5], [-1483.9, -1423.2, 2.6, 'pine', 4.6], [-1467.6, -1424.1, 2.4, 'mastic', 3], [-1464.7, -1423.3, 3, 'pine', 6.5], [-1461.7, -1419.0, 3.2, 'pine', 8],
  // Petra and Kalikatsou.
  ...[[-26, -2928, 2.8, 'tamariskRound', 4], [-10, -2915, 1.7, 'tamariskRound', 2.4], [-53, -2921, 2.8], [-70, -2935, 3.4], [-82, -2939, 3], [-92, -2939, 3.6], [-101, -2939, 2.6], [-109, -2939, 3.6], [-122, -2935, 3], [-131, -2931, 2.6], [-42, -2962, 3.2]],
  // Figs and dark trees between the garden walls at the south foot of the fortress, lower than its walls.
  ...row(6, -1401, -1622.4, -1371, -1627.6, 1.7, 'fig'), ...row(6, -1398, -1627.6, -1366, -1630.4, 1.7, 'carob'), ...row(7, -1421, -1631.5, -1358, -1635.4, 1.9, 'fig'), ...row(7, -1394, -1617.6, -1369, -1623.4, .9, 'mastic'),
  // The slope beside the door of the Cave, thick with low bushes.
  ...bushes([[-1692, -1010], [-1650, -1012], [-1648, -968], [-1690, -964]], 2.65, ['mastic', 'mastic', 'spurge', 'mastic', 'oleander', 'thyme'], .6, 1.05),
  ...bushes([[-1661, -992], [-1658, -999], [-1677, -1008], [-1681, -1001]], 1.5, ['mastic', 'spurge', 'mastic', 'twigs', 'bougainvillea', 'mastic'], .5, .85).map(p => p[3] === 'bougainvillea' ? [...p, undefined, RED] : p),
  [-1662, -1000, 1.1, 'bougainvillea', undefined, RED], [-1664, -1003, 1.3, 'bougainvillea', undefined, RED], [-1666, -1006, 1.1, 'bougainvillea', undefined, RED], [-1667.5, -1001, 1.1, 'bougainvillea', undefined, RED], [-1669, -1004.5, 1.2, 'bougainvillea', undefined, RED], [-1668, -992, .8, 'cypress'], [-1672, -998, .75, 'cypress'],
  // Psili Ammos: five tamarisks of unequal height grown into each other by the huts, the broadest in front, a dark one behind the awning; small loners towards the rock; then the line along the beach.
  [-1438, -4872, 7.4, 'tamariskHeads', 13.4, [.8, 1.15, .66]], [-1445, -4881, 6.5, 'tamariskHeads', 11.6, [1.05, 1.36, .76]], [-1442, -4891, 5, 'tamariskHeads', 9, [.66, .96, .6]], [-1455, -4878, 6.4, 'tamariskHeads', 12.6, [.92, 1.24, .66]], [-1462, -4870, 6, 'tamariskHeads', 10.6, [.72, 1.02, .6]], [-1449, -4893.5, 2.3, 'tamariskHeads', 4.1, [1.4, 1.36, .74]], [-1457, -4902, 1.9, 'tamarisk', 3, DEEP], [-1428, -4880.5, 2.4, 'mastic', 3.2, DEEP], [-1453.5, -4911, 2.1, 'tamarisk', 2.8, DEEP],
  ...[[-1482, -4935, 3.6], [-1476, -4953, 4.4], [-1490, -4977, 4.2], [-1489, -4997, 4.2], [-1493, -5011, 3], [-1503, -5027, 4.6], [-1515, -5043, 3.8], [-1448, -5040, 2.6]].map(([x, y, r]) => [x, y, r * 1.3]),
  // Meloi; the first tree leans over the sand.
  [-729.9, 1012.4, 8, 'tamariskTall', 11, null, 3.26],
  ...[[-732.1, 993.3, 6], [-743.8, 978.9, 7.5], [-753.6, 966.9, 6], [-765.4, 947.6, 7], [-774, 933.4, 5.5], [-784.1, 915.7, 5], [-802.7, 869.6, 5], [-809.8, 848.1, 4.5]].map(([x, y, r, tall]) => [x, y, r, 'tamariskTall', tall]), ...[[-721.5, 1018.5], [-715.5, 1025.5], [-710, 1031.4], [-704.6, 1036.8], [-698.5, 1042.4], [-692.4, 1046.9], [-687.1, 1050.5], [-680, 1055.9], [-671, 1059.5], [-662.3, 1061.1], [-651.2, 1057], [-645.1, 1053.9], [-639.6, 1050.7]].map(([x, y], k) => [x, y, 4.8 + .9 * hash(k, 79), 'tamariskRound', (k < 8 ? 7.2 : 5.8) + 1.4 * hash(k, 80)]), ...[[-634.5, 1046], [-629.5, 1041], [-624, 1036], [-618, 1030.5], [-611.5, 1025]].map(([x, y], k) => [x, y, 3 + .8 * hash(k, 86), 'tamarisk', 3.6 + 1.2 * hash(k, 87)]), [-815, 806, 3.4, 'palm'], ...row(14, -800, 928, -822, 800, 2), ...row(4, -823, 806, -823, 816, 1.3, 'oleander'),
  // Between the bare rock of the Cave and the path: a dense bush by the wall, red flowers at the foot of the rock, a dry shrub, young conifers with the harbour between them.
  [-1655.3, -994.9, 1.3, 'carob', 3.1, SUNNY], [-1656.1, -993.7, 1.2, 'mastic', 2.4, SUNNY], [-1655.7, -992.3, 1, 'mastic', 2, DEEP], [-1658.0, -995.1, 0.9, 'bougainvillea', 2.1, RED], [-1659.6, -996.3, 0.9, 'bougainvillea', 1.9, RED], [-1658.0, -992.5, 0.9, 'pineYoung', 5.2, SUNNY], [-1657.5, -993.2, 0.6, 'twigs', 3.4], [-1664.1, -998.6, 0.8, 'bougainvillea', 1.1, RED], [-1661.6, -997.5, 0.75, 'bougainvillea', 1, RED], [-1662.5, -995.8, 0.9, 'twigs', 1.5], [-1665.5, -994.9, 1.2, 'pineYoung', 4.6], [-1666.0, -986.9, 1.6, 'pineYoung', 7], [-1659.5, -986.0, 1, 'cypress', 7.5], [-1667.2, -993.4, 1.4, 'mastic', 2.2, DEEP],
  // North of the Cave's rock, where the slope drops to the harbour: a pine and a bare crown.
  [-1661, -993, 1.7, 'pine', 6.4, SUNNY], [-1656.1, -993.3, .7, 'twigs', 6.6],
  // Agriolivado: a glade of golden grass below the road, with two black cypresses and a red bougainvillea.
  ...meadow(GLADE, 1.7, () => 0, 1.6), [-808, 1856, 1.9, 'cypress', 10.5, [.6, .66, .7]], [-806.9, 1857, 1.6, 'cypress', 9.4, [.6, .66, .7]], [-803.8, 1859.5, 1.7, 'cypress', 9, [.6, .66, .7]], [-802.8, 1860.4, 1.5, 'cypress', 8, [.6, .66, .7]], [-802.5, 1869, 1.7, 'bougainvillea', 2.6],
  ...[[-769.1, 1991.1], [-769.5, 2004.5], [-767.7, 2018.7], [-766.8, 2033.6], [-764.7, 2048.3], [-763.3, 2063.3], [-760.6, 2078.4], [-755.9, 2093.1], [-749.5, 2108.2], [-740.4, 2121.3], [-731.1, 2133.1], [-721.9, 2144.7], [-712.9, 2156.4], [-703, 2168.4], [-692.2, 2179.2], [-681.5, 2189.9], [-669.6, 2199.8], [-659.3, 2209.7], [-649.6, 2219.4], [-634.6, 2230.3]].filter(([, y]) => Math.sin(y * .085) + .6 * Math.sin(y * .23 + 79) > .4).map(([x, y], k) => [x, y, 4.4 + 1.2 * hash(k, 77), 'tamariskRound', 7.6 + 2.4 * hash(k, 76), [.8, .86, .78]]),
  ...[[-776.4, 2007.6], [-774.1, 2025.2], [-772.5, 2043.5], [-769.3, 2070.2], [-761.5, 2098.3], [-751.8, 2117.7], [-740.5, 2132.9], [-729.3, 2147], [-693, 2188.4], [-678.6, 2202], [-666.3, 2212.6], [-654.4, 2224.5]].filter(([, y]) => Math.sin(y * .085) + .6 * Math.sin(y * .23 + 80) > .4).map(([x, y], k) => [x, y, 3.7 + 1 * hash(k, 78), 'tamariskRound', 5.6 + 2 * hash(k, 81), [.8, .86, .78]]), ...row(19, -795, 2120, -790, 2225, 3.4), ...[[-718, 2205, 7], [-722, 2172, 5], [-790, 2045, 7], [-788, 2030, 7], [-792, 2015, 7], [-782, 2005, 7], [-815, 1890, 1.2, 'cypress'], [-822, 1895, 1.3, 'cypress'], [-828, 1885, 1.1, 'cypress']],
  // Kampos: tamarisks of the beach, the dark pine north of the church, olives by its middle door.
  // Church of Kampos: two old pines over low ones make a dark mass from the ground up, behind the line of the front.
  [-701.6, 3269, 5.9, 'pineOld', 11.5, NIGHT], [-703.6, 3274, 6, 'pineOld', 12.5, NIGHT], ...[[-703.8, 3268.2, 2.6, 4.8], [-699, 3267.6, 2.6, 4.4], [-706, 3272.4, 3, 5.4], [-708, 3277.4, 3.2, 5.2]].map(([x, y, r, tall]) => [x, y, r, 'pineLow', tall, [.36, .36, .56]]),
  [-705.5, 3259.3, .6, 'olive', 1.8], [-706.4, 3255.8, .6, 'olive', 1.8], ...[[58, 3028, 6], [66, 3032, 6], [100, 3052, 5], [113, 3063, 5], [122, 3066, 5], [130, 3070, 5], [142, 3083, 5], [158, 3092, 5], [168, 3098, 5], [178, 3104, 5], [188, 3110, 5], [198, 3118, 5], [220, 3135, 6], [240, 3150, 5], [274, 3158, 6], [318, 3158, 5], [50, 3046, 7], [172, 3130, 7]],
  // Lambi.
  ...[[870, 4935], [880, 4925], [897, 4905], [905, 4897], [928, 4876], [965, 4862], [975, 4857], [985, 4850], [1000, 4842]].map(p => [...p, 2.5]), ...[[1004, 4810, 5], [790, 5055, 7], [800, 5068, 7], [812, 5045, 7], [818, 5020, 7], [820, 5005, 7]].map(([x, y, q]) => [x, y, q, 'tamarisk', undefined, [.55, .58, .66]]),
  // Vagia.
  ...[[843, 3026, 8.5, 'tamariskRound', 7.8], [832, 3044, 5], [794, 3040, 5], [682, 3042, 6], [704, 3050, 5]], ...row(20, 712, 3036, 770, 3044, 1.6), ...row(11, 816, 3041, 772, 3046, 3, 'tamariskRound'), ...row(16, 815, 3050, 860, 3034, 1.6),
  // Low round crowns on the open slope under the southern houses of Chora, clear of the lane east of it and low enough to leave the walls in view.
  ...bushes([[-1443, -1677], [-1421, -1682], [-1412, -1697], [-1409, -1713], [-1409, -1730], [-1416, -1746], [-1448, -1746]], 3.2, ['carob', 'fig', 'olive', 'carob', 'mastic', 'fig'], 1.6, 2.9).map(p => { const q = hash(Math.round(p[0] * 9), Math.round(p[1] * 9), 90); return [...p, 2 + .75 * p[2], q < .08 ? RUST : q < .26 ? GOLD : undefined]; }),
].filter(p => !onRock(p));
// Ground where only the trees set one by one stand: the view from the door of the Cave over the harbour, the hill of the mills.
export const OPEN = [MILL_HILL,
  // Views kept clear: the bay of Agriolivado from its road, the walls of the monastery from the south, Skala from the road of Chora, the monastery and the school from the road below Patmias.
  [[-1803, -781], [-1795, -778], [-1758, -862], [-1776, -868]],
  [[-765, 1825], [-755, 1825], [-722, 1905], [-775, 1905]], [[-1458, -1758], [-1448, -1765], [-1390, -1690], [-1432, -1670]], [[-1476, -1435], [-1466, -1435], [-1456, -1370], [-1500, -1370], [-1490, -1425]], [[-1701, -1187.5], [-1706, -1191.5], [-1671, -1247], [-1653, -1232]],
  GLADE,
  // Dry fields across the trees behind the beach of Agriolivado.
  [[-850, 2026], [-740, 2036], [-740, 2060], [-850, 2052]], [[-830, 2096], [-690, 2108], [-690, 2132], [-830, 2122]], [[-790, 2176], [-650, 2180], [-650, 2204], [-790, 2202]], [[-1690, -1006], [-1666, -1014], [-1650, -1014], [-1653, -962], [-1694, -962]]];
// Olive, grey-green and dark, side by side.
const MIXED = {tints: [[.62, .7, .6], [.8, .82, .95], [.5, .6, .55], [.78, .74, .5]]}, LOWER = {...MIXED, top: 6};
// [outline, species in equal shares, metres between trees, least and greatest radius of a crown, {tints: one drawn for each tree, patch: [metres across, bare share] of groups with open ground between, top: greatest height, high: [least, greatest] height, the width following it, with a tree missing here and there}].
export const WOODS = [
  [SLOPE, ['mastic', 'carob', 'mastic', 'olive', 'mastic', 'spurge'], 6.5, .9, 1.8],
  // Agriolivado: bands of tall trees around the farms and the clump by the shore, fields open between them.
  [[[-815, 1880], [-712, 1877], [-712, 1854], [-815, 1857]], ['olive', 'pineOld', 'tamarisk', 'carob', 'pine', 'olive'], 4.2, 2, 3.8, LOWER],
  [[[-787, 1851], [-700, 1849], [-700, 1838], [-787, 1840]], ['pine', 'olive', 'carob', 'tamariskRound'], 4.8, 2.1, 3.4, LOWER],
  [[[-742, 1896], [-665, 1892], [-665, 1874], [-708, 1874], [-742, 1882]], ['tamariskRound', 'olive', 'pineOld', 'pine'], 4.8, 2.1, 3.5, LOWER],
  [[[-802, 2046], [-774, 2046], [-774, 1984], [-790, 1984], [-802, 2010]], ['tamariskTall', 'carob', 'pine', 'tamarisk'], 5.5, 2, 4.6, {patch: [26, .4]}],
  // The belt behind the beach of Agriolivado, several trees deep.
  [[[-784, 2046], [-776, 2085], [-760, 2125], [-722, 2170], [-672, 2222], [-690, 2240], [-742, 2190], [-784, 2138], [-802, 2085], [-804, 2046]], ['tamarisk', 'carob', 'tamariskTall', 'pine', 'olive', 'tamariskRound'], 4.6, 1.7, 5.4, {...MIXED, patch: [34, .44]}],
  // North of the bay: the grove up the gully, then clumps on the terraces among the houses; gardens above the south shore.
  [[[-694, 2302], [-652, 2298], [-612, 2352], [-596, 2432], [-642, 2440], [-686, 2378]], ['carob', 'pine', 'olive', 'carob', 'tamariskRound'], 5.6, 2.2, 3.8, MIXED],
  [[[-648, 2238], [-560, 2228], [-482, 2242], [-466, 2320], [-548, 2388], [-606, 2344], [-640, 2290]], ['carob', 'olive', 'mastic', 'carob', 'pine'], 6, 1.8, 3.4, {...MIXED, patch: [24, .42]}],
  [[[-872, 1902], [-838, 1900], [-834, 1996], [-852, 2002]], ['olive', 'carob', 'pine', 'tamarisk', 'fig'], 5.4, 1.8, 3.4, {...LOWER, patch: [18, .35]}],
  // Meloi, the slope behind the beach.
  [[[-690, 1190], [-650, 1130], [-600, 1110], [-540, 1110], [-520, 1040], [-560, 1020], [-620, 1070], [-680, 1150]], ['pineLow', 'pineLow', 'pine', 'pineLow', 'mastic'], 3.6, 1.5, 4.4, {tints: [[.7, .78, .7], [.85, .85, .75], [1, .95, .7]], patch: [17, .4]}],
  // The grove of Chora below the fortress, on the side of Profitis Ilias: cypresses rise here and there out of round crowns.
  [[[-1460, -1681], [-1413, -1687], [-1408, -1728], [-1446, -1722], [-1482, -1720], [-1478, -1704]], ['cypress', 'pine', 'cypress', 'carob', 'cypress', 'fig', 'cypress', 'cypress'], 4.6, 1.4, 3, {tints: [DUSK.map(v => .72 * v)]}],
  // The dark mass between and below the southern houses.
  [[[-1400, -1712], [-1270, -1682], [-1258, -1730], [-1300, -1775], [-1400, -1772]], ['carob', 'pine', 'fig', 'carob', 'olive'], 4.4, 1.9, 3.3],
  [[[-1484, -1722], [-1400, -1730], [-1400, -1772], [-1484, -1768]], ['carob', 'pine', 'carob', 'fig', 'olive'], 4.8, 1.9, 3.2],
  // The gardens under the south foot of the fortress.
  [[[-1352, -1628], [-1340, -1610], [-1320, -1603], [-1298, -1612], [-1300, -1645], [-1350, -1642]], ['pine', 'carob', 'fig', 'pine', 'fig'], 4.4, 1.9, 3.3],
  [[[-1455, -1612], [-1400, -1606], [-1352, -1612], [-1352, -1632], [-1400, -1630], [-1452, -1628]], ['fig', 'carob', 'fig', 'olive'], 5.5, 1.5, 2.6],
  // The terrace between the foot of the fortress and the first houses south of it.
  [[[-1426, -1612], [-1385, -1626], [-1378, -1646], [-1412, -1644], [-1430, -1628]], ['carob', 'fig', 'carob', 'pine', 'olive', 'carob'], 2.8, 1.8, 2.9],
  // The green mass under the mansions of Chora, on both sides of the road and above it.
  [[[-1378, -1500], [-1345, -1505], [-1285, -1524], [-1240, -1535], [-1285, -1549], [-1340, -1537], [-1380, -1516]], ['carob', 'fig', 'pine', 'carob', 'olive'], 4.2, 2, 3.4],
  [[[-1500, -1430], [-1440, -1449], [-1340, -1486], [-1290, -1504], [-1350, -1496], [-1400, -1483], [-1472, -1465]], ['pine', 'eucalyptus', 'carob', 'pine', 'eucalyptus'], 4.4, 1.3, 4.5, {high: [3, 9]}],
  [[[-1480, -1398], [-1250, -1400], [-1250, -1492], [-1330, -1480], [-1440, -1438]], ['carob', 'pine', 'carob', 'eucalyptus', 'pine'], 4.6, 1.3, 4.5, {high: [3, 9]}],
  // Trees below the road that comes down to Agriolivado.
  [[[-928, 1786], [-885, 1764], [-790, 1800], [-782, 1850], [-805, 1965], [-895, 1900]], ['olive', 'pineOld', 'carob', 'tamariskRound', 'pine', 'olive', 'carob'], 4.8, 2, 3.4, LOWER],
  // Pines around the Cave and Patmias.
  [[[-1785, -850], [-1610, -860], [-1555, -1150], [-1745, -1155]], ['pine', 'pine', 'pineYoung', 'pine', 'pine', 'carob'], 4.7, 2.2, 3.8],
];
