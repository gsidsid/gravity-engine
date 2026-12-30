// Bounding volume hierarchies for the ray passes. Built on the CPU, read by
// fragment shaders through texelFetch. A node stores the boxes of both of its
// children, so a ray fetches one record for each step down the tree.
//
//   node   4 texels   child A min + ref A, A max + ref B, B min, B max
//   ref    >= 0 is a node, < 0 is a leaf: -(first * 8 + count) - 1
import type { Slices } from '../view/slices'

export const NODE_TEXELS = 4
export const LEAF_SIZE = 4

export type Bounds = Float32Array // 6 floats for each item: min xyz, max xyz
export type Tree = { nodes: Float32Array; order: Uint32Array; count: number }

const BINS = 12

/** Binned surface area hierarchy over any boxes. `leaf` limits items in a leaf. */
export function buildTree(boxes: Bounds, leaf = LEAF_SIZE): Tree {
  const work = growTree(boxes, leaf)
  for (;;) {
    const piece = work.next()
    if (piece.done) return piece.value
  }
}

/** The same, with a pause after every `portion` boxes looked at. */
export function* growTree(boxes: Bounds, leaf = LEAF_SIZE, portion = 60000): Slices<Tree> {
  const n = boxes.length / 6
  const order = new Uint32Array(n)
  for (let i = 0; i < n; i++) order[i] = i
  const nodes = new Float32Array(Math.max(1, n) * NODE_TEXELS * 4)
  let count = 0
  const cost = new Float64Array(BINS)
  const sizes = new Uint32Array(BINS)
  const bin = new Float64Array(BINS * 6)
  const range = new Float64Array(6)
  const slots = new Uint8Array(n)

  function bounds(first: number, end: number, out: Float64Array, centres = false) {
    out[0] = out[1] = out[2] = Infinity
    out[3] = out[4] = out[5] = -Infinity
    for (let i = first; i < end; i++) {
      const k = order[i] * 6
      for (let a = 0; a < 3; a++) {
        const lo = centres ? (boxes[k + a] + boxes[k + a + 3]) / 2 : boxes[k + a]
        const hi = centres ? lo : boxes[k + a + 3]
        if (lo < out[a]) out[a] = lo
        if (hi > out[a + 3]) out[a + 3] = hi
      }
    }
  }
  const area = (b: Float64Array | Bounds, o = 0) => {
    const x = b[o + 3] - b[o],
      y = b[o + 4] - b[o + 1],
      z = b[o + 5] - b[o + 2]
    return x < 0 ? 0 : x * y + y * z + z * x
  }
  function grow(from: number) {
    const k = from * 6
    for (let a = 0; a < 3; a++) {
      range[a] = Math.min(range[a], bin[k + a])
      range[a + 3] = Math.max(range[a + 3], bin[k + a + 3])
    }
  }
  function clear() {
    range[0] = range[1] = range[2] = Infinity
    range[3] = range[4] = range[5] = -Infinity
  }
  // Returns the split position, or -1 when a leaf costs less.
  function split(first: number, end: number) {
    const size = end - first
    if (size <= 1) return -1
    bounds(first, end, range, true)
    let axis = 0
    for (let a = 1; a < 3; a++) if (range[a + 3] - range[a] > range[axis + 3] - range[axis]) axis = a
    const low = range[axis],
      extent = range[axis + 3] - low
    if (extent < 1e-9) return size <= leaf ? -1 : first + (size >> 1)
    // Two distinct centres necessarily occupy opposite end bins. The
    // only candidate costs the sum of the two surface areas.
    if (size === 2) {
      const a = order[first] * 6, b = order[first + 1] * 6
      if (size <= leaf) {
        bounds(first, end, range)
        const together = area(range)
        if (area(boxes, a) + area(boxes, b) + together >= 2 * together) return -1
      }
      if (boxes[a + axis] + boxes[a + axis + 3] > boxes[b + axis] + boxes[b + axis + 3]) {
        const t = order[first]
        order[first] = order[first + 1]
        order[first + 1] = t
      }
      return first + 1
    }
    const scale = (BINS * 0.99999) / extent
    sizes.fill(0)
    for (let i = first; i < end; i++) {
      const id = order[i], k = id * 6
      const s = Math.min(BINS - 1, Math.floor(((boxes[k + axis] + boxes[k + axis + 3]) / 2 - low) * scale))
      slots[id] = s
      const o = s * 6
      if (!sizes[s]++) {
        for (let a = 0; a < 6; a++) bin[o + a] = boxes[k + a]
        continue
      }
      for (let a = 0; a < 3; a++) {
        if (boxes[k + a] < bin[o + a]) bin[o + a] = boxes[k + a]
        if (boxes[k + a + 3] > bin[o + a + 3]) bin[o + a + 3] = boxes[k + a + 3]
      }
    }
    // Empty bins repeat the same split as the next occupied bin. The
    // right-to-left search already prefers the latter on ties.
    clear()
    let total = 0
    for (let i = 0; i < BINS; i++) {
      if (!sizes[i]) continue
      cost[i] = total * area(range)
      grow(i)
      total += sizes[i]
    }
    const together = area(range)
    clear()
    total = 0
    let best = -1,
      least = Infinity
    for (let i = BINS - 1; i > 0; i--) {
      if (!sizes[i]) continue
      grow(i)
      total += sizes[i]
      const c = cost[i] + total * area(range)
      if (total && total < size && c < least) {
        least = c
        best = i
      }
    }
    if (best < 0) return size <= leaf ? -1 : first + (size >> 1)
    if (size <= leaf && least + together >= size * together) return -1
    let i = first,
      j = end - 1
    while (i <= j) {
      if (slots[order[i]] < best) i++
      else {
        const t = order[i]
        order[i] = order[j]
        order[j--] = t
      }
    }
    return i
  }
  const encode = (first: number, size: number) => -(first * 8 + size) - 1
  const box = new Float64Array(6)
  // An explicit stack. Skinny hierarchies would otherwise use up the call stack.
  const work: number[] = []
  function child(first: number, end: number, node: number, side: number) {
    bounds(first, end, box)
    const k = node * 16 + side * 8
    for (let a = 0; a < 3; a++) {
      nodes[k + a] = box[a]
      nodes[k + a + 4] = box[a + 3]
    }
    work.push(first, end, node, side)
  }
  // Both refs sit in the first half of the record.
  const ref = (node: number, side: number, value: number) => (nodes[node * 16 + 3 + side * 4] = value)
  if (!n) {
    ref(0, 0, encode(0, 0))
    ref(0, 1, encode(0, 0))
    return { nodes: nodes.subarray(0, 16), order, count: 1 }
  }
  count = 1
  const cut = split(0, n)
  const middle = cut < 0 ? n : cut
  child(0, middle, 0, 0)
  if (middle < n) child(middle, n, 0, 1)
  else {
    // A single leaf still needs a root with an empty second box.
    for (let a = 0; a < 3; a++) {
      // One far point. An inverted box would pass the slab test.
      nodes[8 + a] = 1e30
      nodes[12 + a] = 1e30
    }
    ref(0, 1, encode(0, 0))
  }
  let looked = n
  while (work.length) {
    if (looked > portion) {
      looked = 0
      yield
    }
    const side = work.pop()!,
      node = work.pop()!,
      end = work.pop()!,
      first = work.pop()!
    looked += end - first
    const at = split(first, end)
    if (at < 0) {
      ref(node, side, encode(first, end - first))
      continue
    }
    const id = count++
    ref(node, side, id)
    child(first, at, id, 0)
    child(at, end, id, 1)
  }
  return { nodes: nodes.subarray(0, count * 16), order, count }
}

/** Refit the unlinked, one-item-leaf tree used by the moving placements.
 * Children are always allocated after their parents. Walking backwards
 * therefore produces exactly the new union at every node, even after a
 * teleport. A high sum of surface areas signals an inefficient partition. */
export function refitInstances({ nodes, order, count }: Tree, boxes: Bounds): number {
  if (order.length * 6 !== boxes.length) throw new RangeError('Instance count changed')
  let cost = 0
  for (let i = count - 1; i >= 0; --i) {
    const k = i * 16
    for (let side = 0; side < 2; ++side) {
      const slot = k + side * 8, ref = nodes[k + 3 + side * 4]
      if (ref < 0) {
        const leaf = -ref - 1
        if (!(leaf & 7)) continue // empty root or second side of a single item
        if ((leaf & 7) !== 1) throw new RangeError('Expected a single placement')
        const from = 6 * order[leaf >> 3]
        for (let j = 0; j < 3; ++j) {
          nodes[slot + j] = boxes[from + j]
          nodes[slot + j + 4] = boxes[from + j + 3]
        }
      } else {
        const from = ref * 16
        for (let j = 0; j < 3; ++j) {
          nodes[slot + j] = Math.min(nodes[from + j], nodes[from + j + 8])
          nodes[slot + j + 4] = Math.max(nodes[from + j + 4], nodes[from + j + 12])
        }
      }
      const x = nodes[slot + 4] - nodes[slot],
        y = nodes[slot + 5] - nodes[slot + 1],
        z = nodes[slot + 6] - nodes[slot + 2]
      cost += x * y + y * z + z * x
    }
  }
  return cost
}

/** Relocate a tree into the shared geometry texture. Each node's two spare
 * alpha channels hold the upper words of its references. A single Float32
 * cannot preserve the low count bits past texel 2^21 (32 MiB of geometry).
 * Store integers, not reinterpreted NaN bit patterns, across GPU backends. */
export function linkTree(tree: Tree, out: Float32Array, at: number, items: number, stride: number) {
  out.set(tree.nodes, at * 4)
  for (let i = 0; i < tree.count; i++) {
    for (let k = at * 4 + i * 16 + 3, end = k + 8; k < end; k += 4) {
      const v = out[k], code = -v - 1
      const ref = v >= 0 ? at + v * NODE_TEXELS : -((items + (code >> 3) * stride) * 8 + (code & 7)) - 1
      out[k] = ref & 65535
      out[k + 8] = ref >> 16
    }
  }
}

/** Boxes around each triangle of an indexed mesh. */
export function triangleBounds(position: ArrayLike<number>, index: ArrayLike<number>): Bounds {
  const out = new Float32Array((index.length / 3) * 6)
  for (let t = 0; t < index.length / 3; t++)
    for (let a = 0; a < 3; a++) {
      const p = position[index[t * 3] * 3 + a],
        q = position[index[t * 3 + 1] * 3 + a],
        r = position[index[t * 3 + 2] * 3 + a]
      out[t * 6 + a] = Math.min(p, q, r)
      out[t * 6 + a + 3] = Math.max(p, q, r)
    }
  return out
}

/** Box of a transformed box. `m` is a column-major 4x4 at offset `o`. */
export function transformBounds(
  low: ArrayLike<number>,
  high: ArrayLike<number>,
  m: ArrayLike<number>,
  o: number,
  out: Float32Array,
  at: number,
) {
  for (let a = 0; a < 3; a++) {
    let lo = m[o + 12 + a],
      hi = lo
    for (let b = 0; b < 3; b++) {
      const u = m[o + b * 4 + a] * low[b],
        v = m[o + b * 4 + a] * high[b]
      lo += Math.min(u, v)
      hi += Math.max(u, v)
    }
    out[at + a] = lo
    out[at + a + 3] = hi
  }
}

// Reference traversal. The tests compare it with a brute-force search, and it
// has the same record layout and order of steps as the WGSL in rays.wgsl.ts.
export function traceTree(
  tree: Pick<Tree, 'nodes'>,
  origin: number[],
  direction: number[],
  hit: (first: number, count: number, nearest: number) => number,
) {
  const inverse = direction.map((d) => 1 / (Math.abs(d) < 1e-12 ? 1e-12 : d))
  let nearest = Infinity
  let steps = 0
  const stack = [0]
  const enter = (k: number) => {
    let a = 0,
      b = nearest
    for (let i = 0; i < 3; i++) {
      const u = (tree.nodes[k + i] - origin[i]) * inverse[i],
        v = (tree.nodes[k + 4 + i] - origin[i]) * inverse[i]
      a = Math.max(a, Math.min(u, v))
      b = Math.min(b, Math.max(u, v))
    }
    return a <= b ? a : Infinity
  }
  while (stack.length) {
    const node = stack.pop()!
    if (node < 0) {
      const code = -node - 1
      nearest = Math.min(nearest, hit(code >> 3, code & 7, nearest))
      continue
    }
    steps++
    const k = node * 16
    const a = enter(k),
      b = enter(k + 8)
    const ra = tree.nodes[k + 3],
      rb = tree.nodes[k + 7]
    if (a <= b) {
      if (b < Infinity) stack.push(rb)
      if (a < Infinity) stack.push(ra)
    } else {
      if (a < Infinity) stack.push(ra)
      stack.push(rb)
    }
  }
  return { nearest, steps }
}
