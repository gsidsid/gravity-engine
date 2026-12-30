// Survey lines run clockwise in X,Z. An entry belongs to a specific
// face, counted from the first edge, and stays on it at every distance.
export type Point = [x: number, z: number]
export type Use = 'homes' | 'sun' | 'shop' | 'long' | 'bridge' | 'hall' | 'core'
export type Wing = [
  use: Use,
  sill: number,
  crown: number,
  perimeter: Point[],
  street?: number,
  tenant?: string,
]
export type Place = 'grove' | 'play' | 'forum' | 'pool'
export type Court = [x: number, z: number, radius: number, place: Place]
export type Entry = [court: number, gate: 'covered' | 'pier' | 'works' | 'screen', front: 0 | 3]
export type Plan = { name: string; ink: number; houses: Wing[]; courts: Court[]; entry: Entry }

export const plans: Plan[] = [
  // A two-storey link across the pedestrian lane shelters the approach to the play yard.
  {
    name: 'Willow Mews',
    ink: 0,
    houses: [
      ['sun', 0, 25, [[-44, 30], [-16, 30], [-16, -6], [-44, -6]], 0, 'WILLOW'],
      ['shop', 0, 41, [[16, 32], [44, 32], [44, -5], [16, -5]], 0, 'PANTRY'],
      ['homes', 0, 33, [[-41, -14], [40, -14], [40, -32], [-41, -32]], 0, 'MEWS'],
      ['homes', 33, 56, [[-35, -17], [16, -17], [16, -29], [-35, -29]]],
      ['sun', 41, 49, [[20, 28], [40, 28], [40, -3], [20, -3]]],
      ['bridge', 9, 17, [[-20, 26], [20, 26], [20, 16], [-20, 16]]],
    ],
    courts: [[0, 2, 11.6, 'play']],
    entry: [0, 'covered', 0],
  },

  // The dining room and shops flank a formal approach to the lecture court.
  {
    name: 'Lantern Steps',
    ink: 1,
    houses: [
      ['shop', 0, 21, [[-52, 43], [-14, 43], [-14, 19], [-52, 19]], 0, 'LANTERN STEPS'],
      ['long', 0, 44, [[-49, 12], [-14, 12], [-14, -9], [-49, -9]]],
      ['homes', 0, 63, [[-49, -17], [51, -17], [51, -44], [-49, -44]]],
      ['sun', 63, 87, [[-42, -21], [19, -21], [19, -41], [-42, -41]]],
      ['homes', 0, 39, [[24, 13], [52, 13], [52, -10], [24, -10]], 1, 'STUDIOS'],
      ['hall', 0, 13, [[23, 44], [49, 44], [49, 21], [18, 21], [18, 39]], 0, 'DINING'],
      ['sun', 39, 55, [[28, 10], [48, 10], [48, -7], [28, -7]]],
    ],
    courts: [[4, 5, 15.8, 'forum']],
    entry: [0, 'pier', 0],
  },

  // The thermal link spans the service court behind the rill.
  {
    name: 'Rill House',
    ink: 2,
    houses: [
      ['long', 0, 69, [[-58, 32], [-34, 32], [-34, -33], [-58, -33]], 0, 'RILL HOUSE'],
      ['homes', 69, 103, [[-55, 29], [-37, 29], [-37, -29], [-55, -29]]],
      ['hall', 0, 26, [[-27, 36], [-8, 36], [-8, 14], [-27, 14]], 0, 'PARCELS'],
      ['sun', 0, 51, [[17, 3], [58, 3], [58, -36], [17, -36]], 1, 'GREENHALL'],
      ['shop', 0, 18, [[23, 33], [56, 33], [56, 11], [23, 11]], 0, 'CIDER'],
      ['bridge', 29, 47, [[-39, -11], [21, -11], [21, -23], [-39, -23]]],
      ['homes', 51, 74, [[21, -1], [53, -1], [53, -32], [21, -32]]],
    ],
    courts: [[4, 12, 10.8, 'pool']],
    entry: [0, 'pier', 0],
  },

  // Sheltered books cross the west walk and the market faces the avenue.
  {
    name: 'Spinners',
    ink: 3,
    houses: [
      ['homes', 0, 39, [[-61, 45], [-35, 45], [-35, -11], [-61, -11]], 0, 'SPINNERS'],
      ['hall', 0, 19, [[-10, 20], [11, 20], [11, -15], [-10, -15]], 0, 'BOOKS'],
      ['sun', 0, 56, [[36, 13], [61, 13], [61, -12], [36, -12]], 1, 'ARBOUR'],
      ['long', 0, 52, [[-56, -20], [57, -20], [57, -49], [-56, -49]]],
      ['sun', 52, 76, [[-38, -24], [30, -24], [30, -44], [-38, -44]]],
      ['shop', 0, 14, [[9, 49], [57, 49], [57, 27], [9, 27]], 0, 'MARKET HALL'],
      ['bridge', 12, 25, [[-39, 16], [-6, 16], [-6, 9], [-39, 9]]],
    ],
    courts: [[-22, -0.5, 9.5, 'grove'], [23, 3.2, 10.6, 'play']],
    entry: [0, 'covered', 0],
  },

  // A high bridge joins terraced flats at the back of the garden. The linen arcade faces into the walk.
  {
    name: 'Alder Terrace',
    ink: 4,
    houses: [
      ['long', 0, 37, [[-67, 46], [-21, 46], [-21, -1], [-67, -1]], 1, 'THE LINEN SHOP'],
      ['homes', 0, 61, [[-59, -9], [2, -9], [2, -46], [-59, -46]]],
      ['sun', 61, 85, [[-53, -14], [-3, -14], [-3, -42], [-53, -42]]],
      ['shop', 0, 81, [[22, 13], [67, 13], [67, -43], [16, -43], [16, 7]], 0, 'ALDER TERRACE'],
      ['homes', 81, 129, [[21, 6], [62, 6], [62, -38], [21, -38]]],
      ['bridge', 27, 49, [[-3, -18], [20, -18], [20, -35], [-3, -35]]],
      ['hall', 0, 17, [[19, 44], [52, 44], [52, 21], [19, 21]], 0, 'COFFEE'],
    ],
    courts: [[-2, 16, 14.6, 'grove']],
    entry: [0, 'pier', 0],
  },

  // The school and night hall face the street. A classroom bridge shades the way to the forum.
  {
    name: 'Hearthside',
    ink: 5,
    houses: [
      ['sun', 0, 46, [[-72, 18], [-52, 18], [-46, 12], [-46, -41], [-72, -41]], 2, 'BATHS'],
      ['homes', 0, 69, [[-41, -21], [28, -21], [28, -57], [-41, -57]]],
      ['long', 69, 95, [[-36, -25], [17, -25], [17, -53], [-36, -53]]],
      ['homes', 0, 57, [[40, 11], [72, 11], [72, -46], [33, -46], [33, 4]], 0, 'HEARTHSIDE'],
      ['shop', 0, 28, [[-64, 57], [-15, 57], [-15, 25], [-64, 25]], 0, 'DAY SCHOOL'],
      ['sun', 0, 32, [[26, 50], [61, 50], [61, 20], [20, 20], [20, 44]], 0, 'EVENING HALL'],
      ['bridge', 13, 24, [[-18, 44], [23.6, 44], [23.6, 31], [-18, 31]]],
    ],
    courts: [[-5, -1, 16.75, 'forum'], [19, 3, 7.8, 'grove']],
    entry: [0, 'covered', 0],
  },

  // The mill steps back twice on the same centreline. Its covered flume runs above the kitchen lane.
  {
    name: 'Watermill',
    ink: 6,
    houses: [
      ['hall', 0, 39, [[-79, 51], [-25, 51], [-19, 45], [-19, 17], [-79, 17]], 0, 'WATERMILL'],
      ['long', 0, 76, [[-75, 9], [-16, 9], [-16, -48], [-75, -48]]],
      ['homes', 76, 113, [[-71, 5], [-20, 5], [-20, -44], [-71, -44]]],
      ['sun', 113, 154, [[-67, 1], [-24, 1], [-24, -40], [-67, -40]]],
      ['homes', 0, 91, [[-8, -13], [79, -13], [79, -51], [-8, -51]]],
      ['shop', 0, 32, [[37, 45], [77, 45], [77, 8], [29, 8], [29, 37]], 0, 'MILL KITCHEN'],
      ['bridge', 21, 58, [[45, 12], [63, 12], [63, -17], [45, -17]]],
    ],
    courts: [[5, 13, 17.3, 'play'], [24, -3, 6.9, 'pool']],
    entry: [0, 'works', 0],
  },

  // The music hall divides the play walk from the water court. A gallery spans the western entrance.
  {
    name: 'Bell Foundry',
    ink: 7,
    houses: [
      ['homes', 0, 71, [[-84, 44], [-51, 44], [-51, -50], [-84, -50]], 0, 'WEST ROOMS'],
      ['long', 0, 85, [[-44, -20], [44, -20], [44, -55], [-44, -55]]],
      ['homes', 85, 117, [[-37, -24], [37, -24], [37, -51], [-37, -51]]],
      ['sun', 0, 52, [[51, 46], [80, 46], [80, -34], [51, -34]], 1, 'GARDEN CLUB'],
      ['hall', 0, 24, [[-12, 55], [11, 55], [11, 22], [-12, 22]], 0, 'MUSIC HALL'],
      ['bridge', 10, 36, [[-55, 40], [-9, 40], [-9, 29], [-55, 29]]],
      ['shop', 0, 16, [[19, 50], [43, 50], [43, 28], [19, 28]], 0, 'BELL FOUNDRY'],
    ],
    courts: [[-31, 0, 16.8, 'play'], [27, 1, 17.5, 'pool']],
    entry: [0, 'covered', 0],
  },
]
