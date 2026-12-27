import { tile } from '../../port/kit'
import { type Coating, type V, add, mul, sub, unit, Y } from '../../vessel/geometry'
import { type Drawing, metre, down, seal, zinc } from './drawing'

// Northlight workshops share a hoist pitch, not a window texture. A weather
// pier carries several storeys. Each opening is a cut in the panel between
// two piers. All lips and blinds sit on the room side of the building line.
export function workfloor(d: Drawing, a: V, b: V, n: V, height: number, side: number) {
  const { g, t, p, mid, fine, dry, ice, id } = d
  const width = metre(a, b), along = unit(sub(b, a)), back = mul(along, -1)
  const point = (x: number, y: number, depth: number): V =>
    add(add(add(a, mul(along, x)), [0, y, 0]), mul(n, -depth))
  const panel = (l: number, r: number, foot: number, head: number, depth: number) =>
    [point(l, head, depth), point(r, head, depth), point(r, foot, depth), point(l, foot, depth)]
  const skin = (m: Coating, l: number, r: number, foot: number, head: number, depth = 0) =>
    t.face(panel(l, r, foot, head, depth), m, n)
  const shelf = (l: number, r: number, y: number, outer: number, inner: number, top: boolean) =>
    t.face([point(l, y, outer), point(r, y, outer), point(r, y, inner), point(l, y, inner)],
      top ? d.rib : seal, top ? Y : down)
  const jamb = (x: number, foot: number, head: number, outer: number, inner: number, left: boolean) =>
    t.face([point(x, foot, outer), point(x, head, outer), point(x, head, inner), point(x, foot, inner)],
      left ? d.shade : p.frame, left ? along : back)

  // A relay's heat exchangers sit above the offices. Chilled storage has
  // fewer sight lines than the daylight studios in the adjacent commissions.
  const relay = a[1] > 90, stores = id === 7 || id === 10
  const columns = Math.max(2, Math.round(width / (relay ? 12.8 : ice ? 16.4 : stores ? 22.5 : 19)))
  const cap = ice ? 2.11 : 1.52, base = a[1] ? 1.54 : 1.14
  const clear = height - base - cap
  const rows = Math.max(1, Math.round(clear / (relay ? 17 : stores ? 16 : 12.8)))
  const pitch = width / columns, rise = clear / rows
  const pier = Math.min(pitch * 0.19, ice ? 2.32 : relay ? 1.87 : 1.41)
  const room = dry ? 1.76 : ice ? 0.81 : 1.23
  const stock = ice ? 0xb3c0c7 : dry ? 0xb09276 : 0x869695
  const long = !(side & 1)
  skin(p.frame, 0, width, 0, base)
  skin(ice ? p.rib : d.edge, 0, width, height - cap, height)
  for (let j = 0; j <= columns; j++) {
    const x = j * pitch, l = Math.max(0, x - pier), r = Math.min(width, x + pier)
    const centre = j === 0 || j === columns ? (l + r) / 2 : x
    const gallery = j > 0 && j < columns && (relay || j === Math.floor(columns / 2))
    if (!gallery || !mid) {
      skin(gallery ? d.shade : d.shell, l, r, base, height - cap)
      continue
    }
    // A single full-height service chase interrupts the main run. The
    // closed snow return and the exposed rain leaders use the same void.
    const w = (r - l) * (ice ? 0.29 : 0.21)
    const u = centre - w, v = centre + w, inset = ice ? 0.24 : 0.59
    skin(d.shell, l, u, base, height - cap)
    skin(d.shell, v, r, base, height - cap)
    jamb(u, base, height - cap, 0, inset, true)
    jamb(v, base, height - cap, 0, inset, false)
    shelf(u, v, base, 0, inset, true)
    shelf(u, v, height - cap, 0, inset, false)
    skin(d.shade, u, v, base, height - cap, inset)
    if (!fine) continue
    const c = centre, depth = inset * 0.52
    if (ice || dry) {
      for (let k = 0; k < rows; k++) {
        const low = base + rise * k
        g.sheet(ice ? tile.armour : tile.vent, stock, panel(u, v, low, low + rise, depth), n)
      }
    } else {
      const radius = Math.min(0.159, w * 0.36)
      for (const shift of [-w * 0.49, w * 0.49]) {
        const q = c + shift
        t.pipe(shift < 0 ? zinc : d.rib, point(q, base, depth), point(q, height - cap, depth), radius, 10)
      }
      for (let k = 0; k < rows; k++) {
        const y = base + rise * (k + 0.67)
        t.beam(p.frame, point(u, y, 0.117), point(v, y, 0.117), 0.18, 0.137)
      }
    }
  }

  for (let j = 0; j < columns; j++) {
    const l = pitch * j + pier, r = pitch * (j + 1) - pier
    const returnAir = relay ? j === 0 || j === columns - 1 : !long && (j + id) % 3 === 1
    for (let k = 0; k < rows; k++) {
      const foot = base + rise * k, head = base + rise * (k + 1)
      const gate = !a[1] && !k && side === 2 && j === Math.floor(columns / 2)
      const plant = !gate && (returnAir || (stores && !k) || (relay && k === rows - 1))
      const low = foot + rise * (gate ? 0.031 : plant ? 0.28 : ice ? 0.54 : dry ? 0.48 : 0.387)
      const high = head - rise * (gate ? 0.25 : plant ? 0.19 : ice ? 0.21 : dry ? 0.267 : 0.164)
      const face = relay ? d.rib : stores ? d.edge : d.shell
      // Glass occupies the high strip over the workshop, with real
      // masonry on the two sides. The coarsest model preserves that ratio.
      skin(k === 0 && !a[1] ? d.deck : face, l, r, foot, low)
      skin(plant ? p.frame : face, l, r, high, head)
      const sheet = gate ? tile.shutter : plant ? tile.vent : tile.ribbon
      const tint = gate || plant ? stock : ice ? 0xd8e2e5 : dry ? 0xdfcfb8 : 0xd2dad2
      if (!mid) {
        g.sheet(sheet, tint, panel(l, r, low, high, 0), n)
        continue
      }
      shelf(l, r, low, 0, room, true)
      shelf(l, r, high, 0, room, false)
      jamb(l, low, high, 0, room, true)
      jamb(r, low, high, 0, room, false)
      const twin = !gate && (ice || r - l > 15)
      const split = (r + l) / 2, half = ice ? 0.314 : 0.192
      if (twin) {
        const a = split - half, b = split + half
        g.sheet(sheet, tint, panel(l, a, low, high, room), n)
        g.sheet(sheet, tint, panel(b, r, low, high, room), n)
        const inset = room * 0.43
        skin(p.rib, a, b, low, high, inset)
        jamb(a, low, high, inset, room, false)
        jamb(b, low, high, inset, room, true)
      } else g.sheet(sheet, tint, panel(l, r, low, high, room), n)
      if (!fine) continue
      if (gate) {
        // Shutter drum and access light above one rear loading leaf.
        t.beam(p.frame, point(l, high - 0.312, 0.394), point(r, high - 0.312, 0.394), 0.658, 0.526)
        t.beam(d.signal, point(split - 1.64, high - 0.33, 0.111),
          point(split + 1.64, high - 0.33, 0.111), 0.113, 0.112)
      } else if (ice) {
        // The sill heater passes under both panes and into the return.
        t.beam(d.rib, point(l, low + 0.09, 0.149), point(r, low + 0.09, 0.149), 0.192, 0.21)
        t.beam(d.accent, point(l, low + 0.123, 0.044), point(r, low + 0.123, 0.044), 0.048, 0.057)
      } else {
        // Rain hoods over the clerestory. Hot-climate screens protect
        // the glazing along its whole height, clear of the centre stud.
        const blades = dry ? (plant ? 5 : 3) : 1
        for (let i = 0; i < blades; i++) {
          const y = high - (high - low) * (i + 0.75) / (blades + 0.63)
          const front = dry ? 0.082 : 0.171, inner = room * 0.398
          shelf(l, r, y, front, inner, true)
          skin(dry ? d.rib : d.accent, l, r, y - 0.125, y, front)
          shelf(l, r, y - 0.125, front, inner, false)
          t.face(panel(l, r, y - 0.125, y, inner), seal, mul(n, -1))
        }
      }
    }
  }
}
