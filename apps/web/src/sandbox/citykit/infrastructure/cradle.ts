/** Electric work cradle, locked in the raised position. Crown and sole pins
 * share a 1.828 m rail gauge. Each link occupies one scissor plane. */
import {
  type V, type Axes, X, Y, add, sub, mul, along, cross, unit,
} from '../../vessel/geometry.ts'
import { winterLift, dryLift } from './guards.ts'
import { type Stock, front, line, signs, gasket, oil, rubber, steel, upright } from './stock.ts'
import {
  aft, bearing, bezel, bolt, braid, brake, chevrons, clip,
  cubic, ferrule, flange, hinge, indicator, iron, number, opaline, pinhead,
  scuff, side, slip, spot, stamp, table, tag, tar, tone, vents, zinc,
} from './precision.ts'

function drive(a:Stock,s:number,k:number) {
  const {g,m,dust,frost}=a, p:V=[s*.58,.231,k*.964], b=side(s)
  const at=(x:number,y:number,d:number)=>spot(p,b,x,y,d)
  g.pipe(oil,at(0,0,-.317),at(0,0,.072),.089,14)
  g.turn(tar,p,[[-.117,.126],[-.117,.179],[-.081,.212],[.073,.212],
    [.113,.191],[.119,.137],[.101,.124],[-.117,.126]],24,b)
  // Narrow, continuous rib between the tread channels carries the centre contact.
  g.band(dust?iron:gasket,p,-.005,.005,.231,.206,.001,24,b)
  for(let i=0;i<24;i++) {
    const angle=2*Math.PI*i/24
    const radius: V=[0,Math.sin(angle),Math.cos(angle)]
    const edge=add(p,mul(radius,.231))
    const tangent=cross(radius,X)
    const tread: Axes=[radius,X,tangent]
    // A chevron on each side of the uncoupled centre rib expels water,
    // or carries the shape of an open grit shoe on the desert truck.
    for(const j of signs) {
      const x=.046*j
      stamp(a,dust?iron:gasket,spot(edge,tread,x,0),tread,
        [[-.039,-.019-.006*j],[.039,-.019+.006*j],[.039,.019+.006*j],[-.039,.019-.006*j]],.031,.002)
    }
    if(frost&&i%2===0)g.pipe(scuff,add(p,mul(radius,.211)),add(p,mul(radius,.23)),.007,6)
  }
  g.band(m.panel,p,-.119,.121,.154,0,.011,20,b)
  flange(a,at(0,0,.119),b,.131,zinc,6)
  bearing(a,at(0,0,.121),b,.074,m.inlay,14)
  g.box(m.frame,at(0,.146,-.117),[.121,.312,.19],.019)
  g.pipe(zinc,at(0,.214,-.093),at(0,.314,-.093),.119,14)
  g.box(m.inlay,at(0,.277,0),[.221,.067,.533],.019)
  for(const j of signs)g.box(m.trim,at(.221*j,.251,.064),[.098,.081,.062],.01)
}

function chassis(a:Stock) {
  const {g,m,frost,dust}=a
  stamp(a,iron,[0,.498,0],table,clip(1.017,2.452,.19),.352,.032)
  stamp(a,m.panel,[0,.604,0],table,clip(1.326,2.578,.13),.122,.022)
  for(const s of signs){
    for(const b of signs)drive(a,s,b)
    const p:V=[.626*s,.312,0],b=side(s)
    stamp(a,m.frame,p,b,clip(1.346,.381,.067),.188,.017)
    stamp(a,m.panel,spot(p,b,0,.013,.017),b,clip(1.282,.301,.041),.036,.011)
    if(s===1) {
      vents(a,spot(p,b,-.314,.009,.033),b,.428,.179,5,m.trim)
      tag(a,spot(p,b,.413,.011,.018),b,.281,'isolation')
      number(a,'B1',spot(p,b,.091,.006,.017),b,.109)
    } else {
      stamp(a,gasket,spot(p,b,.011,.013,.029),b,clip(.88,.212,.053),.022,.008)
      chevrons(a,spot(p,b,.018,.013,.032),b,.652,.108,8,m.accent)
      for(const j of signs)hinge(a,spot(p,b,.502*j,0,.022),b,.171)
    }
    for(const t of signs) for(const u of signs)
      bolt(a,spot(p,b,t*.59,.079*u,.016),b,.019)
    const end:V=[0,.324,1.287*s], dir=s>0?front:aft
    stamp(a,m.inlay,end,dir,clip(.919,.344,.069),.218,.02)
    if(s===1) {
      bezel(a,spot(end,dir,0,.028,.018),dir,.389,.211,.034,.037,.021,m.trim,m.glass)
      number(a,'A21',spot(end,dir,-.024,.03,.00834),dir,.101)
      for(const t of signs) {
        const p=spot(end,dir,.312*t,.031,.015)
        bearing(a,p,dir,.087,scuff)
        g.pipe(t<0?brake:opaline,p,spot(p,dir,0,0,.038),.036,12)
      }
    } else {
      vents(a,spot(end,dir,0,.026,.017),dir,.633,.159,4,zinc)
    }
    const railPoint:V=[s*.398,.632,0]
    g.box(gasket,railPoint,[.2827,.062,2.324],.009)
    for(const j of signs) {
      g.box(zinc,add(railPoint,[j*.137,.034,0]),[.041,.111,2.349],.008)
      const block:V=[s*.398,.665,.914*j]
      g.box(m.frame,block,[.303,.153,.298],.031)
      g.pipe(slip,[s*.398,.662,j*.841],[s*.398,.662,j*1.171],.041,8)
    }
  }
  // The forward electronics are reached from outside the shear envelope.
  const c:V=[0,.611,1.066]
  stamp(a,frost?m.panel:m.inlay,c,table,clip(.449,.311,.048),.071,.009)
  const cap:V=[0,.631,1.065]
  if(dust)vents(a,cap,table,.33,.172,4,scuff)
  else tag(a,add(c,[0,.001,0]),table,.322,'warning')
}

const span=1.828,rise=1.016,length=Math.hypot(span,rise)

/** Stamp the two cheeks independently. Shear webs terminate short of the
 * journal bores. The cross-pin and the lubrication hole are concentric. */
function link(a:Stock,s:number,j:number,k:number) {
  const {g,m}=a
  const bottom:V=[s*(k===1?.464:.308),.663+j*rise,k*-.914]
  const axis:V=[0,rise/length,k*span/length]
  const basis:Axes=[mul(X,s),mul(axis,-k*s),unit([0,span,-k*rise])]
  const at=(u:number,v:number,d:number)=>spot(bottom,basis,-k*s*u,v,d)
  const stock=k===1?m.panel:tone(m.inlay,m.accent,.364)
  stamp(a,stock,at(length*.5,0,.053),basis,clip(length+.126,.146,.051),.106,.011)
  // Replaceable side doublers and rolled edge seam.
  for(const u of [length*.248,length*.752]){
    const q=at(u,0,.061)
    stamp(a,m.frame,q,basis,clip(.643,.089,.036),.017,.004)
    stamp(a,tone(stock,scuff,.11),at(u,.003,.066),basis,clip(.563,.067,.026),.008,.003)
    for(const v of signs)pinhead(a,at(u+.239*v,.003,.066),basis,.013)
  }
  for (const u of [.007,length*.5,length-.007]) {
    const q=at(u,0,.051)
    g.band(m.frame,q,-.12,.03,.097,0,.009,14,basis)
    if(k===1) {
      bearing(a,at(u,0,.074),basis,.092,m.trim)
      for(const t of signs)pinhead(a,at(u+t*.067,.002,.081),basis,.011)
    }
  }
  g.beam(zinc,at(.083,.069,.023),at(length-.097,.069,.023),.012,.023)
  if(k===1){
    const p=at(length*.754,0,.067)
    tag(a,p,basis,.189,j===0?'lift':'warning')
  } else {
    // Protected supply loom pressed into four removable clips.
    const start=at(.068,-.071,.037),end=at(length-.068,-.071,.037)
    g.pipe(gasket,start,end,.017,8)
    for(const t of [.137,.364,.648,.867]){
      const q=at(t*length,-.058,.042)
      g.box(steel,q,[.036,.051,.057],.005,basis)
    }
  }
}

/** The cylinder must not pin to both ends of a rigid link. Its clevis
 * sits forward of the fixed heel so that extending it opens the lift. */
function cylinder(a:Stock,s:number) {
  const {g,m,frost,dust}=a,x=s*.153
  const low:V=[x,.698,-.107],high:V=[x,.663+rise,.914]
  for(const j of signs)g.box(m.frame,[x+j*.078,.668,-.107],[.041,.178,.237],a.cut*.42)
  g.pipe(steel,[x-.109,.698,-.107],[x+.109,.698,-.107],.041,a.facets)
  if(!a.fine) {
    const neck=add(low,mul(sub(high,low),.717))
    g.pipe(m.panel,low,neck,.092,8)
    g.pipe(dust?gasket:slip,neck,high,dust?.072:.042,8)
    g.band(iron,neck,-.044,.048,.107,.039,0,8,along(low,high))
    return
  }
  const d=Math.hypot(...sub(high,low)),axis=along(low,high)
  const at=(u:number,v=0,w=0)=>spot(low,axis,v,w,d*u)
  g.pipe(slip,at(.405),high,.042,14)
  g.turn(m.panel,low,[[0,.036],[.069,.091],[.296,.094],[1.038,.088],[1.059,.042]],16,axis)
  g.band(m.trim,low,.716,.929,.098,.078,.005,16,axis)
  g.band(iron,low,.983,1.078,.10,.038,.006,16,axis)
  g.band(m.accent,low,.099,.164,.098,.089,.006,16,axis)
  if (dust) {
    const boots:[number,number][]=[[1.041,.041]]
    for(let i=0;i<15;i++)boots.push([1.082+i*.018,i%2?.074:.058])
    boots.push([1.367,.039])
    g.turn(gasket,low,boots,12,axis)
  }
  if (frost)g.band(m.inlay,low,.221,.639,.111,.086,.009,16,axis)
  for(const p of [low,high])g.band(m.frame,p,-.068,.068,.081,0,.014,16)
  const foot=at(.094,.089,.013)
  const anchor:V=[s*.153,.562,-.571]
  braid(a,cubic(foot,[s*.174,.986,-.364],[s*.19,.843,-.629],anchor),.019)
  ferrule(a,foot,Y,.019)
}

export function pantograph(a:Stock) {
  const {g,m}=a
  for(const s of signs) {
    for(let stage=0;stage<2;stage++)for(const k of signs) {
      if(a.fine)link(a,s,stage,k)
      else {
        const x=s*(k===1?.464:.308),y=.663+stage*rise
        g.beam(k===1?m.panel:m.inlay,[x,y,-k*.914],[x,y+rise,k*.914],.149,.113)
        for(const u of [0,.5,1])g.band(m.frame,[x,y+u*rise,(u-.5)*span*k],-.077,.077,.092,0,0,8)
      }
    }
    cylinder(a,s)
    for (const j of [0,1]) {
      const y=.663+rise*(j+.5)
      g.pipe(zinc,[s*.217,y,0],[s*.558,y,0],.047,a.facets)
    }
    for(let i=0;i<3;i++){
      const p:V=[0,.663+i*rise,s*.914]
      g.band(m.frame,p,-.543,.543,.048,0,0,a.facets)
      if(a.fine)for(const r of signs)g.band(slip,p,r*.216-.013,r*.216+.013,.069,.044,0,12)
    }
  }
  if(!a.fine){
    braid(a,[[-.603,.554,-.934],[-.638,.891,-1.089],[-.574,1.184,-.084],[-.582,1.746,.931],[-.571,2.491,-.517],[-.504,2.782,-.977]],.028,rubber,5)
    return
  }
  // Tucked cable chain that follows the rear link and bends back to the
  // upper service tray, with a relief loop at the middle pin.
  const paths:V[][]=[
    cubic([-.611,.56,-.941],[-.638,.974,-1.356],[-.592,1.139,-.399],[-.574,1.184,-.084]),
    cubic([-.574,1.184,-.084],[-.577,1.414,.332],[-.571,1.654,.941],[-.582,1.746,.931]),
    cubic([-.582,1.746,.931],[-.594,1.901,.931],[-.598,2.348,-.377],[-.571,2.491,-.517]),
    cubic([-.571,2.491,-.517],[-.571,2.671,-.741],[-.592,2.721,-.877],[-.504,2.782,-.977]),
  ]
  braid(a,paths.flatMap((path,i)=>i===0?path:path.slice(1)),.028,rubber)
  for (const [y,z] of [[1.184,-.084],[1.746,.931],[2.491,-.517]])
    g.box(m.trim,[-.539,y,z],[.158,.067,.079],.007)
}

// Platforms are accessible from a landing on +Z. The front is a real hinged
// gate with a captive latch. The yellow rail is the moving part of the gate.
function platform(a:Stock){
  const {g,m,frost,dust}=a
  stamp(a,m.inlay,[0,2.861,0],table,clip(1.418,2.679,.068),.126,.016)
  stamp(a,m.tread,[0,2.908,0],table,clip(1.317,2.563,.067),.054,.007)
  for (let i=-9;i<=9;i++) {
    const p:V=[0,2.9215,i*.127]
    stamp(a,scuff,p,table,clip(1.132,.071,.015),.022,.004)
    for(const s of signs)pinhead(a,spot(p,table,.501*s,0,.001),table,.012)
  }
  for(const s of signs) {
    const b=side(s)
    for(const k of signs) {
      const block:V=[.398*s,2.719,.914*k]
      g.box(m.frame,block,[.321,.187,.308],.028)
      g.box(zinc,[.398*s,2.738,.981*k],[.155,.127,.461],.016)
    }
    g.box(m.frame,[s*.644,2.994,0],[.088,.186,2.452],.012)
    const lip:V=[s*.693,2.942,0]
    stamp(a,m.panel,lip,b,clip(2.62,.257,.046),.066,.009)
    chevrons(a,spot(lip,b,.055,.038,.007),b,.789,.09,9,m.accent)
    for(const k of signs){
      tag(a,spot(lip,b,.917*k,.035,.001),b,.231,'warning')
      for(const j of signs)bolt(a,spot(lip,b,k*(1.106+.104*j),.023,.001),b,.018)
      const z=1.176*k
      g.box(iron,[s*.631,3.131,z],[.104,.277,.147],.012)
      g.band(zinc,[s*.631,3.255,z],-.061,.039,.062,.028,.008,10,upright)
    }
    line(a,m.trim,[[s*.631,2.946,-1.176],[s*.631,3.989,-1.176],[s*.631,3.989,1.176],[s*.631,2.946,1.176]],.032,.11)
    g.pipe(m.frame,[s*.631,3.484,-1.183],[s*.631,3.484,1.183],.027,10)
    g.pipe(zinc,[s*.631,3.023,0],[s*.631,3.981,0],.024,10)
    g.pipe(gasket,[s*.631,3.989,-.542],[s*.631,3.989,.573],.041,10)
    for(const z of [-.556,.579])g.band(slip,[s*.631,3.989,z],-.031,.031,.046,.027,0,12,front)
  }
  for(const y of [3.484,3.922])g.pipe(iron,[-.631,y,-1.176],[.631,y,-1.176],.032,10)
  g.box(m.inlay,[0,3.019,-1.176],[1.243,.247,.084],.019)
  line(a,m.accent,[[-.566,3.167,1.178],[-.566,3.914,1.178],[.535,3.914,1.178],[.535,3.167,1.178]],.028,.096)
  g.beam(m.accent,[-.566,3.18,1.178],[.535,3.18,1.178],.048,.053)
  for(const y of [3.263,3.723]){
    g.pipe(zinc,[-.601,y-.074,1.178],[-.601,y+.074,1.178],.046,10)
    g.band(iron,[-.601,y,1.178],-.027,.027,.058,.019,0,10,upright)
  }
  g.pipe(iron,[.533,3.715,1.178],[.637,3.715,1.178],.046,12)
  g.box(m.panel,[.578,3.717,1.199],[.091,.179,.109],.011)
  g.pipe(steel,[.572,3.731,1.251],[.423,3.731,1.251],.016,8)
  stamp(a,m.inlay,[0,3.5,1.198],front,clip(1.147,.271,.051),.042,.014)
  number(a,'LIFT',[.014,3.526,1.198],front,.14)
  for(const s of signs)chevrons(a,[s*.392,3.501,1.205],front,.194,.11,3,m.accent)
  if (dust) {
    dryLift(a)
  } else {
    // Telescopic clearance probe and optical warning collar. A real cable
    // feeds the lamp from the rear console through a weatherproof elbow.
    const x=-.631,z=-1.176
    g.pipe(m.frame,[x,3.168,z],[x,4.323,z],.044,12)
    g.pipe(slip,[x,4.267,z],[x,5.092,z],.016,10)
    for(const y of [4.097,4.307])g.band(m.trim,[x,y,z],-.034,.033,.061,.019,.007,10,upright)
    g.turn(iron,[x,0,z],[[4.861,.009],[4.958,.071],[5.118,.072],[5.182,.036],[5.183,0]],12,upright)
    g.band(indicator,[x,5.041,z],-.042,.049,.079,.063,.008,14,upright)
    braid(a,cubic([.167,3.761,-1.193],[-.162,3.926,-1.29],[-.621,3.788,-1.204],[-.631,4.103,-1.182]),.016)
  }
  if(frost) {
    winterLift(a)
    // Replaceable windbreaks leave the operator's forward view unobstructed.
    for(const s of signs) {
      const p:V=[s*.648,3.303,0],b=side(s)
      stamp(a,m.panel,p,b,clip(2.33,.569,.074),.063,.011)
      for(const j of signs) {
        stamp(a,m.inlay,spot(p,b,.562*j,0,.014),b,clip(.967,.391,.048),.029,.008)
        g.pipe(m.accent,spot(p,b,.562*j-.389,-.11,.014),spot(p,b,.562*j+.389,-.11,.014),.017,8)
      }
    }
  } else {
    // Folded steel tray on the left railing. Battery packs are latched in
    // their charging shoes so nothing loose can drop through the platform.
    g.box(m.inlay,[-.524,3.232,-.174],[.262,.193,.86],.017)
    g.box(oil,[-.527,3.316,-.174],[.243,.054,.792],.014)
    for(const z of [-.432,-.18,.058]){
      g.box(m.panel,[-.519,3.406,z],[.166,.164,.186],.023)
      g.box(m.trim,[-.518,3.48,z],[.124,.043,.132],.009)
      g.box(m.signal,[-.432,3.414,z],[.012,.014,.071])
    }
    for(const z of [-.562,.211])g.beam(iron,[-.601,3.288,z],[-.631,3.484,z],.062,.05)
  }
}

function controls(a:Stock){
  const {g,m}=a
  g.box(m.frame,[.269,3.701,-1.117],[.662,.391,.272],.041)
  stamp(a,m.panel,[.267,3.754,-.966],front,clip(.632,.363,.058),.088,.015)
  bezel(a,[.168,3.794,-.936],front,.311,.159,.023,.043,.018,m.trim,m.glass)
  for(let i=0;i<6;i++)g.box(i<3?m.signal:m.tread,[.092+.029*i,3.797,-.939],[.018,.05+.008*i,.021])
  tag(a,[.17,3.638,-.964],front,.232,'lift')
  for(const [y,stock] of [[3.821,brake],[3.681,m.accent]] as const){
    const p:V=[.475,y,-.949]
    g.band(iron,p,-.03,.014,.054,0,.005,14,front)
    g.pipe(stock,p,add(p,[0,0,.042]),.039,12)
  }
  const boot:V=[.471,3.91,-1.087]
  g.turn(iron,boot,[[-.044,.068],[.03,.067],[.036,.049],[.046,.057],[.054,.047],[.064,.053],[.089,.031],[.089,0]],16,upright)
  g.pipe(slip,[.471,3.971,-1.087],[.451,4.086,-1.057],.016,10)
  g.pipe(gasket,[.457,4.047,-1.067],[.43,4.183,-1.034],.034,10,.041)
  g.pipe(opaline,[.43,4.176,-1.034],[.429,4.188,-1.032],.016,8)
  for(const x of [.053,.218]) {
    g.box(iron,[x,3.899,-1.119],[.113,.037,.193],.007)
    for(let j=-1;j<=1;j++)g.box(j===0?m.accent:m.trim,[x,3.92,-1.119+.057*j],[.079,.018,.039],.005)
  }
  line(a,rubber,[[.246,3.653,-1.183],[.246,3.463,-1.249],[.246,3.146,-1.249],[.246,3.046,-1.171]],.022,.064)
}

export function scissor(a:Stock){
  chassis(a)
  pantograph(a)
  platform(a)
  controls(a)
  outfitting(a)
}

/** The Alpine deck carries a lockable tool balancer. The post transfers
 * torque to two floor sockets and leaves the central walk clear. */
function balancer(a:Stock){
  const {g,m,fine,facets,cut}=a,x=.547
  const post:V=[x,0,-.348]
  for(const z of [-.568,-.123]) {
    g.box(m.frame,[x,2.981,z],[.142,.148,.163],cut*.53)
    g.beam(iron,[x,2.992,z],[x,3.455,-.347],.041,z<-.4?.048:.044,cut*.31)
  }
  g.band(m.frame,post,2.91,4.041,.065,0,0,facets,upright)
  g.band(slip,post,3.996,5.188,.041,0,0,facets,upright)
  g.band(m.inlay,post,4.814,5.237,.073,.032,0,facets,upright)
  g.beam(m.trim,[x,5.163,-.351],[x,5.163,.793],.094,.074,cut*.52)
  g.beam(m.frame,[x,4.877,-.341],[x,5.136,.282],.069,.058,cut*.41)
  const drum:V=[x,5.041,.65]
  g.band(m.frame,drum,-.083,.084,.149,0,cut*.63,facets)
  g.band(m.accent,drum,-.052,.053,.157,.137,0,facets)
  g.pipe(rubber,[x,5.062,.797],[x,4.307,.797],.014,6)
  const tie:V=[x,4.247,.797]
  g.band(iron,tie,-.031,.033,.081,.043,cut*.31,facets)
  g.pipe(m.trim,add(tie,[0,.061,0]),add(tie,[0,.158,0]),.031,8)
  if(!fine)return
  for(const s of signs){
    bearing(a,add(drum,[s*.084,0,0]),side(s),.085,m.trim,12)
    const collar:V=[x,3.743+s*.251,-.348]
    g.pipe(m.inlay,collar,add(collar,[.113,0,0]),.053,9)
    bolt(a,add(collar,[.113,0,0]),side(1),.025)
  }
  for(const y of [4.051,4.866,5.201])g.band(m.trim,post,y-.032,y+.022,.084,.039,.009,12,upright)
  ferrule(a,[x,4.406,.797],Y,.017)
  chevrons(a,[x-.038,5.166,.103],side(-1),.369,.049,6,m.accent)
}

export function outfitting(a:Stock){
  const {g,m,fine,frost,dust,cut}=a
  // The front guide blocks travel between guide rails. Stops capture the
  // open end and roller pins can be pulled from outside the moving stack.
  for(const s of signs){
    g.box(iron,[.399*s,2.745,.607],[.277,.102,1.187],cut*.37)
    for(const y of [.657,2.703]) {
      g.box(m.trim,[.399*s,y,1.174],[.332,.124,.061],cut*.33)
      g.pipe(m.frame,[.427*s,y,.914],[.606*s,y,.914],.078,a.facets)
      if(fine){
        bearing(a,[.605*s,y,.914],side(s),.062,scuff,10)
        for(const j of signs)pinhead(a,[.399*s+j*.102,y,1.205],front,.014)
      }
    }
  }
  if(frost) {
    // An external demister and two hot-air risers keep the windscreen clear.
    const q:V=[0,3.247,-1.299]
    stamp(a,m.panel,q,aft,clip(1.064,.421,.074),.218,.018)
    for(const s of signs){
      line(a,m.inlay,[[.386*s,3.263,-1.24],[.531*s,3.278,-1.276],[.53*s,3.981,-1.28],[.53*s,4.063,-1.131]],.044,.072)
      g.box(m.frame,[.531*s,4.084,-1.112],[.123,.092,.223],cut)
    }
    if(fine){
      vents(a,[.108,3.26,-1.314],aft,.529,.23,6,m.trim)
      tag(a,[-.311,3.291,-1.302],aft,.231,'isolation')
      for(const s of signs)bolt(a,[s*.443,3.123,-1.299],aft,.023)
    }
  } else if(dust){
    // A louvred side shield on the prevailing-wind side leaves the other
    // rail clear for an operator to work from.
    for(const z of [-.431,.977]) {
      g.box(m.frame,[.635,3.488,z],[.078,.914,.069],cut*.49)
      if(fine)for(const y of [3.173,3.871])bolt(a,[.674,y,z],side(1),.021)
    }
    for(let j=0;j<6;j++){
      const y=3.168+.131*j
      g.beam(j===0?zinc:m.inlay,[.639,y,-.419],[.639,y,.976],.082,.049,cut*.49)
    }
    // Powder extinguisher in two quick-release straps. Its nozzle clips
    // back to the cradle within reach from the gate.
    g.box(m.trim,[-.613,3.492,.736],[.077,.896,.109],cut*.51)
    const tube:V=[-.614,0,.736]
    g.band(iron,tube,3.511,4.252,.083,0,.008,a.facets,upright)
    g.band(m.accent,tube,4.126,4.18,.098,.066,0,a.facets,upright)
    g.pipe(gasket,[-.614,4.233,.731],[-.614,4.357,.731],.041,a.facets)
    g.beam(m.trim,[-.614,4.339,.716],[-.614,4.371,.914],.029,.057,cut*.33)
    line(a,rubber,[[-.614,4.287,.732],[-.614,4.303,.567],[-.614,3.847,.542]],.018,.071)
    g.pipe(m.inlay,[-.614,3.879,.542],[-.614,3.699,.542],.029,a.facets,.056)
    g.box(m.frame,[-.614,3.784,.598],[.061,.049,.195],cut*.32)
    if(fine) {
      for(const y of [3.594,3.886])g.band(m.trim,tube,y-.024,y+.028,.094,.069,.008,12,upright)
      g.band(slip,[-.614,4.309,.761],-.047,.047,.021,0,0,8)
      g.beam(m.accent,[-.614,4.324,.766],[-.614,4.275,.889],.019,.042,.004)
    }
  } else balancer(a)
}
