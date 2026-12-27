/// <reference lib="webworker" />
import { Yard } from '../port/fabrication'
import { Works } from '../port/kit'
import { prepareWorks } from '../port/prepared'
import { finish } from '../view/slices'
import { arcades } from './arcades'
import { approaches } from './promenade'
import type { Block, Plan } from './paths'

function plan({ theme, urban = [], stationLots = [], terraces_out = [], halls = [], roads }: Plan) {
  const yard = new Yard(new Works())
  finish(approaches(yard, [...urban, ...stationLots], terraces_out, theme, urban.length))
  arcades(yard, halls, theme, roads)
  return yard.parts(local)
}

const local = new Set<string>()
let source: ReturnType<typeof plan>
self.onmessage = ({ data }: MessageEvent<Plan | string[] | null>) => {
  if (Array.isArray(data)) {
    for (const name of data) local.add(name)
  } else if (data) {
    local.clear()
    source = plan(data)
  }
  const blocks: Block[] = [], transfer: ArrayBuffer[] = []
  let size = 0
  while (size < 1024 * 1024) {
    const next = source.next()
    if (next.done) break
    const { name, g } = next.value
    const part = finish(prepareWorks(g, false, true))
    let bytes = 0
    for (const a of [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]) {
      if (!ArrayBuffer.isView(a)) continue
      bytes += a.byteLength
      transfer.push(a.buffer as ArrayBuffer)
    }
    size += bytes
    blocks.push({ name, part, faces: g.faces, bytes })
  }
  self.postMessage(blocks, { transfer })
}
