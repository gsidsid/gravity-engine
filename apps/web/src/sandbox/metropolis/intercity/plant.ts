import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Works } from '../../port/kit'
import { uploadWorks } from '../../port/upload'
import { metal } from '../../port/metalwork'
import { gauge, type Guide, type Sample } from './survey'
import type { Bearing } from './bearings'
import { blue, brass, iron, silver, slate } from './structure'

type Eye = { x: number; y: number; z: number }
const copper = metal.satin(0xac6641),
  grit = metal.grit(slate),
  join = metal.satin(0x787c78),
  coat = metal.enamel(blue),
  rubber = metal.elastic(iron),
  dark = metal.carbon(0x32393b)
const signs = [-1, 1]

// A diaphragm takes the rail loads inboard to the keel. The far ends
// carry a tube and a maintenance light under the overhang.
function diaphragm(work: Works) {
  const g = work.g
  for (const s of signs) {
    g.beam(dark, [0, -2.185, 2.162 * s], [0, -1.473, 5.91 * s], 0.413, 0.453)
    g.beam(join, [0, -2.41, 2.183 * s], [0, -1.711, 5.927 * s], 0.144, 0.629)
    g.box(coat, [0, -1.609, 5.771 * s], [0.78, 0.445, 0.587])
    g.box(grit, [0, -2.29, 2.174 * s], [0.721, 0.498, 0.76])
    // Bare metal return of the side channel and an recessed diffuser.
    g.box(dark, [0, -0.864, 6.386 * s], [1.826, 0.344, 0.23])
    g.box(metal.optic(0xf5ce8e), [0, -0.891, 6.518 * s], [1.492, 0.092, 0.046])
    g.box(join, [0, -0.702, 6.461 * s], [1.931, 0.079, 0.182])
  }
}

// Separate shoes clamp to the rail base. All three layers fit below
// the running plane, with a continuous gap between the current rails.
function clamps(work: Works, shoe: number) {
  const g = work.g
  for (const s of signs) {
    const u = s * gauge
    g.box(dark, [0, -0.359, u], [0.571, 0.122, 5.021])
    g.box(join, [0, -0.296, u], [0.372, 0.062, 3.054])
    for (const q of signs) {
      const w = u + q * shoe
      for (const t of signs) {
        const a = w + t * 0.457
        g.box(grit, [0, -0.288, a], [0.392, 0.119, 0.308])
        g.box(join, [0, -0.197, a], [0.291, 0.08, 0.167])
        g.box(metal.turned(silver), [0, -0.14, a], [0.09, 0.061, 0.106])
      }
    }
  }
  g.box(rubber, [0, -0.127, 0], [0.091, 0.021, 1.797])
  g.box(join, [0.064, -0.124, 0], [0.041, 0.029, 1.819])
}

function cableCradle(work: Works) {
  const g = work.g
  for (const s of signs) {
    // High-temperature conductors in an open ceramic cradle.
    g.box(rubber, [0, -0.357, 3.79 * s], [1.234, 0.203, 0.681], 0.038)
    for (const t of signs)
      g.pipe(
        copper,
        [-0.618, -0.224, 3.79 * s + 0.144 * t],
        [0.618, -0.224, 3.79 * s + 0.144 * t],
        0.098,
        10,
      )
    g.box(join, [0, -0.119, 3.79 * s], [0.194, 0.058, 0.797], 0.011)
    for (const a of signs) {
      g.box(dark, [0.372 * a, -0.239, 3.79 * s], [0.114, 0.229, 0.793], 0.016)
      g.box(join, [0.372 * a, -0.114, 3.79 * s], [0.147, 0.041, 0.903], 0.011)
    }
    // An inset expansion plate and recesses for lifting hooks down the
    // centre spine. Rivets at the two anchors use solid hexagonal heads.
    g.box(grit, [0, -0.118, 0.491 * s], [0.838, 0.037, 0.513], 0.008)
    g.box(rubber, [0, -0.092, 0.491 * s], [0.293, 0.02, 0.091])
    for (const t of signs) {
      const x = 0.297 * t
      g.pipe(join, [x, -0.132, 0.493 * s], [x, -0.078, 0.493 * s], 0.047, 6)
    }
  }
}

function servicePod(work: Works) {
  const g = work.g
  for (const s of signs) {
    // The outer and inner plates leave a shadow gap above the optical
    // return. A copper expansion bend terminates at the next bulkhead.
    g.box(dark, [0, -1.273, 6.19 * s], [1.439, 0.284, 0.387], 0.061)
    g.box(coat, [0, -1.271, 6.396 * s], [1.218, 0.237, 0.074], 0.023)
    for (const t of signs) {
      const x = 0.512 * t
      g.pipe(join, [x, -1.269, 6.392 * s], [x, -1.269, 6.462 * s], 0.054, 8)
      g.pipe(copper, [0.372 * t, -1.371, 6.212 * s], [0.752 * t, -1.592, 5.814 * s], 0.066, 8)
      g.pipe(join, [0.721 * t, -1.572, 5.836 * s], [0.905 * t, -1.548, 5.686 * s], 0.096, 8)
    }
    g.box(dark, [0, -1.859, 5.773 * s], [0.492, 0.174, 0.364], 0.03)
    g.box(metal.optic(0xe8f0e9), [0, -1.937, 5.773 * s], [0.368, 0.051, 0.298], 0.012)
    for (const t of signs) {
      g.beam(grit, [0.165 * t, -2.47, 2.54 * s], [0.228 * t, -1.748, 5.747 * s], 0.09, 0.095)
      g.box(metal.amber(brass), [0.168 * t, -2.38, 2.821 * s], [0.094, 0.124, 0.29])
    }
  }
}

export function fittings(
  guides: Guide[],
  supports: Bearing[][],
  root: TransformNode,
  material: StandardMaterial,
  shoe: number,
) {
  // Only generate transforms for details visible from this neighbourhood.
  // Keep the four shared prototypes when moving between station districts.
  const length = 5.89
  const sectors = guides.flatMap((guide, i) => {
    const count = Math.floor((guide.length - 12) / length)
    const spacing = (guide.length - 12) / count
    const rows = []
    for (let first = 0; first < count; first += 25) {
      const last = Math.min(count, first + 25)
      const d = 6 + (first + last) * 0.5 * spacing
      const center = guide.at(d)
      const near = supports[i].filter((b) => Math.abs(b.distance - d) < 83)
      rows.push({ guide, first, last, center, spacing, near })
    }
    return rows
  })
  let prev: Eye | undefined
  function batch(name: string, build: (g: Works) => void) {
    let data = new Float32Array(32 * 16),
      n = 0,
      mesh: Mesh | undefined,
      capacity = 0
    return {
      place(p: Sample) {
        if (n === data.length) {
          const next = new Float32Array(2 * n)
          next.set(data)
          data = next
        }
        const k = 1 / Math.sqrt(1 + p.grade * p.grade),
          g = p.grade * k
        // Local X tangent, Y normal to the grade and Z tangential to
        // the level section. Piers remain vertical on the same grade.
        data[n] = p.c * k
        data[n + 1] = g
        data[n + 2] = p.s * k
        data[n + 4] = -g * p.c
        data[n + 5] = k
        data[n + 6] = -g * p.s
        data[n + 8] = -p.s
        data[n + 10] = p.c
        data[n + 12] = p.x
        data[n + 13] = p.y
        data[n + 14] = p.z
        data[n + 15] = 1
        n += 16
      },
      flush() {
        if (!n) {
          if (mesh) mesh.isVisible = false
          return
        }
        if (!mesh) {
          const g = new Works()
          build(g)
          mesh = uploadWorks(g, material, root, 'Intercity • ' + name)
          mesh.metadata = { gravityMobile: true }
        }
        if (capacity < data.length) {
          mesh.thinInstanceSetBuffer('matrix', data, 16, false)
          capacity = data.length
        } else mesh.thinInstanceBufferUpdated('matrix')
        mesh.thinInstanceCount = n / 16
        mesh.thinInstanceRefreshBoundingInfo()
        mesh.isVisible = true
        n = 0
      },
    }
  }
  const ribs = batch('web girders', diaphragm),
    pods = batch('collector housing', servicePod)
  const shoes = batch('rail anchors', (g) => clamps(g, shoe)),
    cables = batch('stator', cableCradle)
  const distance2 = (a: Eye, b: Eye) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
  return (eye: Eye) => {
    if (prev && distance2(prev, eye) < 11 ** 2) return
    prev = { x: eye.x, y: eye.y, z: eye.z }
    for (const { guide, first, last, center, spacing, near } of sectors) {
      if (distance2(center, eye) > 474 ** 2) continue
      for (let i = first; i < last; i++) {
        const d = 6 + (i + 0.5) * spacing,
          p = guide.at(d),
          distance = distance2(p, eye)
        if (distance > 390 ** 2) continue
        if (!near.some((b) => Math.abs(b.distance - d) < 1.764)) {
          ribs.place(p)
          if (distance < 151 ** 2) pods.place(p)
        }
        if (distance < 175 ** 2) {
          for (const step of [-1, 0, 1]) {
            shoes.place(step ? guide.at(d + (spacing * step) / 3) : p)
            if (distance < 88 ** 2) cables.place(guide.at(d + (spacing * (step - 0.5)) / 3))
          }
        }
      }
    }
    ribs.flush()
    pods.flush()
    shoes.flush()
    cables.flush()
  }
}
