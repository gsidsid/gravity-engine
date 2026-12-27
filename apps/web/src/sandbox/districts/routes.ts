import { destinations } from '../headhouses/termini.ts'
import { serviceLanes } from '../berths/connections.ts'
import { smooth, type LandData } from '../land/field.ts'
import { urbanClearance, type District, type Road, type SitePlan } from '../simulation/sites.ts'
import { courtyard, standApproach } from './courtyard.ts'
import { settlementAtlas } from '../settlementLight/atlas.ts'
import { reserve } from '../berths/reserve.ts'

// One set of lines feeds the clearance query and both resolutions of the
// ground shader. The simulation plans them and cuts them into the ground, so
// paint, trucks and contact agree. See apps/worker/src/planet/roads.rs.
export const bins = 256
const metres = 80
const halfSpan = bins * metres * 0.5

/** Anything paved. Only a planned road has a height of its own: courts and
 * pads lie on level ground. */
type Strip = Omit<Road, 'deck'> & { deck?: Road['deck']; service?: number }

// A pad fits in the same guide texture as its approaches. Outside the
// measured extent or on WebGL 1 the isolated pad mesh remains available.
export function chartedPad(d: District) {
  return !!(d.pad && d.hub && Math.max(Math.abs(d.hub[0]), Math.abs(d.hub[1])) + d.pad + 12 < halfSpan)
}

type Network = ReturnType<typeof build>
const none: readonly Road[] = []
const networks = new WeakMap<object, Network>()
function bin(v: number) {
  return Math.floor((v + halfSpan) / metres)
}
type SurveyedLand = LandData & {site?: SitePlan}
function build(data: SurveyedLand) {
  const town = urbanClearance(data.site)
  const apron = reserve(data.theme, data.districts)
  // The plots of the outer halls are mostly open ground, the halls are not.
  const hall = reserve(data.theme, data.districts, true)
  const sections = data.roads ?? none
  const cells = new Map<number, Strip[]>()
  let entries = 0
  const courts = data.districts?.flatMap((d) => courtyard(d).paths) ?? []
  // Negative end width identifies circular pavement. Never add this to
  // routes consumed by traffic: it has no drivable centreline.
  const pads: Strip[] = []
  for (const d of data.districts ?? [])
    if (chartedPad(d) && d.pad && d.hub)
      pads.push({ a: d.hub, b: standApproach(d) ?? d.hub, half: d.pad, endHalf: -d.pad, offset: 0 })
  for (const line of [...destinations(data, sections), ...courts, ...pads, ...serviceLanes(data)]) {
    const { a, b } = line
    const margin = line.endHalf < 0 ? line.half + 12 : 46
    const left = Math.max(0, bin(Math.min(a[0], b[0]) - margin)),
      right = Math.min(bins - 1, bin(Math.max(a[0], b[0]) + margin))
    const top = Math.max(0, bin(Math.min(a[1], b[1]) - margin)),
      bottom = Math.min(bins - 1, bin(Math.max(a[1], b[1]) + margin))
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const key = i + j * bins
        let bucket = cells.get(key)
        if (!bucket) cells.set(key, (bucket = []))
        bucket.push(line)
        entries++
      }
  }
  function roadClearance(x: number, z: number) {
    const i = bin(x),
      j = bin(z)
    if (i < 0 || j < 0 || i >= bins || j >= bins) return Infinity
    const lines = cells.get(i + j * bins)
    let near = Infinity
    if (!lines) return near
    for (const { a, b, half, endHalf } of lines) {
      if (endHalf < 0) {
        near = Math.min(near, Math.hypot(x - a[0], z - a[1]) - half - 4.2)
        continue
      }
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      const u = x - a[0] - t * dx,
        v = z - a[1] - t * dz
      near = Math.min(near, Math.sqrt(u * u + v * v) - (half + t * (endHalf - half)) - 4.2)
    }
    return near
  }
  const clearance = (x: number, z: number, low = false) =>
    Math.min((low ? hall : apron)(x, z), roadClearance(x, z), town?.(x, z) ?? Infinity)
  /** Height of the road at a place on it. Where roads meet, the closest one
   * decides, as it does in the contact ground. */
  function deck(x: number, z: number) {
    const lines = cells.get(bin(x) + bin(z) * bins)
    if (!lines) return
    let close = Infinity,
      sum = 0,
      total = 0
    const near: [away: number, deck: number][] = []
    for (const { a, b, half, endHalf, deck } of lines) {
      if (!deck) continue
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      const away = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
      if (away > half + t * (endHalf - half)) continue
      near.push([away, deck[0] + t * (deck[1] - deck[0])])
      close = Math.min(close, away)
    }
    for (const [away, height] of near) {
      const weight = 1 - smooth((away - close) / (2 + Math.max(0, close - 6)))
      sum += weight * height
      total += weight
    }
    return total ? sum / total : undefined
  }
  function packing() {
    // Sparse variable length lookup per 80 m cell. Endpoint data stays in
    // metres so new contact patches can resolve sub-pixel lane paint.
    const light = settlementAtlas(data.districts ?? [], 2 * entries)
    const rows = bins + Math.ceil((2 * entries + light.texels) / bins)
    const pixels = new Float32Array(bins * rows * 4)
    let at = bins * bins
    for (const [key, lines] of cells) {
      pixels[key * 4] = at
      pixels[key * 4 + 1] = lines.length
      for (const { a, b, half, offset, endHalf, service = 0 } of lines) {
        pixels.set([a[0], a[1], b[0], b[1], half, offset, endHalf, service], at * 4)
        at += 2
      }
    }
    light.write(pixels, at)
    return { pixels, rows }
  }
  return { clearance, roadClearance, deck, packing, sections, courts }
}

export function routes(data: SurveyedLand) {
  // Several surveys of one site share its plan, so they share the network.
  const plan = data.site ?? data.roads ?? data.districts ?? data
  let map = networks.get(plan)
  if (!map) {
    map = build(data)
    networks.set(plan, map)
  }
  return map
}
