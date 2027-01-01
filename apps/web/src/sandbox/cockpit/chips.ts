import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Tick } from '../simulation/schema.ts'
import { glassContact, markLimit } from '../vessel/windscreen.ts'

/** Project the worker's bounded contact history and retain it across view
 * changes and saves. Empty, repaired and detached panes clear immediately. */
export function glassChips(pane: ShaderMaterial) {
  const hits = new Array<number>(4 * markLimit).fill(0)
  let count = 0
  pane.setFloat('chipCount', 0).setArray4('chips', hits)
  return (sample?: Pick<Tick, 'setup' | 'hardware'>) => {
    const h = sample?.hardware
    let n = 0, changed = false
    if (h?.marks) for (const hit of h.marks) {
      if (h.parts?.[hit.part]?.away) continue
      const chip = glassContact(hit, sample?.setup.hull)
      if (!chip) continue
      const i = n * 4
      if (hits[i] !== chip.x || hits[i+1] !== chip.y || hits[i+2] !== chip.pane || hits[i+3] !== chip.size) {
        hits[i] = chip.x
        hits[i+1] = chip.y
        hits[i+2] = chip.pane
        hits[i+3] = chip.size
        changed = true
      }
      if (++n === markLimit) break
    }
    if (changed) pane.setArray4('chips', hits)
    if (count !== n) pane.setFloat('chipCount', n)
    count = n
  }
}
