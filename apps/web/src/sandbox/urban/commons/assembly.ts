import type { Commission } from './commission'

// Clockwise in the local east/south plane. Entrances stay on edge zero.
// Bridge ends bear inside the adjoining wings, past the recessed glazing.
export const assembly: readonly Commission[] = [
  // The steam bridge crosses behind the open bathing court. A separate gallery supplies linen.
  {
    name: 'Copper Baths',
    ink: 7,
    houses: [
      ['hall', 0, 34, [[-44, 32], [-22, 32], [-16, 26], [-16, -30], [-44, -30]], 0, 'COPPER BATHS'],
      ['sun', 34, 56, [[-40, 24], [-20, 24], [-20, -26], [-40, -26]]],
      ['long', 0, 39, [[9, -6], [43, -6], [43, -32], [9, -32]], 0, 'STEAM'],
      ['shop', 0, 18, [[18, 31], [44, 31], [44, 3], [18, 3]], 0, 'LINEN'],
      ['bridge', 14, 21, [[-20, -14], [13, -14], [13, -24], [-20, -24]]],
      ['bridge', 7, 12, [[23, 7], [36, 7], [36, -10], [23, -10]]],
    ],
    courts: [[0, 8, 12.1, 'pool']],
    entry: [0, 'screen', 0],
    roofs: [null, 'water', 'thermal', 'vault', null, null],
  },

  // The small recital room connects to the main house behind the outdoor stage.
  {
    name: 'Cadenza',
    ink: 6,
    houses: [
      ['hall', 0, 30, [[11, 40], [52, 40], [52, -42], [3, -42], [3, 32]], 0, 'CADENZA'],
      ['long', 30, 59, [[9, 34], [48, 34], [48, -38], [9, -38]]],
      ['core', 59, 87, [[13, 23], [44, 23], [44, -34], [13, -34]]],
      ['sun', 0, 43, [[-52, -1], [-6, -1], [-6, -44], [-52, -44]], 0, 'RECITAL'],
      ['shop', 0, 21, [[-50, 44], [-35, 44], [-35, 8], [-50, 8]], 0, 'LUTHIER'],
      ['bridge', 16, 25, [[-14, -14], [8, -14], [8, -28], [-14, -28]]],
    ],
    courts: [[-15, 18, 15.1, 'forum']],
    entry: [0, 'screen', 0],
    roofs: [null, null, 'extraction', 'loom', 'lantern', null],
  },

  // Clinic and pharmacy entries face out from a shared covered garden.
  {
    name: 'Estuary Clinic',
    ink: 2,
    houses: [
      ['long', 0, 38, [[-56, -6], [53, -6], [53, -36], [-56, -36]], 0, 'ESTUARY'],
      ['homes', 38, 67, [[-47, -9], [44, -9], [44, -33], [-47, -33]]],
      ['sun', 67, 103, [[-8, -12], [38, -12], [38, -30], [-8, -30]]],
      ['hall', 0, 52, [[23, 36], [58, 36], [58, 3], [17, 3], [17, 30]], 0, 'DAY CLINIC'],
      ['shop', 0, 23, [[-58, 34], [-21, 34], [-21, 2], [-58, 2]], 0, 'PHARMACY'],
      ['bridge', 12, 20, [[24, 8], [37, 8], [37, -11], [24, -11]]],
    ],
    courts: [[-3, 15.5, 15.2, 'grove']],
    entry: [0, 'screen', 0],
    roofs: [null, null, 'lantern', 'thermal', 'orchard', null],
  },

  // Two crossing corridors flank the college and the quiet nursery lane.
  {
    name: 'New Tide College',
    ink: 4,
    houses: [
      ['long', 0, 27, [[-61, 44], [-33, 44], [-33, -10], [-61, -10]], 0, 'WORKSHOP'],
      ['hall', 0, 45, [[-42, -20], [20, -20], [20, -49], [-42, -49]], 0, 'NEW TIDE'],
      ['sun', 45, 76, [[-37, -25], [15, -25], [15, -45], [-37, -45]]],
      ['core', 0, 51, [[32, 8], [61, 8], [61, -41], [32, -41]], 0, 'STACKS'],
      ['shop', 0, 18, [[13, 49], [58, 49], [58, 17], [13, 17]], 0, 'NURSERY'],
      ['bridge', 10, 19, [[-40, -6], [-28, -6], [-28, -24], [-40, -24]]],
      ['bridge', 23, 31, [[16, -24], [36, -24], [36, -35], [16, -35]]],
    ],
    courts: [[-12, 18, 16.3, 'play'], [16, -3.5, 10.4, 'grove']],
    entry: [0, 'screen', 0],
    roofs: ['loom', null, 'vault', 'lantern', 'kitchen', null, null],
  },

  // The registry counter stands between two service courts. Its archive has a private crossing at the back.
  {
    name: 'Soundings Registry',
    ink: 1,
    houses: [
      ['hall', 0, 52, [[-19, 46], [5, 46], [5, -39], [-19, -39]], 0, 'REGISTRY'],
      ['core', 0, 57, [[15, 8], [67, 8], [67, -46], [15, -46]], 0, 'SOUNDINGS'],
      ['long', 57, 99, [[19, 4], [63, 4], [63, -42], [19, -42]]],
      ['hall', 99, 129, [[23, 0], [59, 0], [59, -38], [23, -38]]],
      ['shop', 0, 24, [[39, 43], [65, 43], [65, 16], [39, 16]], 0, 'SCRIBE'],
      ['sun', 0, 37, [[-67, -3], [-29, -3], [-29, -43], [-67, -43]], 0, 'COUNCIL'],
      ['bridge', 32, 43, [[0, -20], [19, -20], [19, -35], [0, -35]]],
    ],
    courts: [[-43, 19, 17.8, 'forum'], [22, 26, 12.3, 'grove']],
    entry: [0, 'screen', 0],
    roofs: ['vault', null, null, 'extraction', 'lantern', 'water', null],
  },

  // Separate laboratory and plant rooms keep the pool court and seed-bank forecourt open to daylight.
  {
    name: 'Cloudbank Gardens',
    ink: 0,
    houses: [
      ['sun', 0, 49, [[-72, 12], [-20, 12], [-20, -54], [-72, -54]], 0, 'CLOUDBANK'],
      ['long', 49, 71, [[-68, 9], [-24, 9], [-24, -50], [-68, -50]]],
      ['core', 0, 61, [[24, 57], [72, 57], [72, -17], [24, -17]], 0, 'SEED LIBRARY'],
      ['sun', 61, 95, [[28, 46], [67, 46], [67, -14], [28, -14]]],
      ['hall', 0, 35, [[-13, -24], [52, -24], [52, -57], [-13, -57]], 0, 'FIELD LAB'],
      ['shop', 0, 20, [[-48, 53], [-19, 53], [-12, 46], [-12, 21], [-48, 21]], 0, 'TEA ROOM'],
      ['bridge', 17, 25, [[-24, -33], [-9, -33], [-9, -45], [-24, -45]]],
      ['bridge', 10, 18, [[34, -13], [46, -13], [46, -28], [34, -28]]],
    ],
    courts: [[2, -1, 16.1, 'pool'], [4, 33, 11.2, 'grove']],
    entry: [1, 'screen', 0],
    roofs: [null, 'loom', null, 'orchard', 'extraction', 'kitchen', null, null],
  },
]
