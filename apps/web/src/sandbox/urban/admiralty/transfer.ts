import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { flightYard } from '../../citykit/fabric/command'
import { abutment } from '../../citykit/harbours/abutment'
import { mast } from '../../citykit/fabric/mast'
import { arcade } from '../../citykit/fabric/transom'
import { commandSpine } from '../../citykit/spine/spine'
import { approachHall, cutSlab, freightBank, girder, loadingFace, shaftFace } from '../../citykit/harbours/freight'
import { plan } from '../../citykit/spine/plan'
import type { V } from '../../vessel/geometry'
import { flightLabel as inscription } from '../../citykit/letterpress/cast'
import { down, up, ink, sides, strut, zinc, type Yard } from './works'
import { type Transfer, transferBounds } from './undercity'

export function span(part: Transfer) {
 const sections=transferBounds(part)
 const l=Math.min(...sections.map(([x,,r])=>x-r))
 const r=Math.max(...sections.map(([x,,r])=>x+r))
 const b=Math.min(...sections.map(([,z,,s])=>z-s))
 const f=Math.max(...sections.map(([,z,,s])=>z+s))
 const low=Math.min(...sections.map(q=>q[4]))
 const high=Math.max(...sections.map(q=>q[5]))
 return {x:(l+r)/2,z:(b+f)/2,u:(r-l)/2,v:(f-b)/2,low,high}
}

// The transfer floor is a level box girder. Eight continuous returns
// keep the room axes plumb. A shallow groove marks the service chase
// above and below the glazing, inside the main structural bearing.
function crossing(d:Yard,part:Extract<Transfer,{use:'concourse'}>,id:number) {
 const {t,quad,box,lip,spine,hull,service,mid,fine}=d
 const [[left,y,back,front,h],[right]]=part.section
 const cut=Math.min(4.5,.092*h)
 const ring=(a:number,v:number):V[]=> {
   const l=left+v,r=right-v,b=back+v,f=front-v,k=cut-(2-Math.SQRT2)*v
   return [[l+k,a,b],[r-k,a,b],[r,a,b+k],[r,a,f-k],
           [r-k,a,f],[l+k,a,f],[l,a,f-k],[l,a,b+k]]
 }
 const stations=[
   [0,0],[.123*h,0],[.123*h+.62,.62],[.123*h+1.46,.62],[.123*h+2.08,0],
   [.234*h,0],[.766*h,0],[.877*h-2.08,0],[.877*h-1.46,.62],[.877*h-.62,.62],
   [.877*h,0],[h,0],
 ]
 const bands=[spine,lip,ink,service,hull,service,d.alum,spine,ink,lip,service]
 const rings=stations.map(([u,v])=>ring(y+u,v))
 const top=rings[rings.length-1]
 if(part.well==='upper')cutSlab(d,rings[0],spine,down)
 else t.face(rings[0],spine,down)
 if(part.well==='lower')cutSlab(d,top,hull,up)
 else t.face(top,hull,up)
 for(let j=0;j<8;j++) {
   const k=(j+1)%8,a=rings[0][j],b=rings[0][k]
   const n:V=[b[2]-a[2],0,a[0]-b[0]]
   for(let i=0;i<bands.length;i++) {
     const l=rings[i],r=rings[i+1]
     if(i===5&&j===0&&part.well)
       loadingFace(d,l[j][0],l[k][0],l[j][1],r[j][1],l[j][2],id*11+j,part.face,part.well)
     else if(i===5&&j%2===0)arcade(d,l[j],l[k],r[k],r[j],n,id*11+j,part.face)
     else quad(bands[i],l[j],l[k],r[k],r[j],n)
   }
 }
 const w=right-left,v=front-back,x=(left+right)*.5,z=(front+back)*.5
 // The two cable troughs and floor straps stay under the clear walls.
 for(const side of sides) {
   const u=z+v*.293*side
   if(part.well==='upper'){
     for(const [l,r] of girder(left+4.5,right-4.5,u,true,2.71)){
       box(d.p.dark,(l+r)*.5,y-.368,u,r-l,.891,5.42)
       if(r-l>1)box(lip,(l+r)*.5,y-.894,u,r-l-1,.471,4.21)
     }
   }else{
     box(d.p.dark,x,y-.368,u,w-9,.891,5.42)
     box(lip,x,y-.894,u,w-10,.471,4.21)
   }
   if(part.well==='lower'){
     for(const [l,r] of girder(left+5.5,right-5.5,u,true,1.69)){
       box(d.spine,(l+r)*.5,y+h+.375,u,r-l,.887,3.38)
       if(mid&&r-l>1)box(ink,(l+r)*.5,y+h+.901,u,r-l-1,.383,2.73)
     }
   }else{
     box(d.spine,x,y+h+.375,u,w-11,.887,3.38)
     if(mid)box(ink,x,y+h+.901,u,w-12,.383,2.73)
   }
 }
 if(!mid)return
 const count=Math.max(1,Math.round(w/(d.ice?29:d.dry?36:42)))
 for(let j=0;j<count;j++){
   const e=left+w*(j+.5)/count
   if(part.well==='upper'){
     for(const [l,r] of girder(back+3.125,front-3.125,e,false,1.211)){
       box(service,e,y-.462,(l+r)*.5,1.961,1.194,r-l)
       if(r-l>1.4)box(j%4===1?d.service:lip,e,y-1.154,(l+r)*.5,2.422,.525,r-l-1.4)
     }
   }else{
     box(service,e,y-.462,z,1.961,1.194,v-6.25)
     box(j%4===1?d.service:lip,e,y-1.154,z,2.422,.525,v-7.65)
   }
   if(fine)for(const s of sides) {
     const lo=z+v*.293*s,hi=z+v*.383*s
     if(part.well!=='upper'||girder(lo-3.105,lo+3.105,e,false,.66).some(([a,b])=>b-a>6.209))
       box(zinc,e,y-1.471,lo,1.32,.31,6.21)
     if(part.well!=='lower'||girder(hi-1.61,hi+1.61,e,false,1.095).some(([a,b])=>b-a>3.219))
       box(spine,e,y+h+.394,hi,2.19,1.09,3.22,.23)
   }
 }
}

export function transfer(g:Works,theme:PortTheme,lod:number,part:Transfer,id:number) {
 const yard=flightYard(g,theme,lod)
 const {t,mid,fine,light,hull,box,lip,feature,service}=yard
 switch(part.use) {
  case 'bank': {
   // The command tower model normally starts on the apron. These
   // suspended galleries also need a finished ceiling above the street.
   const [[a,x,z,u,v],[b]]=part.section
   const foot=plan(part.section[0])
   t.face(foot,service,down)
   if(part.well){
     commandSpine(yard,part.section,part.face,id,shaftFace)
     freightBank(yard)
   }else mast(yard,x,z,[[a,b,u,v]],part.face,id)
   break
  }
  case 'concourse':
   crossing(yard,part,id)
   if(part.well==='upper')approachHall(yard,part.well,true)
   break
  case 'fork': {
   const {width:w,lower:a,crown:b}=part
   if(theme==='alpine'){
     abutment(yard,a,b,w)
     break
   }
   strut(yard,a,b,w*.729,w*.693,hull)
   // Cast sockets bridge the change from a straight member to the
   // faceted passenger core. The brace enters well past the weather lip.
   for(const [x,y,z] of [a,b]){
     box(service,x,y,z,1.97*w,1.91*w,1.96*w,.273*w)
     if(!mid)continue
     box(lip,x,y+.236*w,z,2.039*w,.19*w,2.036*w,.041*w)
     box(feature,x,y+.412*w,z,2.031*w,.067*w,2.025*w)
     if(!fine)continue
     for(const side of sides)for(let j=-2;j<=2;j++){
       box(ink,x+.317*w*j,y-.364*w,z+side*.98*w,.222*w,.34*w,.549)
       box(zinc,x+.317*w*j,y-.213*w,z+side*(.98*w+.381),.224*w,.854,.984)
     }
   }
   break
  }
  case 'sign': {
   const {place:[x,y,z],span:w}=part
   box(service,x,y,z-11,w*1.098,34.85,22,2.94)
   box(ink,x,y,z-.735,w*1.029,30.42,2.489,.931)
   box(lip,x,y-16.2,z-1.27,w*1.071,1.684,6.43,.492)
   // Keep the zinc returns inset in the reader board. At flight range
   // the old 25 mm offset shared a depth sample with the backing plate.
   inscription(g,part.name,[x,y,z+.531],w*.957,29.45,light,true,true,1.42)
   if(!mid)break
   for(const j of sides){
     box(hull,x+j*w*.519,y,z-.263,2.21,30.143,2.85,.263)
     box(feature,x+j*w*.518,y+6.413,z+1.145,1.862,14.512,.239)
     for(let i=0;i<3;i++){
       const dx=x+j*(w*.5-6.733)
       const at=y-11.21+i*3.827
       t.beam(feature,[dx,at,z+.58],[dx+1.97*j,at+2.891,z+.58],1.159,.321)
     }
   }
   if(fine){
     for(let i=-3;i<=3;i++){
       const a=x+i*w*.127
       box(zinc,a,y-15.227,z+.822,4.28,.677,1.864,.171)
       box(light,a,y-15.036,z+1.673,4.03,.189,.253)
     }
   }
  }
 }
}
