import { clients, estateIndex, firstAddition, familyLimit } from '../../urban/estates/ledger'
import { hasDining } from '../merchants/diningPlan'
import type { ReturnLight } from '../tenants/returnsPlan'
import type { Collector } from '../tenants/returnsFilm'

// Portals and colonnades are separate from the leased shops. The same
// schedule cuts the wall, places the displays and seats the clear film.
// Coordinates are in metres out from the existing +Z lobby line.
export type Recess = {
  x:number, width:number, bottom:number, top:number, depth:number, z:number
  pitch:number, count:number, side:number, ordinal:number, lobby:boolean
  panel:ReturnLight
}

export function estateSpan(index:number){
  const l=clients[index]
  const entry=[4.44,6.18,5.42,4.07][l.use]+(l.plan==='vault'?.71:0)
  const start=entry+.272,end=l.size[0]-.6-3.035
  const width=Math.min((end-start)*.521,l.use===3?13.972:l.use===1?12.231:9.716+index%3)
  const clear=end-start-width-.166
  const bays=Math.max(2,Math.round(clear/(l.use===3?4.129:3.258)))
  return {entry,start,end,width,bays,clear}
}

function survey(index:number,branch:number){
  const l=clients[index],plans:Recess[]=[]
  if(!l||!l.use)return plans
  const {entry,start,width,bays,clear}=estateSpan(index)
  const pitch=clear/bays,from=start+width+.166
  const jamb=l.use===3?1.313:2.79
  function seat(side:number,lobby:boolean,x:number,pitch:number,count=1,ordinal=0){
    const span=count*pitch
    const bottom=lobby?.524:.779,top=lobby?2.991:3.867
    const z=lobby?.208:.131
    const depth=lobby?1.93:l.use===3?2.941:l.use===1?3.442:3.176
    const panel:ReturnLight={
      name:lobby?'LOBBY':'GALLERY',back:0,glass:0,liner:0,wall:0,
      span,sill:bottom-.031,head:top+.024,height:top-bottom,
      hatch:-1,bars:Array.from({length:count+1},(_,i)=>i/count),
    }
    plans.push({x:x*side,width:span-.084,bottom,top,depth,z,pitch,count,side,ordinal,lobby,panel})
  }
  for(const s of [-1,1]){
    const inside=jamb+.053,outside=entry-.66
    seat(s,true,(inside+outside)*.5,outside-inside)
    // A restaurant owns the whole side, including the former colonnade.
    // The branch bank takes only the first storefront in that frontage.
    const bank=(branch===35&&s===1)||(branch===37&&s===-1)
    if(!bank&&hasDining(index,s))continue
    const casework=l.use===3&&pitch>=2.995&&clear>=5.9?Math.floor(bays/2):-1
    // Keep the projecting machine case on its solid masonry pier. Elsewhere
    // stretch a real room across the lights, with a partition every 3–4 bays.
    let first=0,ordinal=0
    while(first<bays){
      if(first===casework){first++;continue}
      const left=(first<casework?casework:bays)-first
      const count=Math.ceil(left/Math.ceil(left/4))
      seat(s,false,from+(first+count*.5)*pitch,pitch,count,ordinal++)
      first+=count
    }
  }
  return plans.sort((a,b)=>a.x-b.x)
}

const plans=new Map<number,Recess[]>()
export function windows(index:number,branch=0){
  const key=index*2+(branch?1:0)
  let p=plans.get(key)
  if(!p){p=survey(index,branch);plans.set(key,p)}
  return p
}

export function windowGlass(glazing:Collector,stakes:Float32Array,i:number,f:number,k:number){
  if(f<16||(f>=46&&f<firstAddition)||f>=familyLimit)return
  const index=estateIndex(f)
  if(!clients[index].use)return
  const branch=(f===35||f===37)&&k===1?f:0
  const j=i*16,c=stakes[j],s=stakes[j+8],face=clients[index].size[1]-2.85
  for(const p of windows(index,branch)){
    const v=face+p.z
    glazing.set(p.panel,stakes[j+12]+c*p.x+s*v,stakes[j+13],stakes[j+14]-s*p.x+c*v,-c,-s)
  }
}
