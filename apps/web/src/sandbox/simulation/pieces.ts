import type { WorldKey } from './worlds.ts'

/** Finished pieces of a world, kept in the browser between visits. A world,
 * its place and the generator settle every number in a piece, so a kept one is
 * the same as a new one. */

/** The one name of a piece: its world, what it is, and which one. */
export function pieceName(
  { theme, seed, port, town, place, globe, day }: WorldKey,
  kind: string,
  ...which: (number | undefined)[]
) {
  // The survey, contact vertices and street layout are fixed. Orbital
  // textures bake seasonal colour. Live weather never goes on this shelf.
  const season = kind === 'whole' || kind === 'above' ? day ?? 0 : 0
  const world = [theme, seed, port ? 'port' : town ? 'town' : 'wild', globe ? 'sphere' : 'local', season, ...(place ?? [])].join(',')
  return [world, kind, ...which.map((v) => v ?? 0)].join('/')
}

export type Entry = { name: string; used: number; size: number }
/** Bytes to keep. A place with its surroundings takes about 60 MB. */
const room = 600e6
/** Which pieces must go, the longest unused first, so that a fifth is free. */
export function surplus(entries: Entry[], space: number, pressure = false) {
  let sum = entries.reduce((n, e) => n + e.size, 0)
  if (pressure) space = Math.min(space, sum)
  else if (sum <= space) return []
  const out: string[] = []
  for (const e of [...entries].sort((a, b) => a.used - b.used)) {
    if (sum <= 0.8 * space) break
    sum -= e.size
    out.push(e.name)
  }
  return out
}
/** Structured cloning copies each backing buffer once, even for a subarray. */
export function weigh(piece: unknown, seen = new Set<ArrayBufferLike>()): number {
  if (ArrayBuffer.isView(piece) || piece instanceof ArrayBuffer) {
    const buffer = ArrayBuffer.isView(piece) ? piece.buffer : piece
    if (seen.has(buffer)) return 0
    seen.add(buffer)
    return buffer.byteLength
  }
  if (Array.isArray(piece))
    return piece.length && typeof piece[0] !== 'object'
      ? 8 * piece.length
      : piece.reduce((n, v) => n + weigh(v, seen), 16)
  if (piece && typeof piece === 'object')
    return Object.values(piece).reduce((n: number, v) => n + weigh(v, seen), 16)
  return 8
}

const settled = <T>(r: IDBRequest<T>) =>
  new Promise<T>((done, fail) => {
    r.onsuccess = () => done(r.result)
    r.onerror = () => fail(r.error)
  })
/** Milliseconds to wait for the store. Without it everything is made anew. */
const patience = 1500

const stores = ['pieces', 'entries', 'usage']
const relaxed = { durability: 'relaxed' } as const
const backoff = 30000

async function open(shelf: string, version: string) {
  const name = `${shelf} ${version}`
  const request = indexedDB.open(name, 2)
  let fresh = false
  request.onupgradeneeded = () => {
    // Old workers could leave pieces without entries. All are reproducible.
    const db = request.result
    for (const store of stores) if (db.objectStoreNames.contains(store)) db.deleteObjectStore(store)
    db.createObjectStore('pieces')
    db.createObjectStore('entries', { keyPath: 'name' })
    db.createObjectStore('usage')
    fresh = true
  }
  const opened = settled(request)
  const late = new Promise<undefined>((done) => setTimeout(done, patience))
  const db = await Promise.race([opened, late])
  if (!db) {
    void opened.then(
      (d) => d.close(),
      () => {},
    )
    return
  }
  // Another build is here and wants this one's pieces gone.
  const state = { db, closed: false, space: room, retry: 0 }
  db.onversionchange = () => {
    state.closed = true
    db.close()
  }
  // Only the worker that created the shelf needs to look for older ones.
  if (fresh)
    void indexedDB
      .databases?.()
      .then((list) => {
        for (const old of list)
          if (old.name?.startsWith(`${shelf} `) && old.name !== name) indexedDB.deleteDatabase(old.name)
      })
      .catch(() => {})
  void navigator.storage
    ?.estimate?.()
    .then(({ quota }) => {
      if (quota !== undefined) state.space = Math.min(room, quota / 4)
    })
    .catch(() => {})
  return state
}

/** All workers share the byte count in the same transaction as the piece.
 * Only the writer crossing the budget has to read the full list. */
function trim(t: IDBTransaction, space: number, pressure = false) {
  const entries = t.objectStore('entries'),
    pieces = t.objectStore('pieces')
  const list = entries.getAll()
  list.onsuccess = () => {
    const all: Entry[] = list.result
    const remove = new Set(surplus(all, space, pressure))
    let bytes = 0
    for (const entry of all) {
      if (remove.has(entry.name)) {
        entries.delete(entry.name)
        pieces.delete(entry.name)
      } else bytes += entry.size
    }
    t.objectStore('usage').put(bytes, 'bytes')
  }
}

/** A shelf of pieces. `version` must differ between builds that make different
 * pieces. An empty one keeps nothing. No failure of the store reaches the
 * caller: a piece that can't be read is made, and one that can't be kept is
 * made again next time. */
export function pieces(shelf: string, version: string, snapshot = false) {
  const store = version ? open(shelf, version).catch(() => undefined) : Promise.resolve(undefined)
  // A read queued behind another worker's large write can take longer
  // than making a missing tile. Consult the list once for deterministic
  // terrain. A concurrent addition we miss just gets generated again.
  // Bound the per-worker list, falling back to ordinary lookups if full.
  const limit = 16384
  const known = snapshot
    ? store.then(async (s) => {
        if (!s || s.closed) return
        const keys = await settled(s.db.transaction('entries').objectStore('entries').getAllKeys(undefined, limit))
        if (keys.length < limit) return new Set(keys)
      }).catch(() => undefined)
    : undefined
  let pending = 0, closeWhenIdle: (() => void) | undefined
  const finished = () => {
    if (--pending === 0) closeWhenIdle?.()
  }
  const touched = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Refresh just the entries, once per name. Another worker may have evicted
   * or replaced the piece since the read. */
  async function touch() {
    timer = undefined
    const s = await store
    if (!s || s.closed) return
    const entries = s.db.transaction('entries', 'readwrite', relaxed).objectStore('entries')
    for (const [name, used] of touched) {
      const read = entries.get(name)
      read.onsuccess = () => {
        const entry: Entry | undefined = read.result
        if (entry && entry.used < used) entries.put({ ...entry, used })
      }
    }
    touched.clear()
  }
  return {
    /** Once the last result has been sent, let this worker's writes commit
     * before it closes. No extra database request or wait on other workers. */
    retire(done: () => void) {
      if (pending) closeWhenIdle = done
      else done()
    },
    async take<T>(name: string): Promise<T | undefined> {
      try {
        const s = await store
        if (!s || s.closed) return
        const keys = known && await known
        if (keys && keys.size < limit && !keys.has(name)) return
        const piece = await settled(s.db.transaction('pieces').objectStore('pieces').get(name))
        if (piece !== undefined) {
          touched.set(name, Date.now())
          timer ??= setTimeout(() => void touch().catch(() => {}), 2000)
        }
        return piece
      } catch {}
    },
    /** Copies the piece before it returns, so its arrays may be sent away
     * right after. */
    async keep(name: string, piece: unknown) {
      try {
        const s = await store
        const used = Date.now()
        if (!s || s.closed || used < s.retry) return
        const size = weigh(piece)
        if (size > s.space) return
        const keys = known && await known
        const t = s.db.transaction(stores, 'readwrite', relaxed)
        const entries = t.objectStore('entries'),
          usage = t.objectStore('usage')
        const previous = entries.get(name),
          total = usage.get('bytes')
        t.objectStore('pieces').put(piece, name)
        entries.put({ name, used, size })
        if (keys && keys.size < limit) keys.add(name)
        total.onsuccess = () => {
          // Requests in a transaction finish in order, including the two gets.
          const bytes = (total.result ?? 0) + size - (previous.result?.size ?? 0)
          if (bytes > s.space) trim(t, s.space)
          else usage.put(bytes, 'bytes')
        }
        pending++
        t.oncomplete = finished
        // The origin shares its quota with other data. On a real failure,
        // release a fifth once across all workers and let this write go.
        t.onabort = () => {
          finished()
          if (s.closed || t.error?.name !== 'QuotaExceededError' || Date.now() < s.retry) return
          s.retry = Date.now() + backoff
          try {
            const sweep = s.db.transaction(stores, 'readwrite', relaxed)
            const usage = sweep.objectStore('usage')
            const until = usage.get('retry')
            until.onsuccess = () => {
              if (until.result > Date.now()) return
              usage.put(s.retry, 'retry')
              trim(sweep, s.space, true)
            }
          } catch {}
        }
      } catch {}
    },
  }
}
