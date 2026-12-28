import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, intake, jamb, screw, slab, up, weld } from '../../fabric/armour'
import { orient, returnWall } from '../reveal'
import { alloy, boot, hot, ivory, pipe, seal } from './tenderStock'
import { hands } from './airType'

// The fan cartridges interchange. Their outboard armour, the locations
// of the heat exchangers and the way the contractor carries the thrust
// into the cabin are specific to the airframe.
const phosphate=metal.satin(0x535853),tape=metal.ceramic(0xbabbad)
const warning=metal.amber(0xb87129),brass=metal.turned(0x94744d)
const washed=metal.enamel(0x3e5654),oxide=metal.enamel(0x6b4034)
const hotPlate=metal.turned(0x65635a),gauze=metal.grate(0x333c3e)

function fasteners(d:Yard,x:number,y:number,z:number,w:number,h:number,r=.054){
  if(!d.fine)return
  for(const i of hands)for(const j of hands)screw(d,x+i*w,y+j*h,z,r)
}

// Replaceable telemetry socket. The face of the connector is dark
// unless it is occupied. The key line points to the hinge of the cover.
function connector(d:Yard,x:number,y:number,z:number,r:number){
  const {t}=d
  t.pipe(ink,[x,y,z-.27*r],[x,y,z+.36*r],r,10)
  t.pipe(pipe,[x,y,z+.23*r],[x,y,z+.61*r],.836*r,12,.745*r)
  if(!d.fine)return
  t.pipe(boot,[x,y,z+.47*r],[x,y,z+.684*r],.616*r,12)
  d.box(warning,x,y+r*.723,z+.43*r,.206*r,.75*r,.54*r)
  for(const i of hands)for(const j of hands){
    const u=x+i*.226*r,v=y+j*.205*r
    t.pipe(brass,[u,v,z+.566*r],[u,v,z+.752*r],r*.094,6)
  }
}

// Eight straight replaceable segments around a spun circular guard.
// All profile dimensions are measured to the flats of the casting.
// Narrow grooves follow the bent steel, never a free-standing stripe.
const oct=Math.PI*.125
function shell(d:Yard,hub:V,m:Coating,section:[number,number][]){
  d.t.turn(m,hub,section.map(([h,r])=>[h,r/Math.cos(oct)]),8,up,oct,oct+Math.PI*2,true)
}
export function inlet(d:Yard,u:number,h:number,v:number,s:1|-1,q:1|-1){
  const hub:V=[u,h,v]
  const {t,mid,fine}=d
  const n=fine?56:mid?32:16
  // A short intake liner and a thermal-isolation belt are visible
  // beyond the armoured cheeks. The annulus stays open over the fan.
  t.turn(hotPlate,hub,[
    [3.204,3.338],[3.204,3.933],[3.531,4.26],[4.15,4.26],
    [4.56,4.08],[7.562,4.08],[7.562,3.833],[3.204,3.338],
  ],n,up)
  shell(d,hub,seal,[[3.429,3.801],[3.429,4.034],[3.93,4.535],[4.195,4.535],[4.374,4.098]])
  shell(d,hub,d.service,[
    [4.042,3.982],[4.21,4.426],[4.461,4.677],[6.816,4.677],
    [7.348,4.145],[7.348,3.962],[4.042,3.982],
  ])
  shell(d,hub,boot,[[6.405,4.615],[6.481,4.763],[6.673,4.763],[6.749,4.619]])
  shell(d,hub,alloy,[[7.094,4.029],[7.174,4.39],[7.45,4.39],[7.722,4.118],[7.722,3.894]])
  if(mid){
    t.turn(boot,hub,[[3.257,3.942],[3.383,4.092],[3.519,4.068]],n,up)
    shell(d,hub,phosphate,[[4.564,4.649],[4.621,4.711],[4.691,4.711],[4.736,4.666]])
    shell(d,hub,tape,[[6.865,4.595],[6.942,4.636],[7.084,4.494],[7.091,4.346]])
  }
  // Downstream cheek. Dual heat breakers, a key switch and the
  // high-current charge points can be reached from the landing mat.
  const end=orient(d,u,v,q,0)
  slab(end,[0,h+5.474,3.663,1.681,[.228,.166,.416,.234]],4.545,4.813,mid?boot:washed,.062)
  if(mid){
    const side=returnWall(d,u,v,s)
    slab(end,[0,h+5.478,3.405,1.458,.224],4.772,4.857,washed,.042)
    intake(end,.383,h+5.65,4.852,2.071,.784,5,alloy)
    end.box(phosphate,.463,h+5.094,4.865,1.911,.158,.056)
    end.box(tape,.299,h+5.091,4.895,.787,.069,.025)
    connector(end,-1.071,h+5.632,4.849,.297)
    fasteners(end,0,h+5.47,4.856,1.418,.614)
    slab(side,[0,h+5.533,3.709,1.708,.226],4.617,4.851,washed,.087,phosphate)
    for(const k of hands){
      side.box(seal,k*1.34,h+5.612,4.849,.521,1.063,.153,.066)
      side.box(tape,k*1.337,h+5.605,4.925,.269,.691,.058,.043)
      side.box(ink,k*1.337,h+5.586,4.965,.146,.237,.053,.022)
      if(fine)for(const j of hands)screw(side,k*1.347,h+5.606+j*.435,4.923,.054)
    }
  }
  // The diagonals do different work. Oil coolers face free air.
  // Inboard fairings carry the spring mounts of the wishbones.
  for(const i of hands)for(const k of hands){
    const side=orient(d,u,v,k*Math.SQRT1_2,i*Math.SQRT1_2)
    const out=i===s,open=k===q
    slab(side,[0,h+5.49,3.486,1.688,out?.223:.343],4.598,4.823,
        out?phosphate:d.spine,.075)
    const cap=out&&open?ivory:open?washed:seal
    slab(side,[0,h+5.547,3.28,1.338,.154],4.769,4.901,cap,.047)
    if(!mid)continue
    if(out){
      intake(side,-.126,h+5.627,4.897,2.274,.779,5,open?pipe:hotPlate)
      side.box(boot,1.299,h+5.573,4.914,.283,.697,.132,.037)
      side.box(open?warning:tape,1.308,h+5.561,4.983,.154,.283,.04)
      if(fine)for(let j=0;j<6;j++)side.box(j===0?hot:seal,-.964+.347*j,h+5.068,4.91,.291,.071,.037)
    }else{
      side.box(cast,0,h+5.626,4.908,2.405,.721,.144,.088)
      side.box(pipe,0,h+5.657,4.997,1.403,.317,.161,.058)
      connector(side,.828,h+5.549,4.974,.233)
    }
    fasteners(side,0,h+5.557,4.898,1.465,.516,.042)
    if(fine)for(const j of hands){
      const l=j*1.381
      side.box(ink,l,h+6.609,4.772,.279,.627,.132,.03)
      side.box(alloy,l,h+6.531,4.828,.208,.494,.084,.035)
      side.t.pipe(hotPlate,[l-.163,h+6.627,4.862],[l+.163,h+6.627,4.862],.066,8)
      side.box(pipe,l,h+4.279,4.538,.219,.759,.33,.035)
      screw(side,l,h+4.205,4.695,.075)
    }
  }
}

// A Frost engine is a heated pressure box. Each insulated side carries
// three capped heater strips, captive drain pipes and a removable tray.
// Keep the pickup lines on the outside of the isolation door.
export function deicer(d:Yard,u:number,h:number,v:number,s:1|-1,q:1|-1){
  const side=returnWall(d,u,v,s)
  const {box,t,mid,fine}=side
  for(const k of hands){
    const a=k*2.345,forward=k===-s*q
    slab(side,[a,h+5.723,2.528,1.167,.173],5.269,5.411,pipe,.065)
    slab(side,[a,h+5.749,2.344,.978,.139],5.368,5.481,forward?ivory:d.spine,.045)
    if(!mid)continue
    box(ink,a,h+5.759,5.496,1.443,.414,.128,.058)
    if(forward){
      for(const j of [-1,0,1])box(j===0?d.feature:alloy,a,h+5.759+.119*j,5.567,1.299,.059,.061)
    }else{
      box(tape,a,h+5.774,5.559,1.331,.208,.043)
      if(fine)for(let i=0;i<5;i++)box(seal,a-.428+.204*i,h+5.794,5.592,.112,.148,.038)
    }
    fasteners(side,a,h+5.743,5.479,.922,.366,.048)
    // The braided lines are clamped against the lower insulated duct.
    slab(side,[a,h+4.141,2.644,1.373,.211],4.737,4.923,seal,.058)
    jamb(side,[a,h+4.124,2.493,1.253,.165],4.882,.137,.106,phosphate)
    for(const j of hands){
      const l=a+j*.794
      t.pipe(pipe,[l,h+3.616,4.97],[l,h+4.783,4.97],.096,9)
      box(alloy,l,h+4.262,4.955,.334,.154,.311,.026)
      if(fine)t.pipe(brass,[l,h+4.494,4.97],[l,h+4.726,4.97],.129,10)
    }
    intake(side,a,h+4.218,4.924,1.164,.718,6,d.lip)
    box(warning,a,h+4.751,4.944,.662,.081,.068)
    if(fine){
      box(cast,k*3.132,h+7.125,5.321,.364,.815,.279,.032)
      box(boot,k*3.132,h+7.163,5.453,.184,.493,.091)
      screw(side,k*3.132,h+7.207,5.492,.05)
    }
  }
  slab(side,[0,h+4.223,1.677,1.416,.296],4.731,4.978,pipe,.116)
  if(mid){
    slab(side,[0,h+4.258,1.352,1.019,.173],4.952,5.062,d.spine,.063)
    connector(side,0,h+4.256,5.056,.323)
  }
}

// Exposed scavenge boxes and paired copper drains on the freighter.
// The pipes enter the case through stepped compression couplings. The
// space above the lines remains open between the mechanical supports.
export function scavenge(d:Yard,u:number,h:number,v:number,s:1|-1){
  const r=returnWall(d,u,v,s)
  const {box,t,mid,fine}=r
  slab(r,[0,h+6.687,5.667,.413,.074],3.005,4.641,oxide,.065)
  box(gauze,0,h+6.591,4.656,4.912,.124,.105)
  if(!mid)return
  for(const j of hands){
    const a=j*2.349
    slab(r,[a,h+5.479,1.322,2.546,.232],3.297,4.103,seal,.091)
    const cold=a*s<0
    t.pipe(cold?pipe:brass,[a,h+4.166,4.147],[a,h+6.872,4.147],.218,12)
    for(const k of hands){
      t.pipe(cast,[a,h+5.539+k*1.019,4.147],[a,h+5.539+k*1.019+.227,4.147],.285,10)
      box(alloy,a,h+5.547+k*.664,4.081,.783,.163,.554,.039)
      if(fine)for(const i of hands)screw(r,a+i*.286,h+5.547+k*.664,4.356,.058)
    }
    box(oxide,a,h+4.276,4.193,.922,.368,.572,.064)
    box(warning,a,h+4.354,4.476,.458,.088,.058)
    if(!fine)continue
    // A small transparent return line and a sheathed temperature lead.
    const b=a-j*.49
    t.pipe(boot,[b,h+4.306,4.102],[b,h+6.543,4.102],.068,8)
    for(const f of [4.67,5.219,5.902,6.421])
      box(phosphate,b,h+f,4.062,.21,.091,.316,.019)
    connector(r,j*.771,h+6.421,4.686,.208)
    for(let i=0;i<4;i++)box(tape,a-.249+i*.159,h+6.702,4.644,.082,.143,.039)
  }
}
