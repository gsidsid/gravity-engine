import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { station, type Station } from '../fitout/ballastKit'
import { type Yard, iron, nickel, seal, steel, sides } from './yard'

const cap=metal.satin(0x96a090),brass=metal.satin(0x9f7951)
const ceramic=metal.enamel(0xb7c7c9),lead=metal.enamel(0x425552)
const cord=metal.cord(0x4e4540),jaw=metal.turned(0x988673)
const ochre=metal.enamel(0xb97e3b),ash=metal.grit(0x745643)

// Closed folded section across the aperture. Profiles run from the
// bottom rear through the front lip to the top rear, in wall space.
function sheet(a:Station,m:Coating,x:number,w:number,shape:[number,number][]){
  a.fold(m,x,w,shape,true)
  const [y,q]=shape[0],[h]=shape[shape.length-1]
  const l=x-w*.5,r=x+w*.5
  a.t.face([a.point(l,y,q),a.point(l,h,q),a.point(r,h,q),a.point(r,y,q)],m,[0,0,-1])
}

// Two banks of steep drainable blades with a removable lower course
// over the sump. The long run has its own expansion break. Raised
// standing seams carry water across the nose to the bronze leader.
function louvre(a:Station,b:Yard,l:number,r:number){
  const {block,point,nut,t}=a
  const end=r-.823,m=l+1.866,head=l+.181,w=end-head,x=(end+head)*.5
  for(const p of [head,m,end])block(b.frame,p,.153,5.519,8.228,-1.1715,-.378)
  const bore=r-.352
  block(lead,(l+r)*.5,r-l-.185,5.512,5.806,-.983,-.249)
  t.pipe(brass,point(bore,5.691,-.606),point(bore,8.195,-.606),.154,b.fine?16:8)
  const blade=(lo:number,hi:number,y:number,m:Coating)=>{
    const u=(lo+hi)*.5,w=hi-lo-.024
    sheet(a,m,u,w,[[y+.089,-1.076],[y-.128,-.358],[y-.128,-.298],[y-.043,-.298],[y+.215,-1.076]])
    if(b.fine)block(iron,u,w-.227,y-.092,y-.041,-.316,-.269)
  }
  for(let i=0;i<4;i++){
    blade(head,m,6.037+.564*i,i===0?b.paint:cap)
    if(i!==0)blade(m,end,6.068+.564*i,i===3?b.paint:steel)
  }
  // The two banks of blades share one steel receiver. Only
  // the discharge side has an open cleaning port and a bolted strainer.
  sheet(a,b.paint,bore,.656,[[7.736,-.904],[7.736,-.393],[8.022,-.186],[8.182,-.186],[8.182,-.904]])
  block(iron,bore,.514,5.718,6.162,-.937,-.322)
  if(!b.fine)return
  block(cap,x,w-.112,5.738,5.83,-.288,-.212)
  block(seal,bore,.411,5.821,6.093,-.357,-.286)
  for(const u of sides)nut(brass,bore+u*.131,5.943,-.286,.045,.026)
  for(const y of [6.371,7.528]){
    t.pipe(iron,point(bore,y-.058,-.606),point(bore,y+.058,-.606),.184,12)
    block(steel,end+.223,.394,y-.045,y+.045,-.682,-.436)
    nut(nickel,end+.146,y,-.436,.039)
  }
  for(const u of [head,m,end]){
    block(lead,u,.077,5.77,8.164,-.415,-.252)
    for(const y of [5.969,7.919])nut(nickel,u,y,-.252,.025)
  }
  block(iron,x,w-.025,5.972,6.089,-1.262,-1.129)
}

// Snow interception is upstream of the heater. A deep intake on
// the left keeps wind-driven ice out of the two staged return slots.
// The jamb on the right houses the melt trace and its covered elbow.
function separator(a:Station,b:Yard,l:number,r:number){
  const {block,point,t,nut}=a
  const post=l+1.887,x=(post+r)*.5-.13,w=r-post-.26
  block(b.frame,l+.954,1.772,5.462,8.236,-1.122,-.495)
  block(iron,post,.143,5.492,8.219,-1.226,-.31)
  block(b.frame,r-.16,.255,5.538,8.198,-1.141,-.39)
  sheet(a,ceramic,l+.912,1.549,[[6.182,-.624],[6.182,-.351],[6.287,-.246],[7.931,-.246],[8.171,-.486],[8.171,-.624]])
  block(seal,l+.94,1.138,6.817,7.843,-.32,-.216)
  for(let j=0;j<4;j++){
    const y=6.956+.211*j
    block(steel,l+.941,1.051,y-.057,y+.035,-.259,-.157)
  }
  block(iron,l+.899,1.435,5.638,6.055,-.579,-.294)
  // The two lips overlap in plan, with independently removable
  // cover plates. A taller lower gap keeps the pan accessible.
  for(const [y,d] of [[6.407,-.261],[7.396,-.417]]){
    sheet(a,b.skin,x,w+.043,[[y-.062,-1.164],[y-.062,d-.11],[y+.049,d],[y+.277,d],[y+.418,d-.141],[y+.418,-1.164]])
    block(b.frame,x,w-.165,y-.096,y+.086,d-.276,d-.064)
    if(!b.fine)continue
    for(const s of sides){
      const j=x+s*(w*.5-.292)
      block(steel,j,.116,y+.021,y+.359,d-.121,d+.027)
      nut(nickel,j,y+.193,d+.027,.034)
    }
    block(iron,x,w-.866,y-.083,y+.012,d-.073,d-.042)
  }
  block(steel,x,w+.167,5.527,5.739,-1.215,-.211)
  if(!b.fine)return
  for(const u of [l+.375,l+1.443]){
    block(b.frame,u,.156,5.701,5.964,-.347,-.243)
    nut(cap,u,5.886,-.243,.041)
  }
  block(iron,l+.902,1.387,6.479,6.511,-.261,-.22)
  block(b.paint,l+.487,.46,6.577,6.694,-.268,-.193)
  block(steel,r-.161,.174,5.684,7.883,-.427,-.312)
  t.pipe(nickel,point(r-.137,5.681,-.298),point(r-.137,7.986,-.298),.044,9)
  block(b.frame,r-.155,.197,7.822,8.164,-.469,-.156)
  for(const y of [5.737,7.181])block(iron,r-.154,.154,y-.052,y+.052,-.354,-.216)
}

// Copper has a maintenance cradle instead of a closed screen. The
// parked trolley runs on the bottom flange. Its sheave is captive in
// a narrow stirrup above the lifting pins, clear of the loading floor.
function traveller(a:Station,b:Yard,l:number,r:number){
  const {block,point,nut,t}=a
  const x=(l+r)*.5,w=r-l,q=r-2.039
  block(iron,x,w-.034,7.594,7.738,-1.013,-.331)
  block(b.frame,x,w-.206,7.67,8.236,-.797,-.581)
  block(steel,x,w-.082,8.083,8.196,-.921,-.426)
  // The plated web seats under the original overhead rail. Two
  // bearing shoes ride astride the front lip, over the cable drum.
  for(const s of sides){
    const u=q+s*.538
    block(iron,u,.256,7.284,7.97,-.91,-.23)
    t.pipe(steel,point(u,7.787,-.282),point(u,7.787,-.178),.137,b.fine?12:7)
    if(b.fine)nut(lead,u,7.787,-.178,.064,.032)
  }
  block(b.paint,q,1.577,7.186,7.483,-1.036,-.204)
  t.pipe(iron,point(q,7.114,-.886),point(q,7.114,-.322),.266,b.fine?14:8)
  for(const s of sides){
    const u=q+s*.223
    t.pipe(cord,point(u,6.249,-.572),point(u,7.071,-.572),.028,b.fine?7:5)
    block(iron,u,.116,5.919,6.288,-.801,-.334)
  }
  t.pipe(jaw,point(q,6.248,-.824),point(q,6.248,-.36),.216,b.fine?14:8)
  block(ochre,q,.711,5.897,6.11,-.829,-.273)
  block(iron,q,.347,5.714,5.938,-.731,-.403)
  const motor=l+.917
  block(ash,motor,1.338,5.524,7.639,-1.068,-.513)
  block(seal,motor,1.121,6.489,7.462,-.623,-.442)
  for(let i=0;i<4;i++){
    const y=6.623+i*.212
    block(steel,motor,.994,y-.057,y+.074,-.476,-.309)
  }
  if(!b.fine)return
  block(b.frame,motor+.05,1.012,5.749,6.303,-.581,-.332)
  block(iron,motor-.054,.452,5.852,6.004,-.368,-.25)
  block(iron,q+.953,.481,7.084,7.381,-.949,-.367)
  block(ochre,q+.988,.274,7.159,7.305,-.384,-.328)
  for(const s of sides){
    const u=q+s*.61
    nut(jaw,u,7.316,-.204,.054,.041)
    nut(nickel,q+s*.218,6.009,-.273,.048,.031)
  }
  for(const [y,d] of [[6.248,-.36],[7.115,-.322]]){
    t.pipe(steel,point(q,y,d-.021),point(q,y,d+.059),.117,11)
    nut(iron,q,y,d+.059,.066,.042)
  }
  for(const u of [l+.241,l+1.601,r-.681,r-.196])block(b.paint,u,.081,7.705,8.114,-.826,-.393)
  t.pipe(steel,point(q-.256,5.798,-.537),point(q+.256,5.798,-.537),.058,8)
}

export function primaryWeather(b:Yard,l:number,r:number){
  const a=station(b.t,[0,0,b.v],Z)
  if(b.ice)separator(a,b,l,r)
  else if(b.dry)traveller(a,b,l,r)
  else louvre(a,b,l,r)
}

// Leave the inspection lamp, central opening and both upright lights
// unshrouded. All work sits on the roof beam or existing bump rail.
export function rainFrame(b:Yard){
  const a=station(b.t,[0,0,b.v],Z)
  const {point,nut,block,t}=a
  if(b.dry){
    // The paired shoe flanges continue over the clear span. Their
    // joint is sleeved above the jamb, without a second trolley.
    block(ash,-.093,6.456,8.177,8.469,-.661,-.392)
    block(iron,-.071,6.527,8.121,8.226,-.82,-.206)
    block(b.frame,-.086,6.702,8.384,8.508,-.733,-.193)
    block(iron,-.066,6.203,5.304,5.449,-.763,-.306)
    if(!b.fine)return
    for(const x of [-2.879,-2.603,1.556,1.829]){
      block(steel,x,.094,8.207,8.406,-.481,-.227)
      nut(iron,x,8.301,-.227,.031)
    }
    for(const x of [-2.733,.982,2.348])a.nosing(jaw,x,5.392,.916,-.362,-.211,x>0?1:0)
    return
  }
  if(b.ice){
    sheet(a,b.skin,-.079,6.521,[[8.113,-.912],[8.113,-.339],[8.241,-.211],[8.528,-.211],[8.528,-.912]])
    for(const s of sides){
      const x=-.061+s*1.556
      block(iron,x,2.934,8.088,8.142,-.724,-.357)
      if(b.fine){
        block(steel,x,2.857,8.318,8.376,-.263,-.182)
        block(b.frame,x-s*1.237,.268,8.124,8.423,-.379,-.144)
      }
    }
    block(b.frame,-.052,6.352,5.32,5.562,-1.023,-.257)
    if(!b.fine)return
    block(steel,-.038,6.141,5.514,5.589,-1.115,-.194)
    for(const x of [-3.098,3.041])block(ceramic,x,.149,5.413,5.971,-.855,-.219)
    return
  }
  // Exposed bronze leader at one end. Connect the rain receiver
  // above the passage directly to the stainless half-closed drain.
  const u=-3.109
  sheet(a,lead,-.106,6.695,[[8.116,-.758],[8.116,-.413],[8.294,-.235],[8.475,-.235],[8.475,-.758]])
  block(steel,-.118,6.753,8.432,8.53,-.602,-.167)
  t.pipe(brass,point(u,5.431,-.554),point(u,8.181,-.554),.108,b.fine?14:8)
  block(iron,-.11,6.367,5.341,5.526,-.867,-.283)
  if(!b.fine)return
  for(const y of [5.787,7.643]){
    block(steel,u-.091,.272,y-.068,y+.068,-.747,-.455)
    t.pipe(lead,point(u,y-.036,-.554),point(u,y+.036,-.554),.121,10)
  }
  block(nickel,-.091,6.172,5.452,5.554,-.55,-.218)
  for(const x of [-2.853,.113,3.069]){
    block(iron,x,.166,8.133,8.462,-.532,-.201)
    nut(cap,x,8.335,-.201,.038)
  }
}
