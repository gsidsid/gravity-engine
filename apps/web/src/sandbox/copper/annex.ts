import { airport } from '../citykit/letterpress/airport'
import { type Works, tile, steel, night, oxide, carbon, safety, cream, glass, tau } from '../port/kit'
import {
  course,
  slab,
  truss,
  facade,
  handrail,
  fan,
  aerial,
  conduit,
  marker,
  running,
  arc,
  armour,
  shale,
  zinc,
  type Yard,
} from '../port/fabrication'
import type { V } from '../vessel/geometry'
import { brass, porcelain, ochre, scaled, ember } from './metal'
import { plates } from './plan'

function link(g: Works, returning: boolean) {
  for (const s of [-1, 1]) {
    truss(g, [s * 17, 32, -32], [s * 17, 32, 32], [0, 15, 0], 6, 1.27, armour)
    g.beam(steel, [s * 16, 0, 0], [s * 16, 37, 0], 3.7)
    g.beam(oxide, [s * 16, 5, 0], [s * 16, 33, s * 29], 1.81)
    g.beam(oxide, [s * 16, 5, 0], [s * 16, 33, -s * 29], 1.81)
    if (returning) {
      g.pipe(s > 0 ? porcelain : brass, [s * 7, 41, -32], [s * 7, 41, 32], 5.7, 13)
      for (const z of [-23, 0, 23]) g.pipe(steel, [s * 7, 41, z - 1], [s * 7, 41, z + 1], 6.31, 14)
    } else {
      g.box(steel, [s * 9, 39, 0], [16.94, 9, 64])
      g.face(tile.grid, s * 17.51, 39, 0, 63, 8, s)
      g.roof(tile.grating, s * 9, 43.65, 0, 13, 63)
    }
    g.lamp([s * 17, 47, 0], s > 0 ? arc : running, 3.3)
  }
}

function terminal(g: Works, k: number) {
  // A deep steel keel sits behind the public galleries. The second
  // building is a relay, with banks of radiators instead of a sky lounge.
  course(g, shale, [0, 0, 0], [0, 52, 106, 14], [16, 51, 105, 14], [37, 39, 91, 15], [69, 37, 81, 14])
  course(g, armour, [-7, 0, 0], [58, 32, 73, 9], [93, 26, 51, 7], [172, 20, 46, 8], [206, 28, 57, 9])
  const count = k ? 4 : 6
  for (let j = 0; j < count; j++) {
    const h = 42 + 23 * j,
      d = 98 - j * 6,
      x = 3 - 2 * j
    course(
      g,
      j % 3 === 1 ? porcelain : steel,
      [x, 0, 3],
      [h, 36, d - 13, 11],
      [h + 6, 48, d, 13],
      [h + 9, 46, d, 12],
    )
    course(g, glass, [x, 0, 3], [h + 9, 41, d - 6, 11], [h + 19, 41, d - 6, 11])
    for (const s of [-1, 1]) {
      const u = x + s * 41.2
      for (let i = 0; i < 5; i++) {
        const w = (d - 20) * 0.4
        g.face(
          i === 1 && k ? tile.service : tile.glazing,
          u,
          h + 14,
          3 + (i - 2) * w,
          w - 0.45,
          9.27,
          s,
        )
        g.box(steel, [u, h + 14, 3 + (i - 2.5) * w], [2.6, 11, 0.67])
      }
      facade(g, tile.offices, [x, h + 14, 3 + s * (d - 5.8)], 55, 8.5, 'z', s)
      g.lamp([x + 48 * s, h + 9, 3 + s * (d - 19)], j === 0 ? arc : running, 2.89)
    }
  }
  for (const s of [-1, 1]) {
    const u = -27 + s * 13
    g.pipe(steel, [u, 4, s * 90], [u, 163, s * 51], 4.3, 12)
    g.pipe(brass, [u + 7, 7, s * 88], [u + 7, 184, s * 50], 2.62, 10)
    if (k) {
      truss(g, [24, 24, s * 80], [11, 204, s * 42], [-11, 0, 0], 19, 1.51, ochre)
      for (let j = 0; j < 13; j++) {
        const h = 133 + 5.68 * j
        g.beam(j % 4 ? carbon : brass, [-9, h, s * 42], [41, h + 5, s * 71], 3.1, 11)
        if (j % 4 === 0) g.lamp([41, h + 6, s * 71], ember, 3.42)
      }
    } else {
      g.beam(steel, [17, 41, s * 86], [7, 195, s * 43], 5.7, 8)
      truss(g, [27, 69, s * 89], [16, 181, s * 58], [5, 0, 0], 19, 0.98, oxide)
    }
  }
  course(g, brass, [-3, 0, 0], [173, 25, 52, 6], [187, 42, 75, 9], [190, 41, 76, 9])
  slab(g, night, [-2, 196, 0], [72, 13, 137], 9)
  for (const s of [-1, 1]) {
    g.face(tile.offices, -2 + s * 36.2, 196, 0, 111, 9, s)
    facade(g, tile.glazing, [-2, 196, s * 68.7], 53, 10, 'z', s)
    g.lamp([-2 + s * 36, 202, 50], arc, 4.16)
    handrail(g, [-34, 206.3, s * 58], [29, 206.3, s * 58], 14)
  }
  slab(g, porcelain, [-3, 204, 0], [86, 4.31, 152], 13)
  for (let j = 0; j < 6; j++) {
    fan(g, 8, 206.3, -42 + 16 * j, 7.1)
    g.roof(tile.equipment, -13, 206.33, -42 + 16 * j, 21, 15.36)
  }
  aerial(g, [-22, 206, 31], 26)
  aerial(g, [-23, 206, -30], 15)
}

function bank(g: Works) {
  course(g, shale, [0, 0, 0], [0, 90, 80, 11], [20, 89, 78, 12], [51, 63, 61, 9])
  slab(g, steel, [4, 54, 0], [144, 13, 143], 21)
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 41,
      h = 132 + 36 * i
    g.pipe(armour, [x, 59, 0], [x, h - 11, 0], 18.48, 26, 16.88)
    g.pipe(i === 1 ? ochre : porcelain, [x, h - 12, 0], [x, h, 0], 16.88, 26, 11)
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const p = (r: number, y: number): V => [x + r * dx, y, dz * r]
      g.pipe(j % 2 ? brass : steel, p(18, 63), p(18, h - 9), 1.47, 10)
      g.lamp(p(16, h - 3), ember, 2.65)
    }
    for (const s of [-1, 1]) {
      truss(g, [x, 55, s * 39], [x, h - 19, s * 31], [s * 8, 0, 0], 11, 1.62)
      g.beam(steel, [x, 12, s * 72], [x, h - 20, s * 31], 6, 8)
      g.beam(oxide, [x, h - 17, s * 31], [x, h - 16, s * 14], 5, 7)
      conduit(
        g,
        [
          [x + 7, 31, s * 65],
          [x + 7, 50, s * 57],
          [x + 8, h - 10, s * 27],
          [x, h - 10, s * 10],
        ],
        1.98,
        brass,
      )
      facade(g, tile.hangar, [x, 16, s * 78], 33, 19, 'z', s)
      g.lamp([x, 27, s * 78], running, 4.3)
    }
    aerial(g, [x, h, 0], 18)
  }
}

// Power, transport and local processing plots. A variant changes section,
// pose, work envelope, side kit, roof equipment and thermal condition.
// All prototypes are authored in [-50,50]² with a roof at 100 m.
function furnaceCell(g: Works, kind: string, k: number) {
  const finish = [porcelain, armour, oxide, zinc][k]
  const side = k % 2 ? 1 : -1
  const drum = kind === 'batteries' || kind === 'sump'
  const machinery = kind === 'press' || kind === 'scrap'
  const h = drum ? 23 : machinery ? 31 : 55
  course(g, shale, [0, 0, 0], [0, 49, 48, 7], [7, 48, 48, 7], [h, 39, 39, 6])
  for (const s of [-1, 1]) {
    g.face(machinery ? tile.shutter : tile.equipment, s * 46, h * 0.37, 0, 49, h * 0.51, s)
    facade(g, drum ? tile.vent : tile.hangar, [0, h * 0.44, s * 46], 57, h * 0.63, 'z', s, 0xc7b4a0)
    g.lamp([s * 46, h * 0.56, 16], running, 3)
  }
  if (drum) {
    const n = kind === 'sump' ? 1 : 2
    const r = n === 1 ? 32 : 17
    for (let j = 0; j < n; j++) {
      const x = n === 1 ? 0 : (j - 0.5) * 41
      const y = 92 - j * (13 + 4 * k)
      g.pipe(finish, [x, h, 0], [x, y - 11, 0], r, 18, r * 0.86)
      g.pipe(steel, [x, y - 11, 0], [x, y - 3, 0], r * 0.86, 18, r * 0.72)
      g.pipe(ochre, [x, y - 4, 0], [x, y, 0], r * 0.8, 18)
      g.roof(tile.turbine, x, y + 0.11, 0, r, r)
      for (const s of [-1, 1]) {
        g.pipe(brass, [x, h, s * (r + 6)], [x, y - 7, s * r], 2.7)
        g.lamp([x, y, s * (r * 0.68)], j ? marker : ember, 3.1, j)
      }
    }
  } else if (machinery) {
    const gap = kind === 'press' ? 14 : 25
    for (const s of [-1, 1]) {
      const a: V = [s * 39, h, -23],
        b: V = [s * gap, 89 - k * 4, 3]
      g.beam(finish, a, b, 10, 18)
      truss(g, [s * 39, h, 27], b, [0, 0, 9], 5, 2.16, steel)
      g.pipe(oxide, [s * 39, h, 0], [s * gap, 83 - k * 4, 0], 2.9)
      g.lamp(b, marker, 3.9, 1)
    }
    slab(g, steel, [0, 89 - k * 4, 3], [85, 14, 37], 4)
    g.roof(tile.service, 0, 96.21 - k * 4, 3, 81, 29)
    g.pipe(finish, [0, h, 3], [0, 73 - k * 4, 3], 14, 14, 11)
    if (kind === 'press') g.pipe(night, [0, 71 - k * 4, 3], [0, 83 - k * 4, 3], 12, 12)
  } else {
    const relay = kind === 'switch'
    course(g, finish, [0, 0, 0], [h, 31, 39, 4], [68, 45, 42, 7], [71, 42, 41, 7])
    slab(g, relay ? carbon : glass, [3, 77, 3], [71, 11, 76], 7)
    for (const s of [-1, 1]) {
      g.face(relay ? tile.grating : tile.windows, 3 + s * 35.67, 77, 3, 57, 9, s)
      facade(g, tile.glazing, [3, 77, 3 + s * 38.13], 49, 9, 'z', s)
      g.lamp([3 + s * 37, 78, 3], arc, 3)
    }
    slab(g, armour, [2, 84, 2], [81, 4, 83], 6)
    for (let j = -1; j <= 1; j++) fan(g, 14 * side, 86, 22 * j, 9.36)
    if (relay) aerial(g, [-18 * side, 86, 21], 13)
    g.roof(tile.equipment, -15 * side, 86.16, 3, 32, 67)
  }
  for (let j = 0; j < 2 + k; j++) {
    const z = -25 + j * 12
    g.beam(safety, [side * 46, 3, z], [side * 35, h + 1, z], 2.8, 2.8)
  }
}

function gallery(g: Works, rail: boolean) {
  const count = rail ? 12 : 6
  course(g, armour, [0, 0, 0], [0, 48, 96, 10], [9, 48, 96, 8], [24, 38, 94, 7])
  for (const s of [-1, 1]) {
    for (let j = 0; j < count; j++) {
      const step = 173 / count,
        z = -86.5 + (j + 0.5) * step
      g.face(j % 3 === 1 ? tile.cladding : tile.shutter, s * 45, 11, z, step - 1, 16, s)
      g.beam(j % 2 ? zinc : carbon, [s * 42, 8, z], [s * 26, 56, z], 3, 4.1)
      if (rail) {
        g.beam(steel, [s * 26, 56, z], [s * 7, 88, z], 3, 4.1)
        g.lamp([s * 26, 49, z], running, 2.7)
      } else {
        g.pipe(j % 2 ? ochre : porcelain, [s * 20, 32, z], [s * 20, 86 - 6 * (j % 3), z], 10, 16, 7)
        g.pipe(steel, [s * 20, 81 - 6 * (j % 3), z], [s * 20, 87 - 6 * (j % 3), z], 8, 16)
        g.lamp([s * 20, 86 - 6 * (j % 3), z], marker, 3.1, 1)
      }
    }
    const x = rail ? 18 : 40
    truss(g, [s * x, 58, -88], [s * x, 58, 88], [0, 13, 0], 22, 1.57, steel)
    g.pipe(brass, [s * x, 56, -94], [s * x, 56, 94], 2.56, 12)
  }
  if (rail) {
    g.box(cream, [0, 89, 0], [19, 6, 184])
    for (let i = -4; i <= 4; i++) g.roof(tile.rib, 0, 92.1, i * 20, 18, 19.5)
  }
}
export function annex(y: Yard) {
  for (const key of ['conveyor', 'flume'])
    y.order(
      'Copper • ' + key,
      (g) => link(g, key === 'flume'),
      ...plates[key].map((p) => scaled(p, 21, 32.5, 50)),
    )
  y.order('Copper • fractionation', bank, scaled(plates.liftbank[0], 93, 86, 224))
  for (const [k, p] of plates.terminal.entries()) {
    const pose = scaled(p, 55, 109, 235)
    y.order('Copper • tower ' + k, (g) => terminal(g, k), pose)
    for (const s of [-1, 1])
      airport(y.lights, k ? 'relay' : 'terminal', [1 + 48.1 * s, 72.5, 3], 'x', s, 59, 3, pose)
  }
  for (const key of ['gallery', 'spindle'])
    y.order(
      'Copper • ' + key,
      (g) => gallery(g, key === 'gallery'),
      ...plates[key].map((p) => scaled(p, 50, 100, 100)),
    )
  for (const key of ['batteries', 'scrap', 'press', 'sump', 'customs', 'switch']) {
    for (const [i, p] of plates[key].entries()) {
      const k = i % 4
      y.order(
        'Copper • ' + key + ' ' + k,
        (g) => furnaceCell(g, key, k),
        scaled(p, 50, 50, 100, i % 3 ? 0 : 2),
      )
    }
  }
}
