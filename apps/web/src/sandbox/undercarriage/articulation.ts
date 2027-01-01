import { flightPaint } from '../vessel/paint.ts'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell, type V, type Axes } from '../vessel/geometry.ts'
import type { StockPart } from '../vessel/stock.ts'
import { landingGeometry, pin, shutter, linkage, wheelLayout, wheels } from './layout.ts'

type Stroke = ReturnType<typeof linkage>
export type Joint = 'tie' | 'arm' | 'pad' | 'piston' | 'cylinder' | 'left' | 'right'
type Section = {
  from: number
  end: number
  origin: V
  joint: Joint
}
export type GearMotion = { pieces: Section[]; local: Float32Array; normals: Float32Array }
type Builder = (shell: Shell, joint: Joint, trim: boolean) => void

// Each part is built once at its pivot, with local X along the pin-to-pin
// line. Moving both endpoints of an oleo would stretch its seals and bolts.
function pose(joint: Joint, k: Stroke): [V, Axes] {
  const pitch = (x: number, y: number, a: number): [V, Axes] => {
    const c = Math.cos(a),
      s = Math.sin(a)
    return [
      [x, y, 0],
      [
        [c, s, 0],
        [-s, c, 0],
        [0, 0, 1],
      ],
    ]
  }
  switch (joint) {
    case 'tie':
      return pitch(pin.x - pin.tie, pin.y - pin.lead, -k.arm)
    case 'arm':
      return pitch(pin.x, pin.y, -k.arm)
    case 'pad':
      return pitch(k.ankleX, k.ankleY, 0)
    case 'piston':
      return pitch(k.lugX, k.lugY, k.ram)
    case 'cylinder':
      return pitch(pin.trunnion, pin.y, k.ram)
    default: {
      const side = joint === 'left' ? -1 : 1
      const c = Math.cos(k.door),
        s = -side * Math.sin(k.door)
      return [
        [0, shutter.y, side * shutter.hinge],
        [
          [1, 0, 0],
          [0, c, s],
          [0, -s, c],
        ],
      ]
    }
  }
}

function place(section: Section, k: Stroke): [V, Axes] {
  const [point, axes] = pose(section.joint, k)
  const [station, , beam] = section.origin
  // Rotate each aft cassette through 180 degrees, preserving winding.
  const side = Math.sign(station)
  for (const a of axes) {
    a[0] *= side
    a[2] *= side
  }
  return [[station + side * point[0], point[1], beam + side * point[2]], axes]
}

type Buffer = number[] | Float32Array
function rigid(src: Buffer, dest: Buffer, part: Section, axes: Axes, shift?: V) {
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = axes
  const dx = shift?.[0] ?? 0,
    dy = shift?.[1] ?? 0,
    dz = shift?.[2] ?? 0
  for (let i = part.from; i < part.end; i += 3) {
    const x = src[i],
      y = src[i + 1],
      z = src[i + 2]
    dest[i] = dx + xx * x + yx * y + zx * z
    dest[i + 1] = dy + xy * x + yy * y + zy * z
    dest[i + 2] = dz + xz * x + yz * y + zz * z
  }
}

/** The release stores the immutable joint coordinates once. Recreate
 * the fully extended pose with the very same transforms as the bake. */
export function extendGear({ pieces, local, normals }: GearMotion, pos: Buffer, norm: Buffer) {
  const extended = linkage(1)
  for (const part of pieces) {
    const [offset, axes] = place(part, extended)
    rigid(local, pos, part, axes, offset)
    rigid(normals, norm, part, axes)
  }
}

export function truckShell(build: Builder) {
  const shell = new Shell(true)
  const pieces: Section[] = []
  // Keep the shutters first. With the latches home all of the following
  // triangles are hidden inside the bays and need no draw or pick work.
  let coarse = 0,
    closed = 0
  const leaves: Joint[] = ['left', 'right']
  const links: Joint[] = ['arm', 'tie', 'pad', 'piston', 'cylinder']
  for (const parts of [leaves, links])
    for (const trim of [false, true]) {
      for (const origin of landingGeometry.feet) {
        for (const joint of parts) {
          const from = shell.pos.length
          build(shell, joint, trim)
          if (shell.pos.length > from)
            pieces.push({ from, end: shell.pos.length, origin: [...origin], joint })
        }
      }
      if (parts === leaves && trim) closed = shell.idx.length
      if (parts === links && !trim) coarse = shell.idx.length
    }
  const motion = { pieces, local: new Float32Array(shell.pos), normals: new Float32Array(shell.norm) }
  extendGear(motion, shell.pos, shell.norm)
  return { shell, coarse, closed, motion }
}

// The drive studs are the only non-axisymmetric parts of the moving
// wheel faces. Rotate them about the level axles without rolling the
// tyre's faceted contact patch below the solver's support plane.
function wheelStuds(motion: GearMotion, profile: typeof wheels, mesh: Mesh) {
  const finish = mesh.getVerticesData('uv2')!
  const [, rough, metal] = flightPaint.steel
  const { axleHeight, size, centers } = wheelLayout(profile)
  const { local, normals } = motion
  const groups: { indices: number[]; station: number; center: number }[] = []
  const minZ = profile.track + .068 * size
  const inner = (.043 * size) ** 2, outer = (.064 * size) ** 2
  for (const { joint, origin, from, end } of motion.pieces) {
    if (joint !== 'pad') continue
    // The six 8 mm radius studs sit on a 53 mm bolt circle, between
    // the 42 mm locking cap and the raised bead. Use the immutable
    // cassette coordinates for both generated and baked trucks.
    const axles = centers.map(center => ({ indices: [] as number[], station: origin[0], center }))
    for (let i = from; i < end; i += 3) {
      if (Math.abs(local[i+2]) < minZ) continue
      // The zinc brake carrier lip reaches the same bolt circle.
      const j = (i / 3) * 2
      if (Math.abs(finish[j] - rough) > .001 || Math.abs(finish[j+1] - metal) > .001) continue
      const x = local[i], y = local[i+1] - axleHeight
      const axle = Math.round(((x / profile.pitch) + 1) * (profile.axles - 1) / 2)
      if (axle < 0 || axle >= axles.length) continue
      const dx = x - centers[axle], r2 = dx * dx + y * y
      if (r2 > inner && r2 < outer) axles[axle].indices.push(i)
    }
    for (const axle of axles) if (axle.indices.length) groups.push(axle)
  }
  return (k: Stroke, angle: number, p: Buffer, n: Buffer) => {
    const c = Math.cos(angle), s = Math.sin(angle)
    for (const { indices, station, center } of groups) {
      const side = Math.sign(station)
      const x0 = station + side * (k.ankleX + center), y0 = k.ankleY + axleHeight
      for (const i of indices) {
        const x = side * (local[i] - center), y = local[i+1] - axleHeight
        p[i] = x0 + c*x - s*y
        p[i+1] = y0 + s*x + c*y
        n[i] = c*side*normals[i] - s*normals[i+1]
        n[i+1] = s*side*normals[i] + c*normals[i+1]
      }
    }
  }
}

/** Single draw for every moving link. Upload only on pose changes.
 * The vertex stream seen by picking, sunlight and the colour pass is the
 * same. Bind coordinates are immutable so a replay can't accumulate drift. */
export function articulated(
  build: Builder,
  upload: (shell: Shell | StockPart, coarse: number, closed: number) => Mesh,
  packed?: StockPart,
  profile = wheels,
) {
  const { shell, coarse, closed, motion } = packed?.motion
    ? { shell: packed, coarse: packed.coarse, closed: packed.closed, motion: packed.motion }
    : truckShell(build)
  const { pieces, local, normals } = motion
  const mesh = upload(shell, coarse, closed)
  const p = 'position' in shell ? shell.position : new Float32Array(shell.pos)
  const n = 'position' in shell ? shell.normal : new Float32Array(shell.norm)
  mesh.setVerticesData('position', p, true)
  mesh.setVerticesData('normal', n, true)
  let last = 1, previous = 0, angle = 0
  let spin: ReturnType<typeof wheelStuds> | undefined
  return (stroke: number, compression = 0, phase = 0) => {
    const moving = stroke !== last || compression !== previous
    if (!moving && angle === phase) return
    const stationaryDoors = last >= 0.2 && stroke >= 0.2
    const stationaryArms = last <= 0.2 && stroke <= 0.2
    last = stroke
    previous = compression
    const k = linkage(stroke, compression)
    if (moving) for (const part of pieces) {
      const door = part.joint === 'left' || part.joint === 'right'
      if (door ? stationaryDoors : stationaryArms) continue
      const [offset, axes] = place(part, k)
      if (door) {
        rigid(local, p, part, axes, offset)
        rigid(normals, n, part, axes)
        continue
      }
      // The linkage moves entirely in XY. The parallel tie also keeps
      // every pad level so its plated faces retain their bind normals.
      const [dx, dy] = offset, [[xx, xy], [yx, yy]] = axes
      if (part.joint === 'pad') {
        for (let i = part.from; i < part.end; i += 3) {
          p[i] = dx + xx * local[i]
          p[i+1] = dy + local[i+1]
        }
      } else {
        for (let i = part.from; i < part.end; i += 3) {
          p[i] = dx + xx * local[i] + yx * local[i+1]
          p[i+1] = dy + xy * local[i] + yy * local[i+1]
          n[i] = xx * normals[i] + yx * normals[i+1]
          n[i+1] = xy * normals[i] + yy * normals[i+1]
        }
      }
    }
    if (phase || angle) {
      spin ??= wheelStuds(motion, profile, mesh)
      spin(k, phase, p, n)
    }
    angle = phase
    mesh.updateVerticesData('position', p, moving)
    mesh.updateVerticesData('normal', n)
  }
}
