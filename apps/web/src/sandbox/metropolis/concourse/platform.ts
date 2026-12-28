import {standardOf} from '../../citykit/letterpress/measure'
import { type Works } from '../../port/kit'
import { metal, milled, press, formedTube, captive } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { letters } from '../../frontage/sign'
import { type Mount, concoursePlan, finish as m, cast, panel, stack, strip, signs, edge, floor, walk, skin, railings } from './section'

import {foundations} from './survey'

const reach=17.2
const spacing=12.65
const doorOffsets=[-47.24,-23.62,0,23.62,47.24]
const soap=metal.grit(0xb6b29e)
const ups=[0,-1,0] as V
const landing=4.2
const rise=landing/24
const run=.3

// Clip four corners and narrow the forecourt where it meets the city
// walk. Paired terraces and stairs leave a public route through the centre.
function plaza(w:Works,half:number,far:boolean){
 cast(w,m.ground,[0,-.405,0],67.48,.81,24.9,8.2)
 cast(w,m.track,[0,-.74,0],67.72,.136,25.14,8.27)
 for(const s of signs){
  const at=half-24.85
  stack(w,m.stone,[0,.003,s*(half-at/2)],[-.91,25.24,at/2,6.35],[0,24.83,at/2,6.31])
  cast(w,m.ground,[s*41.54,-.392,s*35.77],24.66,.804,11.93,4.38)
  if(far)continue
  strip(w,m.linen,s*31.17,.021,s*44.69,48.08,4.13)
  strip(w,m.brass,s*34.52,.024,s*46.413,41.39,.106)
  strip(w,m.track,s*34.52,.024,s*46.651,41.39,.196)
  strip(w,soap,0,.008,s*(half-10.26),14.1,20.48)
  for(const q of signs){
   strip(w,m.brass,q*6.1,.014,s*(half-10.275),.074,20.5)
   strip(w,m.track,q*6.39,.014,s*(half-10.275),.31,20.5)
   strip(w,m.linen,q*12.76,.014,s*23.88,8.63,13.69)
   strip(w,m.track,q*11.82,.015,s*25.93,.296,9.1)
   strip(w,m.amber,q*11.82,.019,s*25.93,.147,9.1)
   for(let i=0;i<4;i++)strip(w,m.zinc,q*12.47,.026,s*(43.07+i*.237),5.4,.059)
  }
 }
 if(far)return
 // Baggage route beneath the overpass. The guide strips turn into the
 // step landings only where the treads begin, never at a blank wall.
 strip(w,soap,0,.006,0,14.1,2*half-40.94)
 for (const s of signs){
  strip(w,m.brass,s*6.1,.014,0,.074,2*half-40.94)
  strip(w,m.track,s*6.39,.014,0,.31,2*half-40.94)
  for(const side of signs){
   strip(w,m.stone,s*27.1,.004,side*11.33,39.5,6.56)
   strip(w,m.amber,s*27.1,.009,side*11.88,39.5,.132)
  }
 }
}

function platform(w:Works,side:number,close:boolean) {
 const g=w.g
 const mid=(reach+edge)*.5
 const half=(reach-edge)*.5
 // The inner edge shares the measured step across to the door. The
 // cantilever bears on paired wishbones, clear of the guideway envelope.
 stack(w,m.iron,[0,floor,mid],[-2.32,63.32,half-1.24,.31],[-1.16,64,half,.32],[-.41,64,half,.32])
 cast(w,m.stone,[0,floor-.205,mid],64,.41,half,.319)
 for(const x of [-56,-36,-20,-8.94,8.94,20,36,56]){
  stack(w,m.iron,[x,0,mid],[-.826,1.52,1.63,.33],[1.54,1.29,1.51,.33],[6.38,.736,.8,.194],[10.51,1.08,1.21,.367])
  {
   cast(w,m.brass,[x,1.68,mid],1.12,.106,1.41,.23)
   for (const s of signs){
    g.beam(m.talc,[x,4.71,mid+s*.526],[x,10.29,mid+s*3.39],.704,.981,close?.061:0)
    g.beam(m.iron,[x,6.54,mid],[x+s*6.21,10.47,mid],.56,.68)
    g.beam(m.graphite,[x+s*1.17,1.713,mid],[x+s*.7,5.41,mid],.31,.085)
   }
   cast(w,m.graphite,[x,10.19,mid],7.2,.43,3.81,.334)
   cast(w,m.iron,[x,10.415,mid],7.36,.24,3.89,.411)
   for(const s of signs) {
    g.box(m.opal,[x+s*4.85,9.948,mid],[2.28,.06,.151])
    w.lamp([x+s*4.85,9.889,mid],0xffdeac,1.933,-.687)
   }
  }
 }
 g.box(m.graphite,[0,floor-.597,edge+.04],[127.42,.43,.175])
 panel(w,m.cloud,0,floor-.42,edge-.054,126,.061,-1)
 strip(w,soap,0,floor+.005,edge+2.61,127.42,4.62)
 strip(w,m.track,0,floor+.014,edge+1.03,127.44,.83)
 strip(w,m.amber,0,floor+.021,edge+1.02,127.46,.379)
 strip(w,m.linen,0,floor+.012,edge+.246,126,.125)
 strip(w,m.track,0,floor+.014,15.21,127.32,.49)
 strip(w,m.brass,0,floor+.019,15.21,127.31,.058)
 // Mark the exact ten door pairs of a five-car train. Queue lanes
 // flank a clear exit strip, continuous ribbed tactile nosing to the rear.
 for(const offset of doorOffsets)for(const side of signs){
  const door=offset+side*7.19
  for(const t of signs){
   strip(w,m.ivory,door+t*1.112,floor+.021,edge+2.61,.093,2.313)
   strip(w,m.ivory,door+t*1.432,floor+.021,edge+3.72,.564,.093)
   strip(w,m.green,door+t*1.16,floor+.029,edge+.31,.375,.12)
   if(close)for(let j=0;j<4;j++)strip(w,m.track,door+t*1.612,floor+.022,edge+1.51+j*.25,.62,.058)
  }
  if(close){
   for(let i=0;i<9;i++)strip(w,m.zinc,door-1.16+i*.29,floor+.021,edge+.342,.091,.18)
   w.lamp([door,floor+.091,edge+.46],0x83ddd2,.593)
  }
 }
 // Guard the drop beside each flight. The second opening is aligned
 // to a passing lift, the third to the next set of steps.
 // The stair and lift openings have opposite handedness on the two platforms.
 const guards=[[-63.9,-30.365],[-23.635,-15.44],[-9.86,9.86],[15.44,17.044],[27.85,63.9]]
 for(const [u,v] of guards){
  const [a,b]=side===1?[u,v]:[-v,-u]
  railings(w,[a,floor,reach-.06],[b,floor,reach-.06],close)
 }
 for(const x of [-63.946,63.946])railings(w,[x,floor,edge+.469],[x,floor,9.12],close)
 if(close){
  for(let j=0;j<3;j++)strip(w,m.brass,0,floor+.026,edge+.728+j*.289,127.32,.038)
  for(const z of [8.69,14.52]) {
   g.pipe(m.iron,[-63.527,10.478,z],[63.527,10.478,z],.131,12)
   for(let j=-9;j<=9;j++) g.pipe(m.zinc,[j*6.99-.056,10.478,z],[j*6.99+.056,10.478,z],.155,10)
  }
 }
}

// One assembly serves the four corners, leaving individual landings
// before each change of grade. Local +Z descends towards the forecourt.
function stair(w:Works,close:boolean) {
 const g=w.g
 for(let i=0;i<3;i++){
  const y=floor-i*landing,z=i*9
  skin(w,m.iron,m.graphite,-2.755,2.755,[[y-.108,z],[y-landing-.108,z+7.2]],.418)
  if(i!==2){
   cast(w,m.stone,[0,y-landing-.273,z+8.1],2.754,.546,.9,.05)
   for(const s of signs){
    g.box(m.iron,[s*2.19,(y-landing-.49)/2,z+8.1],[.42,y-landing-.49,.632])
    railings(w,[s*2.685,y-landing,z+7.2],[s*2.685,y-landing,z+9],close)
   }
  }
  for(const s of signs){
   g.beam(m.iron,[s*2.67,y-.14,z],[s*2.67,y-landing-.14,z+7.2],.829,.26)
   g.pipe(m.zinc,[s*2.66,y+1.04,z],[s*2.66,y-landing+1.04,z+7.2],.053,close?12:6)
   g.beam(m.opal,[s*2.514,y+.074,z],[s*2.514,y-landing+.074,z+7.2],.057,.042)
   for(let j=0;j<=4;j++){
    const h=y-j*1.05,v=z+j*1.8
    g.box(m.iron,[s*2.656,h+.576,v],[.063,.924,.089])
    if(close) {
     g.pipe(m.brass,[s*2.66,h+.983,v],[s*2.66,h+1.054,v],.077,10)
     g.box(m.cloud,[s*2.517,h+.148,v],[.061,.189,.21])
    }
   }
  }
  // Individual closed risers, with no chain of interpenetrating boxes.
  for(let j=0;j<24;j++){
   const h=y-rise*j,v=z+j*run
   strip(w,soap,0,h,v+run/2,5.25,run)
   panel(w,m.ground,0,h-rise/2,v+run,5.25,rise)
   if(close){
    strip(w,m.zinc,0,h+.004,v+run-.041,5.166,.05)
    panel(w,j===23?m.honey:m.brass,0,h-.011,v+run+.003,5.166,.02)
   }
  }
 }
}

function elevator(w:Works,close:boolean){
 const g=w.g
 cast(w,m.hull,[0,13.81,-3.49],3.367,27.65,3.49,.5)
 stack(w,m.talc,[0,0,-3.49],[26.52,3.46,3.61,.59],[27.69,3.887,4.02,.844],[28.11,3.834,3.968,.85])
 for(const side of signs)g.box(m.brass,[side*2.68,13.276,.042],[.23,26.57,.168])
 for(const y of [0,floor,20.6]){
  g.box(m.graphite,[0,y+1.727,.072],[4.798,3.556,.23])
  for(const side of signs){
   g.box(m.zinc,[side*.924,y+1.482,.181],[1.823,2.943,.176])
   panel(w,m.dusk,side*.91,y+1.75,.281,1.63,1.763)
   panel(w,m.brass,side*.912,y+.688,.282,1.643,.097)
  }
  if(close){
   press(g,m.zinc,[0,y+1.536,.269],[[0,4.108,3.13,.208],[.09,4.1,3.121,.198],[.13,4.039,3.092,.188],[.132,3.76,2.994,.103],[.014,3.741,2.964,.09,m.jet]])
   milled(g,m.jet,[2.193,y+1.234,.242],.23,.51,.152,.054,.017)
   for(const s of signs){
    g.pipe(m.zinc,[2.193,y+1.234+s*.091,.296],[2.193,y+1.234+s*.091,.332],.056,16)
    captive(g,[s*2.117,y+2.842,.202],.049)
   }
   letters(w,'LIFT',[0,y+3.268,.214],[1,0,0],ups,.279,0xeef8fb,true,standardOf(w))
   formedTube(g,m.iron,[[-2.316,y+.23,.196],[-2.316,y+.878,.419],[-2.316,y+1.171,.198]],.042,.147,10)
  }
  g.box(m.opal,[0,y+3.577,.244],[4.218,.117,.41])
  w.lamp([0,y+3.443,.521],0xffdba5,2.26,-.92)
 }
 // Exposed return to the courtyard. The lift guides, inspection
 // windows and counterweight stack remain inside the main deck edge.
 panel(w,m.dusk,0,13.124,-6.996,4.84,25.346,-1)
 g.box(m.graphite,[0,4.116,-7.007],[4.188,3.958,.14])
 panel(w,m.iron,0,4.107,-7.093,3.822,3.485,-1)
 panel(w,m.dusk,0,4.183,-7.105,3.49,2.874,-1)
 for(const y of [.941,7.424,12.592,20.596,25.708]){
  g.box(m.iron,[0,y,-7.334],[5.234,.318,.251])
  panel(w,m.opal,0,y-.047,-7.467,4.147,.061,-1)
 }
 for(const s of signs) {
  g.box(m.iron,[s*2.509,13.328,-7.273],[.261,26.178,.62])
  g.box(m.brass,[s*2.502,13.401,-7.591],[.121,25.379,.043])
  g.box(m.zinc,[s*1.973,13.204,-7.222],[.136,25.249,.128])
  if(close)for(const h of [2.143,6.134,10.827,14.769,18.647,23.632]){
   g.box(m.iron,[s*2.228,h,-7.261],[.607,.156,.242])
   g.pipe(m.zinc,[s*1.968,h-.189,-7.224],[s*1.968,h+.191,-7.224],.128,10)
  }
  panel(w,m.cloud,s*2.682,13.84,.13,.051,24.45)
  g.box(m.iron,[s*3.39,12.52,-3.39],[.157,24.55,3.969])
 }
}

// At distance the bridge, platforms, supports, lifts and booths share one
// static batch, retaining real openings over the track and below the decks.
function crossing(w:Works){
 const g=w.g
 g.box(m.iron,[-27,19.881,0],[6.536,1.432,2*reach])
 for(const s of signs){
  const z=s*(reach+edge)/2
  g.box(m.iron,[0,11.263,z],[127.65,1.837,reach-edge-.12])
  g.box(m.stone,[0,12.393,z],[128,.414,reach-edge])
  strip(w,m.amber,0,floor+.018,s*(edge+.74),127.6,.31)
  for(const x of [-56,-36,-20,-8.94,8.94,20,36,56])g.box(m.iron,[x,5.18,z],[1.913,10.422,2.19])
  for(const t of signs){
   const x=t*spacing
   g.beam(m.stone,[x,12.351,s*reach],[x,0,s*42.4],.529,5.49)
   g.box(m.iron,[x,3.142,s*29.8],[4.562,6.343,.871])
  }
  cast(w,m.hull,[-27,13.827,s*20.69],3.367,27.65,3.49,.5)
  g.box(m.talc,[-27,27.604,s*20.69],[7.62,1.004,7.685])
  g.box(m.hull,[22.45,14.593,s*19.68],[10.764,4.921,4.717])
 }
}

export function station(mount:Mount){
 const {part,pose,site,far}=mount
 const {halfX,halfZ}=concoursePlan[site.design]
 const pad=site.embed??8
 part(site.design+' • plaza',w=>plaza(w,halfZ,far),[pose()])
 // Vertical scaling only on foundation courses. All fabrication above the
 // plinth remains metric even on a station cut into a steep bank.
 part(site.design+' • footings',w=>{
  for(const [i,p] of foundations(site.design).entries()){
   cast(w,i?m.stone:m.iron,[p.x,-.5,p.z],p.rx-.18,1-i*.001,p.rz-.18,p.cut)
  }
 },[pose(0,-.556,0,0,pad)])
 if(far) part('crossing',crossing,[pose()])
 else{
 for(const s of signs)part('platform '+s,w=>platform(w,s,false),[pose(0,0,0,s===1?0:Math.PI)],w=>platform(w,s,true),151)
 const steps=signs.flatMap(s=>signs.map(t=>pose(t*spacing,0,s*reach,s===1?0:Math.PI)))
 part('steps',w=>stair(w,false),steps,w=>stair(w,true),94)
 part('lift',w=>elevator(w,false),signs.map(s=>pose(-27,0,s*reach,s===1?Math.PI:0)),w=>elevator(w,true),78)
 part('gallery',w=>{
  cast(w,m.iron,[0,19.881,0],3.268,1.432,reach,.051)
  for(const t of signs){
   railings(w,[t*3.176,20.6,-reach],[t*3.176,20.6,reach],true)
   w.g.box(m.cloud,[t*3.279,20.33,0],[.051,.091,34.09])
  }
  for(const z of [-13,-5,5,13]){
   w.g.box(m.opal,[0,19.069,z],[4.689,.21,.31])
   w.lamp([0,18.969,z],0xffddb1,2.684,-.614)
  }
 },[pose(-27)])
 }
 for(const s of signs){
  const linked=site.links?.[s<0?0:1]??false
  if(linked){
   const width=halfX-64
   part(site.design+' • promenade',w=>{
    cast(w,m.ground,[0,-.451,0],width/2,.902,4,.042)
    if(!far)for(const t of signs)railings(w,[-width/2+.058,0,t*3.93],[width/2-.058,0,t*3.93],true)
   },[pose(s*(64+width/2),floor,walk)])
  }
  if(!far){
   const gates=[pose(s*63.94,floor,-walk)]
   if(!linked)gates.push(pose(s*63.94,floor,walk))
   part('end guard',w=>railings(w,[0,0,-3.991],[0,0,3.991],true),gates)
  }
 }
}
