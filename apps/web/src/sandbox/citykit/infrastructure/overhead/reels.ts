/** Retractors mounted by the ceiling inspection hatch. A low outlet remains
 * within reach while the hose and spring cartridge stay above the aisle. */
import { type V, add, Y, along } from '../../../vessel/geometry.ts'
import { type Stock, upright, across, front, signs, gasket, line, oil } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, clip, cubic, ferrule, hinge, iron,
  pinhead, scuff, side, spot, stamp, table, underside, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, rust, salt } from '../aging.ts'
import { spring } from '../yard/fittings.ts'
import { plate } from './build.ts'

/** Valve barrel, knuckle guard, operating lever and adjustable fan tip.
 * Abrasive-cleaning handles have a second coupling for the grit hose. */
function lance(a:Stock,p:V) {
  const {g,m,frost,dust,fine,cut}=a,n=fine?16:8
  const body=dust?bluing:frost?m.inlay:iron
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.turn(body,p,[[-.08,.036],[-.029,.069],[.074,.061],[.113,.038],[.182,.034],[.194,0]],n,upright)
  g.band(m.trim,p,.053,.104,.067,.031,.007,n,upright)
  g.band(iron,p,.14,.217,.043,0,.007,n,upright)
  const bore=at(-.001,-.062,.021),tip=at(-.023,-.133,frost?.358:.276),axis=along(bore,tip)
  const length=Math.hypot(tip[0]-bore[0],tip[1]-bore[1],tip[2]-bore[2])
  g.pipe(frost?m.panel:bronzePatina,bore,tip,.031,n)
  g.band(body,tip,-.133,-.074,.053,0,.009,n,axis)
  g.band(iron,tip,-.087,-.021,.04,.022,.009,8,axis)
  g.band(zinc,tip,-.033,.001,.033,.021,.003,n,axis)
  g.band(bitumen,tip,-.012,.002,.02,0,0,n,axis)
  const butt=at(-.017,-.241,-.058)
  g.pipe(dust?carbon:gasket,at(0,-.049,0),butt,.038,n)
  line(a,m.trim,[at(0,-.079,.132),at(0,-.208,.104),butt],.013,.036)
  g.pipe(iron,at(.001,-.067,.057),at(-.016,-.161,.013),.014,n)
  g.band(m.frame,p,-.064,.001,.071,0,.009,10,front)
  if(fine) {
    ferrule(a,at(0,.19,0),Y,.026)
    for(const j of signs) {
      pinhead(a,at(.068*j,.015,.004),side(j),.018)
      g.pipe(zinc,at(.032*j-.005,-.112,-.021),at(.027*j-.011,-.192,-.042),.009,7)
    }
    g.band(copperOxide,bore,length*.537,length*.651,.056,.029,.006,10,axis)
    g.box(m.trim,at(.011,-.013,.018),[.137,.052,.106],cut*.33)
    if(dust) {
      g.pipe(bronzePatina,butt,at(-.076,-.242,-.057),.023,n)
      braid(a,cubic(at(-.076,-.242,-.057),at(-.159,-.211,-.047),at(-.173,.056,-.017),at(0,.068,0)),.014,bitumen)
    }
  }
}


function tundra(a:Stock){
  const {g,m,fine,cut}=a,n=fine?22:10
  plate(a,0,0,.579,.669)
  g.loft(m.inlay,[[3.404,.181,.157,.081],[3.608,.309,.371,.094],[4.103,.338,.493,.126],
    [4.313,.282,.451,.089],[4.501,.224,.237,.041]],[0,0,-.016],upright)
  // Hinged service door over the drum bearing. The feed exits through a
  // warm return shoe and a stainless anti-kink spring beneath it.
  for(const s of signs) {
    const b=s>0?front:aft
    const q:V=[0,3.97,.337*s-.016]
    stamp(a,m.panel,q,b,clip(.856,.697,[.181,.143,.069,.061]),.107,.017)
    g.band(m.inlay,q,-.027,.047,.243,0,.011,n,b)
    g.band(m.frame,q,.022,.071,.217,.121,.013,n,b)
    g.band(m.trim,q,.054,.082,.157,.047,.009,n,b)
    g.band(iron,q,.012,.093,.074,0,.009,n,b)
    for(const j of signs) {
      if(fine) {
        hinge(a,spot(q,b,.343*j,.089,-.004),b,.219)
        bolt(a,spot(q,b,.289*j,-.218),b,.019)
      }
    }
    if(fine){
      bearing(a,spot(q,b,0,0,.081),b,.098,bluing)
      for(let j=0;j<8;j++){
        const t=(j+.5)*Math.PI*.25
        bolt(a,spot(q,b,.178*Math.cos(t),.178*Math.sin(t),.07),b,.019)
      }
      bleed(a,spot(q,b,.239,.064),b,.054,.243,m.panel,salt)
      g.box(iron,[-.474*s,4.068,-.007],[.113,.312,.303],cut)
      vents(a,[-.543*s,4.071,-.007],side(-s),.18,.193,5,zinc)
    }
  }
  const cowl:V=[-.053,3.332,.023]
  g.box(m.frame,cowl,[.251,.261,.273],cut)
  g.band(iron,cowl,-.217,.069,.101,0,.014,n,upright)
  g.band(m.trim,cowl,-.201,-.136,.116,.081,.006,n,upright)
  spring(a,add(cowl,[0,-.193,0]),[-.053,2.741,.023],.063,9,m.trim)
  g.pipe(m.inlay,[-.053,3.176,.023],[-.053,2.431,.023],.037,n)
  g.band(m.panel,[-.053,2.714,.023],-.106,.049,.077,0,.013,n,upright)
  line(a,bitumen,[[-.143,4.426,.168],[-.36,4.394,.249],[-.413,4.113,.091]],.031,.071)
  lance(a,[-.053,2.281,.023])
}

function reclaim(a:Stock){
  const {g,m,fine,cut}=a,n=fine?26:12,c:V=[-.099,3.992,-.073]
  // Horizontal capstan on an oil seal. Two idlers turn a tangential feed
  // downward, clear of the hand lever and the chain-adjustment bolts.
  g.band(iron,c,.389,.608,.157,0,.013,n,upright)
  g.band(m.trim,c,.514,.6,.224,.077,.009,n,upright)
  g.band(bluing,c,-.334,.437,.113,0,.011,n,upright)
  g.band(m.tread,c,-.173,.175,.297,0,.014,n,upright)
  for(const s of signs){
    const p=add(c,[0,.197*s,0])
    g.band(iron,p,-.034,.047,.41,.337,.013,n,upright)
    g.band(m.trim,p,-.04,.036,.161,.087,.016,n,upright)
    for(let j=0;j<7;j++){
      const t=2*Math.PI*(j+.033)/7
      const at=(r:number,h:number)=>spot(p,table,r*Math.cos(t),r*Math.sin(t),h)
      g.beam(j===3?rust:m.inlay,at(.126,0),at(.361,.016),.042,.067,cut*.47)
      if(fine)bolt(a,at(.371,s>0?.047:-.034),s>0?table:underside,.017)
    }
  }
  const steps=fine?114:56
  const coil=Array.from({length:steps+1},(_,j):V=>{
    const t=j/steps,phi=(1-t)*14*Math.PI+.51
    return add(c,[.317*Math.sin(phi),.134-.264*t,.317*Math.cos(phi)])
  })
  braid(a,coil,.021,carbon,fine?7:5)
  const q:V=[.382,3.831,.164]
  for(const s of signs){
    g.band(iron,add(q,[.081*s,0,0]),-.098,.086,.067,0,.011,n,front)
    if(fine)bearing(a,add(q,[.081*s,0,.083]),front,.049,m.trim)
  }
  g.box(iron,add(q,[0,0,-.109]),[.343,.148,.064],cut)
  g.beam(m.trim,[.404,3.829,.068],[.18,4.374,-.083],.067,.083,cut*.46)
  g.box(iron,[.06,4.37,-.082],[.402,.093,.143],cut)
  const p:V=[.261,2.281,.109]
  braid(a,cubic(coil[steps],[.134,3.888,.207],[.32,3.77,.141],q),.023,gasket)
  braid(a,cubic(q,[.389,3.243,.163],[.217,3.096,.077],add(p,[0,.133,0])),.024,gasket)
  g.band(iron,[.286,2.841,.116],-.051,.067,.057,0,.012,n,upright)
  if(fine){
    g.band(m.trim,c,-.374,-.283,.153,0,.011,n,upright)
    bearing(a,add(c,[0,-.37,0]),underside,.122,iron)
    line(a,bronzePatina,[[.004,4.43,-.139],[.143,4.29,-.264],[.131,4.242,-.251]],.024,.048)
    braid(a,cubic(add(q,[0,-.049,-.046]),[.272,3.739,-.123],[.324,3.249,.141],[.327,3.193,.116]),.013,rust)
  }
  lance(a,p)
}

export function hose(a:Stock){
  if(a.frost)return tundra(a)
  if(a.dust)return reclaim(a)
  const {g,m,fine,cut}=a,n=fine?24:10
  plate(a,0,0,.817,.517)
  const c:V=[0,3.936,-.05]
  g.band(iron,c,-.438,.422,.084,0,.011,n,across)
  g.band(oil,c,-.308,.309,.239,0,.011,n,across)
  for(const s of signs){
    const x=s*.344,p=add(c,[x,0,0]),b=side(s)
    g.beam(m.frame,[x,4.5,.063],p,.136,.086,cut*.51)
    g.beam(iron,p,[x,3.556,.23],.093,.063,cut*.49)
    g.band(m.inlay,p,-.057,.053,.359,.239,.013,n,across)
    g.band(zinc,p,-.019,.016,.379,.333,.009,n,across)
    for(let j=0;j<5;j++){
      const t=j*.4*Math.PI
      const at=(r:number)=>spot(p,b,r*Math.cos(t),r*Math.sin(t))
      g.beam(m.frame,at(.113),at(.286),.071,.069,cut*.47)
      if(fine)pinhead(a,spot(at(.315),b,0,0,.054),b,.019)
    }
    g.band(m.trim,p,-.071,.077,.142,.066,.013,n,b)
    if(fine)bearing(a,spot(p,b,0,0,.07),b,.13,m.inlay)
  }
  g.pipe(iron,[.381,3.936,-.05],[.472,3.936,-.05],.041,n)
  g.beam(m.inlay,[.467,3.936,-.05],[.467,3.76,-.212],.053,.044,cut*.44)
  g.pipe(bitumen,[.447,3.764,-.211],[.599,3.764,-.211],.029,n)
  const wind:V[]=[]
  for(let i=0;i<=(fine?160:70);i++){
    const u=i/(fine?160:70),t=u*20*Math.PI
    wind.push(add(c,[-.254+.506*u,-.256*Math.sin(t),.256*Math.cos(t)]))
  }
  braid(a,wind,.024,gasket,fine?7:5)
  g.box(m.frame,[0,3.524,.234],[.771,.117,.142],cut)
  for(const s of signs)g.pipe(scuff,[-.379,3.531,.219+.079*s],[.371,3.531,.219+.079*s],.032,fine?10:6)
  const q:V=[.177,2.277,.152]
  braid(a,cubic([.252,3.941,.206],[.253,3.36,.214],[.158,2.879,.166],add(q,[0,.152,0])),.024,gasket,fine?9:6)
  lance(a,q)
  if(fine){
    g.band(m.accent,[.18,2.647,.162],-.027,.071,.057,.022,.009,n,upright)
    for(const x of [-.306,.31])g.box(zinc,[x,3.542,.258],[.036,.091,.237],.006)
    line(a,copperOxide,[[-.433,3.941,-.048],[-.483,4.007,-.076],[-.441,4.367,-.118],[-.292,4.498,-.118]],.026,.038)
    g.box(iron,[-.379,4.242,-.108],[.12,.168,.142],.011)
    bolt(a,[-.439,4.24,-.079],side(-1),.027)
  }
}
