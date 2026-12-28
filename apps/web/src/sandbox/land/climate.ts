/** Specialise only when interpolation cannot cross an authored material
 * threshold. Byte channels come from the actual mesh, including its rim,
 * and the covers it blends towards. Strict margins cover normalisation. */
export type Climate = 'WARM_TILE' | 'WARM_NO_LAVA' | 'WARM_NO_LAVA_OR_CLAY' | 'DUNE_TILE' | 'NO_DESERT_TILE' | 'ALPINE_TILE'
type Fields = {
  arid: Uint8Array; state: Uint8Array; burnt: Uint8Array
  pasture: Uint8Array; climate: Uint8Array; shape: Uint8Array
}
type Parent = { farArid: Uint8Array; farState: Uint8Array; farPasture: Uint8Array }

type Survey = { state: Float32Array; mineral: Float32Array; burnt: Float32Array; climate: Float32Array }
type Chart = { theme: string; port?: boolean; town?: unknown }

/** Choose the one alternate to prepare, never whether a tile may use it.
 * Keep the broadly useful no-desert version if only a small part of the
 * central survey might be free of ice, snow and permanently frozen soil. */
export function launchClimate({ state, mineral, burnt, climate }: Survey, chart?: Chart): Climate {
  const middle = 4 * Math.floor(state.length / 8)
  const warm = state[middle + 3] >= 155 / 255 && mineral[middle + 2] === 0
  if (warm) {
    // The stricter bare-sand program pays off only with heaped sand at
    // the centre. Other warm charts can still omit absent flows or pans.
    if (state[middle + 2] >= 116 / 255 && state[middle] < .02 && burnt[middle] < .02 &&
        climate?.[middle + 3] < .015) return 'DUNE_TILE'
    const limit = Math.fround(4 / 255)
    let clay = false
    for (let k=0; k<state.length; k+=4) {
      if (!(burnt[k] <= limit)) return 'WARM_TILE'
      if (!(state[k] <= limit)) clay = true
    }
    return clay ? 'WARM_NO_LAVA' : 'WARM_NO_LAVA_OR_CLAY'
  }
  if (chart?.theme !== 'alpine' || chart.port || chart.town) return 'NO_DESERT_TILE'
  const side = Math.sqrt(state.length / 4), step = Math.floor(side / 16)
  if (!step || !Number.isInteger(side)) return 'NO_DESERT_TILE'
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const k = middle + 4 * step * (i + j * side)
    if (!(state[k+3] >= 145 / 255 && state[k+1] < .295 && mineral[k+2] === 0 &&
        burnt[k] < .016 && state[k] < .016 && mineral[k+1] < .075)) return 'NO_DESERT_TILE'
  }
  return 'ALPINE_TILE'
}

export function climateDefines(climate?: Climate) {
  if (climate === 'WARM_NO_LAVA_OR_CLAY') return ['#define WARM_TILE', '#define NO_LAVA', '#define NO_CLAY']
  if (climate === 'WARM_NO_LAVA') return ['#define WARM_TILE', '#define NO_LAVA']
  if (climate === 'DUNE_TILE') return ['#define WARM_TILE', '#define DUNE_TILE']
  if (climate === 'ALPINE_TILE') return ['#define NO_DESERT_TILE', '#define ALPINE_TILE']
  return climate ? ['#define ' + climate] : []
}

export function permits(climate: Climate, own: Fields, far: Parent) {
  if (!own || !far) return false
  const { state, arid, burnt } = own
  const { farState, farArid } = far
  const n = state?.length
  if (!n || n%4 || arid?.length !== n || burnt?.length !== n || farState?.length !== n || farArid?.length !== n) return false
  if (climate === 'WARM_TILE' || climate === 'WARM_NO_LAVA' ||
      climate === 'WARM_NO_LAVA_OR_CLAY' || climate === 'DUNE_TILE') {
    const noLava = climate !== 'WARM_TILE', noClay = climate === 'WARM_NO_LAVA_OR_CLAY' || climate === 'DUNE_TILE'
    // 200 + 0.5 * yearly >= 277.5 K, ice < 0.30 and no snow.
    // Yearly mean never interpolates towards the parent (farState.w
    // encodes grid level). Ice and snow do.
    for (let k=0; k<n; k+=4)
      if (state[k+3] < 155 || state[k+1] > 75 || farState[k+1] > 75 ||
          arid[k+2] || farArid[k+2] || (noLava && burnt[k] > 4) || (noClay && state[k] > 4)) return false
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
            biome[k+3] > 3 || shape[k+3] > 5 ||
            arid[k] || farArid[k] || pasture[k] || pasture[k+1] || pasture[k+2] || pasture[k+3] ||
            farPasture[k] || farPasture[k+1] || farPasture[k+2] || farPasture[k+3]) return false
    }
  } else if (climate === 'ALPINE_TILE') {
    // NO_DESERT_TILE plus a yearly mean of at least 272.5 K. This
    // excludes cracks and frozen lowland, but not mounds or tundra. Test
    // both morph endpoints for glacier ice and snow. farState.w is a level.
    if (!(state instanceof Uint8Array && arid instanceof Uint8Array && burnt instanceof Uint8Array &&
        farState instanceof Uint8Array && farArid instanceof Uint8Array)) return false
    for (let k=0; k<n; k+=4)
      if (burnt[k] > 4 || state[k] > 4 || arid[k+1] > 19 || farArid[k+1] > 19 ||
          state[k+3] < 145 || state[k+1] > 75 || farState[k+1] > 75 ||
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
