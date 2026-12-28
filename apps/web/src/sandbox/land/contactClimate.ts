import type { refine } from './detail'

const entries = 4 * 257 * 257
type Kept = Readonly<Partial<Record<'pasture' | 'arid' | 'burnt', boolean>>>

/** The same conservative extrema as permits('ALPINE_TILE'). Contact
 * interpolates the final floats, with no far cover or temperature morph.
 * No ice, snow, lava, clay pan, sand or cracks. Keep the mounds, heath,
 * wet ground, canopy and the separately updated water pages. */
export function alpineContact(patch: ReturnType<typeof refine>, kept: Kept = {}) {
  const { mineral, state, burnt } = patch
  if (patch.nested !== true || !(patch.indices instanceof Uint32Array) || patch.indices.length !== 6 * 256 * 256 ||
      ![mineral, state, burnt].every(v => v instanceof Float32Array && v.length === entries)) return false
  // Only contactWindow can certify a whole field on this refill.
  for (let i = 0; i < (kept.arid ? 4 : entries); i += 4)
    if (!(mineral[i+1] >= 0 && mineral[i+1] <= 19/255 && mineral[i+2] === 0)) return false
  for (let i = 0; i < (kept.burnt ? 4 : entries); i += 4)
    if (!(burnt[i] >= 0 && burnt[i] <= 4/255)) return false
  for (let i = 0; i < entries; i += 4)
    if (!(state[i] >= 0 && state[i] <= 4/255 && state[i+1] >= 0 && state[i+1] <= 75/255 &&
        state[i+3] >= 145/255 && state[i+3] <= 1)) return false
  return true
}

/** DUNE_TILE on the contact grid. The shader interpolates the final
 * floating point values from refine, including the moving rim, without
 * a parent cover. Keep the independent water lookup in the shader. */
export function sandContact(patch: ReturnType<typeof refine>, kept: Kept = {}) {
  const { grass, mineral, climate, state, burnt } = patch
  if (!patch.nested || patch.indices?.length !== 6 * 256 * 256 ||
      ![grass, mineral, climate, state, burnt].every(v => v instanceof Float32Array && v.length === entries))
    return false
  // Only contactWindow's whole-field proof on this packet permits
  // checking one tuple. The annual temperature and canopy always move.
  for (let i = 0; i < (kept.pasture ? 4 : entries); i += 4)
    if (grass[i] !== 0 || grass[i+1] !== 0 || grass[i+2] !== 0 || grass[i+3] !== 0) return false
  for (let i = 0; i < (kept.arid ? 4 : entries); i += 4)
    if (mineral[i] !== 0 || mineral[i+2] !== 0) return false
  for (let i = 0; i < (kept.burnt ? 4 : entries); i += 4)
    if (!(burnt[i] >= 0 && burnt[i] <= .016)) return false
  // Leave strict margins below the clay, ice and canopy thresholds
  // and above heaped sand and thaw. Reject non-finite values as well.
  for (let i = 0; i < entries; i += 4)
    if (!(state[i] >= 0 && state[i] <= .016 && state[i+1] >= 0 && state[i+1] <= .295 &&
          state[i+2] >= .454 && state[i+2] <= 1 && state[i+3] >= .6078 && state[i+3] <= 1 &&
          climate[i+3] >= 0 && climate[i+3] <= .012)) return false
  return true
}
