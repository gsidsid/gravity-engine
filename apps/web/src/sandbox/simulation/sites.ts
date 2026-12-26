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
  /** Isolated field installations receive cargo by air. */
  outpost?: true
  /** A group of joined halls follows a surveyed court. Envelopes for
   * the upper passages are separate because they don't take a building. */
  openGround?: true
  hub?: [east:number, south:number]
  /** Clear radius and off-pad delivery stop at a local air taxi stand. */
  pad?: number
  stop?: [number,number]
  core?: number
  uses?: District['kind'][]
  bridge?: [from:number, to:number, roof:number, halfWidth:number][]
  spans?: Envelope[]
  blocks: Envelope[]
}
export type Terrace = [east:number,south:number,halfX:number,halfZ:number,bevel:number,rise:number,radius:number]
type Equipment = [east:number, south:number, u:number, v:number, deck:number, height:number, cos:number, sin:number]
/** A straight piece of road that leads to the port. `offset` is 0 at the end of
 * the whole road, `deck` the height of the road at `a` and `b`. */
export type Road = {
  a: [number, number]
  b: [number, number]
  half: number
  endHalf: number
  offset: number
  deck: [number, number]
}
export type SitePlan = { services?:Equipment[]; terraces?:Terrace[]; version: 1|2; roads?: Road[]; base: number; central: Envelope[]; pads?: [number,number,number][]; districts: District[] }
export function decodeSite(data: string): SitePlan {
  const plan: SitePlan = JSON.parse(data)
  if (
    (plan.version !== 1 && plan.version !== 2) ||
    (plan.version === 2 && (!Array.isArray(plan.roads) || plan.roads.length>65536 ||
      plan.roads.some(r=>!r||![r.a,r.b,r.deck].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||
        ![r.offset,r.half,r.endHalf].every(Number.isFinite)||r.half<=0||r.endHalf<=0))) ||
    !Number.isFinite(plan.base) ||
    !Array.isArray(plan.central) ||
    (plan.services !== undefined && (!Array.isArray(plan.services) || plan.services.length>4096 ||
      plan.services.some(row=>!Array.isArray(row)||row.length!==8||!row.every(Number.isFinite)))) ||
    !Array.isArray(plan.districts) ||
    plan.districts.length > 128
  )
    throw Error('Unsupported settlement chart')
  return plan
}

function tender(d:District):Envelope|undefined {
  if(!d.hub||!d.pad||!d.stop||!d.openGround)return
  const [a,b]=d.hub, [x,z]=d.stop
  const r=d.pad, s=(x-a)/(r+20), c=(z-b)/(r+20)
  const across=Math.abs(s)>.5
  return [a+c*5.71+s*(r+1.648),b-s*5.71+c*(r+1.648),across?.98:1.98,across?1.98:.98,1.772]
}

// Used by holograms and route planning. Flight contact reads the same
// blueprint in the headless solver, including the satellite foundations.
export function* structures(plan: SitePlan) {
  for (const block of plan.central) yield { base: plan.base, block }
  for (const [x,z,u,v,y,h,c,s] of plan.services??[]) {
    const block:Envelope=[x,z,Math.abs(c)*u+Math.abs(s)*v,Math.abs(s)*u+Math.abs(c)*v,h]
    yield {base:plan.base+y,block}
  }
  for (const d of plan.districts) {
    const cart=tender(d)
    if(cart)yield {base:d.base-3,block:cart}
    const foundation: Envelope = [d.x, d.z, d.halfX, d.halfZ, 1]
    if(!d.openGround) yield { base: d.base, block: foundation }
    for (const block of d.spans??[]) yield {base:d.base, block}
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
    for (const [x,z,u,v,y,h,c,s] of plan.services??[]) {
      const a=east-x,b=south-z
      if(Math.abs(c*a-s*b)<=u&&Math.abs(s*a+c*b)<=v)top=Math.max(top,plan.base+y+h)
    }
    for (const [x,z,u,v,cut,rise] of plan.terraces??[]){
      const dx=Math.abs(x-east), dz=Math.abs(z-south)
      if(dx<=u && dz<=v && dx+dz<=u+v-cut) top=Math.max(top,plan.base+rise)
    }
    for (const d of plan.districts) {
      if (Math.abs(d.x - east) > d.halfX || Math.abs(d.z - south) > d.halfZ) continue
      const cart=tender(d)
      if(cart)raise(cart,d.base-3)
      if(!d.openGround) top = Math.max(top, d.base + 1)
      for(const b of d.spans??[]) raise(b,d.base)
      for (const b of d.blocks) raise(b, d.base)
    }
  }
  return top
}
