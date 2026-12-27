/** Manifold actuators and instrumentation. The shared span gauge ends at
 * the body flanges. Each actuator has its own load path and service side. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, upright, across, front, signs, gasket, line } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, bronzePatina, clip, hinge, iron,
  number, pinhead, side, slip, spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, copperOxide, patch, rust, salt } from '../aging.ts'
import { spring } from '../yard/fittings.ts'
import { isolator, manometer } from './pressure.ts'

/** Two diaphragm actuators share a pilot accumulator. Each spindle still
 * has clearance to travel through the cover, including at full lift. */
function bellows(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:12
  const header:V=[0,5.932,0]
  g.turn(m.inlay,header,[[-.893,0],[-.873,.134],[-.716,.199],[.673,.199],[.796,.164],[.833,.042],[.833,0]],n,across)
  for(const s of signs){
    const x=.37*s,b=s>0?front:aft,p:V=[x,5.668,.317*s]
    const at=(u:number,v:number,d:number)=>spot(p,b,u,v,d)
    g.turn(m.panel,p,[[-.431,.148],[-.331,.207],[-.251,.192],[-.203,.287],[-.117,.317],[.047,.317],[.202,.213],[.233,.128],[.233,0]],n,upright)
    g.band(m.frame,p,-.119,.027,.347,.291,.011,n,upright)
    g.band(m.trim,p,-.069,-.016,.364,.303,.007,n,upright)
    g.band(iron,p,.135,.399,.104,0,.011,n,upright)
    g.band(zinc,p,.233,.359,.133,.088,.009,n,upright)
    g.band(iron,header,.617,.729,.217,.134,.011,n,side(s))
    g.box(m.frame,[x,5.821,0],[.316,.205,.31],cut)
    line(a,bluing,[at(0,.318,.086),at(.296,.344,.201),at(.41,.214,.139),at(.411,.207,-.321)],.04,.083)
    g.box(m.inlay,at(0,-.283,.183),[.439,.211,.268],cut)
    const q=at(0,-.278,.347)
    bezel(a,q,b,.317,.182,.037,.046,.023,m.frame,m.glass)
    if(fine){
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6+.109
        bolt(a,spot(p,table,.314*Math.cos(t),.314*Math.sin(t),.027),table,.019)
      }
      g.box(m.trim,at(.031,-.281,.339),[.142,.032,.011],.004)
      bleed(a,at(-.13,.037,.279),b,.068,.113,m.panel,salt)
      for(const j of signs)g.band(zinc,p,.076+j*.028,.086+j*.028,.327-.022*(j+1),.216,.002,n,upright)
      g.box(iron,[.11*s,5.938,.217*s],[.069,.113,.137],.009)
    }
  }
}

/** Split mechanical interlock. One drive shaft carries both valve dogs
 * in the salvage district. A long, weighted arm can close both together. */
function dog(a:Stock){
  const {g,m,fine,cut}=a,n=fine?20:10
  const p:V=[-.202,5.567,0]
  g.band(iron,p,-.672,.659,.071,0,.009,n,front)
  for(const s of signs){
    const b=s===1?front:aft
    const q=add(p,[0,0,.42*s])
    g.box(bluing,[-.201,5.414,.349*s],[.278,.389,.357],cut)
    g.band(m.tread,q,-.109,.117,.249,0,.013,n,b)
    g.band(iron,q,.037,.161,.244,.174,.013,n,b)
    g.band(m.trim,q,.131,.178,.256,.204,.009,n,b)
    g.beam(m.inlay,[.384,5.17,.315*s],[-.131,5.542,.369*s],.127,.117,cut)
    if(fine){
      bearing(a,spot(q,b,0,0,.24),b,.094,iron)
      for(let j=0;j<9;j++){
        const t=j*Math.PI*2/9
        bolt(a,spot(q,b,.231*Math.cos(t),.231*Math.sin(t),.178),b,.014)
        g.pipe(j===1?rust:iron,spot(q,b,.266*Math.cos(t),.266*Math.sin(t),-.041),spot(q,b,.266*Math.cos(t),.266*Math.sin(t),.132),.027,7)
      }
    }
  }
  const tip:V=[.676,6.014,.622]
  g.beam(m.trim,[-.268,5.552,.622],tip,.097,.086,cut*.67)
  g.box(iron,tip,[.287,.163,.14],cut)
  g.box(m.tread,[.689,5.978,.593],[.171,.309,.182],cut)
  g.beam(m.tread,[-.202,5.567,-.607],[.433,5.939,-.614],.091,.097,cut*.61)
  spring(a,[.429,5.935,-.614],[.572,5.238,-.461],.056,11,bluing)
  g.beam(iron,[.433,5.939,-.614],[.667,6.014,.58],.057,.067,cut*.4)
  if(fine){
    patch(a,[.683,5.962,.684],front,.094,.169,rust)
    g.pipe(zinc,[.683,5.97,.544],[.681,6.132,.548],.024,8)
    line(a,copperOxide,[[-.637,5.249,.411],[-.731,5.634,.469],[-.416,5.737,.427],[-.343,5.614,.446]],.026,.096)
  }
}

export function valve(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?20:10
  for(const s of signs){
    const c:V=[dust?.211:.366*s,5.174,s*.315],b=s===1?front:aft
    g.turn(m.frame,c,[[-.393,.166],[-.351,.237],[-.227,.212],[-.034,.28],[.172,.263],[.284,.224],[.332,.249],[.377,.166]],n,across)
    for(const j of signs){
      g.band(iron,c,j*.241-.036,j*.241+.043,.267,.188,.011,n,across)
      if(fine) {
        for(let k=0;k<8;k++){
          const t=(k+.14)*Math.PI*.25
          pinhead(a,spot(c,side(j),.234*Math.cos(t),.234*Math.sin(t),j===1?.284:.277),side(j),.018)
        }
      }
    }
    if(frost||dust)continue
    g.band(m.trim,c,.153,.387,.169,.059,.017,n,upright)
    isolator(a,add(c,[0,.352,0]),table,.237,m.accent)
    for(const j of signs) {
      const x=c[0]+.144*j
      g.pipe(zinc,[x,5.456,c[2]],[x,5.721,c[2]],.022,n)
      g.beam(iron,[x,5.71,c[2]],[c[0]+.033*j,5.736,c[2]],.041,.054,cut*.27)
    }
    const q=add(c,[0,.754,0])
    g.pipe(slip,add(q,[0,-.109,0]),add(q,[0,.137,0]),.024,12)
    const tap:V=[-.356*s,5.181,.315*s]
    line(a,copperOxide,[add(tap,[0,0,.138*s]),add(tap,[0,.421,.131*s]),[.093*s,5.601,.446*s],[.137*s,5.265,.452*s]],.036,.087)
    manometer(a,add(tap,[0,.348,.276*s]),b,.127)
    if(fine){
      for(let i=0;i<7;i++)g.band(iron,q,.017*i,.017*i+.007,.028,.019,0,10,upright)
      g.band(zinc,tap,-.082,.061,.218,.169,.009,n,across)
      const pad=add(c,[0,-.023,.267*s])
      stamp(a,iron,pad,b,clip(.293,.148,.041),.099,.006)
      tag(a,add(pad,[0,0,.004*s]),b,.174,'pressure')
    }
  }
  if(frost)bellows(a)
  else if(dust)dog(a)
}

/** Cold-climate ultrasonic saddle, bolted around an unbroken pressure
 * spool. Ceramic acoustic shoes face each other across the measured path. */
function ultrasonic(a:Stock){
  const {g,m,fine,cut}=a,n=fine?20:10
  for(const s of signs){
    const z=.315*s,b=s>0?front:aft
    const q:V=[0,5.174,z]
    g.turn(m.inlay,q,[[-.702,.144],[-.609,.201],[-.478,.287],[.471,.287],[.597,.203],[.689,.159]],n,across)
    g.box(iron,[0,5.514,z],[.771,.186,.399],cut)
    for(const j of signs){
      const x=.446*j
      g.band(zinc,q,x-.047,x+.073,.303,.223,.009,n,across)
      const p:V=[x,5.271,.613*s]
      stamp(a,m.panel,p,b,clip(.23,.451,[.043,.041,.082,.033]),.273,.011)
      g.band(m.frame,p,-.076,.043,.093,0,.013,n,b)
      line(a,m.trim,[add(p,[0,.117,-.043*s]),[x,5.686,.52*s],[x*.73,5.728,.31*s]],.043,.074)
      if(fine) {
        bearing(a,spot(p,b,0,0,.043),b,.067,iron)
        pinhead(a,spot(p,b,0,.164),b,.019)
      }
    }
  }
  g.loft(m.panel,[[5.477,.427,.572,.103],[5.744,.546,.678,.136],[5.969,.438,.57,.068],[6.049,.279,.421,.034]],[0,0,0],upright)
  const q:V=[.014,5.777,.57]
  bezel(a,q,front,.874,.251,.046,.127,.031,iron,m.glass)
  g.box(m.inlay,[0,5.724,-.512],[.903,.243,.141],cut)
  for(const x of [-.306,.294])g.box(m.trim,[x,6.018,0],[.088,.121,.719],cut*.63)
  if(fine){
    number(a,'0112',spot(q,front,-.119,.017,-.01426),front,.123)
    for(let j=0;j<5;j++)g.box(j===2?m.signal:m.trim,spot(q,front,.192+.034*j,-.017,-.011),[.018,.06+.013*j,.012],.003)
    vents(a,[0,5.722,-.603],aft,.661,.142,7,zinc)
    bleed(a,[.476,5.809,.477],front,.067,.226,m.panel,salt)
    for(const s of signs) {
      const p:V=[.665*s,5.732,0]
      stamp(a,m.frame,p,side(s),clip(.518,.213,.033),.116,.008)
      hinge(a,spot(p,side(s),-.181,0,.009),side(s),.131)
    }
  }
}

/** Dry differential totalizer with exposed drive. The meter rollers
 * advance from the diaphragm cam. The idler keeps the take-up line taut. */
function totalizer(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:12
  const shaft:V=[-.286,5.567,0]
  g.band(iron,shaft,-.568,.571,.239,0,.014,n,front)
  for(const s of signs){
    const b=s===1?front:aft
    const mount:V=[-.203,5.411,.299*s]
    g.box(m.frame,mount,[.476,.259,.431],cut)
    g.band(m.trim,shaft,.313,.434,.279,.17,.012,n,b)
    g.band(m.inlay,shaft,.421,.506,.344,.229,.011,n,b)
    g.band(iron,shaft,.491,.614,.351,.271,.009,n,b)
    for(let i=0;i<8;i++) {
      const t=i*.25*Math.PI+.093
      const at=(r:number)=>spot(shaft,b,r*Math.cos(t),r*Math.sin(t),.557)
      g.beam(i===3?rust:m.trim,at(.117),at(.307),.057,.061,cut*.41)
      if(fine)bolt(a,spot(shaft,b,.318*Math.cos(t),.318*Math.sin(t),.614),b,.018)
    }
    g.band(bluing,shaft,.504,.629,.169,0,.017,n,b)
    if(fine)bearing(a,spot(shaft,b,0,0,.628),b,.112,iron)
    g.pipe(m.trim,[.165,5.128,.32*s],[.361,5.607,.317*s],.066,n)
    line(a,copperOxide,[[.531,5.183,.421*s],[.55,5.883,.382*s],[.177,5.858,.301*s],[.152,5.658,.183*s]],.047,.076)
  }
  const q:V=[.314,5.612,.427]
  g.box(bluing,add(q,[0,0,-.203]),[.579,.351,.547],cut)
  g.box(iron,[.321,5.667,-.311],[.409,.323,.537],cut)
  for(let i=0;i<4;i++){
    const p=add(q,[.13*(i-1.5),0,.069])
    g.band(i===3?bronzePatina:iron,p,-.061,.06,.139,0,.011,12,across)
    if(fine) {
      const z=.139*Math.cos(Math.PI/12)
      const b:[V,V,V]=[[0,.258819,.965926],[1,0,0],[0,.965926,-.258819]]
      number(a,'2031'[i],spot(p,b,0,0,z),b,.078)
    }
  }
  g.box(m.trim,[.31,5.769,.532],[.597,.069,.329],cut*.37)
  if(fine) {
    patch(a,[.329,5.657,-.5795],aft,.197,.188)
    line(a,bitumen,[[.49,5.59,-.286],[.676,5.57,-.166],[.617,5.237,.193]],.027,.057)
  }
}

export function meter(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?18:8
  if(frost)return ultrasonic(a)
  for(const s of signs) {
    const z=.315*s
    g.band(m.inlay,[0,5.174,z],-.466,.469,.229,.173,.008,n,across)
    for(const b of signs) {
      const x=b*.327
      g.pipe(zinc,[x,5.174,z],[x,5.174,z+.236*s],.062,n)
      g.band(iron,[x,5.174,z],-.047,.041,.25,.21,.008,n,across)
      if(fine)g.band(gasket,[x,5.174,z],-.017,.021,.26,.216,.004,n,across)
    }
    if(dust)continue
    const b=s>0?front:aft
    const q:V=[0,5.771,.615*s]
    line(a,bronzePatina,[[-.327,5.174,z+.214*s],[-.327,5.716,z+.224*s],[.327,5.717,z+.224*s],[.327,5.174,z+.214*s]],.034,.073)
    g.box(iron,[0,5.597,.371*s],[.332,.412,.233],cut)
    g.box(m.trim,[0,5.713,.49*s],[.739,.143,.088],cut)
    manometer(a,q,b,.261)
    for(const j of signs) {
      const x=.458*j
      g.pipe(m.trim,[x,5.216,z+.068*s],[x,5.946,z+.119*s],.032,n)
      g.band(m.glass,[x,5.555,z+.116*s],-.209,.302,.056,.021,.009,n,upright)
      g.box(m.frame,[x*.811,5.742,.43*s],[.19,.089,.101],cut*.59)
      for(const y of [5.339,5.871])g.band(iron,[x,y,z+.115*s],-.041,.038,.077,0,.009,n,upright)
      if(fine)for(let k=0;k<9;k++){
        const y=5.413+.043*k
        g.pipe(zinc,[x-.019,y,.484*s],[x+(k%3===0?.038:.016),y,.485*s],.006,7)
      }
    }
  }
  if(dust)totalizer(a)
  else{
    g.box(m.trim,[0,5.586,0],[.241,.093,.967],cut)
    if(fine)tag(a,[0,5.636,0],table,.219,'pressure')
  }
}
