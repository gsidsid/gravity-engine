import type { Works } from '../../port/kit'

// The body and both plugs run on different transforms. Mark only the
// opaque sides of the passage cut into that body. Retain substance U and
// the actual UVs on the grating, door glass, safety label and emitters.
export function passageSurfaces(g: Works, first: number, side: number, ice: boolean) {
  const { uv } = g.g.content()
  // Four exact binary fractions above the equipment band at V = -1.76.
  const v = -1.125 - (side < 0 ? 0.125 : 0) - (ice ? 0.25 : 0)
  for (let i = 2 * first; i < uv.length; i += 2)
    if (uv[i] < -0.5 && uv[i + 1] === -1) uv[i + 1] = v
}
