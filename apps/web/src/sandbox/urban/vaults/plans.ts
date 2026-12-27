// The stations run around the square reinforcement sleeve. Looking out
// along each face, across is the tangent to the right. A positive inset
// trims the lower edge to expose the underside in a high oblique view.
export type Use = 'house' | 'shift' | 'trade' | 'mill' | 'dryer' | 'lift' | 'hall'
export type Station = [
  quarter: number,
  use: Use,
  bottom: number,
  ceiling: number,
  left: number,
  right: number,
  back: number,
  out: number,
  inset: number,
  stepLeft: number,
  stepRight: number,
  gallery?: number,
  sign?: string,
]
export const layouts: Station[][] = [
  // Hanging tenements. The front passage opens into a cross-lane.
  [
    [1, 'lift', -64, 0, -15, 18, 11.69, 25.8, 2.32, 1.8, 2.2],
    [3, 'house', -64, 0, -16.7, 15.8, 11.55, 33.6, 4.12, 2.2, 3.8, -51, 'BOARDING'],
    [0, 'house', -24.3, -0.11, -37, 31, 12.5, 24.3, 2.67, 5.2, 1.2, -21.7, 'MEALS'],
    [0, 'trade', -54.6, -33.7, -29, 38, 11.82, 24.8, 3.88, 1.76, 6.27, -48.1, 'TAILOR'],
    [2, 'shift', -38.1, -1.71, -38, 33, 12.13, 25.1, 2.41, 2.63, 4.61, -27.57, 'BATHS'],
    [2, 'mill', -57.34, -45.63, -21.6, 25, 12.6, 22.17, 2.26, 3.36, 2.19],
    [1, 'mill', -47.3, -6.3, -18.2, 20.7, 22.61, 38.4, 1.731, 3.31, 5.76, -36.41, 'PUMPS'],
    [3, 'hall', -29.2, -2.7, -21.3, 20.3, 29.44, 39.1, 2.116, 4.97, 1.18, -17.42, 'TEA'],
  ],
  // Winch rooms. An open fabrication floor between the two forward bays
  // has a receiving platform and two independent crane runways.
  [
    [1, 'mill', -64, 0, -14.2, 21.1, 11.81, 35.7, 4.91, 4.3, 3.72, -39.68, 'RIGGING'],
    [3, 'lift', -64, 0, -13.7, 22.4, 11.72, 25.32, 2.16, 2.44, 5.23],
    [0, 'dryer', -17.1, -0.138, -40.2, 37.7, 13.24, 25.61, 3.18, 4.83, 6.34],
    [0, 'mill', -49.4, -35.2, -38.2, 34.2, 12.27, 23.7, 1.88, 5.72, 4.39, -46.64, 'TOOLS'],
    [3, 'trade', -58.3, -19.7, -23.17, 17.63, 21.29, 38.2, 5.35, 1.98, 6.28, -34.7, 'REPAIR'],
    [2, 'hall', -31.38, -0.93, -39.25, 21.83, 12.02, 24.44, 4.34, 8.54, 2.4, -24.17, 'CANTEEN'],
    [2, 'house', -60.31, -28.19, -23.37, 36.6, 12.43, 25.68, 3.67, 3.1, 11.76, -51.39, 'LODGE'],
  ],
  // Inner street. The two outer runs are split at different heights,
  // leaving a stepped route through the living quarters.
  [
    [1, 'house', -64, 0, -17.8, 14.6, 11.5, 29.56, 1.826, 6.33, 2.8, -16.33, 'PENSION'],
    [3, 'shift', -64, 0, -18.9, 15.1, 11.92, 25.84, 2.557, 3.2, 2.4],
    [3, 'trade', -39.8, -1.26, -23.74, 15.76, 22.64, 38.62, 2.096, 6.43, 3.12, -22.63, 'CLOTH'],
    [3, 'dryer', -56.32, -46.79, -19.87, 23.27, 19.88, 35.2, 1.33, 2.26, 7.1],
    [0, 'shift', -31.73, -0.147, -26.61, 37.25, 12.21, 25.57, 3.148, 2.39, 4.9, -25.54, 'STUDIOS'],
    [0, 'house', -57.64, -38.41, -37.32, 22.87, 12.74, 25.36, 2.114, 9.37, 2.03, -52.92, 'BAKERY'],
    [2, 'house', -51.23, -0.217, -19.42, 31.97, 12.14, 25.12, 2.39, 3.12, 8.81, -38.27, 'GALLERY'],
    [1, 'hall', -54.12, -26.2, -13.73, 23.86, 25.78, 37.81, 3.18, 5.13, 4.27, -43.56, 'CLINIC'],
  ],
  // Cold-chain market. The upper east rooms feed a suspended packing
  // gallery. The lower run of ducts serves the street on the other side.
  [
    [1, 'lift', -64, 0, -18.84, 13.62, 11.77, 26.75, 3.631, 2.3, 3.3],
    [3, 'mill', -64, 0, -15.98, 20.18, 11.52, 36.41, 4.823, 2.69, 4.42, -35.91, 'MALT'],
    [0, 'trade', -40.13, -0.236, -37.8, 13.6, 11.72, 25.71, 2.461, 5.64, 1.53, -21.63, 'MARKET'],
    [0, 'house', -54.58, -28.47, 12.426, 39.94, 13.27, 23.73, 3.61, 1.47, 6.57, -43.93, 'BUNKS'],
    [1, 'dryer', -30.79, -0.72, -19.18, 22.78, 23.61, 39.24, 3.221, 5.63, 3.74, -25.35, 'AIR'],
    [2, 'shift', -23.69, -0.149, -37.28, 37.22, 11.92, 25.82, 1.714, 2.94, 5.77, -19.47, 'GROWERS'],
    [2, 'hall', -49.78, -32.47, -35.8, 28.6, 12.427, 23.27, 2.471, 8.24, 4.96, -46.33, 'PRODUCE'],
    [0, 'mill', -60.33, -48.31, -29.97, 11.94, 12.12, 23.52, 4.82, 5.73, 2.1],
  ],
]
