import { type Yard, type Pose, elevation, handrail, truss, slab, facade, fan } from './fabrication'
import { type Works, tile, safety, cream, steel, blue, carbon } from './kit'
import { outfit, type Station, type Stock } from './groundOps'
import { halls, districts } from './layout'

/** Cable drums in the hangars and an instrument bench in the test cells.
 * Recessed operating console faces +X. */
function drum(g: Works, stage: number, near: boolean) {
  const r = 1.013 + 0.17 * stage,
    h = r + 1.069
  slab(g, carbon, [0, 0.193, 0], [3.612, 0.367, 4.211], 0.143)
  const n = near ? 36 : 12
  g.pipe(steel, [-0.866, h, 0], [0.866, h, 0], r * 0.87, n)
  for (const s of [-1, 1]) {
    g.pipe(s < 0 ? blue : safety, [s * 0.864, h, 0], [s * 0.982, h, 0], r, n)
    g.pipe(carbon, [s * 0.956, h, 0], [s * 1.454, h, 0], 0.331, 12)
    g.beam(steel, [s * 1.328, 0.336, -1.312], [s * 1.328, h, 0.143], 0.256, 0.262)
    g.beam(steel, [s * 1.328, 0.336, 1.312], [s * 1.328, h, -0.143], 0.256, 0.262)
    if (near) {
      g.pipe(cream, [s * 1.416, h, 0], [s * 1.576, h, 0], 0.226, 14)
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI * 0.25
        g.beam(
          carbon,
          [s * 1.021, h, 0],
          [s * 1.021, h + 0.832 * r * Math.cos(a), 0.832 * r * Math.sin(a)],
          0.078,
          0.061,
        )
      }
    }
  }
  if (near) {
    for (let j = 0; j < 16; j++)
      g.pipe(
        stage === 1 ? 0x8d4b35 : 0x343838,
        [-0.832 + j * 0.107, h, 0],
        [-0.738 + j * 0.107, h, 0],
        r * (0.924 + 0.015 * Math.sin(j * 9.767)),
        24,
      )
    g.box(blue, [1.399, 0.961, -1.36], [0.516, 0.77, 0.687], 0.071)
    g.face(tile.equipment, 1.677, 0.968, -1.363, 0.611, 0.689, 1)
  }
}
function dewar(g: Works, near: boolean) {
  slab(g, steel, [0, 0.291, 0], [12.7, 0.627, 6.73], 0.41)
  g.box(blue, [0, 1.544, 0], [10.133, 2.471, 5.872])
  for (const s of [-1, 1]) {
    g.face(tile.vent, 5.145 * s, 1.684, 0, 4.66, 1.972, s)
    for (const t of [-1, 1]) {
      const x = s * 4.021
      g.pipe(cream, [x, 1.913, 2.2 * t], [x, 8.91, 2.2 * t], 0.683, near ? 20 : 8)
      for (const h of [3.277, 6.313])
        g.pipe(carbon, [x, h, 2.2 * t], [x, h + 0.361, 2.2 * t], 0.724, near ? 18 : 7)
    }
    facade(g, tile.equipment, [0, 1.67, s * 3.011], 8.211, 1.921, 'z', s)
    g.beam(steel, [-4.03, 8.781, 2.27 * s], [4.03, 8.781, 2.27 * s], 0.714)
    g.lamp([s * 4.071, 8.921, -2.26], 0xffab68, 2.191)
    if (near) {
      handrail(g, [-4.043, 9.138, 2.104 * s], [4.043, 9.138, 2.104 * s], 6)
      truss(g, [-4.037, 4.682, 2.14 * s], [4.041, 4.682, 2.14 * s], [0, 1.832, 0], 5, 0.107)
    }
  }
  fan(g, 0, 2.753, 0.11, 2.13)
  g.roof(tile.grating, 0, 9.17, 0, 9.21, 6.137)
}
export function rangeOps(y: Yard) {
  const bays: Station[] = []
  for (const [s, x, z, w, d, , open] of halls) {
    if (!open) continue
    const face = x + s * d * 0.5
    const assign = (role: Stock, u: number, v: number, k: number, a: number = s) =>
      bays.push([role, face - s * u, 0.339, z + v, a, k])
    // The apron doors and the rail-mounted test cylinder remain clear.
    assign('crew', 3.32, 6.76, 0, 0.82 * s)
    assign('crew', 7.75, -11.971, 2, s * 0.69)
    assign('lift', 8.9, -19.582, s === 1 ? 2 : 0)
    assign('pump', 16.21, -17.219, 1 + s)
    assign('work', 29.37, -17.441, s + 2)
    assign('crew', 25.12, -17.621, 1, -s)
    assign('crew', 26.15, -13.281, 2, -0.54 * s)
    assign('crew', 6.74, 21.15, 1, -s)
    assign('gate', 12.119, -8.128, 1)
    assign('cargo', d * 0.65, -w * 0.161, 0)
    assign('cargo', d * 0.65, -w * 0.072, 2)
    for (const t of [-1, 1]) {
      const index = t === s ? 0 : 1
      const key = 'Calibration • drum ' + index
      const p: Pose = [face - s * d * 0.472, 0.337, z + w * 0.18 * t, s === 1 ? 0 : 2]
      y.order(key, (g) => drum(g, index, false), p)
      y.detail(key, (g) => drum(g, index, true), 99)
      y.imprints.push([p[0], p[1], p[2], 0, 4.21, 5.42])
      assign('crew', d * 0.442, w * 0.182 * t, 1, -s)
      assign('crew', d * 0.287, w * 0.139 * t, 2, -s)
      assign('cargo', d * 0.629, w * 0.39 * t, 1 + t)
      assign('work', d * 0.394, w * 0.399 * t, 2 + s)
      assign('lift', d * 0.126, w * 0.39 * t, s === 1 ? 3 : 1)
      assign('gate', d * 0.652, w * 0.301 * t, 2 + s)
    }
    for (let j = -1; j < 2; j++) {
      const x = face - s * (d * 0.783 - 2.43)
      bays.push(['crew', x, 8.403, z + j * 6.81, s * 0.991, j + 1])
    }
  }
  const [[x, z]] = districts.gate
  const deck = elevation(x, z) + 0.112
  const line = (role: Stock, u: number, v: number, a: number, k: number) =>
    bays.push([role, x + u, deck, z + v, a, k])
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = 7.962 * i,
        w = s * (97 + a * 0.211)
      line(i % 3 === 2 ? 'pump' : 'cargo', a - 70, w, i % 2 ? 1 : 0, i + 1)
      if (i % 2 === 0) line('crew', a - 70, w - 7 * s, s + 1, i % 3)
      line(i % 2 === 0 ? 'lift' : 'work', a - 69, s * 76, 0, i)
    }
    for (let i = 0; i < 4; i++) {
      const a = 14.332 * i
      y.order('Calibration • cold test rack', (g) => dewar(g, false), [x + 21 + a, deck, z + s * 94])
      line('pump', 21 + a, s * 84, 1, i + 1)
      line('crew', 20.242 + a, s * 79.518, s > 0 ? 0.041 : 1.984, i % 2)
    }
    line('gate', -87, s * 61, -1, 2 + s)
    line('gate', 47, s * 12, -1, s + 1)
    line('crew', -99, s * 61, -0.916, s + 1)
  }
  y.detail('Calibration • cold test rack', (g) => dewar(g, true), 192)
  for (const [i, [x, z]] of districts.launch.entries()) {
    const scale = i ? 1.081 : 0.93,
      side = i ? -1 : 1
    const deck = elevation(x, z) + 14.443 * scale

    // Lanes between the accumulator rows and the launch table. The
    // preserve along |u|<33 is an exhaust trench, with no parked plant.
    const pad = (role: Stock, u: number, v: number, yaw: number, k: number) =>
      bays.push([role, x + u * side * scale, deck, z + v * side * scale, yaw + 2 * i, k])
    for (const s of [-1, 1]) {
      const program = i ? s < 0 : s > 0
      const crewRun: Stock[] = ['work', 'lift', 'pump', 'work']
      const freight: Stock[] = ['cargo', 'cargo', 'lift', 'pump']
      const load = program ? crewRun : freight
      for (const [j, role] of load.entries()) {
        const u = -83.2 + j * 13.58
        const v = s * (j < 2 ? 75.831 : 83.416)
        pad(role, u, v, j === 1 ? 1 : s + 1, j + i + (s < 0 ? 1 : 3))
        if (program || j % 2) pad('crew', u - 1.78, v + 6.83 * s, 1 - s + 0.121 * j, j + i)
        if (j < 2) pad('gate', u, v - 7.211 * s, s + 1, s + 1 + j)
      }
      // The rear wall houses a fixed compressor on the south side,
      // leaving its inspection passage free at floor level.
      if (s < 0) {
        for (let k = 0; k < 5; k++) {
          const u = -117 + 17.64 * k
          pad(k === 2 ? 'lift' : k === 0 ? 'pump' : i ? 'work' : 'cargo', u, -118, 1, k + i)
          if (k % 2 === 0) pad('crew', u - 5, -112, 0.213, k)
          if (k < 3) pad('cargo', u, -131, 1, k + 2)
        }
      } else {
        pad('work', -123, 117, 2, 2 + i)
        pad('crew', -124, 112.361, 0.31, 1)
        pad('pump', -42.481, 99, -1, 1)
        pad('lift', -44.112, 112, -1, 2)
      }
      pad('gate', 43, 79 * s, s + 1, i + 2)
      pad('lift', 42, 104 * s, s + 1, i)
      pad('crew', 39, 99 * s, 1 - s, i)
      pad('pump', 131, 99 * s, -1, s + 1)
      pad('crew', 125, 97 * s, 0.83, 1)
    }
  }
  outfit(y, 'range', bays)
}
