import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import type { V, Shell, Coating } from '../../vessel/geometry'

type Face = Pick<Shell, 'face'>
type Bed = (x: number, y: number, height: number) => V
const patina: Record<PortTheme, [Coating, Coating, Coating, Coating]> = {
  // Bottom deposit, dried film, exposed primer and rubbed metal.
  alpine: [metal.grit(0x534d3c), metal.grit(0x615c4a), metal.enamel(0x78533b), metal.satin(0x969183)],
  ice: [metal.grit(0x7a8c94), metal.grit(0x8f9c9e), metal.enamel(0x8b979b), metal.satin(0xbfcbc7)],
  badlands: [metal.grit(0x50392f), metal.grit(0x754c38), metal.enamel(0x93573a), metal.satin(0xa79579)],
}

/** Trace damage along the actual joint. The four cross sections follow
 * peeled paint on the lip, a gouge, or a short run of oxide below it.
 * Every strip returns into its own host at both ends. No separate decal
 * material, additional texture or detached card on the front of the box. */
export function abrasion(t: Face, at: Bed, normal: V, theme: PortTheme,
  x: number, y: number, length: number, fall: number, key: number, places: number) {
  const [soil, film, primer, steel] = patina[theme]
  let state = Math.imul(key ^ 0x6752, 0x61c88647)
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const dry = theme === 'badlands', cold = theme === 'ice'
  const step = length / places
  // Deliberately leave long intact runs between a few struck areas.
  const chance = dry ? .53 : cold ? .13 : .324
  const drift = random() < .5 ? 1 : -1
  let struck = false
  for (let i = 0; i < places; i++) {
    struck = random() < (struck ? chance + .149 : chance)
    if (!struck) continue
    const pos = x + step * (i + .31 + .38*random() - places*.5)
    const line = y - .011*random()
    const span = Math.min(.085, step * (.133 + .431*random()))
    const deep = Math.min(.014, fall * (.107 + .216*random()))
    const height = .00083 + .00073*random()
    const wet = random() < (cold ? .15 : dry ? .28 : .53)
    const run = wet ? fall * (.26 + .53*random()) : 0
    // A cross section is horizontal for a drain mark and vertical
    // for a scrape. Work in metres so neither grows with the building.
    function row(u: number, v: number, w: number, h: number): [V, V] {
      const side = (a: number) => wet ?
        at(pos + span*(u + a*w), line - run*v, h) :
        at(pos + span*(v-.5), line + deep*(u+a*w), h)
      return [side(-1), side(1)]
    }
    const a = row(0, 0, wet ? .082 : .186, -.00016)
    const b = row(.032*drift, .091 + .142*random(), wet ? .12 : .377, height)
    const c = row(-.042*drift, wet ? .367 : .517 + .256*random(), wet ? .041 : .206, height*.798)
    const d = row(-.087*drift, 1, wet ? .034 : .071, -.00013)
    const link = (p: [V,V], q: [V,V], m: Coating) =>
      t.face([p[0], p[1], q[1], q[0]], m, normal)
    link(a, b, dry ? primer : steel)
    link(b, c, wet ? soil : random() < .52 ? steel : primer)
    link(c, d, wet ? film : dry ? primer : steel)
  }
}
