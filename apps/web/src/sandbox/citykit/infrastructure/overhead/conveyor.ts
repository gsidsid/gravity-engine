/** One powered span. The end drums share the pitch of the carrying rollers.
 * The ends remain free for a host-mounted bridge roller. */
import { type V } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, line, gasket } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, chevrons, clip, cubic, grease, iron, number,
  pinhead, scuff, slip, spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt } from '../aging.ts'
import { motor } from '../yard/fittings.ts'
import { plate } from './build.ts'

function belt(a:Stock){
  const {g,m,fine,dust}=a,n=fine?20:8,y=3.403
  for(const s of signs){
    const angle=s>0?-Math.PI/2:Math.PI/2
    // The two runs and the half drums have the same section. The
    // roller forms the inside face over the full turn of the belt.
    g.turn(bitumen,[1.505*s,y,0],[[-.354,.097],[-.354,.141],[.354,.141],[.354,.097]],n/2,front,angle,angle+Math.PI)
    g.box(bitumen,[0,y+.119*s,0],[3.01,.044,.708])
    if(dust){
      for(let k=-7;k<=7;k++){
        const p:V=[k*.202,y+.155*s,0]
        g.box(k===2?rust:iron,p,[.062,.034,.678],a.cut*.24)
        if(fine&&s>0)for(const z of signs)pinhead(a,[p[0],p[1]+.017,z*.254],table,.012)
      }
      g.box(iron,[1.66*s,y,0],[.034,.062,.678],a.cut*.24)
    }else if(fine) {
      for(const j of signs)g.box(bluing,[0,y+.141*s,.314*j],[2.994,.003,.02])
      // Lapped splice in the fabric backing.
      g.box(m.tread,[-.619*s,y+.142*s,0],[.078,.004,.585])
      for(let j=-4;j<=4;j++)g.box(zinc,[-.614*s,y+.145*s,.062*j],[.051,.004,.034])
    }
  }
  for(let j=-5;j<=5;j++){
    const x=.301*j,p:V=[x,y,0]
    g.band(Math.abs(j)===5?iron:scuff,p,-.419,.417,.097,0,a.cut*.43,n,front)
    g.band(iron,p,-.548,.546,.038,0,0,8,front)
    if(fine)for(const s of signs) {
      const b=s>0?front:aft
      if(j===5&&s>0)continue
      if(Math.abs(j)===5) {
        stamp(a,m.tread,[x,y,.557*s],b,clip(.292,.174,.035),.045,.008)
        bearing(a,[x,y,.556*s],b,.078,zinc)
        for(const k of signs)bolt(a,[x+.111*k,y,.557*s],b,.019)
      }else{
        g.turn(zinc,p,[[.519,.044],[.526,.06],[.546,.059],[.554,.043],[.554,.036],[.542,.033]],10,b)
        pinhead(a,[x,y,(s>0?.546:-.548)],b,.026,slip)
      }
    }
  }
  motor(a,[1.505,y,.509],front,.143,.329,m.inlay)
}

/** The suspension stays outside the belt. Sealed box legs cradle the
 * heated tunnel, the quarry span hangs on triangulated struts and the
 * open mill line uses nuts and threaded draw rods in split trunnions. */
function hangers(a:Stock,s:number){
  const {g,m,cut,fine,frost,dust}=a,b=s>0?front:aft
  for(const j of signs){
    const x=1.091*j,z=.456*s
    plate(a,x,z,.328,.287)
    if(frost) {
      g.loft(m.frame,[[3.356,.055,.077,.016,.522*s],[4.043,.084,.087,.021,.526*s],
        [4.371,.063,.111,.019,z],[4.476,.074,.111,.016,z]],[x,0,0],upright)
      stamp(a,m.panel,[x,3.829,.614*s],b,clip(.143,.549,[.038,.038,.018,.018]),.053,.007)
    }else if(dust){
      g.band(iron,[x,4.361,0],.324,.626,.104,0,cut*.48,10,b)
      for(const k of signs)g.beam(k<0?iron:m.tread,[x,4.371,.53*s],
        [x+k*.309,3.445,.538*s],.077,.086,cut*.48)
      if(fine){
        bearing(a,[x,4.361,.622*s],b,.071,m.trim)
        g.beam(zinc,[x-.143,3.946,.523*s],[x+.143,3.946,.523*s],.034,.072,.006)
      }
    }else{
      g.pipe(slip,[x,3.43,z],[x,4.47,z],.031,fine?12:6)
      g.band(m.frame,[x,4.272,z],-.14,.217,.063,0,cut*.37,8,upright)
      g.beam(iron,[x,4.336,z],[j*.69,3.477,z],.047,.054,cut*.23)
      if(fine){
        for(const y of [4.108,4.176,3.592])g.band(zinc,[x,y,z],-.033,.029,.069,0,.006,6,upright)
        g.band(m.trim,[x,3.534,z],-.08,.033,.082,0,.007,10,upright)
      }
    }
    const p:V=[x,3.399,.595*s]
    stamp(a,dust?bluing:iron,p,b,clip(dust?.824:.174,.261,[.042,.042,.06,.032]),.11,.009)
    if(fine)for(const k of signs) {
      const q=spot(p,b,dust?.309*k:0,dust?.012:.071*k)
      bolt(a,q,b,.027)
      if(k<0)bleed(a,q,b,.045,.048,iron)
    }
  }
}

function tunnel(a:Stock) {
  const {g,m,cut,fine}=a
  for(const s of signs){
    const b=s>0?front:aft
    g.loft(m.panel,[[-1.706,.219,.051,.021],[1.706,.219,.051,.021]],[0,3.739,.417*s],across)
    for(let i=-1;i<=1;i++){
      const x=i*.659,p:V=[x,3.741,.497*s]
      bezel(a,p,b,.639,.351,.063,.075,.026,m.frame,m.inlay)
      if(!fine)continue
      if(i!==0){
        for(let j=0;j<6;j++)g.box(j===4&&i<0?zinc:m.trim,[x,3.628+.046*j,.481*s],[.526,.037,.048],.006)
        g.box(iron,[x,3.631,.509*s],[.188,.052,.04],.006)
      }else {
        stamp(a,iron,spot(p,b,0,0,.051),b,clip(.522,.242,.046),.096,.013)
        vents(a,spot(p,b,-.103,.006,.062),b,.222,.14,4,m.frame)
        tag(a,spot(p,b,.117,.018,.056),b,.171,'isolation')
        bleed(a,spot(p,b,.137,-.019,.051),b,.056,.082,iron,salt)
      }
    }
    g.beam(zinc,[-1.701,3.939,.429*s],[1.703,3.939,.429*s],.099,.087,cut*.48)
    if(fine){
      for(const j of signs){
        g.box(iron,[1.413*j,3.743,.47*s],[.327,.258,.053],.023)
        number(a,j<0?'C2':'12',[1.413*j,3.753,.4965*s],b,.104)
      }
      line(a,m.trim,[[-.191,3.812,.53*s],[-.199,4.042,.584*s],[-.19,4.149,.337*s],[-.19,4.148,0]],.021,.067)
    }
  }
  // Separate lift-off roof cassettes around a longitudinal heat exchanger.
  for(let k=-2;k<=2;k++){
    const x=.68*k
    g.loft(k===1?zinc:m.inlay,[[3.924,.477,.334,.031],[4.005,.445,.332,.034],
      [4.123,.151,.298,.041]],[x,0,0],upright)
  }
  g.band(iron,[0,4.122,0],-1.556,1.553,.122,0,cut,12,across)
  for(const j of [-1,0,1])g.band(m.panel,[.983*j,4.122,0],-.065,.068,.148,.109,cut*.62,12,across)
}

function quarry(a:Stock,s:number) {
  const {g,m,cut,fine}=a,b=s>0?front:aft
  // Tall overlapping cheek plates catch stone thrown off a flight.
  for(let k=-3;k<=3;k++){
    const x=.462*k
    g.beam(k===-2?bluing:m.frame,[x,3.442,.544*s],[x,3.813,.717*s],.064,.07,cut*.38)
    if(k===3)continue
    const p:V=[x+.231,3.671,.672*s]
    g.loft(k===-1?rust:k%2?m.tread:iron,[[-.157,.024,.22,.013,-.091],[.073,.032,.229,.017,.012],
      [.147,.019,.214,.013,.061]],p,[upright[0],b[0],b[1]])
    if(fine){
      for(const j of signs)pinhead(a,spot(p,b,.17*j,.071,.041),b,.019)
      g.box(iron,[x,3.752,.706*s],[.079,.103,.062],.009)
    }
  }
  g.box(m.trim,[0,3.812,.729*s],[3.329,.077,.083],cut*.45)
  g.box(rust,[0,3.62,.618*s],[3.37,.092,.071],cut*.39)
  if(fine) {
    patch(a,[.57,3.62,.6535*s],b,.313,.072)
    chevrons(a,[-1.429,3.812,.777*s],b,.34,.055,5)
  }
}

function mill(a:Stock,s:number){
  const {g,m,cut,fine}=a,b=s>0?front:aft,z=.46*s
  for(const i of [-2,-1,0,1,2])g.pipe(iron,[.692*i,3.511,z],[.692*i,3.712,z],.024,8)
  g.pipe(m.trim,[-1.658,3.677,z],[1.658,3.677,z],.028,fine?12:6)
  // Bolt-on side guides with relieved mouths at each transfer point.
  for(const k of signs){
    const p:V=[.593*k,3.631,.439*s]
    stamp(a,k>0?m.panel:iron,p,b,clip(.831,.147,[.064,.03,.028,.019]),.062,.009)
    if(fine)for(const j of signs)bolt(a,spot(p,b,.347*j,0),b,.018)
  }
  const box:V=[-.326,3.85,.539*s]
  g.box(iron,box,[.168,.269,.204],cut)
  g.box(m.inlay,[-.326,3.693,z],[.263,.107,.212],cut*.52)
  if(fine){
    bezel(a,[-.326,3.854,.651*s],b,.134,.208,.032,.048,.016,zinc,grease)
    pinhead(a,[-.326,3.881,.645*s],b,.037,m.glass)
    g.box(m.signal,[-.326,3.811,.646*s],[.049,.009,.011])
    bleed(a,[.809,3.441,.5275*s],b,.213,.145,m.frame)
    braid(a,cubic(box,[-.454,4.143,.619*s],[-.939,3.883,.518*s],[-1.09,4.207,z]),.018,gasket)
  }
}

export function conveyor(a:Stock){
  const {g,m,frost,dust,fine,cut}=a
  for(const s of signs){
    const z=.456*s,b=s>0?front:aft
    hangers(a,s)
    g.box(m.frame,[0,3.38,z],[3.422,.273,.143],cut)
    g.box(m.inlay,[0,3.493,z],[3.391,.086,.193],cut*.4)
    g.box(iron,[0,3.254,z],[3.328,.064,.187],cut*.37)
    if(dust)quarry(a,s)
    else if(!frost)mill(a,s)
    if(fine){
      const p:V=[.017,3.394,.566*s]
      stamp(a,dust?m.trim:m.frame,p,b,clip(.761,.184,[.049,.034,.018,.035]),.059,.008)
      tag(a,spot(p,b,-.167,.016,.005),b,.269,'warning')
      number(a,dust?'F3':frost?'C3':'R1',spot(p,b,.176,.005),b,.112,dust?carbon:scuff)
      for(const k of signs)pinhead(a,spot(p,b,.342*k,-.033),b,.015)
      const q:V=[.783,3.395,.572*s]
      stamp(a,zinc,q,b,clip(.1,.137,.018),.065,.006)
      g.band(iron,q,-.012,.021,.034,.009,.003,8,b)
      braid(a,cubic(q,[.502,3.226,.697*s],[.29,3.26,.58*s],[.327,3.417,.55*s]),.016,gasket)
      if(s>0)line(a,frost?m.trim:dust?copperOxide:bitumen,
        [[1.495,3.511,.683],[1.402,3.558,.749],[1.201,3.442,.712],[1.101,3.433,.561]],.022,.062)
      bleed(a,[1.103,3.281,.5495*s],b,.061,.047,iron,dust?rust:salt)
    }
  }
  if(frost)tunnel(a)
  belt(a)
}
