// The nested grids that carry deep snow. Kept apart from the renderer so that
// they run in a plain test.

/** Cells across one grid, a multiple of eight, and how many grids there are. */
export const across = 192
export const rings = 5
/** Snow thinner than this, in metres, is a relief and not part of the mesh. */
export const sinks = 0.05
/** Smallest cell in metres, close to the ground. */
export const finest = 0.125

/** Vertices as steps from the middle and the number of the grid. */
export function gridCells() {
  const side = across + 1,
    half = across / 2,
    positions = new Float32Array(rings * side * side * 3),
    indices: number[] = []
  let k = 0
  for (let r = 0; r < rings; r++)
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        positions[k++] = i - half
        positions[k++] = j - half
        positions[k++] = r
        if (i === across || j === across) continue
        // The next finer grid covers the middle, but not to the last cell.
        const x = Math.abs(i + 0.5 - half),
          z = Math.abs(j + 0.5 - half)
        if (r && Math.max(x, z) < half / 2 - 3) continue
        const a = (r * side + j) * side + i
        indices.push(a, a + side, a + 1, a + 1, a + side, a + side + 1)
      }
  return { positions, indices: new Uint32Array(indices) }
}

/** Origin, cell and half width of every grid around a place at a height. */
export function ringPlaces(x: number, y: number, z: number) {
  const least = finest * 2 ** Math.min(2, Math.max(0, Math.floor(Math.log2(Math.max(1, y / 9))))),
    out: number[] = []
  for (let r = 0; r < rings; r++) {
    const cell = least * 2 ** r,
      snap = 2 * cell
    out.push(Math.round(x / snap) * snap, Math.round(z / snap) * snap, cell, (cell * across) / 2)
  }
  return out
}
