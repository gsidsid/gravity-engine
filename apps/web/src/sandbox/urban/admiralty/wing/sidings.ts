import { type Station } from '../../../citykit/freightwing/station'
import { induction, container, train } from '../../../citykit/freightwing/tracks'
import { lift } from '../../../citykit/freightwing/lift'
import { plate, rect, rail } from '../../../citykit/transfer/folds'

function stack(d: Station, x: number, z: number, mark: number, count: number) {
  const { top, dark, steel, mid } = d
  plate(top, rect(x - 10.244, x + 10.244, -z - 4.292, -z + 4.292, mid ? 0.657 : 0), 0, 0.898, dark, steel)
  for (let i = 0; i < count; i++)
    container(d, x, z, 0.794 + 7.192 * i, mark + i)
  if (!mid) return
  for (const u of [x - 8.346, x + 8.346])
    rail(top, [[u, -z - 4.161], [u, -z - 3.154]], 0.474, 0.743, 1.562, d.stripe, steel)
}

export function sidings(d: Station) {
  // Keep both tracks and the wheelways open. The outer rack is clear
  // of the transfer throat, which runs into the central terminal.
  for (const z of [111, 146]) induction(d, z)
  lift(d, true)
  lift(d, false)
  train(d, -54.617, 111, 1)
  train(d, 145.231, 146, -1)
  stack(d, -238.216, 126.383, 3, 2)
  stack(d, -216.724, 126.383, 0, 1)
  stack(d, -72.672, 129.31, 1, d.ice ? 1 : 2)
  stack(d, 32.394, 128.382, 2, 1)
  stack(d, 210.417, 127.472, 1, d.ice ? 2 : 1)
  stack(d, 231.902, 127.472, 3, 3)
  stack(d, 253.393, 127.472, 1, 2)
}
