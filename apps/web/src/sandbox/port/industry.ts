import { type V, along } from '../vessel/geometry'
import {
  type Works,
  coat,
  steel,
  aluminium,
  concrete,
  cream,
  oxide,
  safety,
  carbon,
  blue,
  tile,
} from './kit'
import { screens, storage } from './layout'

export function barriers(g: Works) {
  for (const [x, z] of screens) {
    const s = Math.sign(x)
    const at = (b: number, h: number, a: number): V => [x + a * s, h, z + b]
    // Paired louver baffles carry the blast away from the service lanes.
    g.box(concrete, at(0, 0.338, 0), [3.974, 0.698, 39.12])
    for (let i = 0; i < 8; i++) {
      const b = -19.416 + i * 4.854
      for (let j = 0; j < 3; j++) {
        const h = 0.645 + j * 1.17,
          a = -1.266 + j * 0.588
        g.sheet(
          tile.rib,
          (i + j) % 4 ? aluminium : cream,
          [
            at(b, h + 1.043, a + 0.483),
            at(b + 4.816, h + 1.043, a + 0.483),
            at(b + 4.816, h, a),
            at(b, h, a),
          ],
          [-s, 0, 0],
        )
        g.sheet(
          0,
          steel,
          [
            at(b, h + 1.043, a + 0.547),
            at(b + 4.816, h + 1.043, a + 0.547),
            at(b + 4.816, h, a + 0.046),
            at(b, h, a + 0.046),
          ],
          [s, 0, 0],
        )
        g.beam(
          j < 2 ? steel : safety,
          at(b, h + 1.058, a + 0.522),
          at(b + 4.814, h + 1.058, a + 0.522),
          0.157,
        )
      }
    }
    for (let i = 0; i < 9; i++) {
      const b = -19.416 + i * 4.854
      g.beam(steel, at(b, 0.48, -1.346), at(b, 4.216, 0.496), 0.267)
      g.beam(blue, at(b, 4.16, 0.546), at(b, 0.419, 1.76), 0.279)
    }
  }
}

export const bleed: [number, number, number] = [-147, 74.2, 123]

export function transfer(g: Works) {
  const [x, z] = storage[1]
  // Two open fueling lanes, under one lifted service canopy. Low curbs
  // separate each flexible hose rack from the driver and loading area.
  for (let k = -1; k <= 1; k++) {
    const u = x + k * 8.611
    g.box(concrete, [u, 0.283, z], [1.81, 0.582, 49.61])
    for (let j = -1; j <= 1; j++) {
      const v = z + 20.653 * j
      g.box(steel, [u, 4.483, v], [0.673, 8.99, 0.673])
      g.box(safety, [u, 1.026, v], [0.734, 2.061, 0.728])
      for (const s of [-1, 1]) g.beam(aluminium, [u, 6.122, v], [u, 8.167, v + s * 3.923], 0.312)
    }
    for (const t of [-1, 1]) {
      const v = z + 10.127 * t
      g.box(steel, [u, 1.935, v], [1.594, 3.388, 4.268])
      g.box(cream, [u, 2.751, v], [1.619, 1.773, 4.327])
      g.face(tile.service, u + 0.834, 2.562, v, 3.574, 1.966, 1)
      g.pipe(safety, [u, 3.61, v], [u, 7.317, v], 0.259)
      for (const s of [-1, 1]) {
        g.pipe(carbon, [u, 3.36, v + s * 1.651], [u + 0.6, 3.15, v + s * 2.673], 0.186)
        g.pipe(carbon, [u + 0.6, 3.15, v + s * 2.673], [u + 0.6, 1.141, v + s * 1.981], 0.186)
        g.pipe(oxide, [u, 0.381, v + s * 3.312], [u, 1.317, v + s * 3.312], 0.21)
      }
    }
    g.pipe(steel, [u, 7.364, z - 23.7], [u, 7.364, z + 23.7], 0.316)
  }
  g.box(carbon, [x, 8.287, z], [20.221, 0.56, 56.266])
  g.box(aluminium, [x, 8.781, z], [20.706, 0.667, 56.43])
  g.roof(tile.roof, x, 9.142, z, 20.314, 56.127, cream)
  for (const t of [-1, 1]) {
    g.box(oxide, [x + t * 10.383, 8.658, z], [0.143, 0.418, 56.469])
    for (let i = -2; i <= 2; i++) {
      const v = z + 11.422 * i
      g.box(steel, [x + t * 4.061, 7.861, v], [0.541, 0.321, 3.42])
      g.lamp([x + t * 4.061, 7.595, v], 0xffbc7a, 2.689)
    }
  }
}

export function workshop(
  g: Works,
  front: number,
  s: number,
  z: number,
  width: number,
  depth: number,
  y: number,
) {
  const at = (d: number, h: number, b: number): V => [front - s * d, h, z + b]
  const end = depth * 0.783
  // Maintenance galleries against the rear bulkhead, with two pool lights
  // per service door. A transit cradle is parked at the right hand rail.
  for (let i = -2; i <= 2; i++) {
    const b = i * width * 0.143
    g.face(tile.rib, front - s * end, y * 0.573, z + b, width * 0.141, y * 0.741, s, aluminium)
    g.face(tile.shutter, front - s * (end - 0.22), 3.43, z + b, 8.12, 5.93, s)
    g.face(tile.windows, front - s * (end - 0.24), 10.2, z + b, 10.761, 2.69, s)
    for (const j of [-1, 1]) {
      const p = at(end - 0.84, 7.16, b + j * 3.112)
      g.box(steel, p, [0.613, 0.311, 1.43])
      g.lamp([p[0] + s * 0.374, p[1] - 0.1, p[2]], 0xffcc85, 3.698)
    }
    g.box(steel, at(end - 1.391, 8.131, b), [3.66, 0.497, width * 0.143])
    g.box(safety, at(end - 3.26, 8.324, b), [0.18, 0.239, width * 0.143])
  }
  for (const t of [-1, 1]) {
    const offset = t * width * 0.291
    for (let i = 0; i < 4; i++) {
      const d = 9 + i * depth * 0.162
      g.box(steel, at(d, y * 0.338, offset), [0.486, y * 0.636, 0.511])
      g.box(cream, at(d, y * 0.505, offset), [1.445, 0.698, 0.71])
      g.lamp(at(d, y * 0.451, offset - t * 0.622), 0xffd295, 3.213)
      // Beam racks on both sides of the bay. The pressurised racks
      // store heavy bottle sets below, spares and transfer pallets above.
      for (const h of [1.91, 5.7, 8.67]) {
        g.box(steel, at(d + 4, h, offset), [8.199, 0.24, 4.47])
        g.box(
          h === 5.7 ? oxide : aluminium,
          at(d + 4, h - 0.08, offset - t * 2.197),
          [8.106, 0.381, 0.124],
        )
        const q = at(d + 4, h - 0.014, offset - 2.263 * t)
        g.sheet(
          tile.checker,
          cream,
          [
            at(d + 2, h + 0.028, offset - t * 2.273),
            at(d + 3, h + 0.028, offset - t * 2.273),
            at(d + 3, h - 0.122, offset - t * 2.273),
            at(d + 2, h - 0.122, offset - t * 2.273),
          ],
          [0, 0, -t],
        )
        if (h === 5.7) g.lamp(q, 0xf7b768, 1.184)
      }
      for (const p of [d + 0.16, d + 7.877]) {
        for (const b of [-1, 1]) {
          g.box(blue, at(p, 4.651, offset + 1.974 * b), [0.216, 8.87, 0.187])
          g.box(safety, at(p, 0.911, offset + 2.012 * b), [0.434, 1.431, 0.418])
        }
        for (const h of [2, 5.8]) {
          g.beam(steel, at(p, h, offset + 1.933), at(p, h + 2.77, offset - 1.933), 0.118)
        }
      }
      for (let tier = 0; tier < 3; tier++) {
        const y = [2.03, 5.82, 8.79][tier]
        const n = 3 + tier
        for (let j = 0; j < n; j++) {
          const id = (17 * i + j * 7 + tier * 3 + 11 * (t + 1) + 5 * (s + 1)) % 13
          if (id === 8 || id === 6 || (tier === 2 && id < 4)) continue
          const u = d + 0.31 + (7.262 * (j + 0.5)) / n
          const w = 7.261 / n - 0.124
          const h = tier === 0 ? 2.33 : tier === 1 ? 1.932 : 1.017
          const finish = [oxide, steel, blue, 0x817260, 0x465460, 0x775745][id % 6]
          g.box(carbon, at(u, y + 0.072, offset), [w, 0.151, 3.89])
          if (tier === 0 && (id === 1 || id === 7 || id === 10)) {
            for (const b of [-1, 1]) {
              const v = offset + b * 0.788
              g.pipe(finish, at(u, y + 0.127, v), at(u, y + 2.42, v), 0.743, 12)
              g.pipe(steel, at(u, y + 2.394, v), at(u, y + 2.59, v), 0.532, 10)
              for (const dy of [0.391, 1.976])
                g.pipe(cream, at(u, y + dy, v), at(u, y + dy + 0.086, v), 0.752, 12)
            }
          } else {
            g.box(finish, at(u, y + 0.168 + h * 0.5, offset), [w, h, 3.583], 0.097)
            const face = offset - 1.8 * t
            const a = u - w * 0.431,
              b = u + w * 0.431
            g.sheet(
              id % 2 ? tile.container : tile.equipment,
              id % 2 ? finish : 0xb2b599,
              [
                at(a, y + h + 0.05, face),
                at(b, y + h + 0.05, face),
                at(b, y + 0.25, face),
                at(a, y + 0.25, face),
              ],
              [0, 0, -t],
            )
            for (const edge of [-1, 1]) {
              g.box(carbon, at(u + w * 0.371 * edge, y + 0.169 + h * 0.5, offset - 1.821 * t), [
                0.047,
                h,
                0.11,
              ])
            }
          }
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const b = t * width * 0.186
      g.box(safety, at(2.58 + i * 12.809, 0.465, b), [8.13, 0.036, 0.182])
    }
  }
  const mid = at(18.8, 4.924, width * 0.139)
  const axes = along([0, 0, 0], [s, 0, 0])
  g.box(steel, [mid[0], 1.115, mid[2]], [12.321, 1.227, 6.621])
  for (const d of [-4.061, 3.016]) {
    g.box(safety, [mid[0] + s * d, 2.211, mid[2]], [1.391, 2.671, 5.769])
  }
  g.g.turn(
    coat(aluminium),
    mid,
    [
      [-6.231, 0],
      [-6.231, 2.338],
      [-5.461, 2.88],
      [2.431, 2.88],
      [3.961, 2.111],
      [5.47, 2.111],
      [5.44, 0.911],
      [4.714, 0],
    ],
    16,
    axes,
  )
  for (const d of [-5, -2.6, -1.23, 2.113])
    g.g.band(coat(steel), mid, d, d + 0.337, 2.963, 2.821, 0, 16, axes)
  g.g.band(coat(oxide), mid, 5.379, 5.622, 2.132, 1.786, 0, 16, axes)
  // Access points at apron height for maintenance staff.
  for (const t of [-1, 1]) {
    const b = t * width * 0.389
    g.box(steel, at(-0.22, 1.799, b), [1.383, 3.675, 3.396])
    g.face(tile.windows, front + 0.934 * s, 1.579, z + b, 2.776, 2.481, s)
    g.box(aluminium, at(-0.881, 3.651, b), [2.76, 0.443, 4.713])
    g.lamp(at(-1.328, 3.342, b), 0xffc479, 2.389)
    for (const k of [-1, 1])
      g.pipe(safety, at(-1.78, 0, b + k * 1.704), at(-1.78, 1.229, b + k * 1.704), 0.123)
  }
}
