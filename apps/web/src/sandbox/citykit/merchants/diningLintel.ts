import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, type Axes, X,Y,Z } from '../../vessel/geometry'
import type { Merchant } from './shops'
import type { DiningRoom } from './diningPlan'
import { finishes } from './paint'
import { impression, signature } from './lettering'

export const iron=metal.carbon(0x2a2c2c),rubber=metal.elastic(0x1b201e),brass=metal.turned(0xb28f53)
export const band=metal.satin(0x7d7f76),oak=metal.grit(0x995b38),nickel=metal.turned(0xabaab0)
export const amber=metal.optic(0xffb65c),opal=metal.optic(0xffe2b0),ash=metal.ceramic(0xeddfc5)
export const pair=[-1,1] as const
export const front:Axes=[Z,X,Y]
export type Lintel=ReturnType<typeof lintel>

// Coordinates are relative to the actual window face. In particular, a
// deeper heated return in Frost cannot bury the maker behind a cornice.
// The sign never reaches beyond the reserved 2.85 m front line. Positive
// X reads rightward regardless of which side of the lobby owns the room.
export function lintel(g:Works,p:DiningRoom,m:Merchant,lod:number){
  const t=g.g,w=p.sign-.248,h=w*.5,detail=lod===2
  const x=p.side*(p.start+p.sign*.5),z=p.front+p.depth
  const at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
  const face=(k:Coating,u:number,y:number,v:number,a:number,b:number,d:number,r=0)=>
    t.box(k,at(u,y,v),[a,b,d],detail?r:0)
  const rod=(k:Coating,a:V,b:V,r:number,n=10)=>
    t.pipe(k,at(...a),at(...b),r,detail?n:Math.max(6,n>>1))
  const rivet=(u:number,y:number,v:number,r=.022)=>{
    if(detail)rod(nickel,[u,y,v-.008],[u,y,v+.012],r,8)
  }
  const paint=finishes(m)
  const word=(u:number,y:number,v:number,l:number,b:number,d:number,k=paint.letter)=>
    signature(g,m,at(u,y,v),l,b,d,detail?2:0,'name',Z,k)
  const seal=(u:number,y:number,v:number,a:number,d:number,k=paint.rim)=>
    signature(g,m,at(u,y,v),a,a,d,detail?2:0,'seal',Z,k)
  const span=(limit:number,height:number)=>impression(m,limit,height,'name').width
  return {p,m,t,w,h,at,face,rod,rivet,word,seal,span,detail,...paint}
}

// The roll, cleats, and bolts stay behind the standing sightline. Leave the
// reveal open under the apron, with a shadow line above each transom.
export function saddles(b:Lintel){
  const {m,t,p,at,w,h,face,detail,rod,wall,bead}=b,d=p.depth
  const storm=m.theme==='badlands',heat=m.theme==='ice'
  const depth=heat?.234:storm?.114:.148
  // Carries the sign. The lower edge also seats the vertical hangers.
  face(iron,0,4.376,-.186,w-.034,.149,.226)
  const runs=Math.ceil((w-.58)/3.6)
  for(let j=0;j<=runs;j++){
    const u=(w-.538)*(j/runs-.5)
    face(heat?wall:storm?band:oak,u,4.37,.5*(.014-d),depth,.174,d-.192,.014)
    if(!detail)continue
    face(iron,u,4.197,.209-d,depth+.092,.611,.138,.018)
    t.beam(bead,at(u,3.976,.262-d),at(u,4.308,-.761),.073,.08,.008)
    face(nickel,u,4.383,-.299,depth+.04,.227,.071)
  }
  if(heat){
    // Heat-traced return, a removable lid and two insulated hose tails.
    face(wall,0,4.498,-.764,w-.24,.147,1.296,.029)
    face(band,0,4.481,-.119,w-.229,.094,.147)
    if(detail)for(const s of pair){
      rod(rubber,[s*(h-.473),4.518,-1.366],[s*(h-.473),4.518,.176-d],.043)
      face(nickel,s*(h-.473),4.514,-1.33,.126,.117,.091)
    }
  }else if(storm){
    // Slatted screen above the extract with a clear gap to the sunward face.
    const n=detail?8:4
    for(let j=0;j<n;j++)face(wall,0,4.477,-.351-(j+.5)*1.767/n,w-.089,.062,1.408/n)
  }else{
    face(wall,0,4.478,-1.171,w-.071,.067,2.042)
    if(detail)for(const s of pair){
      const u=s*(h-.085)
      face(band,u,4.487,-1.197,.086,.112,2.138,.016)
      face(iron,u,4.436,-.144,.083,.146,.096)
    }
  }
}
