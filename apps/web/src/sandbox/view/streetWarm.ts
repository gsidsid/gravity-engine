import type { PortTheme } from '../berths/reserve'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Prepared } from '../port/prepared'
import basins from '../urban/basins.json' with { type: 'json' }
import { dimensions } from '../urban/chart'
import { roofStudy } from '../urban/daylight/relief'
import type { StreetModel } from './streetModels'

export type Drawing = StreetModel | { theme: PortTheme, section: 'command' | 'apron' }
  | { theme: PortTheme, basin: number, layer: 0 | 2 }

let pending: { theme: PortTheme, ready: Map<string, Prepared>, close(): void } | undefined

// All of these have fixed dimensions. In particular, terminal bearings
// depend on the actual site and cannot be drawn before its survey arrives.
function* library(theme: PortTheme): Generator<Drawing> {
  yield { theme, section: 'command' }
  yield { theme, section: 'apron' }
  for (let basin = 0; basin < basins.length; basin++) {
    yield { theme, basin, layer: 0 }
    yield { theme, basin, layer: 2 }
  }
  for (let family = 16; family < 76; family++) {
    if (family >= 46 && family < 52) continue
    const size = dimensions(family, 0)
    if (!size) continue
    const roof = roofStudy(family, 0, size[0], size[1], size[2])
    yield { theme, family, variant: 0, level: 1, roof }
  }
}

// The release bake uses this exact queue and transfer limit to avoid
// shipping a second copy of the lighting for the speculative prefix.
export { library as warmLibrary }
export const warmLimit = 96 * 1024 * 1024

function key(d: Drawing) {
  if ('section' in d) return d.theme + '/' + d.section
  if ('basin' in d) return [d.theme, 'basin', d.basin, d.layer].join('/')
  return [d.theme, d.family, d.variant, d.level, d.roof?.slot, d.roof?.width, d.roof?.depth, d.roof?.height].join('/')
}

// Use time already spent receiving the port. Only finished arrays cross
// into a scene, in its normal install order. Nothing waits for this work.
export function primeWalls(theme: PortTheme, launch?: { root: TransformNode, done(): void }) {
  if (pending?.theme === theme) return
  pending?.close()
  if (typeof Worker === 'undefined' || (!launch && (globalThis.navigator?.hardwareConcurrency ?? 0) < 6)) return
  let worker: Worker
  try {
    worker = new Worker(new URL('./streetModels.worker.ts', import.meta.url), { type: 'module' })
  } catch { return }
  const ready = new Map<string, Prepared>()
  const close = () => {
    clearTimeout(expire)
    if (disposed) launch?.root.onDisposeObservable.remove(disposed)
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
    if (pending?.ready === ready) pending = undefined
  }
  const disposed = launch?.root.onDisposeObservable.addOnce(close)
  const expire = setTimeout(close, 45_000)
  pending = { theme, ready, close }
  // The fixed orders are small. Send them together so compilation or a
  // GPU upload on this thread cannot idle the worker between two walls.
  // The worker enforces the byte limit before each transfer, including
  // replies that the scene hasn't had a chance to receive yet.
  const plans = [...library(theme)]
  let next = 0
  worker.onmessage = ({ data }: MessageEvent<{ id: number, part?: Prepared }>) => {
    if (pending?.ready !== ready || data.id !== next || next >= plans.length) return
    if (data.part) ready.set(key(plans[next++]), data.part)
    if (!data.part || next === plans.length) {
      next = plans.length
      worker.terminate()
      launch?.done()
    }
  }
  worker.onerror = worker.onmessageerror = close
  try {
    for (const [id, design] of plans.entries()) worker.postMessage({ id, design, limit: warmLimit })
  } catch { close() }
}

export function takeWalls() {
  if (!pending) return
  const { ready } = pending
  pending.close()
  return (design?: Drawing) => {
    if (!design) return
    const id = key(design), part = ready.get(id)
    ready.delete(id)
    return part
  }
}
