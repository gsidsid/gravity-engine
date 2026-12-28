import { inFrame, type Eye } from './order.ts'

type Point = { x: number; y: number; z: number }

/** Only predict forward on a continuous flight with the same ship-relative
 * camera. An orbit, dolly, cut or stale worker response keeps ordinary order. */
export function forwardFlight() {
  let x = NaN, y = NaN, z = NaN, predicted: Point | undefined, requested: Eye | undefined
  return {
    post(now: Eye, prior: Eye | undefined, local?: Point) {
      predicted = undefined
      requested = now
      if (local && prior?.edges && now.edges && prior.pixel === now.pixel && inFrame(prior, now, .018)) {
        const dx = now.x - prior.x, dy = now.y - prior.y, dz = now.z - prior.z
        const d2 = dx * dx + dy * dy + dz * dz
        const change = (local.x - x) ** 2 + (local.y - y) ** 2 + (local.z - z) ** 2
        const forward = dx * now.gaze.x + dy * now.gaze.y + dz * now.gaze.z
        if (d2 >= 1 && d2 <= 176 ** 2 && change <= .25 ** 2 && forward > 0)
          predicted = { x: now.x + dx, y: now.y + dy, z: now.z + dz }
      }
      x = local?.x ?? NaN
      y = local?.y ?? NaN
      z = local?.z ?? NaN
    },
    at(latest: Eye) {
      if (predicted && requested && requested.x === latest.x && requested.y === latest.y &&
          requested.z === latest.z && requested.pixel === latest.pixel && inFrame(requested, latest, .018)) return predicted
    },
  }
}

/** Stable partition of the outstanding branch positions only. This preserves
 * the complete selection, body-only positions and all protected residents. */
export function branchPriority(capacity: number) {
  const order = new Uint32Array(capacity), slots = new Uint32Array(capacity)
  return (wanted: Uint32Array, admitted: ReadonlySet<number>, near: ReadonlyMap<number, number>,
    asked: ReadonlyMap<number, unknown>, visible: (id: number) => boolean) => {
    if (!admitted.size || admitted.size > capacity) return wanted
    let used = 0, first = 0, last = capacity, moved = false
    for (let i = 0, seen = 0; i < wanted.length && seen < admitted.size; i++) {
      const id = wanted[i]
      if (!admitted.has(id)) continue
      seen++
      if (near.has(id) || asked.has(id)) continue
      slots[used++] = i
      if (visible(id)) {
        order[first++] = id
        if (last < capacity) moved = true
      } else order[--last] = id
    }
    if (!moved) return wanted
    const result = wanted.slice()
    for (let i = 0; i < used; i++)
      result[slots[i]] = i < first ? order[i] : order[capacity - 1 - (i - first)]
    return result
  }
}
