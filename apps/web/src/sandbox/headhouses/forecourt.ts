// The hardstand at the edge of the sheltered walk has two jobs. A crew
// workshop opens onto a service lane. A public platform has a waiting
// porch, a boarding panel and a planted wind screen in the same cut.
import { type Yard } from '../port/fabrication'
import { type Works } from '../port/kit'
import { type V, type Coating } from '../vessel/geometry'
import { metal, formedTube, milled } from '../port/metalwork'
import { label,legend } from '../port/legends'
import { outfit,type Station } from '../port/groundOps'
import { can, pallet } from '../servicing/freight'
import { tender,axle } from '../servicing/tender'
import { canopy } from '../servicing/cab'
import { skid } from '../servicing/skid'
import { livery } from '../servicing/shop'
import { core, limbs, zinc, loom, skin, seam, cool, warm, web } from './section'
import { place,type Pier } from './plan'
import { plantedSeat } from './orchard'

const seat=metal.enamel(0x416169)
const landing=metal.grit(0x86827c)
const footing=metal.grit(0x57595a)
const marking=metal.grit(0xcab789)
const ledge=metal.ceramic(0xb7b7ad)
const grain=metal.grit(0x81563d)
const face:V=[-1,0,0]
const grade=.273
const apron=22.56
const aisle=11.65

function stand(g:Works,passengers:boolean,close:boolean){
  const t=g.g
  core(g,0,0,[
    [-.93,6.94,7.96,2.16,footing],
    [.071,6.94,7.96,2.16,footing],
    [grade-.049,6.62,7.64,1.98,landing],
    [grade,6.55,7.57,1.91,passengers?landing:footing],
  ])
  for(const s of limbs){
    t.beam(zinc,[6.311*s,grade+.01,-5.23],[6.311*s,grade+.01,5.23],.044,.14)
    if(!passengers){
      t.box(marking,[0,grade+.006,s*4.52],[11.26,.01,.131])
      if(s<0)t.box(marking,[-4.82,grade+.006,0],[.131,.011,8.81])
    }
  }
  if(!close)return
  for(let i=-5;i<=5;i++){
    t.box(zinc,[i*.8,grade+(passengers?.071:-.046),-7.21],[.614,.11,.131],.021)
  }
  for(const s of limbs){
    const x=s*4.31
    t.box(zinc,[x,grade+.035,-7.06],[.773,.067,.54],.029)
    t.box(seam,[x,grade+.066,-7.06],[.614,.041,.387],.017)
    for(let i=-1;i<=1;i++)t.box(warm,[x+i*.161,grade+.089,-7.06],[.106,.017,.319])
  }
}

// Folded seat rails with a 462 mm sitting height. The back inclines
// toward the sheltered side and remains clear of the planted bed behind.
function bench(g:Works,x:number,y:number,z:number){
  const t=g.g
  for(const s of limbs){
    const u=x+s*.966
    t.box(loom,[u,y+.041,z],[.31,.088,.671],.031)
    const at=(v:number,h:number):V=>[u,y+h,z+v]
    formedTube(t,zinc,[at(-.22,.061),at(-.22,.328),at(.23,.328),at(.23,.06)],.057,.114,10)
    t.pipe(seam,at(-.22,.061),at(-.22,.117),.071,12)
    t.pipe(seam,at(.23,.061),at(.23,.117),.071,12)
  }
  for(const v of [-.21,.217])t.box(darkBar,[x,y+.367,z+v],[2.76,.103,.076],.023)
  for(let i=0;i<5;i++){
    const a=(i-2)*.119
    t.box(i===0?seat:grain,[x,y+.444,z+a],[2.821,.061,.108],.022)
  }
  for(let i=0;i<4;i++){
    const h=.571+i*.123,v=.29+i*.023
    t.box(i===3?seat:grain,[x,y+h,z+v],[2.81,.113,.057],.022)
  }
  for(const u of [-1.23,0,1.23]){
    const at=(v:number,h:number):V=>[x+u,y+h,z+v]
    formedTube(t,zinc,[at(.046,.349),at(.306,.369),at(.417,.944)],.037,.074,10)
    if(u){
      formedTube(t,zinc,[at(.329,.636),at(-.159,.636),at(-.159,.367)],.028,.059,10)
      t.box(loom,[x+u,y+.662,z+.043],[.088,.044,.375],.017)
    }
  }
}
const darkBar=metal.carbon(0x323e3f)

function windbreak(g:Works,close:boolean){
  const t=g.g
  core(g,0,2.48,[
    [.23,4.46,.78,.28,footing],
    [.637,4.72,.849,.31,ledge],
    [.824,4.72,.849,.31,ledge],
    [.836,4.61,.747,.24,metal.grit(0x453f36)],
  ])
  // The drawing resolves an arch and two twisted leaf edges at the
  // observer. Every blade grows from the bed rather than a flat card.
  const palette=[0x829647,0x6d8746,0xaab65b,0x879655,0xa4ad61]
  const count=close?23:9
  for(let i=0;i<count;i++){
    const u=8.211*(i/(count-1)-.5)
    const v=2.48+.181*Math.sin(i*2.313)
    const n=close?23:5
    for(let j=0;j<n;j++){
      const a=j*2.399+1.69*i
      const c=Math.cos(a),s=Math.sin(a)
      const h=.356+.413*(.5+.5*Math.sin(a*.576+i))
      const r=close?.022:.094
      const color:Coating=[palette[(i+j)%palette.length],.77,.66]
      const curve=(t:number,w:number):V=>{
        const k=(.08+.59*t*t)*(1.136-h*.61)
        return [u+k*c+w*s,.79+h*(1.821*t-1.14*t*t),v+k*s-w*c]
      }
      const samples=close?3:1
      for(let k=0;k<samples;k++){
        const point=k/(samples+.71),next=(k+1)/(samples+.71)
        const ra=r*(1-.62*point),rb=r*(1-.62*next)
        const strip=[curve(point,-ra),curve(point,ra),curve(next,rb),curve(next,-rb)]
        for(const side of limbs)t.face(strip,color,[side*c,0,side*s])
      }
      const l=samples/(samples+.71), width=r*(1-.62*l)
      for(const side of limbs)t.face([curve(l,-width),curve(l,width),curve(1,0)],color,[side*c,0,side*s])
      if(close&&j===0&&i%2===0){
        const tip:V=[u+.132*c,1.22+h*.421,v+.132*s]
        t.pipe(metal.grit(0x96924e),[u,.82,v],tip,.011,4)
        t.pipe(metal.grit(0xc5a766),tip,[tip[0]+.041*c,tip[1]+.119,tip[2]+.041*s],.022,5,.011)
      }
    }
  }
}

function porch(g:Works,close:boolean){
  const t=g.g
  const {white,accent}=skin.alpine
  windbreak(g,close)
  web(g,accent,0,10.62,[[3.34,-2.61],[3.51,-2.97],[3.77,-2.97],[4.14,2.11],[3.91,2.44],[3.49,2.11]])
  web(g,white,0,10.71,[[3.74,-2.99],[3.861,-2.99],[4.26,2.11],[4.13,2.11]])
  t.box(seam,[0,3.293,-3.017],[5.19,1.391,.653],close?.101:0)
  legend(t,label.transit,[0,3.293,-3.387],4.96,1.214,.64,face)
  for(const s of limbs){
    const x=s*4.82
    t.beam(loom,[x,grade-.065,1.67],[x,3.74,.643],.418,.531,close?.092:0)
    t.beam(zinc,[x,1.81,1.161],[x,3.491,-1.811],.14,.149)
    t.box(cool,[s*3.711,3.34,-2.36],[1.75,.088,.293])
    g.lamp([s*3.711,3.14,-2.36],0xc2e8f4,1.871,-1)
    if(close){
      bench(g,s*2.212,grade,.858)
      t.pipe(zinc,[x,grade,1.67],[x,grade+.26,1.585],.414,16)
      t.box(zinc,[s*3.68,3.47,-2.36],[1.89,.232,.396],.041)
      t.beam(loom,[s*4.78,3.48,-2.73],[s*4.78,3.59,1.91],.261,.296,.052)
    }else t.box(seat,[s*2.212,.811,.921],[2.81,.286,.592])
  }
  if(!close)return
  for(const s of limbs){
    const u=s*4.81
    const point=(z:number,h:number):V=>[u,h,z]
    formedTube(t,zinc,[point(1.861,.475),point(1.251,3.665),point(-2.81,3.416)],.053,.21,11)
    t.box(loom,[s*2.12,3.418,.846],[3.71,.153,.354],.041)
    t.box(warm,[s*2.12,3.333,.846],[3.59,.047,.207],.013)
    t.box(seam,[s*2.27,.636,1.593],[3.73,.186,.126],.027)
    t.box(cool,[s*2.27,.531,1.575],[3.61,.046,.073])
    t.box(zinc,[s*2.284,.275,-.331],[3.724,.017,.26])
    for(let j=0;j<20;j++)t.box(loom,[s*(.57+j*.181),.286,-.331],[.108,.016,.22])
  }
  const x=4.881,v=-3.834
  web(g,loom,x,.842,[[.243,v-.27],[2.411,v-.27],[2.614,v+.14],[2.514,v+.33],[.243,v+.33]])
  t.box(ledge,[x,grade+.093,v],[1.084,.22,.916],.047)
  milled(t,accent,[x,1.508,v+.361],.744,1.604,.139,.074,.027)
  milled(t,seam,[x,1.672,v+.431],.621,.612,.073,.037,.012)
  for(let i=0;i<11;i++)t.beam(zinc,[x-.276,1.423+i*.049,v+.477],[x+.276,1.423+i*.049,v+.477],.024,.047)
  legend(t,label.interlock,[x,1.119,v+.436],.611,.141,.18)
  t.box(cool,[x,2.239,v+.428],[.496,.053,.054])
  milled(t,zinc,[x,1.723,v-.328],.813,1.262,.157,.079,.019)
  milled(t,metal.glass(),[x,1.723,v-.411],.751,1.182,.058,.072,.014)
  for(const [i,id] of [label.identity,label.baggage,label.transit,label.stairs].entries()){
    legend(t,id,[x,2.117-i*.228,v-.463],.677,.164,.49,face)
  }
  t.box(cool,[x,1.273,v-.442],[.544,.019,.017])
}

export function forecourt(yard:Yard,p:Pier,passengers:boolean){
  const x=passengers?apron:-apron
  const z=p.front-aisle
  const pose=place(p,x,0,z)
  const name='Headhouse • '+(passengers?'waiting porch':'utility stand')
  const build=(g:Works,close:boolean)=>{
    stand(g,passengers,close)
    if(passengers)porch(g,close)
  }
  yard.order(name,g=>build(g,false),pose)
  yard.detail(name,g=>build(g,true),83)
  function contact(u:number,v:number,w:number,d:number,strength:number){
    const [e,h,n,turn=0]=place(p,x+u,grade,z+v)
    yard.imprints.push([e,h,n,turn,w,d,strength])
  }
  if(passengers){
    plantedSeat(yard,p)
    for(const s of limbs){
      contact(s*2.212,.91,2.06,.951,.543)
      contact(s*4.82,1.67,.813,.879,.749)
      for(const k of limbs)contact(s*2.212+k*.966,.858,.217,.426,.77)
    }
    contact(4.881,-3.834,.76,.614,.65)
    return
  }
  const site=p.theme==='ice'?'frost':p.theme==='alpine'?'range':'copper'
  const station=(kind:Station[0],u:number,v:number,t:number,variant:number):Station=>{
    const [east,,south,turn=0]=place(p,x+u,0,z+v)
    return [kind,east,grade,south,turn+t,variant]
  }
  // Use exactly the same chassis, paint and cable routing as the airside
  // service team. These are static installations inside the pier volumes.
  const equipment={can,pallet,skid}
  const paint=livery(p.theme)
  function park(id:keyof typeof equipment,u:number,v:number){
    const key='Headhouse • '+id
    const equipmentPose=place(p,x+u,grade,z+v)
    equipmentPose[3]=(equipmentPose[3]??0)+(id==='skid'?1:0)
    const create=equipment[id]
    yard.order(key,g=>create(g,paint,false),equipmentPose)
    yard.detail(key,g=>create(g,paint,true),id==='pallet'?34:51)
    if(id==='pallet'){
      contact(u,v,2.16,1.34,.54)
      for(const i of [-1.581,0,1.581])contact(u+i,v,.25,1.31,.77)
    } else {
      contact(u,v,id==='can'?2.69:1.69,id==='can'?1.49:2.41,.61)
      for(const s of limbs)for(const n of limbs){
        const a=id==='skid'?.667*s-.064:1.129*s,b=id==='skid'?1.798*n:.941*n
        contact(u+a,v+b,.31,.239,.821)
      }
    }
  }
  if(p.kind===2){
    park('can',-.91,-1.84)
    park('pallet',1.51,1.85)
  } else if(p.kind===5){
    park('skid',-.716,0)
    outfit(yard,site,[station('crew',1.834,-1.091,-1,1)])
  } else if(p.kind===3){
    const key='Headhouse • fuel tender'
    const parked=place(p,x-.86,grade,z)
    parked[3]=(parked[3]??0)+1
    yard.order(key,g=>tender(g,paint,false),parked)
    yard.order(key+' • glass',g=>canopy(g,paint),parked)
    yard.detail(key,g=>tender(g,paint,true),53)
    contact(-.86,0,2.11,5.42,.663)
    for(const s of limbs)for(const a of axle)contact(-.86+s*1.048,-a,.381,.481,.873)
    outfit(yard,site,[station('crew',1.48,1.33,-1,1)])
  } else {
    const items=[station('work',-.53,0,1,0)]
    if(p.kind!==4)items.push(station('crew',3.89,.843,-1,0))
    outfit(yard,site,items)
  }
}
