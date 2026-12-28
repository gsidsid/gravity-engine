import type { LandData } from './field.ts'
import type { Patch } from './scatter.ts'

/** A whole 384 m stand belongs to exactly one survey. A new survey can
 * replace the lighting and ground under it without reseeding its roots. */
type Site = {
  east: number; south: number; span: number; eyeX: number; eyeZ: number
  /** Frame numbers in this scene, independent of worker and survey clocks. */
  sampled?: number; shown?: number
}
export type Window = Site & { x: number; z: number; frame?: number }
export type Standing = { window: Window; patches: readonly Patch[] }
const sites = new WeakMap<readonly Patch[], Site>()

/** Remember the trustworthy interior of this seat, never a chain of old
 * stands. Exclude the last plot, its possible outlying seedlings and slope
 * samples. A stand outside the new seat is eligible for just this crossing. */
export function established(patches: readonly Patch[], data: LandData, from?: Window) {
  const { seat } = data
  if (!seat?.cover) return
  const [east, south] = data.at ?? [0, 0]
  const span = seat.step * (Math.round(Math.sqrt(seat.heights.length)) - 1) / 2 - 192 - 64
  const site: Site = { east, south, span, eyeX: from?.x ?? east, eyeZ: from?.z ?? south, sampled: from?.frame }
  sites.set(patches, site)
  return site
}

/** The earlier chart may extend along the visible horizon beyond the new
 * survey's edge. Keep a margin past the 3860 m final crown for a moving
 * camera while the planting workers finish. No history follows a jump. */
export function retained(w: Window, east: number, south: number) {
  return Math.abs(east - w.east) <= w.span && Math.abs(south - w.south) <= w.span &&
    (east - w.x) ** 2 + (south - w.z) ** 2 <= 4730 ** 2
}

export function standing(previous: readonly Patch[] | undefined, x: number, z: number, frame?: number): Standing | undefined {
  if (!previous) return
  const site = sites.get(previous)
  if (!site || !Number.isFinite(x + z)) return
  const window = { ...site, x, z, frame }
  // Carry visible roots even at a partially surveyed edge. Unlike complete
  // stands these never suppress planting the uncovered side of their cell.
  const rim = { ...window, span: window.span + 512 }
  const patches = previous.filter((p) => retained(rim, p.x, p.z))
  return { window, patches }
}

export const settling = 32
export type Ranks = { added?: number; advancing?: { start: number; left: number }[] }

/** Each rank interval has one clock. Only the few intervals interrupted
 * by another handoff survive, for at most 32 frames. */
function passing(p: Ranks, w: Window) {
  const { frame, shown, sampled } = w
  if (frame === undefined) return
  const next: Ranks['advancing'] = []
  if (p.advancing && sampled !== undefined)
    for (const { start, left } of p.advancing)
      if (left > frame - sampled) next.push({ start, left: left - (frame - sampled) })
  if (p.added !== undefined && shown !== undefined && frame - shown < settling)
    next.push({ start: p.added, left: settling - (frame - shown) })
  if (next.length) return next
}

/** One integer tag above the closed [0,1] exposure interval. Tag 1 uses
 * the new stand's reveal clock, higher tags name an interrupted interval. */
export function rankTag(p: Ranks, i: number) {
  if (p.added !== undefined && i >= p.added) return 1
  if (p.advancing) for (let k = p.advancing.length - 1; k >= 0; k--) {
    const a = p.advancing[k]
    if (i >= a.start) return 1 + a.left
  }
  return 0
}

export function resolved(p: Ranks & { trees: Float32Array }, i: number, arrival: number, elapsed: number) {
  const tag = rankTag(p, i)
  if (!tag) return true
  const age = tag === 1 ? arrival : 1 + (elapsed - tag + 1) / settling
  return age >= .65 * p.trees[8 * i + 6] + .35
}

/** The old stand is still being drawn. Copy each record only once across
 * all lanes, in bounded slices, and transfer the copies to their new owner. */
export function* portion(source: Standing, lane: number, lanes: number, transfer: ArrayBuffer[]) {
  const patches: Patch[] = []
  const start = Math.floor(lane * source.patches.length / lanes)
  const end = Math.floor((lane + 1) * source.patches.length / lanes)
  let copied = 0
  for (let i = start; i < end; i++) {
    const p = source.patches[i]
    const trees = p.trees.slice()
    transfer.push(trees.buffer)
    const next: Patch = { x: p.x, z: p.z, yMin: p.yMin, yMax: p.yMax, trees }
    const advancing = passing(p, source.window)
    if (advancing) next.advancing = advancing
    if (p.bank) {
      next.bank = p.bank.slice()
      transfer.push(next.bank.buffer as ArrayBuffer)
    }
    patches.push(next)
    copied += trees.byteLength
    if (copied >= 1024 * 1024) { copied = 0; yield }
  }
  return { window: source.window, patches }
}

/** Successive passes can approach the same bank from opposite directions.
 * Compare candidate roots to the exact pair of Float32 station coordinates
 * in this stand. Allocate only one stand's index at a time. Preserve old
 * addresses, then append previously unresolved ranks in survey order. */
export function* fill(chunks: Patch[]) {
  const first = chunks[0], old = first.trees
  const ids = new Uint32Array(old.buffer, old.byteOffset, old.length)
  const table = new Uint32Array(1 << Math.ceil(Math.log2(old.length / 4)))
  const mask = table.length - 1
  const key = (x: number, z: number) => (Math.imul(x, 0x51d7348d) ^ Math.imul(z, 0x9e3779b1)) & mask
  for (let i = 0; i < ids.length; i += 8) {
    let k = key(ids[i], ids[i + 2])
    while (table[k]) k = (k + 1) & mask
    table[k] = i + 1
    if (i % 65536 === 65528) yield
  }
  let at = old.length, yMin = first.yMin, yMax = first.yMax
  for (let i = 1; i < chunks.length; i++) {
    const p = chunks[i], t = p.trees
    const next = new Uint32Array(t.buffer, t.byteOffset, t.length)
    let used = 0
    for (let j = 0; j < t.length; j += 8) {
      if (j % 65536 === 65528) yield
      const x = next[j], z = next[j + 2]
      let k = key(x, z)
      while (table[k] && (ids[table[k] - 1] !== x || ids[table[k] + 1] !== z)) k = (k + 1) & mask
      if (table[k]) continue
      yMin = Math.min(yMin, t[j + 1])
      yMax = Math.max(yMax, t[j + 1] + t[j + 3])
      if (j !== used) for (let c = 0; c < 8; c++) t[used + c] = t[j + c]
      if (p.bank) p.bank[used / 8] = p.bank[j / 8]
      used += 8
    }
    at += used
    p.trees = t.subarray(0, used)
    if (p.bank) p.bank = p.bank.subarray(0, used / 8)
  }
  if (at === old.length) return first
  return { ...join(chunks, at), yMin, yMax, added: old.length / 8 }
}

export function join(chunks: Patch[], length: number) {
  const result: Patch = { ...chunks[0], trees: new Float32Array(length) }
  if (chunks.some(p => p.bank)) result.bank = new Uint8Array(length / 8)
  let at = 0
  for (const p of chunks) {
    result.trees.set(p.trees, at)
    if (p.bank) result.bank!.set(p.bank, at / 8)
    at += p.trees.length
    result.yMin = Math.min(result.yMin, p.yMin)
    result.yMax = Math.max(result.yMax, p.yMax)
  }
  return result
}
