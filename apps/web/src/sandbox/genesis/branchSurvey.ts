import { misses, type Eye } from './order.ts'

/** Open fronds keep their own transition. For trees with boughs the old
 * transition is the minimum, even on a small display. */
export const handover = { near: [38, 47], far: [92, 118], open: [250, 330] } as const
const pixels = 30, last = 680
export function branchEnd(height: number, pixel: number) {
  return Math.max(handover.far[1], Math.min(last, height / (pixels * pixel)))
}
export const branchGLSL = `
float branchEnd(float h){return clamp(h/max(.000001,${pixels}. * detailGrain),${handover.far[1]}.,${last}.);}
float branchStart(float end_){return end_*(${handover.far[0]}./${handover.far[1]}.);}
// Streamed boughs exchange pixels with the standing crown for six frames.
// Preserve the near overlap with fully grown trees during a rapid descent.
float branchArrival(float first,float d){
  return 1.-(1.-smoothstep(0.,6.,plantFrame-first))*smoothstep(${handover.far[0]}.,${handover.far[1]}.,d);
}
`

export type Survey = {
  stands: { x: number; z: number; yMin: number; yMax: number; start: number; end: number }[]
  /** One byte per plant. 0 is not a tree, 1 has boughs, 2 has open fronds. */
  kind: Uint8Array
  bodies: number
  limbs: number
}
/** The first `branches` of these trees need branch tables as well as bodies. */
export type Selection = { ids: Uint32Array; branches: number }

/** The card-order worker already owns every root. Pick the visible, resolved
 * trees there too, before its more distant sweep. A one-metre counting sort
 * avoids allocating and comparing thousands of objects per camera move. */
export function branchSurvey(trees: Float32Array, { stands, kind, bodies, limbs }: Survey) {
  const span = 470, margin = 14, step = last + margin + 1
  const heads = new Int32Array(step * 3)
  // Grow only as far as the densest neighbourhood visited in this survey.
  let links = new Int32Array(2048), ids = new Uint32Array(2048)
  return ({ x, y, z, edges, pixel = 0.001 }: Eye): Selection => {
    heads.fill(-1)
    let n = 0
    for (let j = 0; j < stands.length; j++) {
      const s = stands[j]
      if (Math.abs(x - s.x) > step + 192 || Math.abs(z - s.z) > step + 192 || y > s.yMax + step || y < s.yMin - step) continue
      for (let i = s.start; i < s.end; i++) {
        const form = kind[i]
        if (!form) continue
        // Match the distance from the foot in both vertex shaders.
        const k = 4 * i, a = trees[k] - x, b = trees[k + 1] - y, c = trees[k + 2] - z
        const r2 = a * a + b * b + c * c
        if (r2 >= step * step) continue
        const d = Math.sqrt(r2), h = trees[k + 3]
        const end = form === 1 ? branchEnd(h, pixel) : handover.open[1]
        const close = d < end + margin
        // Prioritise the old near forms and the visible extension. Leave a
        // wide rim to turn into. Crowns stay live until a replacement draws.
        const visible = !edges || !misses(edges, a, b + 0.5 * h, c, h + 24 + 0.08 * d)
        const near = d < (form === 1 ? handover.far[1] : handover.open[1]) + margin
        if (d >= span && (!close || !visible)) continue
        const bin = Math.floor(d) + step * (close ? near || visible ? 0 : 1 : 2)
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
    let count = 0, branches = 0
    for (let b = 0; b < heads.length && count < chosen.length; b++) {
      for (let k = heads[b]; k >= 0 && count < chosen.length; k = links[k]) chosen[count++] = ids[k]
      if (b < 2 * step) branches = Math.min(count, limbs)
    }
    return { ids: chosen, branches }
  }
}
