import { type V, Y, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import type { Block } from './frame'
import { rebate, louvers, panel } from './rebates'

// The narrow fold at the top of a plant house includes one line of
// extraction or daylight and a solid bay over the drive. The bay is
// always outside the actual opening, even on a short tapered shed.
export function headlight(b: Block, a: V[], c: V[], bay: number) {
  const { site, work, crown, garden, publicHall } = b
  const { g, p, fine, ice, copper, eaves, rock, cheek, chalk, accent, paper } = site
  const t = g.g
  const width = Math.hypot(...sub(a[2], c[2])),
    depth = Math.hypot(...sub(a[2], a[3]))
  const q: [V, V, V, V] = [a[2], c[2], c[3], a[3]]
  const raised = crown || (width > 12.722 && depth > 2.21)
  if (width < 5.724 || depth < 1.74 || !raised) {
    if (fine) g.sheet(tile.rib, work ? 0x777e7a : 0xb9b7ad, q, Y)
    else t.face(q, work ? p.frame : rock, Y)
    return
  }
  const drive = (bay + site.index) % 2 === 0
  const shed = work || b.shaft || (copper && !garden)
  const dark = work ? p.frame : rock
  const l = drive ? 0.167 : 0.063,
    r = drive ? 0.943 : 0.817
  const cut = Math.min(0.592, depth * 0.138)
  const at = rebate(
    t,
    q,
    [dark, drive ? cheek : accent, ice ? chalk : rock, drive ? accent : cheek],
    eaves,
    cut,
    l,
    r,
    0.143,
    0.866,
  )
  if (shed) {
    t.face(panel(at, 0, 1, 0, 1, cut), eaves, Y)
    // Inclined louvres stand within the cowl, leaving a free gap on the
    // discharge side. The transverse angle bars tie into both end returns.
    const n = fine ? Math.min(11, Math.ceil(depth / 0.456)) : 3
    for (let j = 0; j < n; j++)
      t.face(
        panel(at, 0, 1, (j + 0.074) / n, (j + 0.698) / n, cut * 0.162, cut * 0.695),
        j === 0 ? p.rib : cheek,
        Y,
      )
    if (fine)
      for (const u of [0.129, 0.851])
        t.beam(p.rib, at(u, -0.021, 0.122), at(u, 1.021, 0.122), 0.124, 0.15)
  } else {
    louvers(t, at, cut, garden && depth > 2.8 ? 2 : 1, ice, p.glass, ice ? chalk : cheek)
    const n = fine ? Math.min(9, Math.ceil(width / 3.98)) : 2
    for (let j = 1; j < n; j++) {
      const u = j / n
      t.face(panel(at, u - 0.104 / width, u + 0.104 / width, 0, 1, 0.052), p.rib, Y)
      if (fine) t.beam(p.frame, at(u, 0, 0.146), at(u, 1, 0.146), 0.225, 0.142)
    }
  }
  if (!fine) return
  const runs = Math.max(1, Math.min(5, Math.floor(width / 5.17)))
  const pipe = metal.turned(copper ? 0xa48052 : 0x92a09a)
  t.pipe(pipe, at(-0.023, 0.109, cut * 0.226), at(1.027, 0.109, cut * 0.226), 0.039, 6)
  for (let j = 0; j < runs; j++) {
    const u = (j + 0.5) / runs
    t.beam(eaves, at(u, 0.066, 0.076), at(u, 0.299, 0.076), 0.081, 0.115)
    if (garden || publicHall) {
      const v = cut * 0.227
      t.beam(eaves, at(u, 0.851, v), at(u, 1.008, v), 0.088, 0.417)
      t.beam(
        paper,
        at(u - 0.391 / width, 0.844, v - 0.037),
        at(u + 0.391 / width, 0.844, v - 0.037),
        0.039,
        0.129,
      )
    }
  }
}

// Break the inclined screen into a top rain hood, a ribbon and a tray.
// No duplicate panel behind the light. All three follow the same slope.
export function leeward(b: Block, a: V[], c: V[], front: V) {
  const { site, garden, work, crown } = b
  const { p, ice, copper, g, fine } = site
  const t = g.g
  const glass = garden || ice || b.publicHall || b.housing
  if (!(crown || fine || garden)) {
    t.face([a[3], a[4], c[4], c[3]], glass ? p.glass : site.cheek, front)
    return
  }
  const at = (u: number, s: number): V => {
    const point = (q: V[], i: number) => q[3][i] + s * (q[4][i] - q[3][i])
    const v = (i: number) => point(a, i) * (1 - u) + point(c, i) * u
    return [v(0), v(1), v(2)]
  }
  const l = glass ? 0.157 : 0.298,
    r = glass ? 0.876 : 0.72
  t.face([a[3], c[3], at(1, l), at(0, l)], ice ? site.chalk : work ? p.rib : site.accent, front)
  t.face([at(0, l), at(1, l), at(1, r), at(0, r)], glass ? p.glass : site.eaves, front)
  t.face([at(0, r), at(1, r), c[4], a[4]], copper ? site.cheek : p.flank, front)
  if (!fine) return
  const pull = (u: number, s: number): V => {
    const q = at(u, s)
    return [q[0] + front[0] * 0.044, q[1], q[2] + front[2] * 0.044]
  }
  t.beam(p.rib, pull(0.017, l), pull(0.983, l), 0.104, 0.131)
  if (garden || b.publicHall) t.beam(site.paper, pull(0.066, r), pull(0.837, r), 0.067, 0.094)
  else if (!glass)
    for (const s of [0.431, 0.574]) t.beam(site.cheek, pull(0.036, s), pull(0.954, s), 0.104, 0.102)
}
