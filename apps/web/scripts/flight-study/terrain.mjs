// From apps/web, with release src/pkg. No browser, scene or GPU required.
// node scripts/flight-study/terrain.mjs artifacts/terrain-01 [dune alpine ...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { gridTile, woodland, coarsened, spacing, quads, detail } from '../../src/sandbox/land/tile.ts'
import { project } from '../../src/sandbox/land/morph.ts'
import { permits } from '../../src/sandbox/land/climate.ts'
import { screen, compare, topology, pct, angle } from './terrain-screen.mjs'

const row=quads+1
export function handoff(parent,children) {
  const errors=[], slopes=[], normals=[]
  let peak=0, seam=0, knots=0, disagreements=0, warm=0, dry=0, both=0
  const known=new Map()
  for(const child of children) {
    const projection=project(child,parent,parent.heights)
    const far=coarsened(child,child,parent)
    const a=permits('WARM_TILE',child,far), b=permits('NO_DESERT_TILE',child,far)
    warm+=a;dry+=b;both+=a&&b
    const h=child.heights, cell=spacing(child.level)
    for(let j=0;j<row;j++)for(let i=0;i<row;i++) {
      const k=i+j*row, error=Math.abs(h[k]-projection[k])
      if(!Number.isFinite(error))throw Error('Unusable terrain heights')
      errors.push(error)
      peak=Math.max(peak,error)
      if(!(i%2 || j%2))knots=Math.max(knots,error)
      if(i===0 || j===0 || i===quads || j===quads){
        seam=Math.max(seam,error)
        const key=(child.x*quads+i)+'/'+(child.z*quads+j)
        if(known.has(key) && known.get(key)!==h[k])disagreements++
        known.set(key,h[k])
      }
      const n=child.normal, m=far.farNormal, r=k*4
      normals.push(angle(n[r],n[r+1],n[r+2],m[r],m[r+1],m[r+2]))
      if(i===quads||j===quads)continue
      for(const [o,u,v] of [[k,k+1,k+row],[k+1+row,k+row,k+1]]){
        slopes.push(angle(h[o]-h[u],cell,h[o]-h[v],projection[o]-projection[u],cell,projection[o]-projection[v]))
      }
    }
  }
  return {heightP95m:pct(errors),heightMaxM:peak,coincidentMaxM:knots,rawBoundaryMaxM:seam,
    siblingMismatches:disagreements,faceSlopeP95Deg:pct(slopes),coverNormalP95Deg:pct(normals),warm,dry,both}
}

function patch(parent,children,site) {
  const {x,z,level}=parent, extent=quads*spacing(level)
  const center=parent.heights[(row**2-1)/2]
  const views=[]
  for(const [path,sign,lift,gap] of [['graze',1,.035,detail],['reverse',-1,.035,detail],['approach',1,.52,.55]]) {
    const eye={x:(x+.5)*extent,y:center+lift*extent,z:(z+.5-sign*(.5+gap))*extent,sign,
      pitch:-Math.atan(lift/(.5+gap))}
    const ordered=[...children].sort((a,b)=>sign*(a.z-b.z))
    for(const fov of [.42,.82,1.18]) {
      const camera={...eye,fov}
      const fine=screen(ordered,camera)
      const coarse=screen([parent],camera)
      const reduced=screen(ordered,camera,true)
      views.push({path,camera,cellPx:1080/(2*Math.tan(fov/2)*Math.hypot(lift,.5+gap)*quads*2),
        work:fine.work,parent:compare(fine,coarse),thin:compare(fine,reduced)})
    }
  }
  return {site,x,z,level,extent,cell:spacing(level-1),handoff:handoff(parent,children),views}
}

function study(engine,site){
  const query='flight='+site+'&day=7', {setup}=launchParameters(query)
  const world=worldFor(setup)
  if(setup.mission!==site || !world || world.port || world.theme==='ocean')throw Error('Use a land flight preset without a port')
  goTo(world)
  const key=JSON.stringify(world), woods=woodland(world), cache=new Map()
  function get(level,x,z){
    const id=[level,x,z].join('/')
    if(!cache.has(id)){
      const tile={level,x,z}
      const fields=gridTile(engine.ground_tile(key,level,x,z),tile,woods)
      cache.set(id,{...tile,...fields})
    }
    return cache.get(id)
  }
  const patches=[]
  for(const level of [-1,0,1,2]){
    // A fixed control and a stress case selected only on parent relief.
    // Keep tile addresses stable when changing cameras and zoom.
    const origin=get(level,0,0), nearby=[]
    for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++)if(x || z)nearby.push(get(level,x,z))
    const ridge=nearby.sort((a,b)=>(b.high-b.low)-(a.high-a.low))[0]
    for(const parent of [origin,ridge]){
      const children=[0,1,2,3].map(i=>get(level-1,parent.x*2+(i&1),parent.z*2+(i>>1)))
      patches.push({...patch(parent,children,site),sample:parent===origin?'origin':'relief'})
    }
  }
  console.log(site,cache.size,'WASM tiles,',patches.length,'patches')
  return {query,world,tiles:cache.size,patches}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [, , output,...sites]=process.argv
  if(!output)throw Error('Supply a fresh output directory')
  if(!sites.length)sites.push('dune','alpine','badlands','forest','ice')
  if(new Set(sites).size!==sites.length)throw Error('Repeated theme')
  const engine=await import('../../src/pkg/gravity.js')
  engine.initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
  mkdirSync(output)
  const studies=sites.map(site=>study(engine,site))
  const data={approved:false,topology,studies,
    method:'Compare four true child packets, one parent packet and stride-two probe indices over the same child data. Shared 1920 × 1080 lens and chart origin. The two grazing cameras shoot across a patch in opposite directions. Approach is higher and closer. No independent registration.',
    limits:'Upper patch contour includes the far edge. It is not the whole planetary horizon. Work counts one ray per 4 × 4 pixels through two-sided opaque terrain excluding skirts and neighbouring draws. Depth writes model ideal early rejection. Actual shader cost and frame rate require GPU measurements. Normals omit live material blending, plants, water, contact and atmosphere. Boundary mismatches precede stitching. Shader eligibility counts include parent covers and indicate no active shader selection.'}
  writeFileSync(join(output,'terrain.json'),JSON.stringify(data,null,2))
}
