// node scripts/flight-study/terrain-material.mjs artifacts/terrain-01
// Count conservative tile certificates for the same addresses as terrain.mjs.
// Only consider fields that actually reach the branch in land/ground.ts.
import { readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { initSync,ground_tile } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { gridTile, woodland, coarsened } from '../../src/sandbox/land/tile.ts'
import { permits } from '../../src/sandbox/land/climate.ts'
const root=process.argv[2]
if(!root)throw Error('Supply a completed terrain directory')
const data=JSON.parse(readFileSync(join(root,'terrain.json'),'utf8'))
if(data.approved!==false||!data.studies?.length)throw Error('Incomplete study')
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
const rows=[]
for(const {world,query,patches} of data.studies){
  goTo(world)
  const key=JSON.stringify(world), woods=woodland(world)
  const tile=(level,x,z)=>{
    const id={level,x,z}
    return {...id,...gridTile(ground_tile(key,level,x,z),id,woods)}
  }
  const counts={},packets=[]
  for(const p of patches) {
    const parent=tile(p.level,p.x,p.z)
    let warmCount=0,dryCount=0
    for(let q=0;q<4;q++){
      const t=tile(p.level-1,2*p.x+(q&1),2*p.z+(q>>1))
      const far=coarsened(t,t,parent)
      const warm=permits('WARM_TILE',t,far), dry=permits('NO_DESERT_TILE',t,far)
      warmCount+=warm;dryCount+=dry
      let lava=0,clay=0,pool=0,woods=0,sand=255,green=0,desert=255
      for(let k=0;k<t.state.length;k+=4){
        lava=Math.max(lava,t.burnt[k])
        clay=Math.max(clay,t.state[k])
        pool=Math.max(pool,t.shape[k+3])
        woods=Math.max(woods,t.climate[k+3])
        sand=Math.min(sand,t.state[k+2],far.farState[k+2])
        desert=Math.min(desert,t.arid[k+1],far.farArid[k+1])
        green=Math.max(green,t.arid[k],far.farArid[k])
        for(let i=0;i<4;i++)green=Math.max(green,t.pasture[k+i],far.farPasture[k+i])
      }
      const inert=lava<=4, noClay=clay<=4,noPool=pool<=5,noForest=woods<=3,
        noPlants=green===0,drift=sand>=116
      const simple=warm&&inert&&noClay
      const open=simple&&noPool&&noForest
      const dune=permits('DUNE_TILE',t,far)
      if(dune!==(open&&noPlants&&drift))throw Error('Certificate disagrees with measured tile extrema')
      const cert={warm,dry,dune,inert,noClay,noPool,noForest,noPlants,drift,simple,open,
        warmInert:warm&&inert,warmClear:warm&&inert&&noPool&&noForest,
        warmDry:simple&&noPool,openBare:open&&noPlants,openDrift:open&&drift}
      for(const [k,v] of Object.entries(cert))counts[k]=(counts[k]??0)+Number(v)
      packets.push({level:t.level,x:t.x,z:t.z,lava,clay,pool,woods,sand,green,desert,...cert})
    }
    if(p.handoff.warm!==warmCount||p.handoff.dry!==dryCount)throw Error('Inputs changed since study')
  }
  console.log(query,packets.length,JSON.stringify(counts))
  rows.push({query,counts,packets})
}
writeFileSync(join(root,'terrain-material.json'),JSON.stringify({approved:false,rows,
  notes:'Maximum unorm bytes for lava, clay, pool, woods and green. Minimum for blown sand and desert. Counts are tile opportunities, not active draws, GPU timings or permission to switch.'},null,2))
