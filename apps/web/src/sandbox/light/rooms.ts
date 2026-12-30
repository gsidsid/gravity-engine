import { displayCorners, shopPitch } from '../citykit/fitout/openings.ts'

// Windows of buildings. A ray through the pane meets the reveal of the frame,
// the blind, and then a furnished room, all worked out in the shader from the
// number of the window. There are no room pictures and no extra geometry.

/** Share of rooms with their lights on. */
export const litShare = 0.67
/** Light of a lit room's white surfaces, in the units of the sun. */
export const roomLight = 0.254
// Occupied suites span task-only through fully lit. Keep the old mean
// of .95 so that block lights and the distant city retain their flux.
const lowPower = .225, powerRange = 1.45

/** Sheets of the port's atlas that are walls of windows, and the size of one
 * bay in metres. */
export const bays: Record<number, readonly [width: number, height: number]> = {
  3: [2.4, 3.6],
  11: [2.4, 3.6],
  18: [1.7, 3.5],
  19: [1.35, 3.3],
  27: [1.6, 2.6],
}
export const paneIds = Object.keys(bays).map(Number)

/** A wall of windows, in the axes of its mesh. */
export type Face = {
  id: number
  shop?: boolean
  /** Corner at the lower left seen from outside, then the edges from there. */
  corner: [number, number, number]
  across: [number, number, number]
  up: [number, number, number]
  seed: number
}
/** Find the walls of windows of a mesh, and tag their vertices with the two
 * edges and a seed. Sheets are always four vertices in a fixed order. */
export function facesOf(position: ArrayLike<number>, uv: ArrayLike<number>) {
  const count = position.length / 3,
    faces: Face[] = []
  let edges: Float32Array | undefined, rises: Float32Array | undefined
  for (let i = 0; i + 3 < count; i++) {
    const u = uv[i * 2],
      v = uv[i * 2 + 1]
    const display = u < -6.5 && u > -7.5 && v > 7 ? displayCorners(uv, i) : undefined
    if (!display && (u < 0 || v < 0)) continue
    const id = display ? 3 : Math.floor(u * 4) + 4 * Math.floor(v * 8)
    if (!bays[id]) continue
    const wide = uv[i * 2 + 2] - u,
      high = uv[i * 2 + 5] - v
    if (!display && (
      wide < 0.2 ||
      high < 0.02 ||
      Math.abs(uv[i * 2 + 6] - u) > 1e-3 ||
      Math.abs(uv[i * 2 + 3] - v) > 1e-3
    ))
      continue
    const at = (k: number) =>
      [0, 1, 2].map((j) => position[(i + k) * 3 + j]) as [number, number, number]
    const top = at(display?.ul ?? 0),
      right = at(display?.ur ?? 1),
      low = at(display?.ll ?? 3)
    const across = right.map((x, j) => x - top[j]) as Face['across'],
      up = top.map((x, j) => x - low[j]) as Face['up']
    // Adding another facade earlier in a streamed prototype must not
    // renumber all remaining rooms. Anchor to its surveyed lower corner.
    // The close drawing raises the shop sill to receive the top cap.
    // Its lintel and centreline survive that change of scale. A rider
    // approaching a shop should retain the same merchandise and lamps.
    const idAt = display?.shop
      ? Math.round(low[0]+.5*across[0])*181 + Math.round(top[1])*89 +
        Math.round(low[2]+.5*across[2])*113 + Math.round(across[0])*47 + Math.round(across[2])*59
      : Math.round(low[0] * 4) * 181 + Math.round(low[1] * 4) * 89 +
        Math.round(low[2] * 4) * 113 + Math.round(across[0]) * 47 + Math.round(across[2]) * 59
    const seed = 1 + (((idAt + id * 97) % 997) + 997) % 997
    const face: Face = { id, corner: low, across, up, seed }
    if (display?.shop) face.shop = true
    faces.push(face)
    edges ??= new Float32Array(count * 4)
    rises ??= new Float32Array(count * 3)
    for (let k = 0; k < 4; k++) {
      edges.set([...across, seed], (i + k) * 4)
      rises.set(up, (i + k) * 3)
    }
    i += 3
  }
  return { faces, edges, rises }
}

// The same numbers as paneHash, so that both sides agree on which rooms are lit.
const f32 = Math.fround,
  part = (x: number) => f32(x - Math.floor(x))
export function paneHash(x: number, y: number) {
  const k = f32(0.1031)
  const a = part(f32(f32(x) * k)),
    b = part(f32(f32(y) * k))
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  return part((a + d + b + d) * (a + d))
}

/** Lit windows seen as a source: glow and fog can treat it as a lamp. */
export type WindowLight = {
  /** Middle of the source and the way it faces, in the axes of the site. */
  at: [number, number, number]
  normal: [number, number, number]
  /** Lit glass, square metres. */
  area: number
  /** Mean linear light of that glass, in the units of the sun: a white wall in
   * full sun would be sun / pi. */
  color: [number, number, number]
}
/** Lights of one wall of windows, room by room. `offset` is what the shader
 * adds to the seed of an instance. */
export function roomLights(face: Face, offset = 0): WindowLight[] {
  const length = (v: readonly number[]) => Math.hypot(v[0], v[1], v[2])
  const { across, up, corner } = face,
    width = length(across),
    height = length(up),
    [bw, bh] = face.shop ? [shopPitch, 3.6] : bays[face.id]
  const columns = Math.max(1, Math.floor(width / bw + 0.5)),
    storeys = Math.max(1, Math.floor(height / bh + 0.5))
  const seed = face.seed + offset,
    other = (seed * 7) % 97,
    tall = height / storeys > 2.6
  // Seen from outside, across crossed with up points out of the wall.
  const normal = [0, 1, 2].map(
    (i) =>
      (across[(i + 1) % 3] * up[(i + 2) % 3] - across[(i + 2) % 3] * up[(i + 1) % 3]) /
      Math.max(1e-6, width * height),
  ) as WindowLight['normal']
  const lights: WindowLight[] = []
  for (let y = 0; y < storeys; y++) {
    const wide = tall ? 2 + Math.floor(3 * paneHash(y, seed)) : 3
    for (let first = 0; first * wide < columns; first++) {
      const id = [first + seed, y + other] as const,
        hash = (k: number) => paneHash(f32(id[0] + f32(k)), f32(id[1] + f32(k)))
      if (hash(23) < 1 - litShare) continue
      const from = first * wide,
        count = Math.min(wide, columns - from),
        u = (from + count / 2) / columns,
        v = (y + 0.5) / storeys
      const hue = hash(17.3),
        use = hash(41.7)
      const warm = hue > 0.62 ? [0.71, 0.90, 1.05] : hue > 0.3 ? [1, 0.81, 0.62] : [1.03, 0.65, 0.34]
      const lamps = use < 0.6 ? 1 : use < 0.72 ? 0.55 : use < 0.8 ? 0.32 : use < 0.88 ? 0.7 : 1
      const strength = roomLight * 0.42 * lamps * (lowPower + powerRange * hash(61)) * 0.6
      lights.push({
        at: [0, 1, 2].map((i) => corner[i] + across[i] * u + up[i] * v) as WindowLight['at'],
        normal,
        area: ((width / columns) * count * height * (tall ? 0.8 : 0.9)) / storeys,
        color: warm.map((c) => c * strength) as WindowLight['color'],
      })
    }
  }
  return lights
}
/** Join sources of one wall that lie in the same cube of `size` metres. */
export function gatherLights(lights: readonly WindowLight[], size: number) {
  const cells = new Map<string, WindowLight>()
  for (const l of lights) {
    const key = [
      ...l.at.map((x) => Math.floor(x / size)),
      ...l.normal.map((x) => Math.round(x * 4)),
    ].join()
    const c = cells.get(key)
    if (!c) {
      cells.set(key, { at: [...l.at], normal: l.normal, area: l.area, color: [...l.color] })
      continue
    }
    const area = c.area + l.area,
      k = l.area / area
    for (let i = 0; i < 3; i++) {
      c.at[i] += (l.at[i] - c.at[i]) * k
      c.color[i] += (l.color[i] - c.color[i]) * k
    }
    c.area = area
  }
  return [...cells.values()]
}
