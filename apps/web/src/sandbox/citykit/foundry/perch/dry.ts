// Dust-district platform seat. Salvaged high-tension harness webbing runs
// between separate folding side rails. All the cross-draught paths below
// the back and the slats of the pan are left open.
import {
  add, along, mul, sub, Y, Z, type Axes, type Shell, type V,
} from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import {
  alloy, carbon, forge, front, seal, shade, sides, skin, socketHead,
  steel, strand, tau, vertical, bezier,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { middle, onSeat } from './seat.ts'
import { stamp } from '../../civic/joinery.ts'

const oxide = metal.enamel(0x634532)
const zinc = metal.satin(0x565653)
const sun = metal.ceramic(0x9d8d72)
const dark = metal.satin(0x343534)
const braid = metal.cord(0x574838)
const fabric = metal.grit(0x706252)
const tar = metal.elastic(0x272523)
const cord = metal.cord(0x88836e)
const boss = metal.turned(0x7c715e)
const fire = metal.optic(0xbc823e)
const sideAxes=(s:number):Axes=>[[s,0,0],Y,[0,0,s]]

function pin(g:Shell,b:V,s:number,r:number,fine:boolean){
  const ax=sideAxes(s),n=fine?24:8
  g.band(dark,b,-r*1.49,r*.82,r,0,r*.14,n,ax)
  g.band(oxide,b,r*.61,r*.98,r*.829,0,r*.064,n,ax)
  if(!fine)return
  g.band(alloy,b,r*.88,r*1.08,r*.63,r*.35,r*.031,n,ax)
  socketHead(g,add(b,[s*.98*r,0,0]),ax[0],.48*r,boss)
}

function trestle(g:Shell,fine:boolean){
  // One end of the X is fixed, the other runs in the slat of a lockable
  // skid. Plastic glides under the runners leave the middle clear of grit.
  for(const s of sides){
    const x=middle+s*.246
    const frontFoot:V=[x,.058,.282],rearFoot:V=[x-s*.036,.058,-.273]
    const rear=onSeat(8.36,s*.216,-.043),fore=onSeat(4.33,s*.216,-.048)
    for(const p of [frontFoot,rearFoot]){
      const o:V=[p[0],0,p[2]]
      forge(g,seal,o,vertical,[
        [0,.052,.07,0,0,6],[.011,.056,.074,0,0,6],[.027,.051,.064,0,0,6],
      ],fine?18:6)
      g.box(zinc,add(p,[0,-.013,0]),[.085,.052,.117],.007)
      pin(g,add(p,[s*.022,0,0]),s,.034,fine)
      if(fine)for(const t of sides)socketHead(g,add(p,[s*.021,.013,t*.042]),Y,.006)
    }
    for(const [a,b] of [[frontFoot,rear],[rearFoot,fore]]){
      const span=Math.hypot(...sub(a,b))
      const axes=along(a,b)
      g.loft(a===frontFoot?oxide:zinc,[
        [0,.014,.021,.006],[.061,.021,.028,.005],
        [span-.068,.021,.028,.005],[span,.013,.021,.005],
      ],a,axes)
      if(fine){
        const delta=add(mul(axes[2],.028),mul(axes[1],.003))
        const p=add(add(a,mul(axes[0],.089)),delta)
        const q=add(add(a,mul(axes[0],span-.106)),delta)
        scuff(g,p,q,axes[2],.0037,48)
      }
      pin(g,b,s,.039,fine)
    }
    const b:V=[middle+s*.241,.231,.041]
    pin(g,b,s,.046,fine)
    const clamp:V=[middle+s*.226,.392,.044]
    forge(g,dark,clamp,front,[
      [-.223,.014,.013,0,-.004],[-.192,.017,.027,0,-.002],[-.071,.019,.024,0,-.006],
      [.137,.018,.022,0,.011],[.227,.017,.014,0,.015],
    ],fine?16:6)
    g.beam(zinc,rearFoot,frontFoot,.022,.036)
    if(fine){
      // Lightly sprung safety catch and removable hairpin lock.
      const a:V=add(b,[s*.036,0,0])
      const tail=add(rearFoot,[.057*s,.004,.023])
      strand(g,boss,bezier(a,add(a,[.024*s,-.004,-.051]),
        add(tail,[.01*s,.028,.024]),tail,20),.0044,8)
      g.pipe(dark,add(tail,[-s*.027,0,0]),tail,.012,12)
      const upper=add(fore,[s*.036,0,0])
      formedTube(g,alloy,[upper,add(upper,[.009*s,-.043,.023]),
        add(upper,[.009*s,-.055,-.026]),add(upper,[0,-.019,-.029])],.0031,.009,7)
    }
  }
  g.pipe(zinc,[middle-.252,.059,.281],[middle+.252,.059,.281],.022,fine?16:7)
  g.pipe(zinc,[middle-.229,.061,-.267],[middle+.229,.061,-.267],.025,fine?16:7)
  // Strain relief and a separate low-voltage junction on the floor.
  const feed:V=[-.114,0,.01]
  g.band(dark,feed,0,.023,.074,0,.005,fine?32:10,vertical)
  g.band(steel,feed,.018,.04,.037,0,.004,fine?20:8,vertical)
  const line:V[]=[[-.114,.038,.01],[-.109,.077,-.011],[.09,.087,-.19],[.117,.395,-.153]]
  formedTube(g,tar,line,.013,.062,fine?15:7)
  if(fine){
    for(let k=0;k<4;k++){
      const a=tau*(k+.31)/4
      socketHead(g,add(feed,[.052*Math.cos(a),.023,.052*Math.sin(a)]),Y,.006)
    }
    g.band(oxide,feed,.029,.051,.023,0,.002,6,vertical)
  }
}

function arch(t:number,s:number):V {
  return [middle+s*(.276+.043*t),.423+.542*t,-.165-.137*t]
}
function tension(g:Shell,fine:boolean){
  // The two rear posts swing off separate pivot pins. The head spar is
  // below shoulder height and set well behind the face of the sling.
  for(const s of sides){
    const a=arch(0,s), b=arch(1,s)
    const bottom:V=add(a,[-s*.074,-.071,.008])
    const ax=sideAxes(s)
    g.beam(steel,bottom,a,.054,.059)
    g.pipe(carbon,add(bottom,[.09*s,0,0]),add(bottom,[-.051*s,0,0]),.039,fine?18:6)
    g.pipe(dark,add(a,[-.036*s,0,0]),a,.043,fine?24:7)
    pin(g,a,s,.051,fine)
    g.loft(oxide,[
      [0,.029,.025,.004],[.091,.024,.025,.004],[.458,.019,.022,.005],[.566,.022,.022,.004],
    ],a,along(a,b))
    const c=add(b,[.002*s,-.006,-.026])
    g.box(zinc,c,[.087,.101,.086],.009)
    pin(g,add(c,[.027*s,0,0]),s,.034,fine)
    const strut=onSeat(7.6,s*.202,-.04)
    g.pipe(zinc,strut,add(a,[-s*.036,0,-.003]),.021,fine?16:7)
    if(fine){
      g.band(boss,c,.041,.062,.023,.014,.002,20,ax)
      for(let j=0;j<9;j++){
        const p=arch(.313+j*.072,s)
        g.band(j===3?oxide:tar,p,-.017,.018,.033,.022,.001,18,along(a,b))
      }
      const stay:V=add(bottom,[s*.044,.006,-.01])
      const peak:V=add(arch(.777,s),[s*.004,.012,-.012])
      g.pipe(steel,add(stay,mul(sub(peak,stay),.051)),peak,.006,10)
      g.pipe(oxide,stay,add(stay,mul(sub(peak,stay),.39)),.016,14)
    }
  }
  const p:V=[middle,.953,-.357]
  g.box(zinc,p,[.633,.077,.056],.006)
  if(fine){
    const backward:V=[0,0,-1]
    for(const s of sides){
      socketHead(g,add(p,[s*.255,0,-.028]),backward,.009)
      weld(g,add(p,[s*.265,-.024,-.028]),add(p,[s*.282,.024,-.028]),backward,.0046)
    }
    stamp(g,'R31',add(p,[.103,0,-.028]),.035,sun,[-1,0,0],Y,.0008)
    weep(g,add(p,[-.22,.026,-.028]),[.019,-.053,0],backward,.028)
  }
  // Seven bands of individually tensioned webbing. The rolled returns
  // wrap each post. Fine mode also resolves a braided selvedge, bar tacks
  // and stitch pairs through the folded end of every second strap.
  for(let band=0;band<7;band++){
    const center=.327+.084*band, m=band===4?braid:fabric
    const point=(u:number,v:number,layer:number):V=>{
      const t=center+.035*v
      const end=arch(t,1),pull=1-u*u
      const wrinkle=.0035*Math.cos(24*u+band*1.43)*(.71+.29*v)*u**4
      const sag=(.033+.012*Math.sin(2.43*band))*(1-u*u)
      return [middle+(end[0]-middle)*u,end[1]-.012*pull,
        end[2]+.027-sag+wrinkle+.0024*layer-.0037*v*v]
    }
    const n=fine?42:9,steps=fine?6:2
    const shell=(k:number)=>Array.from({length:steps+1},(_,i)=>
      Array.from({length:n+1},(_,j)=>point(2*j/n-1,2*i/steps-1,k)))
    const first=shell(1),last=shell(-1)
    for(const side of sides)skin(g,side>0?first:last,(i,j)=>{
      const thread=.941+.071*Math.sin(13.58*i+47.17*j)
      return shade(m,thread*(i===0||i===steps?.82:1),4*Math.cos(i+j))
    },false,side<0)
    skin(g,[first[0],last[0]],braid,false,true)
    skin(g,[first[steps],last[steps]],braid)
    for(const s of sides){
      const at=arch(center,s)
      forge(g,braid,at,along(arch(0,s),arch(1,s)),[
        [-.021,.03,.031,0,0,2.4],[-.018,.032,.033,0,0,2.4],
        [.018,.032,.033,0,0,2.4],[.021,.03,.031,0,0,2.4],
      ],fine?19:6)
      if(!fine)continue
      const edge=Array.from({length:n+1},(_,k)=>point(k*2/n-1,.903*s,1))
      strand(g,band===4?cord:braid,edge,.0019,6)
      for(let k=0;k<7;k++){
        const a=point(.811*s,-.84+k*.246,1)
        const b=point(.89*s,-.72+k*.246,1)
        g.beam(k%3?tar:cord,a,b,.0013,.0016)
      }
      const dog=add(at,[s*.022,0,.003])
      g.pipe(zinc,dog,add(dog,[s*.016,0,0]),.012,13)
      socketHead(g,add(dog,[s*.016,0,0]),[s,0,0],.007)
      if(band%2===0){
        const loop:V[]=[point(s*.728,-.6,1),point(s*.765,-.67,1),point(s*.762,.67,1),point(s*.727,.62,1)]
        formedTube(g,boss,loop,.0026,.004,7)
      }
    }
  }
  for(const s of sides){
    const base:V=[middle+s*.143,.586,-.233]
    const pivot:V=[middle+s*.132,.947,-.355]
    g.beam(braid,base,pivot,.011,.042)
    g.pipe(zinc,base,add(base,[.001,-.022,-.023]),.016,fine?12:7)
    if(fine)socketHead(g,add(base,[.001,-.022,-.023]),[0,0,-1],.008)
  }
}

function disc(g:Shell,fine:boolean){
  const c:V=[.398,0,.111]
  const near=onSeat(4.5,.217,-.067),far=arch(.328,1)
  const collar:V=[.383,.634,.12]
  // Pivoted pantograph. A separate stowed handle is slung below the
  // disc so the top remains exactly clear of the universal charge pad.
  for(const [k,a] of [near,far].entries()){
    const b:V=add(collar,[-.02,.014,k===1?-.055:.028])
    const axis=along(a,b)
    const d=Math.hypot(...sub(a,b))
    g.loft(k?oxide:steel,[[0,.018,.022,.004],[.034,.027,.026,.005],[d-.063,.02,.019,.004],[d,.025,.027,.006]],a,axis)
    pin(g,a,1,.035,fine)
    if(fine){
      const mid=add(a,mul(sub(b,a),.45))
      g.band(carbon,mid,-.021,.021,.036,.021,.003,12,axis)
      g.band(boss,mid,-.006,.003,.037,.034,.0008,16,axis)
    }
  }
  const n=fine?48:12
  g.turn(dark,c,[
    [.622,0],[.622,.054],[.638,.061],[.663,.074],[.681,.123],[.689,.134],
    [.71,.135],[.72,.122],[.72,0],
  ],n,vertical)
  g.band(oxide,c,.701,.71,.136,.124,.002,n,vertical)
  g.band(sun,c,.714,.73,.127,0,.005,n,vertical)
  g.band(tar,c,.723,.731,.118,.089,.001,n,vertical)
  if(!fine)return
  for(let j=0;j<15;j++){
    const a=tau*j/15,point:V=[c[0]+.133*Math.cos(a),.695,c[2]+.133*Math.sin(a)]
    g.pipe(zinc,add(point,[0,-.014,0]),add(point,[0,.012,0]),.006,8)
  }
  formedTube(g,boss,[[.326,.674,.176],[.326,.636,.211],[.465,.636,.211],[.465,.675,.177]],
    .009,.023,9)
  milled(g,dark,[.392,.685,.233],.094,.039,.026,.007,.003,3)
  const latch:V=[.392,.685,.25]
  g.box(tar,latch,[.067,.016,.019],.003)
  g.box(fire,[.397,.685,.259],[.037,.004,.0014])
  for(const s of sides)socketHead(g,[.392+s*.037,.685,.246],Z,.004)
  strand(g,tar,bezier([.123,.381,-.149],[.205,.323,-.12],[.297,.591,.205],[.371,.664,.126],28),.008,9)
}

export function frame(g:Shell,fine:boolean){
  trestle(g,fine)
  tension(g,fine)
  disc(g,fine)
}
