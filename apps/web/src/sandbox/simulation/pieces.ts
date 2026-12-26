import type { WorldKey } from './worlds.ts'

/** Finished pieces of a world, kept in the browser between visits. A world,
 * its place and the generator settle every number in a piece, so a kept one is
 * the same as a new one. */

/** The one name of a piece: its world, what it is, and which one. */
export function pieceName(
  { theme, seed, port, town, place, globe }: WorldKey,
  kind: string,
  ...which: (number | undefined)[]
) {
  const world = [theme, seed, port ? 'port' : town ? 'town' : globe ? 'globe' : 'wild', ...(place ?? [])].join(',')
  return [world, kind, ...which.map((v) => v ?? 0)].join('/')
}

export type Entry = { name: string; used: number; size: number }
/** Bytes to keep. A place with its surroundings takes about 60 MB. */
const room = 600e6
/** Which pieces must go, the longest unused first, so that a fifth is free. */
export function surplus(entries: Entry[], space: number) {
  let sum = entries.reduce((n, e) => n + e.size, 0)
  if (sum <= space) return []
  const out: string[] = []
  for (const e of [...entries].sort((a, b) => a.used - b.used)) {
    if (sum <= 0.8 * space) break
    sum -= e.size
    out.push(e.name)
  }
  return out
}
/** Bytes of all arrays in a piece. */
export function weigh(piece: unknown): number {
  if (ArrayBuffer.isView(piece)) return piece.byteLength
  if (Array.isArray(piece))
    return piece.length && typeof piece[0] !== 'object'
      ? 8 * piece.length
      : piece.reduce((n, v) => n + weigh(v), 16)
  if (piece && typeof piece === 'object')
    return Object.values(piece).reduce((n: number, v) => n + weigh(v), 16)
  return 8
}

const settled = <T>(r: IDBRequest<T>) =>
  new Promise<T>((done, fail) => {
    r.onsuccess = () => done(r.result)
    r.onerror = () => fail(r.error)
  })
/** Milliseconds to wait for the store. Without it everything is made anew. */
const patience = 1500

async function open(shelf: string, version: string) {
  const name = `${shelf} ${version}`
  const request = indexedDB.open(name, 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('pieces')
    request.result.createObjectStore('entries', { keyPath: 'name' })
  }
  const late = new Promise<undefined>((done) => setTimeout(done, patience))
  const db = await Promise.race([settled(request), late])
  if (!db) return
  // Another build is here and wants this one's pieces gone.
  let closed = false
  db.onversionchange = () => {
    closed = true
    db.close()
  }
  for (const old of (await indexedDB.databases?.()) ?? [])
    if (old.name?.startsWith(`${shelf} `) && old.name !== name) indexedDB.deleteDatabase(old.name)
  return { db, closed: () => closed }
}

/** A shelf of pieces. `version` must differ between builds that make different
 * pieces. An empty one keeps nothing. No failure of the store reaches the
 * caller: a piece that can't be read is made, and one that can't be kept is
 * made again next time. */
export function pieces(shelf: string, version: string) {
  const store = version ? open(shelf, version).catch(() => undefined) : Promise.resolve(undefined)
  let touched: Entry[] = [],
    added = Infinity,
    timer: ReturnType<typeof setTimeout> | undefined
  /** Written together and later, so that reading never waits for it. */
  function note(name: string, size: number) {
    touched.push({ name, used: Date.now(), size })
    timer ??= setTimeout(() => void write().catch(() => {}), 2000)
  }
  async function write() {
    timer = undefined
    const s = await store,
      mine = touched
    touched = []
    if (!s || s.closed()) return
    const t = s.db.transaction(['entries', 'pieces'], 'readwrite', { durability: 'relaxed' })
    const entries = t.objectStore('entries')
    for (const e of mine) {
      entries.put(e)
      added += e.size
    }
    // Counting all of them takes a while, so only now and then.
    if (added < room / 10) return
    added = 0
    const quota = (await navigator.storage?.estimate?.().catch(() => undefined))?.quota ?? Infinity
    const count = s.db.transaction(['entries', 'pieces'], 'readwrite', { durability: 'relaxed' })
    for (const name of surplus(
      await settled(count.objectStore('entries').getAll()),
      Math.min(room, quota / 4),
    )) {
      count.objectStore('entries').delete(name)
      count.objectStore('pieces').delete(name)
    }
  }
  return {
    async take<T>(name: string): Promise<T | undefined> {
      try {
        const s = await store
        if (!s || s.closed()) return
        const piece = await settled(s.db.transaction('pieces').objectStore('pieces').get(name))
        if (piece !== undefined) note(name, weigh(piece))
        return piece
      } catch {}
    },
    /** Copies the piece before it returns, so its arrays may be sent away
     * right after. */
    async keep(name: string, piece: unknown) {
      const s = await store
      try {
        if (!s || s.closed()) return
        s.db
          .transaction('pieces', 'readwrite', { durability: 'relaxed' })
          .objectStore('pieces')
          .put(piece, name)
        note(name, weigh(piece))
      } catch {}
    },
  }
}
