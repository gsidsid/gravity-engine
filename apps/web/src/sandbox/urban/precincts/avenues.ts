import { bend, type Drawing } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// The two train sheds diverge to follow the approaches. A hotel and the
// conductor school are carried on the deep end abutments of a long arch.
export function meridian(d: Drawing) {
  wing(d, 'homes', [
    [-130, 12, -26, 71, 0, -127],
    [-113, 28, -48, 98, 0, -107],
    [-78, 29, -40, 101, 0, -72],
    [-63, 2, -26, 61],
  ])
  wing(d, 'pier', [
    [68, 14, -48, 68, 0, 59],
    [97, 41, -51, 81, 0, 92],
    [129, 19, -26, 68, 0, 130],
  ])
  wing(d, 'exchange', [
    [-86, -25, -50, 51],
    [-29, -18, -60, 66],
    [61, -23, -57, 62, 0, 49],
    [101, -19, -41, 43],
  ])
  wing(d, 'atelier', [
    [-79, 31, -7, 28],
    [-56, 45, -6, 34],
    [44, 46, 7, 31],
    [87, 28, 1, 23],
  ])
  wing(d, 'vault', [
    [-123, 2, -21, 69, 57, -123, 62],
    [-77, 5, -27, 98, 74, -77, 91],
    [-13, 22, -41, 117, 91],
    [31, 19, -39, 110, 88, 31, 102],
    [83, 7, -22, 86, 63, 83, 94],
    [126, 10, -8, 58, 43],
  ])
  wing(d, 'span', [
    [-107, 38, 24, 59, 47],
    [-67, 48, 29, 63, 46],
    [-41, 53, 26, 63, 46],
    [32, 56, 26, 51, 39],
    [105, 36, 19, 49, 33],
  ])
  foyer(d, 'MERIDIAN', 'EXPRESS', 'LOCAL', 51, 32, 3)
}

// A sloping exchange floor bridges an open canyon. The western day market
// and eastern clearing house share the floating quotation gallery.
export function exchange(d: Drawing) {
  wing(d, 'exchange', [
    [-99, 4, -31, 111],
    [-85, 15, -39, 166, 0, -89],
    [-56, 23, -40, 169, 0, -49],
    [-47, 1, -28, 130, 0, -39],
  ])
  wing(d, 'pier', [
    [-69, 6, -19, 164],
    [-47, 11, -25, 217],
    [-25, -5, -29, 203, 0, -24],
  ])
  wing(d, 'homes', [
    [13, 2, -27, 93, 0, 4],
    [29, 14, -39, 141, 0, 24],
    [76, 20, -41, 148, 0, 64],
    [99, -1, -20, 86, 0, 93],
  ])
  wing(d, 'atrium', [
    [-61, 10, -18, 161, 126, -61, 146],
    [-31, 26, -9, 158, 117, -31, 173],
    [9, 20, -18, 148, 108, 9, 127],
    [55, 5, -27, 135, 105, 55, 124],
  ])
  wing(d, 'park', [
    [-88, 21, -8, 78, 49],
    [-22, 38, 10, 69, 42],
    [28, 30, 4, 62, 38],
    [93, 19, -1, 59, 42],
  ])
  wing(d, 'atelier', [
    [-92, 30, 5, 27],
    [-48, 36, -15, 35],
    [69, 31, -11, 24],
    [86, 20, 8, 17],
  ])
  foyer(d, 'CIVIC EXCHANGE', 'MARKETS', 'ACCOUNTS', 35, 19, 2)
}

// Night distribution and the food auction. Wide ventilators cascade
// above the market floor. Windows under the lip light the end platforms.
export function auction(d: Drawing) {
  wing(d, 'atelier', [
    [-137, 6, -19, 41],
    [-99, 18, -38, 56],
    [-29, 9, -43, 57],
    [29, 11, -42, 54],
    [127, 2, -25, 32],
  ])
  wing(d, 'pier', [
    [64, 8, -39, 56],
    [87, 21, -44, 87],
    [113, 12, -34, 81],
    [134, 3, -19, 55],
  ])
  wing(d, 'span', [
    [-121, 24, 3, 31],
    [-91, 38, 8, 35],
    [-49, 34, -9, 32],
    [75, 40, -4, 27],
    [132, 23, -4, 18],
  ])
  wing(d, 'park', [
    [-118, 28, 11, 50, 31],
    [-77, 35, 9, 54, 39],
    [-22, 39, 13, 54, 43],
    [41, 37, 12, 47, 34],
    [82, 31, 3, 43, 25],
  ])
  for (const i of [0, 1, 2]) {
    const x = -104 + i * 52
    wing(d, 'vault', [
      [x - 19, 4, -24, 52 + i * 2, 39, x - 13, 60 + i * 2],
      [x + 14, 21, -29, 72 + i * 4, 49, x + 22, 64 + i * 4],
      [x + 26, 18, -29, 71 + i * 4, 53, x + 32],
    ])
  }
  foyer(d, 'NIGHT AUCTION', 'PRODUCE', 'DISPATCH', 55, 23, 0)
}

// A fan of hangars shelters the museum's collection. Each radial blade
// bridges the concourse to a different part of the curving archive.
export function compass(d: Drawing) {
  wing(
    d,
    'atelier',
    bend(0, 29, 125, 81, 31, 27, [
      [180, 41],
      [207, 52],
      [237, 70],
      [260, 71],
      [292, 66],
      [326, 49],
      [359, 38],
    ]),
  )
  wing(d, 'exchange', [
    [-88, 12, -26, 36],
    [-41, 33, -29, 57],
    [44, 29, -22, 66],
    [98, 10, -13, 38],
  ])
  wing(d, 'pier', [
    [-19, 25, -27, 78],
    [-6, 33, -49, 102],
    [17, 19, -32, 73],
  ])
  for (const [x, bx, y] of [
    [-63, -107, 79],
    [-34, -62, 98],
    [-9, -17, 121],
    [21, 36, 110],
    [49, 87, 93],
  ]) {
    const z = 38 - Math.abs(x) * 0.26,
      w = -51 + Math.abs(bx) * 0.26
    wing(d, 'vault', [
      [x - 10, z - 8, w + 3, y - 27, 41, bx - 14, y - 17],
      [x + 3, z, w, y, 57, bx + 3],
      [x + 11, z - 1, w + 1, y - 9, 48, bx + 12, y - 18],
    ])
  }
  foyer(d, 'COMPASS MUSEUM', 'COLLECTION', 'ARCHIVE', 32, 18, 1)
}
