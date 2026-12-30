import { random } from './field.ts'

type Point = [number, number, number]

// Actual blades, unfurling fronds, leaf litter, split timber and root crowns.
// trait.zw records where each blade or section makes contact. A long root
// can follow several terrain triangles without floating above a hollow.
export function floorShape(layer: number) {
  const positions: number[] = [],
    traits: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const rnd = random(layer === 10 ? 912 : 51 + layer)
  function vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    kind: number,
    value: number,
    dx: number,
    dz: number,
  ) {
    const k = positions.length / 3
    positions.push(x, y, z)
    const s = 1 / Math.max(0.0001, Math.hypot(nx, ny, nz))
    normals.push(nx * s, ny * s, nz * s)
    traits.push(kind, value, dx, dz)
    return k
  }
  const ribbon = (k: number) => indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
  function shoot(
    kind: number,
    a: number,
    x: number,
    z: number,
    h: number,
    len: number,
    w: number,
    n: number,
  ) {
    const c = Math.cos(a),
      s = Math.sin(a),
      twist = rnd() - 0.5
    const value = 0.76 + 0.49 * rnd()
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const u = len * t * (0.19 + 0.81 * t),
        v = twist * t * t * 0.16
      const y = h * t * (1.49 - 0.49 * t) - (kind === 2 ? 0.094 : 0.063) * t * t * t - 0.013
      const width = w * (kind === 0 ? 1 - 0.95 * t * t : 0.04 + Math.sin(t * 3.1) * 0.93)
      const turn = a + twist * t
      const k = positions.length / 3
      for (const side of [-1, 1]) {
        const across = width * side
        const nx = -c * (1 - t) + 0.5 * s * side
        const nz = -s * (1 - t) - 0.5 * c * side
        vertex(
          x + c * u - s * v - Math.sin(turn) * across,
          y + across * (twist + 0.13),
          z + s * u + c * v + Math.cos(turn) * across,
          nx,
          0.35 + t,
          nz,
          kind,
          value * (0.53 + 0.54 * t + 0.066 * side),
          x,
          z,
        )
      }
      if (j) ribbon(k)
    }
  }
  if (layer === 14 || layer === 15) {
    // Low woody heath. The short and long views share every stem,
    // including lean, branch angle, terminal height and rooting point.
    // Nearer than nineteen metres each spray resolves into folded leaves.
    const stems = random(82)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39 + stems() * 1.37,
        c = Math.cos(a),
        s = Math.sin(a)
      const r = 0.031 + 0.296 * stems(),
        x = r * c,
        z = r * s
      const h = 0.318 + 0.398 * stems(),
        reach = 0.178 + 0.355 * stems()
      const value = 0.743 + 0.37 * stems()
      const fine = layer === 15
      const count = fine ? 7 : 3
      for (let j = 0; j <= count; j++) {
        const t = j / count,
          u = t * reach * (0.428 + 0.572 * t)
        const y = h * t * (1.47 - 0.625 * t) - 0.041
        const px = x + c * u,
          pz = z + s * u
        const w = fine ? 0.009 - 0.005 * t : 0.124 + 0.124 * Math.sin(t * 3.06)
        const k = positions.length / 3
        for (const side of [-1, 1])
          vertex(
            px - w * s * side,
            y + 0.031 * w * side,
            pz + w * c * side,
            -c,
            0.793 + t,
            -s,
            // Negative kind carries the across coordinate of a distant
            // spray. At close range individual blades have their own mesh.
            fine ? 1 : side * 0.5 - 1.5,
            fine ? value * (0.41 + 0.76 * t) : t,
            x,
            z,
          )
        if (j) ribbon(k)
        if (!fine || j < 2) continue
        const angle = a + 2.453 * j + 0.78 * rnd(),
          dx = Math.cos(angle),
          dz = Math.sin(angle)
        const length = (0.104 + 0.123 * rnd()) * (1 - 0.52 * t * t),
          lift = 0.083 * rnd() + 0.019
        const light = value * (0.44 + 0.714 * t) * (0.74 + 0.44 * rnd())
        const across = length * (0.114 + 0.192 * rnd())
        // Asymmetric folded margins and an arcing central vein.
        for (let q = 0; q <= 3; q++) {
          const f = q / 3,
            spread = across * (0.049 + 0.964 * Math.sin(3.12 * f))
          const at = positions.length / 3
          for (const side of [-1, 0, 1]) {
            const bank = spread * side * (side < 0 ? 0.7 : 1)
            vertex(
              px + f * length * dx - bank * dz,
              y + lift * f * (1.829 - f) - 0.263 * Math.abs(bank),
              pz + f * length * dz + bank * dx,
              -0.61 * dx - 0.646 * side * dz + f * dx,
              0.831,
              -0.61 * dz + 0.646 * side * dx + f * dz,
              1,
              light * (0.717 + 0.484 * f + 0.08 * side),
              x,
              z,
            )
          }
          if (q)
            for (let side = at; side < at + 2; side++)
              indices.push(side - 3, side - 2, side, side - 2, side + 1, side)
        }
      }
    }
  } else if (layer === 9 || layer === 10) {
    const count = layer === 9 ? 47 : 19
    for (let i = 0; i < count; i++) {
      const a = i * 2.399 + rnd() * 1.3,
        r = 0.68 * Math.sqrt(rnd())
      const x = r * Math.cos(a),
        z = r * Math.sin(a)
      const kind = i % 7 === 3 ? 1 : 0
      const h = 0.14 + 0.162 * rnd()
      shoot(
        layer === 10 ? 0 : kind,
        a + rnd() * 3.11,
        x,
        z,
        h,
        0.1 + 0.156 * rnd(),
        (layer === 9 ? (kind ? 0.043 : 0.012) : 0.023) * (0.63 + 0.69 * rnd()),
        layer === 9 ? 3 : 1,
      )
    }
    if (layer === 9)
      for (let i = 0; i < 9; i++) {
        // Serrated, cupped fallen leaves. Both edges track the actual ground.
        const a = rnd() * 6.283,
          c = Math.cos(a),
          s = Math.sin(a)
        const x = (rnd() - 0.5) * 0.89,
          z = (rnd() - 0.5) * 0.89
        const length = 0.045 + 0.15 * rnd(),
          value = 0.57 + 0.65 * rnd()
        for (let j = 0; j <= 4; j++) {
          const t = j * 0.25
          const u = length * (t - 0.5),
            w = (0.03 + Math.sin(3.141 * t)) * 0.219 * length
          const k = positions.length / 3
          for (const side of [-1, 1]) {
            const px = x + c * u - s * side * w,
              pz = z + s * u + c * side * w
            vertex(
              px,
              0.007 + 0.028 * t * t + 0.32 * w * side,
              pz,
              0.45 * side * s,
              1,
              -0.45 * side * c,
              2,
              value * (0.97 + 0.16 * side),
              px,
              pz,
            )
          }
          if (j) ribbon(k)
        }
      }
  } else if (layer === 11) {
    // Alternating leaflets on a curved rachis, smaller towards the tip.
    for (let leaf = 0; leaf < 7; leaf++) {
      const a = 2.391 * leaf + 0.82 * rnd(),
        c = Math.cos(a),
        s = Math.sin(a)
      const length = 0.37 + 0.41 * rnd(),
        h = 0.237 + 0.44 * rnd(),
        bow = (rnd() - 0.5) * 0.23
      const color = 0.76 + 0.34 * rnd()
      let prev = 0
      for (let j = 0; j <= 11; j++) {
        const t = j / 11,
          u = length * t * (0.48 + 0.52 * t),
          drift = bow * t * t
        const x = u * c - s * drift,
          z = u * s + c * drift
        const y = h * (t * (2.16 - 1.39 * t) + 0.059 * Math.sin(t * 5.4)) - 0.037
        const width = 0.011 * (1.01 - t)
        const k = positions.length / 3
        const sideLight = color * (0.47 + 0.75 * t)
        for (const side of [-1, 1])
          vertex(x - s * side * width, y, z + c * side * width, -c, 0.85 + t, -s, 1, sideLight, 0, 0)
        if (j) indices.push(prev, prev + 1, k, prev + 1, k + 1, k)
        prev = k
        if (j < 2) continue
        for (const side of [-1, 1]) {
          const span = side * (0.012 + 0.124 * Math.sin(t * 3.13)) * (0.88 + 0.23 * rnd())
          const midX = x - s * span * 0.62 + c * 0.026,
            midZ = z + c * span * 0.62 + s * 0.026
          const tint = sideLight * (1 + 0.063 * side)
          const id = vertex(x, y, z, -c, 0.53, -s, 1, tint * 0.63, 0, 0)
          vertex(
            midX - c * 0.027,
            y + 0.016,
            midZ - s * 0.027,
            -c + 0.53 * s * side,
            0.76,
            -s - 0.53 * c * side,
            1,
            tint * 0.86,
            0,
            0,
          )
          vertex(midX, y + 0.032, midZ, -c, 0.63 + t, -s, 1, tint, 0, 0)
          vertex(
            midX + c * 0.026,
            y + 0.014,
            midZ + s * 0.026,
            -c - 0.53 * s * side,
            0.66,
            -s + 0.53 * c * side,
            1,
            tint * 0.93,
            0,
            0,
          )
          vertex(
            x - s * span + c * 0.084,
            y - 0.023,
            z + c * span + s * 0.084,
            -0.31 * c,
            1,
            -0.31 * s,
            1,
            tint * 1.183,
            0,
            0,
          )
          indices.push(
            id,
            id + 1,
            id + 2,
            id,
            id + 2,
            id + 3,
            id + 1,
            id + 4,
            id + 2,
            id + 3,
            id + 2,
            id + 4,
          )
        }
      }
    }
  } else {
    function trunk(
      kind: number,
      a: Point,
      b: Point,
      base: number,
      tip: number,
      arc: number,
      sides = 9,
    ) {
      const sx = b[0] - a[0],
        sz = b[2] - a[2]
      const d = Math.max(0.0001, Math.hypot(sx, sz)),
        c = sx / d,
        s = sz / d
      const slices = base > 0.1 ? 13 : 8
      const phase = 6.28 * rnd()
      for (let j = 0; j <= slices; j++) {
        const t = j / slices
        const bend = arc * Math.sin(Math.PI * t) * Math.sin(4.1 * t + phase)
        const x = a[0] + sx * t - s * bend,
          z = a[2] + sz * t + c * bend
        const y =
          a[1] + (b[1] - a[1]) * (kind === 3 ? 1 - (1 - t) ** 3 : t) + 0.034 * Math.sin(t * 9.7 + phase)
        const radius = tip + (base - tip) * (kind === 3 ? (1 - t) ** 1.69 : 1 - t)
        const ring = positions.length / 3
        for (let side = 0; side < sides; side++) {
          const phi = (side * 6.283185) / sides
          const r = radius * (1 + 0.116 * Math.sin(phi * 3 + t * 5.3) + 0.091 * Math.sin(4 * phi + t))
          const q = Math.cos(phi),
            up = Math.sin(phi)
          const k = vertex(
            x - s * q * r,
            y + up * r,
            z + c * q * r,
            -s * q,
            up,
            c * q,
            kind,
            0.79 + 0.18 * up + 0.143 * rnd(),
            x,
            z,
          )
          const next = ring + ((side + 1) % sides)
          if (j) indices.push(k - sides, next - sides, k, k, next - sides, next)
        }
        if (j === 0 || j === slices) {
          for (let q = 1; q < sides - 1; q++) indices.push(ring, ring + q, ring + q + 1)
        }
      }
    }
    if (layer === 12) {
      for (let j = 0; j < 7; j++) {
        const a = j * 0.89 + rnd() * 0.46,
          c = Math.cos(a),
          s = Math.sin(a)
        const reach = 0.94 + 1.31 * rnd()
        trunk(
          3,
          [0.12 * c, 0.31 + 0.27 * rnd(), 0.12 * s],
          [c * reach, -0.073, s * reach],
          0.203 + 0.131 * rnd(),
          0.017,
          0.23,
        )
        if (j % 2 === 0)
          trunk(
            3,
            [0.49 * c, 0.086, 0.49 * s],
            [1.33 * c + 0.51 * s, -0.04, 1.33 * s - 0.51 * c],
            0.137,
            0.021,
            0.25,
            7,
          )
      }
    } else {
      trunk(4, [-1.74, 0.091, 0], [1.76, 0.059, 0], 0.172, 0.135, 0.071, 13)
      trunk(4, [-0.41, 0.086, 0.04], [0.81, 0.164, 0.58], 0.087, 0.021, 0.143, 7)
      trunk(4, [0.626, 0.074, -0.02], [0.91, 0.473, -0.37], 0.084, 0.026, 0.091, 8)
    }
  }
  return { positions, traits, normals, indices }
}
