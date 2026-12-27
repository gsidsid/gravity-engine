import type { House } from '../../commons/district'

// The same wing keeps its tenants even as that street changes level of
// detail. The first digit of the key is the drawing set, the second the
// house and the last the wing. Uses run from the deepest room outward.
// 0–5 residential, 10–15 industrial, 20–25 public.
const tenancy: Partial<Record<number, number[]>> = {
  1: [3], 2: [4], 12: [1, 3], 14: [5], 20: [2], 23: [4], 33: [4, 1],
  41: [0], 43: [5], 51: [3], 61: [13, 10], 62: [11], 71: [12, 14],
  110: [0, 4], 111: [2, 3], 121: [5], 152: [4], 153: [1, 2],
  160: [3, 1, 4], 170: [2, 0, 22],
  202: [5], 204: [12], 210: [11], 211: [15], 221: [15], 230: [11], 231: [14, 10],
  243: [4], 250: [10], 251: [15, 13], 256: [12, 11], 261: [14, 15], 270: [11, 14, 13],
  300: [20], 311: [23], 320: [20], 321: [22, 21], 331: [24], 342: [21],
  360: [20, 25], 370: [25, 24, 22],
}

export function tenants(b: House) {
  return tenancy[100 * b.d.edition + 10 * b.d.role + b.index]
}
