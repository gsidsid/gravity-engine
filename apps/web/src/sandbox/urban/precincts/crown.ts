import { relay } from '../../citykit/stackskin/relay'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y, Z } from '../../vessel/geometry'
import { type Drawing, type Use, sides, down, lift, seal, zinc } from './drawing'
import { elevation } from './elevation'

const water = metal.glass(0x2f5b66)
const loam = metal.grit(0x433d32)
const young = metal.grit(0x788e57)
type Plant = 'court' | 'baths' | 'studio' | 'screen' | 'stacks' | 'uplink' | 'relay'
type Deck = [x: number, y: number, z: number, u: number, v: number]

// The street-facing screen is part of the roof. The top of the safety
// rail clears each edge and returns on both sides of the maintenance walk.
function rail(d: Drawing, [x, y, z, u, v]: Deck) {
  if (!d.mid) return
  const { t, box, p, ice, fine } = d
  const w = u - 1.89
  for (const s of sides) {
    const q = z + s * (v - 0.81)
    box(d.shade, x, y + 0.164, q, 2 * w, 0.342, 0.51)
    box(ice ? p.shell : zinc, x, y + 1.286, q, 2 * w + 0.148, 0.134, 0.143)
    const n = Math.ceil(w * (fine ? 0.63 : 0.283))
    for (let j = 0; j <= n; j++) {
      const a = x + (2 * j / n - 1) * w
      box(p.frame, a, y + 0.806, q, 0.14, 0.977, 0.172)
    }
    if (ice) t.face([[x - w, y + 1.239, q], [x + w, y + 1.239, q],
      [x + w, y + 0.301, q], [x - w, y + 0.301, q]], p.glass, [0, 0, s])
    else if (fine) box(p.rib, x, y + 0.819, q, w * 2, 0.06, 0.069)
    box(p.frame, x + s * w, y + 1.29, z, 0.147, 0.149, v * 2 - 1.7)
    const m = Math.ceil(v * 0.31)
    for (let i = 1; i < m; i++)
      box(d.rib, x + s * w, y + 0.63, z + (v - 0.81) * (2 * i / m - 1), 0.141, 1.28, 0.173)
  }
}

// Constructed greywater beds with folded sprays of foliage. Mature leaves
// and new shoots have different inclination, length, thickness and finish.
function bed(d: Drawing, x: number, y: number, z: number, w: number, row: number) {
  const { t, box, mid, fine, ice, dry } = d
  const end = w / 2
  const h = ice ? 1.08 : 0.736
  box(d.shell, x, y + h / 2 - 0.019, z, w, h + 0.026, 3.867, mid ? 0.182 : 0)
  box(loam, x, y + h - 0.026, z, w - 0.691, 0.123, 3.27)
  if (!mid) return
  for (const s of sides)
    box(d.rib, x, y + h + 0.061, z + s * 1.637, w - 0.511, 0.203, 0.207)
  const n = Math.max(3, Math.round(w / (fine ? 2.84 : 4.08)))
  for (let j = 0; j < n; j++) {
    const phase = row * 1.12 + j * 7.251
    const a = x + (end - 1.381) * (2 * j / (n - 1) - 1)
    const b = z + Math.cos(phase) * 0.236
    const root: V = [a, y + h + 0.012, b]
    const length = dry ? 0.78 : ice ? 0.653 : 1.22
    for (let k = 0; k < (fine ? 13 : 6); k++) {
      const angle = phase + k * 2.398
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const r = 0.583 + 0.411 * Math.sin(k * 0.981 + 0.22 * phase)
      const h = length * (1.861 - r + 0.194 * Math.sin(phase + k * 2.1))
      const tip: V = [a + dx * r, root[1] + h, b + dz * r]
      const flank = dry ? 0.131 : fine ? 0.221 : 0.32
      const knee = (s: number): V =>
        [a + dx * r * 0.48 + s * dz * flank, root[1] + h * 0.713, b + dz * r * 0.48 - s * dx * flank]
      const skin = !dry && k % 4 === 2 ? young : d.leaf
      // Fold about the midrib. The two leaves of the fold do not occupy
      // the same plane, and the inner edge is still visible from above.
      const midrib: V = [a + dx * r * 0.694, root[1] + h * 0.703, b + dz * r * 0.694]
      for (const side of sides) {
        const edge = knee(side)
        const n: V = [side * dz, 0.32, -side * dx]
        t.face([root, edge, midrib], skin, n)
        t.face([midrib, edge, tip], skin, n)
      }
    }
  }
}

// The baths open outdoors in the temperate city. Winter roofs carry
// enclosed north lights. Desert basins have separate louvred shade beams.
function terrace(d: Drawing, deck: Deck, pool: boolean) {
  const [x, y, z, u, v] = deck
  const { p, box, fine, mid, ice, dry } = d
  const w = u - 3.52, depth = v - 2.52
  if (pool) {
    box(d.rib, x, y + 0.392, z, 2 * w, 0.812, depth * 1.88, mid ? 0.337 : 0)
    box(ice ? p.glass : water, x, y + 0.734, z, 2 * w - 1.34, 0.245, depth * 1.88 - 1.52)
    if (mid) for (const s of sides) {
      box(d.accent, x, y + 0.883, z + s * (depth * 0.94 - 0.452), 2 * w - 0.821, 0.183, 0.291)
      if (fine) for (let j = 1; j < 6; j++)
        box(zinc, x + s * (w - 0.437), y + 0.789, z + (j - 3) * 1.027, 0.281, 0.08, 0.049)
    }
  } else {
    for (const s of sides) {
      const seat = z + s * (depth - 2.36)
      bed(d, x, y, seat, 2 * w - 0.668, s + d.id)
      if (mid) box(ice ? d.rib : d.shade, x, y + 0.357, seat - s * 2.421, w * 1.71, 0.731, 0.586)
    }
  }
  if (!ice && !dry) return
  const rise = pool ? 4.41 : 3.57
  const n = Math.max(2, Math.round(w / (fine ? 2.21 : 5.84)))
  for (const s of sides) {
    const line = z + s * depth
    box(d.rib, x, y + rise - 0.151, line, w * 2 + 0.19, 0.364, 0.336)
    for (let j = 0; j <= n; j++) {
      if (!mid && j > 0 && j < n) continue
      const a = x + (j * 2 / n - 1) * w
      box(p.frame, a, y + rise / 2, line, 0.269, rise + 0.032, 0.235)
    }
  }
  if (ice) box(p.glass, x, y + rise + 0.073, z, w * 2, 0.142, 2 * depth)
  const blades = dry && mid ? n * 2 : n
  for (let j = 0; j <= blades; j++) {
    const a = x + (j * 2 / blades - 1) * w
    box(ice ? p.shell : d.edge, a, y + rise + 0.111, z, ice ? 0.192 : w * 0.837 / blades, 0.352, depth * 2 + 0.222)
  }
}

// A bank of room-height roof lights, acoustic baffles or extraction
// plenums set on separate curbs. Changing climate changes the intake,
// snow cap, dust baffle and rain path independently of the room below.
function plant(d: Drawing, [x, y, z, u, v]: Deck, kind: 'studio' | 'screen' | 'stacks') {
  const { t, g, p, box, dry, ice, fine, mid } = d
  const n = Math.min(6, Math.max(2, Math.round(u / (kind === 'stacks' ? 9.65 : 7.34))))
  const pitch = (u - 3.41) * 2 / n
  const w = pitch * (kind === 'screen' ? 0.49 : 0.73)
  const depth = Math.min(23.174, (v - 3.03) * 1.8)
  const top = y + (kind === 'stacks' ? 5.81 : kind === 'studio' ? 3.81 : 4.27)
  const dark = kind === 'screen' ? d.shade : d.rib
  for (let j = 0; j < n; j++) {
    const a = x + (j + 0.5 - n / 2) * pitch
    const q = z + depth / 2
    const h = top - (kind === 'screen' && j % 2 === 1 ? 0.913 : 0)
    const m = kind === 'studio' ? p.glass : kind === 'stacks' ? d.rib : p.frame
    box(dark, a, (y + h) / 2 - 0.036, z, w, h - y + 0.028, depth, mid ? 0.302 : 0)
    box(ice ? p.shell : m, a, h - 0.081, z, w - 0.23, 0.474, depth - 0.237, fine ? 0.122 : 0)
    if (!mid) continue
    const l = a - w * 0.398, r = a + w * 0.398
    const front: V[] = [[l, h - 0.528, q + 0.02], [r, h - 0.528, q + 0.02],
      [r, y + 0.622, q + 0.02], [l, y + 0.622, q + 0.02]]
    if (kind === 'studio') t.face(front, p.glass, Z)
    else g.sheet(kind === 'screen' ? tile.rib : tile.vent, 0x8f948c, front, Z)
    if (dry) box(d.edge, a, h - 0.263, q + 0.444, w - 0.418, 0.361, 1.27, fine ? 0.102 : 0)
    if (ice) box(p.frame, a, h + 0.161, z, w * 0.381, 0.166, depth - 0.59)
    if (!fine) continue
    const count = Math.ceil(depth / 3.88)
    for (let k = 1; k < count; k++) {
      const v = q - k * depth / count
      box(d.rib, a, h + 0.188, v, w - 0.157, 0.165, 0.128)
    }
    for (const s of sides) {
      const b = a + s * (w * 0.5 - 0.53)
      box(d.accent, b, h - 0.532, q + 0.046, 0.174, 0.984, 0.109)
      box(d.signal, b, h - 0.455, q + 0.111, 0.103, 0.524, 0.047)
    }
  }
}

// A common, level service walk under two independent radio systems.
// The central arrester sets the exact aerial limit, including at distance.
function comms(d: Drawing, [x, y, z, u, v]: Deck, h: number, orbital: boolean) {
  const { box, p, mid, fine, ice, dry } = d
  const w = Math.min(u * 1.31, orbital ? 41.76 : 31.67)
  const depth = Math.min(v * 0.84, 10.15)
  const foot = y + 1.164
  box(d.shade, x, y + 0.54, z, w, 1.194, depth, mid ? 0.256 : 0)
  box(d.edge, x, foot - 0.123, z, w - 0.218, 0.246, depth - 0.211)
  const count = orbital ? 3 : 2
  for (let k = 0; k < count; k++) {
    const x0 = x + (k - (count - 1) / 2) * (w - 6.18) / (count - 1)
    const id = orbital ? (k === 1 ? 0 : 1) : (k + d.id) % 3
    relay(d.g, d.theme, d.lod, [x0, foot, z], h - foot - 0.792, id)
  }
  const a = z - depth * 0.37
  box(ice ? d.rib : zinc, x, (foot + h) / 2 - 0.136, a, 0.296, h - foot - 0.208, 0.29)
  box(d.signal, x, h - 0.19, a, 0.381, 0.38, 0.382)
  if (!mid) return
  const line = z + depth * 0.437
  const n = Math.floor(w / 4.389)
  for (let i = 0; i <= n; i++)
    box(p.frame, x + (2 * i / n - 1) * (w / 2 - 0.46), foot + 0.583, line, 0.128, 1.22, 0.129)
  box(dry ? d.edge : zinc, x, foot + 1.161, line, w - 0.718, 0.125, 0.144)
  if (fine) {
    box(p.frame, x, foot + 0.57, line, w - 0.731, 0.08, 0.077)
    for (const s of sides)
      box(p.flank, x + s * w * 0.309, foot + 0.536, line - 0.565, 2.019, 1.107, 0.875, 0.097)
  }
}

// All upper and lower edges share a single signed plan. Open bridges
// connect two occupied cores. A deck supporting another storey stays bare.
export function wing(
  d: Drawing,
  use: Use,
  l: number, r: number, back: number, front: number,
  floor: number, limit: number,
  roof?: Plant,
) {
  const { t, ice, dry, fine } = d
  const u = (r - l) / 2, v = (front - back) / 2
  const x = l + u, z = back + v
  const cut = Math.min(u * 0.145, v * 0.172, use === 'span' ? 0.861 : ice ? 1.916 : dry ? 1.365 : 1.655)
  const aerial = roof === 'relay' || roof === 'uplink'
  const head = roof === 'stacks' ? 6.23 : aerial ? (roof === 'uplink' ? 14.6 : 11.63) : roof ? 5.31 : 0
  const y = limit - head
  const base: V[] = [
    [l + cut, floor, front], [r - cut, floor, front],
    [r, floor, front - cut], [r, floor, back + cut],
    [r - cut, floor, back], [l + cut, floor, back],
    [l, floor, back + cut], [l, floor, front - cut],
  ]
  const top = base.map((q) => lift(q, y - floor))
  const inside: V = [x, floor, z]
  if (use === 'span' && floor > 0) t.face(base, d.shade, down)
  const finish = use === 'park' || use === 'atrium' ? d.shell : d.rib
  for (let j = 0; j < 8; j++) {
    const k = (j + 1) % 8
    if (!(j % 2)) {
      elevation(d, use, base[j], base[k], top[k], top[j], inside, j / 2)
      continue
    }
    const n: V = [top[j][2] - top[k][2], 0, top[k][0] - top[j][0]]
    t.face([base[j], base[k], top[k], top[j]], j & 2 ? d.shade : finish, n)
    if (!fine) continue
    const a = base[j], b = base[k]
    const point = (f: number, h: number): V => [
      a[0] + f * (b[0] - a[0]) + n[0] * 0.018, h, a[2] + f * (b[2] - a[2]) + n[2] * 0.018,
    ]
    t.face([point(0.331, floor + 0.673), point(0.685, floor + 0.673),
      point(0.685, y - 0.674), point(0.331, y - 0.674)], seal, n)
  }
  t.face(top, d.deck, Y)
  if (!roof) return
  const deck: Deck = [x, y, z, u, v]
  rail(d, deck)
  if (roof === 'relay' || roof === 'uplink') comms(d, deck, limit, roof === 'uplink')
  else if (roof === 'court' || roof === 'baths') terrace(d, deck, roof === 'baths')
  else plant(d, deck, roof)
}
