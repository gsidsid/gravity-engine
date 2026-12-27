import { type V, type Coating, X, Y, add } from '../../../vessel/geometry.ts'
import { type Draw, type Stock, foundry, signs, front, upright, across, gasket, oil, line } from '../stock.ts'
import {
  aft, bolt, braid, bronzePatina, clip, cubic, ferrule, flange, grease, grime, iron,
  number, pinhead, scuff, side, slip, spot, stamp, table, tone, zinc,
} from '../precision.ts'
import { bleed, bluing, carbon, copperOxide, patch, rust, salt, seam, tangent, weld } from '../aging.ts'
import { airlock, bin, collector as c, intake, pier } from './filter.ts'

/** Raised sight port with a separate seat, quadrants, full-width clamp dogs
 * and two angled sample needles under a steel retainer. */
function manhole(a:Stock,p:V,r:number) {
  const {g,m,fine}=a,n=fine?28:16
  const q=(u:number,v:number,d:number)=>spot(p,front,u*r,v*r,d*r)
  g.band(m.frame,p,-r*.602,r*.28,r,0,fine?.019:0,n,front)
  g.turn(zinc,p,[[.215*r,.92*r],[.232*r,.979*r],[.383*r,.969*r],[.406*r,.911*r],[.406*r,.75*r],[.211*r,.677*r]],n,front)
  g.band(gasket,p,.269*r,.371*r,.772*r,0,fine?.003:0,n,front)
  g.band(m.glass,p,.358*r,.404*r,.677*r,0,fine?.009:0,n,front)
  if(!fine)return
  for(let j=0;j<8;j++){
    const t=Math.PI*j/4+.19
    bolt(a,q(.842*Math.cos(t),.842*Math.sin(t),.406),front,r*.077,j===4?rust:slip)
  }
  g.pipe(weld,q(-.551,-.337,.432),q(.358,.526,.432),.008,8)
  g.pipe(weld,q(-.31,-.607,.438),q(.589,.317,.438),.008,8)
  for(const s of signs){
    g.pipe(iron,q(.319*s,.539*s,.396),q(.242*s,.382*s,.439),.016,9)
    g.pipe(iron,q(.562*s,.338*s,.407),q(.396*s,.219*s,.438),.014,9)
  }
}

/** Rear access ladder with a deep cage. The lower opening gives the
 * maintenance trolley a clear path on the service side of the roof. */
function cage(a:Stock,x:number,z:number,y:number) {
  const {g,m,fine}=a,base:V=[x,0,z]
  for(const s of signs){
    line(a,m.frame,[[x,.431,z+.261*s],[x,y,z+.261*s],[x+.306,y,z+.261*s],[x+.564,y-.283,z+.261*s]],.032,.121)
    for(const v of [1.429,2.776,y-.398]){
      const width=v<2?.772:.556
      g.box(iron,[x+width*.5-.039,v,z+s*.261],[width,.073,.08],fine?.007:0)
      if(fine)bolt(a,[x-.039,v,z+s*.261],side(-1),.018)
    }
  }
  const turns=fine?20:12,r=.326
  for(const y0 of [2.076,2.989,y-.029]){
    g.turn(m.inlay,base,[[y0-.036,r-.009],[y0-.036,r+.008],[y0+.036,r+.008],[y0+.036,r-.009]],turns,upright,Math.PI-.101,Math.PI*2+.101)
    for(const s of signs){
      g.box(zinc,[x,y0,z+.309*s],[.091,.084,.157],.009)
      if(fine)pinhead(a,[x-.0455,y0,z+.309*s],side(-1),.014)
    }
  }
  for(let i=0;i<5;i++){
    const t=Math.PI*(1.16+.17*i)
    g.box(i===3?zinc:iron,[x+r*Math.sin(t),.5*(y+2.065),z+r*Math.cos(t)],[.029,y-2.01,.031],fine?.006:0)
  }
  for(let j=0;j<12;j++) {
    const h=.522+j*.299
    g.pipe(j>9?m.trim:scuff,[x,h,z-.277],[x,h,z+.277],.021,fine?10:6)
    if(fine)for(const s of signs){
      g.band(grease,[x,h,z+.223*s],-.019,.019,.028,.017,.002,8,front)
      pinhead(a,[x,h,z+.277*s],s>0?front:aft,.014)
    }
  }
}

/** Rim and cone share the same azimuths. On the service mesh keep both
 * rolled edges and spend the buried return's triangles on circumference. */
function splitter(a:Stock,p:V,r:number,finish:Coating,n:number) {
  const {g,fine}=a
  g.turn(finish,p,fine
    ? [[-.041,.814*r],[-.019,r],[.022,r],[.042,r*.944],[.042,r*.818],[-.033,r*.745]]
    : [[-.041,.814*r],[-.019,r],[.022,r],[.042,r*.818]],n,upright)
  if(fine) {
    g.turn(gasket,p,[[-.012,.975*r],[-.011,1.014*r],[.009,1.014*r],[.01,.961*r]],n,upright)
    for(let j=0;j<12;j++) {
      const t=Math.PI*j/6+.041
      bolt(a,spot(p,upright,.892*r*Math.cos(t),.892*r*Math.sin(t),.042),table,.027*r+.004)
    }
  }
}

/** A wet works cyclone. The long flare uses rolled steel bands over a
 * refractory liner. The old inspection bay has both riveted and welded
 * replacements from different service crews. */
export function rolledVessel(a:Stock){
  const {g,m,fine}=a,n=fine?36:24
  const at=(u:number,v:number,d:number)=>add(c,[u,v,d])
  const paint=tone(m.panel,carbon,.254)
  intake(a,-.152,m.inlay)
  for(const s of signs)for(const b of signs){
    const x=c[0]+.628*s,z=c[2]+.625*b
    pier(a,x,z,at(.523*s,2.858,.517*b),.117)
    g.beam(iron,[x,.821,z],at(.228*s,1.64,.213*b),.077,.055,fine?.007:0)
    g.box(m.frame,at(.509*s,2.734,.492*b),[.212,.291,.194],fine?.031:0)
    if(fine) {
      g.beam(zinc,at(.583*s,1.947,.564*b),at(.497*s,2.591,.51*b),.043,.136,.008)
      for(const y of [2.672,2.819])bolt(a,at(.532*s,y,.589*b),b>0?front:aft,.029)
    }
  }
  g.turn(paint,c,[
    [1.193,0],[1.218,.204],[1.339,.22],[1.397,.244],[2.681,.733],
    [3.841,.733],[3.882,.716],[4.059,.525],[4.086,.417],[4.086,0],
  ],n,upright)
  g.band(iron,c,1.263,1.378,.258,.186,fine?.019:0,n,upright)
  splitter(a,at(0,1.364,0),.282,m.trim,n)
  splitter(a,at(0,2.739,0),.849,iron,n)
  splitter(a,at(0,3.807,0),.818,m.inlay,n)
  for(const y of [1.549,2.161,2.588]){
    const r=.244+.381*(y-1.397)
    g.turn(iron,c,fine
      ? [[y-.041,r-.023],[y-.022,r+.016],[y+.027,r+.042],[y+.043,r+.031],[y+.047,r+.003]]
      : [[y-.041,r-.023],[y+.027,r+.042],[y+.047,r+.003]],n,upright)
  }
  g.turn(oil,c,[[4.026,.354],[4.281,.323],[4.387,.377],[4.486,.377],[4.486,.298],[4.213,.283],[4.117,.272],[4.112,0]],n,upright)
  splitter(a,at(0,4.13,0),.424,iron,n)
  g.band(zinc,c,4.415,4.463,.401,.369,fine?.008:0,n,upright)
  g.band(gasket,c,4.395,4.428,.389,.32,0,n,upright)
  manhole(a,at(-.071,3.294,.713),.229)
  cage(a,-1.292,c[2],4.173)
  line(a,bronzePatina,[at(-.248,2.388,.451),at(-.347,2.388,.753),at(-.347,.634,.753),at(-.347,.634,.194)],.044,.101)
  for(const z of [1.136,2.118]){
    g.box(iron,at(-.452,z,.673),[.35,.078,.117],.006)
    g.box(m.inlay,at(-.347,z,.756),[.132,.084,.11],.013)
  }
  if(!fine)return
  for(const v of [1.391,2.077,2.321]){
    g.band(scuff,at(-.347,0,.753),v-.031,v+.032,.058,.039,.008,12,upright)
    g.band(grease,at(-.347,v,.753),-.009,.009,.061,.054,0,12,upright)
  }
  g.box(oil,at(-.347,1.763,.753),[.119,.219,.107],.019)
  g.pipe(iron,at(-.388,1.743,.726),at(-.507,1.743,.729),.027,12)
  g.band(m.accent,at(-.491,1.743,.729),-.021,.018,.113,.094,.006,18,across)
  for(let j=0;j<3;j++) {
    const b=side(-1)
    const p=at(-.49,1.743,.729),t=Math.PI*j*.333
    g.pipe(iron,spot(p,b,.104*Math.cos(t),.104*Math.sin(t)),spot(p,b,-.104*Math.cos(t),-.104*Math.sin(t)),.011,7)
  }
  // Cladding damage occurs at flanged joints and around the clean-out.
  for(const i of [0,1,4,6,11,15,18,22,25,28,31,34]){
    const {c:center,axes,w}=tangent(c,upright,.733,n,i,3.771)
    bleed(a,center,axes,w*(i%2?.83:.56),.215+.156*(i%4),paint,i%3===0?carbon:rust)
  }
  for(const i of [3,4,5,19,20]){
    const {c:center,axes,w}=tangent(c,upright,.733,n,i,3.09)
    patch(a,center,axes,w*.962,i===4?.374:.381,i===3?grime:m.inlay)
  }
  for(const i of [7,16,26,35]) {
    const {c:center,axes,w}=tangent(c,upright,.733,n,i,3.291)
    const stock=i===16?bluing:iron
    stamp(a,stock,spot(center,axes,.337*w,0,.012),axes,clip(.039,.972,.006),.024,.005)
    for(let j=0;j<8;j++)pinhead(a,spot(center,axes,.337*w,.126*(j-3.5),.012),axes,.013)
    seam(a,spot(center,axes,.433*w,.482,.008),spot(center,axes,.433*w,-.48,.008),.005)
  }
  for(let j=0;j<8;j++){
    const t=Math.PI*j/4+.42
    const v=(r:number,y:number)=>at(r*Math.sin(t),y,r*Math.cos(t))
    g.beam(iron,v(.297,1.451),v(.701,2.556),.028,.021,.004)
  }
  for(const s of signs) {
    const x=.141*s
    g.pipe(scuff,at(x,4.419,-.31),at(x,4.419,.31),.019,8)
    g.pipe(scuff,at(-.31,4.447,x),at(.31,4.447,x),.018,8)
  }
  line(a,copperOxide,[at(.684,3.026,-.076),at(.839,3.026,-.076),at(.839,1.702,-.076),at(.382,1.702,-.076)],.028,.083)
  for(const y of [1.83,2.715])g.box(zinc,at(.682,y,-.076),[.424,.049,.087],.008)
  braid(a,cubic(at(.592,3.812,-.315),at(1.086,3.885,-.356),at(1.111,3.247,.413),[.863,3.365,.376]),.018,gasket)
  ferrule(a,at(.739,3.812,-.315),X,.018)
}


/** The two cold-climate barrels stay in service independently while a heat
 * trace clears the other cone. A split insulated discharge sits over the
 * central rotary seal. The canted roof diverts snow from the wet vents. */
export function frostBatteries(a:Stock){
  const {g,m,fine,cut}=a,n=fine?32:20
  const at=(u:number,v:number,d:number)=>add(c,[u,v,d])
  intake(a,.221,m.panel)
  g.loft(m.inlay,[[1.164,.181,.208,.073],[1.309,.295,.293,.101],[1.573,.365,.718,.089],[1.691,.338,.811,.117]],c,upright)
  g.box(m.frame,at(0,1.644,0),[1.73,.093,.731],cut)
  g.box(m.frame,at(0,2.488,0),[2.607,.211,.821],cut)
  for(const s of signs){
    const x=.537*s,b=side(s),q=at(x,0,0),cyl=(y:number,r:number,t:number):V=>spot(q,upright,r*Math.cos(t),r*Math.sin(t),y)
    for(const j of signs){
      const z=.61*j
      pier(a,c[0]+1.021*s,c[2]+z,at(1.161*s,2.551,.309*j),.126)
      g.beam(m.inlay,at(1.089*s,.813,.562*j),at(.676*s,2.444,.291*j),.114,.106,cut*.53)
      g.beam(m.frame,at(.764*s,1.528,.279*j),at(1.133*s,1.231,.492*j),.058,.101,cut*.52)
    }
    g.turn(m.inlay,q,[
      [1.588,0],[1.589,.148],[1.791,.197],[2.429,.39],[2.676,.472],[3.689,.472],
      [3.899,.386],[4.098,.239],[4.169,.209],[4.169,0],
    ],n,upright)
    g.turn(m.panel,q,fine ? [
      [2.538,.398],[2.602,.483],[2.694,.503],[3.68,.503],
      [3.771,.479],[3.846,.412],[3.797,.404],[2.699,.443],[2.557,.393],
    ] : [[2.538,.398],[2.694,.503],[3.68,.503],[3.846,.412]],n,upright)
    splitter(a,add(q,[0,1.762,0]),.248,m.frame,n)
    splitter(a,add(q,[0,2.643,0]),.541,m.frame,n)
    splitter(a,add(q,[0,3.719,0]),.521,m.trim,n)
    // The chord through the last turn must stay outside the cone.
    // Six samples per revolution used to bury half the heat trace.
    const trace:V[]=[],turns=fine?96:44
    for(let k=0;k<=turns;k++){
      const u=k/turns,t=.218+7.62*Math.PI*u
      trace.push(cyl(1.777+.729*u,.215+.219*u,t))
    }
    braid(a,trace,fine?.024:.031,fine?bronzePatina:m.trim,fine?8:5)
    g.band(iron,q,2.408,2.541,.455,.321,fine?.007:0,n,upright)
    for(const j of signs){
      g.box(m.inlay,at(x,2.517,.396*j),[.462,.188,.069],cut)
      stamp(a,m.panel,at(x,2.526,.446*j),j===1?front:aft,clip(.329,.122,.019),.041,.013)
      if(fine)for(const t of signs)bolt(a,at(x+.122*t,2.529,.446*j),j===1?front:aft,.018)
    }
    g.band(m.frame,q,3.947,4.214,.321,.182,fine?.013:0,n,upright)
    g.box(m.inlay,at(x,4.233,.006),[.977,.346,.723],cut)
    for(let j=0;j<4;j++) {
      g.box(m.trim,at(x,4.141+j*.073,.372),[.819,.038,.114],cut*.42)
      if(fine)g.box(iron,at(x,4.151+j*.073,-.362),[.812,.031,.081],.007)
    }
    const end=at(1.203*s,2.536,.046)
    stamp(a,zinc,end,b,clip(.794,.222,.036),.112,.013)
    g.beam(iron,at(1.099*s,2.494,.289),at(1.098*s,4.352,.216),.067,.084,cut*.49)
    g.beam(m.frame,at(1.116*s,2.514,-.298),at(1.134*s,4.351,-.242),.074,.067,cut*.51)
    g.pipe(iron,at(.895*s,3.837,-.029),at(1.193*s,3.837,-.029),.137,fine?20:12)
    line(a,m.inlay,[at(1.172*s,3.837,-.029),at(1.281*s,3.837,-.029),at(1.281*s,4.257,-.029),at(.893*s,4.257,-.029)],.067,.097)
    if(s<0)manhole(a,at(x,3.258,.482),.161)
    if(!fine)continue
    g.band(zinc,q,3.921,3.966,.39,.301,.006,n,upright)
    for(const j of signs){
      const end=at(1.097*s,3.052,j*.249)
      g.box(m.trim,end,[.109,.053,.188],.011)
      pinhead(a,spot(end,b,0,0,.0545),b,.018)
      g.beam(zinc,at(x+.176*j,3.736,.442),at(x+.214*j,4.207,.338),.042,.044,.006)
    }
    for(let j=0;j<5;j++){
      g.band(iron,at(1.281*s,3.941+j*.052,-.029),-.012,.014,.076,.063,.003,12,upright)
    }
    for(const i of [2,3,8,12,19,24,30]){
      const {c:t,axes,w}=tangent(q,upright,.503,n,i,3.651)
      bleed(a,t,axes,w*(i===2?.88:.61),i===19?.705:.163+.117*(i%4),m.panel,salt)
    }
    for(const k of [4,12,20,28]){
      const {c:t,axes}=tangent(q,upright,.503,n,k,3.196)
      stamp(a,zinc,spot(t,axes,0,0,.009),axes,clip(.036,.969,.008),.012,.003)
      for(let j=0;j<5;j++)pinhead(a,spot(t,axes,0,.213*(j-2),.009),axes,.011)
    }
    const service=at(x,2.904,.508)
    stamp(a,m.inlay,service,front,clip(.338,.241,[.013,.037,.037,.013]),.054,.013)
    stamp(a,iron,spot(service,front,0,.028,.024),front,clip(.256,.103,.013),.029)
    number(a,s===1?'B2':'B1',spot(service,front,-.04,.031,.024),front,.059)
    for(const j of signs)pinhead(a,spot(service,front,.133*j,-.078),front,.011)
    g.pipe(m.accent,spot(service,front,.079,.015,.022),spot(service,front,.097,.053,.036),.008,8)
    braid(a,cubic(spot(service,front,0,-.081,-.012),at(x,2.769,.733),at(x,2.411,.564),at(x,2.518,.348)),.017,gasket)
  }
  // Heat exchange line crosses over the discharge to feed the idle barrel.
  line(a,m.inlay,[at(-.571,3.485,-.302),at(-.571,3.485,-.621),at(.541,3.485,-.621),at(.541,3.485,-.276)],.098,.152)
  g.loft(m.frame,[[4.276,.411,1.163,.077],[4.401,.483,1.221,.089],[4.512,.128,1.211,.05]],c,upright)
  g.loft(m.panel,[[4.376,.582,1.263,.081],[4.427,.581,1.264,.068],[4.613,.12,1.21,.049]],c,upright)
  g.box(iron,at(0,4.583,0),[2.501,.142,.253],cut)
  if(fine){
    g.band(iron,at(0,3.485,-.621),-.131,.132,.136,.079,.012,n,across)
    for(const s of signs)flange(a,at(.112*s,3.485,-.621),side(s),.155,zinc)
    for(const j of [-1,0,1]){
      for(const s of signs)g.beam(m.inlay,at(.948*j,4.419,.546*s),at(.948*j,4.622,.089*s),.038,.048,.006)
    }
    g.box(m.trim,at(0,1.55,.352),[.618,.131,.077],.012)
    for(const s of signs)bolt(a,at(.22*s,1.557,.3905),front,.021)
  }
}


/** In abrasive dust the first stage is a slow settling box lined with
 * replaceable manganese shoes. The slim second cyclone discharges back into
 * the box through its own downpipe. The compressed-air rail clears the bags. */
export function scrubber(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?32:20
  const at=(u:number,v:number,d:number)=>add(c,[u,v,d])
  const boxCenter=at(-.211,0,.04)
  const skin=tone(m.panel,carbon,.327),liner=tone(m.tread,oil,.243)
  intake(a,.051,iron)
  for(const s of signs){
    const x=s<0?-1.018:.693
    for(const j of signs){
      const z=.654*j
      pier(a,c[0]+x,c[2]+z,at(x,2.461,z),.11)
      g.beam(iron,at(x+.034*j,.527,z),at(x+.034*j,1.983,-.561*j),.049,.066,cut*.47)
      g.box(m.frame,at(x,2.229,z),[.192,.441,.209],cut)
      g.beam(m.trim,at(x,1.405,z),at(x-.303*s,2.259,z),.088,.075,cut*.43)
      if(fine){
        const d=j>0?front:aft
        stamp(a,iron,at(x,2.175,z+.118*j),d,[[-.099,.149],[-.095,-.094],[.037,-.225],[.099,.144]],.047,.012)
        for(const y of [2.11,2.271])bolt(a,at(x,y,z+.118*j),d,.023)
      }
    }
  }
  g.loft(liner,[
    [1.189,.214,.201,.068],[1.318,.307,.266,.073],[2.176,.659,.812,.098,.039,-.186],[2.371,.713,.848,.079,.04,-.211],
  ],c,upright)
  g.box(oil,at(-.211,2.319,.04),[1.91,.189,1.556],cut)
  g.loft(skin,[[2.363,.695,.851,.07],[3.581,.695,.851,.07],[3.784,.636,.779,.05]],boxCenter,upright)
  g.box(iron,at(-.211,3.669,.04),[1.814,.167,1.513],cut)
  for(const j of signs){
    const b=j>0?front:aft
    for(let i=0;i<3;i++){
      const x=(i-1)*.513-.211
      const p=at(x,3.019,.04+j*.728)
      stamp(a,iron,p,b,clip(.506,1.176,.016),.089,.009)
      const m0=i===0&&j===1?m.inlay:i===2?liner:skin
      const face=spot(p,b,0,.022,.022)
      stamp(a,m0,face,b,clip(.473,1.099,[.033,.031,.012,.059]),.037,.014)
      if(!fine)continue
      for(const s of signs){
        for(const v of [-.467,-.183,.16,.462])bolt(a,spot(face,b,.2*s,v),b,.017,v>.2?rust:weld)
        g.beam(iron,spot(face,b,.161*s,-.517,.001),spot(face,b,.161*s,.517,.001),.027,.031,.005)
      }
      if(i===0&&j===1) {
        patch(a,spot(face,b,.009,.076),b,.276,.547,iron)
        bleed(a,spot(face,b,.084,-.191),b,.085,.278,m0,rust)
      } else {
        stamp(a,liner,spot(face,b,0,.077,.026),b,clip(.204,.418,.032),.033,.013)
        bleed(a,spot(face,b,-.057,-.136),b,.133,.358,m0,carbon)
      }
      bleed(a,spot(face,b,.106,.529),b,.104,.256,m0,carbon)
      g.pipe(m.trim,spot(face,b,-.081,.353,.027),spot(face,b,.099,.353,.027),.013,8)
      for(const s of signs)g.pipe(iron,spot(face,b,.081*s,.353,-.009),spot(face,b,.081*s,.353,.031),.019,9)
    }
    for(const u of [-.3,0,.31]){
      const p=at(u*.421,1.329,.289*j)
      const q=at(u*1.673-.221,2.249,.698*j+.039)
      g.beam(iron,p,q,.051,.062,cut*.31)
    }
  }
  // Secondary cylindrical cyclone and reversed dust leg.
  const q:V=[.793,0,-.357]
  g.turn(iron,q,[
    [2.284,0],[2.284,.119],[2.472,.132],[3.067,.385],[3.79,.385],[3.946,.311],[3.988,.166],[3.99,0],
  ],n,upright)
  g.turn(m.trim,q,[[3.056,.364],[3.13,.402],[3.754,.402],[3.808,.371],[3.752,.328]],n,upright)
  for(const y of [3.121,3.754])splitter(a,add(q,[0,y,0]),.439,m.frame,n)
  for(const y of [2.46,3.692]){
    g.box(m.frame,[.596,y,-.394],[.799,.117,.198],cut)
    g.beam(scuff,[.25,y-.332,-.398],[.689,y,-.398],.087,.077,cut*.53)
    g.box(m.inlay,[.886,y,-.391],[.281,.161,.3],cut)
  }
  g.box(oil,[.703,3.361,-.059],[.799,.293,.314],cut)
  line(a,bronzePatina,[[.793,2.417,-.357],[.793,1.961,-.357],[.533,1.961,-.357],[.326,1.757,-.221],[-.207,1.514,-.11]],.072,.126)
  g.band(zinc,q,2.231,2.377,.14,.063,fine?.009:0,n,upright)
  g.turn(carbon,q,[[3.839,.216],[4.271,.207],[4.354,.256],[4.464,.271],[4.464,.179],[4.218,.159],[4.067,.162],[4.067,0]],n,upright)
  for(const y of [4.084,4.249,4.41])g.turn(iron,q,[[y-.031,.196],[y,.318],[y+.06,.314],[y+.091,.201]],n,upright)
  // Reverse pulse reservoir, separate hose for each row of filter bags.
  const r:V=[-.42,4.033,-.38]
  for(const s of signs){
    g.box(iron,[-.42+.462*s,3.821,-.38],[.105,.269,.318],cut)
    g.band(oil,r,.457*s-.053,.457*s+.053,.209,.174,fine?.011:0,fine?24:16,across)
  }
  g.turn(m.inlay,r,[[-.821,0],[-.806,.104],[-.727,.169],[-.666,.194],[.665,.194],[.721,.171],[.803,.114],[.827,0]],fine?24:16,across)
  for(let j=0;j<3;j++){
    const x=-.87+.45*j
    g.box(iron,[x,3.833,.198],[.306,.179,.367],cut)
    g.box(m.tread,[x,3.947,.198],[.237,.138,.219],cut)
    line(a,copperOxide,[[x,4.052,-.32],[x,4.197,-.19],[x,4.197,.198],[x,3.959,.198]],.035,.078)
    if(fine){
      ferrule(a,[x,4.091,.198],Y,.035)
      g.band(iron,[x,4.197,-.038],-.047,.039,.063,.032,.009,16,front)
      for(const s of signs)pinhead(a,[x+s*.093,3.967,.3075],front,.012,weld)
      g.box(zinc,[x,3.89,.42],[.107,.082,.123],.009)
      braid(a,cubic([x,3.913,.467],[x+.139,4.01,.888],[x-.123,3.66,.971],[x,3.433,.624]),.016,gasket)
    }
  }
  if(!fine)return
  for(const i of [0,3,10,18,20,26,30]){
    const {c:t,axes,w}=tangent(q,upright,.402,n,i,3.699)
    bleed(a,t,axes,.65*w,.162+.091*(i%4),m.trim,carbon)
  }
  for(const y of [3.334,3.534])g.turn(oil,q,[[y-.017,.393],[y-.017,.412],[y+.019,.412],[y+.019,.391]],n,upright)
  const service:V=[.399,2.844,.239]
  patch(a,service,side(1),.471,.518,iron)
  line(a,bronzePatina,[[.304,2.951,.018],[.517,2.951,.018],[.517,2.593,.018],[.519,2.591,.407],[.303,2.59,.407]],.027,.067)
  for(const z of [.071,.361])g.box(m.trim,[.468,2.6,z],[.174,.082,.046],.009)
  const sidePlate=side(-1),p=at(-1.066,3.031,.04)
  stamp(a,liner,p,sidePlate,clip(1.181,1.073,.047),.084)
  for(let j=0;j<6;j++) {
    const v=.127*(j-2.5)
    stamp(a,oil,spot(p,sidePlate,0,v,.048),sidePlate,clip(.938,.091,.008),.066)
    g.beam(zinc,spot(p,sidePlate,-.49,v+.022,.053),spot(p,sidePlate,.49,v+.022,.053),.024,.06,.007)
  }
  for(const s of signs)for(const v of [-.31,0,.31])bolt(a,spot(p,sidePlate,.527*s,v),sidePlate,.022)
  g.box(iron,at(-.201,2.319,.834),[1.479,.142,.054],.013)
  number(a,'F13',at(-.674,2.319,.861),front,.083)
  for(let j=0;j<7;j++)pinhead(a,at(-.369+.131*j,2.311,.861),front,.014)
  line(a,copperOxide,[[.03,4.141,-.381],[.03,4.338,-.381],[.682,4.338,-.381]],.042,.096)
  g.band(iron,[.293,4.338,-.381],-.087,.087,.064,.031,.006,14,across)
  for(const s of signs)flange(a,[.293+.049*s,4.338,-.381],side(s),.079,zinc,6)
}

export const cyclone:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  bin(a)
  airlock(a)
  if(a.frost)frostBatteries(a)
  else if(a.dust)scrubber(a)
  else rolledVessel(a)
}
