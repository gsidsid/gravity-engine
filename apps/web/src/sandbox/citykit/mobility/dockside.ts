// Retrofit pieces for vessels and quay edges. All origins are on the deck
// plane, except the life ring, whose centre is the hanging datum.
import { type Axes,type V,Y,tau,add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,mix,nickel,oxide,rect,
  rivet,screw,shade,shell,side,steel,top } from './machining.ts'
import { sector } from './sectors.ts'
import { bleed,fretting } from './yardwear.ts'
import { meterBox,stamp } from './waybill.ts'

const cork=metal.grit(0x9f472c), tape=metal.ceramic(0xbab7a2)
const twine=metal.cord(0x756e59), treated=metal.grit(0x76513b)
const weathered=metal.satin(0x4b5556), soft=metal.elastic(0x262a29)
const forged=metal.satin(0x595347), loom=metal.grit(0x525248)

// A grabline sags between four full-depth strap loops. The loops pass
// over elliptical flotation material moulded around a flat reinforcing belt.
export function ring(a:Yard,p:V,b:Axes) {
  const {g,fine}=a
  const n=fine?44:20
  if(!fine){
    g.band(cork,p,-.068,.068,.339,.212,.028,n,b)
    for(let i=0;i<4;i++) {
      const h=.75+i*tau/4
      sector(a,tape,p,b,[[-.07,.208],[-.07,.341],[.07,.341],[.07,.208]],h-.167,h+.167,12)
      // The grabline and its four lashing points stay visible across the
      // canal. Its attachment stations match the near moulding.
      const qa=clock(b,h)
      g.box(twine,at(p,qa,.339,0),[.053,.046,.061],0,qa)
      let prev=at(p,qa,.354,0,-.004)
      for(let j=1;j<=5;j++){
        const t=j/5
        const v=at(p,clock(b,h+t*tau/4),.354+.041*Math.sin(t*Math.PI),0,.012*Math.sin(t*tau)-.004)
        g.pipe(twine,prev,v,.0092,5)
        prev=v
      }
    }
    return
  }
  const rim:[number,number][]=[]
  for(let j=0;j<=14;j++){
    const t=j*tau/14
    rim.push([.071*Math.sin(t),.275+.063*Math.cos(t)])
  }
  g.turn(cork,p,rim,n,b)
  g.turn(oxide,p,[[-.014,.334],[-.011,.34],[.012,.34],[.014,.334]],48,b)
  for(let j=0;j<4;j++){
    const h=.75+j*tau/4
    const patch:[number,number][]=[]
    for(let k=0;k<14;k++) {
      const t=k*tau/14
      patch.push([.073*Math.sin(t),.275+.066*Math.cos(t)])
    }
    sector(a,tape,p,b,patch,h-.167,h+.167,5)
    const q=clock(b,h),u=at(p,q,.338,0)
    g.box(twine,u,[.057,.043,.061],.009,q)
    const arc:V[]=[]
    for(let i=0;i<=9;i++){
      const t=i/9
      arc.push(at(p,clock(b,h+t*tau/4),.354+.041*Math.sin(t*Math.PI),0,
        .012*Math.sin(t*tau)-.004))
    }
    a.tube(twine,arc,.009,.021)
    for(const d of pair) {
      const t=clock(b,h+.143*d)
      g.beam(shade,at(p,t,.221,0,.036),at(p,t,.315,0,.047),.009,.008,.002)
    }
  }
}

// Cast horns on a replaceable base plate. Four floor screws are clear of
// the sweeping rope. Rubber rub strip is continuous right round the neck.
export function bitt(a:Yard,p:V) {
  const {g,m,fine}=a,n=fine?18:7
  const q=(x:number,y:number,z:number)=>at(p,top,x,z,y)
  if(fine)die(a,gun,q(0,.041,0),top,rect(.347,.211),.041,.027,3)
  else g.box(gun,q(0,.02,0),[.339,.04,.203])
  for(const d of pair){
    const f=q(d*.076,.032,0)
    g.turn(m.frame,f,[[0,0],[0,.068],[.037,.069],[.061,.048],[.178,.048],
      [.192,.067],[.227,.072],[.244,.062],[.244,0]],n,top)
    g.band(m.trim,f,.193,.227,.075,.05,.003,n,top)
    if(!fine)continue
    g.band(soft,f,.069,.089,.053,.046,.001,16,top)
    for(const s of pair)screw(a,q(d*.134,.041,s*.066),top,.022)
  }
  g.pipe(cast,q(-.216,.204,0),q(.216,.204,0),.027,n)
  if(fine) for(const s of pair)g.pipe(m.accent,q(s*.205,.204,0),q(s*.222,.204,0),.029,14,.026)
}

export function fare(a:Yard,p:V,height:number,action:string,id:string) {
  const {g,m,fine}=a
  const q=(x:number,y:number,z:number):V=>add(p,[x,y,z])
  const b:Axes=[[0,.28,.96],[1,0,0],[0,.96,-.28]]
  g.box(gun,q(0,.051,0),[.334,.102,.324],fine?.013:.002)
  g.loft(m.frame,[[.062,.147,.124,.019],[.181,.131,.09,.017],[height-.341,.083,.077,.013,-.026],
    [height-.081,.131,.145,.024,-.01]],p,[Y,[0,0,1],[1,0,0]])
  g.box(a.dust?forged:weathered,q(0,height-.009,-.031),[.351,.371,.237],fine?.017:.004)
  meterBox(a,q(0,height,.172),b,action,id)
  if(!fine)return
  for(const s of pair) {
    for(const d of pair)screw(a,q(s*.135,.102,d*.128),top,.018)
    a.tube(steel,[q(s*.106,.303,.008),q(s*.119,height-.272,.12),
      q(s*.204,height-.099,.18),q(s*.204,height+.174,.111),
      q(s*.111,height+.163,-.044)],.017,.052)
    const face=side(s)
    const c=q(s*.184,height-.056,-.049)
    die(a,shade,c,face,rect(.154,.204),.024,.008,3)
    for(let i=0;i<5;i++)g.box(i?cast:m.trim,at(c,face,0,.053-.024*i,.002),[.012,.119,.013],.002,face)
  }
  const port=q(0,.237,.158)
  g.beam(m.trim,q(0,.183,.016),port,.046,.061,.006)
  a.tube(wire,[port,q(-.048,.117,.201),q(-.269,.112,.127),q(-.291,.031,-.016)],.014,.044)
  g.pipe(steel,q(-.291,0,-.016),q(-.291,.058,-.016),.033,14)
  g.box(m.accent,q(0,.412,.153),[.079,.037,.009],.002)
  g.pipe(nickel,q(0,.396,.011),q(0,.413,.151),.036,14)
  stamp(a,q(0,.412,.1575),nose,'24V',.017,dark)
}

// Raked, open-backed benches. Two cold-formed side brackets take the seat
// load into each floor bracket. No off-screen walls or invisible support.
export function launchSeat(a:Yard,p:V) {
  const {g,m,ice,dust,fine}=a
  const q=(x:number,y:number,z:number)=>add(p,[x,y,z])
  for(const s of pair){
    const x=.203*s
    g.box(cast,q(x,.022,-.027),[.103,.044,.396],fine?.006:0)
    g.beam(m.frame,q(x,.024,-.193),q(x,.371,.201),.062,.042,fine?.005:0)
    g.beam(steel,q(x,.041,.109),q(x,.366,-.178),.05,.036,fine?.005:0)
    a.tube(weathered,[q(x,.374,.241),q(x,.375,-.183),q(x,.913,-.307)],.024,.057)
    if(!fine)continue
    for(const d of pair)screw(a,q(x,.044,-.025+d*.158),top,.018)
    g.band(m.trim,q(x,.206,.009),-.029,.028,.036,0,.002,14,side(s))
    screw(a,q(x+.028*s,.206,.009),side(s),.023)
    a.tube(gun,[q(x,.757,-.271),q(x,.936,-.315),
      q(.267*s,.95,-.278),q(.276*s,.921,-.221)],.014,.025)
    g.pipe(steel,q(.276*s,.922,-.224),q(.276*s,.789,-.24),.018,14)
  }
  if(ice) {
    shell(a,soft,q(0,.427,0),nose,[[-.249,.244,.034,0,0,.39],[-.171,.281,.054,0,0,.44],
      [.17,.285,.049,0,0,.43],[.236,.245,.033,0,.008,.49]],fine?24:8)
    const b:Axes=[[0,.211,Math.sqrt(1-.211*.211)],[1,0,0],[0,Math.sqrt(1-.211*.211),-.211]]
    if(fine){
      die(a,m.inlay,q(0,.708,-.161),b,rect(.552,.493),.097,.044,5)
      for(let i=-2;i<=2;i++){
        const c=at(q(0,.708,-.161),b,i*.102,0,.019)
        die(a,shade,c,b,rect(.097,.408),.032,.033,4)
      }
    } else g.beam(m.inlay,q(0,.483,-.151),q(0,.941,-.248),.119,.533)
  } else {
    const count=fine?6:3
    for(let i=0;i<count;i++){
      const step=.473/count,v=-.25+(i+.5)*step
      const slat=dust?mix(loom,soft,.11*(i%4)):mix(treated,gun,.067*(i%5))
      g.box(slat,q(0,.409,v),[.581,.046,step-.008],fine?.006:.002)
      const t=(i+.5)/count,y=.464+t*.474
      g.box(slat,q(0,y,-.181-t*.112),[.56,step-.009,.05],fine?.006:.002)
      if(!fine)continue
      for(const d of pair){
        rivet(a,q(.2*d,.432,v),top,.007)
        rivet(a,q(.205*d,y,-.156-t*.112),nose,.008)
      }
      fretting(a,q(-.079,.432,v+.011),top,.149,.006,6,187+i)
    }
  }
  if(fine) {
    g.box(gun,q(0,.183,-.194),[.336,.21,.123],.014)
    die(a,weathered,q(0,.179,-.267),back,rect(.266,.134),.024,.011)
    bleed(a,q(.097,.227,-.267),back,.061,.012,22)
    for(const d of pair)g.beam(steel,q(.114*d,.201,-.185),q(.203*d,.203,.008),.04,.034,.003)
  }
}
