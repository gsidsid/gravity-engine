import type { UrbanLot } from '../simulation/sites'
import type { Ward } from './chart'
import { place } from './placements.ts'

/** A building has no pitch, grade or scale. Store only its three coordinates
 * and its two yaw components, already rounded exactly as in the GPU matrix.
 * Far draws expand a row only when a visible slot first acquires the house. */
export const stride = 5
export function addressBook(count: number) {
  const rows = new Float32Array(count * stride)
  function record(i: number, lot: UrbanLot) {
    const p = i * stride
    rows[p] = lot[0]
    rows[p+1] = lot[4]
    rows[p+2] = lot[1]
    rows[p+3] = lot[6]
    rows[p+4] = lot[7]
  }
  function matrix(out: Float32Array, offset: number, i: number) {
    const p = i * stride
    place(out, offset, rows[p], rows[p+1], rows[p+2], rows[p+3], rows[p+4])
  }
  return { rows, record, matrix }
}

/** The ward itself already contains all fields for its distant base. */
export function bases(wards: readonly Ward[]) {
  return (out: Float32Array, offset: number, i: number) => {
    const [x,z,u,v,y,d,c,s] = wards[i]
    place(out, offset, x, y, z, c, s, u/168, d/100, v/102)
  }
}
