import type { V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Yard, ink, zinc, rib, sides } from '../works'
import { banks } from './flood'

// Retrofit the inward cheek of each approach head and the outside of
// the two canopy eaves. Stays in the existing clearance volumes, even
// with the forward visor. +r is out of the casting, toward the landing.
export function crosslights(d: Yard) {
  const { g, t, mid, fine, lip, hull, service } = d
  const lens = metal.optic(d.ice ? 0xffebca : d.dry ? 0xeafaff : 0xe1f6ff)
  for (const s of sides) {
    const eave = s < 0 ? banks.west : banks.east
    for (const bank of [banks.rear, banks.lead, eave]) {
      const [x, y, z] = bank
      const outer = bank === eave
      const axis = outer ? s : -s
      const front: V = [axis, 0, 0]
      const P = (a: number, b: number, r: number): V => [s * x + axis * r, y + b, z + a]
      const frame = (w: number, h: number, k: number, r: number) => [
        P(k - w, -h, r), P(w - k, -h, r), P(w, k - h, r), P(w, h - k, r),
        P(w - k, h, r), P(k - w, h, r), P(-w, h - k, r), P(-w, k - h, r),
      ]
      const rear = frame(3.079, .888, .307, outer ? -1.414 : -.823)
      const rim = frame(2.872, .706, .242, -.054)
      const mouth = frame(2.601, .531, .144, -.054)
      const stop = frame(2.573, .498, .131, -.167)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        const outward: V = [0, rim[i][1] + rim[j][1] - 2 * y, rim[i][2] + rim[j][2] - 2 * z]
        d.quad(i === 4 ? hull : service, rear[i], rear[j], rim[j], rim[i], outward)
        if (!mid) continue
        d.quad(lip, rim[i], rim[j], mouth[j], mouth[i], front)
        d.quad(rib, mouth[i], mouth[j], stop[j], stop[i], front)
      }
      if (!mid) t.face(rim, lens, front)
      else {
        t.face(stop, ink, front)
        // Three replaceable optics recessed behind a hood. Canted lens
        // faces tip downwards. The light cannot shine over the brow.
        for (let j = -1; j <= 1; j++) {
          const a = j * 1.694
          const optic = (u: number, v: number) => P(a + u, v, .163 * v)
          d.quad(lens, optic(-.773, -.403), optic(.773, -.403),
            optic(.773, .403), optic(-.773, .403), front)
          for (const q of sides) {
            t.box(rib, P(a + q * .793, 0, -.043), [.248, .877, .047])
            if (fine) {
              t.box(zinc, P(a, q * .418, -.042 + q * .068), [.125, .034, 1.574])
              t.pipe(lip, P(a + q * .636, .62, -.062), P(a + q * .636, .62, -.019), .048, 8)
            }
          }
          if (fine) {
            for (let k = -2; k <= 2; k++)
              t.box(ink, P(a + .287 * k, 0, .023), [.137, .81, .025])
            t.box(rib, P(a, -.031, .041), [.124, .04, 1.569])
          }
        }
        t.box(lip, P(0, .597, .031), [.257, .101, 5.329], fine ? .022 : 0)
        if (fine) {
          for (let j = -3; j <= 3; j++)
            t.box(rib, P(j * .76, .805, -.353), [.516, .169, .109])
        }
      }
      g.lamp(P(0, 0, .106), lens[0], outer ? 3.36 : 4.76)
    }
  }
}
