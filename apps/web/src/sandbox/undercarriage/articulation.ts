import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell, type V, type Axes } from '../vessel/geometry.ts'
import type { StockPart } from '../vessel/stock.ts'
import { landingGeometry, pin, shutter, linkage } from './layout.ts'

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

/** Single draw for every moving link. Upload only on stroke changes.
 * The vertex stream seen by picking, sunlight and the colour pass is the
 * same. Bind coordinates are immutable so a replay can't accumulate drift. */
export function articulated(
  build: Builder,
  upload: (shell: Shell | StockPart, coarse: number, closed: number) => Mesh,
  packed?: StockPart,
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
  let last = 1
  return (stroke: number) => {
    if (stroke === last) return
    const stationaryDoors = last >= 0.2 && stroke >= 0.2
    const stationaryArms = last <= 0.2 && stroke <= 0.2
    last = stroke
    const k = linkage(stroke)
    for (const part of pieces) {
      const door = part.joint === 'left' || part.joint === 'right'
      if (door ? stationaryDoors : stationaryArms) continue
      const [offset, axes] = place(part, k)
      rigid(local, p, part, axes, offset)
      rigid(normals, n, part, axes)
    }
    mesh.updateVerticesData('position', p, true)
    mesh.updateVerticesData('normal', n)
  }
}
