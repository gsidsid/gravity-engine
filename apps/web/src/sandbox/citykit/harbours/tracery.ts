import type { Coating, V } from '../../vessel/geometry'
import { type Yard, ink, sides, zinc, rib } from '../../urban/admiralty/works'
import { cast, lamp, weld, screw, slab, jamb, rooms, intake } from '../fabric/armour'

// A load-carrying return with a pocket down the centre. A section through
// the return reads as folded steel even with the lighting almost edge on.
// Ends are cut across the grain. No pitched walls or raked curtain glass.
export function pilaster(d:Yard, x:number, z:number, a:number, b:number,
  w:number, depth:number, shell:Coating, facing:1|-1=1, active=false) {
  const {t, box, fine, mid}=d
  const h=b-a
  const sect=[
    [-.5,-.034],[-.5,.66],[-.5+depth*.34/w,1],
    [-.108,1],[-.108,.58],[.108,.58],[.108,1],[.5-depth*.34/w,1],
    [.5,.66],[.5,-.034],
  ]
  const p=(i:number,k:number):V=>[x+w*sect[i][0], k, z+depth*facing*sect[i][1]]
  for(let i=0;i<sect.length-1;i++) {
    const m=i===4?ink:i===3||i===5?rib:i===1||i===7?d.lip:shell
    const nx=sect[i][1]-sect[i+1][1],nz=sect[i+1][0]-sect[i][0]
    t.face([p(i,a),p(i+1,a),p(i+1,b),p(i,b)],m,[depth*nx,0,w*nz*facing])
  }
  // The split through the central chase keeps the caps convex.
  for(const s of sides){
    const k=s>0?b:a
    const left:V=[x-w*.5,k,z+.58*depth*facing]
    const right:V=[x+w*.5,k,z+.58*depth*facing]
    t.face([p(0,k),left,right,p(9,k)],cast,[0,s,0])
    t.face([left,p(1,k),p(2,k),p(3,k),p(4,k)],d.lip,[0,s,0])
    t.face([p(5,k),p(6,k),p(7,k),p(8,k),right],d.lip,[0,s,0])
  }
  const n=Math.max(2,Math.round(h/57)), pitch=h/n
  for(let i=0;i<n;i++){
    const k=a+(i+.5)*pitch, q=z+depth*facing
    if(i%4===1||active) {
      box(cast,x,k,q-.29*depth*facing,.196*w,.89*pitch,.29*depth)
      box(i%3?d.light:lamp,x,k+.037*pitch,q-.146*depth*facing,.072*w,pitch*(i%4===1?.626:.234),.26)
    }
    if(!mid)continue
    if(i)for(const s of sides){
      const u=x+s*(.304*w-.17*depth)
      box(weld,u,k-.5*pitch,q,.348*w-.34*depth,.83,.72)
      box(ink,u,k-.5*pitch+.46,q+.27*facing,.33*w-.34*depth,.229,.29)
      if(fine)for(const e of sides){
        box(zinc,u+e*.21*(.348*w-.34*depth),k-.5*pitch,q+.26*facing,.47,1.73,.66)
      }
    }
    for(const s of sides)box(d.spine,x+s*.105*w,k-pitch*.14,q-.112*depth*facing,
        .024*w,pitch*.45,depth*.331)
    if(!fine||facing<0)continue
    for(const s of sides)for(const e of sides)screw(d,x+s*.14*w,k+e*.431*pitch,q,.294)
  }
}

// Staggered shadow courses between concrete buttresses. Night strips are
// behind the projecting sill. The front-facing direction is always +Z.
export function stack(d:Yard,x:number,z:number,a:number,b:number,w:number,
  n:number,key:number,back=false) {
  const {mid,fine,box,spine}=d
  const h=(b-a)/n, face=back?-1:1
  box(ink,x,(a+b)*.5,z+face*1.8,w,b-a,4.12)
  for(let i=0;i<n;i++) {
    const y=a+(i+.5)*h
    const plant=(i+key)%5===0
    const v=z+face*4.13
    // Behind a positive-facing arcade, keep the opaque wall behind the
    // *deepest* recess. The old backing passed through every pane.
    const glazed=!plant&&!back
    box(plant?cast:glazed?rib:d.glass,x,y,glazed?v-.572:v,w-.65,.93*h,glazed?.906:1.28)
    box(spine,x,y-h*.421,v+face*1.17,w+.5,.202*h,4.13)
    if(glazed){
      // Keep the sill and the large panes when the fine mullions retire.
      // The window has a continuous bearing at the head and foot.
      const top=y+.1745*h, bottom=y-.2505*h
      box(spine,x,top+.047*h,v+.594,w-.86,.105*h,2.141)
      box(cast,x,bottom-.055*h,v+.388,w-.81,.129*h,2.364)
      rooms(d,x,y-.038*h,v+1.36,w-3,h*.425,i*17+key)
      if(i%3!==0)box(i%2?d.dim:lamp,x+(i%2-.5)*w*.23,top+.046*h,v+1.632,w*.58,.48,.216)
    }else if(!plant&&i%3!==0)box(i%2?d.dim:lamp,x+(i%2-.5)*w*.23,y+.16*h,v+face*.632,w*.58,.76,.33)
    if(!mid)continue
    if(!back&&plant)intake(d,x,y+.071*h,v+.66,w-3,h*.647,11)
    const count=fine?6:3
    for(let j=1;j<count;j++)box(d.lip,x+w*(j/count-.5),y,v+face*.92,.55,.92*h,.89)
    box(d.lip,x,y+.467*h,v+face*.622,w-.42,.84,1.96)
    if(fine)box(zinc,x,y-.318*h,v+face*3.12,w-2,.39,.671)
  }
}

// Replaceable cheek plates straddling an expansion joint. Each has a
// diagonal fold, a blind slot and a slightly raised edge catching light.
export function lining(d:Yard,x:number,y:number,z:number,w:number,h:number,
  n:number,m:Coating,seed:number) {
  const {box,mid,fine}=d
  box(cast,x,y,z+.22,w,h,1.05)
  const p=w/n
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*p,q=(i+seed)%7
    const skin=q===4?d.spine:q===0?d.lip:m
    const c=Math.min(h,p)*.18
    slab(d,[u,y,p-.66,h-.85,[.22*c,.22*c,c,.24*c]],z+.56,z+2.12,skin,.46,d.lip)
    if(!mid)continue
    const v=y-.275*h
    box(weld,u,v,z+2.13,p*.782,2.12,.497)
    box(ink,u,v,z+2.37,p*.676,1.43,.362)
    if(q===2||q===5)box(d.dim,u-p*.17,v,z+2.542,p*.278,.61,.26)
    if(!fine)continue
    jamb(d,[u,y+h*.107,p*.77,h*.463,Math.min(c,.13*h)],z+2.047,.63,.54,skin)
    for(const s of sides)for(const e of sides)screw(d,u+s*p*.416,y+e*h*.26,z+2.13,.32)
  }
}
