import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import type { BuiltPart } from '../port/fabrication'
import type { SitePlan } from '../simulation/sites'
import { arcadeRoads } from './arcades/survey'

export type Plan = Pick<SitePlan, 'urban' | 'stationLots' | 'terraces_out' | 'halls' | 'roads'> & { theme: PortTheme }
export type Block = BuiltPart & { name: string, bytes: number }
type Job = {
  plan: SitePlan
  theme: PortTheme
  roads: SitePlan['roads']
  take: (name: string) => BuiltPart | undefined
  close: () => void
}
const jobs = new WeakMap<TransformNode, Job>()

/** Draw the ramps and footways while the transit network is surveyed.
 * One worker per active site, with limited unconsumed geometry. A missing
 * result always takes the ordinary local path without waiting. */
export function primePaths(root: TransformNode, plan: SitePlan, theme: PortTheme) {
  if (!plan.capital || typeof Worker === 'undefined' || (globalThis.navigator?.hardwareConcurrency ?? 0) < 6) return
  const old = jobs.get(root)
  if (old?.plan === plan && old.theme === theme) return old
  old?.close()
  let worker: Worker
  try {
    worker = new Worker(new URL('./paths.worker.ts', import.meta.url), { type: 'module' })
  } catch { return }
  let pending = true, closed = false, bytes = 0
  const ready = new Map<string, Block>(), taken = new Set<string>()
  const local: string[] = []
  const close = () => {
    if (closed) return
    closed = true
    clearTimeout(expire)
    root.onDisposeObservable.remove(disposed)
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
    jobs.delete(root)
    ready.clear()
    taken.clear()
    local.length = 0
  }
  const expire = setTimeout(close, 45_000)
  const disposed = root.onDisposeObservable.addOnce(close)
  function more() {
    if (pending || bytes >= 24 * 1024 * 1024) return
    pending = true
    // A fast assembly can pass whole blocks while a single large street
    // is baking. Return the names with the next request so the worker
    // never redraws those blocks just to throw their arrays away.
    try { worker.postMessage(local.length ? local.splice(0) : null) } catch { close() }
  }
  function take(name: string) {
    if (closed) return
    taken.add(name)
    const block = ready.get(name)
    if (block) {
      ready.delete(name)
      bytes -= block.bytes
      more()
    } else local.push(name)
    return block
  }
  const { urban, stationLots, terraces_out, halls } = plan
  const roads = arcadeRoads(halls ?? [], plan.roads)
  const job = { plan, theme, roads, take, close }
  jobs.set(root, job)
  worker.onmessage = ({ data }: MessageEvent<Block[]>) => {
    if (jobs.get(root) !== job) return
    if (!data.length) { worker.terminate(); return }
    for (const block of data) if (!taken.has(block.name)) {
      ready.set(block.name, block)
      bytes += block.bytes
    }
    pending = false
    more()
  }
  worker.onerror = worker.onmessageerror = close
  try { worker.postMessage({ theme, urban, stationLots, terraces_out, halls, roads } satisfies Plan) }
  catch { close(); return }
  return job
}
