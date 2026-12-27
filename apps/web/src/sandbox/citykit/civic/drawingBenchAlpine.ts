import { metal } from '../../port/metalwork'
import { add, type V, tau } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, brass, burnish, cast, clock, dark, die, ivory, nickel, rect, rivet,
  screw, side, steel, top, type XY } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { cord, cable } from './joinery.ts'
import { drawingSurface, joint, scale, trace } from './drawingBenchTools.ts'

const fir=metal.enamel(0x405957), bronze=metal.satin(0x9b784a)
const flax=metal.grit(0xc7b990), ink=metal.enamel(0x334744)
const river=metal.enamel(0x457079), index=metal.enamel(0x8d452c)
const oak=metal.grit(0x956745), plane=metal.grit(0x4b6960)

// Flat files are wider than they are deep. A partly withdrawn tray
// reveals its lining, guide rails and the edge of the sheet stock.
function planChest(a:Yard) {
  const {g,m,fine,tube}=a,x=-1.492,k=fine?3:1
  die(a,dark,[x,.082,-.028],top,rect(1.127,1.172),.082,.067,k)
  die(a,fir,[x,.136,-.027],top,rect(1.24,1.278),.068,.053,k)
  die(a,m.frame,[x,.778,-.071],top,rect(1.208,1.209),.663,.042,k)
  for(const s of pair) {
    const u=x+s*.602
    die(a,m.panel,[u,.457,-.041],side(s),rect(1.248,.658),.045,.047,k)
    for(const z of [-.481,.319]) {
      g.box(fir,[u+s*.008,.458,z],[.031,.544,.099],.009)
      if(fine)for(const y of [.238,.678])screw(a,[u+s*.0235,y,z],side(s),.025)
    }
    g.box(m.trim,[u-s*.032,.452,.537],[.041,.606,.053],.008)
  }
  for(let i=0;i<5;i++) {
    const y=.203+i*.123,z=i===3?.693:.591
    if(i===3){
      g.box(bronze,[x,y-.037,.599],[1.091,.021,.186],.004)
      g.box(flax,[x-.038,y-.023,.576],[.953,.014,.172],.004)
      for(const s of pair)g.box(steel,[x+s*.533,y,.584],[.023,.092,.168],.004)
    }
    die(a,i===1?fir:m.panel,[x,y,z],nose,rect(1.079,.113),.071,.013,k)
    g.box(bronze,[x-.361,y,z+.005],[.188,.068,.017],.004)
    g.box(i===3?m.accent:flax,[x-.361,y,z+.013],[.155,.047,.004])
    tube(nickel,[[x-.151,y,z-.012],[x-.151,y,z+.053],[x+.151,y,z+.053],[x+.151,y,z-.012]],.009,.022)
    g.pipe(i===3?oak:dark,[x-.113,y,z+.053],[x+.113,y,z+.053],.016,a.n)
    if(!fine)continue
    stamp(a,[x-.361,y,z+.015],nose,'A 0'+(5-i),.027,i===3?ivory:ink)
    for(const s of pair){
      rivet(a,[x+s*.501,y,z],nose,.01)
      g.band(bronze,[x+s*.151,y,z],-.003,.011,.027,0,.004,12,nose)
    }
    g.box(dark,[x+.385,y,z+.003],[.107,.028,.009],.003)
    g.box(i===3?m.accent:brass,[x+.354,y,z+.008],[.037,.038,.014],.003)
    fretting(a,[x+.034,y+.042,z],nose,.294,.008,9,703+i)
  }
  chip(a,[x-.434,.096,.612],nose,.16,.018,1693)
  bleed(a,[x-.469,.363,.591],nose,.081,.026,213)
}

function trestle(a:Yard) {
  const {g,fine,n,m}=a,x=1.743,k=fine?3:1
  for(const s of pair) {
    const h:V=[x,.659,s*.086],p:V=[x,.092,s*.532]
    die(a,dark,[x,.063,p[2]],top,rect(.476,.283),.063,.049,k)
    die(a,fir,[x,.13,p[2]],top,rect(.533,.287),.078,.043,k)
    g.beam(fir,p,h,.139,.324,.021)
    g.beam(steel,add(p,[.146,0,0]),add(h,[.146,.011,0]),.084,.056,.008)
    for(const t of pair) {
      joint(a,[x+t*.166,.184,s*.459],side(t),.081,bronze)
      if(fine)screw(a,[x+t*.216,.13,p[2]],top,.034)
    }
    g.beam(bronze,[x,.536,s*.166],[x,.782,s*.543],.064,.155,.012)
  }
  die(a,m.frame,[x,.782,0],top,rect(.566,1.291),.102,.047,k)
  g.band(fir,[x,.627,0],-.203,.203,.159,0,.015,n*2)
  for(const s of pair)joint(a,[x+s*.229,.627,0],side(s),.123,bronze)
  g.box(fir,[.401,.636,-.548],[2.899,.178,.137],.017)
  g.pipe(steel,[-.959,.193,-.428],[1.775,.193,-.428],.053,n)
  g.pipe(bronze,[-.928,.193,-.428],[-.706,.193,-.428],.069,n)
  g.beam(cast,[-.46,.661,-.533],[-.874,.195,-.427],.067,.058,.009)
  g.beam(cast,[1.671,.171,-.454],[1.19,.642,-.551],.079,.059,.009)
  if(fine) {
    for(const t of pair)die(a,oak,[.418,.773,t*.473],top,rect(2.804,.101),.083,.009,2)
    for(let i=0;i<6;i++)screw(a,[-.699+i*.451,.641,-.4795],nose,.027)
  }
}

// Draw bolts on the back hold the wooden batten frame square under
// tension. A folded bail lets the surveyor lift the board off its stand.
function tensionFrame(a:Yard,x:number) {
  const {g,m,tube,fine}=a
  for(const s of pair) {
    const y=1.443+s*.308
    g.box(fir,[x,y,-.643],[2.394,.092,.064],.01)
    for(const t of pair){
      const u=x+t*.962
      g.box(bronze,[u,y,-.674],[.104,.143,.041],.009)
      if(fine) {
        screw(a,[u,y,-.6945],back,.038)
        bleed(a,[u,y-.024,-.6945],back,.047,.021,141+s*5+t)
      }
    }
  }
  tube(steel,[[x-.196,1.751,-.651],[x-.196,1.751,-.753],
    [x+.196,1.751,-.753],[x+.196,1.751,-.651]],.014,.046)
  g.pipe(dark,[x-.118,1.751,-.753],[x+.118,1.751,-.753],.025,a.n)
  if(!fine)return
  die(a,m.frame,[x+.734,1.411,-.635],back,rect(.428,.159),.021,.015,2)
  stamp(a,[x+.734,1.437,-.635],back,'PLANE  12',.037,ivory)
  stamp(a,[x+.734,1.379,-.635],back,'BRASS  RULE',.023,brass)
  fretting(a,[x-.438,1.138,-.675],back,.591,.035,16,999)
}

// Survey linen on a backed drawing board. A pair of contours bunch up
// along each bank. River, chainage points and route line use separate inks.
function valley(a:Yard) {
  const {g,m,fine}=a,k=fine?4:1
  const x=-.462,y=1.447,p:V=[x,y,-.5]
  for(const s of pair) {
    const u=x+s*1.245
    die(a,m.frame,[u,1.001,-.581],top,rect(.383,.312),.105,.039,k)
    g.box(fir,[u,1.446,-.651],[.139,1.016,.162],.017)
    g.band(bronze,[u,1.922,-.634],-.048,.061,.062,0,.007,a.n,top)
    g.box(steel,[u,1.427,-.716],[.081,.841,.047],.009)
    if(fine)for(const t of pair){
      screw(a,[u+t*.146,1.001,-.487],top,.028)
      screw(a,[u,y+t*.338,-.7395],back,.036)
    }
  }
  die(a,oak,[x,y,-.534],nose,rect(2.894,.894),.088,.042,k)
  tensionFrame(a,x)
  die(a,fir,[x,y,-.517],nose,rect(2.843,.837),.032,.036,k)
  die(a,flax,p,nose,rect(2.636,.766),.023,.014,k)
  g.beam(bronze,[x-1.465,1.076,-.493],[x+1.46,1.076,-.493],.047,.081,.008)
  const bank=(u:number)=>.117*Math.sin(3.2*u)+.039*Math.sin(8*u+.5)-.016*Math.cos(19*u)
  const count=fine?49:19
  const contour=(dist:number):XY[]=>Array.from({length:count},(_,j)=>{
    const v=j/(count-1),u=2*v-1
    const arch=dist*(1.24-.31*Math.abs(dist)+.11*Math.cos(u*11+dist*3))
    return [1.186*u,bank(u+dist*.069)*(1-Math.abs(dist)*.82)+arch*.292]
  })
  for(const s of pair)for(const d of fine?[.107,.22,.351,.498,.683,.814,1]:[.227,.473,.827]) {
    trace(a,p,nose,contour(s*d),d===.498?.006:.0038,d===.498?ink:bronze)
  }
  trace(a,p,nose,contour(0),.013,river,.0017)
  const route:XY[]=[[-1.167,-.243],[-.738,-.147],[-.529,.119],[-.362,.176],[.064,.165],[.259,.091],[.825,-.136],[1.132,-.092]]
  trace(a,p,nose,route,.009,index,.0025)
  if(fine){
    for(const [u,v] of route)g.band(index,at(p,nose,u,v),-.0008,.003,.018,.009,0,10,nose)
    scale(a,[x-1.262,y,-.5],clock(nose,-Math.PI*.5),.57,40,.022,ink)
    stamp(a,[x-.519,y+.329,-.5],nose,'TRAVERSE  12',.038,ink)
    stamp(a,[x+.97,y-.313,-.5],nose,'1  2500',.029,ink)
    chip(a,[x-.746,1.077,-.4525],nose,.152,.019,514)
  }
  for(const s of pair) {
    const u=x+s*.908
    die(a,steel,[u,1.837,-.483],nose,rect(.205,.114),.077,.015,k)
    g.box(brass,[u,1.806,-.476],[.156,.023,.023],.003)
    g.pipe(burnish,[u-.116,1.86,-.474],[u+.116,1.86,-.474],.013,a.n)
    if(fine)for(const t of pair)rivet(a,[u+t*.077,1.837,-.483],nose,.01)
  }
}

// The two parallel link pairs carry a vernier and two orthogonal rules.
// A hollow ring and the open link pairs leave the survey marks visible.
function draftingHead(a:Yard) {
  const {g,fine,m}=a
  const base:V=[.833,1.325,-.442],elbow:V=[.289,1.841,-.41],focus:V=[-.417,1.547,-.408]
  g.band(fir,base,-.113,.015,.114,0,.009,a.n,nose)
  for(const [u,v] of [[base,elbow],[elbow,focus]]) {
    const angle=Math.atan2(v[1]-u[1],v[0]-u[0]),axes=clock(nose,angle)
    for(const s of pair){
      g.beam(s===1?bronze:steel,at(u,axes,0,s*.037),at(v,axes,0,s*.037),.027,.029,.004)
    }
  }
  joint(a,base,nose,.088,bronze)
  joint(a,elbow,nose,.082,fir)
  const b=clock(nose,.177),n=fine?44:16
  g.band(fir,focus,-.045,.018,.147,.107,.006,n,nose)
  g.band(bronze,focus,.015,.043,.141,.102,.003,n,nose)
  g.band(steel,focus,.021,.051,.104,.092,.002,n,nose)
  for(const j of [0,1]) {
    const axis=clock(b,j*Math.PI*.5),length=j?.441:.963
    die(a,j?brass:ivory,at(focus,axis,-length/2-.093,0,-.016),axis,rect(length,.073),.022,.009,fine?2:1)
    scale(a,at(focus,axis,-length/2-.108,-.031,-.016),axis,length-.056,j?20:50,.027,ink)
  }
  g.band(m.accent,[focus[0]+.114,focus[1],focus[2]],.038,.102,.027,0,.004,a.n,nose)
  if(!fine)return
  for(let i=0;i<36;i++) {
    const axis=clock(b,i*tau/36)
    g.box(i%9===0?m.accent:dark,at(focus,axis,0,.123,.0431),[.0025,.004,i%3?.009:.024],0,axis)
  }
  fretting(a,at(focus,b,-.513,.028,-.016),b,.431,.008,7,127)
}

function balancedLamp(a:Yard) {
  const {g,m,n,fine,w}=a,k=fine?3:1
  const foot:V=[1.901,.907,-.528],hip:V=[1.901,1.086,-.528]
  const elbow:V=[2.125,1.589,-.547],head:V=[1.588,1.892,-.434]
  g.turn(fir,foot,[[-.009,0],[-.009,.151],[.052,.151],[.069,.101],[.165,.082],[.165,0]],n,top)
  for(const [p,q] of [[hip,elbow],[elbow,head]]) {
    const frame=clock(nose,Math.atan2(q[1]-p[1],q[0]-p[0]))
    for(const s of pair)g.beam(s<0?bronze:fir,at(p,frame,0,.047*s),at(q,frame,0,.047*s),.036,.062,.006)
  }
  for(const p of [hip,elbow,head])joint(a,p,nose,.087,steel)
  cord(g,cable,[1.825,.957,-.516],[1.759,1.332,-.452],[2.117,1.368,-.617],elbow,.012,fine?14:7)
  cord(g,cable,elbow,[2.028,1.932,-.652],[1.721,1.912,-.492],head,.012,fine?13:6)
  die(a,fir,[1.564,1.835,-.276],nose,[[-.533,-.045],[-.485,.046],[.46,.046],[.52,-.045]],.225,.017,k)
  g.box(dark,[1.563,1.793,-.36],[1.024,.047,.155],.009)
  g.box(m.glow,[1.563,1.771,-.358],[.957,.03,.12],.007)
  w.lamp([1.562,1.748,-.34],m.glow[0],.479,-.579)
  if(fine) {
    for(let i=0;i<10;i++)g.box(cast,[1.208+i*.079,1.879,-.365],[.026,.019,.167],.005)
    for(const s of pair)rivet(a,[1.547+s*.429,1.832,-.276],nose,.016)
    stamp(a,[1.559,1.836,-.276],nose,'24V',.025,ivory)
    chip(a,[1.355,1.811,-.276],nose,.114,.012,273)
  }
}

export function alpineSurvey(a:Yard) {
  drawingSurface(a,oak,plane,.088)
  planChest(a)
  trestle(a)
  valley(a)
  draftingHead(a)
  balancedLamp(a)
  if(a.fine)fretting(a,[.633,.792,.755],nose,.37,.009,8,242)
}
