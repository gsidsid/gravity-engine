// Tangent chart in metres. The fifth value is clearance above the shared
// slab. Stored building heights never include the district's MSL datum.
export type Envelope = [east: number, south: number, halfX: number, halfZ: number, roof: number]
export type District = {
  x: number
  z: number
  halfX: number
  halfZ: number
  base: number
  kind: 'cargo' | 'habitat' | 'plant' | 'array' | 'power' | 'yards'
  seed: number
  blocks: Envelope[]
}
export type SitePlan = { version: 1; base: number; central: Envelope[]; districts: District[] }
export function decodeSite(data: string): SitePlan {
  const plan: SitePlan = JSON.parse(data)
  if (
    plan.version !== 1 ||
    !Number.isFinite(plan.base) ||
    !Array.isArray(plan.central) ||
    !Array.isArray(plan.districts) ||
    plan.districts.length > 128
  )
    throw Error('Unsupported settlement chart')
  return plan
}

// Used by holograms and route planning. Flight contact reads the same
// blueprint in the headless solver, including the satellite foundations.
export function* structures(plan: SitePlan) {
  for (const block of plan.central) yield { base: plan.base, block }
  for (const d of plan.districts) {
    const foundation: Envelope = [d.x, d.z, d.halfX, d.halfZ, 1]
    yield { base: d.base, block: foundation }
    for (const block of d.blocks) yield { base: d.base, block }
  }
}
export function obstacleAt(plan: SitePlan | undefined, east: number, south: number) {
  let top = -Infinity
  function raise(block: Envelope, base: number) {
    const [x, z, hx, hz, roof] = block
    if (Math.abs(x - east) <= hx && Math.abs(z - south) <= hz) top = Math.max(top, base + roof)
  }
  if (plan) {
    for (const b of plan.central) raise(b, plan.base)
    for (const d of plan.districts) {
      if (Math.abs(d.x - east) > d.halfX || Math.abs(d.z - south) > d.halfZ) continue
      top = Math.max(top, d.base + 1)
      for (const b of d.blocks) raise(b, d.base)
    }
  }
  return top
}
