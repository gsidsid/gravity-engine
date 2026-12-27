import type { Yard } from './framing'
import { filters } from '../../../citykit/transfer/filters'

export function gardens(d: Yard, w: number) {
  filters(d.g, d.theme, d.lod, w)
}
