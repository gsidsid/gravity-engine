/// <reference lib="webworker" />
import type { Venue, Climate } from './pavilion'
import { furniture, reduce, type Delivery } from './forms'
import { fabricate, type Parts, type Piece } from './workshop'
import { project, type Layer, type Cast, type LightPage } from './raster'

type Order = { weather: Climate; first: Venue; staffed: boolean }
const send = (form: number, parts: Parts) => {
  const { pos, norm, color, uv, uv2, idx } = parts
  const transfer = [pos, norm, color, uv, uv2, idx].map((a) => a.buffer)
  self.postMessage({ form, parts } satisfies Delivery, { transfer })
}
const pieces = new Map<Piece, Layer>()
self.onmessage = ({ data }: MessageEvent<Order | Cast>) => {
  if ('venue' in data) {
    const layers = [pieces.get(data.venue)!]
    if (data.staffed) layers.push(pieces.get('bar')!)
    const pixels = project(layers, data.dx, data.dz, data.venue === 'porch')
    const page: LightPage = { request: data, pixels }
    self.postMessage(page, { transfer: [pixels.buffer] })
    return
  }
  // Only positions and indices are required to reproject when the sun
  // moves. Transfer the complete display streams to the compositor.
  const queue: Piece[] = [data.first]
  if (data.staffed) queue.push('bar')
  queue.push(data.first === 'garden' ? 'porch' : 'garden')
  for (const venue of queue) {
    const parts = fabricate(venue, data.weather)
    pieces.set(venue, { pos: parts.pos.slice(), idx: parts.idx.slice() })
    for (let form = furniture.forms.length - 1; form; form--) send(form, reduce(parts, form))
    send(0, parts)
  }
}
