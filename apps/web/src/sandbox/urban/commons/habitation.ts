import type { Commission } from './commission'

// House perimeters start at the street entrance. The ground-floor wings
// are independent foundations. Each raised sill bears on a crown below.
export const habitation: readonly Commission[] = [
  // The library overlooks the sheltered play space behind the bakery.
  {
    name: 'Sorrel Cooperative',
    ink: 0,
    houses: [
      ['long', 0, 36, [[-44, 28], [-20, 28], [-20, -22], [-44, -22]], 0, 'SORREL'],
      ['shop', 0, 19, [[22, 32], [44, 32], [44, -3], [16, -3], [16, 26]], 0, 'BREAD ROOM'],
      ['sun', 19, 43, [[22, 27], [40, 27], [40, 3], [22, 3]]],
      ['homes', 0, 56, [[-13, -11], [42, -11], [42, -32], [-13, -32]], 0, 'WEST LIBRARY'],
    ],
    courts: [[-1, 6, 13.5, 'play']],
    entry: [0, 'pier', 0],
    roofs: ['orchard', null, 'water', 'lantern'],
  },

  // Two sheltered service blocks enclose a bathing court with an open front.
  {
    name: 'Kiln Stair',
    ink: 3,
    houses: [
      ['long', 0, 26, [[-52, -2], [43, -2], [43, -44], [-52, -44]], 0, 'KILN STAIR'],
      ['homes', 26, 57, [[-48, -6], [22, -6], [22, -40], [-48, -40]]],
      ['sun', 57, 87, [[-42, -11], [-14, -11], [-14, -36], [-42, -36]]],
      ['hall', 0, 35, [[-50, 44], [-19, 44], [-19, 7], [-50, 7]], 0, 'SALT BATH'],
      ['shop', 0, 21, [[26, 39], [52, 39], [52, 8], [26, 8]], 0, 'OAK KITCHEN'],
    ],
    courts: [[3, 17, 16.2, 'pool']],
    entry: [0, 'covered', 0],
    roofs: [null, null, 'vault', 'thermal', 'kitchen'],
  },

  // A broad gallery looks down the avenue above a clear passage to the chapel.
  {
    name: 'Maidens Hall',
    ink: 6,
    houses: [
      ['hall', 0, 38, [[-58, 29], [-24, 29], [-24, -36], [-58, -36]], 0, 'MAIDENS HALL'],
      ['homes', 0, 38, [[24, 36], [58, 36], [58, -31], [24, -31]], 0, 'PORTER'],
      ['bridge', 38, 51, [[-47, 24], [42, 24], [42, 11], [-47, 11]]],
      ['long', 38, 103, [[-53, 5], [-29, 5], [-29, -30], [-53, -30]]],
      ['sun', 38, 78, [[29, 5], [53, 5], [53, -25], [29, -25]]],
      ['shop', 0, 23, [[-15, -14], [16, -14], [16, -34], [-15, -34]], 0, 'VESPERS'],
    ],
    courts: [[0, -1, 10.7, 'forum']],
    entry: [0, 'covered', 0],
    roofs: [null, null, null, 'loom', 'orchard', 'kitchen'],
  },

  // Two clear openings admit deliveries to the looms beside an inset nursery.
  {
    name: 'Needle Lane',
    ink: 2,
    houses: [
      ['homes', 0, 32, [[-61, 38], [-35, 38], [-35, 1], [-61, 1]], 0, 'SPINDLE'],
      ['sun', 32, 51, [[-57, 34], [-39, 34], [-39, 6], [-57, 6]]],
      ['long', 0, 76, [[-59, -9], [-10, -9], [-10, -49], [-59, -49]], 0, 'NEEDLE LANE'],
      ['shop', 0, 25, [[-2, -2], [17, -2], [17, -44], [-2, -44]], 0, 'CLOTH HALL'],
      ['homes', 0, 50, [[27, 40], [61, 40], [61, -28], [27, -28]], 0, 'THIMBLE'],
      ['hall', 0, 18, [[-12, 49], [14, 49], [14, 27], [-12, 27]], 0, 'CRECHE'],
    ],
    courts: [[-23, 8, 11.2, 'play'], [12, 12, 9, 'grove']],
    entry: [0, 'pier', 0],
    roofs: [null, 'orchard', 'water', 'loom', 'vault', 'lantern'],
  },

  // Colonnaded flats span the approach to the baths, with a narrow garden leading to the play yard.
  {
    name: 'Fernhold',
    ink: 4,
    houses: [
      ['hall', 0, 23, [[13, 46], [61, 46], [61, 3], [13, 3]], 0, 'FERNHOLD'],
      ['long', 0, 23, [[13, -7], [67, -7], [67, -46], [13, -46]], 0, 'BATHS'],
      ['homes', 23, 61, [[17, 41], [57, 41], [57, -41], [17, -41]]],
      ['sun', 61, 129, [[21, -7], [53, -7], [53, -37], [21, -37]]],
      ['long', 61, 96, [[23, 37], [51, 37], [51, 1], [23, 1]]],
      ['shop', 0, 30, [[-67, 39], [-37, 39], [-31, 33], [-31, -5], [-67, -5]], 0, 'SEED BANK'],
      ['homes', 0, 57, [[-61, -13], [6, -13], [6, -44], [-61, -44]], 0, 'WILLOW'],
    ],
    courts: [[-9, 3, 12.4, 'grove'], [-11, 29, 11.8, 'play']],
    entry: [1, 'covered', 0],
    roofs: [null, null, null, 'lantern', 'orchard', 'extraction', 'vault'],
  },

  // A continuous gallery steps back to two residential bars above the three ledger offices.
  {
    name: 'Weir Court',
    ink: 5,
    houses: [
      ['long', 0, 33, [[-72, 9], [-38, 9], [-38, -43], [-72, -43]], 0, 'WEIR COURT'],
      ['homes', 0, 33, [[-19, 9], [14, 9], [14, -43], [-24, -43], [-24, 4]], 0, 'MOORINGS'],
      ['hall', 0, 33, [[28, 9], [72, 9], [72, -57], [28, -57]], 0, 'TIDE LEDGER'],
      ['homes', 33, 67, [[-67, 6], [66, 6], [66, -40], [-67, -40]]],
      ['sun', 67, 95, [[-64, 1], [-19, 1], [-19, -37], [-64, -37]]],
      ['long', 67, 86, [[18, 0], [62, 0], [62, -36], [18, -36]]],
      ['shop', 0, 21, [[-66, 57], [-24, 57], [-24, 27], [-66, 27]], 0, 'FISH MARKET'],
      ['hall', 0, 29, [[26, 54], [70, 54], [70, 33], [19, 33], [19, 47]], 0, 'FERRY CLUB'],
    ],
    courts: [[-4, 28, 14, 'forum'], [56, 20.5, 8.9, 'pool']],
    entry: [0, 'pier', 0],
    roofs: [null, null, null, null, 'water', 'extraction', 'kitchen', 'lantern'],
  },
]
