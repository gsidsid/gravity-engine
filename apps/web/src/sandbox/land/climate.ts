/** Specialise only when interpolation cannot cross an authored material
 * threshold. Byte channels come from the actual mesh, including its rim,
 * and the covers it blends towards. Strict margins cover normalisation. */
export type Climate =
  | 'WARM_TILE' | 'WARM_NO_LAVA' | 'WARM_NO_LAVA_OR_CLAY'
  | 'NO_DESERT_TILE' | 'TEMPERATE_TILE'
type Fields = { arid: Uint8Array; state: Uint8Array; burnt: Uint8Array }
type Parent = { farArid: Uint8Array; farState: Uint8Array }
type Survey = { state: Float32Array; mineral: Float32Array; burnt: Float32Array }

/** The survey only picks the one alternate to compile during launch.
 * Keep lava or clay if they occur anywhere in it. The survey is much
 * coarser than the tiles, so it cannot authorise the shorter shader. */
export function launchClimate({ state, mineral, burnt }: Survey): Climate {
  const middle = 4 * Math.floor(state.length / 8)
  const limit = Math.fround(4 / 255)
  const annual = state[middle + 3]
  if (mineral[middle + 2] !== 0) return 'NO_DESERT_TILE'
  if (!(annual >= 155 / 255)) {
    // Try the snow-free temperate program in cool woods. The full
    // program remains available across a snow line or frozen valley.
    return annual >= Math.fround(145 / 255) && state[middle + 1] <= Math.fround(75 / 255) &&
      mineral[middle + 1] <= Math.fround(19 / 255) && state[middle] <= limit && burnt[middle] <= limit
      ? 'TEMPERATE_TILE' : 'NO_DESERT_TILE'
  }
  let clay = false
  for (let k=0; k<state.length; k+=4) {
    if (!(burnt[k] <= limit)) return 'WARM_TILE'
    if (!(state[k] <= limit)) clay = true
  }
  return clay ? 'WARM_NO_LAVA' : 'WARM_NO_LAVA_OR_CLAY'
}

export function climateDefines(climate?: Climate) {
  if (climate === 'TEMPERATE_TILE') return ['#define NO_DESERT_TILE', '#define NO_GROUND_SNOW', '#define TEMPERATE_TILE']
  if (climate === 'WARM_NO_LAVA_OR_CLAY') return ['#define WARM_TILE', '#define NO_LAVA', '#define NO_CLAY']
  if (climate === 'WARM_NO_LAVA') return ['#define WARM_TILE', '#define NO_LAVA']
  return climate ? ['#define ' + climate] : []
}

export function permits(climate: Climate, own: Fields, far: Parent) {
  const { state, arid, burnt } = own
  const { farState, farArid } = far
  const n = state.length
  if (!n || n%4 || arid.length !== n || burnt.length !== n || farState.length !== n || farArid.length !== n) return false
  if (climate === 'WARM_TILE' || climate === 'WARM_NO_LAVA' || climate === 'WARM_NO_LAVA_OR_CLAY') {
    // 200 + 0.5 * yearly >= 277.5 K, ice < 0.30 and no snow.
    // Yearly mean never interpolates towards the parent (farState.w
    // encodes grid level). Ice and snow do. Neither fired.x (fresh
    // lava) nor lasting.x (dry clay) blends with a parent. Both need
    // more than .02 to affect the material, even at a shared edge.
    const noLava = climate !== 'WARM_TILE', noClay = climate === 'WARM_NO_LAVA_OR_CLAY'
    for (let k=0; k<n; k+=4)
      if (state[k+3] < 155 || state[k+1] > 75 || farState[k+1] > 75 ||
          arid[k+2] || farArid[k+2] || (noLava && burnt[k] > 4) || (noClay && state[k] > 4)) return false
  } else {
    // Bare lava and a clay pan both need > 0.02. The first sand
    // ripple needs > 0.08, the desert pavement > 0.10. Shoreline
    // sand, ordinary gravel and polar stone fields remain independent.
    // Annual mean >= 272.5 K excludes cracks and lowland searches
    // below 272 K. Heath and frost mounds still grow below 277 K.
    // Check snow and ice at both ends of the morph. farState.w is
    // the grid level, so only the fine mesh sets annual temperature.
    const temperate = climate === 'TEMPERATE_TILE'
    for (let k=0; k<n; k+=4) {
      if (burnt[k] > 4 || state[k] > 4 || arid[k+1] > 19 || farArid[k+1] > 19) return false
      if (temperate && (state[k+3] < 145 || state[k+1] > 75 || farState[k+1] > 75 ||
          arid[k+2] !== 0 || farArid[k+2] !== 0)) return false
    }
  }
  return true
}
