import { type V, type Axes, add, mul, roll, sub, unit } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, down, socket, gasket, line } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,chevrons,clip,cubic,ferrule,hinge,iron,pinhead,scuff,
  rotated,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,copperOxide,patch,rust,salt,tangent } from '../aging.ts'
import { splitters } from './attenuator.ts'
import { membrane, hem } from '../skins.ts'
import { motor, spring } from '../yard/fittings.ts'
import { breaker, exchanger } from './heat.ts'
import { curbs, roof, supports } from './curbs.ts'

/** Folded curb around an open shaft. The vapour barrier returns on the
 * horizontal lip. Fasteners sit outside the aperture. */
function throat(a:Stock,w:number,d:number,h:number){
  const {g,m,fine,cut}=a
  for(const s of signs){
    const x=s*w*.5,z=s*d*.5
    g.box(m.frame,[x,h*.5+.02,0],[.116,h-.04,d+.124],cut*.41)
    g.box(iron,[0,h*.5+.02,z],[w-.116,h-.04,.114],cut*.36)
    g.box(m.inlay,[x,h,0],[.187,.083,d+.191],cut*.32)
    g.box(m.inlay,[0,h-.005,z],[w-.142,.076,.18],cut*.32)
    g.box(m.tread,[x,.042,0],[.273,.084,d+.295],cut*.58)
    g.box(m.tread,[0,.046,z],[w-.273,.092,.291],cut*.54)
    if(fine){
      g.box(gasket,[x,h+.044,0],[.092,.021,d+.139],.003)
      g.box(gasket,[0,h+.033,z],[w-.087,.024,.111],.003)
      const b=s>0?front:aft,q:V=[0,.211,z+.057*s]
      stamp(a,m.inlay,spot(q,b,0,0,.017),b,clip(w*.87,.192,.016),.047,.004)
      const cheek:V=[x+.058*s,.19,0]
      for(const t of signs){
        const u=w*.296*t
        g.box(iron,spot(q,b,u,.031,.026),[.059,h*.674,.067],.006)
        bolt(a,spot(q,b,u,.043,.0595),b,.017)
        bolt(a,spot(cheek,side(s),d*.372*t,.01),side(s),.021)
      }
      bleed(a,spot(q,b,-.219*w,.087,.017),b,.111,.146,m.inlay,a.frost?salt:carbon)
      patch(a,spot(q,b,.147*w,-.011,.017),b,.284,.103)
      bleed(a,spot(cheek,side(s),.379*d,.007),side(s),.071,.111,m.frame,bluing)
      for(let j=-2;j<=2;j++){
        bolt(a,[x+.093*s,.084,d*j*.241],table,.018)
        bolt(a,[w*.163*j,.092,z+.099*s],table,.017)
      }
    }
  }
  // Debris screen remains below the full travel of the louvres.
  for(let j=-4;j<=4;j++)g.pipe(bluing,[-w*.491,.147,.101*d*j],[w*.49,.147,.101*d*j],.014,6)
  if(fine)for(let j=-6;j<=6;j++)g.pipe(zinc,[.068*w*j,.167,-d*.489],[.068*w*j,.167,d*.489],.008,6)
}

function smokeHatch(a:Stock) {
  const {g,m,frost,dust,fine,cut}=a,n=fine?18:8
  throat(a,1.382,1.145,.412)
  for(const s of signs){
    g.box(iron,[.715*s,.543,0],[.111,.218,1.337],cut)
    g.box(m.trim,[.722*s,.661,0],[.137,.041,1.308],cut*.36)
  }
  // The manual release is outside the opening. Its Bowden cable follows
  // the starboard rail to the fusible latch or drive, clear of the screen.
  const release:V=[.893,.332,.066]
  g.box(m.frame,[.803,.332,.067],[.237,.347,.458],cut)
  if(fine){
    const p:V=[.953,.338,.066],b=side(1)
    stamp(a,frost?m.panel:m.inlay,p,b,clip(.39,.278,.047),.057,.009)
    tag(a,spot(p,b,-.036,.048,.004),b,.197,'warning')
    for(const s of signs)pinhead(a,spot(p,b,.156*s,.073),b,.017)
    const start=spot(p,b,-.093,-.047,.014)
    g.box(iron,start,[.077,.081,.106],.009)
    g.beam(m.accent,start,spot(p,b,.107,-.057,.049),.041,.044,.007)
  }
  if(frost){
    const q:V=[0,.681,-.564],axes=roll(-1.064)
    const at=(x:number,y:number,z:number):V=>spot(q,[axes[2],axes[0],axes[1]],x,y,z)
    g.box(m.inlay,at(0,0,.583),[1.478,.123,1.39],cut,axes)
    const warp=(u:number,v:number)=>at((u-.5)*1.496,.082+.112*Math.sin(Math.PI*u),-.082+v*1.332)
    membrane(a,warp,axes[1],fine?21:8,4,.039,m.panel)
    for(const v of [.044,.489,.945])hem(a,k=>warp(k,v),fine?17:8,.033,m.trim)
    g.band(m.frame,q,-.861,.861,.091,0,.014,n,across)
    for(const s of signs){
      const p=at(.776*s,.021,.882),seat:V=[.796*s,.496,.351]
      const mid:V=[seat[0]*.46+p[0]*.54,seat[1]*.46+p[1]*.54,seat[2]*.46+p[2]*.54]
      g.pipe(slip,p,[seat[0]*.66+p[0]*.34,seat[1]*.66+p[1]*.34,seat[2]*.66+p[2]*.34],.038,n)
      g.pipe(m.frame,seat,mid,.066,n)
      g.beam(m.inlay,p,at(.591*s,.003,.884),.103,.097,cut)
      g.box(zinc,seat,[.131,.131,.192],cut)
      if(fine) {
        bearing(a,[.852*s,.681,-.564],side(s),.074,zinc)
        bolt(a,add(seat,[.0655*s,0,0]),side(s),.028)
        line(a,gasket,[seat,[.918*s,.271,.281],[.718*s,.251,.167]],.021,.066)
      }
    }
    const inner:Axes=[mul(axes[1],-1),axes[0],axes[2]]
    for(const s of signs){
      g.box(m.frame,at(.674*s,-.067,.592),[.099,.094,1.334],cut*.47,axes)
      g.beam(m.trim,at(.483*s,-.074,.947),at(.261*s,-.067,.308),.067,.049,cut*.34)
      g.beam(m.inlay,[.741*s,.445,-.536],[.717*s,.69,-.556],.164,.106,cut*.73)
      if(fine){
        const clevis=at(.812*s,-.002,.889)
        g.box(m.frame,clevis,[.096,.174,.231],.017,axes)
        bearing(a,add(clevis,[.046*s,0,0]),side(s),.061,zinc,12)
        for(const y of [.164,.478,.822,1.173])bolt(a,at(.674*s,-.114,y),inner,.023)
        g.band(m.trim,q,s*.471-.057,s*.471+.057,.109,.07,.009,n,across)
      }
    }
    g.box(iron,at(0,-.051,1.192),[1.389,.105,.131],cut*.47,axes)
    line(a,m.trim,[at(-.191,-.078,1.011),at(-.191,-.198,1.002),at(.191,-.198,1.002),at(.191,-.078,1.011)],.029,.053)
    line(a,gasket,[release,[.936,.506,-.141],[.843,.693,-.347],[.748,.687,-.565]],.026,.073)
    if(fine) {
      for(const z of [.221,.996])g.box(m.trim,at(0,-.078,z),[1.297,.064,.113],.006,axes)
      const lip=at(0,-.071,.641)
      stamp(a,m.frame,lip,inner,clip(.46,.551,.099),.054,.014)
      const cover=spot(lip,inner,0,.007,.028)
      stamp(a,m.panel,cover,inner,clip(.416,.46,.081),.046,.013)
      tag(a,spot(cover,inner,-.016,.099,.004),inner,.237,'warning')
      for(const s of signs){
        bolt(a,spot(cover,inner,.129*s,-.128),inner,.025)
        bleed(a,spot(cover,inner,.129*s,-.13),inner,.054,.089,m.panel,salt)
      }
      for(let i=-2;i<=2;i++)pinhead(a,at(i*.242,-.11,.996),inner,.018)
      g.box(m.inlay,[.829,.647,.346],[.161,.164,.213],.014)
      line(a,bitumen,[[.818,.673,.351],[.966,.626,.419],[.952,.37,.299],release],.019,.061)
    }
  }else if(dust){
    for(const s of signs){
      g.box(bluing,[.731*s,.703,-.143],[.136,.091,1.551],cut*.56)
      g.band(iron,[0,.781,-.729],.691,.881,.124,0,.014,n,side(s))
      if(fine)bearing(a,[.874*s,.781,-.729],side(s),.079,zinc)
    }
    for(let j=0;j<3;j++){
      const y=.811+.077*j,z=-.288-.213*j
      g.box(j===1?m.tread:m.inlay,[0,y,z],[1.362,.061,.481],cut*.44)
      for(const s of signs)g.box(iron,[.662*s,y-.033*j,z],[.116,.089+.067*j,.197],cut*.38)
      if(fine) {
        g.box(zinc,[0,y+.031,z+.201],[1.269,.031,.056],.006)
        patch(a,[.241*j-.328,y+.0305,z+.061],table,.331,.147,j===0?rust:bluing)
        for(const s of signs)bolt(a,[.662*s,y+.0445+.0005*j,z],table,.016)
      }
    }
    motor(a,[.732,.767,.393],side(1),.147,.371,m.inlay)
    // The cross shaft is behind the opening. Two side chains return
    // above their rollers to pull all three panels into the rear stack.
    g.band(iron,[0,.781,-.729],-.827,.816,.052,0,.008,n,across)
    for(const s of signs){
      const hub:V=[.811*s,.779,.389]
      g.band(m.frame,hub,-.131,.092,.106,0,.012,n,side(s))
      g.box(m.tread,[.753*s,.672,.391],[.172,.192,.177],cut)
      g.pipe(bitumen,[.813*s,.881,-.738],[.813*s,.869,.388],.019,fine?9:6)
      g.pipe(iron,[.813*s,.686,-.744],[.813*s,.692,.389],.022,fine?9:6)
      g.box(m.trim,[.683*s,.958,-.652],[.117,.077,.586],cut*.37)
      if(!fine)continue
      if(s<0)bearing(a,add(hub,[-.091,0,0]),side(-1),.081,zinc,12)
      for(let k=0;k<11;k++){
        const z=.273-.088*k
        g.box(k===6?rust:scuff,[.813*s,.871-.011*z,z],[.06,.052,.053],.007)
      }
      for(let k=0;k<3;k++){
        const z=-.138-.22*k
        const join:V=[.755*s,.866+.041*k,z]
        g.box(iron,join,[.154,.068,.109],.011)
        bolt(a,add(join,[0,.034,0]),table,.024)
      }
      g.box(bluing,[.511*s,.999,-.727],[.067,.041,.379],.007)
      hinge(a,[.451*s,.997,-.732],table,.213)
    }
    line(a,gasket,[release,[1.026,.485,.137],[.981,.626,.39],[.892,.725,.399]],.022,.066)
    g.box(m.frame,[0,.795,-.061],[1.319,.108,.079],cut*.51)
    if(fine){
      for(let k=-2;k<=2;k++)pinhead(a,[.217*k,.8575,-.087],table,.017)
      chevrons(a,[-.17,.794,-.018],front,.626,.061,8)
      stamp(a,m.trim,[.348,.794,-.009],front,clip(.269,.101,.021),.027,.006)
      tag(a,[.348,.794,-.005],front,.221,'isolation')
    }
  }else{
    const axes=roll(-.738)
    for(let j=-2;j<=2;j++){
      const z=.247*j,p:V=[0,.668,z]
      g.band(iron,p,-.848,.855,.048,0,.008,n,across)
      g.box(j===-1?m.trim:m.panel,p,[1.303,.069,.306],cut*.41,axes)
      {
        if(fine)g.box(zinc,add(p,[0,.083,.094]),[1.226,.091,.044],.007,axes)
        for(const s of signs) {
          const q:V=[.81*s,.748,z+.069]
          g.beam(m.frame,[.81*s,.668,z],q,.067,.052,.007)
          if(fine)bearing(a,[.851*s,.668,z],side(s),.036,iron)
          g.pipe(zinc,q,add(q,[.061*s,0,0]),.023,8)
        }
      }
    }
    const underside:Axes=[mul(axes[1],-1),axes[0],axes[2]]
    if(fine)for(let j=-2;j<=2;j++){
      const base:V=[0,.668,.247*j]
      const face=spot(base,underside,0,0,.0345)
      g.box(j===1?bluing:m.inlay,spot(face,underside,0,-.101,.011),[1.219,.033,.048],.006,axes)
      for(const s of signs){
        const rivet=spot(face,underside,s*.516,.074)
        pinhead(a,rivet,underside,.019)
        if(j===2||s===-1)bleed(a,rivet,underside,.078,.141,j===-1?m.trim:m.panel,carbon)
      }
      if(j===2)tag(a,spot(face,underside,-.273,.047,.004),underside,.227,'warning')
    }
    // Pneumatic trip, a separate fusible element, and a common rocker.
    const start:V=[.916,.407,-.237],tip:V=[.921,.772,.19]
    g.beam(m.frame,[.758,.418,-.229],start,.103,.103,cut)
    g.pipe(m.inlay,start,[.921,.694,.099],.052,n)
    g.pipe(scuff,[.92,.587,-.033],tip,.029,n)
    g.pipe(zinc,[.824,.745,.19],[.957,.749,.19],.041,n)
    line(a,gasket,[release,[.926,.301,-.088],start],.019,.038)
    if(fine){
      g.box(iron,[.941,.738,.188],[.071,.109,.079],.011)
      bolt(a,[.9765,.739,.188],side(1),.024)
      ferrule(a,[.921,.684,.089],[0,.31,.344],.044)
      g.box(m.frame,[-.711,.571,.656],[.314,.166,.143],.009)
      g.pipe(bronzePatina,[-.828,.576,.738],[-.566,.576,.738],.026,10)
      for(const x of [-.819,-.579])g.box(zinc,[x,.576,.737],[.056,.111,.079],.007)
    }
    for(const s of signs){
      g.box(iron,[.849*s,.749,.066],[.056,.073,1.197],cut*.48)
      g.box(zinc,[.812*s,.61,-.32],[.181,.197,.218],cut)
      spring(a,[.844*s,.741,.644],[.851*s,.306,.539],.049,8,iron)
      g.box(iron,[.748*s,.327,.536],[.298,.104,.123],cut*.51)
    }
  }
}

function attenuator(a:Stock) {
  throat(a,1.779,1.113,.371)
  splitters(a)
}

/** Open belt running on the wheel and offset drive sheave. Their two
 * common tangents define both straight runs and the outside wrap arcs. */
function wheelDrive(a:Stock,p:V){
  const {g,m,cut,fine}=a
  const sheave:V=[-.927,.749,.161],wheel:V=[p[0],p[1],sheave[2]]
  const R=.838,r=.207,d=sub(sheave,wheel),u=unit(d),v:V=[-u[1],u[0],0]
  const cosine=(R-r)/Math.hypot(...d),sine=Math.sqrt(1-cosine*cosine)
  const phi=Math.atan2(u[1],u[0]),delta=Math.acos(cosine)
  const wrap=(c:V,r:number,start:number,end:number,steps:number)=>{
    g.turn(gasket,c,[[-.047,r-.012],[-.047,r+.011],[-.039,r+.021],
      [.041,r+.021],[.047,r+.014],[.047,r-.012]],steps,front,start,end)
  }
  g.band(m.frame,wheel,-.053,.054,R,.779,.009,fine?36:16,front)
  g.band(zinc,sheave,-.116,.037,r,0,.009,fine?18:9,front)
  wrap(wheel,R,phi+delta,phi+2*Math.PI-delta,fine?32:14)
  wrap(sheave,r,phi-delta,phi+delta,fine?16:8)
  for(const s of signs) {
    const normal=add(mul(u,cosine),mul(v,s*sine))
    g.beam(gasket,add(wheel,mul(normal,R+.003)),add(sheave,mul(normal,r+.003)),.034,.089,cut*.27)
  }
  motor(a,[-.927,.749,.076],aft,.24,.571,m.panel)
  g.box(m.inlay,[-.926,.683,.354],[.529,.494,.29],cut)
  breaker(a,[-.931,.709,.536],front,.426,.367)
  if(fine){
    patch(a,[-1.1905,.655,.354],side(-1),.184,.229)
    g.pipe(bluing,[-1.161,.548,.385],[-1.224,.548,.385],.047,10)
    ferrule(a,[-1.213,.551,.387],[-.16,.29,.13],.017)
    for(const j of signs){
      const z=.334*j
      g.box(iron,[-.937,.441,z],[.443,.093,.24],.009)
      bolt(a,[-1.081,.4875,z],table,.022)
    }
    line(a,bluing,[[-.787,.579,.464],[-.692,.522,.518],[-.594,.741,.522],[-.591,1.16,.557]],.024,.073)
  }
}

/** Heat recovered from one stream preheats another without mixing the
 * streams. The dirty side is always serviced from the rear. */
function economizer(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:12
  curbs(a,.91,.527,.221)
  g.box(m.frame,[0,.348,0],[2.32,.18,1.422],cut)
  if(frost){
    // Stacked counterflow plates inside a diamond section with four hoods.
    const face=rotated(front,.7854)
    const q:V=[0,1.252,0]
    g.box(m.inlay,q,[1.197,1.184,1.184],cut,face)
    for(const j of signs){
      const b=j===1?front:aft
      const p:V=[0,1.252,.612*j]
      stamp(a,iron,p,b,[[0,-.869],[.889,0],[0,.871],[-.889,0]],.077,.011)
      // Fold the edge of each interleaved plate toward its own plenum.
      // The outer retaining strips follow the diamond instead of obscuring
      // the alternating hot and cold passages.
      const count=fine?11:6
      for(let k=-count;k<=count;k++){
        const y=.723*k/count,w=1.553-2*Math.abs(y),flip=k%2===0?1:-1
        const finish=flip*j>0?m.trim:bluing
        g.box(finish,add(p,[0,y,.019*j]),[w,fine?.028:.057,.076],cut*.27,roll(.258*flip*j))
        if(fine&&Math.abs(k)<10)for(const s of signs){
          const x=(w*.5-.022)*s
          g.box(k===2?scuff:m.inlay,add(p,[x,y,.043*j]),[.033,.063,.058])
        }
      }
      for(const s of signs)for(const t of signs) {
        const top=spot(p,b,.046*t,.782*s,.049),corner=spot(p,b,.793*t,.045*s,.049)
        g.beam(m.inlay,top,corner,.092,.077,cut*.43)
        if(fine)for(const k of [.173,.48,.827]){
          const x=.839*t*k,y=.827*s*(1-k)
          bolt(a,spot(p,b,x,y,.0875),b,.019)
        }
      }
      g.box(m.frame,add(p,[0,0,.041*j]),[.079,1.641,.101],cut*.42)
      if(fine){
        const lock=spot(p,b,0,0,.106)
        stamp(a,m.panel,lock,b,clip(.183,.279,.033),.071,.008)
        for(const s of signs)bolt(a,spot(lock,b,0,.069*s),b,.024)
      }
    }
    for(const s of signs) {
      const x=.869*s,b=side(s)
      g.loft(m.panel,[[.391,.572,.178,.042],[.791,.622,.337,.081],[1.281,.581,.296,.071],[1.494,.543,.275,.072]],[x,0,0],upright)
      g.box(m.inlay,[.718*s,1.592,0],[.697,.236,1.111],cut)
      g.box(iron,[x,.984,0],[.717,.084,1.189],cut*.54)
      // Removable hot-side header and frost return line.
      g.box(m.trim,[x,1.691,-.013],[.381,.083,.872],cut*.59)
      line(a,m.inlay,[[.826*s,.604,.431],[.996*s,.697,.615],[1.069*s,1.71,.612],[.901*s,1.786,.384],[.861*s,1.691,.221]],.039,.078)
      g.box(m.frame,[.771*s,.811,.569],[.436,.231,.114],cut*.53)
      if(fine) {
        const p:V=[1.201*s,1.246,.016]
        stamp(a,zinc,p,b,clip(.884,.286,.042),.089,.011)
        vents(a,spot(p,b,.126,0,.017),b,.484,.217,4,iron)
        tag(a,spot(p,b,-.281,.029,.004),b,.217,'isolation')
        tag(a,[.769*s,.826,.63],front,.257,s<0?'warning':'isolation')
        for(const j of signs){
          const brace:V=[1.012*s,1.392,.562*j]
          g.box(iron,brace,[.153,.189,.134],.009)
          bolt(a,add(brace,[0,.047,.067*j]),j===1?front:aft,.022)
          g.pipe(m.trim,[1.021*s,.603,.528*j],[.899*s,1.719,.586*j],.028,9)
          hinge(a,spot(p,b,-.418,.059*j),b,.079)
        }
        for(let k=0;k<4;k++)g.box(iron,[.849*s,1.73,-.291+.183*k],[.281,.049,.041],.006)
        const service:V=[.817*s,1.584,.587]
        stamp(a,m.trim,service,front,clip(.374,.186,.034),.067,.007)
        vents(a,add(service,[0,.008,.013]),front,.281,.113,4,m.inlay)
      }
    }
    g.box(m.trim,[0,2.091,0],[.214,.162,1.371],cut)
    if(fine)for(const z of [-.457,0,.479])g.box(m.frame,[0,2.084,z],[.263,.173,.081],.011)
  }else if(dust){
    // The tube bank crosses the common partition. The connecting pipes
    // pass over a removable tray for accumulated fines.
    g.box(m.tread,[0,.766,0],[2.156,.72,.116],cut)
    for(const s of signs){
      const z=.372*s
      const b=s>0?front:aft
      exchanger(a,[.223,.858,.561*s],b,1.161,.745,7,s)
      g.box(iron,[.199,.822,z],[1.328,.81,.377],cut)
      for(const j of signs)g.box(m.trim,[.19+.691*j,.812,z],[.071,.873,.572],cut*.53)
      g.box(m.inlay,[.196,1.241,z],[1.551,.113,.591],cut)
      g.box(m.frame,[.193,.451,.658*s],[1.417,.144,.123],cut*.46)
      g.box(iron,[.131,1.523,.163*s],[1.292,.07,.083],cut*.41)
      if(fine){
        patch(a,[.403,1.2975,z],table,.374,.206)
        const q:V=[.192,.463,.725*s]
        stamp(a,m.panel,q,b,clip(.657,.108,.016),.038,.006)
        for(const j of signs)bolt(a,spot(q,b,.234*j,0),b,.021)
        for(let i=0;i<6;i++){
          const x=-.366+.204*i
          g.box(i===3?copperOxide:m.trim,[x,1.557,.163*s],[.096,.054,.116],.008)
          pinhead(a,[x,1.584,.163*s],table,.019)
        }
        for(const j of signs)g.beam(m.frame,[j*.65+.131,1.538,.163*s],[j*.669+.131,1.266,.351*s],.047,.061,.009)
      }
    }
    for(let j=0;j<6;j++){
      const x=-.366+.204*j
      line(a,j===3?rust:copperOxide,[[x,1.208,-.419],[x,1.518,-.417],[x,1.518,.419],[x,1.206,.417]],.046,.141)
      if(fine)for(const s of signs)g.band(iron,[x,1.279,.418*s],-.029,.078,.073,.041,.007,9,upright)
    }
    g.box(m.frame,[-.814,.723,0],[.479,.629,1.183],cut)
    breaker(a,[-.832,.752,.653],front,.428,.512)
    g.band(m.inlay,[-.814,1.074,0],-.116,.234,.223,0,.011,n,upright)
    const bottle:V=[.963,0,.041]
    g.band(rust,bottle,.507,1.291,.188,0,.013,fine?18:8,upright)
    for(const y of [.581,1.167])g.band(iron,bottle,y-.039,y+.043,.212,.164,.011,fine?16:8,upright)
    line(a,bronzePatina,[[.961,1.211,.041],[.962,1.543,.054],[.649,1.633,.008],[.649,1.503,-.096]],.039,.076)
    line(a,copperOxide,[[.973,.652,.012],[1.159,.71,.051],[1.174,1.087,.121],[.969,1.087,.29],[.793,1.133,.312]],.026,.058)
    if(fine) {
      patch(a,[.916,.812,.372],side(1),.317,.294)
      g.pipe(bluing,[-1.001,.528,.502],[-1.133,.528,.502],.054,10)
      ferrule(a,[-1.121,.529,.504],[-.16,.29,.13],.024)
      chevrons(a,[.161,1.238,.672],front,.531,.068,7)
      bezel(a,[.963,.891,.246],front,.138,.284,.017,.064,.016,zinc,m.glass)
      vents(a,[-1.066,.738,0],side(-1),.726,.352,7,m.inlay)
      g.band(iron,[-.814,1.312,0],-.096,.027,.239,0,.007,n,upright)
      braid(a,cubic([-.814,1.328,.071],[-.838,1.679,.311],[-.477,1.289,.191],[-.502,1.178,.276]),.039,bitumen)
    }
  }else{
    const p:V=[.143,1.169,0]
    g.band(m.frame,p,-.469,.468,.803,0,.019,n,front)
    g.band(iron,p,-.204,.119,.831,.799,.008,n,front)
    wheelDrive(a,p)
    if(fine) {
      for(const z of [-.372,-.159,.012,.324])g.band(zinc,p,z,z+.029,.84,.791,.006,n,front)
      for(const i of [0,4,9,17,29]) {
        const panel=tangent(p,front,.803,n,i,.229)
        bleed(a,panel.c,panel.axes,.381*panel.w,.071,m.frame,carbon)
      }
    }
    for(const s of signs){
      const b=s>0?front:aft
      const q=add(p,[0,0,.463*s])
      g.band(m.inlay,q,-.147,.116,.817,.648,.019,n,b)
      g.band(iron,q,.052,.149,.707,.612,.008,n,b)
      for(let j=0;j<7;j++){
        const r=.158+.069*j
        g.band(j%2?bluing:copperOxide,q,-.094,.059,r+.048,r,.007,n,b)
      }
      if(fine){
        // The matrix is renewed in sectors. Small radial rivets and a
        // worn roller track distinguish the core from the bearing frame.
        const centre=spot(q,b,0,0,.084)
        for(let j=0;j<16;j++){
          const t=j*Math.PI/8
          pinhead(a,spot(centre,b,.753*Math.cos(t),.753*Math.sin(t),.032),b,.019)
        }
        for(const j of [0,3,7,9]){
          const phase=2*Math.PI*j/13+.037
          g.turn(j===3?copperOxide:m.trim,q,[[.045,.329],[.069,.332],[.069,.367],[.043,.369]],4,b,phase,phase+.398)
        }
      }
      for(let k=0;k<13;k++){
        const t=k*Math.PI*2/13
        g.beam(zinc,spot(q,b,.11*Math.cos(t),.11*Math.sin(t),.071),spot(q,b,.667*Math.cos(t),.667*Math.sin(t),.071),.041,.039,cut*.28)
      }
      g.band(iron,q,-.011,.189,.132,0,.011,n,b)
      g.box(m.panel,add(q,[0,0,.149*s]),[1.733,.127,.143],cut*.64)
      g.box(m.frame,[.984,.851,.521*s],[.079,1.087,.148],cut*.48)
      if(fine){
        bearing(a,add(q,[0,0,.221*s]),b,.118,zinc)
        for(const j of signs)for(const k of signs)bolt(a,spot(q,b,.729*j,.031*k,.2205),b,.019)
      }
    }
    for(const j of signs){
      const clevis:V=[-.963,1.269,.537*j]
      g.beam(iron,clevis,[-.681,.418,.542*j],.105,.095,cut)
      g.beam(m.inlay,clevis,[-.678,1.164,.589*j],.084,.109,cut*.41)
      g.box(m.frame,clevis,[.119,.142,.144],cut*.44)
      if(fine){
        const b=j>0?front:aft
        bolt(a,add(clevis,[0,0,.072*j]),b,.024)
        const p:V=[-.716,1.164,.671*j]
        stamp(a,m.inlay,p,b,clip(.189,.217,.028),.151,.014)
        bolt(a,spot(p,b,0,.022),b,.039)
        const lock:V=[.973,1.177,.673*j]
        stamp(a,m.inlay,lock,b,clip(.142,.296,.044),.134,.009)
        for(const t of signs)bolt(a,spot(lock,b,0,.071*t),b,.027)
      }
    }
  }
}

export const ventilation=[
  roof('smoke-hatch',[2.26,1.92,1.89],'Leave the escape path over the smoke shaft open and unobstructed. Inspect the release from the right.',[.466,.718,.552,1.614],smokeHatch,
    [socket('shaft',[.691,0,0],down)]),
  roof('acoustic-splitter',[2.06,1.86,2.1],'Centre the open curb over the exhaust shaft. Allow upward cartridge removal and clear air ahead.',[.433,.701,1.102,1.238],attenuator,
    [socket('shaft',[.8895,0,0],down)]),
  roof('heat-recovery-core',[2.5,1.48,2.18],'Join clean and return plenums to opposite halves. Reserve a rear aisle for changing the dirty core.',[.78,1.061,.817,1.072],economizer,supports(.91,.527)),
]
