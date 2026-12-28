import { bakeSlices } from './occlusion'
import { collect, order, type Ticket } from './bakery'
import type { Shell } from './geometry'

/** Coordinates from which a bake is worth a frame of waiting. */
const large = 9000
const baking = new WeakMap<Shell, Ticket>()

/** A fixed drawing can arrive with its exact sky channel already baked.
 * Only for plain shells. collect() writes alpha, then the colour buffer
 * rounds it to Float32 before prepareWorks uses it for lighting. */
export function supplySky(shell: Shell, sky?: Float32Array) {
  if (sky && sky.length === shell.pos.length / 3 && !baking.has(shell))
    baking.set(shell, { done: { sky, light: undefined } })
}

/** Start baking on another thread, once every vertex is in place. */
export function bakeShell(shell: Shell, hardware = false) {
  if (baking.has(shell)) return
  const { pos, norm, tint } = shell.content()
  const ticket = order(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  if (ticket) baking.set(shell, ticket)
}

/** Whether the mesh of this shell can be made without waiting for its bake. */
export function shellBaked(shell: Shell) {
  const ticket = baking.get(shell)
  return !ticket || !!ticket.done || !!ticket.failed
}

/** Bake in the shell's original coordinates. Callers can finish the metric
 * positions and other drawing attributes before any mesh is visible. */
export function* shellBuffers(shell: Shell, hardware = false, position?: Float32Array) {
  const data = shell.content()
  const { pos, norm, tint, finish, uv } = data
  if (pos.length > large) bakeShell(shell, hardware)
  const ticket = baking.get(shell)
  const baked = ticket && (yield* collect(ticket, tint))
  baking.delete(shell)
  const light = baked
    ? baked.light
    : yield* bakeSlices(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  return {
    position: position ?? new Float32Array(pos),
    normal: new Float32Array(norm),
    color: new Float32Array(tint),
    uv: new Float32Array(uv),
    uv2: new Float32Array(finish),
    plate: hardware ? new Float32Array(data.plate) : undefined,
    indices: shell.idx,
    light,
  }
}
