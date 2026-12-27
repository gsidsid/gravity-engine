import { stain } from './stain.ts'
import { metal } from '../../../port/metalwork'
import { tile } from '../../../port/kit'
import { cross, sub, unit, type Coating, type V } from '../../../vessel/geometry'
import { ash, chalk, front, pewter, pitch, rubber, sides, type Site, up } from './commons.ts'
import { brass, label, screw, tint, zinc } from './fabric.ts'

const deep = metal.glass(0x426066)
const mirror = metal.glass(0x536868)
const spume = metal.glass(0x9faeaa)
const current = metal.glass(0x657877)
const back = -0.829
const crest = 0.834
const speed = 0.87
const gravity = 9.81
const fall = 0.31
const time = Math.sqrt((2 * (fall + 0.022)) / gravity)

type Weir = { x: number; y: number; z: number; r: number; stage: number }

// A single tangent-continuous indexed surface from the splash zone over
// the knife edge to the next basin. Beyond the lip each ribbon follows
// ballistic free fall from its local discharge speed. The last few mm
// enter the pool below. This is a static geometry snapshot.
function discharge({ g, fine, ice }: Site, { x, y, z, r, stage }: Weir) {
  const nx = fine ? 52 : 12,
    nz = fine ? 21 : 5,
    nf = stage === 3 ? 0 : fine ? 9 : 3
  const stride = nx + 1
  const sheet: V[] = [],
    colors: Coating[] = []
  for (let j = 0; j <= nz + nf; j++) {
    const t = (j > nz ? (j - nz) / nf : 0) * time
    const z0 = back + ((crest - back) * Math.min(j, nz)) / nz
    for (let i = 0; i <= nx; i++) {
      const local = r * ((2 * i) / nx - 1)
      const wave = Math.cos(14.8 * local + 8.9 * z0) * Math.sin(29 * z0 - 15 * local + stage * 0.71)
      const swell = Math.sin(local * 37.4 + z0 * 4.6) * Math.sin(local * 11.5 + z0 * 19.2)
      const distance = stage
        ? Math.abs(z0 - back - 0.218 + 0.021 * wave)
        : Math.hypot(z0 + 0.234, local - 0.438 * Math.max(-2, Math.min(2, Math.round(local / 0.438))))
      const ripple = Math.exp(-distance * 5)
      const breaking = Math.cos(distance * 47.6 + 0.55 * swell) * ripple
      const h = ice ? 0.006 : 0.01
      const dy = h * (wave * 0.36 + swell * 0.28 + 1.576 * breaking)
      const dz = t * (speed + 0.042 * Math.sin(local * 37.2) + 0.046 * Math.cos(local * 6.6))
      sheet.push([x + local, y + dy - gravity * t * t * 0.5, z + z0 + dz])
      const foam = ripple * 0.73 + breaking * 0.26 + 0.17 * wave + 0.102 * swell
      let coat = deep
      if (t) {
        const fork = Math.cos(local * 27.1 + 2.7 * t) * 0.46 + Math.cos(local * 61.3 + 4.9 * t) * 0.37
        coat =
          fork > 0.56 || t > time * 0.88 ? spume : fork > 0.16 ? current : fork < -0.53 ? mirror : deep
      } else if (foam > 0.42) coat = spume
      else if (foam > 0.31 || wave > 0.76) coat = current
      else if (foam > 0.18 || swell > 0.65) coat = mirror
      colors.push(coat)
    }
  }
  const start = g.pos.length / 3
  for (let k = 0; k < sheet.length; k++) {
    const i = k % stride
    const tx = sub(sheet[i < nx ? k + 1 : k], sheet[i ? k - 1 : k])
    const tz = sub(
      sheet[k + stride < sheet.length ? k + stride : k],
      sheet[k >= stride ? k - stride : k],
    )
    g.vertex(sheet[k], unit(cross(tz, tx)), colors[k])
    if (i && k >= stride) {
      const q = start + k
      g.idx.push(q - stride - 1, q - stride, q - 1, q - 1, q - stride, q)
    }
  }
  if (fine) {
    // Facets of aerated water are rooted in a moving crest. Their return
    // tapers with the current and breaks up the specular lines at the lip.
    const crestPaint = metal.ceramic(0xa8b3ae)
    for (let i = 2; i < nx - 1; i++) {
      const random = Math.sin(i * 113.472 + stage * 1.826),
        row = 3 + Math.round(random)
      if (random > -0.537 && stage) {
        const [sx, sy, sz] = sheet[row * stride + i]
        const scale = 0.01 + 0.013 * (random + 0.537)
        g.face(
          [
            [sx, sy, sz],
            [sx + scale, sy + 0.018, sz + 0.012],
            [sx + 0.042, sy + 0.009, sz + 0.025],
            [sx + 0.034, sy - 0.008, sz + 0.017],
          ],
          i % 3 === 0 ? mirror : crestPaint,
          [0, 1, 1],
        )
      }
      if (!nf || random < 0.134) continue
      const k = nz + 1 + Math.floor(random * 2)
      const p = sheet[k * stride + i],
        q = sheet[(k + 1) * stride + i]
      const t = sheet[(k + 3) * stride + i]
      g.face(
        [p, [p[0] + 0.011, p[1] + 0.007, p[2] + 0.004], [q[0] + 0.009, q[1], q[2] + 0.008], q],
        current,
        [0, 1, 1],
      )
      g.face(
        [q, [q[0] + 0.009, q[1], q[2] + 0.008], [t[0] + 0.004, t[1], t[2] + 0.004], t],
        mirror,
        [0, 0, 1],
      )
    }
  }
  // Only the part that clears the weir has a visible underside. Return
  // the film at each edge so that a grazing view cannot see through it.
  for (const s of sides)
    for (let j = nz; j < nz + nf; j++) {
      const k = j * stride + (s < 0 ? 0 : nx)
      const a = sheet[k],
        b = sheet[k + stride]
      const inner = (p: V): V => [p[0], p[1] - 0.016, p[2] - 0.021]
      g.face([a, b, inner(b), inner(a)], mirror, [s, 0, 0])
    }
  if (fine) {
    // Leaving a band of turbulent crests below the drop helps convey
    // scale. Their centres follow the stream and never leave the surface.
    for (let i = 0; i < (stage ? 13 : 5); i++) {
      const dx = stage ? (i - 6) * r * 0.137 : i * 0.438 - 0.876
      const dz = stage ? -0.608 + 0.029 * Math.sin(i * 3.59) : -0.234
      const radius = stage ? 0.047 + 0.021 * Math.sin(i * 2.367) : 0.079
      g.turn(
        i % 3 === 1 ? spume : current,
        [x + dx, y, z + dz],
        [
          [-0.022, radius * 1.21],
          [0.007, radius],
          [0.018, radius * 0.523],
          [0.02, 0],
        ],
        7,
        up,
      )
    }
  }
}

function race(s: Site, weir: Weir) {
  const { g, m, ice, fine, slab } = s
  const { x, y, z, r, stage } = weir
  const shell = ice ? m.panel : stage % 2 ? tint(slab, -11) : slab
  const stone = ice ? zinc : tint(slab, 9)
  // Inset precast wall on the continuous service plinth, with an isolated
  // stainless-steel liner. Set the weir below the running surface to expose
  // the parabolic sheet to light from the sides.
  g.loft(
    shell,
    [
      [0.041, 0.768, r + 0.073, 0.104],
      [0.097, 0.794, r + 0.122, 0.084],
      [y - 0.198, 0.807, r + 0.122, 0.066],
      [y - 0.145, 0.815, r + 0.153, 0.068],
    ],
    [x, 0, z],
    up,
  )
  g.box(pitch, [x, y - 0.118, z], [(r + 0.057) * 2, 0.115, 1.636])
  g.box(m.trim, [x, y - 0.06, z + 0.806], [2 * r + 0.074, 0.066, 0.063])
  g.box(m.glass, [x, y - 0.079, z + 0.237], [2 * r, 0.074, 1.134])
  for (const side of sides) {
    const u = x + side * (r + 0.079)
    // Two-part coping over a soft seal. The underside has a dark drip
    // groove and each end plate tucks behind the next coping.
    g.loft(
      m.panel,
      [
        [y - 0.216, 0.785, 0.095, 0.034],
        [y + 0.067, 0.815, 0.096, 0.039],
      ],
      [u, 0, z],
      up,
    )
    g.box(rubber, [u, y + 0.077, z], [0.213, 0.037, 1.624])
    g.box(zinc, [u, y + 0.088, z], [0.236, 0.014, 1.607])
    const blocks = fine ? 3 : 1
    for (let i = 0; i < blocks; i++) {
      const step = 1.642 / blocks,
        dz = z + (i - (blocks - 1) * 0.5) * step
      g.loft(
        i === 1 ? tint(stone, -5) : stone,
        [
          [y + 0.092, step * 0.5 - 0.006, 0.123, 0.019],
          [y + 0.141, step * 0.5 - 0.006, 0.124, 0.023],
          [y + 0.152, step * 0.5 - 0.016, 0.109, 0.017],
        ],
        [u, 0, dz],
        up,
      )
    }
    if (fine) {
      for (const a of sides) {
        g.box(zinc, [u + side * 0.084, y - 0.087, z + a * 0.702], [0.058, 0.129, 0.102], 0.011)
        const pin = u + side * 0.112
        g.pipe(
          pewter,
          [pin - side * 0.009, y - 0.088, z + a * 0.702],
          [pin + side * 0.018, y - 0.088, z + a * 0.702],
          0.019,
          6,
        )
      }
      // Waterline and the dark reveal at the bottom of the coping.
      g.box(pitch, [u - side * 0.095, y + 0.017, z], [0.016, 0.028, 1.556])
      g.box(brass, [u + side * 0.098, y + 0.046, z], [0.023, 0.019, 1.51])
      g.box(rubber, [u + side * 0.043, 0.122, z], [0.032, 0.054, 1.467])
      if (stage < 3) {
        g.box(pitch, [u + side * 0.041, y - 0.299, z], [0.028, 0.163, 1.289])
        for (let j = 0; j < 8; j++)
          g.box(ash, [u + side * 0.057, y - 0.314, z + (j - 3.5) * 0.146], [0.033, 0.136, 0.112])
      }
    }
    if (ice) {
      const px = u - side * 0.116
      g.pipe(m.glow, [px, y + 0.067, z - 0.787], [px, y + 0.067, z + 0.787], 0.018, fine ? 10 : 6)
      if (fine)
        for (const end of sides) {
          g.band(steel, [px, y + 0.067, z + end * 0.604], -0.045, 0.045, 0.034, 0.014, 0, 8, front)
        }
    }
    if (fine) {
      for (let j = 0; j < 3; j++) {
        const q = z + (j - 1) * 0.547
        stain(
          s,
          [u + side * 0.124, y + 0.132, q - 0.108],
          [0, -0.031, 0.149],
          [side, 0, 0],
          0.024,
          stage * 8 + j,
          'mineral',
        )
      }
      stain(
        s,
        [u - side * 0.002, y + 0.121, z + 0.815],
        [0.059, -0.016, 0],
        [0, 0, 1],
        0.018,
        stage + 13,
        'chips',
      )
    }
  }
  discharge(s, weir)
  if (ice && stage < 3) {
    // Serviceable expansion joints take the thermal load in the cold.
    const n = 2
    for (let j = 0; j < n; j++) {
      const dz = z + ((j - (n - 1) * 0.5) * 1.197) / n
      g.box(pewter, [x, y + 0.053, dz], [r * 2 + 0.054, 0.036, 0.029])
      if (fine) {
        g.box(pitch, [x, y + 0.065, dz], [r * 2 - 0.17, 0.013, 0.021])
        for (const side of sides)
          g.box(m.trim, [x + side * (r - 0.048), y + 0.051, dz], [0.083, 0.054, 0.086], 0.015)
      }
    }
  }
}
const steel = metal.satin(0x484e50)

function intake(s: Site, x: number) {
  const { g, m, fine } = s
  // Lift-out grille with a removable centre bridge. Keep the apertures open
  // down to the recessed black basket. No holes painted onto a slab.
  g.box(steel, [x, 0.289, 4.236], [4.071, 0.374, 0.229], 0.041)
  g.box(pitch, [x, 0.432, 3.995], [3.71, 0.044, 0.283])
  g.box(zinc, [x, 0.484, 4.244], [4.096, 0.061, 0.247], 0.017)
  const n = fine ? 54 : 16
  for (let j = 0; j < n; j++) {
    const u = ((j - (n - 1) * 0.5) * 3.552) / n
    g.box(j % 7 === 2 ? pewter : zinc, [x + u, 0.454, 3.994], [fine ? 0.032 : 0.084, 0.039, 0.299])
  }
  g.box(m.trim, [x, 0.458, 3.833], [3.61, 0.041, 0.047])
  g.box(pitch, [x, 0.302, 4.348], [3.894, 0.236, 0.037])
  for (const d of sides) {
    const end = x + d * 1.432
    g.box(m.panel, [end, 0.311, 4.366], [0.818, 0.168, 0.042], fine ? 0.015 : 0)
    g.box(m.glow, [end, 0.341, 4.388], [0.693, 0.031, 0.019])
    if (fine) {
      g.box(rubber, [end, 0.281, 4.388], [0.636, 0.037, 0.016])
      for (let j = -5; j <= 5; j++) g.box(zinc, [end + 0.052 * j, 0.28, 4.395], [0.019, 0.033, 0.014])
    }
  }
  g.box(brass, [x, 0.303, 4.372], [1.673, 0.281, 0.047], 0.017)
  g.box(steel, [x, 0.301, 4.394], [1.579, 0.224, 0.018])
  label(s, 'RIFT', [x - 0.128, 0.297, 4.403], 0.152, chalk)
  label(s, '03', [x + 0.499, 0.296, 4.403], 0.089, m.glow)
  if (fine) {
    for (const side of sides)
      for (const d of sides) screw(s, [x + side * 0.742, 0.301 + d * 0.077, 4.403], 0.014)
    stain(s, [x - 0.681, 0.234, 4.403], [0.147, 0.015, 0], [0, 0, 1], 0.047, 54, 'chips')
    for (const d of sides) {
      stain(s, [x + d * 1.256, 0.327, 4.387], [0.013, -0.068, 0], [0, 0, 1], 0.113, 22 + d, 'mineral')
      stain(s, [x + d * 1.576, 0.318, 4.387], [-0.013, -0.061, 0], [0, 0, 1], 0.078, 41 + d, 'runoff')
    }
    for (let i = 0; i < 3; i++)
      g.box(m.glow, [x - 0.629 + i * 0.056, 0.297, 4.405], [0.023, 0.131 - i * 0.034, 0.013])
    for (let i = 0; i < 7; i++)
      g.box(brass, [x + 0.208 + i * 0.022, 0.297, 4.407], [0.006, 0.106, 0.015])
  }
}

export function flume(s: Site, x: number) {
  const { g, w, m, fine } = s
  g.loft(
    ash,
    [
      [0, 3.384, 2.314, 0.083],
      [0.057, 3.367, 2.316, 0.085],
    ],
    [x, 0, 1.037],
    up,
  )
  for (const d of sides) {
    const u = x + d * 2.231
    g.box(m.frame, [u, 0.073, 1.03], [0.154, 0.043, 6.536])
    g.box(m.trim, [u + d * 0.079, 0.093, 1.028], [0.024, 0.033, 6.478])
    if (fine)
      for (let j = 0; j < 10; j++) {
        const z = 1.035 + (j - 4.5) * 0.629
        w.roof(tile.grating, u, 0.095, z, 0.128, 0.596, 0x919a98)
        g.box(pewter, [u, 0.094, z + 0.311], [0.141, 0.021, 0.031])
      }
  }
  for (let i = 0; i < 4; i++)
    race(s, { x, z: -1.58 + 1.658 * i, y: 1.36 - i * fall, r: 1.463 + 0.163 * i, stage: i })
  intake(s, x)
}
