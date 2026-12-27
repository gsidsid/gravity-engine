import { type V, type Coating, type Axes, X, Y, Z, add, mul, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward, coal, steel } from './craft.ts'
import { aged, blueing, bolt, brass, buff, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, power, runoff, scale, tar } from './salvage.ts'
import { cubic, strand } from './tailor.ts'
import { line } from './weave.ts'
import { jack } from './radio.ts'

const green=metal.enamel(0x354c46), copper=metal.cord(0x7e3826), walnut=metal.grit(0x573b29)
const blue=metal.enamel(0x2c4b5d), snow=metal.ceramic(0x9da8a8), orange=metal.amber(0xbe5c2a)
const clay=metal.enamel(0x854228), braid=metal.cord(0x4e433a), dark=metal.satin(0x4d4a43)
const transverse:Axes=[X,Y,Z]

// The final cable layer is one continuous helix with an exposed tail.
// The lower courses sit behind it and carry through the flanges to a hub.
function spool(b:Bench,c:V,axes:Axes,r:number,length:number,paint:Coating,wire:Coating,turns:number){
  const {g,n,fine}=b
  const [axis,front,side]=axes,half=length*.5
  const p=(u:number,a:number,q:number)=>add(c,add(mul(axis,u),add(mul(front,q*Math.cos(a)),mul(side,q*Math.sin(a)))))
  const step=length/(turns+1),radius=r-step*.361
  g.band(aged(wire,.763),c,-half,half,radius,0,.021,n*2,axes)
  const end=(t:number)=>p((t-.5)*(length-step),tau*turns*t,r)
  strand(b,wire,line(turns*(fine?28:14),end),.486*step,fine?7:5)
  g.band(blueing,c,-half-.033,half+.033,.054,0,.009,n,axes)
  for(const s of sides){
    const u=s*(half+.011),f=add(c,mul(axis,u))
    g.band(paint,f,-.013,.013,r+.036,r-.002,.005,n*2,axes)
    g.band(nickel,f,.012*s-.003,.012*s+.003,r+.028,r+.017,.001,n*2,axes)
    for(let j=0;j<6;j++){
      const a=(j+.27)*tau/6
      g.beam(aged(paint,.914),p(u,a,.029),p(u,a+.134,r+.008),.022,.023,fine?.004:0)
      if(fine)bolt(b,p(u+.013*s,a+.134,r+.008),.009,mul(axis,s))
    }
  }
  return end(1)
}

// Eccentric offset clears the hub. Sleeve spins freely on the outer pin.
function crank(b:Bench,c:V,axes:Axes,angle:number,reach:number,grip:Coating,length=1){
  const {g,n}=b
  const [axis,front,side]=axes
  const end=add(c,add(mul(front,Math.cos(angle)*reach),mul(side,Math.sin(angle)*reach)))
  g.band(pewter,c,-.029,.014,.039,0,.004,n,axes)
  g.beam(aged(iron,.756),add(c,mul(axis,.009)),add(end,mul(axis,.009)),.029,.018,.003)
  g.band(steel,c,.013,.021,.018,0,.003,8,axes)
  bolt(b,add(c,mul(axis,.021)),.017,axis)
  g.pipe(nickel,add(end,mul(axis,-.002)),add(end,mul(axis,.068*length)),.011,n)
  g.turn(grip,end,[[.016,.009],[.029*length,.017],[.037*length,.019],[.067*length,.016],[.073*length,.018],[.083*length,.017],[.085*length,0]],n,axes)
  bolt(b,add(end,mul(axis,.085*length)),.011,axis)
}

// Portable workshop winch. The axial plugs project from the fixed end.
// The other cheek is free of electrical fittings for the crank sweep.
function carriers(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[.001,.233,-.014]
  const end=spool(b,c,transverse,.134,.194,green,copper,9)
  for(const s of sides){
    const x=s*.138
    g.box(coal,[x,.012,-.001],[.046,.024,.366],.007)
    tube(aged(green,.787),[[x,.019,-.168],[x,.019,.166],[x,.239,.001],[x,.457,.028],[x,.457,-.093],[x,.225,-.093],[x,.04,-.168]],.013,.031)
    g.beam(aged(pewter,.72),[x,.025,-.131],[x,.231,.008],.023,.026,.004)
    g.pipe(blueing,[x-.023,.233,-.014],[x+.023,.233,-.014],.056,n)
    g.box(green,[x,.23,-.04],[.036,.081,.154],.011)
    g.box(aged(iron,.82),[x,.06,.133],[.042,.046,.056],.006)
    bolt(b,[x+.021*s,.06,.133],.014,[s,0,0])
    bolt(b,[x+.018*s,.231,-.097],.014,[s,0,0])
  }
  g.pipe(iron,[-.144,.451,.013],[.144,.451,.013],.015,n)
  g.turn(walnut,[0,.451,.013],[[-.101,.011],[-.098,.023],[-.077,.024],[-.062,.019],[.049,.021],[.083,.024],[.099,.021],[.103,.009]],n)
  for(const s of sides)g.band(brass,[0,.451,.013],.086*s-.005,.086*s+.005,.026,.018,.001,n)
  g.pipe(aged(iron,.697),[-.167,.233,-.014],[.169,.233,-.014],.019,n)
  crank(b,[-.167,.233,-.014],[[-1,0,0],Y,[0,0,-1]],-1.151,.114,walnut,.714)
  g.band(nickel,c,.149,.176,.068,0,.004,n*2)
  for(const s of sides)g.band(blueing,[.163,.233+s*.029,-.014],0,.023,.024,0,.002,8)
  const panel:V=[0,.066,.172]
  plate(b,panel,.323,.087,.059,green,.015)
  for(const s of sides)jack(b,[s*.101,.066,.199],.044,s<0?blueing:aged(orange,.82))
  label(b,[0,.073,.2015],.092,.037,'16A',linen,tar)
  g.box(blueing,[0,.043,.202],[.084,.013,.004])
  strand(b,copper,cubic(end,[.092,.368,.19],[.066,.172,.221],[.08,.089,.168],fine?20:9),.009,7)
  g.pipe(rubber,[.08,.089,.168],[.079,.131,.18],.014,n)
  scuffs(b,[-.121,.101,.2015],X,Z,.236,.004,31,pewter,11)
}
const rubber=metal.elastic(0x212525)

// A sealed low-temperature rewind unit. The entire face is a labyrinth
// cover with separate inner and outer gaskets. The hook parks the plug.
function closedReel(b:Bench){
  const {g,m,n,fine,tube}=b
  const c:V=[-.006,.249,-.046]
  g.box(coal,[0,.012,-.034],[.348,.024,.246],.008)
  g.loft(blue,[[.013,.139,.192,.029],[.074,.139,.213,.027],[.179,.111,.177,.031],[.249,.096,.162,.021]],[0,0,-.037],upright)
  g.turn(blueing,c,[[-.133,0],[-.133,.139],[-.117,.19],[-.081,.207],[.111,.207],[.133,.187],[.135,0]],n*2,forward)
  g.turn(snow,c,[[-.09,.204],[-.069,.219],[.046,.22],[.061,.21],[.063,.201]],n*2,forward)
  g.band(blue,c,.073,.104,.213,.199,.004,n*2,forward)
  g.turn(snow,c,[[.112,.191],[.129,.207],[.153,.206],[.165,.194],[.165,.151],[.148,.136],[.127,.126]],n*2,forward)
  g.band(rubber,c,.134,.147,.139,0,.003,n*2,forward)
  g.band(blue,c,.143,.157,.121,0,.006,n*2,forward)
  for(let j=0;j<10;j++){
    const a=tau*j/10
    const p:V=[c[0]+.181*Math.sin(a),c[1]+.181*Math.cos(a),c[2]+.162]
    g.band(pewter,p,-.003,.008,.015,0,.002,n,forward)
    bolt(b,[p[0],p[1],p[2]+.008],.014)
  }
  crank(b,[-.006,.249,.131],forward,-.893,.086,rubber)
  g.band(pewter,c,.149,.189,.045,0,.004,n,forward)
  for(const s of sides){
    g.box(blue,[s*.128,.411,-.053],[.049,.061,.094],.009)
    g.pipe(blueing,[s*.128,.426,-.116],[s*.128,.426,.011],.024,n)
    bolt(b,[s*.128,.426,.011],.019)
  }
  tube(steel,[[-.128,.429,-.051],[-.128,.526,-.051],[.128,.526,-.051],[.128,.429,-.051]],.014,.041)
  g.pipe(blue,[-.081,.526,-.051],[.081,.526,-.051],.022,n)
  // The loose tail returns to the boot through a short strain relief.
  const cable=cubic([-.176,.147,-.108],[-.266,.102,-.156],[-.18,.049,-.221],[-.033,.059,-.171],fine?18:9)
  strand(b,power,cable,.013,7)
  g.pipe(blueing,[-.078,.059,-.182],[.083,.059,-.169],.025,n)
  g.pipe(orange,[.043,.059,-.172],[.104,.059,-.167],.032,n)
  g.box(blueing,[.104,.069,-.157],[.071,.078,.068],.009)
  plate(b,[.002,.065,.111],.304,.081,.056,blue,.013)
  label(b,[-.057,.064,.139],.129,.043,'IP67',buff,tar,true)
  g.box(m.glass,[.077,.063,.138],[.086,.04,.011],.004)
  g.box(m.signal,[.077,.063,.144],[.051,.007,.003])
  if(fine){
    for(let i=0;i<9;i++)g.box(aged(blue,.753),[-.083+.021*i,.244,-.18],[.008,.124,.009],.002)
    runoff(b,[.11,.094,.139],Z,.039,.043,aged(blue,.522),31,6)
  }
}

function groundDrum(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[0,.21,-.021]
  const end=spool(b,c,upright,.139,.237,clay,braid,11)
  for(const s of sides){
    const x=s*.162
    g.box(tar,[x,.011,-.005],[.053,.022,.306],.008)
    tube(dark,[[x,.018,.132],[x,.021,-.145],[x,.414,-.145],[x,.438,.103],[x,.046,.103]],.013,.042)
    g.pipe(aged(walnut,.724),[x,.419,-.075],[x,.433,.047],.019,n)
    for(const z of [-.14,.106]){
      g.band(aged(brass,.767),[x,.03,z],-.011,.024,.018,.008,.002,n,upright)
      g.box(aged(oxide,.734),[x,.057,z],[.061,.04,.054],.006)
    }
  }
  g.box(blueing,[0,.049,-.023],[.34,.043,.294],.011)
  g.band(steel,c,-.152,-.119,.082,0,.004,n*2,upright)
  g.band(aged(dark,.812),c,.12,.178,.066,0,.007,n,upright)
  crank(b,[0,.383,-.021],upright,-.687,.114,walnut)
  // Bent fairlead feeds the final turn back to its brass field plug.
  strand(b,braid,cubic(end,[.181,.318,.136],[.119,.137,.223],[.011,.144,.201],fine?19:10),.01,7)
  g.pipe(rubber,[.034,.143,.2],[-.048,.143,.201],.021,n)
  g.pipe(aged(brass,.763),[-.029,.143,.2],[-.099,.143,.201],.028,n)
  g.box(aged(oxide,.751),[-.096,.143,.168],[.053,.069,.093],.006)
  g.box(aged(scale,.794),[0,.069,.142],[.351,.054,.061],.008)
  for(const s of sides){
    const x=s*.125
    g.pipe(dark,[x,.071,.15],[x,.273,.15],.011,n)
    g.band(aged(nickel,.758),[x,.201,.15],-.03,.042,.017,.008,.002,n,upright)
    g.box(aged(iron,.744),[x,.261,.154],[.036,.028,.051],.004)
    bolt(b,[x,.261,.1795],.015)
  }
  label(b,[.008,.069,.1725],.18,.031,'LINE 8',linen,tar,true)
  g.pipe(aged(brass,.807),[-.126,.255,.169],[.125,.255,.169],.008,n)
  scuffs(b,[-.148,.084,.1725],X,Z,.289,.003,49,pewter,11)
}

export function lineReel(b:Bench){
  if(b.theme==='alpine')carriers(b)
  else if(b.theme==='ice')closedReel(b)
  else groundDrum(b)
}
