import type { SurveyRequest, SurveyResult } from '../simulation/survey.ts'

export type GravelJob = Extract<SurveyRequest, { kind: 'gravel' }>
type MapReply = Extract<SurveyResult, { kind: 'gravel' }>

// A low camera asks every 48 m, including on the return leg of a zoom.
// The disk reader snapshots its keys at launch, before this flight's
// writer adds any of these maps. Retain 16 complete 192² RGBA maps in
// this crew only (2.25 MiB). The texture itself still has one owner.
const maps = 16, mapBytes = 4 * 192 ** 2

export function gravelMaps(receive: (reply: MapReply) => void) {
  const ready = new Map<string, Uint8Array>()
  const pending = new Map<GravelJob, {
    name: string
    recipe: number
    targets: Set<number | undefined>
  }>()
  let recipe = 0, closed = false
  return {
    reuse(job: GravelJob) {
      const { world, x, z, to } = job
      // Same complete WASM input, independent of the survey centre.
      // Even a neighbouring chart can use these same texel addresses.
      const name = JSON.stringify([world, x, z])
      const pixels = ready.get(name)
      if (pixels) {
        ready.delete(name)
        ready.set(name, pixels)
        queueMicrotask(() => {
          if (!closed) receive({ kind: 'gravel', x, z, to, pixels: pixels.slice() })
        })
        return true
      }
      for (const slot of pending.values()) {
        if (slot.name !== name || slot.recipe !== recipe) continue
        slot.targets.add(to)
        return true
      }
      pending.set(job, { name, recipe, targets: new Set([to]) })
      return false
    },
    complete(job: GravelJob, reply: MapReply) {
      const slot = pending.get(job)
      if (!slot || closed) return
      pending.delete(job)
      const { pixels, x, z } = reply
      if (job.x !== x || job.z !== z || job.to !== reply.to)
        throw Error('Unexpected gravel map')
      // Protect the retained bytes and each subscriber from transfers.
      if (slot.recipe === recipe && pixels.byteLength === mapBytes) {
        ready.set(slot.name, pixels.slice())
        if (ready.size > maps) ready.delete(ready.keys().next().value!)
      }
      for (const to of slot.targets) {
        if (!closed && to !== job.to) receive({ ...reply, to, pixels: pixels.slice() })
      }
      if (!closed) receive(reply)
    },
    repave() {
      // Already issued work can finish for its original recipients.
      recipe++
      ready.clear()
    },
    dispose() {
      closed = true
      pending.clear()
      ready.clear()
    },
  }
}
