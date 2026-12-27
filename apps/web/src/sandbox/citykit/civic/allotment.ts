import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, tau, tilt } from '../../vessel/geometry'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep, stepWear } from './wear.ts'
import { cloth } from './membranes.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { saltRime, stains, verdigris } from './mineral.ts'

const iron=metal.satin(0x454e50)
const carbon=metal.carbon(0x2a302e)
const brass=metal.satin(0x947757)
const cedar=metal.grit(0x75513b)
const ebon=metal.grit(0x503929)
const card=metal.grit(0xc1ad8c)
const linen=metal.grit(0x82684c)
const wax=metal.enamel(0x9e472e)
const fibre=metal.cord(0x524130)
const cold=metal.enamel(0x4c6772)
const ceramic=metal.ceramic(0x869698)
const label=metal.grit(0xa9a384)

// A stamped fold wraps over the edge of each packet. Some of the stock
// is still sealed in waxed paper, the rest has a foil desiccant strip.
function sachet(job:Job,at:V,i:number) {
  const {g,fine,m}=job
  g.box(tint(i%3===1?linen:card,.91+.099*noise(i)),at,[.077,.129,.018],.006)
  g.box(i%2===0?iron:m.inlay,add(at,[0,.047,.009]),[.069,.022,.006])
  if(!fine)return
  g.box(chalk,add(at,[0,.006,.009]),[.053,.031,.004])
  for(let k=0;k<4;k++)g.box(k===1?wax:carbon,add(at,[-.017+.011*k,.007,.012]),[.006,.018,.004])
}

// The alpine exchange indexes a sealed radial file with a worm drive.
// A damaged outer fairing has been replaced with strips of local cedar.
function indexer(job:Job) {
  const {g,m,fine}=job
  const c:V=[-.044,1.148,-.083]
  const n=fine?48:24
  const at=(a:number,r:number,z:number):V=>add(c,[r*Math.cos(a),r*Math.sin(a),z])
  slab(g,blackened,[0,.052,-.045],1.092,.104,.721,.127)
  slab(g,hoop,[0,.121,-.011],.949,.089,.638,.119)
  for(const s of signs) {
    const x=s*.346
    g.loft(cedar,[[.124,.213,.097,.027],[.346,.167,.091,.017,-.023,-s*.039],
      [.824,.106,.078,.023,-.074,-s*.094]],[x,0,-.061],vertical)
    g.beam(iron,[x,.139,.218],[x-s*.117,.711,-.047],.064,.078,.008)
    g.box(iron,[x,.187,-.063],[.233,.094,.411],.016)
    if(fine) {
      for(const d of signs)fastener(g,[x+d*.077,.234,.069],.018,true)
      stains(job,[x,.227,.1425],.181,.071,s,verdigris)
    }
  }
  g.box(iron,[-.04,.451,-.144],[.669,.226,.299],.031)
  g.band(carbon,c,-.277,.131,.553,0,.034,n,forward)
  g.band(m.panel,c,-.301,-.241,.576,0,.023,n,forward)
  g.band(iron,c,.098,.192,.568,.474,.014,n,forward)
  g.band(brass,c,.17,.199,.519,.503,.004,n,forward)
  // Pullout sectors stay behind the open weather lip until released.
  const count=13,pitch=tau/count
  for(let j=0;j<count;j++) {
    const a=j*pitch+.138
    const b=a-.224,d=a+.224
    const z=j===3?.364:j===7?.291:.224
    const stock=tint(j%3===2?m.panel:cedar,.81+.293*noise(j+.237))
    g.turn(iron,c,[[.071,.216],[.071,.484],[z-.031,.484],[z-.031,.216]],4,forward,b,d,true)
    g.turn(stock,c,[[z-.047,.232],[z-.047,.471],[z,.471],[z,.232]],4,forward,b+.017,d-.017,true)
    const location=at(a,.373,z+.001)
    g.box(ebon,location,[.113,.077,.017],.007)
    g.box(j===3?m.accent:card,add(location,[0,.007,.009]),[.094,.041,.008])
    g.box(brass,at(a,.293,z+.014),[.059,.093,.033],.006,tilt(a))
    g.pipe(hoop,at(a-.114,.278,z+.027),at(a+.114,.278,z+.027),.013,7)
    if(fine) {
      stamp(g,(j<4?'A':j<8?'B':'C')+j%4,add(location,[0,.009,.012]),.028,carbon)
      fastener(g,at(a,.445,z),.011)
      if(j===7||j===3)for(let i=0;i<4;i++)g.box(iron,at(a,.481,.148+.032*i),[.019,.116,.018],0,tilt(a))
    }
    if(j===0||j===12||j===7)continue
    g.turn(tint(cedar,.749+.341*noise(j)),c,[[-.239,.531],[-.239,.572],[.066,.572],[.066,.531]],
      5,forward,b-.005,d+.005,true)
    if(fine)for(const s of signs)g.pipe(oxide,at(a,.551,-.079+s*.103),at(a,.584,-.079+s*.103),.013,6)
  }
  g.turn(m.panel,c,[[.063,0],[.072,.159],[.201,.207],[.248,.18],[.297,.098],[.299,0]],n,forward)
  g.band(iron,c,.235,.269,.175,.147,.004,n,forward)
  handwheel(job,add(c,[0,0,.374]),.135,6)
  g.box(m.panel,[.523,1.031,-.059],[.184,.389,.361],.036)
  g.pipe(iron,[.531,.766,-.107],[.531,1.338,-.107],.064,10)
  for(let j=0;j<10;j++)g.band(oxide,[.531,0,-.107],1.111+j*.026,1.128+j*.026,.081,.043,.003,9,vertical)
  // A sight window records the index. The sprung catch sits below it.
  tag(job,[.542,1.137,.128],'A1',.156)
  g.box(carbon,[.523,.944,.126],[.12,.094,.034],.013)
  g.box(m.accent,[.527,.944,.152],[.071,.043,.032])
  cord(g,cable,[.502,.856,-.113],[.603,.487,-.216],[.196,.644,-.338],[.201,.378,-.234],.023,12)
  // Slotted return mouth and a counter of rejected envelopes.
  g.box(iron,[-.097,.429,.099],[.738,.193,.283],.034)
  g.box(rubber,[-.19,.451,.241],[.444,.082,.021],.009)
  tag(job,[.137,.444,.246],'A02',.189)
  g.box(m.panel,[-.097,.367,.223],[.726,.091,.349],.021)
  for(let i=0;i<6;i++)sachet(job,[-.369+.082*i,.461,.304+.011*Math.sin(i)],i)
  g.box(iron,[-.143,.434,.357],[.592,.093,.028],.009)
  // Peripheral stop and scale behind the index mark.
  for(let i=0;i<23;i++) {
    const a=.071+i*.054
    const width=i%5===0?.043:.021
    g.beam(i%5===0?m.accent:zinc,at(a,.561-width,.194),at(a,.561,.194),.011,.012)
  }
  for(const s of signs) {
    const x=-.443+s*.041
    formedTube(g,brass,[[x,.851,-.147],[x-.081,.713,-.163],[x-.026,.574,-.211],[-.306,.477,-.174]],.018,.071,7)
  }
  if(fine) {
    seep(job,[.524,.922,.1215],.087,.074,.673,rust)
    stepWear(job,[.037,.1655,.224],.211,.052,.619)
    for(const s of signs)fastener(g,[-.143+s*.267,.436,.371],.012)
  }
}
const hoop=metal.satin(0x5b5c57)


// A refrigerated tower dispenses seed one canister at a time. The
// ascending drawers slide on insulated bars from the side of the chiller.
function desiccator(job:Job) {
  const {g,fine,m}=job
  const n=fine?20:10
  const c:V=[-.314,0,-.101]
  g.loft(m.frame,[[0,.308,.442,.099],[.092,.337,.473,.081],[.227,.219,.349,.082,-.096,-.091],
    [.644,.167,.311,.072,-.126,-.093]],[.004,0,-.041],vertical)
  g.box(m.inlay,[.18,.551,-.135],[.541,.739,.439],.057)
  g.turn(cold,c,[[.047,0],[.077,.319],[.314,.291],[.604,.246],[1.377,.231],[1.49,.263],[1.657,.181],
    [1.711,.124],[1.717,0]],n,vertical)
  for(let j=0;j<8;j++) {
    const h=.164+.049*j
    g.band(iron,c,h,h+.026,.311,.23,.004,n,vertical)
  }
  g.band(m.panel,c,.531,.687,.28,.191,.021,n,vertical)
  g.band(m.panel,c,1.373,1.506,.284,.178,.014,n,vertical)
  g.band(m.frame,c,1.611,1.753,.174,.068,.019,n,vertical)
  g.band(m.accent,c,1.677,1.712,.186,.156,.006,n,vertical)
  for(const s of signs) {
    const x=c[0]+s*.103
    const p:V=[x,0,.139]
    g.band(m.glass,p,.59,1.435,.091,0,.022,n,vertical)
    for(const y of [.622,1.006,1.329])g.band(alloy,p,y,y+.049,.103,.082,.006,n,vertical)
    g.box(m.signal,[x,.828,.229],[.017,s>0?.259:.123,.014])
    if(fine)for(let j=0;j<14;j++)g.box(chalk,[x-.032,.723+j*.042,.226],[j%3===1?.019:.01,.01,.012])
    formedTube(g,alloy,[[x,.561,.083],[x,.499,.254],[x,.326,.257],[x,.239,.106]],.021,.068,9)
    g.pipe(cold,[x,1.367,.148],[x,1.58,.039],.051,9)
  }
  g.box(blue,[-.317,1.196,.221],[.44,.239,.092],.033)
  milled(g,m.glass,[-.317,1.196,.268],.374,.166,.042,.029,.008,2)
  stamp(g,'B02',[-.365,1.194,.288],.081,m.signal)
  for(let j=0;j<4;j++)g.box(j===1?m.accent:m.trim,[-.214,1.15+j*.032,.289],[.071,.017,.008])

  // Front access to a trapped water drain. Supply and return run behind
  // the tower, clipped below the removable desiccant head.
  for(const s of signs) {
    const z=-.104+.117*s
    formedTube(g,s<0?alloy:blue,[[-.417,.32,z],[-.623,.379,z],[-.623,1.448,z],[-.356,1.611,z]],.026,.071,9)
    for(const y of [.559,1.223,1.364])g.pipe(m.trim,[-.623,y,z],[-.623,y+.061,z],.037,9)
  }
  milled(g,m.frame,[-.313,.47,.221],.199,.094,.112,.027,.008,2)
  spigot(job,[-.314,.471,.272],.041)
  if(fine) {
    g.box(m.panel,[-.613,.926,-.091],[.067,.362,.311],.021)
    for(let j=0;j<9;j++)g.box(m.frame,[-.651,.803+.031*j,-.084],[.031,.016,.207])
  }
  // A folded spine carries the reaction from cantilevered runners.
  g.loft(cold,[[.121,.144,.156,.071],[.857,.099,.137,.042,-.027,.204],[1.514,.083,.112,.038,-.073,.303]],
    [.173,0,-.186],vertical)
  for(let j=0;j<6;j++) {
    const y=.699+j*.132
    const x=.174+j*.035
    const p:V=[x,y,j===2?.142:j===4?.066:-.021]
    g.box(blackened,[x,y,-.162],[.563,.11,.389],.016)
    g.box(cold,p,[.472,.117,.336],.017)
    const front=add(p,[0,0,.169])
    g.box(j%2?ceramic:m.panel,front,[.541,.119,.066],.021)
    g.box(m.frame,add(front,[-.062,0,.034]),[.296,.081,.027],.012)
    formedTube(g,alloy,[add(front,[-.178,0,.024]),add(front,[-.178,0,.092]),add(front,[.047,0,.092]),add(front,[.047,0,.023])],.013,.033,7)
    g.box(m.glass,add(front,[.177,0,.033]),[.126,.073,.017],.006)
    if(fine)stamp(g,(j<3?'B':'C')+j%3,add(front,[.177,0,.041]),.044,j===2?m.glow:m.signal)
    if(j===2||j===4) {
      for(const s of signs)g.box(zinc,[x+s*.232,y,.041],[.039,.043,.499],.007)
    }
  }
  g.box(blue,[.351,1.478,-.071],[.608,.124,.523],.027)
  g.box(m.panel,[.347,1.548,-.066],[.617,.063,.542],.026)
  g.box(m.glow,[.369,1.417,.162],[.483,.019,.059])
  for(let i=0;i<7;i++)g.box(m.frame,[.163+.062*i,1.577,-.123],[.034,.019,.231])
  // Dehumidifier and non-return slot under the drawers.
  g.box(ceramic,[.209,.384,.082],[.471,.397,.171],.06)
  milled(g,blackened,[.217,.451,.173],.403,.142,.089,.034,.016,3)
  g.box(rubber,[.213,.466,.219],[.31,.056,.012])
  for(let j=0;j<6;j++)g.box(m.frame,[.216,.239+.021*j,.167],[.298,.012,.037])
  g.box(m.trim,[.217,.43,.224],[.379,.023,.059],.008)
  if(fine) {
    for(let i=0;i<3;i++)sachet(job,[.113+i*.083,.422,.255],i)
    for(const s of signs)fastener(g,[.216+.15*s,.365,.1675],.014)
    stains(job,[.225,.567,.1675],.305,.216,.837,saltRime)
  }
}

const blue=metal.enamel(0x3e586b)
const alloy=metal.satin(0x909d9f)


// The dry exchange weighs out seed from narrow demountable magazines.
// The sloping awning is kept short enough to lift the cartridges out of
// the back. Cleaned packets wait in a drawer below the weighing pan.
function weighHouse(job:Job) {
  const {g,m,fine}=job
  const n=fine?16:9
  const skin=(x:number,z:number):V=>[x,1.552-.124*x+.247*x*x-.031*Math.cos(3.71*z)-.141*z,z]
  slab(g,iron,[0,.041,-.119],.848,.082,.361,.073)
  for(const s of signs) {
    const x=.518*s
    slab(g,carbon,[x,.064,-.011],.188,.128,.753,.037)
    g.beam(oxide,[x,.089,-.233],[x+.031*s,1.548,-.257],.071,.067,.006)
    g.beam(ebon,[x,.092,.283],[x,.837,-.136],.073,.061,.007)
    g.pipe(iron,[x,.771,-.096],skin(x,.251),.022,8)
    g.pipe(iron,skin(x,-.278),skin(x,.311),.027,8)
    g.pipe(hoop,[x,1.381,-.254],skin(x,-.229),.051,8)
    g.beam(brass,[x,.191,-.157],[-x,.742,-.23],.047,.038+.007*s)
    if(fine) {
      for(let j=0;j<6;j++)g.pipe(fibre,[x,.294+.021*j,.168-.012*j],[x,.307+.021*j,.161-.012*j],.061,7)
      fastener(g,[x,.128,.298],.019,true)
    }
  }
  // Tangent seams along the actual double-curved fabric surface.
  const panels=fine?11:7
  for(let i=0;i<panels;i++) {
    const d=.667/panels,z=(i+.5)*d-.321
    cloth(job,(x,v)=>skin(x,z+v),-.636,.632,d*.489,i===1?m.inlay:tint(linen,.842+.297*noise(i)),.013,fine?20:10)
    if(fine)cloth(job,(x,v)=>add(skin(x,z+.5*d+v),[0,.004,0]),-.633,.629,.0065,fibre,.022,20)
  }
  for(const s of signs) {
    const z=s<0?-.319:.343
    for(let j=0;j<12;j++)g.pipe(fibre,skin(-.636+.106*j,z),skin(-.53+.106*j,z),.015,7)
    cord(g,cable,skin(s*.631,z),[s*.639,1.251,.291],[s*.514,1.226,z-.086],[s*.511,.781,.121],.011,9)
  }
  g.box(iron,[0,1.227,-.208],[1.113,.119,.119],.013)
  g.box(m.inlay,[0,.779,-.048],[1.228,.154,.578],.032)
  g.box(oxide,[0,.869,-.143],[1.165,.073,.313],.013)
  for(let j=0;j<5;j++) {
    const x=(j-2)*.191
    const h=1.414+.067*Math.sin(j*.916)
    const c:V=[x,0,-.084]
    g.turn(tint(j===2?m.inlay:clay,.844+.225*noise(j)),c,[[.849,.037],[.904,.049],
      [1.064,.084],[h-.034,.084],[h,.073],[h,0]],n,vertical)
    for(const y of [1.077,1.257,h-.053])g.band(iron,c,y,y+.025,.094,.073,.004,n,vertical)
    g.band(brass,c,h-.018,h+.014,.081,0,.007,n,vertical)
    g.box(carbon,[x,1.167,.002],[.107,.13,.031],.011)
    g.box(label,[x,1.172,.018],[.081,.081,.013])
    stamp(g,j===4?'A1':'C'+j,[x,1.171,.024],.036,iron)
    g.pipe(brass,[x,.969,-.085],[x,.898,.09],.037,9,.022)
    g.pipe(iron,[x,.938,-.004],[x+.057,.988,.033],.014,6)
    g.box(wax,[x+.048,.991,.036],[.077,.026,.037],.006)
    if(fine) {
      g.box(m.glass,[x,h-.102,-.001],[.021,.126,.011])
      for(let i=0;i<4;i++)g.box(chalk,[x-.02,h-.13+.023*i,-.001],[.017,.006,.009])
    }
  }
  // Spare sealed stock in a cradle. A sling fastens each heavy refill
  // against the back brace and leaves the sleeve lip unobstructed.
  g.box(iron,[.133,.141,-.079],[.707,.095,.462],.023)
  for(let i=0;i<3;i++) {
    const x=-.103+i*.218
    const at:V=[x,0,.047]
    const h=.467+i*.083
    g.turn(i===1?m.inlay:clay,at,[[.162,0],[.164,.072],[.202,.095],[h-.077,.092],[h-.031,.064],[h,.063],[h,0]],n,vertical)
    g.band(oxide,at,h-.039,h+.008,.076,0,.008,n,vertical)
    g.band(fibre,at,.238,.291,.106,.079,.007,n,vertical)
    g.box(hoop,[x,.264,.152],[.081,.041,.032],.006)
    if(fine)fastener(g,[x,.265,.168],.011)
  }
  g.pipe(iron,[-.34,.218,-.129],[.547,.217,-.127],.031,8)
  for(let i=0;i<2;i++) {
    const x=-.411+.243*i
    g.box(ebon,[x,.641,.027],[.228,.227,.41],.014)
    for(const s of signs) {
      const y=.642+s*.048
      const z=s===1&&i===0?.309:.244
      g.box(cedar,[x,y,z-.041],[.208,.083,.114],.011)
      g.box(brass,[x,y,z+.019],[.113,.036,.029],.006)
      g.box(m.frame,[x,y,z+.034],[.093,.021,.009])
    }
  }
  // A flexible return boot diverts unsound stock to the sealed jar.
  cord(g,carbon,[.417,.713,-.121],[.513,.598,-.083],[.458,.607,.011],[.336,.623,.051],.024,10,8)
  formedTube(g,brass,[[.418,.733,-.156],[.596,.621,-.099],[.595,.297,-.083],[.289,.228,-.063]],.017,.057,8)
  g.box(m.inlay,[.454,.708,.066],[.113,.241,.061],.009)
  for(let j=0;j<6;j++)g.box(oxide,[.457,.634+.021*j,.095],[.063,.013,.019])
  // Scale head and nested pan beneath the second outlet.
  g.box(iron,[.285,.822,.207],[.457,.076,.297],.016)
  g.turn(hoop,[.247,0,.194],[[.843,.134],[.887,.076],[.916,.106],[.977,.176],[.991,.181],
    [.994,.156],[.948,.111],[.928,0]],n,vertical)
  dial(job,[.512,.966,.189],.092)
  g.box(iron,[.439,.634,-.139],[.174,.279,.201],.024)
  spigot(job,[.448,.579,-.042],.074,false)
  if(fine) {
    for(let i=0;i<3;i++)sachet(job,[-.474+.089*i,.903,.157+.009*i],i)
    g.box(oxide,[-.387,.89,.206],[.319,.116,.064],.009)
    stains(job,[.348,.823,.241],.173,.086,.773)
    for(let i=0;i<8;i++)g.box(zinc,[-.259+.067*i,.769,.241],[.023,.046,.014])
  }
}
const clay=metal.grit(0x84513b)
export function exchange(job:Job) {
  if(job.ice)desiccator(job)
  else if(job.dry)weighHouse(job)
  else indexer(job)
}
