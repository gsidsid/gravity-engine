import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { terminal } from '../terminal'
import { apron } from './apron'
import { courier } from './courier'
import { fascia } from './quay'
import { tractor } from './tractor'
import { gate, service } from './transfer'

const equipment = {
  apron,
  gallery: fascia,
  'gate house': gate,
  'service head': service,
  'orbital courier': courier,
  'baggage tractor': tractor,
}
export type Role = 0 | 1 | 2 | keyof typeof equipment

// The apron replaces its base at close range. All other drawings add
// their detailed fittings to that same base in the same vertex order.
export function quayModel(g: Works, theme: PortTheme, role: Role, near: boolean) {
  if (typeof role === 'number') {
    terminal(g, theme, role, false)
    if (near) terminal(g, theme, role, true)
  } else {
    const draw = equipment[role]
    if (near && role !== 'apron') draw(g, theme, false)
    draw(g, theme, near)
  }
}
