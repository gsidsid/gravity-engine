/** Specialise only when interpolation cannot cross an authored material
 * threshold. Byte channels come from the actual mesh, including its rim,
 * and the covers it blends towards. Strict margins cover normalisation. */
export type Climate = 'WARM_TILE' | 'NO_DESERT_TILE'
type Fields = { arid: Uint8Array; state: Uint8Array; burnt: Uint8Array }
type Parent = { farArid: Uint8Array; farState: Uint8Array }

export function permits(climate: Climate, own: Fields, far: Parent) {
  const { state, arid, burnt } = own
  const { farState, farArid } = far
  const n = state.length
  if (!n || n%4 || arid.length !== n || burnt.length !== n || farState.length !== n || farArid.length !== n) return false
  if (climate === 'WARM_TILE') {
    // 200 + 0.5 * yearly >= 277.5 K, ice < 0.30 and no snow.
    // Yearly mean never interpolates towards the parent (farState.w
    // encodes grid level). Ice and snow do.
    for (let k=0; k<n; k+=4)
      if (state[k+3] < 155 || state[k+1] > 75 || farState[k+1] > 75 ||
          arid[k+2] || farArid[k+2]) return false
  } else {
    // Bare lava and a clay pan both need > 0.02. The first sand
    // ripple needs > 0.08, the desert pavement > 0.10. Shoreline
    // sand, ordinary gravel and polar stone fields remain independent.
    for (let k=0; k<n; k+=4)
      if (burnt[k] > 4 || state[k] > 4 || arid[k+1] > 19 || farArid[k+1] > 19) return false
  }
  return true
}
