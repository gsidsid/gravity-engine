import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { type Yard, ink, rib, ruby, yard, zinc } from '../../urban/admiralty/works'
import { type V, type Axes, Y } from '../../vessel/geometry'
import { cast, intake, lamp, legend, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { hands, steel, rim } from '../interline/section'
import { type Arm, type Gate, shoulder } from './interlock.ts'
import { coursePoint, courses, head } from './interlockDeck.ts'
import { paving } from './interlockPaving'

const green=metal.optic(0x70e8a6)
const letters=metal.ceramic(0xe8ebdb)

// Occupied switch room and two pressure galleries within the truss.
// A stepped upper plate bears on the underside of the finished pavement.
// All inhabited spaces are level while the approach itself is graded.
function gallery(d:Yard,arm:Arm){
  const {box,t,mid,fine}=d,x=64*arm.s
  pad(d,x,0,59.12,25.84,-3.298,-1.391,2.12,d.spine,.36)
  pad(d,x,0,51.67,16.49,-8.793,-2.961,1.79,d.hull,.28)
  pad(d,x,0,57.71,25.291,-10.13,-8.59,1.77,d.service,.39)
  for(const s of hands){
    const side=s>0?d:inland(d,2*x,0)
    const z=s*11.7
    side.box(ink,x,-5.912,8.374,43.14,3.764,.451)
    for(let j=0;j<6;j++){
      const u=x+(j-2.5)*7
      if((j===1&&d.dry)||(j===4&&d.ice)){
        intake(side,u,-5.912,8.594,6.227,3.32,5)
      }else{
        side.box(j%2?d.sheen:d.glass,u,-5.91,8.638,6.391,2.83,.217)
        if(mid){
          side.box(steel,u,-5.88,8.825,.16,3.114,.349)
          side.box(d.lip,u,-7.316,8.863,6.651,.26,.72)
          if(fine)side.box(d.fire,u,-4.394,8.803,5.726,.113,.529)
        }
      }
    }
    for(let j=0;j<8;j++){
      const left=x-27.2+6.8*j,even=j%2===0
      t.beam(j%3?d.lip:d.feature,[left+.373,even?-9.071:-2.923,z],
        [left+6.427,even?-2.923:-9.071,z],.792,.735,mid?.119:0)
      if(even){
        const u=left+6.8
        box(cast,u,-3.132,z,2.016,1.323,1.684,mid?.169:0)
        if(mid)t.pipe(rim,[u,-3.187,z+s*.703],[u,-3.187,z+s*1.096],.394,8)
      }
    }
    for(let j=-2;j<=2;j++){
      const u=x+13.6*j
      box(cast,u,-8.92,z,2.19,1.472,1.68,mid?.193:0)
      if(!mid)continue
      t.pipe(zinc,[u,-8.879,z+s*.638],[u,-8.879,z+s*1.029],.414,10)
      if(fine)t.pipe(rib,[u,-8.879,z+s*.936],[u,-8.879,z+s*1.171],.224,6)
    }
    const end=returnWall(d,x+s*25.835,0,s)
    intake(end,0,-5.912,0,10.417,3.413,6)
    box(rib,x,-9.976,s*6.734,52.87,.682,1.739)
    box(d.light,x,-10.243,s*6.734,50.31,.298,.741)
  }
}

function aspect(d:Yard,base:V,dx:number,dz:number,go:boolean){
  const {t,mid,fine}=d,[x,y,z]=base
  const axes:Axes=[[dz,0,-dx],Y,[dx,0,dz]]
  const p=(h:number,u:number):V=>[x+dx*u,y+h,z+dz*u]
  t.box(ink,p(5.128,.193),[1.184,3.198,.598],mid?.097:0,axes)
  for(let j=-1;j<=1;j++){
    const k=5.128+j*.928,lit=go?j<0:j>0
    if(mid)t.pipe(rib,p(k,.442),p(k,.642),.407,12)
    t.pipe(lit?(go?green:ruby):cast,p(k,mid?.601:.42),p(k,mid?.69:.559),.332,fine?16:8)
    if(fine)t.box(steel,p(k+.39,.614),[.916,.076,.642],0,axes)
  }
}

// Facing +X/-X on each arm. The downstream heads face upstream along
// the actual belt tangent, including the reversed alternate alignments.
function signals(d:Yard,gate:Gate,a:Arm){
  const row=courses(a)[4]
  for(const s of hands){
    const p=coursePoint(a,row,s*shoulder,0,.928)
    const [x,y,z]=p
    pad(d,x,z,.976,1.086,y+.64,y+1.747,.148,d.lip,.057)
    d.t.pipe(cast,[x,y+1.682,z],[x,y+6.837,z],.218,d.mid?12:6)
    if(s===-a.s)aspect(d,p,a.s,0,false)
    else aspect(d,p,-gate.tx,-gate.tz,true)
  }
}

// A1 shield and cast directional arrow on the driver's side of the
// gantry. The outside terminal has no through arrow beyond the ring.
function board(d:Yard,x:number,text:'PORT'|'CITY'|'RING',turn:number){
  const {box,t,mid}=d,y=8.381
  const sign=mid?d:{...d,mid:true}
  slab(d,[x,y,12.762,3.587,.292],.188,.712,d.service,.115)
  slab(d,[x-4.517,y,2.822,2.856,[.524,.524,.194,.194]],.616,.847,d.feature,.086)
  legend(sign,'A',x-4.966,y,.867,1.331,2.073,letters)
  box(letters,x-3.938,y,.855,.216,1.59,.121)
  box(letters,x-4.042,y+.715,.872,.402,.239,.152)
  legend(sign,text,x-.389,y,.734,4.388,1.57,lamp)
  const u=x+4.413
  const p=(a:number,b:number):V=>[u+a*(turn||1),y+b,.762]
  const tip=(points:V[])=>{
    const v=points.map(([a,b]):V=>[a,b,.911])
    t.face(v,lamp,[0,0,1])
    for(let i=0;i<3;i++){
      const a=v[i],b=v[(i+1)%3],c=v[(i+2)%3]
      t.face([a,b,[b[0],b[1],.623],[a[0],a[1],.623]],letters,
        [.5*(a[0]+b[0])-c[0],.5*(a[1]+b[1])-c[1],0])
    }
  }
  if(turn){
    t.beam(lamp,p(-1.131,0),p(.497,0),.231,.224)
    tip([p(1.168,0),p(.368,-.473),p(.368,.473)])
  }
  if(text!=='RING'){
    const q=turn?-1.029:-.22
    t.beam(lamp,p(q,-.941),p(q,.654),.218,.148)
    tip([p(q,1.24),p(q-.481,.458),p(q+.481,.458)])
  }
  if(mid)for(const s of hands){
    const q=x+s*5.91
    t.pipe(zinc,[q,y+1.389,.656],[q,y+1.389,.79],.087,8)
  }
}

function gantry(d:Yard,gate:Gate,a:Arm){
  const {box,mid,fine,t}=d,x=head*a.s
  for(const s of hands){
    const z=14.797*s
    box(d.service,x,3.824,z,1.482,7.212,1.494,mid?.187:0)
    box(steel,x,1.764,z,2.495,1.708,1.779,mid?.16:0)
    if(mid){
      box(rib,x,4.702,z+.739*s,.882,3.51,.427)
      box(d.feature,x,4.067,z+.948*s,.411,1.883,.216)
      if(fine)for(const u of hands)t.pipe(rim,[x+u*.802,1.732,z+.719*s],[x+u*.802,1.732,z+1.023*s],.173,8)
    }
  }
  box(cast,x,7.135,0,1.272,1.377,31.781,mid?.142:0)
  box(d.lip,x,9.973,0,1.747,1.167,31.593,mid?.116:0)
  for(let i=-3;i<=3;i++)box(steel,x,8.59,i*4.189,.843,2.412,.717)
  board(returnWall(d,x,0,a.s),7.093,gate.arms.length===1?'RING':a.s<0?'CITY':'PORT',-a.s*Math.sign(gate.tz))
  board(returnWall(d,x,0,a.s>0?-1:1),7.093,a.s<0?'PORT':'CITY',0)
}

export function apron(g:Works,theme:PortTheme,detail:number,gate:Gate){
  const d=yard(g,theme,detail)
  for(const arm of gate.arms){
    paving(d,arm)
    gallery(d,arm)
    signals(d,gate,arm)
    gantry(d,gate,arm)
  }
}
