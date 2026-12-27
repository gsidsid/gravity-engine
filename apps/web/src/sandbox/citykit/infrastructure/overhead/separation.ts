/** Blowdown hardware. Dirty liquid from either branch enters a check
 * valve before meeting the common purge. The purge axis is conserved. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, line, gasket } from '../stock.ts'
import {
  aft, bolt, bronzePatina, clip, hinge, iron, pinhead,
  scuff, side, spot, stamp, table, tag, underside, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, copperOxide, patch, rust, salt, tangent } from '../aging.ts'
import { isolator, manometer } from './pressure.ts'
import { motor } from '../yard/fittings.ts'

function strainer(a:Stock,s:number) {
  const {g,m,fine,cut}=a,n=fine?22:10
  const x=s*.341,z=s*.307,p:V=[x,4.773,z],b=s===1?front:aft
  g.band(m.inlay,[x,5.174,z],-.224,.237,.223,0,.019,n,across)
  for(const j of signs)g.band(zinc,[x,5.174,z],.153,.207,.259,.198,.009,n,side(j))
  // Individual cast mud pots, inspection tubes and four tie rods. The
  // housing narrows onto a cut-off cock that can be drained under load.
  g.turn(m.frame,p,[[-.421,.067],[-.365,.131],[-.313,.229],[-.24,.264],[.114,.264],[.224,.193],[.303,.142],[.447,.143]],n,upright)
  for(const y of [-.243,.073]){
    g.band(iron,p,y-.053,y+.043,.308,.229,.009,n,upright)
    g.band(zinc,p,y-.018,y+.003,.322,.289,.003,n,upright)
  }
  for(const j of signs)for(const k of signs) {
    const foot=add(p,[.203*j,-.275,.207*k])
    g.band(m.trim,foot,-.031,.416,.024,0,.004,n,upright)
    if(fine) {
      bolt(a,add(foot,[0,-.022,0]),underside,.029)
      bolt(a,add(foot,[0,.391,0]),table,.023)
    }
  }
  const gauge=spot(p,b,0,-.083,.289)
  g.band(m.glass,gauge,-.169,.161,.043,0,.004,n,upright)
  for(const j of signs)g.band(bronzePatina,gauge,.141*j-.047,.141*j+.041,.064,0,.006,n,upright)
  if(fine) {
    for(let j=-3;j<=3;j++)g.pipe(scuff,spot(gauge,b,-.026,.026*j,.038),spot(gauge,b,j%2?.013:.031,.026*j,.038),.005,6)
    const panel=spot(p,b,.099,-.063,.25)
    stamp(a,m.inlay,panel,b,clip(.071,.197,.014),.057,.003)
    bleed(a,spot(panel,b,.021,.078),b,.029,.126,m.inlay,copperOxide)
    for(const j of signs) {
      const xj=x+.18*j
      line(a,copperOxide,[[xj,5.248,z+.141*s],[xj,5.583,z+.192*s],[xj,5.612,z-.241*s],[xj,5.226,z-.173*s]],.019,.064)
    }
  }
  isolator(a,[x,5.361,z],table,.154,m.trim)
  if(fine) {
    const spool:V=[-.217*s,5.174,.315*s]
    g.band(iron,spool,-.067,.066,.206,.169,.011,n,across)
    g.band(m.trim,spool,-.041,.026,.214,.182,.008,n,across)
    g.box(iron,spot(spool,b,0,-.054,.201),[.081,.094,.046],.007)
    pinhead(a,spot(spool,b,0,-.057,.224),b,.022)
  }
  const foot:V=[x,4.342,z]
  g.band(iron,foot,-.076,.111,.113,0,.012,n,upright)
  g.pipe(m.trim,foot,[.051*s,4.221,.044*s],.071,n)
  if(s===1)g.band(iron,[0,4.221,0],-.048,.063,.107,0,.007,n,upright)
  if(fine) {
    g.band(bluing,foot,-.021,.053,.133,.067,.009,6,upright)
    manometer(a,spot([x,5.174,z],b,.056,.062,.293),b,.087)
    g.box(iron,spot([x,5.174,z],b,.053,.054,.211),[.109,.127,.104],cut*.53)
  }
}

function defrost(a:Stock) {
  const {g,m,fine,cut}=a
  // Two parallel duplex filter trays slide into a common insulated chest
  // under the pipes. Ceramic heater plates slope back to a drainage valley.
  g.loft(m.inlay,[[4.239,.212,.341,.093],[4.443,.527,.762,.084],
    [4.937,.597,.802,.133],[5.364,.58,.779,.123],[5.579,.362,.601,.081]],[0,0,0],upright)
  g.loft(m.frame,[[5.508,.42,.641,.063],[5.652,.431,.689,.061],[5.734,.253,.581,.043]],[0,0,0],upright)
  g.box(iron,[0,5.612,0],[.186,.547,.621],cut)
  g.box(m.panel,[0,5.871,0],[1.846,.213,.571],cut)
  for(const s of signs){
    const b=s===1?front:aft
    g.box(m.frame,[.744*s,5.858,0],[.178,.237,.603],cut)
    const q:V=[0,5.069,.607*s]
    stamp(a,m.panel,q,b,clip(1.244,.607,[.059,.113,.062,.043]),.116,.015)
    const at=(u:number,v:number,d=0)=>spot(q,b,u,v,d)
    stamp(a,m.frame,at(-.201,.011,.031),b,clip(.696,.367,.047),.061,.011)
    for(let j=0;j<5;j++)g.box(j===4?m.trim:m.inlay,at(-.441+j*.117,.008,.044),[.094,.311,.047],cut*.46)
    g.box(m.trim,at(.367,.041,.026),[.328,.238,.117],cut)
    g.box(iron,at(0,-.415,.008),[1.227,.239,.204],cut)
    for(const j of signs){
      g.box(m.trim,at(.293*j,-.413,.121),[.561,.167,.053],cut*.56)
      if(fine) {
        g.box(gasket,at(.298*j,-.414,.146),[.296,.068,.016],.003)
        for(const k of signs)pinhead(a,at(.294*j+.227*k,-.416,.1475),b,.019)
      }
    }
    if(fine) {
      vents(a,at(.363,.061,.102),b,.238,.136,4,iron)
      for(const j of signs)hinge(a,at(.589*j,.013,.01),b,.261)
      bleed(a,at(-.38,-.134),b,.073,.15,m.panel,salt)
      tag(a,at(.301,-.163,.004),b,.219,'pressure')
      line(a,bitumen,[[.593*s,5.296,.551*s],[.623*s,5.571,.514*s],[.741*s,5.709,.393*s],[.739*s,5.814,.279*s]],.024,.059)
    }
  }
  for(const s of signs) {
    const b=side(s)
    const q:V=[.823*s,4.697,0]
    stamp(a,m.frame,q,b,clip(.683,.426,[.073,.027,.082,.038]),.116,.015)
    stamp(a,m.trim,spot(q,b,-.058,-.009,.021),b,clip(.418,.257,.048),.031,.008)
    if(fine) {
      vents(a,spot(q,b,-.054,-.011,.039),b,.277,.141,4,iron)
      for(const j of signs)bolt(a,spot(q,b,.241,.127*j),b,.026)
      bleed(a,spot(q,b,.237,.119),b,.043,.171,m.frame,salt)
      g.box(iron,[.348*s,4.364,0],[.053,.187,.579],.009)
      for(const j of signs)pinhead(a,[.349*s,4.2705,j*.131],underside,.015)
    }
  }
  g.band(iron,[0,4.242,0],-.074,.103,.192,0,.009,14,upright)
  if(fine) {
    const q:V=[0,4.262,0]
    g.band(bluing,q,-.022,.053,.208,.161,.011,10,upright)
    for(const x of [-.514,-.267,.267,.514])g.box(m.inlay,[x,5.89,.018],[.068,.263,.58],.009)
  }
}

function hydrocyclone(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?24:10
  const p:V=[0,4.912,0]
  // Keep the working mains out of the grit stream. Two vaulted bypasses
  // straddle the centrifugal separator and feed its sand traps on tangents.
  for(const s of signs) {
    const z=.314*s,b=s>0?front:aft
    line(a,s===1?m.tread:bluing,[
      [-.782,5.174,z],[-.593,5.174,z],[-.456,5.817,z],[.459,5.817,z],[.589,5.174,z],[.771,5.174,z],
    ],.148,.16)
    for(const j of signs) {
      g.band(iron,[.733*j,5.174,z],-.063,.074,.214,0,.009,n,across)
      if(fine)g.band(m.trim,[.733*j,5.174,z],-.029,.031,.227,.19,.007,n,across)
    }
    const flange:V=[s*.612,5.021,z]
    line(a,bronzePatina,[[.672*s,5.186,z],[.648*s,4.871,.442*s],[.261*s,4.924,.447*s]],.073,.13)
    g.band(iron,flange,-.119,.116,.103,0,.009,n,upright)
    g.band(zinc,[0,5.817,z],-.102,.052,.188,.118,.009,n,across)
    if(fine) {
      g.band(m.trim,flange,-.042,.036,.131,.071,.009,6,upright)
      line(a,copperOxide,[[.648*s,5.019,.359*s],[.68*s,4.889,.615*s],[.372*s,4.836,.649*s],[.208*s,4.897,.42*s]],.023,.074)
      g.band(iron,p,.351,.486,.173,0,.017,n,b)
    }
  }
  g.turn(m.inlay,p,[[-.693,.091],[-.611,.177],[-.247,.451],[-.139,.494],[.267,.494],[.391,.406],[.412,.177],[.429,0]],n,upright)
  g.band(iron,p,.298,.367,.532,.367,.009,n,upright)
  g.band(bluing,p,-.149,-.079,.519,.416,.012,n,upright)
  g.band(m.trim,p,-.581,-.517,.259,.168,.011,n,upright)
  g.band(iron,p,-.724,-.608,.129,0,.011,n,upright)
  for(let j=0;j<8;j++){
    const t=(j+.5)*Math.PI/4
    const at=(r:number,y:number)=>spot(p,upright,r*Math.cos(t),r*Math.sin(t),y)
    g.beam(j===5?rust:m.tread,at(.219,-.553),at(.482,-.182),.064,.041,cut*.41)
    if(fine) {
      bolt(a,at(.473,.367),table,.023)
      g.pipe(iron,at(.494,.319),at(.492,-.168),.017,8)
    }
  }
  g.pipe(iron,[0,5.29,0],[0,5.574,0],.147,n)
  g.box(iron,[0,5.55,0],[.203,.111,.686],cut)
  if(fine) {
    motor(a,[0,5.527,0],table,.106,.331,m.tread)
    const panel=tangent(p,upright,.494,n,1,.093)
    bleed(a,panel.c,panel.axes,panel.w*.71,.147,m.inlay,rust)
    g.box(m.trim,[-.054,4.972,.494],[.304,.198,.092],.014)
    patch(a,[-.05,4.969,.54],front,.199,.147)
  }
}

export function drain(a:Stock){
  const {g,m,frost,dust,fine}=a,n=fine?20:10,p:V=[0,4.121,0]
  if(frost)defrost(a)
  else if(dust)hydrocyclone(a)
  else for(const s of signs)strainer(a,s)
  g.band(zinc,p,0,.223,.069,0,.006,n,upright)
  g.band(iron,p,.011,.081,.118,.052,.011,n,upright)
  if(fine) {
    g.band(m.trim,p,.037,.054,.126,.089,.002,12,upright)
    for(let i=0;i<6;i++){
      const t=i*Math.PI/3
      pinhead(a,spot(p,underside,.089*Math.cos(t),.089*Math.sin(t),-.011),underside,.014)
    }
  }
}
