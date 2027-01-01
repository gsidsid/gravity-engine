export const rings = 131

/** Near rings win. Within a ring the latest surveyed detail wins. Keep
 * the oldest entry at the front so a full layer can reuse its farthest
 * slot without changing the tie order of any other piece. */
export function panelOrder(capacity: number) {
  const heads = new Int32Array(rings), tails = new Int32Array(rings)
  const next = new Int32Array(capacity)
  let count = 0, farthest = 0
  function reset() {
    count = farthest = 0
    heads.fill(-1)
  }
  reset()
  return {
    reset,
    limit() {
      return count < capacity ? rings - 1 : farthest
    },
    take(bucket: number) {
      let slot
      if (count < capacity) slot = count++
      else {
        if (bucket > farthest) return -1
        slot = heads[farthest]
        heads[farthest] = next[slot]
      }
      next[slot] = -1
      if (heads[bucket] < 0) heads[bucket] = slot
      else next[tails[bucket]] = slot
      tails[bucket] = slot
      farthest = Math.max(farthest, bucket)
      while (heads[farthest] < 0) farthest--
      return slot
    },
    visit(apply: (slot: number, row: number) => void) {
      // Walk in reverse to restore the exact near-first draw order.
      let row = count
      for (let i = farthest; i >= 0; i--)
        for (let k = heads[i]; k >= 0; k = next[k]) apply(k, --row)
      return count
    },
  }
}
