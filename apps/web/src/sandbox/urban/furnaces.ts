import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { site } from './valley/frame'
import { pressline, melt } from './furnaces/mills'
import { gantry, stator } from './furnaces/exchange'
import { throat, fractionator } from './furnaces/air'
import { slip, rolls } from './furnaces/slip'
import { interchange, cascade } from './furnaces/yards'

// Survey order in furnaces/sizes.json. Every drawing is a complete
// assembly in metres. Finished deck is y=0, street frontage faces +Z.
const plant = [pressline, melt, gantry, stator, throat, fractionator, slip, rolls, interchange, cascade]

export function furnace(g: Works, theme: PortTheme, id: number, lod: number) {
  plant[id](site(g, theme, lod))
}
