import type { PortTheme } from '../berths/reserve'
import { type Works, tile } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal, formedTube } from '../port/metalwork'
import { Y, type Coating, type V, type Axes } from '../vessel/geometry'
import { stock } from './terminal/profiles'

// All heights are measured down from the actual street. Each floor owns
// the walk in front of its units. The next floor supplies its ceiling.
// A retreating wall leaves outdoor terraces. A projecting upper floor
// shelters a market, a station hall or a process gallery.
type Floor = [pavement: number, kerb: number, back: number]
const levels: Floor[][] = [
  [[-29.6, 3.7, 9.3], [-22, 5.7, 11.6], [-14.4, 7.7, 13.9], [-6.8, 9.7, 16.2]],
  [[-29.8, 4.6, 16.9], [-21.3, 6.1, 15.7], [-13.5, 3.7, 11.8], [-6.8, 4.6, 10.4]],
  [[-29.1, 2.7, 16.7], [-17.6, 5.1, 15.3], [-8.8, 1.6, 9.7]],
  [[-29.7, 1.4, 14.3], [-17.3, 4.6, 16.5], [-7.5, 2.3, 11.2]],
]
const alignments = [
  // The switchback and the service core have separate addresses.
  // A different rhythm on each elevation avoids a reflected cross-street.
  [0.48, -0.24, -0.61, 0.39],
  [-0.39, 0.55, 0.18, -0.42],
  [0.27, -0.4, -0.55, 0.21],
  [-0.53, 0.35, 0.42, -0.26],
]
const amber = metal.optic(0xffbe68)
const blue = metal.optic(0x92deef)
const rose = metal.optic(0xff6c58)
const sweep = metal.satin(0x909594)
const tar = metal.carbon(0x24272a)
const sides = [-1, 1]

// +u is the spectator's right and d measures inwards. At a corner the
// two adjacent streets share the same mitre for every change of section.
function frontage(g: Works, theme: PortTheme, use: number, side: number, lod: number) {
  const nx = [0, 1, 0, -1][side]
  const nz = [1, 0, -1, 0][side]
  const along: V = [nz, 0, -nx], out: V = [nx, 0, nz]
  const axes: Axes = [along, Y, out]
  const half = nx ? 102 : 168, radius = nx ? 168 : 102
  const pick = (u: number, y: number, d: number): V =>
    [nz * u + nx * (radius - d), y, -nx * u + nz * (radius - d)]
  const pane = (id: number, a: number, b: number, y: number, h: number, d: number, col = 0xffffff) =>
    g.sheet(id, col, [pick(a, y + h, d), pick(b, y + h, d), pick(b, y, d), pick(a, y, d)], out)
  const block = (m: Coating, u: number, y: number, d: number, w: number, h: number, depth: number, cut = 0) =>
    g.g.box(m, pick(u, y, d), [w, h, depth], cut, axes)
  // A raked edge, a horizontal floor or the return of a projecting bay.
  // Mitres change width with depth. All other spans have parallel ends.
  function edge(m: Coating, y: number, d: number, h: number, e: number, a?: number, b?: number) {
    const lo = pick(b ?? half - d - 6, y, d)
    const hi = pick(b ?? half - e - 6, h, e)
    g.g.face([
      pick(a ?? d + 6 - half, y, d), lo, hi, pick(a ?? e + 6 - half, h, e),
    ], m, [nx * (h - y), e - d, nz * (h - y)])
    // The end cut of this wall belongs to it. The other end belongs
    // to the previous wall. Six metres throughout, exactly as surveyed.
    if (b === undefined) g.g.face([
      lo, pick(half - d, y, d + 6), pick(half - e, h, e + 6), hi,
    ], m, [(nx + nz) * (h - y), 2 * (e - d), (nz - nx) * (h - y)])
  }
  function cheek(m: Coating, u: number, y: number, h: number, a: number, b: number, sign: number) {
    g.g.face([
      pick(u, y, a), pick(u, y, b), pick(u, h, b), pick(u, h, a),
    ], m, [sign * nz, 0, -sign * nx])
  }
  const floors = levels[use]
  const core = half * alignments[use][side], wing = [10.2, 14.7, 19, 22][use]
  const stair = core > 0 ? -0.47 * half : 0.46 * half
  const cold = theme === 'ice', arid = theme === 'badlands'
  const path = metal.grit(arid ? 0x8d7563 : cold ? 0x77828c : 0x818780)
  return { g, floors, use, side, half, core, wing, stair, cold, arid, path, near: lod === 2,
    ...stock[theme], along, out, axes, pick, pane, block, edge, cheek }
}
type Face = ReturnType<typeof frontage>

// Seen across the valley the individual railings disappear, but the
// breaks in the elevation still belong to the lift, stair and landings.
// Cut one skin into occupied and opaque sections. There is no dark wall
// behind the glass and no strip laid over it to fight at grazing angles.
function distant(f: Face) {
  const { g, use, side, half, core, wing, stair, floors, edge, pick, pane, along } = f
  const { frame, rib, trim, flank, cold, arid } = f
  const bottom = floors[0][0], head = -2.04
  // Project the glazed line between the kerb and the sheltered back wall.
  // All four fronts keep this same setback to the six-metre corner fold.
  const recess = cold ? 0.18 : arid ? 0.46 : 0.32
  const depth = floors.reduce((sum, [, lip, rear]) => sum + lip + (rear - lip) * recess, 0) / floors.length
  const end = half - depth - 6
  edge(use === 3 ? frame : flank, -32, 0, bottom, depth)
  edge(frame, head, depth, 0, 0)
  g.g.face([
    pick(end, bottom, depth), pick(end + 6, bottom, depth + 6),
    pick(end + 6, head, depth + 6), pick(end, head, depth),
  ], use === 1 ? trim : rib, [along[0] + f.out[0], 0, along[2] + f.out[2]])

  // A lift projects all the way to the surveyed nose. The shoulders,
  // soffit and weather hood share its four edges, including the rake.
  const nose = throat[use], face = wing - bevel[use]
  const sill = bottom + (use === 2 ? 1.03 : 1.78), cap = head - (cold ? 2.3 : 1.38)
  for (const k of sides) {
    const a = core + k * wing, b = core + k * face
    g.g.face([
      pick(a, bottom, depth), pick(b, sill, nose), pick(b, cap, nose), pick(a, head, depth),
    ], k < 0 ? flank : f.shell, [k * along[0], 0, k * along[2]])
  }
  const fold = (outer: number, inner: number, paint: Coating, sign: number) =>
    g.g.face([
      pick(core - wing, outer, depth), pick(core + wing, outer, depth),
      pick(core + face, inner, nose), pick(core - face, inner, nose),
    ], paint, [0, sign, 0])
  fold(bottom, sill, frame, -1)
  fold(head, cap, rib, 1)
  pane(use === 3 ? tile.vent : use === 2 ? tile.glazing : tile.offices,
    core - face, core + face, sill, cap - sill, nose)

  // Measured window sheets use the same materials as the close drawing.
  // Run the individual storeys only from the stair to the lift. Where
  // there is no fire stair, the end bay is a service riser of one unit.
  const dir = core > 0 ? 1 : -1
  const split = use < 2 ? flight + landing : openingWidths[use] * 0.5
  const run = (start: number, stop: number, draw: (a: number, b: number) => void) =>
    draw(Math.min(start, stop), Math.max(start, stop))
  const glass = cold ? tile.glazing : tile.windows
  const curtain = (i: number) => {
    if (use === 0) return glass
    if (use === 1) return (i + side) % 3 ? tile.ribbon : tile.glazing
    if (use === 2) return i ? tile.offices : tile.glazing
    return i ? tile.ribbon : tile.shutter
  }
  run(stair + dir * split, core - dir * wing, (a, b) => {
    for (const [i, [y]] of floors.entries()) {
      const next = floors[i + 1]
      const top = next ? next[0] - 1.93 : head
      if (use === 3 && i === 1) {
        // The louvres cover just one header by the service riser. Give the
        // rest of this long elevation to the glazed process control room.
        const split = Math.min(openingWidths[use], (b - a) * 0.52)
        const joint = dir > 0 ? a + split : b - split
        pane(dir > 0 ? tile.vent : tile.glazing, a, joint, y, top - y, depth)
        pane(dir > 0 ? tile.glazing : tile.vent, joint, b, y, top - y, depth)
      } else pane(curtain(i), a, b, y, top - y, depth)
      if (next) edge(i === 0 ? flank : i === 1 ? trim : rib, top, depth, next[0], depth, a, b)
    }
  })
  edge(use === 3 ? trim : frame, bottom, depth, head, depth, stair - split, stair + split)
  run(-dir * end, stair - dir * split, (a, b) => {
    const cut = half > 102 ? floors[side === 0 ? 1 : 2][0] : bottom
    if (cut > bottom) edge(use === 2 ? trim : flank, bottom, depth, cut, depth, a, b)
    const service = use === 3 && b - a < 4 * (head - cut)
    pane(service ? tile.vent : tile.offices, a, b, cut, head - cut, depth, 0xe3e8df)
  })
  // The shorter return belongs to a two-storey hall and a service head.
  // Its transfer beam lines up with a different landing on each approach.
  run(core + dir * wing, dir * end, (a, b) => {
    const y = floors[1 + (side + use) % (floors.length - 1)][0]
    const door = b - a < 3 * (y - 1.93 - bottom) ? tile.hangar : tile.shutter
    pane(use === 3 ? door : use === 1 ? glass : tile.glazing, a, b, bottom, y - 1.93 - bottom, depth)
    edge(use === 1 ? trim : rib, y - 1.93, depth, y, depth, a, b)
    pane(use === 0 ? glass : tile.offices, a, b, y, head - y, depth)
  })
}

function profile(f: Face) {
  const { floors, edge, shell, frame, dark, rib, path, near, flank } = f
  let prev = -32, depth = 0
  for (const [i, [y, lip, back]] of floors.entries()) {
    const lintel = (floors[i + 1]?.[0] ?? -0.11) - 1.93
    edge(i ? dark : rib, prev, depth, y - 0.87, lip + 0.54)
    edge(frame, y - 0.87, lip + 0.54, y - 0.53, lip)
    edge(i === 1 ? flank : shell, y - 0.53, lip, y, lip)
    edge(path, y, lip, y, back)
    edge(dark, y, back, lintel, back)
    if (near) {
      // Rail recess and inset kerb. All the service quarters share this
      // clearance so a projecting stair can join the floor at any bay.
      edge(frame, y + 0.006, lip + 0.63, y + 0.006, lip + 0.93)
      edge(sweep, y + 0.009, lip + 0.65, y + 0.009, lip + 0.71)
      edge(rib, y + 0.009, back - 1.41, y + 0.009, back - 1.26)
    }
    prev = lintel
    depth = back
  }
  edge(frame, prev, depth, -1.24, 1.13)
  edge(rib, -1.24, 1.13, -0.63, 0)
  edge(shell, -0.63, 0, 0, 0)
}

// An outside fire stair alternates its landings. Leave an actual opening
// in the parapet here instead of dropping a stair on top of a fence.
const flight = 8.3, landing = 4.4
const throat = [1.46, 1.96, 0.52, 1.03]
const bevel = [1.62, 2.82, 3.71, 2.11]
function stairs(f: Face, i: number) {
  const { floors, pick, stair, g, path, frame, trim, light, near, edge, cheek, out } = f
  const [y, lip] = floors[i]
  const dir = i % 2 ? -1 : 1
  const a = stair - dir * flight, b = a - dir * landing
  const lo = Math.min(a, b), hi = Math.max(a, b)
  edge(path, y, 0.41, y, lip, lo, hi)
  edge(frame, y - 0.61, 0.41, y, 0.41, lo, hi)
  edge(tar, y - 0.61, lip + 0.42, y - 0.61, 0.41, lo, hi)
  cheek(frame, lo, y - 0.61, y, 0.41, lip + 0.2, -1)
  cheek(frame, hi, y - 0.61, y, 0.41, lip + 0.2, 1)
  edge(trim, y, 0.51, y + 1.13, 0.51, lo, hi)
  cheek(frame, b, y, y + 1.13, 0.51, lip + 0.1, -dir)
  if (near) {
    f.block(sweep, (lo + hi) / 2, y + 1.12, 0.51, landing, 0.08, 0.15)
    f.block(light, (lo + hi) / 2, y - 0.24, 0.39, 1.76, 0.09, 0.07)
    legend(g.g, label.stairs, pick((lo + hi) / 2, y + 0.63, 0.49), 1.81, 0.45, 0.31, f.along)
  }
  if (i === floors.length - 1) return
  const rise = floors[i + 1][0] - y, run = 2 * dir * flight
  const at = (t: number, lift: number, d: number) => pick(a + t * run, y + t * rise + lift, d)
  g.g.face([at(0, -0.41, 0.54), at(1, -0.41, 0.54), at(1, -0.41, 3.26), at(0, -0.41, 3.26)], tar, [0, -1, 0])
  for (const d of [0.54, 3.26]) {
    const sign = d < 1 ? 1 : -1
    const n: V = [sign * out[0], 0, sign * out[2]]
    g.g.face([at(0, -0.41, d), at(1, -0.41, d), at(1, 0.99, d), at(0, 0.99, d)], frame, n)
    if (near) {
      g.g.beam(sweep, at(0, 1.03, d), at(1, 1.03, d), 0.14, 0.09)
      g.g.face([at(0, 0.77, d - sign * 0.022), at(1, 0.77, d - sign * 0.022),
        at(1, 0.83, d - sign * 0.022), at(0, 0.83, d - sign * 0.022)], light, n)
    }
  }
  if (!near) {
    g.g.face([at(0, 0, 0.54), at(1, 0, 0.54), at(1, 0, 3.26), at(0, 0, 3.26)], path, Y)
    return
  }
  const steps = Math.ceil(rise / 0.182)
  const normal: V = [-dir * f.along[0], 0, -dir * f.along[2]]
  for (let j = 0; j < steps; j++) {
    const t = j / steps, next = (j + 1) / steps
    const v = rise / steps
    g.g.face([at(t, 0, 0.54), at(t, v, 0.54), at(t, v, 3.26), at(t, 0, 3.26)], j % 6 ? frame : trim, normal)
    g.g.face([at(t, v, 0.54), at(next, 0, 0.54), at(next, 0, 3.26), at(t, v, 3.26)], path, Y)
  }
}

function parapet(f: Face, i: number) {
  const { core, wing, stair, half, floors, edge, frame, glass, rib, near, use } = f
  const [y, d] = floors[i]
  const slope = Math.max(0, 1 - (d + 0.17 - throat[use]) / 2.3)
  const stop = wing - bevel[use] * slope
  const holes = [[core - stop, core + stop]]
  if (use < 2) {
    const a = stair + (i % 2 ? flight : -flight)
    holes.push(i % 2 ? [a, a + landing] : [a - landing, a])
    holes.sort((a, b) => a[0] - b[0])
    stairs(f, i)
  }
  const skin = use === 3 ? frame : i === 0 || use === 2 ? glass : rib
  for (let k = 0; k <= holes.length; k++) {
    const a = holes[k - 1]?.[1], b = holes[k]?.[0]
    const p = d + 0.17
    edge(skin, y, p, y + 1.12, p, a, b)
    if (!near) continue
    edge(frame, y, p - 0.08, y + 0.19, p - 0.08, a, b)
    edge(f.flank, y + 1.12, p, y + 1.19, p + 0.03, a, b)
    edge(sweep, y + 1.19, p + 0.03, y + 1.19, p + 0.21, a, b)
    edge(frame, y + 1.19, p + 0.21, y, p + 0.21, a, b)
    const start = a ?? -half + d + 7, end = b ?? half - d - 7
    const count = Math.ceil((end - start) / 6.7)
    // Terrace baffles are captured by expansion shoes at the joint
    // between adjacent panels. Keep the top edge uninterrupted.
    for (let j = 0; j < count; j++) {
      const u = start + (end - start) * (j + 0.5) / count
      edge(sweep, y, p - 0.108, y + 1.12, p, u - 0.063, u + 0.063)
    }
  }
}

// Cut the access shaft into the slope. Each lift has side circulation
// inside the building and a glazed or shuttered street face at every stop.
function station(f: Face) {
  const { core: c, wing: w, use, edge, pick, floors, frame, pane, rib, shell, trim, dark, near, g } = f
  const d = throat[use]
  const face = w - bevel[use]
  const a = c - face, b = c + face
  const hall = use === 2, heat = use === 3
  const tone = hall ? blue : heat ? amber : f.light
  const lower = -31.96, upper = -0.72
  // Two folded sides run through the balcony slabs, returning inside
  // the rear wall at every floor. The turn catches a different material.
  edge(heat ? frame : dark, lower, d, upper, d, a, b)
  for (const k of sides) {
    const u = c + k * face, v = c + k * w
    const out: V = [f.along[0] * k, 0, f.along[2] * k]
    g.g.face([pick(u, lower, d), pick(v, lower, d + 2.3),
      pick(v, upper, d + 2.3), pick(u, upper, d)], use === 1 ? f.flank : shell, out)
    f.cheek(rib, v, lower, upper, d + 2.3, 17.2, k)
    edge(k === 1 ? trim : frame, lower, d - 0.04, upper, d - 0.04,
      u - (k > 0 ? 1.06 : 0), u + (k < 0 ? 1.06 : 0))
    if (near) {
      const x = u - k * 0.62
      f.block(frame, x, -16, d - 0.08, 0.58, 27.91, 0.34, 0.08)
      f.block(sweep, x, -16, d - 0.26, 0.17, 27.4, 0.08)
      if (k > 0 || hall) edge(tone, -24.7, d - 0.31, -3.7, d - 0.31, x - 0.054, x + 0.054)
    }
  }
  for (const [i, [y]] of floors.entries()) {
    const h = (floors[i + 1]?.[0] ?? -0.04) - y - 1.65
    const id = heat ? i ? tile.vent : tile.hangar : hall ? tile.glazing : i ? tile.windows : tile.service
    const span = face - 1.59
    pane(id, c - span, c + span, y + 0.07, h - 0.11, d - 0.067)
    edge(i === 1 ? trim : rib, y - 1.16, d - 0.06, y - 0.15, d - 0.06, a + 1.09, b - 1.09)
    const x = heat ? c + span * 0.62 : c - span * 0.36
    edge(tone, y - 0.48, d - 0.097, y - 0.28, d - 0.097, x - 2.64, x + 2.64)
    if (!near) continue
    for (const k of sides) {
      const u = c + k * span
      f.block(shell, u, y + h * 0.5, d - 0.15, 0.53, h + 0.12, 0.51)
      const sill = y + h / 2 + k * h * 0.5
      f.block(sweep, c, sill, d - 0.15, 2 * span, 0.23, 0.47)
    }
    const sign = heat ? label.pressure : hall ? label.transit : label.lift
    legend(g.g, sign, pick(c + 1.7, y - 0.69, d - 0.079), 3.36, 0.84, 0.66, f.along)
  }
  // The service wells remain deep, including under a covered market.
  // A half-height mezzanine at the commerce face has a protected return.
  if (hall) {
    const y = floors[0][0] + 5.65
    f.block(frame, c, y, 0.59, 2 * face - 2, 0.63, 1.12)
    edge(blue, y - 0.19, 0.021, y + 0.09, 0.021, a + 1.56, c + 2.1)
    if (near) for (let j = -3; j <= 3; j++)
      f.block(sweep, c + j * 3.96, y - 0.35, 0.35, 0.21, 9.71, 0.49)
  }
}

type Bay = { a: number, b: number, y: number, height: number, d: number, i: number, k: number, id: number }

// A window bank, service shutter or shop bay. Milled sill, folded
// reveals and the sill shadow have real depth close to the player.
function opening(f: Face, bay: Bay) {
  const { a, b, y, d, height: h, id } = bay
  const { edge, pane, cheek, rib, frame, near } = f
  pane(id, a, b, y, h, d - 0.041)
  if (!near) return
  const x = d - (f.use === 2 ? 0.69 : f.cold ? 0.58 : 0.38)
  const y1 = y + h
  edge(sweep, y - 0.16, x, y + 0.031, d - 0.021, a, b)
  edge(frame, y1 - 0.002, d - 0.018, y1 + 0.14, x, a, b)
  cheek(rib, a, y, y1, x, d, 1)
  cheek(rib, b, y, y1, x, d, -1)
  edge(frame, y - 0.16, x, y + 0.018, x, a, b)
  // The projecting reveals meet a wider structural rail at their foot.
  edge(rib, y1 + 0.14, x, y1 + 0.33, x, a, b)
  for (const u of [a, b]) edge(rib, y, x, y1 + 0.14, x, u - 0.12, u + 0.12)
}

// The underside of a shade is visible from the next street. Return both
// ends to the back wall and close the leading edge over its lamp channel.
function canopy(f: Face, bay: Bay, reach: number, paint: Coating, lamp: Coating) {
  const { a, b, y, d, height } = bay
  const { edge, g, pick, near } = f
  const start = y + height + 0.29, end = start - (f.cold ? 0.72 : f.arid ? 0.37 : 0.19)
  const depth = d - reach, x = d + 0.07
  edge(paint, end, depth, start, x, a, b)
  edge(f.frame, end - 0.31, depth, end, depth, a, b)
  edge(tar, start - 0.26, x, end - 0.31, depth, a, b)
  edge(lamp, end - 0.21, depth - 0.018, end - 0.074, depth - 0.018, a + 0.93, b - 1.08)
  if (!near) return
  for (const t of sides) {
    const u = t > 0 ? b : a
    g.g.face([pick(u, end, depth), pick(u, start, x), pick(u, start - 0.26, x), pick(u, end - 0.31, depth)],
      f.rib, [t * f.along[0], 0, t * f.along[2]])
    const p = u - t * 0.29
    g.g.beam(f.frame, pick(p, start - 1.66, d), pick(p, end - 0.23, depth + reach * 0.23), 0.113, 0.19)
  }
}

function residence(f: Face, bay: Bay) {
  const { a, b, d, k, i } = bay
  if ((k + i) % 4) return
  canopy(f, bay, f.arid ? 3.87 : f.cold ? 2.37 : 1.72, f.shell, f.light)
  if (!f.near) return
  // A projecting privacy screen separates the sitting ledge from the
  // entrance to the next unit. The street is clear in front of both.
  const h = f.floors[i][0], c = k % 2 ? a : b
  f.cheek(f.trim, c, h, h + 2.43, d - 2.11, d, 1)
  f.cheek(f.flank, c - 0.067, h, h + 2.43, d - 2.11, d, -1)
  f.block(sweep, c, h + 1.22, d - 2.11, 0.14, 2.44, 0.1)
  const seat = k % 2 ? b - 2.4 : a + 2.4
  f.block(f.frame, seat, h + 0.23, d - 1.58, 3.44, 0.46, 0.72)
  f.block(f.rib, seat, h + 0.45, d - 1.56, 3.71, 0.15, 0.84)
}

function arcade(f: Face, bay: Bay) {
  const { a, b, i, k, y, d, id, height } = bay
  const hue = [amber, blue, rose, f.light][(k + f.side + i * 2) % 4]
  const open = id === tile.glazing
  if (i === 3) return
  canopy(f, bay, i < 2 ? 4.1 : 2.03, open ? f.trim : f.rib, hue)
  if (!f.near || !open) return
  const u = a + 0.93, h = y + 0.53 * height
  // Live shop signs hang perpendicular to the shutter to address the
  // promenade. The wider plate above the window addresses the valley.
  const shelf = y + height - 0.74
  f.block(f.frame, u, h + 0.03, d - 1.71, 0.44, 2.05, 2.53)
  f.block(f.flank, u, h - 1.02, d - 1.76, 0.51, 0.16, 2.74)
  f.block(sweep, u, h + 1.02, d - 1.56, 0.42, 0.18, 3.26)
  f.edge(hue, h - 0.79, d - 2.99, h + 0.84, d - 2.99, u - 0.13, u + 0.13)
  f.pane(k % 2 ? tile.sector : tile.company, b - 3.64, b - 0.45, shelf - 0.54, 0.94, d - 0.093)
}

function exchange(f: Face, bay: Bay) {
  const { a, b, i, k, y, d, height } = bay
  const wall = d - (i ? 1.3 : 2.42)
  // The piers split below a continuous trading floor and fork inwards
  // at the head. Their ends lie behind the shared spandrel.
  const bottom = f.floors[i][0], top = bottom + height + 0.93
  const u = a - 0.32
  f.cheek(f.flank, u, bottom, top, wall, d, -1)
  f.cheek(f.rib, u + 0.39, bottom, top, wall, d, 1)
  f.edge(f.shell, bottom, wall, top, wall, u, u + 0.39)
  if (!(k % 3)) f.edge(blue, y + 0.78, wall - 0.035, top - 0.23, wall - 0.035, u + 0.07, u + 0.15)
  if (!f.near) return
  f.block(f.frame, u + 0.19, top - 0.23, (wall + d) / 2, 0.94, 0.49, d - wall + 0.56)
  if (i === 0 || i === 1) {
    const floor = y + height * 0.54
    f.g.g.loft(f.frame, [
      [a, 0.23, 0.48, 0.08, floor, -d + 0.43],
      [a + 1.47, 0.38, 1.06, 0.19, floor, -d + 1.02],
      [b - 1.93, 0.38, 1.06, 0.19, floor, -d + 1.02],
      [b, 0.23, 0.47, 0.08, floor, -d + 0.42],
    ], f.pick(0, 0, 0), f.axes)
    f.edge(k % 2 ? sweep : f.light, floor + 0.09, d - 2.09, floor + 0.21, d - 2.09, a + 1.62, b - 2.19)
  }
}

function plant(f: Face, bay: Bay) {
  const { g, edge, frame, trim, pick, near, cold } = f
  const { a, b, d, y, height, k, i } = bay
  const h = y + height - 0.22
  if (i === 0) canopy(f, bay, cold ? 5.46 : 4.82, f.frame, amber)
  if (i !== 1) {
    if (near) {
      for (const u of [a + 0.9, b - 0.9]) {
        f.block(frame, u, y + height * 0.5, d - 0.64, 0.63, height, 1.37)
        f.block(trim, u, y + 0.87, d - 0.83, 0.74, 0.34, 1.25)
      }
    }
    return
  }
  // Header pipes leave the service vault at a flanged access panel and
  // return to the heat exchangers. The insulated elbow is one swept tube.
  const m = k % 2 ? f.flank : trim
  const p = d - 3.63, sill = y + 1.16
  edge(frame, sill - 0.84, p - 0.16, sill - 0.16, p - 0.16, a, b)
  edge(f.rib, sill - 0.16, p - 0.16, sill - 0.16, d, a, b)
  if (!near) {
    edge(m, h - 0.86, p, h + 0.1, p, a, b)
    edge(sweep, h + 0.1, p, h + 0.42, d, a, b)
    return
  }
  for (const sign of sides) {
    const u = sign === 1 ? b - 2.3 : a + 2.3
    f.block(f.rib, u, h - 0.67, d - 0.46, 1.84, 1.9, 1.11)
    g.g.pipe(sweep, pick(u, h - 0.67, d - 0.96), pick(u, h - 0.67, d - 1.47), 0.81, 12)
    const x = sign === 1 ? b - 4.7 : a + 4.7
    f.block(frame, x, sill - 0.49, d - 1.81, 0.5, 0.67, 4.88)
    f.block(f.flank, x, (sill + h - 1.58) * 0.5, p + 0.95, 0.46, h - sill + 0.05, 0.54)
    f.block(sweep, x, h - 1.24, p + 0.33, 0.7, 0.31, 1.68)
  }
  formedTube(g.g, m, [pick(a + 2.3, h - 0.67, d - 1.28), pick(a + 2.3, h - 0.67, p),
    pick(b - 2.3, h - 0.67, p), pick(b - 2.3, h - 0.67, d - 1.28)], 0.54, 1.34, 10)
}

const fittings = [residence, arcade, exchange, plant]
const openingWidths = [22.3, 18.8, 25, 29]
function units(f: Face, i: number) {
  const [floor, , d] = f.floors[i]
  const stop = f.half - d - 6.58
  const h = (f.floors[i + 1]?.[0] ?? -0.11) - floor - 1.93
  const width = openingWidths[f.use]
  for (const sign of sides) {
    const start = sign < 0 ? -stop : f.core + f.wing
    const end = sign < 0 ? f.core - f.wing : stop
    const count = Math.max(1, Math.round((end - start) / width))
    const pitch = (end - start) / count
    // Shopfronts rent individual bays under a continuous folded shade.
    // The process deck takes a pair of receivers per insulated header.
    const group = f.use === 1 ? 4 : f.use === 3 && i === 1 ? 3 : 1
    for (let j = 0; j < count; j++) {
      const a = start + j * pitch + 0.47, b = start + (j + 1) * pitch - 0.47
      const k = j + (sign > 0 ? 2 : 0) + f.side
      const id = [
        j === 0 ? tile.service : f.cold ? tile.glazing : tile.windows,
        (k + i) % 5 === 2 ? tile.shutter : tile.glazing,
        i === 0 ? tile.glazing : tile.offices,
        i === 0 ? tile.hangar : i === 1 ? tile.grid : tile.vent,
      ][f.use]
      const sill = id === tile.glazing || id === tile.service || id === tile.hangar || id === tile.shutter ? 0.18 : 0.71
      const bay = { a, b, y: floor + sill, height: h - sill - 0.73, d, i, k, id }
      opening(f, bay)
      if (j % group === 0) {
        bay.b = start + Math.min(j + group, count) * pitch - 0.47
        fittings[f.use](f, bay)
      }
    }
  }
}

export function undercity(g: Works, theme: PortTheme, use: number, lod: number) {
  for (let side = 0; side < 4; side++) {
    const f = frontage(g, theme, use, side, lod)
    if (lod === 0) {
      distant(f)
      continue
    }
    profile(f)
    station(f)
    for (let i = 0; i < f.floors.length; i++) {
      parapet(f, i)
      units(f, i)
    }
  }
}

