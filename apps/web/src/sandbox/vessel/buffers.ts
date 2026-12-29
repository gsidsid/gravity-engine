import { bakeSlices } from './occlusion'
import { collect, order, type Ticket } from './bakery'
import type { Shell } from './geometry'

// All shells store sky visibility in the alpha of their paint. Only the
// cabin and fleet use directional bounce. The hull instead needs seams.
export type ShellDetail = 'plain' | 'plates' | 'bounce'

/** Coordinates from which a bake is worth a frame of waiting. */
const large = 9000
const baking = new WeakMap<Shell, Ticket>()

/** Start baking on another thread, once every vertex is in place. */
export function bakeShell(shell: Shell, detail: ShellDetail = 'plain') {
  if (baking.has(shell)) return
  const { pos, norm, tint } = shell.content()
  const ticket = order(pos, shell.idx, norm, tint, 30, detail === 'bounce' ? 'srgb' : undefined)
  if (ticket) baking.set(shell, ticket)
}

/** Whether the mesh of this shell can be made without waiting for its bake. */
export function shellBaked(shell: Shell) {
  const ticket = baking.get(shell)
  return !ticket || !!ticket.done || !!ticket.failed
}

/** Bake in the shell's original coordinates. Callers can finish the metric
 * positions and other drawing attributes before any mesh is visible. */
export function* shellBuffers(shell: Shell, detail: ShellDetail = 'plain', position?: Float32Array) {
  const data = shell.content()
  const { pos, norm, tint, finish, uv } = data
  if (pos.length > large) bakeShell(shell, detail)
  const ticket = baking.get(shell)
  const baked = ticket && (yield* collect(ticket, tint))
  baking.delete(shell)
  const light = baked
    ? baked.light
    : yield* bakeSlices(pos, shell.idx, norm, tint, 30, detail === 'bounce' ? 'srgb' : undefined)
  return {
    position: position ?? new Float32Array(pos),
    normal: new Float32Array(norm),
    color: new Float32Array(tint),
    uv: new Float32Array(uv),
    uv2: new Float32Array(finish),
    plate: detail === 'plates' ? new Float32Array(data.plate) : undefined,
    indices: shell.idx,
    light,
  }
}
