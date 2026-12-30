import { type Coating,X,Y,Z } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { type District } from '../../urban/citadels/shop'
import { type Shop, iron, charcoal, zinc, seal, steel } from '../crown/shop'

// The estate catalogue works in a plot frame. The citadels are already
// oriented in drawing space, and buildingWorks owns their material chart.
// Keep one Works and one datum for the building, roof and maintenance kit.
export type Yard=Shop & {site:District}
export function bench(b:District):Yard{
  const g=b.t
  return {
    site:b,w:b.g,g,at:(x,y,z)=>[x,y,z],u:X,v:Z,axes:[X,Y,Z],up:[Y,Z,X],
    hot:b.dry,cold:b.cold,near:b.close,lod:b.close?2:b.mid?1:0,index:b.id,
    h:b.h,length:2*b.u,width:2*b.v,p:b,paint:b.flank,band:b.trim,
    pane:b.glass,seam:b.dark,insulator:b.shell,
    light:metal.optic(b.cold?0xb6dbed:b.dry?0xffc793:0xbde1d3),
    block:(m,x,y,z,l,h,d,r=0)=>g.box(m,[x,y,z],[l,h,d],b.close?r:0),
    bar:(m,a,c,h,d=h,r=0)=>g.beam(m,a,c,h,d,b.close?r:0),
    tube:(m,path,r,bend,n=8)=>formedTube(g,m,path,r,bend,n),
    turn:(m,x,y,z,shape,n)=>g.turn(m,[x,y,z],shape,n,[Y,Z,X]),
  }
}

// The vertical faces of these seats have real depth at the lip. No
// coplanar colour masks. A closed foot enters the supporting substrate.
export function seat(a:Yard,m:Coating,x:number,y:number,z:number,l:number,d:number,h:number){
  a.block(m,x,y+(h-.09)*.5,z,l,h+.09,d)
}

// Rectangular throat behind two deep structural jambs. Thin guide rails
// attach directly to the inlet instead of crossing its clear vertical run.
export function slot(a:Yard,x:number,y:number,z:number,l:number,h:number,sign=1){
  const {block,site:b,lod,near}=a
  block(seal,x,y,z,l,h,.55)
  if(!lod)return
  for(const s of [-1,1])
    block(b.frame,x+l*.49*s,y,z+sign*.41,l*.049,h+.32,.81)
  const n=near?Math.max(4,Math.min(11,Math.floor(h/1.33))):3
  for(let k=0;k<n;k++)
    block(k===n-1?zinc:iron,x,y+h*((k+.5)/n-.5),z+sign*.47,l*.945,
      Math.min(.63,h*.41/n),.83)
  if(near&&l>16){
    for(const q of [-.214,.214])
      block(b.rib,x+l*q,y,z+sign*.864,.41,h+.12,.39)
  }
}

// A working opening, with the threshold on the access tread and its
// protective canopy seated into the return. Light only under the lintel.
export function lock(a:Yard,x:number,y:number,z:number,sign=1){
  const {block,light,lod,near,site:b}=a
  block(iron,x,y+2.314,z,5.78,4.755,.71)
  block(b.trim,x,y+4.713,z+sign*.972,6.18,.562,2.814)
  if(!lod)return
  block(seal,x,y+2.035,z+sign*.356,4.488,4.062,.236)
  for(const s of [-1,1]){
    block(b.frame,x+s*1.063,y+2.033,z+sign*.488,2.049,3.883,.192)
    if(near){
      block(zinc,x+s*.381,y+1.691,z+sign*.593,.127,.901,.17)
      block(charcoal,x+s*1.051,y+2.77,z+sign*.579,1.373,.834,.188)
      block(b.glass,x+s*1.051,y+2.771,z+sign*.665,1.183,.583,.087)
    }
  }
  block(steel,x,y+4.423,z+sign*1.327,3.873,.278,1.056)
  block(light,x,y+4.282,z+sign*1.389,3.397,.122,.357)
  b.g.lamp([x,y+4.191,z+sign*1.389],light[0],2.69,-1)
}

// Exposed walk on the existing roof. 140 mm above local datum. The two
// box stringers on its flanks are the guard and drainage seats.
export function traverse(a:Yard,x:number,y:number,z:number,length:number,width=4.8){
  if(a.cold)a.w.heatedFloor(()=>tread(a,x,y,z,length,width))
  else tread(a,x,y,z,length,width)
}

function tread(a:Yard,x:number,y:number,z:number,length:number,width:number){
  const {site:b,lod,near,block}=a
  seat(a,b.rib,x,y,z,length,width,.14)
  if(!lod)return
  for(const s of [-1,1]){
    block(s===1?b.trim:iron,x,y+.144,z+s*(width*.5-.26),length-.37,.061,.234)
  }
  if(near){
    const n=Math.max(2,Math.ceil(length/8.84))
    for(let j=1;j<n;j++)
      block(b.dark,x+length*(j/n-.5),y+.133,z,.107,.041,width-1.05)
  }
}

// A deep toe board reads from the air. The actual guard and slip gap
// resolve at maintenance distance. End posts meet the handrail at nodes.
export function guard(a:Yard,x:number,y:number,z:number,length:number,axis=false){
  const {near,lod,block}=a
  if(!lod)return
  const size=(m:Coating,v:number,h:number,d:number)=>
    block(m,x,y+v,z,axis?d:length,h,axis?length:d)
  size(iron,.227,.536,.348)
  size(zinc,1.131,.135,.132)
  if(near)size(steel,.775,.083,.078)
  const n=Math.ceil(length/(near?4.81:7.5))
  for(let i=0;i<=n;i++){
    const p=(length-.31)*(i/n-.5)
    block(iron,axis?x:x+p,y+.714,axis?z+p:z,.155,.888,.152)
  }
}
