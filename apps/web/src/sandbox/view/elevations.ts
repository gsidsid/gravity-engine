import type { PortTheme } from '../berths/reserve'
import type { Terrace } from '../citykit/skyline/relief'
import type { DockCut } from '../urban/moorings'
import { pages, size } from '../urban/daylight/elevations'
import plans, { type Asset } from './atlasPlans.ts'

type Book = { theme: PortTheme, paper: Uint8Array, profiles: (Terrace[] | null)[], docks: DockCut[] }
const bytes = size * size * pages * 4

export async function readAtlas(asset: Asset, signal: AbortSignal, priority: RequestPriority = 'auto') {
  const response = await fetch(asset.url, { redirect: 'error', signal, priority })
  if (!response.ok) return
  const packed = await response.arrayBuffer()
  if (signal.aborted) return
  const hash = await crypto.subtle.digest('SHA-256', packed)
  if (signal.aborted || btoa(String.fromCharCode(...new Uint8Array(hash))) !== asset.digest) return
  const stream = new Response(packed).body!.pipeThrough(new DecompressionStream('gzip'), { signal })
  return new Response(stream).arrayBuffer()
}

export async function readElevations(theme: PortTheme, asset: Asset, signal: AbortSignal): Promise<Book | undefined> {
  const data = await readAtlas(asset, signal)
  if (!data || data.byteLength <= bytes) return
  const { profiles, docks } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, bytes)))
  if (!Array.isArray(profiles) || !Array.isArray(docks)) return
  return { theme, paper: new Uint8Array(data, 0, bytes), profiles, docks }
}

// A slow fetch never delays a frame. A new destination cancels the last
// request, and its predecessor cannot publish into this city's atlas.
let pending: AbortController | undefined, destination: PortTheme | undefined, ready: Book | undefined
export function primeElevations(theme: PortTheme) {
  if (theme === destination && (ready || pending)) return
  pending?.abort()
  pending = ready = undefined
  destination = theme
  const entry = plans?.[theme]
  if (!entry || !globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return
  const request = pending = new AbortController()
  readElevations(theme, entry, request.signal).then(book => {
    if (pending === request) ready = book
  }).catch(() => {
    // A missing or stale asset falls back to surveying the same geometry.
  }).finally(() => {
    if (pending === request) pending = undefined
  })
}

export function elevations(theme: PortTheme) {
  return ready?.theme === theme ? ready : undefined
}
