import { metal } from '../../../port/metalwork'
import { tau, type V } from '../../../vessel/geometry'
import { mix, sheet } from '../motor/die'
import type { Jig } from './rimTool'

const recess = metal.elastic(0x090b0c)
const rubber = metal.elastic(0x151717)
const black = metal.elastic(0x0e1012)
const carbon = metal.elastic(0x1c1f20)
const scrub = metal.elastic(0x333331)
const chalk = metal.elastic(0x3e4343)
const grit = metal.elastic(0x44392e)

// Shoulder evacuators. The valley displaces the centre of a contact
// rib, not the rolling land. Subdivide the two neighbouring ring chords
// so the sipes remain closed and the tread has no detached rubber tiles.
function shoulder(q: Jig, crown: number) {
  const { b, at, count, s, r } = q
  const pitch = tau / count
  const snow = b.theme === 'ice', salt = snow ? chalk : b.theme === 'badlands' ? grit : scrub
  const first = snow ? .135 : .094, last = snow ? .367 : .258
  const out = (k: number): V => [s * .62, Math.cos(k), s * Math.sin(k)]
  for (let i = 0; i < count; i++) {
    const a = i * pitch, c = (i + 1) * pitch
    const l = at(crown, r, a), h = at(crown, r, c)
    const p = at(.109, .314, a), v = at(.109, .314, c)
    const slope = (f: number, cut: number) =>
      at(.094 - cut * .61, .336 - cut, a + (f + s * .174) * pitch)
    let x = l, y = slope(0, 0), z = p
    for (const step of [first, last, 1]) {
      const base = mix(l,h,step), edge = mix(p,v,step)
      const ridge = slope(step, step === first ? snow ? .0091 : .0067 : 0)
      const n = out(a + step * pitch)
      const wear = (i + (s > 0 ? 7 : 2) + (q.z < 0 ? 5 : 0)) % 19
      const m = step === first ? recess : step === last ? black : wear === 7 ? salt : carbon
      sheet(b, m, x, base, ridge, y, n)
      sheet(b, step === 1 && wear === 8 ? scrub : m, y, ridge, edge, z, n)
      x = base
      y = ridge
      z = edge
    }
  }
}

// Three groups of raised mould witnesses. Their bases enter the smooth
// sidewall and the two sloping flanks meet at a narrow polished crease.
// The longer first tooth marks the position of a wear indicator.
function witnesses(q: Jig) {
  const { t, at, s } = q
  for (let i = 0; i < 3; i++) {
    const start = tau * i / 3 + (q.z < 0 ? .229 : .096)
    for (let j = 0; j < (i === 1 ? 3 : 5); j++) {
      const a = start + j * .044
      const low = j ? .283 : .278, high = j === 1 ? .292 : .2975
      const m = j ? carbon : scrub
      const foot = at(.115,low,a)
      const lock = at(.115,high,a+.022)
      const peak = at(.119,high-.004,a+.017)
      const wide = j ? .009 : .018
      for (const k of [-1,1]) {
        const p = at(.115,low+.002,a+k*wide)
        t.face([p,foot,peak],m,[s,0,0])
        t.face([p,lock,peak],m,[s,0,0])
      }
    }
  }
}

export function tyre(q: Jig) {
  const { b, r, turn, fine, mid } = q
  const crown = b.theme === 'ice' ? .061 : q.z < 0 ? .073 : .069
  if (!mid) {
    turn(rubber,[[-.107,0],[-.107,.286],[-.069,r],[crown,r],[.115,.286]])
    turn(black,[[.115,.286],[.107,.252]])
    return
  }
  turn(black,[[-.085,.224],[-.11,.28],[-.082,.332],[-.067,r]])
  if (!fine) {
    turn(carbon,[[-.067,r],[crown,r],[.103,.324],[.115,.305]])
    turn(rubber,[[.115,.305],[.117,.28],[.107,.252]])
    return
  }
  // The two collector grooves cut below both running lands. Salt and
  // grit only reach exposed shoulders. Leave the troughs carbon black.
  turn(carbon,[[-.067,r],[-.036,r]])
  turn(recess,[[-.036,r],[-.033,.335],[-.025,.335],[-.022,r]])
  turn(rubber,[[-.022,r],[.023,r]])
  turn(recess,[[.023,r],[.026,.336],[.034,.336],[.037,r]])
  turn(carbon,[[.037,r],[crown,r]])
  shoulder(q,crown)
  turn(rubber,[[.109,.314],[.115,.307],[.117,.3]])
  turn(black,[[.117,.3],[.116,.299],[.116,.276]])
  turn(carbon,[[.116,.276],[.118,.273],[.117,.268]])
  turn(recess,[[.117,.268],[.108,.26],[.107,.252]])
  witnesses(q)
}
