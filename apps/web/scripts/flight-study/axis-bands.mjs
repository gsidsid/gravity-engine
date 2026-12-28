// Diagnostic only. The distant reverse view in axis-parity.mjs changed
// one depth winner despite preserving every shared vertex and edge.
/** Reorder only the complete, uncut regular lattice for GPU vertex reuse.
 * Keep six diagonals together so the next row can reuse the previous edge.
 * Ranking by x + z, stably, preserves the original order of all cells
 * sharing a vertex. Cells that exchange order must have at least two columns
 * between their origins. Both triangles and all skirts stay intact. */
export function tileBands(indices, quads) {
  if (indices.length !== 6 * (quads * quads + 4 * quads)) throw Error('Expected a regular tile')
  const result = new Uint16Array(indices.length)
  let offset = 0
  for (let start = 0; start < 2 * quads - 1; start += 6) {
    const end = start + 6
    for (let z = Math.max(0, start - quads + 1); z < Math.min(end, quads); z++) {
      const first = 6 * (z * quads + Math.max(0, start - z))
      const last = 6 * (z * quads + Math.min(quads, end - z))
      result.set(indices.subarray(first, last), offset)
      offset += last - first
    }
  }
  // The skirt still wins a tie with the body, in its original rim order.
  result.set(indices.subarray(6 * quads * quads), offset)
  return result
}
