import type { PortTheme } from '../berths/reserve'
import type { StreetModel } from './streetModels'
import plans, { type Asset } from './atlasPlans.ts'
import { readAtlas } from './elevations'

// The roof survey changes only portFace, after sky baking. Position,
// normal and index order depend solely on these fields and the climate.
export function skyKey({ family, variant, level }: StreetModel) {
  if (!Number.isInteger(family) || family < 0 || family >= 2048 ||
      !Number.isInteger(variant) || variant < 0 || variant > 3 || (level !== 0 && level !== 1)) return -1
  return family * 8 + variant * 2 + level
}

const magic = 0x534b5901
const climate = { alpine: 1, badlands: 2, ice: 3 }
export type SkyBook = { get(model: StreetModel): Float32Array | undefined }

/** Each record is a drawing key, vertex count and one Float32 per vertex.
 * The build also tags the compressed bytes and every generator input. */
export function writeStreetSky(theme: PortTheme, entries: Map<number, Float32Array>) {
  let size = 2
  for (const values of entries.values()) size += 2 + values.length
  const words = new Uint32Array(size), values = new Float32Array(words.buffer)
  words.set([magic, climate[theme]])
  let i = 2
  for (const [key, sky] of entries) {
    words[i++] = key
    words[i++] = sky.length
    values.set(sky, i)
    i += sky.length
  }
  return words.buffer
}

export function decodeStreetSky(theme: PortTheme, data: ArrayBuffer): SkyBook | undefined {
  if (data.byteLength % 4 || data.byteLength <= 8) return
  const words = new Uint32Array(data), values = new Float32Array(data)
  if (words[0] !== magic || words[1] !== climate[theme]) return
  const records = new Map<number, Float32Array>()
  for (let i = 2; i < words.length;) {
    const key = words[i++], count = words[i++]
    if (key >= 2048 * 8 || records.has(key) || !count || i + count > words.length) return
    records.set(key, values.subarray(i, i + count))
    i += count
  }
  return { get: model => model.theme === theme ? records.get(skyKey(model)) : undefined }
}

type Delivery = SkyBook & { theme: PortTheme; close(): void; settled: Promise<void> }
let current: Delivery | undefined

// A single low-priority download can overlap terminal construction. Never
// wait for it or resubmit work already sent to a baker. Release the entire
// book when street assembly ends, including cancelled or superseded loads.
export function primeStreetSky(theme: PortTheme, asset: Asset | undefined = plans?.[theme]?.sky) {
  if (current?.theme === theme) return current.settled
  current?.close()
  if (!asset || !globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return
  const request = new AbortController()
  let book: SkyBook | undefined
  const close = () => {
    clearTimeout(expire)
    if (current?.close === close) current = undefined
    book = undefined
    request.abort()
  }
  const expire = setTimeout(close, 45_000)
  const settled = readAtlas(asset, request.signal, 'low').then(data => {
    if (data && current?.close === close) book = decodeStreetSky(theme, data)
  }).catch(() => {
    // The ordinary worker or inline bake remains authoritative on any miss.
  })
  current = { theme, close, get: model => book?.get(model), settled }
  return settled
}

export function streetSkyFor(theme: PortTheme) {
  return current?.theme === theme ? current : undefined
}
