import { Z, type Coating } from '../../vessel/geometry'
import { castText } from '../../citykit/letterpress/cast'
import { setLine } from '../../citykit/letterpress/measure'
import { type Drawing, zinc } from './drawing'

// Set the seal from the finished ink edge. The full relief is keyed
// into the enamel at close range. The face does not move with LOD.
export function nameplate(
  d: Drawing,
  words: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  ink: Coating,
  bold: boolean,
) {
  const { theme, fine, t } = d
  const face = z + 0.033
  castText(t, theme, words, width, height, ink, Z,
    (u, v, k) => [x + u, y + v, face + k], fine ? 0.053 : 0, zinc, bold)
  return setLine(theme, words, width, height, bold).width
}
