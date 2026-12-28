import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { vehicle } from '../../../urban/fleet/schedule'
import { finishedWorks } from '../../surface'
import { passengerBody } from './passengers'

// Keep the car in the host's metal batch. It has neither a traction
// attribute nor a live light rig. Park the head, brake and turn circuits
// behind unpowered smoked lenses (coating 8). Keep their edge coordinates
// and the independent cab, destination and operator markings.
export function atRest(g: Works, draw: (w: Works) => void) {
  const { uv } = g.g.content()
  const start = uv.length
  const parked: Works = Object.create(g, {
    articulated: { value: (_group: number, create: () => void) => create() },
    lamp: { value: () => {} },
  })
  draw(parked)
  for (let i = start + 1; i < uv.length; i += 2) {
    const v = uv[i]
    if (v <= -14 && v >= -15) uv[i] = v - 6
    else if (v <= -16 && v >= -17) uv[i] = v - 4
    else if (v <= -22 && v >= -23) uv[i] = v + 2
  }
}

// Two shared tools per yard. Street hires run the district specification
// with an estate for luggage. The intercity operator buys the sealed winter
// package network-wide, with an ivory hire and a green low-floor feeder.
export function parkedCab(g: Works, variant: number, close: boolean, district?: PortTheme) {
  const theme = district ?? 'ice'
  const model = variant ? (district ? 4 : 3) : 0
  atRest(g, (w) => {
    const skin = finishedWorks(w, theme, district ? 'street-hire' : 'station-feeder')
    const b = vehicle(skin, theme, model, close ? 2 : 0)
    if (!district) {
      b.ink = variant ? metal.enamel(0x3b716c) : metal.ceramic(0xddd5c6)
      b.accent = variant ? metal.satin(0xaabbc1) : metal.satin(0xa8754d)
      b.livery = metal.ceramic(variant ? 0xded8c9 : 0x345658)
    }
    passengerBody(b)
  })
}
