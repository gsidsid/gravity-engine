import type { Commission } from './commission'

// Two long plots on the elevated street. Each crossing seats on both
// end walls, leaving a public route to at least one garden.
// A bridge to the infirmary clears the long play court and allotment.
const fulmar: Commission = {
  name: 'Fulmar House',
  ink: 0,
  houses: [
    ['shop', 0, 46, [[-79, 44], [-29, 44], [-21, 36], [-21, -47], [-79, -47]], 0, 'FULMAR'],
    ['homes', 46, 154, [[-69, 36], [-27, 36], [-27, -41], [-69, -41]]],
    ['sun', 0, 89, [[27, 10], [75, 10], [75, -48], [27, -48]], 0, 'HAVEN'],
    ['shop', 0, 17, [[27, 51], [74, 51], [74, 21], [27, 21]], 0, 'SUPPER'],
    ['long', 0, 23, [[-12, -24], [16, -24], [16, -51], [-12, -51]], 0, 'CARE'],
    ['bridge', 29, 38, [[-25, -10], [31, -10], [31, -21], [-25, -21]]],
  ],
  courts: [[2, 21, 16.1, 'play'], [10, -2, 7.8, 'grove']],
  entry: [0, 'pier', 0],
  roofs: [null, 'orchard', 'vault', 'kitchen', 'thermal', null],
}

// Two broad wings rise from a common quay. Restaurants flank a clear view of the ferry entrance.
const slip: Commission = {
  name: 'Boatmans Exchange',
  ink: 1,
  houses: [
    ['hall', 0, 35, [[-81, -5], [84, -5], [84, -55], [-81, -55]], 0, 'FERRIES'],
    ['homes', 35, 117, [[-72, -11], [-13, -11], [-13, -50], [-72, -50]]],
    ['sun', 35, 74, [[13, -16], [74, -16], [74, -49], [13, -49]]],
    ['long', 0, 38, [[-83, 53], [-46, 53], [-46, 4], [-83, 4]], 0, 'LANTERN'],
    ['shop', 0, 19, [[29, 51], [79, 51], [79, 15], [21, 15], [21, 43]], 0, 'THE MESS'],
    ['bridge', 12, 21, [[-73, 8], [-60, 8], [-60, -9], [-73, -9]]],
  ],
  courts: [[0, 13, 14.8, 'grove'], [-26, 26, 12.2, 'play']],
  entry: [0, 'pier', 0],
  roofs: [null, 'lantern', 'orchard', 'water', 'kitchen', null],
}

// The heavy loading bridge keeps wire intake to the west of the dispatch tower.
const armature: Commission = {
  name: 'Armature Works',
  ink: 6,
  houses: [
    ['long', 0, 52, [[-79, 51], [-20, 51], [-20, -2], [-79, -2]], 0, 'COILWORKS'],
    ['hall', 0, 42, [[33, 47], [78, 47], [78, -51], [33, -51]], 0, 'DISPATCH'],
    ['core', 42, 154, [[38, 16], [73, 16], [73, -44], [38, -44]]],
    ['shop', 0, 29, [[-76, -13], [-36, -13], [-36, -47], [-76, -47]], 0, 'WIRE LAB'],
    ['sun', 0, 17, [[-27, -11], [13, -11], [20, -18], [20, -47], [-27, -47]], 0, 'SAMPLES'],
    ['bridge', 24, 31, [[-25, 13], [38, 13], [38, 3], [-25, 3]]],
  ],
  courts: [[8, 28, 13.6, 'forum'], [-10, 38, 7.6, 'grove']],
  entry: [0, 'works', 0],
  roofs: ['loom', null, 'extraction', 'thermal', 'lantern', null],
}

// A narrow pump passage follows the canteen. The assembly bridge runs to the motor lab.
const basin: Commission = {
  name: 'Breakwater Yards',
  ink: 3,
  houses: [
    ['hall', 0, 61, [[-25, 55], [24, 55], [24, -53], [-32, -53], [-32, 48]], 0, 'BREAKWATER'],
    ['sun', 61, 117, [[-30, 9], [14, 9], [14, -45], [-30, -45]]],
    ['long', 0, 39, [[37, 48], [84, 48], [84, -18], [37, -18]], 0, 'MOTOR LAB'],
    ['shop', 0, 20, [[-82, 48], [-43, 48], [-43, 17], [-82, 17]], 0, 'CANTEEN'],
    ['core', 0, 72, [[-81, -20], [-49, -20], [-49, -55], [-81, -55]]],
    ['bridge', 26, 35, [[20, 16], [41, 16], [41, 5], [20, 5]]],
  ],
  courts: [[-61, -2, 15, 'forum'], [49, -38, 13.8, 'grove']],
  entry: [0, 'works', 3],
  roofs: [null, 'lantern', 'extraction', 'kitchen', 'water', null],
}

// Orthogonal bridges link the clinic, trauma bays and two inpatient wings.
const saffron: Commission = {
  name: 'Saffron Infirmary',
  ink: 2,
  houses: [
    ['hall', 0, 37, [[-79, 1], [12, 1], [12, -49], [-79, -49]], 0, 'TRAUMA'],
    ['sun', 37, 80, [[-73, -5], [-41, -5], [-41, -43], [-73, -43]]],
    ['homes', 37, 154, [[-34, -6], [5, -6], [5, -42], [-34, -42]]],
    ['long', 0, 51, [[44, 45], [74, 45], [74, -51], [38, -51], [38, 39]], 0, 'REHAB'],
    ['shop', 0, 24, [[-77, 51], [-18, 51], [-18, 15], [-77, 15]], 0, 'CLINIC'],
    ['bridge', 12, 20, [[-59, 19], [-43, 19], [-43, -3], [-59, -3]]],
    ['bridge', 23, 30, [[8, -8], [42, -8], [42, -20], [8, -20]]],
  ],
  courts: [[8, 22, 17.3, 'grove'], [24, -34, 8.8, 'pool']],
  entry: [0, 'screen', 0],
  roofs: [null, 'orchard', 'thermal', 'vault', 'water', null, null],
}

// A broad walk separates the library forecourt from the archive tower.
const folio: Commission = {
  name: 'Folio Archive',
  ink: 4,
  houses: [
    ['long', 0, 48, [[-84, 54], [-29, 54], [-29, -55], [-84, -55]], 0, 'FOLIO'],
    ['core', 48, 117, [[-77, 23], [-37, 23], [-37, -51], [-77, -51]]],
    ['hall', 0, 29, [[22, 54], [80, 54], [80, 14], [15, 14], [15, 47]], 0, 'THEATRE'],
    ['sun', 0, 70, [[27, 6], [83, 6], [83, -52], [27, -52]], 0, 'LIBRARY'],
    ['shop', 0, 15, [[-18, -22], [16, -22], [16, -52], [-18, -52]], 0, 'BINDERY'],
    ['bridge', 18, 25, [[44, 18], [62, 18], [62, 2], [44, 2]]],
  ],
  courts: [[0, 0, 17.4, 'forum']],
  entry: [0, 'screen', 0],
  roofs: [null, 'vault', 'loom', 'lantern', 'extraction', null],
}

export const apartments = [fulmar, slip]
export const workshops = [armature, basin]
export const institutions = [saffron, folio]
