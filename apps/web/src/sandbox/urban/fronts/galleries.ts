import { metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { sweep } from '../terminal/profiles'
import { type Site, sides, rubber, bronze, nickel, down, face } from './site'

// Treadle and Weir both have roof studios. A clean bench looks onto the
// terrace from Treadle's awning. At the recording rooms, a double door
// and projecting blackout panel let equipment pass in from the roof.
export function entrance(b: Site, axis: number, door: number, y: number, z: number) {
  const { t, g, p, plate, box, id, ink, mid, fine } = b
  const stage = id === 8
  const l = axis - (stage ? 2.012 : 5.608),
    r = axis + (stage ? 10.269 : 1.497)
  const h = y + (stage ? 3.586 : 2.972),
    reach = stage ? 2.434 : 3.814
  const lip = z + reach
  const post = stage ? p.frame : b.woodwork
  const blade = b.ice ? p.shell : stage ? ink : b.dry ? bronze : p.rib
  if (!mid) {
    t.face(
      [
        [l, h, z],
        [r, h, z],
        [r, h - 0.114, lip],
        [l, h - 0.114, lip],
      ],
      blade,
      Y,
    )
    t.face(face(l, r, h - 0.435, h - 0.114, lip), ink, Z)
    t.face(
      [
        [l, h - 0.433, lip],
        [r, h - 0.433, lip],
        [r, h - 0.322, z],
        [l, h - 0.322, z],
      ],
      p.frame,
      down,
    )
    for (const a of [l + 0.263, r - 0.263])
      t.face(face(a - 0.154, a + 0.154, y, h - 0.333, lip - 0.391), post, Z)
    return
  }
  // Fold the fascia back round the underside. The lower lip conceals a
  // continuous line of work lights. The rear flange meets the studio.
  const canopy = (a: number): V[] => [
    [a, h - 0.287, z - 0.03],
    [a, h + 0.064, z - 0.023],
    [a, h - 0.084, lip - 0.243],
    [a, h - 0.225, lip],
    [a, h - 0.415, lip - 0.101],
    [a, h - 0.439, lip - 0.572],
  ]
  sweep(g, [canopy(l), canopy(r)], [p.dark, blade, nickel, ink, p.flank, p.frame], ink)
  const piers = stage ? [l + 0.263, axis + 4.403, r - 0.263] : [l + 0.263, r - 0.263]
  const foot = lip - 0.664
  for (const a of piers) {
    t.beam(post, [a, y + 0.123, foot + 0.133], [a, h - 0.283, foot], 0.218, 0.227)
    box(p.frame, a, y + 0.127, foot + 0.122, 0.407, 0.28, 0.52, 0.051)
    t.beam(p.rib, [a, h - 0.996, foot + 0.02], [a, h - 0.291, foot - 0.805], 0.156)
    if (!fine) continue
    box(nickel, a, h - 0.564, foot + 0.015, 0.308, 0.291, 0.321, 0.048)
    for (const k of sides)
      t.pipe(
        rubber,
        [a + k * 0.11, y + 0.182, foot + 0.375],
        [a + k * 0.11, y + 0.182, foot + 0.427],
        0.037,
        7,
      )
  }
  const d = z + 0.406
  box(p.frame, axis, y + 1.232, d - 0.21, 2 * door + 0.435, 2.482, 0.483)
  box(ink, axis, y + 2.356, d + 0.086, 2 * door + 0.618, 0.256, 0.397, 0.039)
  box(rubber, axis, y + 1.125, d + 0.039, 2 * door + 0.081, 2.268, 0.139, 0.024)
  for (const k of sides) {
    const w = door - 0.035
    const a = axis + k * door * 0.5
    box(stage ? p.flank : post, a, y + 1.133, d + 0.132, w, 2.183, 0.135)
    plate(stage ? p.dark : p.glass, a, y + 1.437, d + 0.209, w - 0.192, 1.084)
    if (!fine) continue
    box(p.frame, axis + k * 0.122, y + 1.135, d + 0.258, 0.068, 0.418, 0.153, 0.016)
    box(nickel, a, y + 0.171, d + 0.212, w - 0.077, 0.154, 0.057)
    box(b.light, a, y + 2.397, d + 0.291, w - 0.143, 0.058, 0.039)
  }
  // Set the reflector and stops back from the knuckle of the leading
  // fold. The step is sunk into a non-slip sill along the door return.
  box(metal.grate(), axis, y + 0.029, d + 0.591, door * 2 + 0.495, 0.077, 1.167, 0.042)
  for (let j = 1; j < piers.length; j++) {
    const a = (piers[j - 1] + piers[j]) / 2
    const width = piers[j] - piers[j - 1] - 0.557
    box(p.dark, a, h - 0.481, lip - 0.409, width, 0.118, 0.294)
    if (fine) {
      box(b.light, a, h - 0.549, lip - 0.409, width - 0.269, 0.061, 0.182)
      for (const k of sides)
        box(nickel, a + k * width * 0.467, h - 0.466, lip - 0.406, 0.086, 0.192, 0.342, 0.026)
    }
  }
  if (stage) {
    const a = axis + 3.204,
      c = r - 0.51
    box(rubber, (a + c) * 0.5, y + 1.557, z + 0.205, c - a, 3.133, 0.483)
    for (let k = 0; k < 5; k++) {
      const q = a + ((c - a) * (k + 0.5)) / 5
      box(ink, q, y + 1.576, z + 0.452, (c - a) * 0.187, 2.881, 0.237, fine ? 0.082 : 0)
      if (fine) box(nickel, q, y + 0.421, z + 0.578, 0.356, 0.116, 0.068)
    }
  } else {
    const a = l + 0.672,
      c = axis - 1.624
    box(post, (a + c) / 2, y + 0.944, z + 1.087, c - a, 0.131, 1.013, 0.056)
    for (const q of [a + 0.217, c - 0.217])
      box(p.frame, q, y + 0.434, z + 1.045, 0.105, 0.897, 0.782)
    if (fine) box(nickel, (a + c) / 2, y + 1.093, z + 0.625, c - a, 0.215, 0.115, 0.023)
  }
}

// The low sawtooth eaves are service faces. Chain Ferry uses a rolling
// wash head along the full run. Spindle holds open the first bay for
// intake and draws warm exhaust out under the long pink-weathered hood.
export function race(b: Site, x: number, y: number, z: number, u: number, roof: number) {
  const { g, t, p, box, id, mid, fine, ink } = b
  const ferry = id === 11
  const l = x - u + 0.87,
    r = x + u - 1.047
  const a = ferry ? l : x - u * 0.386
  const h = roof - 0.452
  const reach = ferry ? 1.607 : 1.24
  const front = z + reach
  if (!mid) {
    t.face(
      [
        [a, h, z],
        [r, h, z],
        [r, h, front],
        [a, h, front],
      ],
      p.rib,
      Y,
    )
    t.face(face(a, r, h - 0.243, h, front), ink, Z)
    return
  }
  const rail = (q: number): V[] => [
    [q, h - 0.286, front - 0.261],
    [q, h - 0.161, front - 0.387],
    [q, h + 0.073, front - 0.356],
    [q, h + 0.117, front - 0.057],
    [q, h + 0.018, front + 0.073],
    [q, h - 0.261, front + 0.016],
  ]
  sweep(g, [rail(a), rail(r)], [p.frame, p.dark, nickel, p.flank, ink, rubber], ink)
  if (fine && ferry)
    t.beam(
      rubber,
      [a + 0.233, h - 0.111, front - 0.418],
      [r - 0.233, h - 0.111, front - 0.418],
      0.102,
      0.115,
    )
  const count = ferry ? 7 : 6
  for (let i = 0; i <= count; i++) {
    const dx = (r - a - 0.466) / count
    const q = a + 0.233 + i * dx
    t.beam(p.frame, [q, h - 0.053, z - 0.038], [q, h - 0.064, front - 0.187], 0.127, 0.162)
    t.beam(p.rib, [q, y + 0.262, z + 0.097], [q, h - 0.083, front - 0.292], 0.144)
    box(ink, q, y + 0.326, z + 0.087, 0.385, 0.551, 0.224, fine ? 0.045 : 0)
    if (!i) continue
    if (!ferry)
      t.face(
        [
          [q - dx, h - 0.012, z],
          [q, h - 0.012, z],
          [q, h - 0.032, front - 0.199],
          [q - dx, h - 0.032, front - 0.199],
        ],
        b.woodwork,
        Y,
      )
    if (!fine) continue
    box(nickel, q, h - 0.091, front + 0.017, 0.199, 0.342, 0.163, 0.031)
    if (ferry) {
      box(b.light, q - dx * 0.417, h - 0.196, front + 0.048, dx * 0.404, 0.044, 0.056)
    } else {
      for (let k = 1; k <= 4; k++) {
        const d = y + 0.077 + (k * (h - y - 0.24)) / 5
        t.face(
          [
            [q - dx + 0.366, d, z + 0.278],
            [q - 0.366, d, z + 0.278],
            [q - 0.366, d + 0.164, z + 0.053],
            [q - dx + 0.366, d + 0.164, z + 0.053],
          ],
          p.rib,
          [0, 1, 1],
        )
      }
    }
  }
  if (!ferry) return
  const trolley = a + (r - a) * 0.646
  box(ink, trolley, h - 0.174, front - 0.153, 2.37, 0.527, 0.723, 0.084)
  const axis = front - 0.16
  t.pipe(
    p.frame,
    [trolley - 0.689, h - 0.573, axis],
    [trolley + 0.689, h - 0.573, axis],
    0.232,
    fine ? 16 : 7,
  )
  for (const k of sides) {
    const q = trolley + k * 0.685
    box(p.rib, q, h - 0.469, axis, 0.179, 0.586, 0.533, 0.044)
    if (!fine) continue
    t.turn(
      bronze,
      [q, h - 0.584, axis],
      [
        [k * 0.047, 0.161],
        [k * 0.143, 0.161],
        [k * 0.151, 0.081],
        [k * 0.151, 0],
      ],
      10,
      [X, Y, Z],
    )
    box(b.light, q, h - 0.133, front + 0.219, 0.399, 0.086, 0.068)
  }
  if (fine)
    for (let j = -3; j <= 3; j++) {
      const q = trolley + j * 0.153
      t.pipe(nickel, [q - 0.032, h - 0.573, axis], [q + 0.032, h - 0.573, axis], 0.248, 12)
    }
}
