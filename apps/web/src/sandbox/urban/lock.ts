import { landmark } from './lock/programmes'
import { cradles } from './lock/cradles'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { Bank, survey } from './lock/survey'
import { floor } from './lock/floor'
import { guideway, retainingWall } from './lock/ring'
import { plot } from './lock/plan'
import { neighbourhood } from './lock/terraces'

/** Local zero is the high city. The near drawing is additive. */
export function lock(g: Works, theme: PortTheme, id: number, detail: boolean): void {
  const site = survey(g, theme, id, detail)
  const banks = [0, 1, 2, 3].map((i) => new Bank(site, i))
  floor(site)
  retainingWall(banks)
  guideway(banks)
  for (const b of banks) {
    cradles(b, banks[(b.index + 1) % 4])
    landmark(b)
    for (let i = 0; i < b.count; i++) neighbourhood(b, plot(b, i))
  }
}
