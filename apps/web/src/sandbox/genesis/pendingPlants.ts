import type { Node } from '@babylonjs/core/node.js'

// A survey can be dropped at any yield without resuming its generator.
// Track only allocations made here. The previous stand still owns any
// borrowed atlases and the live terrain still owns the height ledger.
export function pendingPlants(...owners: Node[]) {
  type Resource = { dispose(): void }
  const pending: Resource[] = []
  let cancelled = false
  function cancel() {
    if (cancelled) return
    cancelled = true
    for (let i = pending.length - 1; i >= 0; i--) pending[i].dispose()
    pending.length = 0
  }
  const hooks = owners.map(node => node.onDisposeObservable.addOnce(cancel))
  return {
    hold(...items: (Resource | undefined)[]) {
      for (const item of items) if (item) pending.push(item)
    },
    /** The finished survey now has its ordinary disposal path. */
    adopt() {
      for (const hook of hooks) hook.remove()
      hooks.length = pending.length = 0
      return !cancelled
    },
  }
}
