/** High-bay fittings. A caged discharge lamp, two sealed strip trays and
 * three individually aimed, hooded spots. In each case the counterface of
 * the reflector remains visible from below the service line. */
import { type V, type Axes, add, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, line, oil, gasket } from '../stock.ts'
import { aft,bearing,bezel,bolt,braid,clip,cubic,ferrule,
  iron,pinhead,scuff,side,slip,spot,stamp,table,
  tag,underside,vents,zinc } from '../precision.ts'
import { bitumen,bleed,bluing,carbon,rust,salt,tangent } from '../aging.ts'
import { hem,membrane } from '../skins.ts'
import { plate } from './build.ts'

export function pendant(a:Stock){
  plate(a,0,0,.716,.471)
  if(a.frost)strips(a)
  else if(a.dust)rack(a)
  else highBay(a)
}

function highBay(a:Stock){
  const {g,m,fine,cut}=a,n=fine?36:16,c:V=[0,3.63,0]
  g.band(iron,c,.295,.896,.071,0,.011,n,upright)
  g.turn(m.inlay,c,[[-.114,.421],[-.059,.487],[.201,.272],[.364,.211],[.417,.131],
    [.419,0]],n,upright)
  g.band(iron,c,-.146,-.043,.498,.416,.009,n,upright)
  g.band(scuff,c,-.166,-.039,.438,.304,.017,n,upright)
  g.turn(m.glow,c,[[-.211,0],[-.205,.157],[-.143,.35],[-.107,.367]],n,upright)
  g.band(iron,c,.414,.496,.116,.052,.009,n,upright)
  g.band(oil,c,.557,.69,.122,.061,.011,n,upright)
  g.band(m.trim,c,.708,.842,.119,.041,.008,n,upright)
  // The outer ring keeps wire ends and retaining clips clear of the
  // convex lens. The two hoops are independently detachable for access.
  for(const j of [-1,0,1]){
    const x=.211*j
    line(a,iron,[[x,3.542,.417],[x,3.367,.231],[x,3.367,-.237],[x,3.552,-.421]],.013,.061)
    line(a,m.trim,[[.407,3.527,x],[.239,3.385,x],[-.238,3.385,x],[-.409,3.517,x]],.014,.057)
  }
  const box:V=[.196,4.247,.062]
  g.box(m.frame,box,[.249,.243,.245],cut)
  g.box(m.inlay,add(box,[0,-.008,.122]),[.231,.188,.047],cut*.39)
  line(a,gasket,[[.247,4.501,.012],[.227,4.297,.038],[.205,4.146,.136],[.188,3.953,.134]],.019,.067)
  a.w.lamp([0,3.405,0],0xffcc89,.53,-.25)
  // The safety lanyard and armoured power lead terminate on opposite
  // sides of the box. Both connections remain visible down the tunnel.
  const q:V=[.321,4.228,.021]
  g.band(zinc,q,-.041,.051,.063,0,.009,8,across)
  g.band(iron,q,.042,.083,.046,0,.009,fine?n:7,across)
  const connector:V=[.184,3.897,.121]
  braid(a,cubic([.398,4.228,.026],[.493,4.204,.037],[.433,3.898,.209],connector,fine?12:6),.017,bitumen,fine?8:5)
  g.box(iron,[-.212,4.476,-.07],[.068,.149,.077],cut*.429)
  braid(a,cubic([-.223,4.438,-.074],[-.302,4.199,-.051],[-.213,4.067,-.052],[-.071,4.163,0],fine?12:6),.011,scuff,fine?8:5)
  g.band(iron,c,-.152,-.136,.511,.397,fine?.005:0,n,upright)
  if(!fine)return
  g.band(slip,c,-.062,-.039,.503,.429,.004,n,upright)
  g.band(iron,c,.193,.244,.276,.209,.011,n,upright)
  for(let k=0;k<6;k++){
    const y=.243+k*.026
    g.band(k===0?m.trim:zinc,c,y-.004,y+.009,.267-.006*k,.183,.003,n,upright)
  }
  for(let k=0;k<12;k++){
    const t=Math.PI*(k+.5)/6
    const at=(r:number,y:number):V=>[r*Math.cos(t),3.63+y,r*Math.sin(t)]
    // A stamped radial ridge runs from the die at the spigot to the
    // rolled skirt. Retaining clips only occupy alternate seams.
    g.beam(k===3||k===8?zinc:m.inlay,at(.481,-.05),at(.272,.204),.016,.027,.004)
    if(k%2===0) {
      g.beam(m.trim,at(.487,-.027),at(.498,-.17),.038,.046,.006)
      g.beam(bluing,at(.499,-.157),at(.388,-.154),.026,.041,.006)
      bolt(a,at(.474,-.169),underside,.017)
    }
  }
  for(const k of [1,11,19,34]){
    const land=tangent(c,upright,.498,n,k,-.056)
    bleed(a,land.c,land.axes,.043,.068,iron,rust)
  }
  vents(a,[.211,4.24,.212],front,.124,.087,4,bluing)
  for(const j of signs)for(const s of signs)pinhead(a,[.196+.084*j,4.239+.067*s,.2075],front,.012)
  ferrule(a,[.244,3.903,.131],[1,.026,.121],.023)
  g.pipe(zinc,[-.256,4.347,-.061],[-.235,4.398,-.07],.022,9)
}

function strips(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  for(const s of signs){
    const p:V=[0,3.631,.227*s],b=s>0?front:aft
    for(const j of signs) {
      const x=.561*j
      const crown:V=[.247*j,4.485,.117*s],ankle:V=[x,3.768,.226*s]
      g.beam(m.inlay,crown,ankle,.052,.067,cut*.41)
      g.box(iron,[x,3.741,.216*s],[.117,.159,.279],cut)
      if(fine) {
        const pin:V=[x,3.796,.283*s]
        g.band(zinc,pin,-.146,.087,.056,0,.006,n,b)
        bearing(a,add(pin,[0,0,.087*s]),b,.036,m.trim)
        g.pipe(m.trim,crown,add(crown,[.061*j,-.131,.02*s]),.047,9)
      }
    }
    g.box(m.frame,p,[1.622,.259,.324],cut)
    const cover=add(p,[0,-.129,0])
    stamp(a,m.panel,cover,underside,clip(1.592,.312,.041),.121,.013)
    const at=(u:number,d:number)=>spot(cover,underside,u,0,d)
    stamp(a,carbon,at(0,.027),underside,clip(1.413,.179,.031),.061,.011)
    for(let j=0;j<5;j++){
      const x=(j-2)*.27
      g.box(m.glow,at(x,.029),[.237,.021,.118],cut*.38)
      if(fine) {
        for(const k of [-1,0,1])g.box(slip,at(x+k*.064,.041),[.008,.034,.123],.003)
        g.box(zinc,at(x+.134,.049),[.021,.097,.19],.006)
      }
    }
    a.w.lamp([0,3.412,.226*s],0xb7d5d8,.42,-.23)
    for(const d of signs)
      g.box(m.inlay,add(cover,[0,-.043,d*.105]),[1.433,.109,.031],cut/3)
    if(fine) {
      for(const d of signs){
        for(const u of [-.615,-.29,.29,.615]){
          const q=add(cover,[u,-.008,d*.133])
          g.box(zinc,q,[.071,.057,.066],.006)
          pinhead(a,add(q,[0,-.0285,0]),underside,.017)
        }
        const q=add(p,[.734*d,0,.173*s])
        stamp(a,iron,q,b,clip(.097,.218,[.026,.009,.027,.009]),.038,.006)
        for(const y of [-.069,.064])bolt(a,add(q,[0,y,0]),b,.017)
      }
      const face=add(p,[0,0,.174*s])
      stamp(a,m.panel,face,b,clip(1.307,.208,[.024,.037,.044,.013]),.04,.011)
      const access=spot(face,b,-.173,.004,.009)
      bezel(a,access,b,.597,.144,.027,.043,.011,bluing,iron)
      vents(a,spot(access,b,0,.011,.004),b,.37,.074,4,m.trim)
      for(const u of [-.533,.187,.52]){
        const p=spot(face,b,u,.054)
        bolt(a,p,b,.019)
        if(u<.3)bleed(a,p,b,.062,.129,m.panel,salt)
      }
      g.pipe(zinc,[-.699,3.753,.361*s],[.701,3.753,.361*s],.021,n)
      for(const x of [-.619,-.213,.211,.619])g.band(m.inlay,[x,3.753,.361*s],-.031,.03,.033,.016,.005,n,across)
    }
  }
  const box:V=[-.053,3.803,0]
  g.box(iron,box,[.49,.203,.476],cut)
  g.box(m.panel,add(box,[0,.114,0]),[.46,.066,.446],cut*.41)
  g.box(gasket,[0,4.415,.087],[.114,.144,.118],cut*.72)
  line(a,gasket,[[0,4.427,.079],[0,4.267,.226],[-.042,4.063,.231],[-.057,3.893,.064]],.023,.063)
  for(const j of signs){
    const q:V=[-.051+.188*j,3.95,.154]
    if(fine)pinhead(a,q,table,.021,iron)
    const r:V=[.131*j,3.88,-.18]
    braid(a,cubic(r,[.306*j,3.921,-.182],[.433*j,3.89,-.269],[.468*j,3.713,-.216],fine?12:6),.014,bitumen,fine?8:5)
  }
  if(fine){
    ferrule(a,[-.055,3.942,.103],[0,.832,.571],.032)
    const lift:V=[-.029,3.684,0]
    stamp(a,iron,lift,underside,clip(.303,.129,.027),.07,.007)
    tag(a,add(lift,[0,-.005,0]),underside,.168,'isolation')
  }
}

function rack(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?24:10
  g.box(iron,[0,4.261,.011],[.347,.373,.219],cut)
  g.box(m.tread,[0,4.073,0],[1.444,.121,.208],cut)
  g.box(m.inlay,[0,4.121,-.059],[1.366,.083,.172],cut*.48)
  if(fine){
    const p:V=[0,4.281,.138]
    stamp(a,m.inlay,p,front,clip(.299,.256,[.028,.054,.028,.014]),.061,.011)
    vents(a,add(p,[0,.019,.004]),front,.183,.13,5,iron)
    for(const j of signs)pinhead(a,add(p,[.101*j,-.083,0]),front,.016)
    bleed(a,add(p,[.101,-.079,0]),front,.041,.039,m.inlay,rust)
    g.pipe(iron,[-.671,4.17,-.066],[.67,4.17,-.066],.021,n)
    for(const s of signs)g.band(m.trim,[.504*s,4.17,-.066],-.027,.027,.039,.012,.004,n,across)
  }
  for(const j of [-1,0,1]) {
    const x=.491*j,p:V=[x,3.784,.037],axes=roll(.549-.184*j),b:Axes=[axes[2],axes[0],axes[1]]
    const local=(u:number,v:number,d:number)=>spot(p,b,u,v,d)
    for(const s of signs){
      const q=add(p,[.172*s,0,0])
      g.beam(bluing,q,[x+.149*s,4.094,.019],.056,.044,cut*.29)
      g.band(iron,p,.144,.194,.072,0,.008,n,side(s))
      g.box(iron,[x+.151*s,4.043,.018],[.084,.121,.146],cut*.49)
      if(fine){
        bearing(a,add(p,[.194*s,0,0]),side(s),.061,m.trim)
        bolt(a,[x+.151*s,4.048,.091],front,.02)
      }
    }
    g.band(m.frame,p,-.169,.092,.156,0,.017,n,b)
    g.turn(j===-1?bluing:m.inlay,p,[[.031,.118],[.135,.204],[.198,.218],[.222,.204],[.224,.176],[.066,.097]],n,b)
    g.turn(m.glow,p,[[.104,.121],[.146,.147],[.171,.129],[.182,.058],[.182,0]],n,b)
    g.band(iron,p,.169,.216,.219,.167,.009,n,b)
    a.w.lamp(local(0,0,.214),0xffbe7e,.36,-.35)
    g.band(zinc,p,-.231,-.139,.127,0,.011,n,b)
    // Deep front eyebrow is rolled from sheet. A slight pitch change on
    // the centre lamp shields the centreline from spill off the near beam.
    const hood=(u:number,v:number):V=>{
      const t=(u-.5)*2.876
      return local(.225*Math.sin(t),.222*Math.cos(t)+.003*v,
        .139+(.157+.032*Math.cos(t)+(j===0?.023:0))*v)
    }
    membrane(a,hood,b[2],fine?17:7,2,.017,j===1?iron:m.tread,carbon)
    if(!fine)continue
    hem(a,t=>hood(t,1),18,.009,bluing)
    for(const j of signs){
      const p=local(.084*j,0,.217)
      g.pipe(gasket,add(p,[0,-.175*b[2][1],-.175*b[2][2]]),add(p,[0,.175*b[2][1],.175*b[2][2]]),.009,7)
      g.pipe(iron,local(-.178,.046*j,.228),local(.178,.046*j,.228),.008,7)
    }
    for(let k=0;k<4;k++) {
      const z=-.159+.036*k
      g.band(k===1?scuff:iron,p,z-.006,z+.009,.176,.141,.004,n,b)
    }
    g.band(iron,p,-.247,-.219,.093,.029,.005,n,b)
    const q=local(0,0,-.225)
    ferrule(a,local(0,0,-.249),b[0],.031)
    braid(a,cubic(q,add(q,[0,.057,-.157]),[x+.055,4.09,-.233],[x,4.155,-.068]),.016,bitumen)
    const ring=local(0,0,.218)
    for(let k=0;k<5;k++){
      const t=.181+k*Math.PI*.4
      pinhead(a,spot(ring,b,.195*Math.cos(t),.195*Math.sin(t)),b,.013)
    }
  }
}

