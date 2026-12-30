import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, type V, Y, Z } from '../../vessel/geometry'
import { alloy, iron, seal, sides, steel, tyre, vehicle } from './schedule'

// These off-road vehicles are issued directly to a site. Their IDs are
// local to campFleet and never enter the six scheduled traffic classes.
export const campSpec = [
  [5.65, 2.26, 2.12, 6.37],
  [7.36, 2.70, 3.20, 8.92],
] as const
export const campAxles = [[-1.69, 1.736], [-2.525, -0.94, 2.335]]
export const campRolling = [[0.456, 0.774], [0.548, 0.922]] as const
export const campLamps = [[0.774, 0.833, 2.808, -2.808], [0.927, 0.99, 3.663, -3.663]] as const

export const sand = metal.grit(0x8c7660)
export const oxide = metal.grit(0x774530)
export const gasket = metal.elastic(0x343333)
export const zinc = metal.satin(0x989687)
export const rubbed = metal.turned(0xaba18b)
export const black = metal.carbon(0x292e2e)
export const flange = metal.carbon(0x514d42)
export const amber = metal.amber(0xd99840)

export function outfitter(g: Works, theme: PortTheme, job: number, lod: number) {
  const carrier = job === 1
  const b = vehicle(g, theme, carrier ? 2 : 4, lod)
  const [length, width] = campSpec[job]
  const [radius, drive] = campRolling[job]
  const muted = theme === 'badlands'
  return {
    ...b, job, carrier, radius, drive,
    end: length / 2, width: width / 2,
    section: carrier ? 0.158 : 0.136,
    side: carrier ? 1.143 : 0.967,
    stations: campAxles[job],
    lip: 2 * radius + 0.214,
    paint: muted ? metal.enamel(carrier ? 0x927153 : 0x657266) : b.ink,
    spare: muted ? metal.enamel(carrier ? 0x664137 : 0xaa8154) : b.accent,
    white: muted ? metal.ceramic(0xb4aa8c) : b.livery,
  }
}
export type Camp = ReturnType<typeof outfitter>

// Chevron shoes are real blocks on a recessed carcass. Each spans only
// one half of the tread; the centre channel remains open to shed gravel.
function shoes(v: Camp, s: number, z: number) {
  const { t, drive, radius: r, section: d } = v
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    const radial: V = [0, Math.cos(a), Math.sin(a)]
    const tangent: V = [0, -Math.sin(a), Math.cos(a)]
    for (const hand of sides) {
      const point = (q: number, h: number, lead: number): V => {
        const angle = a + 0.105 * (q - 0.051) + lead
        return [s * (drive + hand * d * q), r + r * h * Math.cos(angle), z + r * h * Math.sin(angle)]
      }
      const ring = (h: number, w: number) => [
        point(0.051, h, 0), point(0.788, h - 0.016, 0),
        point(0.788, h - 0.016, w), point(0.051, h, w),
      ]
      const low = ring(0.937, 0.155)
      const high = ring(1, 0.112)
      t.face(high, gasket, radial)
      const hints: V[] = [[0, -tangent[1], -tangent[2]], [s * hand, 0, 0], tangent, [-s * hand, 0, 0]]
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        t.face([high[j], high[k], low[k], low[j]], tyre, hints[j])
      }
    }
  }
}

function wheel(v: Camp, s: number, z: number) {
  const { t, g, mid, fine, drive, radius: r, section: d } = v
  const at: V = [s * drive, r, z]
  const axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const n = fine ? 40 : mid ? 20 : 12
  // Backplate and axle stay stationary. The tyre, hub and wheel nuts
  // share the same rotor and tangent pivot as a scheduled road vehicle.
  t.pipe(iron, [s * 0.263, r, z], [s * (drive - d + 0.026), r, z], r * 0.288, fine ? 16 : 8)
  if (mid) t.pipe(flange, [s * (drive - d - 0.092), r, z],
    [s * (drive - d - 0.024), r, z], r * 0.477, fine ? 20 : 12)
  g.articulated(-32-z, () => {
    const h = fine ? 0.961 * r : r
    t.turn(tyre, at, [
      [-d, 0], [-d, 0.813 * r], [-d * 0.727, h], [d * 0.711, h],
      [d, 0.835 * r], [d, 0.531 * r],
    ], n, axis)
    t.turn(zinc, at, [[d, 0.531*r], [1.042*d, 0.495*r], [d * 0.764, 0.405*r]], n, axis)
    t.turn(iron, at, [[d * 0.764, 0.405*r], [d * 0.764, 0]], n, axis)
    if (!mid) return
    // Driven sleeve between the hub and the stationary brake carrier.
    // Its inner flange sits just beyond the rotary oil seal.
    t.turn(flange, at, [
      [-1.189*d, 0.279*r], [-1.189*d, 0.356*r],
      [-1.072*d, 0.399*r], [-0.957*d, 0.399*r],
    ], 16, axis)
    t.turn(v.paint, at, [
      [0.71*d, 0.264*r], [1.043*d, 0.23*r], [1.174*d, 0.158*r], [1.174*d, 0],
    ], 16, axis)
    if (!fine) return
    shoes(v, s, z)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const point = (q: number, h: number, da: number): V => [
        s * (drive + d*q), r + r*h*Math.cos(a+da), z + r*h*Math.sin(a+da),
      ]
      t.beam(steel, point(0.848, 0.228, 0), point(0.826, 0.426, 0.112), 0.067, 0.074)
      t.pipe(alloy, point(0.709, 0.296, 0.063), point(1.161, 0.296, 0.063), 0.017, 6)
      t.pipe(black, point(0.979, 0.738, 0.26), point(1.023, 0.738, 0.26), 0.038, 8)
    }
    t.turn(rubbed, at, [[1.16*d, 0.101*r], [1.207*d, 0.093*r], [1.207*d, 0]], 12, axis)
  }, r*0.25)
}

// Tangent 45-degree folds enclose a full steering sweep. A bright folded
// edge returns into the darker outer armour, then the rubber inner liner.
function arch(v: Camp, s: number, z: number) {
  const { t, mid, fine, width, radius: r } = v
  const a = r + 0.083
  const x = width - 0.046
  const corner = Math.SQRT2 - 1
  const at = (j: number, d: number, p: number): V => {
    const radial = a + d
    const dz = (j < 3 ? -1 : 1) * (j === 2 || j === 3 ? corner : 1)
    const height = j === 0 || j === 5 ? r - 0.124 : r + radial * (j === 1 || j === 4 ? corner : 1)
    return [s * p, height, z + radial * dz]
  }
  const section = (j: number): V[] => [
    at(j, 0, 0.365), at(j, 0, x - 0.025), at(j, 0.022, x),
    at(j, 0.094, x), at(j, 0.116, x - 0.022), at(j, 0.116, 0.365),
  ]
  for (let j = 0; j < 5; j++) {
    const p = section(j), q = section(j+1)
    const zSign = j < 2 ? -1 : j > 2 ? 1 : 0
    const ySign = j === 0 || j === 4 ? 0 : 1
    const normals: V[] = [
      [0,-ySign,-zSign], [s,-ySign,-zSign], [s,0,0],
      [s,ySign,zSign], [0,ySign,zSign], [-s,0,0],
    ]
    const paint = [seal, zinc, v.paint, rubbed, flange, black]
    for (let i = 0; i < p.length; i++) {
      const k = (i + 1) % p.length
      t.face([p[i], p[k], q[k], q[i]], paint[i], normals[i])
    }
    if (j === 0) t.face(p, black, [0,-1,0])
    if (j === 4) t.face(q, black, [0,-1,0])
  }
  if (!mid) return
  for (const q of sides) {
    t.box(v.spare, [s*(x-0.008), r+0.048, z+q*(a+0.061)], [0.029,0.183,0.078])
    if (!fine) continue
    for (const h of [r-0.057,r+0.018,r+0.128])
      t.pipe(zinc, [s*(x-0.013),h,z+q*(a+0.056)], [s*(x+0.012),h,z+q*(a+0.056)], 0.014, 6)
    for (const u of [0.133,0.327]) {
      const y = r+a+0.053-u*0.707
      const k = z+q*((a+0.053)*corner+u*0.707)
      t.pipe(steel,[s*(x-0.025),y,k],[s*(x+0.008),y,k],0.017,8)
    }
  }
}

export function frame(v: Camp) {
  const { t, stations, end, radius:r, mid, fine, lip } = v
  for (const s of sides) {
    t.box(flange, [s*0.309, r+0.186, 0], [0.151,0.286,2*end-0.391], mid ? 0.048 : 0)
    for (const z of stations) {
      t.box(iron, [s*0.321, (lip+r)*0.5, z], [0.167,lip-r+0.071,0.763], mid ? 0.021 : 0)
      arch(v,s,z)
      wheel(v,s,z)
      if (!fine) continue
      for (const q of sides) {
        const u: V = [s*0.405,r+0.032,z+q*0.074]
        const k: V = [s*0.369,r+0.322,z+q*0.284]
        t.pipe(amber,u,k,0.044,12)
        t.pipe(alloy,u,[s*0.387,r+0.153,z+q*0.161],0.052,12)
      }
    }
  }
  // Raised skid tray between the axles. Differential housings remain
  // lower than the tray so their silhouette reads from across a yard.
  for (const z of stations) {
    t.pipe(iron,[-0.278,r,z],[0.278,r,z],r*0.301,mid ? 14 : 8)
    t.turn(flange,[0,r,z],[[-0.178,0],[-0.178,0.066],[-0.094,0.178],[0.105,0.178],[0.181,0.081],[0.181,0]],
      mid ? 16 : 8,[Z,[1,0,0],Y])
  }
  const q = (stations.at(-1)!+stations.at(-2)!)*0.5
  t.box(black,[0,r+0.079,q],[1.296,0.186,1.534],mid ? 0.042 : 0)
  if (fine) for (const s of sides)
    t.box(steel,[s*0.511,r-0.011,q],[0.062,0.033,1.29],0.009)
}
