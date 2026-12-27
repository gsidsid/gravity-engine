import { dockyard } from './dockyard'
import { habitat } from './habitat'
import { batches, type Parts } from './palette'

function assemble(author: (parts: Parts) => void) {
  const parts = batches()
  author(parts)
  return parts.hull.solid()
}

export function buildHulls() {
  return { dock: assemble(dockyard), wheel: assemble(habitat) }
}
export type Hulls = ReturnType<typeof buildHulls>
