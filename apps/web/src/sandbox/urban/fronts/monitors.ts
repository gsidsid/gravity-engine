// These drawings are in the plane of the fabricated roof, not in an
// elevation of the wall. A skylight should reflect the sky. The stock
// vertical office-window sheet would put desks on every pitched light.
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { sweep } from '../terminal/profiles'
import { type Site, nickel, bronze, rubber, paper, sides } from './site'

const cool = metal.glass(0x355d68)
const reed = metal.glass(0x38756b)
const bronzeFilm = metal.glass(0x715342)
const blue = metal.glass(0x294454)
const ceramic = metal.ceramic(0xd3c7a8)
const carbon = metal.satin(0x37464b)
const grey = metal.enamel(0x596973)

// Number the sections from the back of the shop, just like profiles
// in roof.ts. These are the roof architect's decisions about daylight,
// not a repeating frequency. The clinic keeps a narrow strip of light
// in the centre of a closed roof over the recovery room.
const treatment: Record<number, [glass: number[], baffles: number[]]> = {
  0: [[2, 3, 4], [3]],
  1: [[2], [2]],
  3: [[2, 4, 6], [1, 5]],
  5: [[2, 4, 6], [1, 7]],
  7: [[2, 3, 4], [2]],
  8: [[2], [2]],
  11: [[2, 4, 6], [3]],
}

// A group of lights occupies a single frame with flashings on four
// sides. The remaining parts of the slope are actual opaque surfaces,
// never a sheet of glass laid directly on a slab.
export function facet(b: Site, k: number, low: V, high: V, end: number) {
  const { id, g, t, p, ice, dry, mid, fine, ink } = b
  const a = low[0],
    span = end - a
  const z = low[2],
    y = low[1],
    dz = high[2] - z,
    dy = high[1] - y
  const length = Math.hypot(dz, dy)
  const at = (x: number, v: number, h = 0): V => [x, y + v * dy + h, z + v * dz]
  const sheet = (m: Coating, l: number, r: number, s: number, e: number, h = 0) => {
    t.face([at(l, s, h), at(r, s, h), at(r, e, h), at(l, e, h)], m, Y)
  }
  const [kind] = b.plan.cap
  const studio = kind === 'terrace',
    saw = kind === 'saw'
  const wet = kind === 'barn'
  const [glass, baffles] = treatment[id]
  const portrait = glass.includes(k)
  const hood = studio && k === 2
  const pane = ice
    ? cool
    : id === 0 || wet
      ? reed
      : id === 8 || id === 11
        ? blue
        : dry
          ? bronzeFilm
          : cool
  const paint = wet
    ? p.shell
    : saw
      ? id === 3
        ? p.flank
        : grey
      : studio
        ? k === 2
          ? ink
          : p.rib
        : ice
          ? p.rib
          : p.shell
  // In the skyline proxy the highlight and adjacent dark return are
  // still separated on the true roof fold. Keep the distant mesh small.
  if (!portrait) {
    if (!mid && saw && k === 3) {
      sheet(paint, a, end, 0, 0.212)
      sheet(carbon, a, end, 0.212, 0.492)
      sheet(ink, a, end, 0.492, 1)
    } else sheet(paint, a, end, 0, 1)
    if (!mid) return
  } else {
    const slot = id === 7 && k === 3
    const start = a + span * (slot ? 0.326 : hood ? 0.077 : saw ? 0.047 : id === 7 ? 0.119 : 0.069)
    const stop = end - span * (slot ? 0.468 : studio ? 0.166 : wet ? 0.057 : 0.084)
    const lip = Math.min(0.201, 0.284 / length)
    const head = 1 - lip
    if (!mid) {
      sheet(paint, a, start, 0, 1)
      sheet(pane, start, stop, 0, 1)
      sheet(id === 7 ? p.shell : ink, stop, end, 0, 1)
      return
    }
    sheet(paint, a, start, 0, 1)
    sheet(id === 7 ? p.shell : ink, stop, end, 0, 1)
    sheet(p.frame, start, stop, 0, lip)
    sheet(p.frame, start, stop, head, 1)
    // A sealed glazing cassette stands proud of the aluminium shoulder.
    const h = 0.147
    const rim = 0.14,
      count = fine ? Math.max(2, Math.floor((stop - start) / 2.55)) : Math.ceil((stop - start) / 9)
    const dist = (stop - start) / count
    const base = (l: number, r: number, q: number, w: number, m: Coating) => {
      t.face([at(l, q), at(r, q), at(r, w, h), at(l, w, h)], m, [0, 0, q < w ? -1 : 1])
    }
    base(start, stop, lip, lip + 0.014, bronze)
    base(start, stop, head, head - 0.014, nickel)
    for (const s of sides) {
      const x = s === -1 ? start : stop
      t.face([at(x, lip), at(x, lip + 0.014, h), at(x, head - 0.014, h), at(x, head)], p.frame, [
        s,
        0,
        0,
      ])
    }
    for (let i = 0; i < count; i++) {
      const l = start + i * dist,
        r = l + dist
      const m = i % 5 === 3 && id !== 8 ? (ice ? blue : cool) : pane
      sheet(m, l, r, lip + 0.014, head - 0.014, h)
      if (i === 0) continue
      t.beam(p.frame, at(l, lip, h), at(l, head, h), 0.118, rim)
    }
    // Long flat lights have structural purlins at the pane ends. Leave
    // the centre clear for the shutter actuator and its transverse foot.
    if (length > 7 && !dy) {
      for (const q of [0.34, 0.681]) {
        t.beam(p.rib, at(start, q, h + 0.039), at(stop, q, h + 0.039), 0.136, 0.156)
      }
    }
    for (const q of [lip, head])
      t.beam(
        q === lip ? p.rib : carbon,
        at(start - 0.039, q, h),
        at(stop + 0.039, q, h),
        0.141,
        0.176,
      )
  }

  // Folded external shutters, anchored to continuous rails. On the two
  // mill roofs the low pitch is a maintenance walk at each valley. The
  // bath vault uses a pair of long glare baffles over its southern arc.
  if (!baffles.includes(k)) return
  const l = a + span * (id === 8 ? 0.487 : wet ? 0.065 : 0.156)
  const r = end - span * (id === 1 ? 0.436 : id === 8 ? 0.205 : id === 11 ? 0.172 : 0.09)
  const industrial = saw || id === 8
  const shade = ice ? p.rib : industrial ? ink : dry ? ceramic : paper
  const feet = length > 5 ? [0.155, 0.522, 0.873] : [0.157, 0.842]
  const seat = portrait ? 0.237 : 0.096
  for (const v of feet) {
    t.beam(carbon, at(l - 0.111, v, seat), at(r + 0.111, v, seat), 0.225, 0.207)
    if (!fine) continue
    const runs = Math.max(3, Math.ceil((r - l) / 4))
    for (let j = 0; j <= runs; j++) {
      const x = l + ((r - l) * j) / runs
      t.beam(nickel, at(x, v, seat - 0.14), at(x, v, seat + 0.078), 0.203, 0.234)
    }
  }
  // Split the blade run at the motor. Both sides of the shaft terminate
  // inside the bearing cassette, offset from the centre of the crown.
  const n = Math.max(3, Math.floor((r - l) / (saw ? 3.6 : dry ? 0.953 : 1.428)))
  const u = (r - l) / n
  for (let i = 0; i < n; i++) {
    const x = l + u * i
    if (i === Math.floor(n * 0.62)) {
      t.beam(
        ink,
        at(x + u * 0.48, 0.116, seat + 0.124),
        at(x + u * 0.48, 0.889, seat + 0.124),
        0.213,
        Math.min(u * 0.718, 1.05),
      )
      if (fine)
        t.beam(
          b.light,
          at(x + u * 0.48, 0.241, seat + 0.242),
          at(x + u * 0.48, 0.396, seat + 0.242),
          0.047,
          0.186,
        )
      continue
    }
    const width = Math.min(u * (ice ? 0.911 : saw ? 0.726 : 0.702), saw ? 1.44 : 1.02)
    // The closed underside touches each cross rail even when the small
    // clamp castings are culled in the intermediate drawing.
    const v = seat + 0.126
    const shape = (d: number) => [
      at(x, d, v - 0.057),
      at(x, d, v + 0.02),
      at(x + width, d, v + 0.088),
      at(x + width, d, v + 0.011),
    ]
    sweep(g, [shape(0.111), shape(0.899)], [carbon, shade, nickel, p.frame], p.frame)
  }
}

// A single flanged cap runs through the high point, with a recessed
// actuator and a weather hood on its service end. End returns close the
// cross section without overlapping the folded glazing below.
export function ridge(b: Site, a: number, c: number, z: number, crest: number) {
  const { t, p, box, mid, fine, ink, h } = b
  if (!mid) return
  const l = a + 0.173,
    r = c - 0.179
  const y = crest + 0.081
  const body = (x: number): V[] => [
    [x, crest - 0.008, z - 0.164],
    [x, y + 0.174, z - 0.179],
    [x, h - 0.049, z - 0.104],
    [x, h, z + 0.087],
    [x, y + 0.131, z + 0.197],
    [x, crest - 0.053, z + 0.158],
  ]
  sweep(b.g, [body(l), body(r)], [p.frame, ink, nickel, p.rib, p.frame, rubber], p.frame)
  if (!fine) return
  const n = Math.max(2, Math.round((r - l) / 5.25))
  for (let j = 0; j <= n; j++) {
    const x = l + 0.202 + ((r - l - 0.404) * j) / n
    box(rubber, x, y + 0.077, z, 0.247, 0.207, 0.428, 0.026)
    box(bronze, x, y + 0.091, z, 0.14, 0.182, 0.49, 0.026)
    if (j === 0 || j === n)
      t.pipe(nickel, [x, y + 0.091, z + 0.244], [x, y + 0.091, z + 0.297], 0.059, 7)
  }
}
