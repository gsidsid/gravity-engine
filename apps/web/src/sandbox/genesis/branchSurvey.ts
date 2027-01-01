import { inFrame, misses, type Eye } from './order.ts'

/** Open fronds keep their own transition. For trees with boughs the old
 * transition is the minimum, even on a small display. */
export const handover = { near: [38, 47], far: [92, 118], open: [250, 330] } as const
// The last sprays still carry the depth of the upper branches. At 22
// pixels a typical crown is eight or nine pixels wide. Keep those sprays
// until their layers begin to merge, within the existing branch atlas.
// Conifers have a measured, sunlit profile by this point. Keeping
// individual sprays inside that narrow silhouette spends hundreds
// of vertices per tree on overlapping, often subpixel needles.
export const pixels = 22, conePixels = 66, last = 980
// Full cards remain in the canopy even when an individual tree has no
// branch slot. At speed, grow nearby sprays only, independent of zoom.
export const branchLimits = [last, 200, 100] as const
export function branchEnd(height: number, pixel: number, cone = false) {
  return Math.max(handover.far[1], Math.min(last, height / ((cone ? conePixels : pixels) * pixel)))
}

export type Survey = {
  stands: { x: number; z: number; yMin: number; yMax: number; start: number; end: number }[]
  /** One byte per plant. 0 is not a tree, 1 has round boughs, 2 open fronds, 3 conical boughs. */
  kind: Uint8Array
  bodies: number
  limbs: number
}
/** Up to `branches` of the first `candidates` can take branch slots.
 * The rest of the list only needs bodies, even if a slot is free. */
export type Selection = { ids: Uint32Array; branches: number; candidates: number }
export type Lead = Pick<Eye, 'x' | 'y' | 'z'>

/** passage() advances half a frame, only for a continuous camera move.
 * Leave the card sort where it was, but give the branch packer the six
 * frames its sprays need to appear. A late reply cannot extrapolate an
 * entire survey away, and a camera cut supplies no motion. */
export function branchLead(now: Eye, centre: Eye, prior?: Eye): Lead | undefined {
  // A banking or zooming lens may need a fresh card order even during a
  // smooth translation. Allow only the two frames for a branch request
  // and reply, within the same 176 m jump limit as passage().
  if (centre === now && prior?.edges && now.edges && inFrame(prior, now, .35)) {
    const x = now.x - prior.x, y = now.y - prior.y, z = now.z - prior.z
    const step = Math.hypot(x, y, z)
    if (step < .5 || step > 176) return
    const scale = Math.min(2, 136 / step)
    return { x: x * scale, y: y * scale, z: z * scale }
  }
  const x = centre.x - now.x, y = centre.y - now.y, z = centre.z - now.z
  const step = Math.hypot(x, y, z)
  if (step < 0.5) return
  const scale = Math.min(12, 136 / step)
  return { x: x * scale, y: y * scale, z: z * scale }
}

/** The card-order worker already owns every root. Pick the visible, resolved
 * trees there too, before its more distant sweep. A one-metre counting sort
 * avoids allocating and comparing thousands of objects per camera move. */
export function branchSurvey(trees: Float32Array, { stands, kind, bodies, limbs }: Survey) {
  const margin = 14, step = last + margin + 1
  const heads = new Int32Array(step * 5)
  // Grow only as far as the densest neighbourhood visited in this survey.
  let links = new Int32Array(2048), ids = new Uint32Array(2048)
  return ({ x, y, z, edges, pixel = 0.001, branchLimit = last }: Eye, lead?: Lead): Selection => {
    const moving = edges && lead
    heads.fill(-1)
    let n = 0
    const span = Math.min(470, 1.5 * branchLimit)
    const reach = Math.max(span, branchLimit + margin + 1 + (lead ? 136 : 0))
    for (let j = 0; j < stands.length; j++) {
      const s = stands[j]
      if (Math.abs(x - s.x) > reach + 192 || Math.abs(z - s.z) > reach + 192 || y > s.yMax + reach || y < s.yMin - reach) continue
      for (let i = s.start; i < s.end; i++) {
        const form = kind[i]
        if (!form) continue
        // Match the distance from the foot in both vertex shaders.
        const k = 4 * i, a = trees[k] - x, b = trees[k + 1] - y, c = trees[k + 2] - z
        const r2 = a * a + b * b + c * c
        if (r2 >= reach * reach) continue
        const d = Math.sqrt(r2), h = trees[k + 3]
        const end = Math.min(branchLimit, form === 2 ? handover.open[1] : branchEnd(h, pixel, form === 3))
        const close = d < end + margin
        if (!close && d >= span && (!lead || d > end + 136)) continue
        // Put the picture ahead of the wide rim kept for turns. Preserve
        // all nearby forms even when a lens turns away for one frame.
        const middle = b + 0.5 * h
        const near = d < Math.min(branchLimit, form === 2 ? handover.open[1] : handover.far[1]) + margin
        let rank = near && !moving || close && (!edges || !misses(edges, a, middle, c, h)) ? 0 : 3
        let distance = d
        // Share the first batches with the turn reserve. Sorting strictly
        // by distance here can fill them entirely below the cockpit.
        if (!lead && edges && !rank && !misses(edges, a, middle, c, .2 * h)) distance *= .7
        if ((rank || moving) && lead && d < end + 136) {
          const u = a - lead.x, v = b - lead.y, w = c - lead.z
          const r = u * u + v * v + w * w
          // A dense stand can exhaust both batches under the ship each
          // frame. Prefer large crowns still in the lens on arrival,
          // including glancing edges and currently visible close trees.
          if (moving && r < end * end && (!misses(edges, u, v + 0.5 * h, w, .2 * h) ||
            d < handover.far[1] + margin && close && !misses(edges, a, middle, c, 0))) {
            rank = -1
            distance = Math.sqrt(r) * Math.min(1, 10 / h)
          } else if (rank && r < end * end && (!edges || !misses(edges, u, v + 0.5 * h, w, h))) {
            rank = 1
            distance = Math.sqrt(r)
          }
        }
        if (rank === 3) {
          if (close && (!edges || !misses(edges, a, middle, c, h + 24 + 0.08 * d))) rank = 1
          else if (near) rank = 2
          else if (d >= span) continue
          else if (close) rank = 2
        }
        const bin = Math.floor(distance) + step * (rank + 1)
        if (n === links.length) {
          const old = links, before = ids
          links = new Int32Array(n * 2)
          ids = new Uint32Array(n * 2)
          links.set(old)
          ids.set(before)
        }
        ids[n] = j * 65536 + i - s.start
        links[n] = heads[bin]
        heads[bin] = n++
      }
    }
    const chosen = new Uint32Array(Math.min(n, bodies))
    let count = 0, candidates = 0
    for (let b = 0; b < heads.length && count < chosen.length; b++) {
      for (let k = heads[b]; k >= 0 && count < chosen.length; k = links[k]) chosen[count++] = ids[k]
      if (b < 4 * step) candidates = count
    }
    return { ids: chosen, branches: Math.min(candidates, limbs), candidates }
  }
}
