import { add, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { black, brass, front, sides, type Shop } from '../shops/joinery'
import { jade, milk, ember, dry, tin, copper, presswork, rivet, numerals } from '../shops/bench'
import { word } from '../shops/signs'

const paper=metal.grit(0xdbcaab),terracotta=metal.grit(0xa2532c)
const linen=metal.cord(0x998060),enamel=metal.enamel(0x406274)

// Queue stations are built around three different mounting points:
// railway post, overhead heated conduit, side of the clay cooler.
// Read real status from the take-up wheel or the ticket register.
export function orderStation(s:Shop,at:V){
  const {g,fine,theme}=s
  const p=(x:number,y:number,z:number)=>add(at,[x,y,z])
  const n=fine?24:12
  if(theme==='ice'){
    presswork(s,enamel,p(0,.031,-.003),front,.354,.773,.106,.035,.008,tin)
    g.box(tin,p(.012,.173,.043),[.432,.417,.065])
    presswork(s,milk,p(.001,.151,.082),front,.45,.437,.061,.009,.004)
    g.box(black,p(-.004,.156,.116),[.376,.238,.026])
    g.box(enamel,p(.009,.316,.099),[.477,.056,.089])
    numerals(s,'27',p(-.021,.168,.129),.129,ember)
    for(const k of sides){
      g.box(k===1?ember:dry,p(.136,.141+k*.041,.131),[.016,.043,.009])
      g.box(tin,p(k*.133,-.197,.049),[.017,.217,.042])
    }
    g.box(black,p(-.017,-.19,.064),[.219,.214,.051])
    g.band(brass,p(-.017,-.19,0),.088,.101,.085,.074,0,n,front)
    g.pipe(enamel,p(-.017,-.19,.082),p(-.017,-.19,.097),.078,n)
    if(fine){
      g.box(ember,p(-.017,-.196,.096),[.038,.051,.007])
      for(const k of sides)rivet(s,p(.187*k,-.029,.1125),front,.009)
    }
    return
  }
  if(theme==='badlands'){
    // Fallboard protects the contacts, with a shield above the reader.
    g.loft(terracotta,[[-.053,.167,.311,.021],[.012,.226,.329,.023],
      [.047,.219,.314,.022]],at,front)
    g.box(black,p(-.028,.096,.053),[.326,.351,.028])
    g.box(tin,p(-.027,.282,.069),[.391,.067,.161])
    g.box(linen,p(-.027,.283,.141),[.41,.047,.052])
    g.box(ember,p(-.027,.247,.094),[.305,.019,.047])
    g.pipe(copper,p(-.029,.089,.053),p(-.029,.089,.102),.129,n)
    g.pipe(black,p(-.029,.089,.099),p(-.029,.089,.117),.088,n)
    numerals(s,'8',p(-.028,.088,.117),.087,ember)
    if(fine)for(let j=0;j<7;j++){
      const a=-1.42+.48*j
      const u=-.029+.107*Math.sin(a),v=.089+.107*Math.cos(a)
      g.pipe(j===5?ember:dry,p(u,v,.099),p(u,v,.107),.009,7)
    }
    g.box(black,p(.014,-.184,.061),[.358,.123,.059])
    g.box(brass,p(.011,-.168,.085),[.3,.067,.036])
    g.box(dry,p(.019,-.173,.103),[.253,.029,.019])
    g.box(paper,p(.046,-.176,.117),[.146,.014,.061])
    g.box(paper,p(.049,-.215,.143),[.139,.088,.011])
    if(fine)for(const k of sides)g.box(milk,p(k*.132,-.259,.051),[.029,.031,.026])
    return
  }
  // Die-cast oblong gate with a little clutch above the paper return.
  presswork(s,jade,p(0,-.03,-.005),front,.429,.77,.089,.044,.008,brass)
  presswork(s,black,p(0,.137,.048),front,.384,.299,.031,.027,.006)
  presswork(s,milk,p(0,.202,.066),front,.329,.112,.038,.018,.004)
  word(s.w,'WAKE',p(0,.202,.085),.058,jade,false)
  g.box(tin,p(-.026,.071,.069),[.193,.082,.023])
  g.box(black,p(-.026,.069,.082),[.161,.052,.017])
  numerals(s,'36',p(-.026,.07,.0905),.034,ember)
  g.pipe(ember,p(.119,.068,.051),p(.119,.068,.078),.027,n)
  g.pipe(copper,p(-.039,-.139,.029),p(-.039,-.139,.071),.11,n)
  g.pipe(tin,p(-.039,-.139,.069),p(-.039,-.139,.107),.078,n)
  g.pipe(black,p(-.039,-.139,.104),p(-.039,-.139,.132),.062,n)
  g.beam(brass,p(-.055,-.122,.131),p(.012,-.178,.129),.019,.022)
  g.box(tin,p(.119,-.173,.046),[.079,.182,.078])
  g.box(black,p(.119,-.137,.078),[.047,.081,.019])
  g.box(dry,p(-.008,-.308,.05),[.289,.073,.069])
  g.box(paper,p(-.032,-.313,.088),[.157,.012,.072])
  g.box(paper,p(-.031,-.357,.12),[.151,.097,.012])
  if(fine){
    for(const k of sides)rivet(s,p(k*.183,.306,.0395),front,.009)
    for(let j=0;j<6;j++)g.box(j===3?jade:black,p(-.082+j*.014,-.36,.126),[.006,.047,.004])
  }
}
