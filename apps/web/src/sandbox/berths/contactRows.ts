import type { Cut } from './foundations.ts'

type Clip = (cuts: Cut[], poly: number[], from: number, w: number, e: number, n: number, s: number) => void

/** Both triangles in a contact cell have the same plan bounds. Verify the
 * actual Float32 grid and triangle order before taking advantage of this.
 * A split rim, collapsed cell or different winding needs the general clip. */
export function contactRows(position: Float32Array, indices: Uint32Array) {
  const side = Math.sqrt(position.length / 3), cells = side - 1
  if (!Number.isInteger(side) || side < 17 || indices.length !== 6 * cells * cells) return
  const west = position[0], east = position[3 * cells]
  if (!Number.isFinite(west + east + position[2] + position[position.length - 1])) return
  // Every uncut face must clear the clipper's 1e-7 area threshold.
  for (let i = 1; i < side; i++) {
    if (!(position[3*i] - position[3*(i-1)] > .001 &&
        position[3*i*side+2] - position[3*(i-1)*side+2] > .001)) return
  }
  for (let j = 0, k = 0, t = 0; j < side; j++) {
    const z = position[3*j*side+2]
    for (let i = 0; i < side; i++, k++) {
      if (position[3*k] !== position[3*i] || position[3*k+2] !== z) return
      if (i === cells || j === cells) continue
      if (indices[t] !== k || indices[t+1] !== k+1 || indices[t+2] !== k+side ||
          indices[t+3] !== k+side || indices[t+4] !== k+1 || indices[t+5] !== k+side+1) return
      t += 6
    }
  }

  return (all: Cut[], draw: number[], keep: Clip) => {
    const row: Cut[] = [], spans: number[] = []
    let start = 0, north = 0, south = 0, retained = 0
    function visit(left: number, right: number, from: number) {
      const w = position[3*left], e = position[3*right], begin = start + 6*left
      shapes: for (let c = from; c < row.length; c++) {
        const cut = row[c]
        if (cut.west >= e || cut.east <= w) continue
        // Follow planes in authored order. After a straddling plane, a
        // later rejection could still leave splits in the material stream.
        let whole = true
        for (const [a,b,d] of cut.planes) {
          if (a*(a>0 ? e : w) + b*(b>0 ? south : north) <= d) continue
          if (a*(a>0 ? w : e) + b*(b>0 ? north : south) > d) continue shapes
          whole = false
          break
        }
        if (whole && w >= cut.west && e <= cut.east && north >= cut.north && south <= cut.south) return
        if (right - left > 1) {
          const middle = (left + right) >> 1
          visit(left, middle, c)
          visit(middle, right, c)
        } else {
          for (let k = begin; k < begin + 6; k += 3)
            keep(row, [indices[k], indices[k+1], indices[k+2]], c, w, e, north, south)
        }
        return
      }
      // Save each unchanged span at its place among the clipped faces.
      // A run can cross a row boundary when the following row is clear.
      const end = start + 6*right, last = spans.length - 1
      if (spans[last] === begin && spans[last-2] === draw.length) spans[last] = end
      else spans.push(draw.length, begin, end)
      retained += end - begin
    }
    for (let j = 0; j < cells; j++) {
      north = position[3*j*side+2]
      south = position[3*(j+1)*side+2]
      row.length = 0
      for (const cut of all)
        if (cut.west < east && cut.east > west && cut.north < south && cut.south > north) row.push(cut)
      visit(0, cells, 0)
      start += 6*cells
    }
    const out = new Uint32Array(retained + draw.length)
    let src = 0, dst = 0
    for (let t = 0; t < spans.length; t += 3) {
      while (src < spans[t]) out[dst++] = draw[src++]
      out.set(indices.subarray(spans[t+1], spans[t+2]), dst)
      dst += spans[t+2] - spans[t+1]
    }
    while (src < draw.length) out[dst++] = draw[src++]
    return out
  }
}
