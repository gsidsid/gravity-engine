import type { PortTheme } from '../berths/reserve'
import type { Terrace } from '../citykit/skyline/relief'
import type { DockCut } from '../urban/moorings'
import { pages, size } from '../urban/daylight/elevations'
import plans from './atlasPlans.ts'

type Book = { theme: PortTheme, paper: Uint8Array, profiles: (Terrace[] | null)[], docks: DockCut[] }
type Asset = { url: string, digest: string }
const bytes = size * size * pages * 4

export async function readElevations(theme: PortTheme, asset: Asset, signal: AbortSignal): Promise<Book | undefined> {
  const response = await fetch(asset.url, { redirect: 'error', signal })
  if (!response.ok) return
  const packed = await response.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', packed)
  if (btoa(String.fromCharCode(...new Uint8Array(hash))) !== asset.digest) return
  const stream = new Response(packed).body!.pipeThrough(new DecompressionStream('gzip'))
  const data = await new Response(stream).arrayBuffer()
  if (data.byteLength <= bytes) return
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
  return () => {
    if (pending !== request) return
    request.abort()
    pending = undefined
  }
}

export function elevations(theme: PortTheme) {
  return ready?.theme === theme ? ready : undefined
}
