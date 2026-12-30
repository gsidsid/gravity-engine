import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Capital } from '../../urban/chart'
import type { Streets, Prototype } from '../../urban/batches'
import type { Road } from '../../urban/motorways/section'
import { flood } from './heads'
import { spanLight } from './mast'
import { high, low, mastSchedule } from './survey'

type Builder = (g: Works, theme: PortTheme, lod: number) => void
type Stock = (key: string, make: Builder) => (d: number) => Prototype
type Eye = { x: number; y: number; z: number }

/** Register independent fixture prototypes. The host decks combine
 * cuts with range. A mast must keep its exact socket and dimensions. */
export function roadLighting(city: Capital, streets: Streets, stock: Stock) {
  const cap = stock('street lantern flood', flood)
  const highBeam = stock('street lantern span', (g, t, level) => spanLight(g, t, level, false))
  const lowBeam = stock('street lantern underpass', (g, t, level) => spanLight(g, t, level, true))
  const seats = mastSchedule(city)
  function span(road: Road, i: number, _c: number, _s: number, eye: Eye) {
    const run = seats.get(road)?.[i]
    if (!run) return
    for (const seat of run) {
      const { x, y, z } = seat
      const top = seat.low ? low : high
      const dx = eye.x - x, dy = eye.y - y - top, dz = eye.z - z
      const r = dx * dx + dy * dy + dz * dz
      if (r > 2170 ** 2 || !streets.visible(x, y + top * .5, z, 16)) continue
      const beam = seat.low ? lowBeam : highBeam
      streets.stand(beam(Math.sqrt(r)), x, y, z, seat.c, seat.s, 1, 1, seat.stretch)
    }
  }
  return { span, cap }
}
