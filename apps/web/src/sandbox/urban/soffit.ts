import type { Eye } from '../metropolis/intercity'
import {plinth} from './plinths'
import type {PortTheme} from '../berths/reserve'
import type {Works} from '../port/kit'
import type {Streets} from './batches'
import type {Capital,Ward} from './chart'
import {stock} from './terminal/profiles'
import {vault} from './vaults'

// The roof plate of each market bears on the pair of shear walls that run
// down either side of the service core. At the top they hook into the
// concrete below the road, clear of all projecting transverse beams.
function head(g:Works,theme:PortTheme,lod:number){
 const m=stock[theme],t=g.g
 for(const sign of [-1,1]){
   const x=sign*16.5
   t.box(m.rib,[x,2.28,0],[6.7,4.56,7.5])
   if(!lod)continue
   t.box(m.frame,[x,1.12,0],[10.5,1.92,13.62])
   for(const z of [-5.63,5.63]){
     t.beam(m.trim,[x,1.82,z],[sign*25.68,4.82,z],.65,.72)
     t.beam(m.dark,[x,1.82,z],[x,4.82,z],.47,.74)
   }
 }
}
const cos=[1,0,-1,0],sin=[0,1,0,-1]

export function vaultDistricts(streets:Streets,city:Capital,theme:PortTheme){
 const addresses=new Map<number,NonNullable<Capital['vaults']>[number]>()
 for(const row of city.vaults??[])addresses.set(row[0],row)
 const collars=[0,1].map(l=>streets.part('junction '+l,g=>head(g,theme,l)))
 const models=[0,1,2,3].map(style=>streets.part('vault '+style,g=>vault(g,theme,style,0)))
 const feet=new Map<number,NonNullable<Capital['plinths']>[number]>()
 for(const row of city.plinths??[])feet.set(row[0],row)
 const bases=[0,1,2,3].map(style=>streets.part('plinth '+style,g=>plinth(g,theme,style,0)))
 // Prepare the working levels of the four load-bearing stations. They are
 // large enough to fill a windshield on the first frame beneath a street.
 // Only the last pass with its handrails and machinery needs streaming.
 const halls=feet.size?[0,1,2,3].map(style=>streets.part('plinth '+style+'/1',g=>plinth(g,theme,style,1))):[]
 const rooms=addresses.size?[0,1,2,3].map(style=>streets.part('vault '+style+'/1',g=>vault(g,theme,style,1))):[]
 return function mount(id:number,w:Ward,x:number,z:number,eye:Eye){
   const section=addresses.get(id),foot=feet.get(id)
   if(!section&&!foot)return false
   const horizontal=Math.hypot(x-eye.x,z-eye.z)
   if(horizontal>6200)return true
   const [,,,,y,,c,s]=w
   const tiers=section?.[1]??0,family=section?.[2]??0,turn=section?.[3]??foot![2]
   const a=c*cos[turn]-s*sin[turn],b=s*cos[turn]+c*sin[turn]
   const ceiling=y-36.55
   // Height can vary by nearly a kilometre within a single address.
   // Select the drawing by distance to the actual storey, including
   // approaches from the canyon floor and from beneath the viaduct.
   const range=(h:number,drop:number)=>Math.hypot(Math.max(0,horizontal-42),Math.max(0,eye.y-h,h-drop-eye.y))
   streets.stand(collars[+(range(ceiling,0)<530)],x,ceiling,z,a,b)
   for(let j=0;j<tiers;j++){
     const h=ceiling-64*j
     if(!streets.visible(x,h-32,z,65))continue
     const distance=range(h,64)
     const style=(family+j*(family===1?2:3))%4
     const side=j%2?-1:1
     let model=distance<580?rooms[style]:models[style]
     if(distance<99){
       const detail=streets.part('vault '+style+'/2',g=>vault(g,theme,style,2))
       if(streets.request(detail,distance+34))model=detail
     }
     streets.stand(model,x,h,z,side*a,side*b)
   }
   if(foot){
     const length=foot[3]*.01
     const runs=Math.ceil(length/152),step=length/runs
     for(let j=0;j<runs;j++){
       const h=ceiling-tiers*64-step*j
       if(!streets.visible(x,h-step*.5,z,Math.hypot(41,step*.5)))continue
       const distance=range(h,step),style=j+1===runs?foot[1]:3
       let model=distance<750?halls[style]:bases[style]
       if(distance<144){
         const detail=streets.part('plinth '+style+'/2',g=>plinth(g,theme,style,2))
         if(streets.request(detail,distance+8))model=detail
       }
       streets.stand(model,x,h,z,a,b,1,step*.01,1)
     }
   }
   return true
 }
}
