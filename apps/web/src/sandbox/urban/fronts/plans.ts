// Each plot is a section through a particular business or block of flats.
// A cut is a full-height splay of the left (+) or right (-) street corner.
// The last three numbers allow a course to lean, or contract at its head.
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
  shift?: number,
  setback?: number,
  taper?: number,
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
      ['home', -24, 24, -18, -1, 0, 26, 4.8],
      ['sun', -24.3, 4, -0.4, 17, 0, 14, 6.1],
      ['home', 5, 24, 0.25, 16, 0, 21, -4, -1],
      ['sun', -18, 1, 0.8, 10, 14, 20, -2.73],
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
      ['home', -28, -8, -17, 20, 0, 54, 6.5, 1, -1, 0.89],
      ['hotel', 7, 28, -20, 16, 0, 41, -5.7, -1, 0, 0.91],
      ['sun', -8.7, 8.7, -16, -6, 0, 21, 2],
      ['link', -10.8, 9.4, 0.5, 13, 25, 33, -2.5],
      ['shaft', -24, -12, -20, -11, 0, 47, 2.4],
    ],
    cap: ['terrace', -17, 1.4, 5.4, 8.4],
    courts: [[17, -10, 41, 9]],
  },
  // Apricot Court. The corner maisonettes lean over the covered yard.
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
      ['home', -36, -16, -22, 16, 0, 37, 8, 2.7, 0, 0.9],
      ['hotel', -15, 34, -22, -2, 0, 27, -5],
      ['sun', -12, 36, -1, 21, 0, 17, 10],
      ['home', 8, 34, -0.5, 19, 17, 27, -3],
      ['home', -10, 32, -19, 17, 27, 52, 13, -3, -1, 0.94],
      ['hotel', -9, 24, -18, 7, 52, 69, -8, 1.7],
    ],
    cap: ['fan', 12, -9, 6, 5],
    courts: [
      [6, 12, 52, 13],
      [-23, -9, 37, 11],
    ],
  },
  // Spindle. High north lights behind a tapered two-storey cloth market.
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
      ['store', -25, 24, -18, 2, 0, 30, 4.75],
      ['sun', -25, 25, 2.7, 17, 0, 16, -6, 0, -2.2, 0.91],
      ['shaft', -23, -9, 2.3, 11, 16, 26, 2.7],
      ['link', -8, 16, 2.45, 9.43, 16, 22, -3.2],
    ],
    cap: ['saw', 0.2, -8, 20.6, 7.24],
    courts: [[7, 4.58, 22, 12]],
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
      ['stage', -27, 12, -20, 6, 0, 40, -4.9, 2.1],
      ['sun', -29, 28, 6.5, 17, 0, 18, 8, 0, 2.9],
      ['stage', 13.1, 31, -14, 5.6, 0, 26, -4, -1, -1, 0.86],
      ['link', -13, 25, 3.1, 14.9, 18, 24, -6, -4],
    ],
    cap: ['coil', -4, -6.8, 10, 9],
    courts: [[-20, 12, 18, 10]],
  },
  // Rill. A vaulted training pool and raised viewing gallery.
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
      ['sun', -39, 21, -22, 8, 0, 36, 5],
      ['stage', 22, 42, -24, 15, 0, 32, -7, -2],
      ['hotel', -37, 37, 9, 22, 0, 19, 6, -2, 0.67, 0.94],
      ['link', -24, 32, 6.54, 16.72, 21, 28, -5],
    ],
    cap: ['barn', -9, -7, 26, 13.24],
    courts: [[11, 19, 19, 17]],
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
      ['office', -26, 25, -17, 13, 0, 19, 8.54, -0.44, 1.3, 0.94],
      ['store', -19, 26, -16, 8, 19, 38, -6, -4.23, 1],
      ['office', -26, 20, -14, 16, 38, 52, 4.71, 2.4, -2.31, 0.91],
      ['shaft', -23, -3, -13, 6, 52, 59, -3.8],
      ['link', -17, 20, 6.1, 16.8, 24, 31, 3.12, 1, -0.4],
    ],
    cap: ['fan', -14, -4.8, 6.54, 4.8],
    courts: [
      [-2, 11.36, 19, 16],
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
      ['hotel', -32, 31, -21, 3, 0, 31, 7],
      ['office', -33, 32, 3.5, 19, 0, 15, -5, 0, 1],
      ['shaft', -31, -17, 4, 17, 15, 55, 3.2, -1, -1],
      ['office', -30, 5, -19, 3.8, 31, 83, 6.3, 4, 0, 0.93],
      ['sun', 7, 30, -18, -0.5, 31, 49, -4, -2],
      ['link', -20, 28, 0.5, 16, 38, 47, -8, -2, 0.4, 0.9],
    ],
    cap: ['light', -10, -7.3, 11.9, 7],
    courts: [
      [13, 12, 15, 22],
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
      ['shaft', -38, -20, -22, 16, 0, 88, 5.7, 3],
      ['office', 7, 40, -21, 22, 0, 102, -10, -2, 0, 0.92],
      ['stage', -22, 9, -21, 9, 0, 32, 4.5],
      ['link', -27, 21, 6, 21, 17, 28, -3.4],
      ['link', -23, 14, -13, 14, 56, 68, 7],
      ['office', -36, -3, -15, 18, 68, 82, -6, 1.5, -2, 0.92],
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
      ['mill', -24, 7, -17, 13, 0, 20, 5.7, 0, -1.1, 0.93],
      ['store', 8, 24, -16, 17, 0, 16, -3.6],
      ['link', -12, 17, 11.8, 17.3, 10, 15, 1.8, -1.8, 0.4],
    ],
    cap: ['flue', -10, -5, 10, 8],
    courts: [[15, -5, 16, 9]],
  },
  // Blue Run. A filter house with V-shaped hoppers and a test station.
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
      ['store', -28, 30, -20, -4, 0, 33, 4],
      ['mill', -24, -4, -3, 13, 0, 22, 5, -3, 1, 1.14],
      ['mill', 4, 22, -3, 13, 0, 26, -4, 4, 1.5, 1.22],
      ['link', -27, 29, -6.1, 14.4, 26, 32, -6, 0, -1],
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
      ['mill', -37, 13, -22, 8, 0, 46, 8, 2, 0, 0.9],
      ['shaft', 14, 37, -21, -2, 0, 36, -3.7],
      ['store', -36, 31, 9, 21, 0, 21, -4.8, -1, 0.46],
      ['link', -35, 31, 4.23, 19.7, 27, 35, 8],
      ['office', 9, 35, -17, 1, 36, 44, -2, -4, -2],
    ],
    cap: ['saw', -10, -6, 17, 10],
    courts: [[7, 15, 21, 18]],
  },
]
