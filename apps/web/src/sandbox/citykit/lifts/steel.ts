import { type Coating, type Axes, X, Y, Z } from '../../vessel/geometry'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { reach, stroke, side, pocket, offset, supply, groundEnd, dock } from './survey.ts'
import { crosshead, runner, receivingBay, wellHead } from './machinery.ts'

const frame:Axes=[Y,Z,X]
const seat=metal.carbon(0x303437)
const rail=metal.satin(0x777c7f)
const shoe=metal.turned(0x9fa09b)
const slot=metal.elastic(0x202427)
const belt=metal.enamel(0x474d52)
const lane=metal.stripe(0xc5bda7)
const flash=metal.optic(0xf6b764)
const signal=metal.optic(0x80dac2)
const pair=[-1,1]
const caution=metal.enamel(0xa16f29)
const oxide=metal.enamel(0x82513d)
const approach=metal.grit(0x494f53)
const pad=metal.elastic(0x171c1f)
const plate:Axes=[Z,X,Y]

function trim(theme:PortTheme){
  return theme==='ice'?metal.ceramic(0xacb2b4):theme==='badlands'?oxide:metal.enamel(0x526663)
}

// Special first 12.8 m of the superstructure at a lift. Split the real
// top plate, not just its painted edge. There is an unobstructed shaft
// directly under each outer lane all the way from the landing below.
export function threshold(g:Works,theme:PortTheme,lod:number) {
  const q=g.g,m=stock[theme]
  const a=stroke-pocket,b=stroke+pocket
  const inner=offset-side,outer=offset+side
  const top=(x:number,u:number,z:number,v:number,y:number,paint:Coating)=>
    q.face([[x,y,z],[u,y,z],[u,y,v],[x,y,v]],paint,Y)
  const road=metal.asphalt(0x383d40)
  const edge=trim(theme)
  g.heatedFloor(()=>{
    top(0,reach,-inner,inner,0,road)
    for(const s of pair) {
      top(0,a,inner*s,outer*s,0,road)
      top(b,reach,inner*s,outer*s,0,road)
      top(0,reach,outer*s,12.4*s,0,road)
      if(!lod)continue
      q.box(lane,[reach*.5,-.002,11.95*s],[reach-.16,.02,.14])
      for(const x of [a-.157,b+.034])q.box(lane,[x+.0615,-.003,offset*s],[.123,.018,3.192])
    }
  })
  q.box(m.frame,[reach*.5,-6.445,0],[reach,12.784,14.936])
  q.box(seat,[reach*.5,-1.599,0],[reach-.031,3.192,inner*2])
  for(const s of pair) {
    const z=s*offset
    q.box(m.flank,[reach*.5,-1.073,s*(outer+13.04)*.5],[reach-.003,2.136,13.04-outer])
    q.box(m.rib,[reach*.5,.626,s*12.712],[reach,1.428,.624])
    q.box(m.frame,[a*.5,-1.3,z],[a,2.593,side*2])
    q.box(m.frame,[(b+reach)*.5,-1.3,z],[reach-b,2.593,side*2])
    if(!lod)continue
    wellHead(g,theme,lod,s)
    q.box(edge,[stroke,-1.136,s*12.964],[7.301,.588,.233])
    for(const k of pair) {
      const x=stroke+k*(pocket+.267)
      q.box(slot,[x,-2.47,z],[.528,3.741,3.087])
      q.box(m.rib,[x,-4.17,z],[.485,.743,3.53])
      for(const a of pair){
        const v=z+1.243*a
        q.box(rail,[x,-1.443,v],[.474,2.789,.149])
        q.box(shoe,[x,-2.499,v],[.501,.398,.346])
      }
    }
    if(lod===2)for(let k=0;k<6;k++){
      const x=stroke+(k-2.5)*.989
      q.box(k%3===0?flash:slot,[x,-1.107,s*13.087],[.731,.219,.099])
      q.box(shoe,[x,-.594,s*13.026],[.081,.093,.098])
    }
  }
}

// The backstop rides with the load. Both the upper and the lower street
// use the open +X nose. The raised side guards stay outside the 2.4 m
// tyre envelope and inside the 3.218 m recess in the motorway slab.
export function carriage(g:Works,theme:PortTheme) {
  const q=g.g,m=trim(theme),t=stock[theme]
  q.loft(seat,[
    [-.429,1.437,3.398,.24],[-.328,1.538,3.499,.299],[-.058,1.538,3.499,.299],
    [-.013,1.493,3.454,.273]],[0,0,0],frame)
  q.box(approach,[0,-.018,0],[6.792,.036,2.831])
  q.loft(t.frame,[[-3.467,.276,1.215,.143],[-3.292,.276,1.215,.143]], [0,.217,0])
  q.box(pad,[-3.291,.226,0],[.064,.288,2.319])
  q.box(shoe,[3.404,-.052,0],[.137,.101,2.421])
  q.box(pad,[.069,-.426,0],[5.946,.066,1.853])
  for(let k=-2;k<=2;k++)q.box(k===-2?m:belt,[k*1.14,-.452,0],[1.092,.056,1.729])
  for(const s of pair){
    const z=1.444*s
    q.box(rail,[0,-.158,1.473*s],[6.522,.259,.169])
    q.box(slot,[0,-.002,.827*s],[6.818,.011,.474])
    q.box(caution,[0,.003,s*1.271],[6.529,.009,.071])
    // Twin return flanges and a captive rub rail above the heel.
    q.loft(t.dark,[[-3.278,.273,.104,.042],[-2.863,.273,.104,.042],
      [-2.471,.189,.104,.042],[2.471,.189,.104,.042],
      [2.863,.273,.104,.042],[3.278,.273,.104,.042]],[0,-.052,z])
    q.box(pad,[0,-.061,s*1.552],[4.675,.287,.039])
    q.box(shoe,[0,.112,s*1.558],[4.584,.043,.055])
    q.box(belt,[0,.53,z],[4.948,.103,.123])
    q.box(rail,[0,.575,z+.019*s],[4.659,.041,.112])
    for(const x of [-1.433,.026,1.477]){
      q.box(m,[x,.255,z],[.117,.528,.16])
      q.box(rail,[x,.141,z+.048*s],[.191,.178,.149])
    }
    for(const n of pair){
      const x=n*1.133
      q.loft(m,[[-.012,1.071,.106,.064],[.012,1.071,.106,.064]],
        [x,-.059,s*1.578],plate)
      q.box(pad,[x-.247*n,-.06,s*1.587],[1.211,.123,.016])
      q.box(rail,[x-.247*n,-.06,s*1.595],[1.071,.046,.009])
    }
    // Motor shoes slide between the side channel and the fixed rack.
    for(const n of pair){
      const x=2.761*n
      q.loft(t.frame,[[-.127,.474,.416,.132],[.127,.474,.416,.132]],
        [x,.168,1.431*s],plate)
      q.loft(m,[[-.026,.407,.246,.082],[.026,.407,.246,.082]],
        [x,.302,1.566*s],plate)
      q.box(pad,[x,.373,1.591*s],[.584,.186,.013])
      q.box(flash,[x,.376,1.597*s],[.383,.087,.009])
      q.box(shoe,[n*3.174,-.024,1.554*s],[.216,.369,.089])
      q.box(pad,[x,-.152,1.561*s],[.559,.168,.033])
      for(const k of pair)q.box(rail,[x+.191*k,-.142,1.576*s],[.068,.09,.038])
      q.beam(rail,[n*1.806,.119,z],[n*2.251,.564,z],.078,.084)
    }
  }
}

// One half of a lift tower, centred on its lane. X is longitudinal.
// The variable-length columns end below the wheel stops. Everything
// that has a fixed pitch or size belongs to tie(), not to the rails.
export function guides(g:Works,theme:PortTheme,lod:number) {
  runner(g,theme,lod)
}

// Repeated over at most twelve metres vertically; all changes in plan
// remain orthogonal. The carriage is visible through the open centre.
export function tie(g:Works,theme:PortTheme,lod:number,service=false) {
  crosshead(g,theme,lod,service)
}

// At grade the car reverses from the inspection tunnel onto its pallet.
// The floor stops just short of the mobile platform. The reload point
// is behind the insulated retaining wall, hidden from either street.
export function street(g:Works,theme:PortTheme,lod:number) {
  const q=g.g,m=trim(theme)
  const nose=stroke+pocket,back=groundEnd
  const start=14.32, length=back-start
  for(const s of pair) {
    const z=offset*s
    q.box(seat,[(nose+back)*.5,dock*.5,z],[back-nose,dock,3.742])
    q.box(slot,[stroke,.0415,z],[6.855,.083,3.021])
    // No lintel across the path of the rising pallet.
    q.box(m,[stroke-pocket-.192,2.244,z],[.349,4.488,3.317])
    q.box(m,[(start+back)*.5,5.078,z],[length,.746,4.336])
    q.box(slot,[back-.261,2.619,z],[.438,4.344,3.853])
    receivingBay(g,theme,lod,s)
    for(const a of pair){
      const u=z+1.904*a
      q.box(m,[(start+back)*.5,2.636,u],[length-.086,4.394,.383])
      q.box(belt,[start+.187,2.917,u],[.578,4.881,.436])
      if(!lod)continue
      q.box(rail,[start-.064,2.123,u],[.169,2.826,.48])
      q.box(a===s?signal:flash,[start-.137,3.321,u],[.141,.268,.374])
      q.box(caution,[supply,.617,u],[10.396,.417,.316])
      for(const sign of pair) {
        const x=stroke+sign*3.173
        q.box(rail,[x,.774,z+a*2.013],[.986,1.476,.778])
        q.box(m,[x,1.297,z+a*2.044],[1.117,.237,.814])
        if(lod===2)q.box(caution,[x,.91,z+a*2.414],[.793,.157,.078])
      }
    }
    if(!lod)continue
    q.box(seat,[start+.347,4.829,z],[1.243,1.056,4.257])
    q.box(signal,[start-.253,4.651,z],[.182,.143,2.981])
    // High-level ventilation cassette, isolated from road dust.
    const X0=20.894
    q.loft(seat,[[5.372,1.849,3.412,.538],[5.899,1.849,3.412,.538],
      [6.086,1.662,3.225,.429]],[X0,0,z],frame)
    const count=lod===2?15:5
    for(let i=0;i<count;i++){
      const u=X0+5.71*((i+.5)/count-.5)
      q.box(i%4?rail:m,[u,6.088,z],[2.797/count,.119,2.769])
    }
    q.box(slot,[20.167,2.619,z+s*2.068],[9.422,2.843,.121])
    for(let i=-2;i<=2;i++){
      const x=20.321+i*1.798
      q.box(i===1?m:approach,[x,2.489,z+s*2.169],[1.644,2.557,.134])
      if(lod===2)for(const a of pair){
        q.box(rail,[x+.603*a,2.397,z+s*2.224],[.07,1.933,.082])
        q.box(belt,[x+.598*a,1.673,z+s*2.261],[.184,.199,.071])
      }
    }
  }
}
