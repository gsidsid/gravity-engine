// What a paved span is for, in the last channel of the road survey. The road
// shader in `streets.ts` reads the same numbers.
//   0            a through road without marks of its own
//   1 to 32      a service lane of the port, one plus these bits:
//                1, 2 a fork at its start or its end
//                4, 8 the door at its start: gate 4, landing dock 8, carrier 12
//                16   its end meets the county road
//   -1 to -5     a court between buildings: see `courts`
//   -17 to -31   a county road that ends: minus 16, minus the stop at its
//                start, minus four times the stop at its end. See `stops`
export const doors = { gate: 4, dock: 8, carrier: 12 } as const
export const county = 16
export const courts = { street: -1, path: -2, loading: -3, porch: -4, converter: -5 } as const
export const stops = { pickup: 1, transfer: 2, gate: 3 } as const
export const terminal = (start: number, end: number) => (start || end ? -16 - start - 4 * end : 0)
