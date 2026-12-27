import type { LandData } from './field.ts'
import type { Patch } from './scatter.ts'

/** A whole 384 m stand belongs to exactly one survey. A new survey can
 * replace the lighting and ground under it without reseeding its roots. */
export type Window = { east: number; south: number; span: number; x: number; z: number }
export type Standing = { window: Window; patches: readonly Patch[] }
const sites = new WeakMap<readonly Patch[], { east: number; south: number; span: number }>()

/** Remember the trustworthy interior of this seat, never a chain of old
 * stands. Exclude the last plot, its possible outlying seedlings and slope
 * samples. A stand outside the new seat is eligible for just this crossing. */
export function established(patches: readonly Patch[], data: LandData) {
  const { seat } = data
  if (!seat?.cover) return
  const [east, south] = data.at ?? [0, 0]
  const span = seat.step * (Math.round(Math.sqrt(seat.heights.length)) - 1) / 2 - 192 - 64
  sites.set(patches, { east, south, span })
}

/** The earlier chart may extend along the visible horizon beyond the new
 * survey's edge. Keep a margin past the 3860 m final crown for a moving
 * camera while the planting workers finish. No history follows a jump. */
export function retained(w: Window, east: number, south: number) {
  return Math.abs(east - w.east) <= w.span && Math.abs(south - w.south) <= w.span &&
    (east - w.x) ** 2 + (south - w.z) ** 2 <= 4730 ** 2
}

export function standing(previous: readonly Patch[] | undefined, x: number, z: number): Standing | undefined {
  if (!previous) return
  const site = sites.get(previous)
  if (!site || !Number.isFinite(x + z)) return
  const window = { ...site, x, z }
  const patches = previous.filter((p) => retained(window, p.x, p.z))
  return { window, patches }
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
    patches.push({ ...p, trees })
    copied += trees.byteLength
    if (copied >= 1024 * 1024) { copied = 0; yield }
  }
  return { window: source.window, patches }
}
