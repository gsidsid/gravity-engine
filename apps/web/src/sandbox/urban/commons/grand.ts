import type { Commission } from './commission'

// These two parcels sit astride one whole side of the elevated street.
// Keep a passage from each entrance to the public pavement. The outlines
// are bearing walls, not bounding rectangles. Gallery ends overlap the
// stair cores so they never stop at a recessed pane.

// The west wing faces the morning sun across a children's court. A long
// walk at the seventh storey links the infirmary to the elder apartments.
// The community restaurant takes deliveries at its short, eastern end.
const fulmar: Commission = {
  name: 'Fulmar House',
  ink: 0,
  houses: [
    [
      'shop',
      0,
      46,
      [
        [-63, 45],
        [-24, 36],
        [-16, 23],
        [-19, -36],
        [-44, -48],
        [-77, -40],
        [-76, 26],
      ],
      0,
      'FULMAR',
    ],
    [
      'homes',
      46,
      154,
      [
        [-61, 32],
        [-31, 25],
        [-24, 10],
        [-27, -31],
        [-43, -38],
        [-68, -32],
        [-68, 22],
      ],
    ],
    [
      'sun',
      0,
      89,
      [
        [31, 4],
        [71, 11],
        [76, -27],
        [59, -48],
        [35, -46],
        [26, -26],
      ],
      0,
      'HAVEN',
    ],
    [
      'shop',
      0,
      17,
      [
        [26, 47],
        [76, 48],
        [76, 23],
        [61, 18],
        [31, 19],
      ],
      0,
      'SUPPER',
    ],
    [
      'long',
      0,
      23,
      [
        [-7, -18],
        [13, -17],
        [20, -39],
        [4, -47],
        [-9, -40],
      ],
      0,
      'CARE',
    ],
    [
      'bridge',
      29,
      38,
      [
        [-24, 1],
        [36, -5],
        [36, -14],
        [-24, -8],
      ],
    ],
  ],
  courts: [
    [3.8, 24, 15.9, 'play'],
    [8, -6, 8.6, 'grove'],
  ],
  roofs: [null, 'orchard', 'vault', 'kitchen', 'thermal', null],
}

// A ferry concourse flanked by a tapered, split-crown apartment block.
// The street to the west stays open under a crossing at level three.
// The two roof laundries share one service riser only in the lower wing.
const slip: Commission = {
  name: 'Boatmans Exchange',
  ink: 1,
  houses: [
    [
      'hall',
      0,
      35,
      [
        [-72, -11],
        [47, -2],
        [75, -14],
        [75, -47],
        [59, -53],
        [-58, -53],
        [-80, -38],
      ],
      0,
      'FERRIES',
    ],
    [
      'homes',
      35,
      117,
      [
        [-54, -18],
        [-8, -15],
        [-3, -40],
        [-13, -48],
        [-51, -48],
        [-65, -34],
      ],
    ],
    [
      'sun',
      35,
      74,
      [
        [19, -14],
        [42, -10],
        [64, -19],
        [66, -41],
        [49, -47],
        [20, -41],
      ],
    ],
    [
      'long',
      0,
      38,
      [
        [-78, 50],
        [-50, 52],
        [-29, 32],
        [-42, 6],
        [-69, 3],
        [-80, 13],
      ],
      0,
      'LANTERN',
    ],
    [
      'shop',
      0,
      19,
      [
        [14, 51],
        [73, 53],
        [80, 26],
        [63, 15],
        [24, 17],
        [9, 31],
      ],
      0,
      'THE MESS',
    ],
    [
      'bridge',
      12,
      21,
      [
        [-66, 11],
        [-54, 12],
        [-47, -18],
        [-60, -19],
      ],
    ],
  ],
  courts: [
    [-9, 22, 15, 'grove'],
    [-23, 45, 8.5, 'play'],
  ],
  roofs: [null, 'lantern', 'orchard', 'water', 'kitchen', null],
}

// Coils arrive from the east, run through the annealing hall and leave
// as cable drums via the sloping dispatch frontage. The conditioning
// tower is a pair of rooms with a firebreak between them and the foundry.
const armature: Commission = {
  name: 'Armature Works',
  ink: 6,
  houses: [
    [
      'long',
      0,
      52,
      [
        [-72, 48],
        [-41, 47],
        [18, 2],
        [21, -18],
        [4, -35],
        [-67, 16],
        [-76, 27],
      ],
      0,
      'COILWORKS',
    ],
    [
      'hall',
      0,
      42,
      [
        [37, 43],
        [68, 47],
        [77, 29],
        [77, -38],
        [60, -49],
        [33, -44],
        [28, 20],
      ],
      0,
      'DISPATCH',
    ],
    [
      'core',
      42,
      154,
      [
        [42, 10],
        [69, 13],
        [71, -30],
        [57, -43],
        [39, -40],
        [36, -7],
      ],
    ],
    [
      'shop',
      0,
      29,
      [
        [-74, 6],
        [-45, -12],
        [-40, -46],
        [-68, -48],
        [-77, -34],
      ],
      0,
      'WIRE LAB',
    ],
    [
      'sun',
      0,
      17,
      [
        [-27, -23],
        [-13, -31],
        [-4, -48],
        [-29, -47],
      ],
      0,
      'SAMPLES',
    ],
    [
      'bridge',
      24,
      31,
      [
        [13, -7],
        [36, -12],
        [36, -24],
        [10, -18],
      ],
    ],
  ],
  courts: [
    [8, 32, 14.3, 'forum'],
    [-13, 43, 6.1, 'grove'],
  ],
  roofs: ['loom', null, 'extraction', 'thermal', 'lantern', null],
}

// Basin-side repair shops. A deep climate-controlled shed with a viewing
// gallery, a loft perched on the windward half and a detached engine hall.
// The low annex makes a sheltered forecourt for arrivals from the viaduct.
const basin: Commission = {
  name: 'Breakwater Yards',
  ink: 3,
  houses: [
    [
      'hall',
      0,
      61,
      [
        [-16, 51],
        [12, 50],
        [29, 37],
        [20, -33],
        [0, -53],
        [-39, -44],
        [-35, 32],
      ],
      0,
      'BREAKWATER',
    ],
    [
      'sun',
      61,
      117,
      [
        [-28, -4],
        [15, -10],
        [13, -30],
        [-4, -47],
        [-32, -40],
      ],
    ],
    [
      'long',
      0,
      39,
      [
        [45, 36],
        [65, 51],
        [81, 32],
        [80, -33],
        [62, -41],
        [42, -25],
      ],
      0,
      'MOTOR LAB',
    ],
    [
      'shop',
      0,
      20,
      [
        [-75, 51],
        [-46, 41],
        [-46, 17],
        [-78, 9],
      ],
      0,
      'CANTEEN',
    ],
    [
      'core',
      0,
      72,
      [
        [-79, -16],
        [-58, -25],
        [-52, -44],
        [-66, -53],
        [-80, -46],
      ],
    ],
    [
      'bridge',
      26,
      35,
      [
        [20, 26],
        [52, 20],
        [51, 8],
        [20, 14],
      ],
    ],
  ],
  courts: [
    [-61, -5, 9.3, 'forum'],
    [47, -45, 8.6, 'grove'],
  ],
  roofs: [null, 'lantern', 'extraction', 'kitchen', 'water', null],
}

// A west-facing hospital whose paired care floors turn away from ship
// noise. Wards and the shaded rehabilitation garden are reached from the
// same entrance. The smaller southern clinic is served by a covered walk.
const saffron: Commission = {
  name: 'Saffron Infirmary',
  ink: 2,
  houses: [
    [
      'hall',
      0,
      37,
      [
        [-68, 8],
        [4, -1],
        [17, -13],
        [2, -46],
        [-54, -49],
        [-77, -32],
      ],
      0,
      'TRAUMA',
    ],
    [
      'sun',
      37,
      80,
      [
        [-61, -2],
        [-33, -6],
        [-29, -40],
        [-49, -43],
        [-68, -26],
      ],
    ],
    [
      'homes',
      37,
      154,
      [
        [-19, -10],
        [0, -12],
        [7, -18],
        [-4, -40],
        [-19, -40],
        [-23, -23],
      ],
    ],
    [
      'long',
      0,
      51,
      [
        [39, 45],
        [72, 44],
        [76, 15],
        [61, -41],
        [36, -46],
        [27, -10],
      ],
      0,
      'REHAB',
    ],
    [
      'shop',
      0,
      24,
      [
        [-70, 46],
        [-21, 48],
        [-12, 35],
        [-18, 18],
        [-60, 20],
        [-76, 29],
      ],
      0,
      'CLINIC',
    ],
    [
      'bridge',
      12,
      20,
      [
        [-47, 27],
        [-35, 26],
        [-39, -5],
        [-51, -4],
      ],
    ],
    [
      'bridge',
      23,
      30,
      [
        [5, -10],
        [36, -2],
        [37, -14],
        [4, -23],
      ],
    ],
  ],
  courts: [
    [10, 23, 18, 'grove'],
    [20, -34, 8.5, 'pool'],
  ],
  roofs: [null, 'orchard', 'thermal', 'vault', 'water', null, null],
}

// The archive protects its book stacks behind a broad reading theatre.
// Two deep clerestories frame the public path to the sheltered courtyard.
const folio: Commission = {
  name: 'Folio Archive',
  ink: 4,
  houses: [
    [
      'long',
      0,
      48,
      [
        [-66, 51],
        [-30, 48],
        [-18, 35],
        [-24, -41],
        [-55, -54],
        [-79, -41],
        [-80, 27],
      ],
      0,
      'FOLIO',
    ],
    [
      'core',
      48,
      117,
      [
        [-65, 9],
        [-36, 4],
        [-32, -35],
        [-52, -47],
        [-70, -34],
      ],
    ],
    [
      'hall',
      0,
      29,
      [
        [-4, 53],
        [77, 52],
        [79, 20],
        [63, 9],
        [2, 23],
      ],
      0,
      'THEATRE',
    ],
    [
      'sun',
      0,
      70,
      [
        [35, -1],
        [71, 0],
        [79, -31],
        [55, -53],
        [34, -47],
        [26, -26],
      ],
      0,
      'LIBRARY',
    ],
    [
      'shop',
      0,
      15,
      [
        [-12, -18],
        [9, -19],
        [17, -32],
        [8, -51],
        [-11, -47],
      ],
      0,
      'BINDERY',
    ],
    [
      'bridge',
      18,
      25,
      [
        [44, 24],
        [58, 21],
        [53, -8],
        [39, -10],
      ],
    ],
  ],
  courts: [[5, 1, 15.5, 'forum']],
  roofs: [null, 'vault', 'loom', 'lantern', 'extraction', null],
}

export const apartments = [fulmar, slip]
export const workshops = [armature, basin]
export const institutions = [saffron, folio]
