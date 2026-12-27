import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { offset, plate, rail, rect, skin, type Point } from './folds'
import { plan, signed, type Plan } from './plan'
import { pocket } from './recess'
import { shelter } from './screens'
import { scrub } from './scrub'

const floor = 39.62

// The terminal's four elevated planting beds also treat the runoff from
// the arrival stand. A removable regulator is fed from the side chase.
function regulator(d: Plan, x: number, z: number, span: number, h: number) {
  const { ice, dry, front: f, top, mid, fine, steel, leg, edge, dark, seal, band, glow } = d
  const l = x - span, r = x + span
  const b = floor + 0.741, y = b + h
  const cut = dry ? 2.169 : ice ? 1.137 : 1.634
  const plate0: Point[] = [
    [l, b], [r, b], [r, y - cut], [r - cut, y], [l + cut, y], [l, y - cut],
  ]
  const q = z + 4.734
  if (!mid) {
    plate(f, plate0, z - 4.259, q, ice ? edge : leg, dark, 0, leg, dark)
    f.applique(tile.vent, 0x796f61, l + 0.797, r - 0.797, floor + 1.824, y - cut - 0.273, q + 0.124)
    return
  }
  plate(f, plate0, z - 4.259, q, ice ? edge : leg, dark, 0.483, steel, dark)
  const L = l + cut + 0.493, R = r - cut - 0.493
  pocket(d, f, l + 0.617, r - 0.617, floor + 1.772, y - cut - 0.253, q,
    ice ? tile.rib : tile.vent, 0.733, mid ? 3 : 1)
  top.applique(tile.grating, 0x756e60, L, R, -z - 3.637, -z + 3.081, y + 0.126)
  if (!mid) return
  const s = y - cut * 0.621
  rail(f, [[L, s], [R, s]], 0.541, q - 0.116, q + 0.583, dark, seal)
  rail(f, [[L + 0.342, s], [L + 1.68, s]], 0.247, q + 0.536, q + 0.647, glow, leg)
  for (const u of [L - 0.16, R + 0.16])
    rail(top, [[u, -z - 3.65], [u, -z + 3.64]], 0.361, y - 0.176, y + 0.382, steel, seal)
  if (!fine) return
  for (let i = 0; i < 8; i++) {
    const v = -z - 3.127 + i * 0.832
    rail(top, [[L - 0.317, v], [R + 0.317, v]], 0.182, y + 0.062, y + 0.313,
      i === 1 ? band : leg, seal)
  }
}

// A cantilevered seat runs along each accessible lower ledge. The
// setback beneath the seat keeps the drain trace and feet protected.
function seat(d: Plan, x: number, half: number, z: number) {
  const { top, front, fine, leg, seal, dark, edge, steel, glow } = d
  const l = x - half, r = x + half
  const y = floor + 0.486
  plate(top, rect(l + 0.394, r - 0.394, -z - 0.356, -z + 0.177, 0.153),
    floor - 0.074, y - 0.123, dark, leg)
  plate(top, rect(l, r, -z - 0.684, -z + 0.13, 0.217),
    y - 0.141, y, steel, dark, 0.072, edge, seal)
  rail(front, [[l + 0.611, floor + 0.267], [r - 0.611, floor + 0.267]],
    0.067, z + 0.324, z + 0.391, glow, seal)
  if (!fine) return
  for (let i = 0; i < 4; i++) {
    const v = -z - 0.541 + i * 0.159
    rail(top, [[l + 0.223, v], [r - 0.223, v]], 0.126, y - 0.029, y + 0.043, leg, dark)
  }
  const n = Math.round(half * 0.886)
  for (let i = 0; i < n; i++) {
    const u = l + (r - l) * (i + 0.5) / n
    rail(top, [[u, -z - 0.647], [u, -z + 0.09]], 0.084, y - 0.068, y + 0.117, edge, seal)
  }
}

function bed(d: Plan, x: number, z: number, half: number, seed: number) {
  const { top, front, ice, dry, mid, fine, hull, leg, steel, seal, dark, band, edge } = d
  const l = x - half, r = x + half
  const y = floor + (ice ? 1.521 : dry ? 1.318 : 1.123)
  const b = -z - 5.921, h = -z + 5.921
  const trim = rect(l, r, b, h, 2.564)
  const toe = offset(trim, 0.283, true)
  const lip = offset(trim, 0.153, true)
  const soil = offset(trim, 0.714, true)
  // Recess the growing medium inside a single rolled coping. No hidden
  // duplicate lid or floating topsoil card at a grazing viewing angle.
  if (!mid) {
    skin(top, trim, floor - 0.098, trim, y + 0.424, hull, leg)
    skin(top, trim, y + 0.424, soil, y, steel, dark)
  } else {
    skin(top, toe, floor - 0.098, toe, y - 0.356, hull, leg)
    skin(top, toe, y - 0.356, trim, y - 0.073, dark)
    skin(top, trim, y - 0.073, trim, y + 0.271, leg, steel)
    skin(top, trim, y + 0.271, lip, y + 0.424, edge)
    skin(top, lip, y + 0.424, soil, y + 0.424, steel, leg)
    skin(top, soil, y + 0.424, soil, y, seal)
  }
  top.flat(soil, y, metal.grit(dry ? 0x484335 : ice ? 0x323b39 : 0x302e26))
  const sign = seed === 2 || seed === 3 ? -1 : 1
  const width = (dry ? 7.249 : ice ? 6.677 : 5.849) + 0.417 * (seed % 3)
  const centre = x + sign * (half - width - 2.571)
  const height = (dry ? 6.151 : ice ? 5.331 : 4.841) + 0.453 * (seed % 3)
  regulator(d, centre, z, width, height)
  const L = sign < 0 ? centre + width + 1.863 : l + 3.773
  const R = sign > 0 ? centre - width - 1.863 : r - 3.773
  shelter(d, L, R, z, y, seed)
  scrub(d, L + 0.625, R - 0.625, z + 0.279, y - 0.054, seed)
  if (!mid) return
  const q = -b
  rail(front, [[l + 3.157, y - 0.611], [r - 3.157, y - 0.611]],
    0.372, q - 0.371, q + 0.087, dark, leg)
  for (let i = 0; i < 2; i++) {
    const x = L + (R - L) * (i + 0.5) / 2
    seat(d, x, (R - L) * 0.183, q + 0.069)
  }
  const n = Math.round(half * 0.231)
  for (let i = 0; i <= n; i++) {
    const u = l + 3.335 + (r - l - 6.67) * i / n
    plate(front, rect(u - 0.263, u + 0.263, y - 0.984, y + 0.288, 0.122),
      q - 0.363, q + 0.192, i === n - 1 ? band : steel, dark, 0.093)
    if (fine) {
      const v = y - 0.029
      rail(front, [[u - 0.152, v], [u + 0.152, v]], 0.151, q + 0.113, q + 0.244, seal, leg)
    }
  }
  if (fine) d.g.lamp([centre, y + 2.768, z + 5.186], d.glow[0], 2.219, -1)
}

// The guard terminates on the lift cheeks. Nothing passes through the
// bank or obstructs its lateral boarding door at garden level.
function guard(d: Plan, l: number, r: number) {
  const { front, mid, fine, dark, edge, seal, steel, leg, glow, screen } = d
  const z = 120.58
  const y = floor + 1.567
  const line = (v: number): Point[] => [[l, v], [r, v]]
  if (!mid) {
    rail(front, line(floor + 0.684), 1.531, z - 0.291, z + 0.241, screen, leg, dark)
    rail(front, [[l + 0.071, y], [r - 0.071, y]], 0.257, z - 0.269, z + 0.253, edge, dark, steel)
    return
  }
  rail(front, line(floor + 0.182), 0.538, z - 0.493, z + 0.38, leg, dark, seal)
  rail(front, [[l + 0.194, floor + 0.89], [r - 0.194, floor + 0.89]],
    1.254, z - 0.138, z + 0.129, screen, dark, screen)
  rail(front, line(y), 0.236, z - 0.219, z + 0.266, edge, steel, dark)
  rail(front, [[l + 1.561, floor + 0.216], [r - 1.561, floor + 0.216]],
    0.104, z + 0.322, z + 0.444, glow, seal)
  const n = Math.ceil((r - l) / (fine ? 4.763 : mid ? 10.118 : 29.774))
  for (let i = 0; i <= n; i++) {
    const u = l + 0.281 + (r - l - 0.562) * i / n
    const width = i % 4 ? 0.136 : 0.314
    rail(front, [[u, floor + 0.179], [u, y + 0.057]], width, z - 0.271, z + 0.327, steel, leg, dark)
  }
}

export function filters(g: Works, theme: PortTheme, lod: number, width: number) {
  const d = plan(g, theme, lod, width + 45)
  const lift = (width + 14 - 22.67) * 0.496 - 4.474
  const edge = width * 0.942
  const gap = 9.863
  for (const side of signed) {
    bed(d, side * 0.693 * width, 103.326, width * 0.153, 2 + side)
    bed(d, side * 0.227 * width, 106.822, width * 0.149, 5 + side)
  }
  guard(d, -edge, -lift - gap)
  guard(d, -lift + gap, lift - gap)
  guard(d, lift + gap, edge)
}
