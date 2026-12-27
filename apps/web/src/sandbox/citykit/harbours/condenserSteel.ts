import type { Yard } from '../../urban/admiralty/works'
import { sides, ink, zinc } from '../../urban/admiralty/works'
import { type Coating } from '../../vessel/geometry'
import { pad, slab, jamb, intake, weld, screw } from '../fabric/armour'
import { arcade } from '../fabric/transom'
import { slab as floor } from '../summits/glacierPlan'
import { basalt, marine, trench, nickel, cold, sodium, rescue } from '../summits/section'

// The upper flange and recessed keel have different survey widths.
// Positive offsets below run outwards from the centre of the track.
export type Span={x:number,id:number,k:number,p:number,low:number,base:number,v:number}
export const lip=-832

// Cast cover seen from the side. Cutting the corners on the upright
// plane preserves the physical depth of the side recesses.
export function cover(d:Yard,s:number,a:number,y:number,z:number,
    width:number,height:number,cut:number,l:number,r:number,m:Coating) {
  const h=height*.5,w=width*.5
  d.t.loft(m,[[s<0?-r:l,h,w,cut],[s<0?-l:r,h,w,cut]],[a,y,z])
}

function access(d:Yard,s:number,a:number,y:number,z:number,width:number,h:number,key:number){
  const {box,mid}=d
  const height=Math.min(22.5,h*.596)
  const b=y-height*.5,t=y+height*.5,w=width*.5
  const u=a-s*1.587
  // Windows overlook the service voids between the fingers. Their
  // rear sheets are set clear of the steel behind the pockets.
  arcade(d,[u,b,z-w],[u,b,z+w],[u,t,z+w],[u,t,z-w],[s,0,0],key,'operations')
  box(marine,u-s*.32,b-.738,z,4.117,2.719,width+2.438)
  box(nickel,u-s*.14,t+.543,z,4.176,2.387,width+2.179)
  box(cold,u+s*1.637,b-.78,z,1.065,.916,width*.873)
  for(const e of sides){
    const p=z+e*w
    box(basalt,u-s*.821,y,p,4.632,height+3.12,4.711)
    if(mid)box(weld,u+s*1.413,y,p,.899,height-2.243,1.712)
  }
}

// A pressure-tight inhabited belt below the rail. Its deep slotted
// cassettes alternate with exchange grilles and two inspection rooms.
function sill(d:Yard,b:Span,s:number) {
  const {x,id,k,low,v}=b
  const {box,mid,fine,t}=d
  const a=x+k*s,h=floor-7.64-low
  const length=v-lip-103.734, n=id===1?6:id===2?5:4
  const pitch=length/n,center=(lip+v)*.5
  box(trench,a-s*4.714,low+h*.485,center,3.216,h-8.563,length+16.633)
  box(nickel,a-s*3.626,low+5.163,center,7.913,6.277,length+18.752)
  box(marine,a-s*3.324,low+h-5.277,center,7.617,6.661,length+11.721)
  for(let i=0;i<n;i++){
    const z=center+pitch*(i-(n-1)*.5)
    const y=low+h*.483,k=(i+id+(s>0?1:0))%4
    if(i===1||i===n-1)access(d,s,a,y,z,pitch*.824,h-17.361,i+id)
    else{
      cover(d,s,a,y,z,pitch-6.923,h-16.527,8.38,-4.966,-1.152,k===1?basalt:d.spine)
      const w=pitch*.678,r=h*.222
      cover(d,s,a,y,z,w,r*2,5.006,-1.843,-.611,ink)
      for(let j=0;j<3;j++){
        const q=y+(j-1)*r*.552
        box(j===0?marine:weld,a-s*.447,q,z,1.467,r*.299,w-(j===1?3.372:10.267))
      }
      box(k===0?sodium:d.dim,a+s*.337,y+r*.569,z,1.238,1.071,w*.62)
      if(mid)for(const e of sides){
        const q=z+e*(w*.5+3.271)
        box(k===1?rescue:nickel,a-s*1.173,y,q,3.112,r*2.22,3.839)
        if(fine)for(const j of sides)
          t.pipe(zinc,[a+s*.336,y+j*.648*r,q],[a+s*.982,y+j*.648*r,q],.814,8)
      }
    }
    const e=z-pitch*.5
    box(marine,a-s*2.776,low+h*.534,e,7.447,h*.816,6.124)
    if(mid){
      box(nickel,a+s*.286,low+h*.488,e,1.527,h*.43,3.488)
      box(trench,a+s*.953,low+h*.504,e,.451,h*.251,1.976)
    }
  }
}

// The visible nose of the return vessel ends behind the heated apron.
// The second condenser has an offset intake to clear its western pier.
function endWall(d:Yard,b:Span) {
  const {id,x,base,low,p,v}=b
  const {box,mid,fine}=d
  const width=id===2?141.284:2*p-103.681
  const a=x+(id===2?28.321:0),h=low-base-29.463,y=low-h*.5-8.641
  const q=v-53.948
  slab(d,[a,y,width,h,[13.772,13.772,4.179,4.179]],v-73.69,q,marine,2.148,d.lip)
  const w=width-14.638
  slab(d,[a,y,w,h-10.657,8.194],q-.671,q+.796,trench)
  jamb(d,[a,y,w-1.113,h-11.926,7.892],q+.388,5.281,4.366,nickel)
  const n=id===2?2:3
  const pitch=(w-16.461)/n
  for(let i=0;i<n;i++){
    const c=a+pitch*(i-(n-1)*.5)
    const light=i===id-1?sodium:cold
    box(basalt,c,y,q+.983,pitch-2.133,h-23.517,2.27)
    intake(d,c,y+2.267,q+2.073,pitch-6.638,h-34.784,10,d.lip)
    box(light,c,y-h*.5+15.618,q+2.313,pitch*.817,1.817,1.486)
    d.g.lamp([c,y-h*.5+15.618,q+3.337],light[0],3.781)
    if(mid)for(const e of sides){
      const r=c+e*(pitch*.5-1.751)
      box(marine,r,y,q+2.048,2.312,h-29.134,2.411)
      if(fine)for(const j of sides)screw(d,r,y+j*.199*h,q+3.173,.471)
    }
  }
}

export function steel(d:Yard,b:Span) {
  const {x,id,k,p,low,base,v}=b
  const n=v-lip,z=(lip+v)*.5
  // Keep 24.5 m clear either side of the inner web for insulated
  // pipes and shear members. The rain lip overhangs the upper belt.
  pad(d,x,z,2*k-10.84,n,low,floor-7.64,31,d.spine,2.71)
  pad(d,x,z-28,2*p-49,n-71,base+15.364,low+.72,23.713,trench,1.877)
  for(const s of sides) {
    sill(d,b,s)
    // Two longitudinal ballast chords and their hooked lower flanges.
    // End caps stop before the angled cheeks of the front manifold.
    const a=x+s*(p-42.413)
    pad(d,a,z-29.628,51.673,n-101,base+4.214,base+23.571,12.417,basalt,1.293)
    pad(d,a,z-29.922,37.447,n-110,base,base+6.716,10.473,marine,.872)
  }
  // Two short aft piers reach only 2.99 m past the third soffit.
  // Broad spreaders transfer thrust to the full depth of the web.
  if(id===3)for(const back of [-750,-630]){
    pad(d,x+23,back,93.953,93.423,base,base+17.613,12.883,d.spine,1.727)
    pad(d,x+23.377,back-.264,98.165,98.109,base+11.328,base+18.443,13.212,marine,1.251)
  }
  endWall(d,b)
}
