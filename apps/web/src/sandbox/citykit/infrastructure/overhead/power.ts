import { type V, type Coating, add, along, mul, sub, tilt } from '../../../vessel/geometry.ts'
import { type Draw, type Stock, foundry, signs, front, upright, across, shoe, line, gasket, oil, rubber, porcelain } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, clip, cubic, ferrule, grime, hinge, iron,
  number, pinhead, scuff, side, spot, stamp, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, copperOxide, patch, salt, weld } from '../aging.ts'

/** A ribbed line insulator. The ferrule and dust lip face downhill on each
 * individual shed. A continuous centre rod links the end fittings. */
export function bushing(a:Stock,p:V,q:V,r:number,count:number,stock:Coating) {
  const {g,fine}=a
  const n=fine?14:7,b=along(p,q),length=Math.hypot(...sub(q,p))
  const dz=length*.737/count
  g.pipe(iron,p,q,r*.382,n)
  for(let j=0;j<count;j++){
    const x=length*.139+dz*(j+.415),size=r*(j%2?.863:1)
    if(fine) {
      g.turn(stock,p,[
        [x-.53*dz,.309*r],[x-.509*dz,.49*r],[x-.391*dz,.509*r],[x-.052*dz,.949*size],
        [x+.031*dz,size],[x+.174*dz,size],[x+.249*dz,.894*size],[x+.153*dz,.692*size],
        [x+.27*dz,.473*r],[x+.495*dz,.41*r],[x+.495*dz,.351*r],
      ],n,b)
    } else g.turn(stock,p,[[x-.479*dz,.306*r],[x,.968*size],[x+.163*dz,size],[x+.364*dz,.344*r]],n,b)
  }
  for(const j of signs) {
    const u=j<0?.101*length:.89*length
    g.band(j>0?zinc:iron,p,u-.046*length,u+.047*length,r*.672,.283*r,.007,n,b)
    if(fine)g.band(gasket,p,u-.023*length,u+.026*length,.714*r,.543*r,.005,n,b)
  }
}

/** A real catenary with deliberately unequal termination heights. The
 * collars are normal to the local tangent, including on the uphill lead. */
function feeder(a:Stock,p:V,q:V,r:number,drift:number,stock:Coating,clips:number[]) {
  // Keep the catenary stations and the tangent of every clip across LOD.
  const {g,m,fine}=a,n=24
  const at=(t:number)=>add(add(mul(p,1-t),mul(q,t)),[0,-4*t*(1-t)*drift,0])
  braid(a,Array.from({length:n+1},(_,i)=>at(i/n)),r,stock,fine?9:6)
  for(const [i,u] of clips.entries()){
    const t=Math.round(u*n)/n,b=along(at(t-.01),at(t+.01)),c=at(t)
    g.band(iron,c,-r*1.89,r*1.88,r*1.519,r*.816,.006,fine?10:6,b)
    if(!fine)continue
    g.band(i===1?m.inlay:zinc,c,-r*1.227,r*1.284,r*1.729,r*1.216,.005,12,b)
    g.band(gasket,c,-r*.394,r*.42,r*1.823,r*1.633,.002,10,b)
    for(const s of signs) {
      const end=spot(c,b,0,s*1.525*r,r*.693)
      g.pipe(weld,end,add(end,[0,-r*.518,0]),.256*r,7)
    }
  }
  return at
}

/** Pole-mounted distribution cabinet. The copper bus enters through a gland
 * above the porcelain, and short service loops return to the earth plate. */
function distribution(a:Stock,s:number,x:number,y:number,z:number,w:number,h:number) {
  const {g,m,fine,dust}=a,p:V=[x,y,z]
  const at=(u:number,v:number,d=0)=>spot(p,front,u*w,v*h,d)
  stamp(a,m.frame,p,front,clip(w,h,[.087,.042,.036,.067]),.397,.021)
  stamp(a,gasket,at(0,0,.021),front,clip(.923*w,.936*h,.027),.043,.007)
  const paint=dust?m.inlay:s>0?m.panel:m.inlay
  stamp(a,paint,at(0,0,.043),front,clip(.889*w,.914*h,.024),.031,.009)
  g.box(iron,at(0,.501,-.136),[w+.069,.073,.543],fine?.012:0)
  const screen=at(-.017,.229,.063)
  bezel(a,screen,front,.628*w,.241*h,.031,.029,.021,zinc,m.glass)
  if(!fine)return
  for(const j of signs){
    hinge(a,at(-.424,.284*j,.044),front,.242*h)
    g.box(iron,at(.394,.341*j,.051),[.092,.106,.039],.006)
    bolt(a,at(.394,.341*j,.0705),front,.021)
  }
  vents(a,at(-.063,-.291,.051),front,.529*w,.167*h,5,iron)
  stamp(a,gasket,at(.326,-.069,.066),front,clip(.119*w,.243*h,.016),.042,.008)
  g.pipe(zinc,at(.326,.019,.055),at(.326,-.163,.116),.021,9)
  g.pipe(oil,at(.326,-.086,.086),at(.326,-.157,.111),.027,8)
  tag(a,at(-.171,.036,.047),front,.361*w,'isolation')
  if(s<0)patch(a,at(.062,-.102,.043),front,.226,.127)
  else bleed(a,at(.328,-.196,.043),front,.081,.232,paint)
  for(const t of signs){
    g.box(scuff,at(.107*t,.249,.054),[.016,.113*h,.008])
    g.box(t===1?m.accent:m.trim,at(.107*t,.256,.06),[.026,.037,.007])
  }
  g.box(carbon,at(0,.149,.057),[w*.509,.016,.01])
  for(const j of [-1,0,1]) {
    const gland=at(.235*j,-.49,-.144)
    const foot=at(.341*j,-.627,-.361)
    braid(a,cubic(gland,at(.296*j,-.732,-.139),at(.34*j,-.748,-.343),foot),.032,j===0?copperOxide:bitumen)
    ferrule(a,gland,[0,-1,0],.032)
  }
}

/** Staggered three-phase lines anchored to perforated compression arms on
 * old rolled masts. The lowest conductor is at least 4.5 m above the road. */
export function crossarms(a:Stock){
  const {g,m,fine,cut}=a
  const runs=[
    {z:-.741,y:6.084,fall:.719,r:.046},
    {z:.076,y:6.477,fall:1.271,r:.061},
    {z:.783,y:5.436,fall:.808,r:.041},
  ]
  for(const s of signs){
    const x=4.422*s
    shoe(a,x,-.233,.942,1.075,.384)
    g.loft(m.frame,[[.353,.259,.291,.046,-.233],[1.333,.239,.183,.059,-.231],
      [4.746,.131,.116,.034,-.124],[6.648,.122,.098,.016,-.111]],[x,0,0],upright)
    for(const j of signs){
      const u=x+j*.139
      g.beam(zinc,[x+j*.192,1.019,-.035],[u,4.63,.014],.063,.051,cut*.39)
      g.beam(iron,[u,4.411,.014],[x+.113*j,6.504,.019],.066,.048,cut*.36)
    }
    g.box(iron,[x,.613,-.19],[.649,.501,.559],cut)
    g.box(m.inlay,[x,1.286,-.061],[.783,1.004,.462],cut)
    distribution(a,s,x,1.409,.452,.722,1.141)
    for(const [i,{z,y,r}] of runs.entries()){
      const root:V=[x,y-.169,-.093],q:V=[x,y-.169,z]
      g.beam(iron,root,q,.132,.183,cut*.37)
      g.beam(m.inlay,[x,y-.594,-.137],q,.106,.127,cut*.43)
      g.box(m.frame,[x,y,z],[.306,.407,.237],cut)
      g.band(zinc,[x,y,z],-.189,.187,.134,0,.012,fine?16:8)
      bushing(a,[x-.169*s,y,z],[x-.794*s,y,z],.144,i===1?5:4,tone(porcelain,grime,.393))
      g.band(iron,[x-.814*s,y,z],-.113,.112,r*1.851,0,.012,fine?12:6,across)
      if(fine){
        const landing:V=[x+.171*s,y-.14,z],b=side(s)
        stamp(a,iron,landing,b,clip(.197,.146,.039),.053,.009)
        bolt(a,landing,b,.026)
        bearing(a,[x+.191*s,y,z],b,.123,m.trim)
        const p=[x-.847*s,y,z] as V
        g.band(copperOxide,p,-.061,.063,r*2.043,.86*r,.014,10,across)
        for(const t of signs)g.pipe(scuff,[p[0]+t*.046,y-r*.614,z],[p[0]+t*.046,y+r*2.307,z],r*.413,8)
        const strain=add(q,[.08*s,-.019,0])
        braid(a,cubic(strain,[x+.34*s,y-.419,z],[x+.321*s,y-.48,-.249],[x+.173*s,y-.427,-.19]),.019,gasket)
      }
    }
    line(a,bitumen,[[x-.138*s,1.809,.143],[x+.264*s,2.074,.149],[x+.264*s,5.176,.149],[x+.262*s,5.423,.786],[x,5.436,.786]],.046,.116)
    line(a,copperOxide,[[x,.285,-.489],[x,.841,-.596],[x,3.902,-.394],[x,3.904,-.097]],.033,.112)
    for(const y of [1.137,2.219,3.691]){
      g.box(m.trim,[x,y,-.374],[.273,.091,.478],cut)
      g.box(iron,[x+.167*s,y+.368,.095],[.289,.106,.195],cut)
    }
    g.box(m.inlay,[x,4.686,-.102],[.389,.173,.363],cut)
    g.box(iron,[x,6.676,-.113],[.375,.106,.347],cut)
    if(!fine){
      // Upper knife switch and the stacked rectangular service covers
      // are separate from the tapered structural section.
      g.box(m.tread,[x,4.584,-.328],[.592,.607,.34])
      for(const v of signs)g.pipe(iron,[x+.201*v,4.286,-.37],[x+.201*v,4.963,-.37],.042,6)
      for(const h of [1.957,2.452,3.863,4.501])
        g.box(m.frame,[x+.152*s,h,.067],[.281,.097,.261])
      for(const h of [2.637,3.372,4.07])g.box(m.inlay,[x,h,-.025],[.269,.544,.192])
      continue
    }
    for(const h of [1.957,2.452,3.863,4.501]){
      const p:V=[x+.264*s,h,.149]
      g.box(m.frame,[x+.152*s,h,.067],[.281,.097,.261],.011)
      g.band(zinc,p,-.047,.043,.071,.026,.011,10,upright)
      pinhead(a,[x+.245*s,h,.21],front,.016)
    }
    for(const h of [2.637,3.372,4.07]) {
      const p:V=[x,h,.067]
      stamp(a,m.inlay,p,front,clip(.269,.544,.011),.199,.007)
      for(const t of signs)bolt(a,spot(p,front,0,t*.216),front,.019)
      if(h>4)number(a,s>0?'A3':'A2',p,front,.137)
    }
    g.box(m.tread,[x,4.584,-.328],[.592,.607,.34],.023)
    for(const v of signs)g.pipe(iron,[x+.201*v,4.286,-.37],[x+.201*v,4.963,-.37],.042,9)
    const back:V=[x,4.59,-.523]
    stamp(a,m.inlay,back,aft,clip(.539,.541,.031),.038,.009)
    vents(a,add(back,[0,.032,-.011]),aft,.379,.241,5,iron)
    bleed(a,spot(back,aft,.105,-.117),aft,.092,.142,m.inlay)
  }
  for(const [i,{z,y,fall,r}] of runs.entries()) {
    const path=feeder(a,[-3.591,y,z],[3.591,y,z],r,fall,i===1?rubber:bitumen,[.213,.501,.766])
    if(i!==1)continue
    // Messenger wire carried by riders over the compression sleeves.
    braid(a,Array.from({length:25},(_,k)=>add(path(k/24),[0,.094,.019])),.018,iron,fine?8:5)
    for(const u of [.125,.375,.625,.875])g.box(zinc,add(path(u),[0,.057,.01]),[.042,.158,.127],.008)
  }
}


/** A sealed, articulated bus duct. Each span has a pin joint and corrugated
 * boot. Two preloaded steel carriers running above the duct support the
 * hinged sections. No energized copper is exposed to blowing sleet. */
export function wireway(a:Stock) {
  const {g,m,fine,cut}=a
  const at=(u:number):V=>[3.651*u,4.938+1.043*u*u,-.07]
  for(const s of signs){
    const x=4.422*s
    shoe(a,x,-.233,.989,1.223,.382)
    const p=(u:number,v:number,d:number):V=>[x+s*u,v,d]
    g.loft(m.inlay,[
      [.319,.446,.351,.101,-.237],[.892,.391,.326,.079,-.168,-.022*s],[2.734,.238,.209,.041,-.071,-.124*s],
      [4.915,.197,.201,.059,-.066,-.296*s],[5.818,.279,.317,.082,-.06,-.197*s],[6.229,.303,.343,.093,-.057,-.116*s],
    ],[x,0,0],upright)
    g.box(iron,p(.016,1.391,-.173),[.83,1.154,1.008],cut)
    for(const j of signs){
      const z=.321*j-.04
      g.beam(iron,p(-.153,1.584,z),p(-.823,5.977,z),.207,.158,cut)
      g.beam(m.panel,p(-.263,2.027,z),p(-.616,4.383,z),.311,.193,cut)
      g.box(m.inlay,p(-.793,5.792,z),[.669,.614,.189],cut)
      if(fine)for(const v of [2.29,2.751,4.169]){
        const q=p(-.257-.143*(v-2.041),v,z)
        g.box(m.frame,q,[.258,.103,.359],.013)
        bolt(a,add(q,[0,0,.1795*j]),j>0?front:aft,.019)
      }
    }
    g.box(m.frame,p(-.496,6.134,-.07),[1.322,.48,.914],cut)
    g.box(m.inlay,p(-.481,6.367,-.07),[1.527,.212,1.045],cut)
    g.loft(m.panel,[[6.392,.584,.819,.12],[6.479,.594,.802,.103],[6.641,.113,.698,.03]],[x-.491*s,0,-.07],upright)
    g.box(iron,p(-.191,6.212,-.064),[.254,.367,1.306],cut)
    for(const j of signs){
      const b=j>0?front:aft
      const q=p(-.192,6.195,.609*j-.063)
      g.band(iron,q,-.141,.139,.241,0,.021,fine?18:8,front)
      g.band(m.trim,q,-.094,.081,.256,.198,.009,fine?18:8,front)
      if(fine)bearing(a,add(q,[0,0,.136*j]),b,.172,m.inlay)
    }
    g.box(m.inlay,p(-.155,1.083,.19),[.668,.722,.676],cut)
    g.loft(m.inlay,[[1.901,.461,.431,.082],[2.017,.481,.433,.083],[2.15,.214,.381,.047]],p(0,0,-.159),upright)
    if(fine){
      const frontPlate=p(.139,1.589,.353)
      stamp(a,iron,frontPlate,front,clip(.387,.452,.039),.073,.009)
      vents(a,spot(frontPlate,front,0,.019,.013),front,.263,.212,4,m.inlay)
      for(const j of signs)pinhead(a,spot(frontPlate,front,j*.123,-.17),front,.019)
      const low=p(.01,.634,.247)
      stamp(a,m.frame,low,front,clip(.732,.142,.022),.078,.008)
      for(const j of signs)bolt(a,spot(low,front,j*.287,.012),front,.019)
      bleed(a,spot(low,front,.246,.035),front,.096,.103,m.frame,salt)
    }
    const service=p(-.155,1.076,.561)
    stamp(a,m.panel,service,front,clip(.642,.669,[.101,.053,.053,.091]),.079,.017)
    stamp(a,m.inlay,spot(service,front,0,.083,.036),front,clip(.473,.208,.056),.047,.014)
    if(fine) {
      const hatch=spot(service,front,0,.072,.054)
      bezel(a,hatch,front,.351,.114,.016,.039,.017,oil,m.glass)
      g.box(zinc,spot(hatch,front,-.043,0,-.006),[.196,.016,.012])
      for(const u of signs)for(const v of signs)bolt(a,spot(service,front,.239*u,.23*v),front,.024)
      const handle=spot(service,front,0,-.179,.069)
      g.pipe(zinc,add(handle,[-.123,0,0]),add(handle,[.124,0,0]),.018,10)
      for(const j of signs)g.pipe(iron,spot(service,front,.107*j,-.179),spot(handle,front,.107*j,0,.008),.021,9)
      bleed(a,spot(service,front,.245,.209),front,.047,.289,m.panel,salt)
    }
    g.band(m.trim,p(-.151,2.067,-.047),-.26,.244,.264,0,.027,fine?18:8,upright)
    line(a,gasket,[p(.102,1.528,-.081),p(.241,2.057,-.074),p(.164,4.589,-.073),p(.184,5.991,-.076)],.061,.147)
    for(const v of [2.391,3.903,5.494])g.box(iron,p(-.008,v,-.066),[.571,.117,.223],cut)
    bushing(a,p(-.307,3.727,-.058),p(-.546,5.313,-.063),.234,fine?8:5,m.panel)
    if(!fine)continue
    for(const j of signs){
      const q=p(-.196,1.419,j*.321-.069)
      g.pipe(copperOxide,q,p(.111,1.593,j*.335-.119),.019,8)
      if(j>0){
        const face=side(s)
        stamp(a,iron,p(.447,1.342,-.172),face,clip(.724,.819,[.027,.118,.117,.016]),.058,.014)
        const plate=p(.469,1.329,-.194)
        stamp(a,m.inlay,plate,face,clip(.648,.721,.032),.033,.019)
        for(const k of signs)for(const t of signs)bolt(a,spot(plate,face,k*.251,.282*t),face,.019)
        patch(a,plate,face,.331,.421,iron)
      }
    }
  }
  const n=10
  for(let i=0;i<n;i++){
    const u=2*i/n-1,p=at(u),q=at(u+2/n),b=along(p,q)
    const center=mul(add(p,q),.5),L=Math.hypot(...sub(q,p))
    g.box(m.frame,center,[L-.043,.377,.69],cut,b)
    g.box(i===7?zinc:m.panel,center,[L-.125,.461,.748],cut,b)
    const boot=at(u)
    g.band(iron,boot,-.116,.116,.282,0,.021,fine?16:8,front)
    for(const s of signs){
      const face=s>0?front:aft
      const pad=add(center,[0,0,.399*s])
      const pane=tilt(Math.atan2(q[1]-p[1],q[0]-p[0]))
      const axes:[V,V,V]=[face[0],mul(pane[0],s),pane[1]]
      stamp(a,m.inlay,pad,axes,clip(.439,.21,[.016,.052,.047,.018]),.071,.011)
      const node=add(boot,[0,0,.281*s])
      g.band(m.frame,node,-.148,.146,.166,0,.014,fine?12:7,front)
      if(!fine)continue
      bearing(a,spot(node,face,0,0,.146),face,.099,m.trim)
      for(const j of signs)pinhead(a,spot(pad,axes,.161*j,.014),face,.021)
      if(s>0&&i===7)patch(a,pad,axes,.214,.166)
      g.box(iron,add(center,[0,.233,.299*s]),[L-.181,.063,.074],.007,b)
    }
  }
  for(const s of signs){
    const z=.602*s-.07
    const top=feeder(a,[-4.218,6.196,z],[4.218,6.196,z],.037,.464,iron,[.12,.881])
    const drain=feeder(a,[-3.669,5.992,-.067+.31*s],[3.669,5.992,-.067+.31*s],.039,1.237,m.inlay,[.172,.442,.713])
    for(let j=1;j<=9;j++){
      const p=at(.2*j-1),q=top((p[0]+4.218)/8.436)
      const lower=add(p,[0,.024,.402*s])
      g.pipe(zinc,lower,q,.027,fine?8:5)
      g.box(iron,q,[.114,.126,.116],cut)
      const drop=drain(j/10)
      g.box(oil,add(drop,[0,.031,0]),[.069,.183,.107],cut)
      if(!fine)continue
      const face=s>0?front:aft
      bolt(a,spot(q,face,0,0,.058),face,.017)
      ferrule(a,add(mul(lower,.748),mul(q,.252)),sub(lower,q),.027)
    }
  }
}


/** Terrestrial reuse. The high tower winds a pilot rope. The low tower
 * houses a counterweight, so the old leads can be taken down individually
 * without rigging a platform in the roadway. */
export function winchMasts(a:Stock){
  const {g,m,fine,cut}=a,n=fine?18:8
  for(const s of signs) {
    const left=s<0,x=s*4.422,y=left?6.716:5.768
    const p=(u:number,v:number,z:number):V=>[x+u*s,v,z]
    shoe(a,x,-.233,.942,1.095,.392)
    g.box(iron,p(0,.524,-.233),[.813,.397,.981],cut)
    g.box(m.tread,p(0,1.059,-.188),[.646,.923,.756],cut)
    for(const j of signs){
      const z=.426*j-.076
      g.beam(m.frame,p(.203,.543,z),p(.192,y,z),.127,.138,cut)
      g.beam(m.inlay,p(-.246,.567,z),p(-.218,y,z),.156,.113,cut)
      for(let i=0;i<5;i++) {
        const h=(y-1.253)/5,lower=1.139+i*h
        const k=i%2===1?1:-1
        g.beam(i===3?m.trim:iron,p(-.219*k,lower,z),p(.22*k,lower+h,z),.064,.072+k*.007,cut*.44)
        if(!fine)continue
        const knot=p(-.219*k,lower,z+j*.069)
        const b=j>0?front:aft
        stamp(a,iron,knot,b,clip(.161,.267,.022),.057,.006)
        for(const v of signs)bolt(a,spot(knot,b,0,.078*v),b,.021)
      }
    }
    for(const v of [1.485,3.27,4.792,y-.052]){
      g.box(iron,p(0,v,-.071),[.671,.137,1.096],cut)
      if(fine)for(const t of signs)for(const j of signs)pinhead(a,p(.22*t,v,j*.548-.071),j>0?front:aft,.026)
    }
    g.box(m.frame,p(0,y-.327,-.041),[.693,.728,.351],cut)
    const block=p(.045,y-.307,.231)
    g.band(oil,block,-.246,.226,.342,0,.034,n,front)
    g.band(zinc,block,.145,.263,.29,.107,.009,n,front)
    g.band(m.tread,block,.181,.303,.166,0,.017,n,front)
    g.band(m.frame,block,.258,.307,.331,.27,.008,n,front)
    if(fine){
      bearing(a,spot(block,front,0,0,.303),front,.149,iron)
      for(let j=0;j<10;j++){
        const v=Math.PI*j*.2
        pinhead(a,spot(block,front,.303*Math.sin(v),.303*Math.cos(v),.307),front,.017)
      }
      const crank=p(.123,y-.551,-.282)
      g.box(iron,crank,[.258,.304,.223],.021)
      g.pipe(zinc,block,crank,.051,12)
    }
    // Two vertically separated porcelain strings, a pulley bypass and
    // the glass-fibre pilot line all terminate in different lugs.
    for(const j of signs){
      const v=y-.343+j*.327,z=j*.59-.049
      g.beam(zinc,p(-.139,v-.148,-.032),p(-.204,v-.101,z),.084,.082,cut*.31)
      g.box(m.inlay,p(-.203,v,z),[.304,.257,.263],cut)
      const toward=p(-.819,v,z)
      bushing(a,p(-.272,v,z),toward,.137,5,tone(m.trim,carbon,.341))
      g.band(iron,toward,-.133,.134,.111,0,.011,n,across)
      if(fine) {
        const b=side(-s)
        g.band(bitumen,toward,-.047,.053,.122,.106,.004,14,b)
        bolt(a,spot(toward,b,.051,.04,.134),b,.021)
        bolt(a,spot(toward,b,-.052,-.039,.134),b,.021)
      }
    }
    const trunk=p(.327,2.512,-.057)
    if(left) {
      // Soft-start transformer with individually cooled oil tanks.
      g.box(m.inlay,p(-.013,2.447,-.046),[.577,1.611,.638],cut)
      distribution(a,s,x,2.419,.749,.743,1.232)
      const barrel=p(.018,3.942,-.146)
      g.turn(m.trim,barrel,[[-.594,0],[-.562,.289],[-.518,.314],[.52,.314],[.567,.246],[.573,0]],n,upright)
      for(const v of [-.436,.422]){
        g.band(iron,barrel,v-.051,v+.057,.354,.288,.014,n,upright)
        g.box(m.frame,p(0,3.942+v,-.33),[.667,.076,.374],cut)
      }
      for(let i=0;i<6;i++){
        const q=p(-.317,3.648+i*.119,-.132)
        g.box(iron,q,[.357,.044,.546],cut*.47)
      }
      g.box(m.tread,p(-.174,4.612,.013),[.877,.085,.84],cut)
      g.box(iron,p(-.112,4.703,.187),[.734,.176,.167],cut*.91)
      for(const v of signs)bushing(a,p(v*.165,4.688,.225),p(v*.165,5.23,.299),.091,3,m.inlay)
      line(a,bronzePatina,[p(-.123,2.978,.188),p(-.123,3.45,.514),p(-.123,4.069,.514),p(-.123,4.069,.011)],.035,.109)
    } else {
      g.box(m.inlay,p(-.144,1.477,.177),[.942,1.841,.863],cut)
      const door=p(-.144,1.487,.631)
      stamp(a,iron,door,front,clip(.857,1.708,.044),.068,.013)
      stamp(a,m.panel,spot(door,front,-.023,.034,.033),front,clip(.734,1.544,.048),.049,.008)
      g.pipe(gasket,p(.045,5.518,.458),p(.045,2.393,.458),.041,n)
      g.box(m.trim,p(.044,3.103,.415),[.414,.877,.256],cut)
      for(const v of [2.853,3.127,3.41])g.box(iron,p(.044,v,.414),[.456,.055,.319],cut*.43)
      if(fine) {
        const q=spot(door,front,-.023,.034,.033)
        patch(a,spot(q,front,.018,.318),front,.476,.396,m.inlay)
        vents(a,spot(q,front,0,-.262,.013),front,.513,.411,8,m.tread)
        for(const y of [-.624,.041,.578]){
          hinge(a,spot(q,front,-.352,y),front,.207)
          bolt(a,spot(q,front,.303,y),front,.026)
        }
        bleed(a,spot(q,front,.284,.539),front,.083,.427,m.panel,carbon)
        tag(a,spot(q,front,-.118,.043,.004),front,.294,'warning')
        number(a,'L12',spot(q,front,0,-.606),front,.109)
      }
    }
    line(a,bitumen,[p(0,.449,-.384),p(.342,.893,-.421),trunk,p(.324,y-1.316,-.054),p(.316,y-.38,-.174),p(0,y-.38,-.129)],.052,.091)
    for(const v of [1.299,2.107,3.401,4.215])g.box(iron,p(.241,v,-.107),[.296,.084,.344],cut*.38)
  }
  for(const s of signs){
    const z=s*.59-.049,v=s*.327-.343
    feeder(a,[-3.539,6.716+v,z],[3.539,5.768+v,z],s===1?.05:.037,s===1?1.202:.931,s>0?rubber:bitumen,[.221,.339,.74])
  }
  const pilot=feeder(a,[-4.397,6.667,.426],[4.467,5.694,.433],.037,.766,iron,[.12,.87])
  const old=feeder(a,[-4.316,6.397,.301],[4.413,5.448,.302],.028,1.271,gasket,[.262,.658])
  for(const j of [.166,.375,.625,.833]){
    const p=pilot(j),q=old(j)
    g.pipe(scuff,p,q,.013,fine?8:5)
    for(const v of [p,q])g.box(iron,v,[.078,.102,.081],cut*.39)
  }
  for(const j of [1,2,3]){
    const p=old(.176*j),q=old(.176*(j+1))
    braid(a,cubic(p,add(p,[.083,-.314,.11]),add(q,[-.141,-.31,.151]),q,fine?12:5),.012,copperOxide,fine?8:5)
  }
  g.pipe(rubber,[-4.411,6.295,.443],[-4.411,3.117,.435],.033,8)
}

export const festoon:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  if(a.frost)wireway(a)
  else if(a.dust)winchMasts(a)
  else crossarms(a)
}

