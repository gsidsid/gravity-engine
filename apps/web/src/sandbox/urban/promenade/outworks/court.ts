import type { PortTheme } from '../../../berths/reserve'
import { down, type Stock } from '../../../citykit/infrastructure/stock'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y } from '../../../vessel/geometry'

export type Court = Stock & { theme: PortTheme; lod: 0 | 1 | 2 }
export const grade = 0.036
export const body = metal.carbon(0x384449)
export const brass = metal.satin(0xb88553)
export const pale = metal.ceramic(0xc9cbc2)
export const dock = metal.satin(0x777d7c)
export const liner = metal.elastic(0x20292d)
export const step = metal.turned(0xabab9f)

// The shoulders of the apron taper into the existing walk. No duplicate
// floor beneath the paving or painted hard border outside its survey.
export function apron(q: Court, points: [number, number][], service = false) {
  const { g, frost, dust } = q
  const rim = points.map(([x, z]): V => [x, 0, z])
  const top = points.map(([x, z]): V => [x * 0.978, grade, z * 0.978])
  const paint = service
    ? metal.footway(frost ? 0x677381 : dust ? 0x77655a : 0x636a68)
    : metal.footway(frost ? 0x97a1a9 : dust ? 0xac9073 : 0x959689)
  g.face(top, paint, Y)
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    g.face([rim[i], rim[j], top[j], top[i]], q.m.tread, Y)
  }
}

// Recessed downlights have a visible cut-off from above. Only the lens
// faces contribute to local spill, independent of the trim's tessellation.
export function strip(q: Court, x: number, y: number, z: number, w: number, light: Coating) {
  const { g, fine } = q
  g.box(liner, [x, y - 0.028, z], [w + 0.195, 0.106, 0.282], fine ? 0.036 : 0)
  g.face(
    [
      [x - w / 2, y - 0.084, z - 0.053],
      [x + w / 2, y - 0.084, z - 0.053],
      [x + w / 2, y - 0.084, z + 0.053],
      [x - w / 2, y - 0.084, z + 0.053],
    ],
    light,
    down,
  )
  if (!fine) return
  for (const j of [-1, 1]) {
    g.box(dock, [x + j * (w / 2 + 0.041), y - 0.051, z], [0.086, 0.147, 0.248], 0.015)
    g.box(q.m.frame, [x, y - 0.093, z + j * 0.097], [w + 0.072, 0.067, 0.072], 0.011)
  }
}

// Cast trench cover. Two solid mating flanges leave a dark groove, not
// a floating strip of black texture. Keep the surface wheelchair flush.
export function drain(q: Court, x: number, z: number, length: number) {
  const { g } = q
  g.box(liner, [x, 0.035, z], [length, 0.006, 0.205])
  for (const k of [-1, 1]) g.box(dock, [x, 0.035, z + k * 0.112], [length - 0.021, 0.008, 0.031])
  if (!q.fine) return
  const n = Math.floor(length / 0.079)
  for (let i = 0; i < n; i++)
    g.box(dock, [x + length * ((i + 0.5) / n - 0.5), 0.038, z], [0.041, 0.004, 0.201])
}
