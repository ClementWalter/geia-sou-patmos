// Trees set one by one after the aerial photo: [x, y, radius of the crown, species]; and woods where one species reigns.
import {hash, inPoly} from './world.js';
import {MILLS} from './places/mills.js';

const row = (n, x0, y0, x1, y1, r, kind = 'tamarisk') => Array.from({length: n}, (_, k) => { const t = n > 1 ? k / (n - 1) : 0; return [x0 + (x1 - x0) * t + 1.6 * (hash(k, x0) - .5), y0 + (y1 - y0) * t + 1.6 * (hash(k, y0) - .5), r * (.8 + .4 * hash(k, x0, 2)), kind]; });
// Dry grass over an outline, one tuft in each `gap` metres; the ground stays worn within `worn` metres of the middles.
const meadow = (pts, gap, middles, worn) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), out = [];
  for (let i = Math.floor(Math.min(...xs) / gap); i * gap < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / gap); j * gap < Math.max(...ys); j++) {
    const x = (i + hash(i, j, 71)) * gap, y = (j + hash(i, j, 72)) * gap, h = hash(i, j, 73), d = Math.min(...middles.map(([a, b]) => Math.hypot(x - a, y - b))); if (inPoly(x, y, pts) && d > worn * (1 + .5 * h)) out.push([x, y, .3 + .28 * hash(i, j, 74), h < .6 ? 'grass' : h < .93 ? 'oats' : h < .97 ? 'twigs' : 'spurge']);
  } return out;
};
const MILL_HILL = [[-1150, -1462], [-1128, -1428], [-1092, -1424], [-1064, -1432], [-1064, -1462], [-1080, -1500], [-1112, -1506], [-1138, -1492]];
export const PLANTED = [
  // The hill of the mills.
  ...meadow(MILL_HILL, .85, MILLS, 6.4),
  // Petra and Kalikatsou.
  ...[[-25, -2927, 2.7], [-10, -2915, 1.6], [-53, -2921, 2.8], [-70, -2935, 3.4], [-82, -2939, 3], [-92, -2939, 3.6], [-101, -2939, 2.6], [-109, -2939, 3.6], [-122, -2935, 3], [-131, -2931, 2.6], [-42, -2962, 3.2]],
  // Figs and dark trees between the garden walls at the south foot of the fortress, lower than its walls.
  ...row(6, -1401, -1622.4, -1371, -1627.6, 1.7, 'fig'), ...row(6, -1398, -1627.6, -1366, -1630.4, 1.7, 'carob'), ...row(7, -1421, -1631.5, -1358, -1635.4, 1.9, 'fig'), ...row(7, -1394, -1617.6, -1369, -1623.4, .9, 'mastic'),
  // The slope beside the door of the Cave.
  [-1662, -1000, 1.1, 'bougainvillea'], [-1664, -1003, 1.3, 'bougainvillea'], [-1666, -1006, 1.1, 'bougainvillea'], [-1668, -992, .8, 'cypress'], [-1672, -998, .75, 'cypress'], [-1656, -993, 1.3, 'mastic'],
  // Psili Ammos.
  ...[[-1473, -4873, 5.2], [-1458, -4868, 5.2], [-1450, -4876, 5.4], [-1443, -4885, 5], [-1465, -4879, 4.6], [-1452, -4885, 4.4], [-1429, -4876, 4.2], [-1470, -4885, 3], [-1460, -4900, 2.4], [-1482, -4935, 3.6], [-1476, -4953, 4.4], [-1490, -4977, 4.2], [-1489, -4997, 4.2], [-1493, -5011, 3], [-1503, -5027, 4.6], [-1515, -5043, 3.8], [-1448, -5040, 2.6]].map(([x, y, r]) => [x, y, r * 1.3, y > -4890 ? 'tamariskRound' : 'tamarisk']),
  // Meloi.
  ...[[-721.8, 1005.8, 7], [-732.1, 993.3, 6], [-743.8, 978.9, 7.5], [-753.6, 966.9, 6], [-765.4, 947.6, 7], [-774, 933.4, 5.5], [-784.1, 915.7, 5], [-802.7, 869.6, 5], [-809.8, 848.1, 4.5]].map(p => [...p, 'tamariskTall']), [-815, 806, 3.4, 'palm'], ...row(14, -800, 928, -822, 800, 2), ...row(4, -823, 806, -823, 816, 1.3, 'oleander'),
  // Agriolivado.
  ...row(9, -765, 2095, -742, 2160, 4), ...[0, 1, 2].flatMap(k => row(13, -705 + 3 * k, 2192 + 6 * k, -640 + 3 * k, 2232 + 6 * k, 2.5)), ...row(19, -795, 2120, -790, 2225, 3.4), ...[[-718, 2205, 7], [-722, 2172, 5], [-790, 2045, 7], [-788, 2030, 7], [-792, 2015, 7], [-782, 2005, 7], [-815, 1890, 1.2, 'cypress'], [-822, 1895, 1.3, 'cypress'], [-828, 1885, 1.1, 'cypress']],
  // Kampos.
  ...[[58, 3028, 6], [66, 3032, 6], [100, 3052, 5], [113, 3063, 5], [122, 3066, 5], [130, 3070, 5], [142, 3083, 5], [158, 3092, 5], [168, 3098, 5], [178, 3104, 5], [188, 3110, 5], [198, 3118, 5], [220, 3135, 6], [240, 3150, 5], [274, 3158, 6], [318, 3158, 5], [50, 3046, 7], [172, 3130, 7]],
  // Lambi.
  ...[[870, 4935], [880, 4925], [897, 4905], [905, 4897], [928, 4876], [965, 4862], [975, 4857], [985, 4850], [1000, 4842]].map(p => [...p, 2.5]), ...[[1004, 4810, 5], [790, 5055, 7], [800, 5068, 7], [812, 5045, 7], [818, 5020, 7], [820, 5005, 7]],
  // Vagia.
  ...[[825, 3038, 8], [832, 3041, 6], [794, 3040, 5], [682, 3042, 6], [704, 3050, 5]], ...row(20, 712, 3036, 770, 3044, 1.6), ...row(16, 815, 3050, 860, 3034, 1.6),
];
// Ground where only the trees set one by one stand: the view from the door of the Cave over the harbour, the hill of the mills.
export const OPEN = [MILL_HILL, [[-1666, -1014], [-1650, -1014], [-1653, -962], [-1692, -962]]];
// [outline, species in equal shares, metres between trees, least and greatest radius of a crown].
export const WOODS = [
  // Meloi, the slope behind the beach.
  [[[-690, 1190], [-650, 1130], [-600, 1110], [-540, 1110], [-520, 1040], [-560, 1020], [-620, 1070], [-680, 1150]], ['pine', 'pine', 'pineYoung'], 6.5, 1.7, 3.4],
  // The cypress grove of Chora, below the fortress on the side of Profitis Ilias.
  [[[-1460, -1681], [-1413, -1687], [-1408, -1728], [-1446, -1722], [-1482, -1720], [-1478, -1704]], ['cypress', 'pine', 'cypress', 'carob', 'fig'], 4.2, 1, 2.4],
  // The gardens under the south foot of the fortress.
  [[[-1352, -1628], [-1340, -1610], [-1320, -1603], [-1298, -1612], [-1300, -1645], [-1350, -1642]], ['pine', 'carob', 'fig', 'pine', 'fig'], 4.4, 1.9, 3.3],
  [[[-1455, -1612], [-1400, -1606], [-1352, -1612], [-1352, -1632], [-1400, -1630], [-1452, -1628]], ['fig', 'carob', 'fig', 'olive'], 5.5, 1.5, 2.6],
  // The green mass under the mansions of Chora, on both sides of the road and above it.
  [[[-1378, -1500], [-1345, -1505], [-1285, -1524], [-1240, -1535], [-1285, -1549], [-1340, -1537], [-1380, -1516]], ['carob', 'fig', 'pine', 'carob', 'olive'], 4.2, 2, 3.4],
  [[[-1500, -1430], [-1440, -1449], [-1340, -1486], [-1290, -1504], [-1350, -1496], [-1400, -1483], [-1472, -1465]], ['pine', 'carob', 'fig', 'carob'], 4.8, 2, 3.3],
  [[[-1480, -1398], [-1250, -1400], [-1250, -1492], [-1330, -1480], [-1440, -1438]], ['carob', 'olive', 'carob', 'fig', 'pine'], 5.4, 1.9, 3.3],
  // Pines around the Cave and Patmias.
  [[[-1765, -940], [-1570, -950], [-1555, -1150], [-1745, -1155]], ['pine', 'pine', 'pineYoung', 'pine', 'carob'], 5.6, 1.8, 3.3],
];
