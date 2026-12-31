import plans, { type Preparation, type Release } from './releasePlans.ts'
import {unpackRoads} from './roadEncoding.ts'
import {pieceName,pieces} from './pieces.ts'
import type {WorldKey} from './worlds.ts'

// A replacement stops both files. Each file also keeps its own timeout,
// including on WebKit versions that predate AbortSignal.any.
function transfer(cancel?:AbortSignal){
 const controller=new AbortController()
 if(cancel?.aborted)controller.abort()
 else cancel?.addEventListener('abort',()=>controller.abort(),{once:true})
 return controller
}

/** Only an unbaked local dev flight has this extra request. The release URLs
 * belong to the worker module. The server supplies only their matching hashes. */
export async function prepareRelease(entry: Preparation, signal: AbortSignal): Promise<Release | undefined> {
  if (!globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return
  // A cold survey may take tens of seconds. Losing the dev server during
  // that work must still leave the procedural planner able to start.
  const controller = transfer(signal)
  const timer = setTimeout(() => controller.abort(), 120_000)
  try {
    const response = await fetch(entry.prepare, { redirect: 'error', signal: controller.signal })
    if (!response.ok) return
    const { revision, roads, city } = await response.json()
    const checksum = (s: unknown) => typeof s === 'string' && /^[a-z0-9+/]{43}=$/i.test(s)
    if (!controller.signal.aborted && revision === entry.revision && checksum(roads) && checksum(city)) {
      return { url: entry.url, digest: roads, city: { url: entry.city.url, digest: city } }
    }
  } catch {
    // An unavailable cache leaves this worker's own planner in charge.
  } finally {
    clearTimeout(timer)
  }
}

/** Reads the road plan that came with this release, if the port has one. It
 * waits only briefly once `ready` is through, as planning takes a second.
 * Contact uses this plan, so the decoded doubles are checked against the exact
 * output of the release's own planner. */
export async function releasedRoads(key:string,ready:Promise<unknown>,cancel?:AbortSignal,entry=plans?.[key],needed?:Promise<void>){
 if(!entry||'prepare' in entry||!globalThis.crypto?.subtle||typeof DecompressionStream==='undefined')return
 const controller=transfer(cancel)
 const pending=fetch(entry.url,{redirect:'error',signal:controller.signal})
   .then(r=>r.ok?r.arrayBuffer():undefined).catch(()=>undefined)
 await ready
 // A prediction can have many seconds of travel left. Verify as soon as
 // bytes arrive. The short wait starts only when the pilot needs the plan.
 if(needed){
   const limit=setTimeout(()=>controller.abort(),30_000)
   try{await Promise.race([pending,needed])}
   finally{clearTimeout(limit)}
 }
 // A slow asset can overlap WASM startup. Allow little extra wait after it.
 const timer=setTimeout(()=>controller.abort(),180)
 try{
   const bytes=await pending
   if(!bytes||cancel?.aborted)return
   const stream=new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'))
   const data=unpackRoads(new Uint8Array(await new Response(stream).arrayBuffer()))
   const hash=await crypto.subtle.digest('SHA-256',data)
   if(!cancel?.aborted&&btoa(String.fromCharCode(...new Uint8Array(hash)))===entry.digest)return data
 }catch{/* The ordinary planner reconstructs the same world from its seed. */}
 finally{clearTimeout(timer)}
}

/**
 * Ports have hundreds of thousands of surveyed leases. Fetch the matching
 * release data in parallel with WASM and roads. If it is unavailable or has
 * changed, the flight worker can reconstruct the same city procedurally.
 */
export async function releasedCity(key: string, ready: Promise<unknown>, cancel?: AbortSignal, plan = plans?.[key]) {
  if (!plan || 'prepare' in plan) return
  const entry = plan.city
  if (!entry || !globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return
  const controller = transfer(cancel)
  const pending = fetch(entry.url, { redirect: 'error', signal: controller.signal })
    .then((r) => r.ok ? r.arrayBuffer() : undefined).catch(() => undefined)
  await ready
  // A large city can still save over a minute of computation on a slow link.
  const timer = setTimeout(() => controller.abort(), 30_000)
  try {
    const bytes = await pending
    if (!bytes || cancel?.aborted) return
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (cancel?.aborted || btoa(String.fromCharCode(...new Uint8Array(hash))) !== entry.digest) return
    const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    // The normal planner handles unavailable or interrupted downloads.
  } finally {
    clearTimeout(timer)
  }
}

/** Plans that didn't come with the release are kept after the first visit. */
const kept=pieces('roads',import.meta.env?.PROD?new URL('../../pkg/gravity_bg.wasm',import.meta.url).href:'')
export const takeRoads=(world:WorldKey)=>kept.take<Float64Array>(pieceName(world,'roads'))
export const storeRoads=(world:WorldKey,plan:Float64Array)=>kept.keep(pieceName(world,'roads'),plan)
