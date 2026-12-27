import { interval, type Volume } from '../plan'

// All plans are in the Copper gate frame. Only the two cross-girders,
// their trolley and the hull section span the open launch-side cut.
// In particular no low apron is inferred between the two yards.
export const launchSide = -1322
export const millSide = 995
export const railLevel = -523
export const stationZ = -1590
export const stationX = 2220
export const tracks = [stationZ - 8, stationZ + 8]

// One contract per bearing so the worker can cull them independently.
// No cap is shared between adjacent plinths at street level.
export const foundations = [
  [-2310, -2360], [-2310, -1650], [-2310, -980],
  [-1530, -2360], [-1530, -1610], [-1530, -936],
  [1190, -2310], [1190, stationZ], [1190, -899],
  [1930, -2350], [1930, -1815], [1930, -1365], [1930, -969],
] as const

export function support(x: number, z: number): Volume[] {
  return [
    interval(x - 110, x + 110, z - 109, z + 109, -906, -613),
    interval(x - 92, x + 92, z - 83, z + 83, -624, -252),
    interval(x - 144, x + 144, z - 143, z + 143, -274, -120),
  ]
}

export const station: Volume[] = [
  // Floor, lintel and the two inhabited side galleries. The mouth is
  // open through x = 2220, z = -1620..-1560, y = -523..-496.
  interval(1240, stationX, -1696, -1484, -577, railLevel),
  interval(1250, stationX, -1694, -1486, -496, -444),
  interval(1250, 2216, -1696, -1620, railLevel - 2, -482),
  interval(1250, 2216, -1560, -1484, railLevel - 2, -482),
  interval(1230, 1310, -1675, -1505, -562, -453),
  interval(1260, 1400, -1688, -1621, -478, 65),
  interval(1260, 1400, -1559, -1492, -478, 65),
]

export const west: Volume[] = [
  interval(-2630, -2010, -2780, -723, -192, 8),
  interval(-1760, launchSide, -2780, -611, -178, 8),
  interval(-2040, -1730, -2680, -2300, -217, 8),
  interval(-2040, -1730, -1100, -756, -212, 8),
  interval(-2044, -1726, -2340, -1060, -418, -335),
  interval(-2025, -1984, -2320, -1080, -358, -110),
  interval(-1786, -1745, -2320, -1080, -358, -110),
]

export const east: Volume[] = [
  interval(millSide, 1450, -2640, -604, -177, -11),
  interval(1640, 2220, -2640, -774, -201, -11),
  interval(1420, 1670, -2350, -1950, -165, -11),
  interval(1420, 1670, -1160, -870, -167, -11),
]

export const northLock: Volume[] = [
  interval(-1740, -1342, -2631, -1820, -32, 157),
  interval(-1714, -1360, -2586, -2304, 143, 559),
  interval(-1714, -1360, -2156, -1874, 143, 559),
  interval(-1730, -1336, -2620, -1840, 529, 757),
  interval(-1701, -1383, -2594, -2348, 742, 906),
  interval(-1690, -1396, -2338, -1901, 743, 818),
]
export const southLock: Volume[] = [
  interval(1012, 1434, -2620, -1801, -46, 167),
  interval(1046, 1410, -2573, -2304, 142, 551),
  interval(1046, 1410, -2156, -1887, 142, 551),
  interval(1008, 1439, -2610, -1850, 524, 752),
  interval(1044, 1414, -2540, -1915, 734, 866),
]

// Each girder is a continuous box at the two flanges. Inspection and
// expansion chambers occupy the web between them.
export const beamZ = [-2416, -2044]
export function bridge(z: number): Volume[] {
  return [
    interval(-1640, 1360, z - 104, z + 104, 498, 589),
    interval(-1640, 1360, z - 102, z + 102, 654, 721),
    interval(-1600, 1320, z - 84, z + 84, 575, 670),
  ]
}
export const centre = -170
export const gantries = [centre - 273, centre + 273]
export const drop = [-2264, -2196]
export const hoist: Volume[] = [
  interval(-500, 160, -2301, -2157, 742, 804),
  ...gantries.flatMap(x => [
    interval(x - 76, x + 76, -2507, -1949, 702, 786),
    interval(x - 62, x + 62, -2440, -2020, 777, 855),
    interval(x - 47, x + 47, -2295, -2165, 679, 727),
    interval(x - 55, x + 55, -2297, -2162, 321, 399),
    ...drop.map(z => interval(x - 22, x + 22, z - 13, z + 13, 378, 701)),
  ]),
]

const frame = (l: number, r: number, b: number, h: number) =>
  interval(centre + l, centre + r, -2302, -2158, b + 117, h + 117)

// The inner collar has clipped corners. Split those returns into
// separate contact strips to keep the large central aperture open.
export const shell: Volume[] = [
  frame(-478, 478, -241, -136), frame(-478, 478, 136, 241),
  frame(-478, -362, -136, 136), frame(362, 478, -136, 136),
]
for (const s of [-1, 1]) {
  for (const q of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = s * (362 - (k + 1) * 16), u = s * 362
      const y = q * (88 + k * 16), v = q * (104 + k * 16)
      shell.push(frame(Math.min(x, u), Math.max(x, u), Math.min(y, v), Math.max(y, v)))
    }
  }
}

export const fitting: Volume[] = [
  interval(-2610, -2030, -2725, -2190, -34, 198),
  interval(-2562, -2088, -2692, -2250, 186, 334),
  interval(-2560, -2250, -2610, -2332, 317, 427),
  interval(-2583, -2090, -1250, -752, -24, 157),
  interval(-2531, -2190, -1211, -799, 136, 296),
  interval(-1734, -1340, -1120, -705, -31, 92),
  interval(-1677, -1377, -1070, -747, 88, 154),
  interval(-2600, -2473, -2230, -1210, -19, 96),
  interval(-2104, -2023, -2240, -1200, -8, 63),
  interval(-2270, -2170, -2228, -1210, -7, 22),
]
export const transfer: Volume[] = [
  interval(1120, 1429, -1699, -1470, -48, 125),
  interval(1176, 1392, -1490, -689, -32, 77),
  interval(1061, 1430, -869, -612, -30, 174),
]
export const rolling: Volume[] = [
  interval(1671, 2185, -2617, -1916, -36, 181),
  interval(1691, 2143, -2565, -2014, 142, 342),
  interval(1778, 2110, -2473, -2090, 314, 485),
  interval(1669, 2204, -1346, -814, -44, 153),
  interval(1720, 2140, -1313, -906, 122, 300),
  interval(1710, 1833, -2013, -1320, -37, 75),
  interval(1970, 2101, -2012, -1320, -34, 121),
]
