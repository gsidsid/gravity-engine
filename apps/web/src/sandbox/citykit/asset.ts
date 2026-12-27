import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { metal } from '../port/metalwork'
import type { V } from '../vessel/geometry'
import { finishedWorks } from './surface.ts'
import { weatherPanels } from './weathering/index.ts'

export type CityCategory =
  | 'public-space' | 'daily-life' | 'kiosk' | 'shopfront' | 'suspended-utility'
  | 'construction' | 'micro-transit' | 'rooftop-plant' | 'garden' | 'street-furniture'

export type CityDetail = boolean | number | 'near' | 'far' | 'high' | 'low' | 'full' | 'coarse' | 'fine' | 'inspection'
export type CitySocket = { name: string; at: V; normal: V }
export type CityPlacement = {
  use: string
  /** Additional space beyond the envelope, in metres. Side applies on both sides. */
  clearance: [side: number, back: number, front: number, above: number]
  sockets?: CitySocket[]
  mount?: 'floor' | 'roof' | 'suspended' | 'wall'
  /** Lowest permitted geometry above the floor datum for overhead services. */
  underside?: number
}

export type CityAsset = {
  id: string
  category: CityCategory
  themes: readonly PortTheme[]
  width: number
  depth: number
  height: number
  placement: CityPlacement & { sockets: CitySocket[] }
  draw: (g: Works, theme: PortTheme, detail: CityDetail) => void
}

const climates: readonly PortTheme[] = ['alpine', 'ice', 'badlands']

/** One complete assembly per call. No origin shifts, uploads or changes to Works state. */
export function asset(
  category: CityCategory,
  id: string,
  [width, depth, height]: [number, number, number],
  placement: CityPlacement,
  build: (g: Works, theme: PortTheme, fine: boolean) => void,
): CityAsset {
  const sockets: CitySocket[] = placement.sockets ?? [
    { name: 'datum', at: [0, 0, 0], normal: [0, -1, 0] },
  ]
  return {
    id, category, themes: climates, width, depth, height,
    placement: { mount: 'floor', ...placement, sockets },
    draw(g, theme, detail) {
      const view = finishedWorks(g,theme,id)
      if (detail === 'inspection') {
        weatherPanels(view, theme, id, local => build(local,theme,true))
        return
      }
      const fine = typeof detail === 'number' ? detail > 0 :
        detail === true || detail === 'near' || detail === 'fine' || detail === 'full' || detail === 'high'
      build(view, theme, fine)
    },
  }
}

// Per-stock shader response matters at street level. Optical grade 75 requires
// a separate draw order, so these single-batch assets use smoked glazing (71).
const stocks = {
  alpine: {
    frame: metal.carbon(0x303a3b), panel: metal.enamel(0x526864),
    seam: metal.elastic(0x172323), inlay: metal.grit(0x946a50),
    trim: metal.turned(0xb29874), accent: metal.enamel(0xc35434),
    glass: metal.glass(0x24474e), glow: metal.optic(0xffda96),
    signal: metal.optic(0x7beccf), tread: metal.grit(0x51534c),
  },
  ice: {
    frame: metal.satin(0x4e5d67), panel: metal.ceramic(0xc4cac7),
    seam: metal.elastic(0x172537), inlay: metal.enamel(0x386675),
    trim: metal.turned(0xa1b0b4), accent: metal.amber(0xd68136),
    glass: metal.glass(0x173451), glow: metal.optic(0xffb463),
    signal: metal.optic(0x9aeaff), tread: metal.elastic(0x374758),
  },
  badlands: {
    frame: metal.carbon(0x433c3a), panel: metal.ceramic(0xa06244),
    seam: metal.elastic(0x231f2a), inlay: metal.enamel(0x444d60),
    trim: metal.satin(0xa17b60), accent: metal.enamel(0xdda744),
    glass: metal.glass(0x492f34), glow: metal.optic(0xffdc92),
    signal: metal.optic(0x69e1e0), tread: metal.grit(0x6a5143),
  },
}
export function palette(theme: PortTheme) {
  return stocks[theme]
}
