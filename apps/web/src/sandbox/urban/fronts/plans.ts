// Each plot is a section through a particular business or block of flats.
// A floor and its corresponding roof share a single plumb footprint.
// Cut measures the 45 degree corner return on each of its four jambs.
export type Skin = 'home' | 'sun' | 'link' | 'shaft' | 'hotel' | 'stage' | 'office' | 'mill' | 'store'
export type Course = [
  skin: Skin,
  left: number,
  right: number,
  back: number,
  front: number,
  floor: number,
  roof: number,
  cut: number,
]
export type Crown = 'light' | 'saw' | 'barn' | 'flue' | 'fan' | 'terrace' | 'coil'
export type Cap = [kind: Crown, x: number, z: number, u: number, v: number]
export type Court = [x: number, z: number, y: number, run: number]
export type Stall =
  | 'garden'
  | 'kitchen'
  | 'tailor'
  | 'counter'
  | 'ticket'
  | 'clinic'
  | 'reader'
  | 'repair'
  | 'parts'
  | 'cafe'
export type Unit = [name: string, trade: Stall]
export type Plan = {
  base: number
  porch: number
  street: [Unit, Unit]
  hall: [Unit, Unit]
  courses: Course[]
  cap: Cap
  courts?: Court[]
}

// In the same order as sizes.json. Zero in the floor column means the
// top of the transfer deck. All other elevations start at the pavement.
export const plans: Plan[] = [
  // Cress Yard. A garden climbing in three stages out of a fruit market.
  {
    base: 6.73,
    porch: 3.73,
    street: [
      ['CRESS', 'garden'],
      ['PANTRY', 'kitchen'],
    ],
    hall: [
      ['SEEDS', 'garden'],
      ['BAKEHOUSE', 'cafe'],
    ],
    courses: [
      ['home', -24, 24, -18, -1, 0, 26, 1.04],
      ['sun', -24.3, 4, -0.4, 17, 0, 14, 1.3],
      ['home', 5, 24, 0.25, 16, 0, 21, 1.04],
      ['sun', -18, 1, 0.8, 10, 14, 20, 1.3],
    ],
    cap: ['light', -6, -9.6, 12, 5.9],
    courts: [
      [-7, 13.1, 14, 13],
      [14, 10, 21, 9],
    ],
  },
  // Treadle. A shared workroom hangs between two wings of small flats.
  {
    base: 8.06,
    porch: 4.68,
    street: [
      ['TREADLE', 'tailor'],
      ['LINEN', 'counter'],
    ],
    hall: [
      ['MENDING', 'tailor'],
      ['COFFEE', 'cafe'],
    ],
    courses: [
      ['home', -28, -8, -17, 20, 0, 54, 1.04],
      ['hotel', 7, 28, -20, 16, 0, 41, 1.14],
      ['sun', -8.7, 8.7, -16, -6, 0, 21, 1.3],
      ['link', -10.8, 9.4, 0.5, 13, 25, 33, 0.84],
      ['shaft', -24, -12, -20, -11, 0, 47, 0.96],
    ],
    cap: ['terrace', -17, 1.4, 5.4, 8.4],
    courts: [[17, -10, 41, 9]],
  },
  // Apricot Court. Maisonettes step back from the shared conservatory.
  {
    base: 7.57,
    porch: 3.42,
    street: [
      ['APRICOT', 'cafe'],
      ['GROCER', 'garden'],
    ],
    hall: [
      ['DINING', 'kitchen'],
      ['KEYS', 'counter'],
    ],
    courses: [
      ['home', -36, -16, -22, 16, 0, 37, 1.04],
      ['hotel', -15, 34, -22, -2, 0, 27, 1.14],
      ['sun', -13, 36, -1.76, 21, 0, 17, 1.3],
      ['home', -12, 34, -1.38, 19, 17, 27, 1.04],
      ['home', -10, 32, -19, 17, 27, 52, 1.04],
      ['hotel', -9, 24, -18, 7, 52, 69, 1.14],
    ],
    cap: ['fan', 12, -9, 6, 5],
    courts: [
      [6, 12, 52, 13],
      [-23, -9, 37, 11],
    ],
  },
  // Spindle. High north lights behind a two-storey cloth market.
  {
    base: 8.76,
    porch: 5.27,
    street: [
      ['SPINDLE', 'tailor'],
      ['SILK', 'counter'],
    ],
    hall: [
      ['CANVAS', 'tailor'],
      ['DYES', 'parts'],
    ],
    courses: [
      ['store', -25, 24, -18, 1.1, 0, 30, 1.16],
      ['sun', -25, 25, 1.25, 17, 0, 16, 1.3],
      ['shaft', -23, -9, 2.3, 11, 16, 26, 0.96],
      ['link', -8, 16, 2.45, 9.43, 16, 22, 0.84],
    ],
    cap: ['saw', 0.2, -8, 20.6, 7.24],
    courts: [[7, 5.27, 22, 12]],
  },
  // Coda. A dark fly tower rises out of the splayed foyer.
  {
    base: 9.53,
    porch: 5.62,
    street: [
      ['CODA', 'ticket'],
      ['PROGRAMMES', 'reader'],
    ],
    hall: [
      ['COATS', 'counter'],
      ['INTERVAL', 'cafe'],
    ],
    courses: [
      ['stage', -27, 12, -20, 6, 0, 40, 1.52],
      ['sun', -29, 28, 6.5, 17, 0, 18, 1.3],
      ['stage', 13.1, 31, -14, 5.6, 0, 26, 1.52],
      ['link', -13, 25, 6.92, 14.9, 18, 24, 0.84],
    ],
    cap: ['coil', -4, -6.8, 10, 9],
    courts: [[-20, 12, 18, 10]],
  },
  // Rill. A covered training pool and raised viewing gallery.
  {
    base: 7.91,
    porch: 4.71,
    street: [
      ['RILL BATHS', 'ticket'],
      ['SPRING', 'cafe'],
    ],
    hall: [
      ['THERAPY', 'clinic'],
      ['LOCKERS', 'counter'],
    ],
    courses: [
      ['sun', -39, 21, -22, 8, 0, 36, 1.3],
      ['stage', 22, 42, -24, 15, 0, 32, 1.52],
      ['hotel', -37, 21, 9, 22, 0, 19, 1.14],
      ['link', -24, 23, 8.24, 16.72, 21, 28, 0.84],
    ],
    cap: ['barn', -9, -7, 26, 13.24],
    courts: [[9, 19, 19, 17]],
  },
  // Folio. Long inset reading rooms between the book stacks.
  {
    base: 6.41,
    porch: 4.24,
    street: [
      ['FOLIO', 'reader'],
      ['PRESS', 'repair'],
    ],
    hall: [
      ['BINDING', 'parts'],
      ['BOOKS', 'reader'],
    ],
    courses: [
      ['office', -26, 25, -17, 17.86, 0, 19, 1.21],
      ['store', -25, 24, -16, 12.1, 19, 38, 1.16],
      ['office', -24, 23, -15, 11.21, 38, 52, 1.21],
      ['shaft', -23, -3, -13, 6, 52, 59, 0.96],
      ['link', -17, 20, 11.83, 16.58, 24, 31, 0.84],
    ],
    cap: ['fan', -14, -4.8, 6.54, 4.8],
    courts: [
      [-2, 14.38, 19, 16],
      [9, 1, 52, 12],
    ],
  },
  // Rue. A live-in clinic around a sunny patient terrace.
  {
    base: 8.29,
    porch: 3.56,
    street: [
      ['RUE CLINIC', 'clinic'],
      ['PHARMACY', 'counter'],
    ],
    hall: [
      ['RECOVERY', 'clinic'],
      ['HERBS', 'garden'],
    ],
    courses: [
      ['hotel', -32, 31, -21, 3, 0, 31, 1.14],
      ['office', -33, 32, 3.5, 19, 0, 15, 1.21],
      ['shaft', -31, -17, 4, 17, 15, 55, 0.96],
      ['office', -30, 5, -19, 2.61, 31, 83, 1.21],
      ['sun', 7, 30, -18, -0.5, 31, 49, 1.3],
      ['link', -20, 28, 2.72, 16, 38, 47, 0.84],
    ],
    cap: ['light', -10, -7.3, 11.9, 7],
    courts: [
      [11, 12, 15, 20],
      [17, -10, 49, 12],
    ],
  },
  // The Weir. Picture stages span between the soundproof editing rooms.
  {
    base: 10.02,
    porch: 5.49,
    street: [
      ['WEIR STUDIOS', 'ticket'],
      ['DAILIES', 'cafe'],
    ],
    hall: [
      ['EDIT', 'repair'],
      ['STILL LAB', 'parts'],
    ],
    courses: [
      ['shaft', -38, -20, -22, 16, 0, 88, 0.96],
      ['office', 7, 40, -21, 22, 0, 102, 1.21],
      ['stage', -22, 9, -21, 9, 0, 32, 1.52],
      ['link', -27, 21, 6, 21, 17, 28, 0.84],
      ['link', -23, 14, -14, 14, 56, 68, 0.84],
      ['office', -35, -4, -13, 13, 68, 82, 1.21],
    ],
    cap: ['terrace', 19, -4.37, 9.52, 11.5],
    courts: [[-5, -1, 32, 18]],
  },
  // Slipware. A low kiln shop with a separate cooling apron.
  {
    base: 6.54,
    porch: 5.43,
    street: [
      ['SLIPWARE', 'parts'],
      ['FIRING', 'repair'],
    ],
    hall: [
      ['CLAY', 'parts'],
      ['ORDERS', 'counter'],
    ],
    courses: [
      ['mill', -24, 7, -17, 13, 0, 20, 1.42],
      ['store', 8, 24, -16, 17, 0, 16, 1.16],
      ['link', -12, 17, 11.8, 16.94, 10, 15, 0.84],
    ],
    cap: ['flue', -10, -5, 10, 8],
    courts: [[15, -5, 16, 9]],
  },
  // Blue Run. A filter house with separate hoppers and a test station.
  {
    base: 7.42,
    porch: 4.84,
    street: [
      ['BLUE RUN', 'repair'],
      ['WATER LAB', 'clinic'],
    ],
    hall: [
      ['SAMPLES', 'counter'],
      ['VALVES', 'parts'],
    ],
    courses: [
      ['store', -28, 30, -20, -4, 0, 33, 1.16],
      ['mill', -26, -4, -3.91, 14, 0, 22, 1.42],
      ['mill', 4, 26, -3.91, 14, 0, 26, 1.42],
      ['link', -25, 25, -3.6, 13.16, 26, 32, 0.84],
    ],
    cap: ['coil', -2, -12, 17, 6.6],
    courts: [[-16, 4, 22, 11]],
  },
  // Chain Ferry. A maintenance hall bridged by a dispatcher gallery.
  {
    base: 9.07,
    porch: 5.86,
    street: [
      ['CHAIN FERRY', 'repair'],
      ['TOOLS', 'parts'],
    ],
    hall: [
      ['FREIGHT', 'counter'],
      ['FITTING', 'repair'],
    ],
    courses: [
      ['mill', -37, 13, -22, 8, 0, 46, 1.42],
      ['shaft', 14, 37, -21, -2, 0, 36, 0.96],
      ['store', -36, 31, 9, 21, 0, 21, 1.16],
      ['link', -35, 30, 7.4, 19.7, 27, 35, 0.84],
      ['office', 14.2, 35, -18, -2.2, 36, 44, 1.21],
    ],
    cap: ['saw', -10, -6, 17, 10],
    courts: [[7, 15, 21, 18]],
  },
]
