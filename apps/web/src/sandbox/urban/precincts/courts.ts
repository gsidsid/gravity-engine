import { bend, type Drawing } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// Stone steps turn into a hanging orchard over the public winter garden.
// The upper loop has its own centre, so the afternoon side is much deeper.
export function willow(d: Drawing) {
  wing(
    d,
    'homes',
    bend(-3, -4, 102, 51, 37, 22, [
      [151, 42],
      [180, 71],
      [205, 72],
      [235, 112],
      [259, 117],
      [286, 95],
      [316, 93],
      [347, 56],
      [375, 43],
    ]),
  )
  wing(d, 'exchange', [
    [-64, 1, -34, 88],
    [-47, 6, -44, 122],
    [-5, -8, -42, 128],
    [19, -13, -32, 108],
  ])
  wing(
    d,
    'park',
    bend(-4, -5, 91, 46, 24, 14, [
      [169, 72, 58],
      [214, 104, 87],
      [248, 146, 123],
      [270, 139, 116],
      [308, 105, 93],
      [349, 86, 64],
      [387, 65, 40],
    ]),
  )
  wing(d, 'atrium', [
    [45, 36, 10, 57, 0, 40, 63],
    [72, 43, -5, 72, 0, 67, 58],
    [95, 22, -8, 61, 0, 91, 45],
  ])
  wing(d, 'park', [
    [-81, 33, 15, 35, 21],
    [-29, 53, 34, 35, 21],
    [24, 51, 30, 36, 22],
    [70, 32, 15, 40, 25],
  ])
  foyer(d, 'WILLOW HALL', 'GARDENS', 'NURSERY', 34, 22, 0)
}

// The thermal pools face into a protected oval. Two halves of an insulated
// barrel roof spring from different heights and leave an opening to the sky.
export function tides(d: Drawing) {
  wing(
    d,
    'atelier',
    bend(0, -4, 71, 54, 31, 24, [
      [128, 32],
      [153, 31],
      [187, 46],
      [226, 53],
      [263, 59],
      [299, 55],
      [335, 43],
      [374, 28],
      [405, 30],
    ]),
  )
  wing(d, 'atrium', [
    [-61, 12, -14, 43, 0, -59],
    [-39, 16, -33, 74, 0, -43],
    [-14, 12, -44, 82, 0, -12],
    [7, 11, -38, 79, 0, 10],
    [36, 4, -22, 49, 0, 45],
  ])
  wing(d, 'vault', [
    [-68, -4, -15, 52, 39, -66, 62],
    [-42, 7, -34, 88, 70, -48, 81],
    [-15, 6, -49, 98, 80, -10],
    [13, 2, -48, 88, 68, 23, 75],
    [59, -1, -22, 47, 33, 60, 58],
  ])
  wing(
    d,
    'park',
    bend(4, 12, 58, 42, 21, 18, [
      [23, 33, 20],
      [58, 35, 22],
      [94, 36, 23],
      [131, 43, 25],
      [161, 52, 28],
    ]),
  )
  // Deep blue light well, ringed in warm tile.
  wing(d, 'span', [
    [-47, 21, 3, 11],
    [-26, 34, 1, 17],
    [13, 32, -3, 21],
    [42, 19, 0, 13],
  ])
  foyer(d, 'TIDAL BATHS', 'POOLS', 'STEAM', 27, 21, 1)
}

// The opera's open terraces face the stage. The rehearsal studios on
// the far side sit behind the scalloped edge of the auditorium.
export function lyre(d: Drawing) {
  wing(d, 'homes', [
    [-86, 5, -33, 62],
    [-69, 1, -52, 83, 0, -61],
    [-17, -3, -64, 97, 0, -4],
    [66, -11, -54, 63],
    [89, 0, -22, 51],
  ])
  wing(
    d,
    'exchange',
    bend(1, 1, 93, 61, 34, 24, [
      [124, 36],
      [156, 64],
      [181, 85],
      [218, 111],
      [259, 119],
      [295, 96],
      [341, 77],
      [389, 42],
    ]),
  )
  wing(
    d,
    'park',
    bend(1, 2, 66, 46, 18, 20, [
      [125, 25],
      [174, 37],
      [210, 52],
      [260, 56],
      [310, 49],
      [361, 41],
      [405, 27],
    ]),
  )
  wing(d, 'vault', [
    [-91, 18, -19, 90, 69, -86, 80],
    [-66, 34, -42, 117, 88, -52, 101],
    [-21, 11, -58, 133, 97, 2],
    [16, 4, -55, 127, 93, 39, 111],
    [68, 7, -33, 100, 76, 72, 88],
    [88, 16, -6, 82, 62, 89, 74],
  ])
  wing(d, 'span', [
    [-73, 40, 21, 54, 39, -68],
    [-15, 60, 43, 53, 34],
    [27, 55, 28, 55, 37],
    [76, 36, 12, 49, 28],
  ])
  foyer(d, 'LYRE OPERA', 'TICKETS', 'STAGE', 36, 27, 3)
}

// The Senate overlooks a tall, planted sky court on the spur between
// the two chambers. Overhead galleries link the public and members' floors.
export function assembly(d: Drawing) {
  wing(
    d,
    'homes',
    bend(-29, -4, 83, 56, 38, 25, [
      [144, 84],
      [178, 110],
      [212, 147],
      [247, 153],
      [286, 123],
      [328, 72],
    ]),
  )
  wing(d, 'pier', [
    [-94, -9, -34, 127, 0, -88],
    [-76, -3, -45, 186, 0, -69],
    [-42, 2, -52, 193, 0, -29],
    [-21, -12, -43, 163],
  ])
  wing(d, 'atrium', [
    [-66, -3, -21, 183, 143, -69, 174],
    [-31, 13, -45, 236, 139],
    [-9, 8, -51, 232, 125, -9, 206],
    [42, -9, -26, 151, 79, 42, 131],
  ])
  wing(
    d,
    'exchange',
    bend(45, -3, 69, 53, 31, 24, [
      [218, 115],
      [250, 151],
      [286, 166],
      [323, 161],
      [357, 135],
      [395, 99],
      [437, 68],
    ]),
  )
  wing(d, 'park', [
    [-64, 26, -1, 106, 86],
    [-33, 43, 17, 106, 89],
    [27, 44, 11, 113, 91],
    [94, 18, -9, 118, 94],
  ])
  wing(d, 'span', [
    [-92, 37, 17, 59, 41],
    [-48, 54, 27, 58, 40],
    [40, 58, 36, 61, 44],
    [91, 37, 23, 64, 46],
  ])
  foyer(d, 'ASSEMBLY', 'PUBLIC', 'COUNCIL', 44, 28, 2)
}
