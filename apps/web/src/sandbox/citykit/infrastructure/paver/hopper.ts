import { type V, type Axes, Z, add, along, mul, sub, unit, cross } from '../../../vessel/geometry.ts'
import { type Stock, front, gasket, line, oil, signs, steel } from '../stock.ts'
import {
  bearing, bezel, bolt, brake, braid, bronzePatina, carbide, chevrons, clip, cubic,
  faded, ferrule, grease, grime, iron, number, opaline, oxide, pinhead, scuff, side,
  slip, spot, stamp, table, tag, tar, tone, zinc,
} from '../precision.ts'

/** Wear lands are parallel to drag direction. Old and newly dressed sections
 * differ in width, depth and burnishing rather than random surface noise. */
function abrasion(a:Stock,p:V,b:Axes,w:number,h:number,seed:number) {
  for (let i=0;i<11;i++) {
    const r=Math.sin(i*45.143+seed), y=(i-5)*h/12
    const l=w*(.309+.077*Math.sin(seed*1.7+i*14)),dx=w*r*.108
    const k=h*(.0058+.0097*Math.abs(r))
    const finish=tone(tar,i%4?scuff:oxide,.237+.127*r)
    stamp(a,finish,spot(p,b,dx,y,.0014),b,[
      [-l,-.11*k],[-.56*l,-.66*k],[l,.167*k],[l*.561,k],
    ],.0021,0)
  }
}

function receivingWing(a:Stock,s:number) {
  const {g,m,frost,dust}=a
  const v=unit([s*.948,.77,0]), u=mul(Z,s)
  const n=cross(u,v), b:Axes=[n,u,v], back:Axes=[mul(n,-1),mul(u,-1),v]
  const center: V=[s*1.062,1.016,1.613]
  const at=(z:number,y:number,d:number)=>spot(center,b,s*z,y,d)
  stamp(a,m.panel,center,b,clip(2.361,1.217,[.084,.103,.137,.046]),.082,.016,scuff,m.frame)
  // One rail carries the curled, replaceable lip. A dark opening between
  // wear plates and the lips exposes the folded outer section at either end.
  g.beam(m.inlay,at(-1.147,.563,-.031),at(1.141,.563,-.031),.131,.123,.029)
  g.beam(slip,at(-1.085,.632,.008),at(1.062,.632,.008),.037,.082,.011)
  if(!a.fine){
    for(const z of [-.733,0,.731])g.beam(m.frame,at(z,-.511,-.12),at(z,.565,-.109),.139,.128)
    g.pipe(carbide,[s*.689,.552,.441],[s*.689,.552,2.765],.096,8)
    g.pipe(m.inlay,[s*.705,.463,1.762],at(.133,.193,-.066),.084,8)
    return
  }
  for (let j=0;j<3;j++) {
    const z=-.733+j*.732
    const material=tone(m.panel,j===2?grime:scuff,.117+.136*j)
    stamp(a,material,at(z,.051,.017),b,clip(.711,.933,.043),.045,.008,zinc)
    stamp(a,tone(tar,scuff,.302+.097*j),at(z,-.393,.031),b,clip(.697,.219,.028),.024,.004)
    abrasion(a,at(z,-.393,.031),b,.728,.173,4*j+s)
    // Drag scars from the last pour run down toward the chain flights.
    for(let k=0;k<7;k++) {
      const t=Math.sin(j*9+k*11.42+s)
      const base=at(z+(k-3)*.078,.051,.0182)
      const l=.117+.108*Math.abs(t)
      stamp(a,tone(material,k%3?scuff:oxide,.186+.167*Math.abs(t)),base,b,[
        [-.003,-l],[.002,-l],[.027*t+.006,l],[.027*t-.004,l],
      ],.0024,0)
    }
    for(const k of signs)for(const y of [-.193,.43])pinhead(a,at(z+k*.317,y,.017),b,.017,iron)
    for(const k of signs)bolt(a,at(z+k*.256,-.392,.031),b,.022,carbide)
    // Tapered ribs on the outside are deep at the trunnion, paper-thin at
    // the folded edge. A foot plate ties the web into the box-section hinge.
    const root=at(z,-.511,-.12), tip=at(z,.565,-.109)
    g.loft(m.frame,[[-.07,.153,.067,.016,0,-.066],[.961,.044,.056,.012],[1.08,.039,.078,.016]],
      root,[unit(sub(tip,root)),mul(n,-1),mul(u,-1)])
    stamp(a,scuff,at(z,-.291,-.102),back,clip(.177,.422,.041),.039,.009)
    for(const k of signs)bolt(a,at(z+k*.064,-.152,-.102),back,.013)
  }
  const mouth=at(1.176,0,-.028)
  const facing:Axes=[Z,mul(v,s),mul(n,s)]
  stamp(a,m.frame,mouth,facing,clip(1.073,.123,.034),.116,.012)
  stamp(a,m.trim,add(mouth,[0,0,.019]),facing,clip(1.002,.101,.023),.03,.005)
  chevrons(a,add(mouth,[0,0,.027]),facing,.773,.069,7,m.accent)
  for(const j of signs)bolt(a,spot(mouth,facing,j*.441,0,.019),front,.026)
  // Hinged wing and a slewing hydraulic jack, with both end pivots on
  // clevis plates and a flexible hose routed clear of the feed rollers.
  g.pipe(carbide,[s*.689,.552,.441],[s*.689,.552,2.765],.091,14)
  for(const z of [.652,1.488,2.443])
    g.band(iron,[.689*s,.552,z],-.103,.103,.123,.079,.009,14,front)
  const foot:V=[s*.705,.463,1.762], head=at(.133,.193,-.171)
  const barrel=along(foot,head),travel=Math.hypot(...sub(head,foot))
  g.turn(m.inlay,foot,[[0,0],[0,.092],[.097,.105],[travel*.551,.105],[travel*.643,.085],[travel*.643,0]],14,barrel)
  g.pipe(slip,spot(foot,barrel,0,0,travel*.617),head,.055,12)
  g.band(zinc,foot,travel*.537,travel*.63,.112,.044,.006,14,barrel)
  for(const p of [foot,head]){
    g.band(iron,p,-.112,.142,.094,0,.012,16,front)
    bearing(a,add(p,[0,0,.139]),front,.077,steel)
  }
  g.beam(m.trim,at(.123,.183,-.062),head,.146,.137,.021)
  braid(a,cubic([s*.71,.503,1.436],[s*1.026,.312,1.427],[s*1.159,.522,1.688],
    spot(foot,barrel,.091,0,.293)),.023)
  ferrule(a,spot(foot,barrel,.115,0,.293),barrel[1],.028)
  if(frost) {
    // The heating loop sits behind the wear plates and drains outboard.
    line(a,bronzePatina,[at(-1.011,.162,-.07),at(-1.011,.162,-.219),
      at(.967,.162,-.219),at(.967,.407,-.219),at(-.868,.407,-.219),at(-.868,.407,-.069)],.037,.099)
    for(const z of [-.744,0,.744])g.beam(m.trim,at(z,.416,-.243),at(z,.113,-.222),.091,.072)
  } else if (dust) {
    g.beam(gasket,at(-1.076,.576,.071),at(1.072,.576,.071),.107,.078)
    for(let j=0;j<7;j++)g.pipe(m.trim,at(-.952+.301*j,.562,.056),at(-.931+.301*j,.453,.093),.016,8,.021)
  } else {
    g.pipe(m.trim,at(-1.057,.48,-.09),at(1.083,.48,-.09),.031,10)
    for (const z of [-.831,.189,.802])g.box(m.frame,at(z,.478,-.09),[.079,.116,.094],.014)
  }
}

function dragChain(a:Stock,s:number) {
  const {g,m,frost}=a
  const x=s*.324
  g.box(grease,[x,.525,1.616],[.622,.19,2.319],.018)
  g.box(tone(tar,grime,.557),[x,.614,1.625],[.581,.047,2.092],.013)
  for (const b of signs){
    const u=x+b*.219
    g.box(iron,[u,.639,1.64],[.073,.047,2.354],.01)
    g.box(tone(scuff,iron,.496),[u,.602,2.741],[.082,.147,.21],.013)
  }
  for (let j=0;j<14;j++) {
    const z=.574+j*.151
    const material=j%5===0?carbide:grime
    g.loft(material,[[-.284,.034,.054,.009],[.284,.034,.054,.009]],[x,.651,z])
    g.box(frost?slip:scuff,[x,.676,z-.019],[.562,.041,.039])
    for (const b of signs) {
      const p: V=[x+b*.219,.693,z-.011]
      g.box(iron,p,[.065,.029,.118],.007)
      pinhead(a,add(p,[0,.014,0]),table,.017,m.trim)
    }
  }
  g.band(iron,[x,.539,2.759],-.317,.317,.138,0,.013,22)
  g.band(scuff,[x,.539,2.759],-.213,.213,.146,.119,.007,20)
  for (const b of signs)g.band(steel,[x+b*.254,.539,2.759],-.021,.021,.149,.107,0,20)
}

/** Twin feed flights take mix below the bulkhead. The oversized tail casting
 * carries guide drums and recessed low lights for the reversing truck. */
export function hopper(a:Stock) {
  const {g,m}=a
  for(const s of signs) {
    receivingWing(a,s)
    if(!a.fine){
      const x=s*.324
      g.box(m.tread,[x,.534,1.616],[.622,.198,2.319])
      for(let j=0;j<8;j++)g.box(scuff,[x,.646,.593+j*.278],[.567,.087,.106])
      g.band(iron,[x,.539,2.759],-.317,.317,.145,0,0,10)
      g.box(m.inlay,[s*.713,.567,2.764],[.277,.327,.349])
      g.pipe(gasket,[s*.813,.434,2.799],[s*1.216,.434,2.799],.138,8)
      g.box(iron,[s*.989,.445,2.634],[.531,.186,.193])
      continue
    }
    dragChain(a,s)
    const p:V=[s*.713,.576,2.764]
    g.loft(m.frame,[[-.151,.164,.136,.046],[.052,.173,.128,.048],[.168,.136,.111,.051]],p,[Z,[0,1,0],[-1,0,0]])
    bearing(a,[s*.837,.534,2.753],side(s),.106,scuff)
    bezel(a,[s*.713,.579,2.951],front,.169,.124,.033,.044,.018,iron,brake)
    const wear:V=[s*.989,.445,2.634]
    g.box(oil,wear,[.531,.186,.193],.047)
    g.pipe(gasket,[s*.813,.434,2.799],[s*1.216,.434,2.799],.138,18)
    g.pipe(slip,[s*.787,.434,2.799],[s*1.254,.434,2.799],.056,10)
    for (const j of signs)g.band(zinc,[s*(1.008+j*.172),.434,2.799],-.029,.029,.149,.119,.009,16)
    g.beam(m.inlay,[s*.739,.547,2.569],[s*1.141,.451,2.643],.108,.104)
  }
  g.box(iron,[0,.631,1.655],[.059,.171,2.327],.011)
  g.box(scuff,[0,.713,1.664],[.041,.034,2.217],.007)
  // Intake opening under a replaceable lintel and pressure sensor heads.
  stamp(a,m.inlay,[0,1.173,.545],front,clip(2.765,.707,[.514,.514,.086,.086]),.221,.027)
  stamp(a,tone(m.panel,oxide,.19),[0,1.344,.572],front,clip(2.496,.323,.071),.048,.012)
  stamp(a,grease,[0,.873,.587],front,clip(1.208,.547,.073),.119,.025)
  if(!a.fine)return
  for(let j=0;j<9;j++)g.box(tone(gasket,grime,(j%4)*.09),[-.512+j*.128,.994,.605],[.119,.303,.043],.008)
  g.box(zinc,[0,1.151,.623],[1.203,.064,.072],.011)
  for(const s of signs) {
    const x=s*.879
    bezel(a,[x,1.35,.615],front,.334,.16,.048,.079,.028,iron,m.glass)
    for(let j=-1;j<=1;j++)
      g.pipe(opaline,[x+.08*j,1.35,.586],[x+.08*j,1.35,.623],.029,12)
    for (let j=-1;j<=1;j++)bolt(a,[s*.124+j*.039,1.15,.658],front,.014)
    tag(a,[s*.462,1.353,.573],front,.264,'warning')
    g.pipe(steel,[s*1.121,1.428,.483],[s*1.334,1.441,.683],.042,12)
  }
  stamp(a,faded,[0,1.342,.587],front,clip(.438,.222,.038),.033,.009)
  number(a,'A31',[0,1.341,.587],front,.123,oil)
}
