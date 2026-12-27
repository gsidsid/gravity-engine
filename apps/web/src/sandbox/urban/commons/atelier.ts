import type { Commission } from './commission'

// Street is +Z. Keep the produce entrances on the public approach and
// the dirty work by the rear lanes. A shared sill across two wings is a
// deliberate transfer floor with its bearings inside both lower plans.
export const atelier: readonly Commission[] = [
  // The flour gate. The mill narrows in two lifts over the stone house.
  // The bake shop is across the lane from it, leaving the ovens their
  // own flue and the morning queue a sunny pocket facing the grove.
  {
    name: 'Flour Steps',
    ink: 7,
    houses: [
      [
        'shop',
        0,
        19,
        [
          [-42, 32],
          [-13, 29],
          [-11, 9],
          [-44, 3],
        ],
        0,
        'BAKEHOUSE',
      ],
      [
        'long',
        0,
        24,
        [
          [-42, -4],
          [-5, -8],
          [12, -16],
          [6, -32],
          [-43, -29],
        ],
        0,
        'STONE MILL',
      ],
      [
        'homes',
        24,
        39,
        [
          [-39, -8],
          [-9, -11],
          [7, -18],
          [3, -28],
          [-40, -26],
        ],
      ],
      [
        'sun',
        39,
        56,
        [
          [-36, -11],
          [-15, -14],
          [-11, -23],
          [-36, -24],
        ],
      ],
      [
        'hall',
        0,
        32,
        [
          [19, 19],
          [44, 31],
          [39, -32],
          [22, -24],
          [15, 1],
        ],
        0,
        'BREAD SCHOOL',
      ],
      [
        'homes',
        32,
        48,
        [
          [22, 13],
          [40, 22],
          [37, -19],
          [26, -16],
          [19, 1],
        ],
      ],
    ],
    courts: [[1.8, 10, 10.5, 'grove']],
    roofs: ['kitchen', null, null, 'water', null, 'orchard'],
  },
  // Sailmakers cut cloth upstairs, above the passage linking the fitting
  // rooms and the loft. The wet work is a low shed with its own recovery
  // roof at the end of the rinse yard. The north-light floor runs west.
  {
    name: 'Reef and Tack',
    ink: 2,
    houses: [
      [
        'shop',
        0,
        17,
        [
          [-47, 36],
          [-9, 32],
          [-14, 14],
          [-52, 9],
        ],
        0,
        'SAIL LOFT',
      ],
      [
        'hall',
        0,
        17,
        [
          [11, 42],
          [43, 44],
          [52, 30],
          [47, -10],
          [19, -6],
        ],
        0,
        'RIGGING',
      ],
      [
        'bridge',
        17,
        26,
        [
          [-40, 30],
          [31, 36],
          [34, 22],
          [-42, 18],
        ],
      ],
      [
        'long',
        17,
        62,
        [
          [20, 13],
          [45, 16],
          [44, -6],
          [23, -3],
        ],
      ],
      [
        'homes',
        62,
        87,
        [
          [24, 10],
          [42, 13],
          [41, -3],
          [26, 0],
        ],
      ],
      [
        'sun',
        0,
        36,
        [
          [-52, 2],
          [-22, 7],
          [-10, -15],
          [-16, -39],
          [-45, -44],
        ],
        0,
        'CUTTING ROOM',
      ],
      [
        'long',
        0,
        15,
        [
          [-5, -20],
          [42, -16],
          [50, -39],
          [4, -44],
        ],
        0,
        'DYE WORKS',
      ],
    ],
    courts: [[3, 2, 10.8, 'pool']],
    roofs: [null, null, null, null, 'lantern', 'loom', 'water'],
  },
  // Opticians' court. A clipped glass tower west of the public square
  // steps off the deep grinding floor. The long, quiet calibration room
  // occupies the north edge and a free-standing repair counter faces
  // both the street and the small second court around the east corner.
  {
    name: 'Prism Yard',
    ink: 5,
    houses: [
      [
        'hall',
        0,
        42,
        [
          [-58, 23],
          [-35, 36],
          [-15, 21],
          [-20, -20],
          [-45, -36],
          [-58, -19],
        ],
        0,
        'LENS GUILD',
      ],
      [
        'sun',
        42,
        84,
        [
          [-54, 19],
          [-36, 30],
          [-19, 18],
          [-23, -14],
          [-43, -29],
          [-54, -15],
        ],
      ],
      [
        'core',
        84,
        103,
        [
          [-48, 1],
          [-28, 8],
          [-27, -11],
          [-42, -23],
          [-49, -13],
        ],
      ],
      [
        'long',
        0,
        23,
        [
          [-12, -10],
          [16, -8],
          [50, -17],
          [58, -34],
          [-10, -36],
        ],
        0,
        'OPTICS LAB',
      ],
      [
        'shop',
        0,
        15,
        [
          [19, 36],
          [56, 30],
          [49, 19],
          [22, 14],
        ],
        0,
        'LENS REPAIR',
      ],
      [
        'homes',
        0,
        51,
        [
          [-19, 34],
          [5, 34],
          [2, 23],
          [-10, 21],
        ],
        0,
        'PRISM YARD',
      ],
    ],
    courts: [
      [4.5, 7, 9.6, 'forum'],
      [37, 3, 11, 'grove'],
    ],
    roofs: [null, null, 'lantern', 'vault', 'extraction', 'orchard'],
  },
  // A keel shop is long even by the standards of this block. Lay-up
  // and test run nose to tail under the high glazing down the west side.
  // The transfer hall bears on both sheds. The east bank is broken into
  // three short frontages so parts can come through from the service lane.
  {
    name: 'Keelwrights',
    ink: 1,
    houses: [
      [
        'long',
        0,
        21,
        [
          [-61, 44],
          [-28, 49],
          [-22, 36],
          [-27, 3],
          [-59, 7],
        ],
        0,
        'KEELWORKS',
      ],
      [
        'hall',
        0,
        21,
        [
          [-58, -2],
          [-26, -6],
          [-16, -42],
          [-53, -49],
        ],
        0,
        'TEST HALL',
      ],
      [
        'sun',
        21,
        39,
        [
          [-56, 34],
          [-29, 38],
          [-32, -13],
          [-51, -32],
        ],
      ],
      [
        'shop',
        0,
        14,
        [
          [18, 48],
          [57, 44],
          [61, 22],
          [32, 18],
          [16, 29],
        ],
        0,
        'CHANDLERY',
      ],
      [
        'homes',
        0,
        46,
        [
          [27, 11],
          [57, 13],
          [61, -26],
          [34, -31],
          [23, -13],
        ],
        0,
        'CREW HOUSE',
      ],
      [
        'homes',
        46,
        76,
        [
          [32, 7],
          [53, 8],
          [57, -22],
          [36, -26],
          [28, -12],
        ],
      ],
      [
        'long',
        0,
        28,
        [
          [-14, -17],
          [15, -11],
          [27, -35],
          [21, -49],
          [-7, -46],
        ],
        0,
        'PROPULSION',
      ],
    ],
    courts: [
      [0, 5, 12.5, 'forum'],
      [-3, 32, 10.2, 'play'],
    ],
    roofs: [null, null, 'vault', 'lantern', null, 'orchard', 'thermal'],
  },
  // A seed bank with two cultivation yards. The low east growing room
  // turns towards the junior plots, leaving a broad diagonal entrance.
  // Four stepped floors of decreasing area carry the public winter garden
  // high above the archive, on the opposite side of the irrigation court.
  {
    name: 'Rootstock',
    ink: 4,
    houses: [
      [
        'shop',
        0,
        16,
        [
          [-67, 41],
          [-31, 46],
          [-21, 28],
          [-55, 17],
        ],
        0,
        'SEED LIBRARY',
      ],
      [
        'hall',
        0,
        33,
        [
          [-67, 8],
          [-39, 14],
          [-13, -5],
          [-9, -44],
          [-60, -46],
        ],
        0,
        'ROOTSTOCK',
      ],
      [
        'long',
        33,
        76,
        [
          [-63, 4],
          [-40, 9],
          [-19, -7],
          [-13, -39],
          [-56, -42],
        ],
      ],
      [
        'homes',
        76,
        108,
        [
          [-55, 1],
          [-33, -2],
          [-22, -12],
          [-20, -35],
          [-52, -37],
        ],
      ],
      [
        'sun',
        108,
        129,
        [
          [-48, -9],
          [-30, -10],
          [-25, -30],
          [-47, -32],
        ],
      ],
      [
        'long',
        0,
        18,
        [
          [1, -19],
          [41, -11],
          [67, -22],
          [61, -46],
          [0, -42],
        ],
        0,
        'PLANT LAB',
      ],
      [
        'sun',
        0,
        37,
        [
          [33, 28],
          [65, 45],
          [67, -13],
          [47, -5],
        ],
        0,
        'NURSERY',
      ],
      [
        'homes',
        0,
        59,
        [
          [-14, 43],
          [17, 41],
          [12, 24],
          [-7, 25],
        ],
        0,
        'POLLEN HOUSE',
      ],
    ],
    courts: [
      [3, 2, 13.2, 'pool'],
      [26, 18, 7.5, 'grove'],
    ],
    roofs: ['loom', null, null, null, 'orchard', 'water', 'vault', 'kitchen'],
  },
  // The newspaper building. Copy travels over the west delivery lane
  // on the editorial floor while the bindery has its own shed opposite.
  // The print hall anchors the street. A second, quiescent garden is
  // tucked behind the public reading room, away from the loading route.
  {
    name: 'Proof House',
    ink: 6,
    houses: [
      [
        'hall',
        0,
        29,
        [
          [-72, 47],
          [-40, 57],
          [-12, 47],
          [-15, 14],
          [-63, 8],
        ],
        0,
        'DAILY PRESS',
      ],
      [
        'long',
        0,
        29,
        [
          [-67, -11],
          [-28, -5],
          [-16, -49],
          [-64, -57],
        ],
        0,
        'EDITIONS',
      ],
      [
        'bridge',
        29,
        42,
        [
          [-61, 27],
          [-42, 31],
          [-36, -32],
          [-58, -35],
        ],
      ],
      [
        'homes',
        29,
        64,
        [
          [-35, 49],
          [-17, 44],
          [-20, 19],
          [-32, 17],
        ],
      ],
      [
        'shop',
        0,
        19,
        [
          [11, 56],
          [61, 53],
          [72, 27],
          [47, 21],
          [19, 32],
        ],
        0,
        'BOOKBINDERS',
      ],
      [
        'sun',
        0,
        34,
        [
          [4, 15],
          [35, 11],
          [40, -11],
          [10, -20],
          [-1, -6],
        ],
        0,
        'READING ROOM',
      ],
      [
        'hall',
        0,
        58,
        [
          [-13, -29],
          [28, -21],
          [65, -29],
          [67, -57],
          [-8, -54],
        ],
        0,
        'PROOF HOUSE',
      ],
      [
        'homes',
        58,
        95,
        [
          [8, -30],
          [31, -26],
          [57, -33],
          [58, -52],
          [15, -49],
        ],
      ],
    ],
    courts: [
      [1, 32, 9.6, 'forum'],
      [54, -1, 13.7, 'grove'],
    ],
    roofs: [null, null, null, 'kitchen', 'loom', 'lantern', null, 'thermal'],
  },
]
