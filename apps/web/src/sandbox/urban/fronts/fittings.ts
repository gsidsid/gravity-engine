import { Z } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import type { Stall } from './plans'
import { type Site, sides, warm, mint, rubber } from './site'
import { stand, type Stand } from '../../citykit/fitout/merchStand'
import { boxOffice, serviceReadout } from '../../citykit/fitout/boxOffice'
import { pantry, nursery } from '../../citykit/fitout/merchPantry'
import { textiles, folios, serviceDesk } from '../../citykit/fitout/merchSoft'
import { workshop } from '../../citykit/fitout/merchTrade'
import { openRoom } from '../../citykit/fitout/refectoryKit'
import { counter } from '../../citykit/fitout/refectoryCounter'

function wicket(b: Site, x: number, y: number, w: number, trade: Stall, q: Stand) {
  const { t, box } = b
  const clinic = trade === 'clinic'
  if (trade === 'ticket' && q.id === 4 && !q.hall) return boxOffice(q)
  serviceDesk(q, trade, y)
  if (clinic) {
    let a = x - 1.182,
      last = 2.212
    for (const [dx, on] of [
      [-0.549, 0],
      [-0.314, 0.287],
      [-0.082, -0.289],
      [0.181, 0.317],
      [0.364, 0],
      [1.182, 0],
    ]) {
      t.face(
        [
          [a, last - 0.041, -1.122],
          [a, last + 0.041, -1.122],
          [x + dx, 2.253 + on, -1.122],
          [x + dx, 2.171 + on, -1.122],
        ],
        mint,
        Z,
      )
      a = x + dx
      last = 2.212 + on
    }
  } else {
    if (trade === 'ticket' && (q.id === 5 || q.id === 8) && !q.hall) serviceReadout(q, 2.259 - y)
    else legend(
      t,
      trade === 'ticket' ? label.identity : label.return,
      [x, 2.259, -1.124],
      Math.min(2.63, w * 0.429),
      0.531,
      0.349,
    )
    for (const a of sides) box(warm, x + a * w * 0.217, 2.261, -1.142, 0.071, 0.495, 0.069)
  }
}

export function display(b: Site, trade: Stall, x: number, w: number, y: number, name?: string) {
  const width = Math.min(9.33, w - 0.704)
  const q = stand(b, x, y, width)
  const tenant = name ?? (q.hall ? b.plan.hall : b.plan.street)[x > 0 ? 0 : 1][0]
  if (trade === 'kitchen' || trade === 'cafe') return openRoom(b, trade, x, w, tenant, pantry)
  if (trade === 'parts' || trade === 'repair') return openRoom(b, trade, x, w, tenant, workshop)
  if (trade === 'counter') return openRoom(b, trade, x, w, tenant, counter)
  if (trade === 'garden') nursery(q)
  else if (trade === 'tailor') textiles(q)
  else if (trade === 'reader') folios(q)
  else wicket(b, x, y, width, trade, q)
  b.box(rubber, x, y - 0.09, -0.556, w - 0.213, 0.168, 1.267)
}
