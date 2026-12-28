import type { Far, Tree } from './far.ts'

type Packet = {
  id: number
  tree: Tree
  value: Far
  bytes: number
  owner: WoodPackets
  older?: Packet
  newer?: Packet
}

// One byte and entry budget for the entire renderer, including a handoff.
// Account for tiny crowns separately so JS wrapper counts remain bounded.
// Nothing reserves this storage on a sparse chart.
export function woodPool(gib?: number) {
  const mib = gib === undefined ? 16 : gib <= 1 ? 0 : gib <= 2 ? 2 : gib <= 4 ? 4 : 16
  return {
    budget: mib * 1024 * 1024, limit: mib * 1024, used: 0, count: 0,
    oldest: undefined as Packet | undefined, latest: undefined as Packet | undefined,
  }
}
const shared = woodPool((globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory)

// A survey has its own worker, world and address namespace. Retain only
// immutable pack() outputs. Chart Y, UV, dryness and the arrival frame
// belong to the live root and are always read again by woods.keep().
export class WoodPackets {
  private readonly entries = new Map<number, Packet>()
  private readonly pool: ReturnType<typeof woodPool>
  private used = 0

  constructor(pool = shared) { this.pool = pool }
  get bytes() { return this.used }

  get(id: number, tree: Tree) {
    const item = this.entries.get(id)
    if (!item) return
    const t = item.tree
    if (t.species === tree.species && t.height === tree.height && t.seed === tree.seed &&
        t.x === tree.x && t.z === tree.z) return item.value
  }

  // Refresh in reply order. Avoid walking Map's deleted prefix every
  // time another tree displaces an old one during a long flight.
  private drop(item: Packet) {
    const pool = this.pool
    if (item.older) item.older.newer = item.newer
    else pool.oldest = item.newer
    if (item.newer) item.newer.older = item.older
    else pool.latest = item.older
    item.owner.entries.delete(item.id)
    item.owner.used -= item.bytes
    pool.used -= item.bytes
    pool.count--
  }

  put(id: number, tree: Tree, value: Far) {
    const pool = this.pool
    if (!pool.budget) return
    const prior = this.entries.get(id)
    if (prior) this.drop(prior)
    const bytes = value.body.buffer.byteLength + value.table.buffer.byteLength
    if (!bytes || bytes > pool.budget) return
    while (pool.oldest && (pool.used + bytes > pool.budget || pool.count >= pool.limit)) this.drop(pool.oldest)
    const item: Packet = { id, tree, value, bytes, owner: this, older: pool.latest }
    if (pool.latest) pool.latest.newer = item
    else pool.oldest = item
    this.entries.set(id, item)
    pool.latest = item
    pool.used += bytes
    pool.count++
    this.used += bytes
  }

  clear() {
    for (const item of this.entries.values()) this.drop(item)
  }
}
