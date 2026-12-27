import { type Drawing, bend } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// Soft northern light reaches the studios under the high cut faces.
// The tall north-facing gallery lifts off the rear wing over an atrium.
export function northlight(d: Drawing) {
  wing(d, 'atelier', [
    [-85, 15, -24, 51],
    [-68, 31, -40, 85, 0, -54],
    [-34, 19, -46, 89, 0, -14],
    [36, 6, -43, 66, 0, 56],
    [81, 16, -27, 51],
  ])
  wing(d, 'atrium', [
    [-49, 26, 1, 76],
    [-16, 33, -17, 109],
    [19, 20, -18, 98],
    [44, 9, -7, 67],
  ])
  wing(d, 'pier', [
    [12, 4, -33, 115, 0, 19],
    [34, 25, -43, 183, 0, 51],
    [56, 26, -37, 172, 0, 67],
    [77, 9, -22, 101, 0, 83],
  ])
  wing(d, 'exchange', [
    [-79, 19, -28, 87, 51, -68],
    [-49, 14, -33, 129, 62, -30],
    [-29, 12, -26, 124, 71, -12],
  ])
  wing(d, 'vault', [
    [-49, 1, -24, 105, 79, -40, 98],
    [-8, 12, -44, 153, 95, 6, 121],
    [11, 6, -42, 148, 102, 27, 132],
    [32, 1, -31, 108, 88, 42, 129],
  ])
  wing(d, 'span', [
    [-72, 35, 20, 54, 35],
    [-26, 41, 18, 45, 28],
    [56, 32, 12, 53, 32],
  ])
  foyer(d, 'NORTHLIGHT', 'STUDIOS', 'GALLERY', 32, 21, 1)
}

// The long split hotel steps down a sheltered promenade. Both public
// gardens are cantilevers, with the pools looking out past the balcony rail.
export function terrace(d: Drawing) {
  wing(d, 'homes', [
    [-118, 18, -21, 91],
    [-89, 13, -44, 120],
    [-36, 4, -49, 123],
    [46, 2, -37, 81],
    [101, 14, -26, 61],
  ])
  wing(d, 'exchange', [
    [-113, -1, -32, 130, 78, -98, 98],
    [-92, 5, -45, 167, 66, -85],
    [-36, -1, -42, 154, 69, -48, 141],
    [3, -4, -31, 117, 59, 3, 96],
  ])
  wing(d, 'homes', [
    [47, 28, 1, 58, 0, 39],
    [62, 39, -23, 74],
    [89, 33, -29, 108],
    [117, 18, -4, 93, 0, 112],
  ])
  wing(d, 'park', [
    [-119, 25, -6, 106, 75],
    [-71, 24, -19, 113, 82],
    [16, 9, -14, 99, 74],
    [94, 24, 1, 94, 68],
    [119, 17, -4, 93, 64],
  ])
  wing(d, 'atrium', [
    [-98, 33, -3, 48],
    [-29, 28, -12, 71],
    [-11, 21, -6, 58],
    [79, 6, -5, 46],
  ])
  wing(d, 'park', [
    [-116, 30, 8, 55, 34],
    [-54, 44, 11, 59, 39],
    [26, 41, 7, 54, 34],
    [89, 34, 18, 52, 27],
  ])
  foyer(d, 'PORT TERRACE', 'HOTEL', 'PROMENADE', 43, 15, 0)
}

// A bank of vertical propagation chambers on each side of an ascending
// glazed transfer gallery. Double bridges carry the public through the grove.
export function fern(d: Drawing) {
  wing(d, 'pier', [
    [-79, 4, -25, 79],
    [-66, 15, -34, 119],
    [-44, 21, -29, 133],
    [-31, 9, -11, 82],
  ])
  wing(d, 'atrium', [
    [16, 1, -21, 106, 0, 16, 130],
    [36, 8, -34, 157],
    [59, 14, -29, 154, 0, 59, 135],
    [79, 3, -18, 93, 0, 79, 84],
  ])
  wing(d, 'homes', [
    [-62, -5, -27, 76],
    [-43, -12, -34, 73],
    [21, -11, -29, 67],
    [52, -3, -17, 83],
  ])
  wing(d, 'park', [
    [-61, 19, 1, 104, 88],
    [-19, 30, 7, 117, 95],
    [6, 23, -7, 119, 100],
    [43, 14, -18, 137, 109],
  ])
  wing(d, 'span', [
    [-71, 19, 3, 67, 51],
    [-4, 16, -9, 83, 60],
    [44, 19, -1, 88, 64],
    [73, 10, -6, 85, 55],
  ])
  wing(d, 'park', [
    [-76, 16, -8, 43],
    [-31, 26, 1, 31],
    [11, 14, -23, 39],
    [61, 27, -7, 58],
    [78, 16, 1, 29],
  ])
  foyer(d, 'FERN HOUSE', 'ORCHARD', 'GLASSHOUSE', 25, 7, 3)
}

// An observatory hotel above a switchback of covered streets. The upper
// deck wraps the summit on the opposite diagonal to the ground arcade.
export function astra(d: Drawing) {
  wing(d, 'homes', [
    [-86, 8, -32, 71],
    [-48, 31, -49, 87, 0, -26],
    [12, 12, -47, 103, 0, 19],
    [87, -5, -29, 55],
  ])
  wing(d, 'pier', [
    [-56, 16, -8, 105],
    [-39, 33, -23, 139],
    [-22, 18, -39, 182, 0, -8],
    [11, 8, -35, 162],
  ])
  wing(d, 'exchange', [
    [23, 29, 2, 88, 0, 38, 74],
    [43, 36, -11, 112, 0, 54, 94],
    [72, 13, -21, 129, 0, 75, 116],
    [90, -3, -19, 83],
  ])
  wing(
    d,
    'atrium',
    bend(5, -7, 74, 41, 24, 21, [
      [156, 116, 82],
      [195, 157, 111],
      [223, 178, 125],
      [270, 196, 137],
      [303, 189, 125],
      [331, 169, 96],
      [383, 139, 88],
    ]),
  )
  wing(d, 'park', [
    [-83, -5, -36, 86, 61],
    [-51, 31, -5, 109, 78],
    [4, 37, 12, 114, 89],
    [64, 12, -21, 133, 93],
  ])
  wing(d, 'atelier', [
    [-88, 20, -6, 42],
    [-66, 38, 6, 63],
    [2, 18, -5, 57],
    [54, 33, 5, 46],
  ])
  foyer(d, 'ASTRA', 'OBSERVATORY', 'LODGING', 30, 11, 2)
}
