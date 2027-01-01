/// <reference lib="webworker" />
import type { Delivery } from './forms'
import type { Order } from './stock'
import { workshop, type Piece } from './workshop'
import { project, type Layer, type Cast, type LightPage } from './raster'

const supply = workshop()
const pieces = new Map<Piece, Layer>()
self.onmessage = async ({ data }: MessageEvent<Order | Cast>) => {
  if ('venue' in data) {
    const layers = [pieces.get(data.venue)!]
    if (data.staffed) layers.push(pieces.get('bar')!)
    const pixels = project(layers, data.dx, data.dz, data.venue === 'porch')
    const page: LightPage = { request: data, pixels }
    self.postMessage(page, { transfer: [pixels.buffer] })
    return
  }
  const parts = await supply(data)
  const { pos, norm, color, uv, uv2, idx } = parts
  // Only full geometry casts contact shadows when the sun moves.
  if (!data.form) pieces.set(parts.venue, { pos: pos.slice(), idx: idx.slice() })
  const transfer = [...new Set([pos, norm, color, uv, uv2, idx].map((a) => a.buffer))]
  self.postMessage({ form: data.form, parts } satisfies Delivery, { transfer })
}
