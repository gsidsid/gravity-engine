import { assignVehicle, timetable } from '../port/traffic'
import { type Motion, type Yard, type Pose, slab, arc, marker, running } from '../port/fabrication'
import { motor, fleet } from '../motorpool/index'
import { outfit, type Station } from '../port/groundOps'
import { type Works, steel, carbon, tile, aluminium } from '../port/kit'
import { workfaces, circuits, vehicleLevel } from './plan'
import { random } from '../land/field'
import { ochre } from './metal'

export { circuits } from './plan'
// Vehicle colours and cargo are linked to unit serials. These remain
// stable when the camera changes level of detail in the middle of a turn.
const fleetBook = Array.from({ length: 21 }, (_, i) => fleet('copper', i))

function rack(g: Works, variant: number) {
  const paint = [0x966444, 0x585753, 0x987244, 0x666e69, 0x915338, 0x3f5356, 0xc5b08f]
  const rng = random(45 + variant * 311)
  const stacks = [1, 1, 2, 1, 3, 2, 2, 3, 1, 4]
  const ha = stacks[variant],
    hb = stacks[(variant * 3 + 2) % 10]
  slab(g, steel, [0, 0.27, 0], [5.7, 0.54, 16], 0.63)
  for (const s of [-1, 1]) {
    const x = s * 1.42
    for (let k = 0; k < (s === 1 ? ha : hb); k++) {
      const y = 1.91 + 2.74 * k
      const n = (variant + k) % 5 === 1 ? 2 : 1
      for (let j = 0; j < n; j++) {
        const l = 12.7 / n,
          z = (j + 0.5) * l - 6.35,
          m = paint[Math.floor(rng() * paint.length)]
        g.box(m, [x, y, z], [2.69, 2.61, l - 0.17], 0.115)
        g.face(
          variant % 3 ? tile.container : tile.service,
          x + s * 1.361,
          y,
          z,
          l - 0.51,
          2.28,
          s,
          0xf8e7d9,
        )
        for (const t of [-1, 1]) {
          g.box(carbon, [x, y, z + t * (l / 2 - 0.17)], [2.71, 2.69, 0.19])
          g.box(m, [x, y, z + t * (l / 2 - 0.12)], [2.39, 2.48, 0.225])
          if (n === 1)
            for (const u of [-1, 1])
              g.box(steel, [x + u * 0.66, y, z + t * (l * 0.5 + 0.01)], [0.104, 2.51, 0.109])
        }
        if (k === (s === 1 ? ha : hb) - 1) g.roof(tile.rib, x, y + 1.325, z, 2.61, l - 0.43, m)
      }
    }
  }
  for (const z of [-7.26, 7.26]) {
    g.box(steel, [0, 0.59, z], [5.49, 0.19, 0.65])
    if (variant % 3 === 1) g.lamp([2.47, 0.83, z], 0xffa348, 1.3)
  }
}

function padLighting(g: Works) {
  const r = 39.8
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    g.lamp([x, 0.101, z], i % 3 ? running : arc, 1.93)
    g.box(steel, [x, 0.045, z], [0.58, 0.087, 0.58], 0.04)
    g.roof(i % 3 ? tile.light : tile.ice, x, 0.098, z, 0.447, 0.447)
  }
  for (const s of [-1, 1]) {
    for (let i = -34; i <= 34; i++) {
      const z = i * 41.4
      if (Math.abs(z) < 50) continue
      g.lamp([s * 37, 0.1, z], i % 5 ? running : arc, 2.7, 3 + (i + 34) / 70)
      g.lamp([s * 48.2, 0.1, z], 0xf09f5b, 1.98)
    }
    // Freestanding lighting rigs for the dispatch yard.
    for (let i = -6; i <= 6; i++) {
      const z = i * 45
      g.box(carbon, [s * 77, 0.49, z], [1.44, 0.94, 1.43], 0.16)
      g.pipe(aluminium, [s * 77, 0.92, z], [s * 77, 11, z], 0.179, 9, 0.093)
      g.beam(ochre, [s * 77, 9, z], [s * 75, 12, z], 0.21)
      g.box(steel, [s * 75, 12, z], [1, 0.63, 2.83])
      g.face(tile.light, s * 74.48, 12, z, 2.7, 0.43, -s)
      g.lamp([s * 74.38, 11.82, z], running, 3.81)
      g.lamp([s * 75, 12.62, z], marker, 1.39, 1)
    }
  }
}

// Site units stay in their own cells. The same footprint list paints the
// marshalling boxes on the physical apron and places the task equipment.
export function loadingDocks() {
  const racks: Pose[][] = Array.from({ length: 10 }, () => [])
  const bays: Station[] = []
  const waiting: Pose[][] = fleetBook.map(() => [])
  const rng = random(747)
  for (const [i, [x0, z0, n, m, dx, dz]] of workfaces.entries()) {
    for (let r = 0; r < m; r++)
      for (let c = 0; c < n; c++) {
        const x = x0 + c * dx,
          z = z0 + r * dz
        const draw = rng(),
          k = Math.floor(rng() * 4),
          turn = (i + r) % 2 ? 2 : 0
        if ((r % 5 === 3 && m > 6) || (c % 6 === 4 && n > 9)) continue
        if (c === 0 && r === 0) {
          bays.push(['gate', x, 0, z, turn, k])
          continue
        }
        if ((draw < 0.39 && i !== 3 && i !== 7) || draw < 0.16) {
          const role = (['work', 'pump', 'lift', 'cargo'] as const)[(r + c + i + k) % 4]
          bays.push([role, x, 0, z, turn, k])
          if (i < 4 || rng() > 0.48) {
            bays.push(['crew', x + 5.67, 0, z + (k === 2 ? -2.24 : (k - 2) * 1.65), -1, k])
            if (k === 2) bays.push(['crew', x + 5.74, 0, z + 2, -1, 0])
          }
        } else if (draw < 0.58) {
          const n = Math.floor(rng() * fleetBook.length)
          waiting[n].push([x - 3.09, vehicleLevel, z, turn + (rng() - 0.5) * 0.052])
          if ((r + c) % 3 === 0 && r % 3 !== 1) bays.push(['crew', x + 1.65, 0, z + 1, -1, k])
          if (r % 3 === 1) bays.push(['lift', x + 4.18, 0, z + 1, turn, (i + k) % 4])
        } else if (draw < 0.89) {
          racks[Math.floor(rng() * racks.length)].push([x - 3, 0, z, turn])
          if (draw < 0.78) racks[Math.floor(rng() * racks.length)].push([x + 4, 0, z, turn])
        }
      }
  }
  // Bankside power, hose work and slinging crews on the approach apron.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      if (s < 0 && i > 8) continue
      const z = 509 + i * 63
      bays.push(['gate', s * 81, 0, -z, s, i])
      if (s > 0 || i >= 5) bays.push(['pump', s * 92, 0, -z, s, i])
      if (i % 3) bays.push(['crew', s * 84, 0, -z + 6.15, -s, i])
    }
  }
  return { racks, bays, waiting }
}
export function transit(y: Yard) {
  const groups: Motion[][] = fleetBook.map(() => []),
    all: Motion[] = []
  const { racks, bays, waiting } = loadingDocks()
  for (const [k, [ring, speed, count, dir]] of circuits.entries()) {
    const t = timetable(ring, speed)
    for (let i = 0; i < count; i++) {
      const n =
        (i * [5, 13, 10, 4][k] + 3 * k + Math.floor(i / fleetBook.length) * 4) % fleetBook.length
      // A constant temporal gap follows the same braking profile as the
      // leader. Stagger the opposing lanes for independent turnarounds.
      const offset = ((i + 0.21 * Math.sin(i * 2.65) + 0.117 * k + 0.083) * t.period) / count
      const at: Motion = (seconds) => {
        const p = t.at(dir * seconds + offset)
        if (dir < 0) p[3] = (p[3] ?? 0) + 2
        return p
      }
      assignVehicle(at, fleetBook[n].role, t.wheels(dir, offset), undefined, 'copper')
      groups[n].push(at)
      all.push(at)
    }
  }
  for (const [i, options] of fleetBook.entries()) {
    const key = 'Copper • ' + options.role + ' ' + i
    const parked = waiting[i].map((p) => () => p)
    y.motion(
      key,
      (g) => motor(g, options.role, { ...options, detail: 'road' }),
      ...groups[i],
      ...parked,
    )
    y.detail(key, (g) => motor(g, options.role, { ...options, detail: 'near' }), 68)
    for (const [x, h, z, turn = 0] of waiting[i])
      y.imprints.push([x, h, z, turn, 3.42, options.role === 'carrier' ? 12.6 : 9.6])
  }
  for (const [i, units] of racks.entries()) {
    y.order('Copper • stack ' + i, (g) => rack(g, i), ...units)
    for (const [x, h, z, turn = 0] of units) y.imprints.push([x, h, z, turn, 6.2, 17.5])
  }
  outfit(y, 'copper', bays)
  padLighting(y.lights)
  return all
}
