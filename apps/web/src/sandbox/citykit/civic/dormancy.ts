import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, shard, soil, spiral, stalk } from './botany.ts'
import { noise } from './wear.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const ash=metal.grit(0x77563e)
const iron=metal.satin(0x4c5050)
const green=metal.enamel(0x475e53)
const leather=metal.grit(0x5b4031)
const bronze=metal.satin(0x947455)
const fibre=metal.cord(0x917252)
const black=metal.carbon(0x252c2d)
const porcelain=metal.ceramic(0x8b9d9d)
const enamel=metal.enamel(0x3b6479)
const clay=metal.grit(0x814e35)
const brick=metal.grit(0x9a6748)
const marl=metal.grit(0x957a54)
const shale=metal.grit(0x595044)
const wet=metal.glass(0x334346)
const origin:V=[0,0,0]

// A paired sieve hangs from a small jib. The lower, wider screen is made
// of barrel laths, the upper one from split willow with iron draw bands.
// All three sling lines continue past both hoops to the same lifting eye.
function sling(job:Job) {
  const {g,fine}=job
  const n=fine?26:13
  const axis:V=[.059,0,.042]
  g.turn(shale,axis,[[0,0],[0,.374],[.082,.382],[.151,.327],[.181,.321],[.182,.287],[.11,.246],[.107,0]],n,vertical)
  g.band(wet,axis,.094,.131,.297,0,0,n,vertical)
  g.band(iron,axis,.059,.099,.387,.341,.006,n,vertical)
  g.beam(ash,[-.336,.04,-.176],[-.407,1.276,-.141],.103,.094,.009)
  g.box(iron,[-.337,.161,-.151],[.173,.315,.244],.017)
  g.beam(green,[-.393,1.218,-.147],[.141,1.201,.078],.087,.079,.009)
  g.beam(oxide,[-.387,.919,-.146],[-.131,1.208,-.034],.047,.058)
  g.pipe(iron,[-.346,.143,-.189],[-.227,.108,-.117],.041,8)
  // Side winch and overhead sheave.
  g.band(green,[-.354,.651,-.139],-.119,.101,.096,0,.011,14,forward)
  handwheel(job,[-.358,.649,.054],.099)
  const lift:V=[.059,1.196,.043]
  g.band(iron,lift,-.054,.042,.093,0,.009,n,forward)
  g.band(bronze,lift,.018,.061,.059,.019,.007,11,forward)
  g.pipe(iron,add(lift,[0,0,-.071]),add(lift,[0,0,.069]),.023,8)
  cord(g,cable,[-.334,.708,-.174],[-.413,1.269,-.222],[-.366,1.316,-.127],add(lift,[0,.081,0]),.011,11)
  const hook:V=[.059,1.043,.043]
  g.pipe(oxide,lift,hook,.019,8)
  g.band(steel,hook,-.017,.018,.044,.023,.005,14,forward)
  for(let i=0;i<2;i++) {
    const y=.442+i*.322,r=i===1?.241:.316
    const point=(a:number,d:number,h:number)=>add(axis,radial(a,d,h))
    g.turn(i===0?leather:green,axis,[[y-.138,0],[y-.138,r-.068],[y-.031,r-.022],
      [y,r-.018],[y,r-.042],[y-.047,r-.059],[y-.068,0]],n,vertical)
    g.band(soil,axis,y-.083,y-.017,r-.038,0,.004,n,vertical)
    for(const h of [y-.121,y-.011]) {
      const d=h===y-.011?r:r-.036
      g.band(i===0?iron:bronze,axis,h,h+.029,d+.012,d-.034,.004,n,vertical)
    }
    const count=fine?24:15
    for(let j=0;j<count;j++) {
      const a=tau*(j+.123)/count
      const p=point(a,r-.046,y-.127),q=point(a+.037,r-.007,y+.027)
      const finish=tint(i===0?ash:fibre,.796+.276*noise(j+.17))
      g.beam(finish,p,q,.013,1.119/count,.003)
      if(fine&&i===1)g.pipe(leather,p,point(a-.118,r-.003,y),.007,6)
    }
    for(let j=0;j<7;j++) {
      const a=spiral*j+i
      const p=point(a,(r-.109)*Math.sqrt((j+.331)/7),y-.024)
      herb(job,p,.078+.038*noise(a),a,8,1.213)
      if(i===1&&j===2)stalk(job,p,.223,a,.038,false)
      if(fine&&j%2===0)fern(job,p,.103,.13,a+.376)
    }
    if(fine)scatter(job,point(0,0,y-.017),r-.057,1.396+i,46)
    tag(job,point(0,r,y-.054),'A'+(i+1),.161)
  }
  for(let i=0;i<3;i++) {
    const a=tau*i/3+.607
    const p=add(axis,radial(a,.295,.323)),q=add(axis,radial(a,.245,.754))
    g.pipe(cable,p,q,.011,7)
    g.pipe(oxide,q,hook,.012,7)
    for(const v of [p,q])g.band(steel,v,-.041,.044,.024,0,.005,8,vertical)
    if(fine)g.pipe(oxide,add(axis,radial(a,.276,.416)),add(axis,radial(a,.342,.422)),.019,7)
  }
  // Slide gate, anti-rotation cheek and a braced lift bearing.
  for(const x of [-.418,-.299]) {
    g.pipe(iron,[x,.173,-.234],[x,.579,-.161],.021,7)
    if(fine)fastener(g,[x,.23,-.029],.015)
  }
  for(let j=0;j<3;j++)g.box(green,[-.368-.015*j,.51+.318*j,-.154],[.137,.061,.13],.011)
  for(let j=-3;j<=3;j++) {
    const x=.059+.061*j
    const z=.042+Math.sqrt(.297**2-(x-.059)**2)
    g.pipe(steel,[x,.129,z-.187],[x,.143,z+.017],.009,7)
  }
  g.box(iron,[.059,.142,.254],[.491,.024,.031],.007)
  spigot(job,[-.318,.197,-.027],.063,false)
}

const steel=metal.satin(0x686e6d)

// Pull-out cold drawers. A frost curtain washes across the moist mat
// under each shelf, with the four drawers at different stages of rest.
function rack(job:Job) {
  const {g,m,fine}=job
  slab(g,blackened,[0,.046,-.026],.883,.092,.782,.137)
  slab(g,enamel,[0,.117,-.051],.809,.106,.711,.111)
  g.loft(m.frame,[[.063,.144,.374,.057],[.341,.096,.312,.029],[1.104,.076,.253,.038],
    [1.289,.121,.307,.041]],[.029,0,-.295],vertical)
  const c:V=[-.311,0,-.216]
  g.band(enamel,c,.141,1.207,.109,0,.021,14,vertical)
  for(let i=0;i<6;i++)g.band(porcelain,c,.187+.179*i,.243+.179*i,.127,.081,.009,13,vertical)
  formedTube(g,steel,[[-.318,.175,-.141],[-.32,.236,.068],[-.392,1.076,-.069],[-.325,1.119,-.229]],.021,.071,9)
  for(let j=0;j<4;j++) {
    const y=.251+.248*j
    const x=.046+(j%2===0?.039:-.039)
    const z=j===2?.174:j===0?.029:-.057
    g.box(enamel,[x,y-.047,-.107],[.591,.083,.414],.009)
    slab(g,j%2===0?porcelain:m.panel,[x,y,z],.614,.093,.457,.057)
    slab(g,rubber,[x,y+.042,z],.538,.037,.383,.043)
    slab(g,loam,[x,y+.061,z],.511,.021,.343,.041)
    g.box(black,[x,y-.011,z+.21],[.534,.091,.044],.017)
    g.box(m.glass,[x,y-.012,z+.232],[.413,.054,.014])
    g.box(j===2?m.accent:m.signal,[x-.164,y,z+.239],[.046,.018,.009])
    g.box(iron,[x+.163,y-.007,z+.242],[.118,.079,.012])
    if(fine)tag(job,[x+.162,y-.008,z+.25],'B'+j,.129)
    for(const s of signs) {
      const u=x+s*.273
      g.box(alloy,[u,y-.047,z*.5-.026],[.033,.046,.431+z],.006)
      g.box(blue,[u,y-.032,.012],[.049,.058,.263],.009)
      g.box(zinc,[x+.217*s,y-.012,z+.226],[.033,.084,.051],.009)
      if(fine)fastener(g,[x+.217*s,y-.009,z+.2515],.011)
    }
    const zPull=z+.225
    formedTube(g,m.trim,[[x-.079,y-.021,zPull],[x-.079,y-.021,zPull+.046],
      [x+.079,y-.021,zPull+.046],[x+.079,y-.021,zPull]],.009,.021,7)
    for(let i=0;i<6;i++) {
      const u=x+.152*(i%3-1),v=z+(i<3?.081:-.081)
      const p:V=[u,y+.072,v]
      g.band(soil,p,-.012,.009,.06,0,.004,8,vertical)
      if(i!==j&&i!==j+1)reed(job,p,.079+.042*noise(j+i),j*2.3+i,9,.473)
      if(fine)scatter(job,add(p,[0,.009,0]),.049,1.179*i+j,11)
    }
    g.box(m.glow,[x,y-.087,.071],[.454,.017,.072])
  }
  slab(g,blue,[.029,1.21,-.093],.826,.122,.657,.127)
  slab(g,m.panel,[.027,1.287,-.106],.833,.073,.662,.133)
  for(let i=0;i<9;i++)g.box(m.frame,[-.207+i*.059,1.32,-.144],[.029,.021,.292])
  milled(g,enamel,[.032,1.239,.231],.518,.124,.043,.021,.008,2)
  g.box(m.glow,[.031,1.228,.256],[.411,.023,.019])
  if(fine)stains(job,[.211,1.283,.2525],.059,.062,.796,saltRime)
}

const alloy=metal.satin(0x8b9294)
const blue=metal.enamel(0x50616d)


// Wind tower. Evaporation from a porous jacket chills two superposed
// sand beds. The tall air scoop and removable sieves share a slotted core.
function windTower(job:Job) {
  const {g,fine,m}=job
  const n=fine?24:12
  g.turn(brick,origin,[[0,0],[0,.329],[.057,.367],[.195,.327],[.273,.261],[.284,0]],12,vertical,0,tau,true)
  g.band(iron,origin,.037,.084,.378,.327,.009,12,vertical)
  g.pipe(m.inlay,[0,.161,-.101],[0,1.138,-.091],.121,8)
  for(let j=0;j<2;j++) {
    const h=.271+.319*j
    const c:V=[j===0?-.037:.041,0,j===0?.052:-.032]
    const r=j===0?.346:.302
    g.turn(tint(clay,.87+.293*j),c,[[h-.119,0],[h-.086,.177],[h+.017,r],[h+.088,r-.022],
      [h+.105,r-.031],[h+.104,r-.067],[h-.028,r-.104],[h-.023,0]],n,vertical)
    g.band(loam,c,h-.044,h+.074,r-.061,0,.006,n,vertical)
    g.band(m.inlay,c,h+.027,h+.069,r+.011,r-.051,.008,n,vertical)
    for(let i=0;i<12;i++) {
      const t=tau*i/12
      const p=(u:number,y:number)=>add(c,radial(t,u,h+y))
      g.beam(oxide,p(.191,-.071),p(r+.003,.069),.026,.027)
      if(i%3===1) {
        const a=t-.331
        const stem=add(c,radial(a,r-.143,h+.067))
        herb(job,stem,.108+.027*noise(a),i+.333,13,1.267)
        if(i===10)stalk(job,stem,.234,a,.039,false)
      }
      if(fine) {
        g.pipe(steel,p(r-.029,.051),p(r+.024,.051),.017,6)
        shard(job,p(r-.113,.074),.038,i+j,marl,.571)
      }
    }
    for(const s of signs) {
      const x=c[0]+s*(r-.024)
      formedTube(g,bronze,[[x,h+.018,-.073],[x+s*.063,h+.087,-.063],[x+s*.063,h+.114,.094],[x,h+.024,.113]],.016,.032,7)
    }
  }
  // Narrow throat above the bays. The vanes stop short of the base to
  // admit cool air even when the upper louvers are closed against grit.
  const c:V=[0,0,-.079]
  g.turn(iron,c,[[.663,.08],[.786,.119],[.859,.176],[.904,.163],[.938,.113],[.896,0]],11,vertical)
  g.band(m.panel,c,.841,.917,.188,.117,.014,11,vertical)
  for(const s of signs) {
    g.loft(brick,[[.859,.123,.043,.026],[1.182,.216,.061,.036,.106,s*.074],
      [1.281,.213,.051,.028,.147,s*.081]],[s*.112,0,-.089],vertical)
    g.beam(m.inlay,[s*.167,.908,-.113],[s*.237,1.294,.179],.046,.044,.009)
    g.pipe(oxide,[s*.211,.098,-.118],[s*.177,1.208,-.132],.022,7)
  }
  for(let i=0;i<6;i++) {
    const t=i/5
    g.box(i===1?m.inlay:bronze,[0,.947+.243*t,.073+.118*t],[.29+.089*t,.023,.176],.008)
  }
  slab(g,clay,[0,1.288,.024],.538,.077,.483,.053)
  slab(g,iron,[0,1.325,.027],.496,.029,.446,.062)
  for(const s of signs) {
    const u=.246*s
    formedTube(g,m.inlay,[[u,.188,-.128],[u+.105*s,.296,-.217],[u+.047*s,.674,-.228],[u-.033*s,.971,-.14]],.017,.081,8)
    g.pipe(black,[s*.172,.956,.11],[s*.215,1.239,.246],.019,8)
    g.band(iron,[s*.156,1.297,.263],-.017,.021,.024,0,.003,7,forward)
    for(let i=0;i<4;i++)g.box(oxide,[s*.204,1.182+i*.039,.01],[.121,.027,.089],.008)
  }
  for(let j=0;j<9;j++) {
    const x=.041*(j-4)
    g.box(m.inlay,[x,1.337,-.033],[.029,.021,.176],.004)
    if(fine)g.box(iron,[x,1.341,.123],[.019,.013,.071])
  }
  for(let j=0;j<11;j++) {
    const a=tau*(j+.5)/11
    g.pipe(iron,radial(a,.346,.063),radial(a,.274,.243),.016,7)
    if(fine)g.pipe(zinc,radial(a,.323,.114),radial(a,.358,.114),.009,6)
  }
  g.box(m.inlay,[.021,.206,.313],[.216,.147,.126],.026)
  dial(job,[.021,.227,.371],.071)
  if(fine) {
    patina(job,[.041,0,-.032],.685,.278,.662,.285,n,.071,2.944,1.39,saltRime)
    stains(job,[.151,1.313,.2655],.128,.052,.813)
  }
}

export function sieve(job:Job) {
  if(job.ice)rack(job)
  else if(job.dry)windTower(job)
  else sling(job)
}
