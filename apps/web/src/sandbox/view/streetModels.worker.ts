/// <reference lib="webworker" />
import { Works } from '../port/kit'
import { prepareWorks, type Prepared } from '../port/prepared'
import { finish } from './slices'
import { drawStreet } from './streetModels'
import { drawSection } from '../urban/admiralty/drawing'
import { surveyFixtures } from '../urban/fixtures'
import { facesOf } from '../light/rooms'
import { lock } from '../urban/lock'
import { harbour } from '../urban/harbour'
import { paving } from '../urban/pavement/courts'
import type { Order } from '../urban/admiralty/workshop'
import type { Drawing } from './streetWarm'

// Only the dedicated startup library has a cumulative allocation limit.
// The live queue admits and releases its own drawings as they are used.
let sent = 0
type Stock = { id: number, design: Drawing, limit?: number }
self.onmessage = ({ data }: MessageEvent<Stock | Order>) => {
  // Fixed stock carries a queue ID. Live drawings come singly from the
  // workshop, and can include an exact survey rise or address-specific lot.
  const design = 'id' in data ? data.design : data
  const limit = 'id' in data ? data.limit : undefined
  if (limit !== undefined && sent > limit) return
  const works = new Works()
  if ('vehicle' in design) {
    // Only the live single-job workshop handles a traffic request. The
    // startup library does not import the fleet or wait for its code.
    void import('../urban/fleet').then(({ roadModel }) => {
      roadModel(works, design)
      publish(works, data)
    }).catch(error => queueMicrotask(() => { throw error }))
    return
  }
  if ('section' in design) finish(drawSection(works, 'level' in design ? design : { ...design, level: 0, rise: 0 }))
  else if ('paving' in design) paving(works, ...design.paving)
  else if ('basin' in design) (design.layer === 0 ? lock : harbour)(works, design.theme, design.basin, false)
  else drawStreet(works, design)
  publish(works, data)
}

// Match the renderer's scan of all Float32 positions, including vertices
// outside the active index bands. Keep the first value on ties.
function localBounds(p: Float32Array): Prepared['localBounds'] {
  if (!p.length) return
  let x0 = p[0], y0 = p[1], z0 = p[2], x1 = x0, y1 = y0, z1 = z0
  for (let i = 3; i < p.length; i += 3) {
    const x = p[i], y = p[i+1], z = p[i+2]
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (z < z0) z0 = z
    if (x > x1) x1 = x
    if (y > y1) y1 = y
    if (z > z1) z1 = z
  }
  return [x0, y0, z0, x1, y1, z1]
}

function publish(works: Works, request: Stock | Order) {
  const part: Prepared = finish(prepareWorks(works, false, true))
  // Stock carries its design inside the request. Only a live close-up
  // supplies a section and level directly, after surveying the site.
  if ('section' in request && (request.level === 1 || request.level === 2)) {
    part.fixtures = surveyFixtures(part.data, part.panel, part.lamps)
    part.localBounds = localBounds(part.data.position)
    // An empty survey matters too. Without it the first visible frame
    // would scan every vertex of an apron just to rule out windows.
    part.glazing = facesOf(part.data.position, part.data.uv)
  }
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}),
    part.panel, part.fixtures?.rows, part.glazing?.edges, part.glazing?.rises]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  if ('id' in request && request.limit !== undefined) {
    for (const buffer of transfer) sent += buffer.byteLength
    if (sent > request.limit) {
      self.postMessage({ id: request.id })
      return
    }
  }
  self.postMessage('id' in request ? { id: request.id, part } : part, { transfer })
}
