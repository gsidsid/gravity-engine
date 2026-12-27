import { rise, stands, type receiving, type Stand } from '../berths/operations'
import type { PortTheme } from '../berths/reserve'
import { finishes, type Paint } from '../berths/markings'
import type { Works } from '../port/kit'
import { formedTube, metal } from '../port/metalwork'
import { label, legend } from '../port/legends'
import type { Pose, Yard } from '../port/fabrication'
import { technician } from '../port/crew'
import { casing, both, foundry, lamp, louvers, steel, iron, black, rail, type Stock } from './stock'
import {
  arch,
  bridge,
  bridgePlate,
  control,
  crown,
  floorFoot,
  officeY,
  rim,
  sill,
  windowGlass,
  skyGlass,
} from './shaft'
import { stair, landing, access, lockFace } from './transfer'
import { conditioning, header, manifold, risers } from './plant'

export function lining(w: Works, p: Paint) {
  // The inner steel liner closes all four corners behind the winch tracks.
  for (const s of both) {
    w.box(p.inset, [s * 69, 48.2, 0], [8, 96.4, 129.6])
    w.box(p.spine, [0, 49, s * 71], [130.26, 98, 13.9])
    w.g.box(iron, [s * 64.572, 47.396, 0], [1.079, 94.791, 104.088])
    for (const x of [-56, 56]) {
      w.g.box(black, [x, 47.03, 63.972 * s], [8.674, 94.064, 0.379])
      w.g.box(steel, [x, 42.182, 63.509 * s], [4.169, 83.63, 0.806])
    }
    for (const u of both) w.g.box(iron, [63.148 * s, 35.64, 63.759 * u], [3.916, 71.28, 2.822])
  }
}

// Each fabrication drawing looks out of a wall along +Z. Both face width
// and height are true metres, so moving to a different bay never stretches
// a door, tread, lens or graphic.
export function station(b: Stand, wall: number, u = 0, y = 0, d = 0, turn = 0): Pose {
  const a = [1, 0, -1, 0][wall],
    q = [0, 1, 0, -1][wall]
  return [b.x + a * u + q * (d - 64), y, b.z + a * (d - 64) - q * u, wall + turn]
}

function belt(w: Works, p: Stock, fine: boolean, high: boolean) {
  if (high) sill(w, p, fine)
  else w.heatedFloor(() => floorFoot(w, p, fine))
  arch(w.g, p, fine, high)
  header(w, p, high, fine)
  const g = w.g
  // Soffit of the crew entrance and a fire-rated utilities cabinet.
  casing(g, p.walls, [15.426, 2.736, 0.064], 6.617, 5.419, 0.79, 0.328, fine)
  g.box(iron, [15.429, 3.792, 1.176], [7.037, 0.501, 2.832])
  lamp(w, [15.433, 3.433, 2.111], 3.169, p.wash, 1.937, fine)
  louvers(g, [15.441, 4.689, 0.411], 5.741, 0.953, fine)
  casing(g, p.shell, [25.871, 5.437, 0.717], 11.476, 10.911, 1.791, 0.33, fine)
  louvers(g, [25.876, 7.071, 1.618], 9.86, 5.322, fine)
  g.box(iron, [25.878, 4.214, 1.669], [10.746, 0.628, 0.381])
  for (const sign of both) {
    const x = 25.871 + sign * 4.114
    g.box(steel, [x, 2.061, 1.664], [0.175, 3.729, 0.126])
    g.box(p.safety, [x, 3.276, 1.729], [0.178, 0.742, 0.034])
  }
  // Continuous service frame for the crew walk. The shutter release
  // and dispatch cables run in trays on the back wall behind the stairs.
  for (const x of [-45.26, -31.817, -18.954]) {
    g.box(black, [x, 6.323, 0.112], [1.472, 12.636, 0.812])
    g.box(p.walls, [x, 5.431, 0.551], [1.194, 10.836, 0.231])
    g.box(steel, [x, 3.636, 0.669], [0.122, 6.876, 0.081])
  }
  g.box(p.shell, [-32.083, 9.903, 0.396], [27.337, 1.614, 1.024])
  g.box(iron, [-32.081, 9.444, 1.027], [27.334, 0.31, 0.895])
  for (const x of [-42.659, -32.532]) {
    g.beam(steel, [x, 8.76, 3.083], [x, 10.332, 0.596], 0.164, 0.156)
    g.box(iron, [x, 10.202, 0.678], [0.651, 0.796, 0.844])
  }
  for (const x of [-43.186, -32.967]) {
    g.box(iron, [x, 6.548, 0.558], [0.381, 3.628, 0.703])
    g.box(p.accent, [x, 6.521, 0.906], [0.189, 3.429, 0.111])
  }
  for (const y of [1.072, 1.486, 1.894]) {
    g.pipe(
      y === 1.486 ? p.accent : p.pipe,
      [-44.759, y, 0.557],
      [-31.896, y, 0.557],
      0.149,
      fine ? 12 : 6,
    )
  }
  if (fine) {
    for (const y of [5.874, 6.336, 6.797]) {
      formedTube(
        g,
        y === 6.797 ? p.safety : steel,
        [
          [-29.211, y, -0.233],
          [-29.211, y, 0.651],
          [-16.581, y, 0.651],
          [-16.581, y, -0.233],
        ],
        0.13,
        0.415,
        10,
      )
      for (const a of [-26.411, -23.519, -20.242]) g.box(iron, [a, y, 0.492], [0.197, 0.345, 0.706])
    }
    for (const s of both) {
      const a = 15.42 + s * 2.277
      g.box(iron, [a, 1.656, 0.561], [0.818, 3.316, 0.457])
      g.box(steel, [a, 1.643, 0.813], [0.589, 2.97, 0.101])
      g.box(p.shell, [a, 1.846, 0.91], [0.173, 1.973, 0.139])
      g.box(metal.optic(p.signal), [a, 2.489, 0.981], [0.082, 0.305, 0.031])
      g.box(p.shell, [a, 1.009, 1.178], [0.547, 1.968, 0.623], 0.047)
      g.box(p.accent, [a, 1.773, 1.511], [0.529, 0.168, 0.051])
    }
  }
  // Tie the rear chase into the slab behind the upper transfer gallery.
  if (!high) {
    g.box(black, [0, 22.259, 0.012], [35.191, 11.434, 0.569])
    // Opposed bridge legs meet the continuous fascia of the service
    // mezzanine at both ends. Their loads return into the portal shoulders.
    for (const s of both) {
      const x = 18.371 * s
      g.box(iron, [x, 20.467, 0.756], [1.18, 17.283, 1.68])
      g.beam(
        p.frost ? p.neutral : p.walls,
        [x, 28.577, 1.527],
        [s * 12.917, 15.637, 1.527],
        1.499,
        2.762,
      )
      g.beam(p.accent, [x, 28.577, 2.892], [s * 12.917, 15.637, 2.892], 0.218, 0.091)
      g.box(black, [x, 28.144, 1.673], [2.861, 1.145, 2.731])
      for (const y of [18.132, 19.216, 25.177, 26.263]) {
        if (fine)
          g.pipe(
            y === 18.132 ? p.accent : p.pipe,
            [s * 1.19, y, 0.997],
            [s * (y > 20 ? 16.477 : 13.861), y, 0.997],
            0.368,
            fine ? 12 : 7,
          )
        else g.box(y === 18.132 ? p.accent : p.pipe, [s * 7.611, y, 0.997], [12.717, 0.721, 0.719])
        if (fine) for (const a of [3.577, 11.88]) g.box(iron, [s * a, y, 0.691], [0.26, 0.851, 1.314])
      }
    }
    g.box(p.shell, [0, 22.121, 1.429], [22.33, 4.71, 2.047])
    casing(g, black, [0, 22.17, 2.478], 15.187, 4.096, 0.347, 0.505, fine)
    // The directional plate is fitted by the survey below.
    for (const s of both) {
      g.box(iron, [s * 1.332, 22.279, 0.731], [1.144, 10.967, 1.724])
      g.box(steel, [s * 9.537, 22.178, 2.263], [2.964, 4.033, 0.581])
      g.box(black, [s * 9.53, 22.228, 2.56], [2.681, 3.573, 0.16])
      for (let k = 0; k < 5; k++)
        g.box(k < 3 ? p.accent : iron, [s * 9.514, 20.986 + 0.606 * k, 2.649], [2.215, 0.477, 0.063])
    }
    lamp(w, [0, 24.727, 2.405], 11.178, 0xffe0ab, 3.789, fine)
  }
}

function ductWalk(w: Works, p: Stock, fine: boolean) {
  // The maintenance crosswalk starts in the machinery room behind the
  // plant and continues over the entire bank of strainers.
  const g = w.g
  g.box(iron, [0, 11.946, 1.637], [37.416, 0.902, 3.67])
  g.box(steel, [0, 12.297, 3.43], [37.529, 0.193, 0.183])
  rail(g, [-18.312, 12.411, 3.289], [18.312, 12.411, 3.289], fine, p.safety)
  for (const s of both) {
    lamp(w, [s * 8.861, 11.389, 2.796], 6.562, p.wash, 3.19, fine)
    g.beam(p.walls, [s * 16.914, 8.468, 0.21], [s * 16.914, 11.616, 2.95], 0.536, 0.798)
  }
}

// Use the presentation clock that runs after the physics tick freezes
// on contact. Never deploy on an unattended raised lift or while a ship
// can enter the clear 120 m square. Reverse seeks work without state.
export function reach(state: ReturnType<typeof receiving>, b: Stand, time: number) {
  const active = state.signal
  if (active?.bay !== b || active.phase !== 'Secured' || state.at(b.ordinal - 1).lift !== 1) return rim
  const t = Math.max(0, Math.min(1, (active.seconds - time - 11.76) / 1.87))
  return rim + (bridge - rim) * t * t * (3 - 2 * t)
}

export function galleries(yard: Yard, theme: PortTheme, state: ReturnType<typeof receiving>) {
  const lanes = stands(theme).filter((b) => b.type === 'bay' && !b.capital)
  if (!lanes.length) return
  const p = foundry(finishes[theme])
  type Drawing = (w: Works, p: Stock, fine: boolean) => void
  const install = (name: string, draw: Drawing, distance: number, ...poses: Pose[]) => {
    const part = 'Dockworks • ' + name
    yard.order(
      part,
      (g) => {
        g.smallEquipment = true
        draw(g, p, false)
      },
      ...poses,
    )
    if (distance)
      yard.detail(
        part,
        (g) => {
          g.smallEquipment = true
          draw(g, p, true)
        },
        distance,
      )
  }
  const floors = [0.08, rise + 0.08]
  const repeated = (wall: number, high: boolean, b: Stand) => {
    const h = floors[+high]
    const at = (x = 0, y = 0, z = 0, turn = 0) => station(b, wall, x, h + y, z, turn)
    const end = wall % 2 === 0
    if (!high) {
      const id = [label.identity, label.stairs, label.transit, label.return][wall]
      install(
        'sign ' + id,
        (g) => legend(g.g, id, [0, 0, 0], 14.537, 3.638, 0.229),
        0,
        at(0, 22.176, 2.666),
      )
    }
    if (!high && !end && p.frost) install('watch gallery glass', skyGlass, 0, station(b, wall))
    if (!high)
      install(
        end ? 'transom' : 'intake',
        (g, p, fine) => crown(g, p, end, fine),
        137,
        station(b, wall, 0, 0, 0),
      )
    install(high ? 'transfer' : 'pits', (g, p, fine) => belt(g, p, fine, high), 94, at())
    if (high || end) {
      install('freight', lockFace, 44, at())
      install('dispatch', control, 53, at(0, officeY))
      install('dispatch glass', windowGlass, 0, at(0, officeY))
      if ((wall + b.ordinal + Number(high)) % 2)
        install(
          'controller',
          (g, p, fine) => technician(g, p.frost ? 'frost' : 'copper', 2, fine),
          14,
          at(2.77, officeY + 1.097, 1.968, 0.147),
        )
    } else {
      install('plant', conditioning, 65, at())
      install('strainer service', ductWalk, 68, at())
    }
    install('crew threshold', access, 24, at(15.429, 0, 0.455))
    install('stair', stair, 58, at())
    install('crew threshold', access, 24, at(-38.115, landing, 0.047))
    install('isolation', manifold, 23, at(25.87, 0, 1.619))
    install(
      high ? 'transfer risers' : 'pit risers',
      (g, p, fine) => risers(g, p, fine, high),
      53,
      at(39.621),
    )
    // One observer per occupied crossing. Keep the tread and doorway clear.
    if ((wall + b.ordinal + Number(high)) % 3 === 0)
      install(
        'inspector',
        (g, p, fine) => technician(g, p.frost ? 'frost' : 'copper', 1, fine),
        18,
        at(-34.113, landing, 2.473, 0.094),
      )
  }
  for (const b of lanes)
    for (const wall of [0, 1, 2, 3]) {
      repeated(wall, false, b)
      repeated(wall, true, b)
      yard.motion(
        'Dockworks • loading bridge',
        (w) => w.heatedFloor(() => bridgePlate(w, p)),
        (time) => station(b, wall, 0, rise + 0.08, reach(state, b, time)),
      )
    }
}
