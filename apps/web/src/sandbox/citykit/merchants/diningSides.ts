import { indoors } from './shelter'
import type { Room } from '../../urban/estates/returns'
import type { Wall } from '../../urban/commons/district'
import { bench, pair } from '../tenants/workbench'
import { diningTrade } from './diningPlan'
import { cuisine, kitchen } from './diningKitchen'
import { bar, brass, coal, floor, pendant, steel, table } from './diningRoom'

// Side lanes in the large estates retain their public entrance and the
// separate pavement bench at 2.382 m. Only furnish the signed food bays.
export function concession(room:Room,x:number,w:number,word:string){
  if(!diningTrade(word)||w<2.253)return false
  const {d,z,sill,s}=room
  const b=bench(d.g,d.theme,d.fine?2:1,[x,sill-.003,z],[0,0,1])
  const n=Math.min(2,Math.floor((w-3.164)/1.989))
  const width=Math.min(w-.319,7.201)
  const depth=Math.min(-z-.218,2.948)
  const offset=n>0?s*(width*.5-1.414):0
  const scheme=cuisine(d.theme,word)
  indoors(d.g,()=>{
    floor(b,0,width,depth,2.972,d.p.flank)
    kitchen(b,offset,scheme,2.973,Math.min(2.506,width-.041),word)
    if(n>0){
      const gap=(width-2.833)/n
      for(let j=0;j<n;j++){
        const u=-s*(width*.5-gap*(j+.5))
        if(room.words&&w>5.1){
          // The existing long bench serves this rail at its working face.
          const q=Math.min(1.871,gap-.124)
          b.box(coal,u,.389,1.262,.121,.758,.122)
          b.box(steel,u,.074,1.259,.456,.129,.344)
          b.box(brass,u,.762,1.257,q,.078,.523)
        }else if(gap>1.939)table(b,u,gap-.042,depth-.553,scheme,j)
        else bar(b,u,gap,depth-.312,scheme)
        pendant(b,u,2.083,1.884,2.941,scheme)
      }
    }
  })
  return true
}

// Keep the grand door, the mat and all full height piers clear. A true
// table needs two metres across, and the heat recovery hood needs 2.7 m.
export function courtyardDining(e:Wall,back:number,sill:number,width:number,q:number,posts:number[]){
  if(!diningTrade(e.b.name)||-back<1.873)return false
  const d=e.d,theme=d.ice?'ice':d.dry?'badlands':'alpine'
  const scheme=cuisine(theme,e.b.name)
  let used=0,hot=false
  for(const side of pair){
    const edges=posts.map(x=>side*(x-q)).filter(a=>a>0).sort((a,b)=>a-b)
    let from=3.439
    for(const edge of [...edges,width*.5]){
      const run=edge-.292-from
      if(run>1.702){
        const centre=q+side*(from+run*.5)
        const b=bench(d.g,theme,d.fine?2:1,[centre,sill-.003,back],[0,0,1])
        const h=2.987
        const depth=Math.min(-back-.136,2.876)
        indoors(d.g,()=>{
          if(!hot&&run>2.695){
            floor(b,0,2.657,1.011,h,steel)
            kitchen(b,0,scheme,h,2.506,e.b.name)
            hot=true
          }else{
            const z=depth-.426
            b.box(coal,0,.009,depth*.5,run-.116,.023,depth+.012)
            b.box(steel,0,h,z*.5,.086,.097,z+.089)
            if(run>1.9)table(b,0,run-.114,z,scheme,used)
            else bar(b,0,run-.114,depth-.237,scheme)
            pendant(b,0,2.101,z,h,scheme)
          }
        })
        used++
        if(used>=5)break
      }
      from=Math.max(from,edge+.292)
    }
    if(used>=5)break
  }
  return used!==0
}
