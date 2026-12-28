/** Specialise only when interpolation cannot cross an authored material
 * threshold. Byte channels come from the actual mesh, including its rim,
 * and the covers it blends towards. Strict margins cover normalisation. */
export type Climate = 'WARM_TILE' | 'DUNE_TILE' | 'NO_DESERT_TILE'
type Fields = {
  arid: Uint8Array; state: Uint8Array; burnt: Uint8Array
  pasture: Uint8Array; climate: Uint8Array; shape: Uint8Array
}
type Parent = { farArid: Uint8Array; farState: Uint8Array; farPasture: Uint8Array }

export function permits(climate: Climate, own: Fields, far: Parent) {
  const { state, arid, burnt } = own
  const { farState, farArid } = far
  const n = state.length
  if (!n || n%4 || arid.length !== n || burnt.length !== n || farState.length !== n || farArid.length !== n) return false
  if (climate === 'WARM_TILE' || climate === 'DUNE_TILE') {
    // 200 + 0.5 * yearly >= 277.5 K, ice < 0.30 and no snow.
    // Yearly mean never interpolates towards the parent (farState.w
    // encodes grid level). Ice and snow do.
    for (let k=0; k<n; k+=4)
      if (state[k+3] < 155 || state[k+1] > 75 || farState[k+1] > 75 ||
          arid[k+2] || farArid[k+2]) return false
    if (climate === 'DUNE_TILE') {
      const { pasture, climate: biome, shape } = own
      const { farPasture } = far
      if (pasture?.length !== n || biome?.length !== n || shape?.length !== n || farPasture?.length !== n) return false
      // Both ends of every cover morph are bare of plants and above
      // the heaped-sand threshold (0.45). Clay, lava, canopy and the
      // pool depth are local only. They stay below 0.02, 0.02, 0.015
      // and -0.45 m respectively, even including the skirt.
      for (let k=0; k<n; k+=4)
        if (state[k+2] < 116 || farState[k+2] < 116 ||
            state[k] > 4 || burnt[k] > 4 || biome[k+3] > 3 || shape[k+3] > 5 ||
            arid[k] || farArid[k] || pasture[k] || pasture[k+1] || pasture[k+2] || pasture[k+3] ||
            farPasture[k] || farPasture[k+1] || farPasture[k+2] || farPasture[k+3]) return false
    }
  } else {
    // Bare lava and a clay pan both need > 0.02. The first sand
    // ripple needs > 0.08, the desert pavement > 0.10. Shoreline
    // sand, ordinary gravel and polar stone fields remain independent.
    for (let k=0; k<n; k+=4)
      if (burnt[k] > 4 || state[k] > 4 || arid[k+1] > 19 || farArid[k+1] > 19) return false
  }
  return true
}
