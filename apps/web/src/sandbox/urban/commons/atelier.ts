import type { Commission } from './commission'

// Street is +Z. Keep the produce entrances on the public approach and
// the dirty work by the rear lanes. A shared sill across two wings is a
// deliberate transfer floor with its bearings inside both lower plans.
export const atelier: readonly Commission[] = [
  // The stone mill and bakehouse share a rear service alley.
  {
    name: 'Flour Steps',
    ink: 7,
    houses: [
      ['shop', 0, 19, [[-44, 32], [-15, 32], [-15, 7], [-44, 7]], 0, 'BAKEHOUSE'],
      ['long', 0, 24, [[-43, -4], [10, -4], [10, -32], [-43, -32]], 0, 'STONE MILL'],
      ['homes', 24, 39, [[-39, -8], [6, -8], [6, -28], [-39, -28]]],
      ['sun', 39, 56, [[-35, -11], [-9, -11], [-9, -25], [-35, -25]]],
      ['hall', 0, 32, [[18, 31], [44, 31], [44, -30], [18, -30]], 0, 'BREAD SCHOOL'],
      ['homes', 32, 48, [[21, 26], [41, 26], [41, -24], [21, -24]]],
    ],
    courts: [[1, 10, 10.9, 'grove']],
    entry: [0, 'works', 0],
    roofs: ['kitchen', null, null, 'water', null, 'orchard'],
  },

  // The loft and rigging room share one goods gallery across the front of the soaking tanks.
  {
    name: 'Reef and Tack',
    ink: 2,
    houses: [
      ['shop', 0, 17, [[-52, 40], [-14, 40], [-14, 12], [-52, 12]], 0, 'SAIL LOFT'],
      ['hall', 0, 17, [[17, 44], [52, 44], [52, -7], [17, -7]], 0, 'RIGGING'],
      ['bridge', 17, 26, [[-42, 34], [42, 34], [42, 23], [-42, 23]]],
      ['long', 17, 62, [[22, 16], [47, 16], [47, -2], [22, -2]]],
      ['homes', 62, 87, [[25, 13], [44, 13], [44, 1], [25, 1]]],
      ['sun', 0, 36, [[-50, 3], [-14, 3], [-14, -44], [-50, -44]], 0, 'CUTTING ROOM'],
      ['long', 0, 15, [[-6, -16], [50, -16], [50, -43], [-6, -43]], 0, 'DYE WORKS'],
    ],
    courts: [[1, 3, 12.8, 'pool']],
    entry: [0, 'works', 0],
    roofs: [null, null, null, null, 'lantern', 'loom', 'water'],
  },

  // The calibration tower has a straight lift axis above the west grinding rooms.
  {
    name: 'Prism Yard',
    ink: 5,
    houses: [
      ['hall', 0, 42, [[-58, 36], [-19, 36], [-19, -36], [-58, -36]], 0, 'LENS GUILD'],
      ['sun', 42, 84, [[-54, 32], [-23, 32], [-23, -32], [-54, -32]]],
      ['core', 84, 103, [[-49, 22], [-28, 22], [-28, -27], [-49, -27]]],
      ['long', 0, 23, [[-11, -12], [58, -12], [58, -35], [-11, -35]], 0, 'OPTICS LAB'],
      ['shop', 0, 15, [[19, 36], [56, 36], [56, 17], [19, 17]], 0, 'LENS REPAIR'],
      ['homes', 0, 51, [[-13, 36], [3, 36], [3, 20], [-13, 20]], 0, 'PRISM YARD'],
    ],
    courts: [[10, 3, 11.9, 'forum'], [37, 2, 12.3, 'grove']],
    entry: [0, 'works', 0],
    roofs: [null, null, 'lantern', 'vault', 'extraction', 'orchard'],
  },

  // Flats over the test bay shade its shipping lane. The crew rooms face the second court.
  {
    name: 'Keelwrights',
    ink: 1,
    houses: [
      ['long', 0, 21, [[-61, 49], [-21, 49], [-21, 4], [-61, 4]], 0, 'KEELWORKS'],
      ['hall', 0, 21, [[-58, -5], [-21, -5], [-21, -49], [-58, -49]], 0, 'TEST HALL'],
      ['sun', 21, 39, [[-53, 36], [-27, 36], [-27, -33], [-53, -33]]],
      ['shop', 0, 14, [[26, 48], [59, 48], [59, 20], [20, 20], [20, 42]], 0, 'CHANDLERY'],
      ['homes', 0, 46, [[22, 10], [61, 10], [61, -40], [22, -40]], 0, 'CREW HOUSE'],
      ['homes', 46, 76, [[27, 5], [56, 5], [56, -35], [27, -35]]],
      ['long', 0, 28, [[-13, -16], [14, -16], [14, -47], [-13, -47]], 0, 'PROPULSION'],
    ],
    courts: [[0, -0.5, 12.3, 'forum'], [-2, 27, 12.4, 'play']],
    entry: [1, 'works', 0],
    roofs: [null, null, 'vault', 'lantern', null, 'orchard', 'thermal'],
  },

  // Three close setbacks allow maintenance outside the rising propagation chamber.
  {
    name: 'Rootstock',
    ink: 4,
    houses: [
      ['shop', 0, 16, [[-67, 46], [-26, 46], [-26, 20], [-67, 20]], 0, 'SEED LIBRARY'],
      ['hall', 0, 33, [[-66, 12], [-15, 12], [-15, -46], [-66, -46]], 0, 'ROOTSTOCK'],
      ['long', 33, 76, [[-62, 8], [-19, 8], [-19, -42], [-62, -42]]],
      ['homes', 76, 108, [[-59, 5], [-22, 5], [-22, -39], [-59, -39]]],
      ['sun', 108, 129, [[-56, 2], [-25, 2], [-25, -36], [-56, -36]]],
      ['long', 0, 18, [[-5, -15], [67, -15], [67, -44], [-5, -44]], 0, 'PLANT LAB'],
      ['sun', 0, 37, [[40, 45], [67, 45], [67, -7], [40, -7]], 0, 'NURSERY'],
      ['homes', 0, 59, [[-16, 42], [7, 42], [12, 37], [12, 23], [-16, 23]], 0, 'POLLEN HOUSE'],
    ],
    courts: [[2, 2, 13.2, 'pool'], [25, 11, 10.3, 'grove']],
    entry: [1, 'works', 0],
    roofs: ['loom', null, null, null, 'orchard', 'water', 'vault', 'kitchen'],
  },

  // The press crosses the loading lane at the first roof. The proof room has a straight, uninterrupted bearing line.
  {
    name: 'Proof House',
    ink: 6,
    houses: [
      ['hall', 0, 29, [[-72, 57], [-16, 57], [-16, 8], [-72, 8]], 0, 'DAILY PRESS'],
      ['long', 0, 29, [[-69, -5], [-16, -5], [-16, -57], [-69, -57]], 0, 'EDITIONS'],
      ['bridge', 29, 42, [[-62, 28], [-46, 28], [-46, -21], [-62, -21]]],
      ['homes', 29, 64, [[-41, 47], [-21, 47], [-21, 14], [-41, 14]]],
      ['shop', 0, 19, [[18, 55], [72, 55], [72, 22], [12, 22], [12, 49]], 0, 'BOOKBINDERS'],
      ['sun', 0, 34, [[-9, 13], [33, 13], [33, -14], [-9, -14]], 0, 'READING ROOM'],
      ['hall', 0, 58, [[-3, -21], [67, -21], [67, -56], [-10, -56], [-10, -28]], 0, 'PROOF HOUSE'],
      ['homes', 58, 95, [[8, -25], [60, -25], [60, -52], [8, -52]]],
    ],
    courts: [[-1, 32, 12.7, 'forum'], [52, -1, 15.8, 'grove']],
    entry: [0, 'works', 0],
    roofs: [null, null, null, 'kitchen', 'loom', 'lantern', null, 'thermal'],
  },
]
