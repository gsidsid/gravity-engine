import { install, type House } from '../../commons/district'
import { room, terraces } from './berths'
import { living } from './living'
import { industry } from './industry'
import { civic } from './public'
import { tenants } from './tenancy'
import { flooring } from './flooring'
export { tenants } from './tenancy'

export function setback(b: House) {
  const { d } = b
  const uses = tenants(b)
  if (!uses) return
  const lots = terraces(b)
  for (let i = 0; i < Math.min(lots.length, uses.length); i++) {
    const { x, z, c, s, a, r } = lots[i]
    const code = uses[i]
    const fit = code < 10 ? living : code < 20 ? industry : civic
    install(d, x, z, c, s, () => {
      const start = d.t.idx.length
      const site = { b, d, a, r, width: 2 * a, depth: 2 * r, h: room, use: code % 10 }
      fit(site)
      flooring(site, code, start)
    }, b.hi)
  }
}
