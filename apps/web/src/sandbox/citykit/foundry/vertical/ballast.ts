// The return travels in the narrow channel behind the deck lift. Only
// the runner webs and the swaged socket are interchangeable in service.
import { add, Y, Z, type Coating, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { front, shade, sides, strand, bezier, tau, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  aft, ash, black, bolt, bolts, boot, brass, circle, clay, cold, dust, earth, felt, ice, ink,
  label, left, moss, nickel, oil, opaque, point, red, right, salt, socket, steel,
  trunnion, vehicle, type Bench,
} from './frame.ts'

export const ballast=vehicle('return-ballast',[1.62,.91,2.582],{
  mount:'wall',
  use:'Hang from the return of a facade lift. Mate the back slippers to the 1.04 m gauge. Keep the entire vertical path clear of service decks.',
  clearance:[.134,0,.26,.241],
  sockets:[
    socket('left-runner',[-.52,1.22,-.455],aft[0]),socket('right-runner',[.52,1.22,-.455],aft[0]),
    socket('thimble',[0,2.582,0],Y),
  ],
},{alpine,ice:frost,badlands:slag})

function runners(b:Bench,cap:Coating){
  const {g,fine}=b
  for(const s of sides){
    const p=point([s*.52,1.22,-.455])
    // A dry film on the mating face. Access screws go in from the sides.
    g.box(brass,p(0,0,.021),[.136,.53,.042],.007)
    g.box(black,p(0,0,.061),[.178,.569,.062],.012)
    g.box(cap,p(0,0,.119),[.156,.432,.117],.018)
    if(fine){
      for(const t of sides){
        const c=p(.089*s,.211*t,.06)
        bolt(b,c,[s,0,0],.016)
        g.box(nickel,p(0,.258*t,.073),[.117,.046,.06],.005)
      }
    }
  }
  const swage:V=[0,2.582,0]
  g.band(black,swage,-.181,-.071,.097,0,.007,fine?20:8,vertical)
  g.band(cap,swage,-.113,-.021,.082,0,.006,8,vertical)
  g.band(nickel,swage,-.047,0,.063,0,.006,fine?18:8,vertical)
  if(fine)for(const s of sides)bolt(b,add(swage,[0,-.141,.097*s]),[0,0,s],.017,steel)
}

const shale=metal.grit(0x454644)
const bank=metal.grit(0x686659)
// Rain. Replaceable courses of rough quarry scrap stack around a pair
// of through-bolts with a separate calibrated trim plate at the toe.
function alpine(b:Bench){
  alpineCare(b)
  const {g,fine,n}=b
  runners(b,moss)
  g.loft(black,[
    [-.744,.061,.243,.023],[-.564,.089,.31,.031],
    [.564,.089,.31,.031],[.744,.061,.243,.023],
  ],[0,.092,0])
  for(const s of sides){
    const x=.582*s
    g.box(boot,[x,.034,.026],[.281,.068,.439],.013)
    g.box(moss,[x,.193,.021],[.267,.184,.617],.023)
    // The outer strap pinches the tapered headstock. The inner tension
    // rod is independent so a single cracked stone can be changed.
    g.loft(moss,[
      [.197,.087,.224,.021],[.358,.091,.195,.023],
      [1.634,.071,.167,.014,.02*s,.042],[1.86,.093,.184,.021,.029*s,.061],
      [2.191,.067,.13,.012,-.246*s,.03],[2.341,.058,.107,.013,-.397*s],
    ],[x,0,-.08],vertical)
    const post:V=[.589*s,.203,.204]
    g.band(steel,post,0,1.603,.039,0,.007,n,vertical)
    for(const y of [.309,1.683]){
      const p:V=[post[0],y,post[2]]
      g.band(black,p,-.071,.071,.071,.033,.006,n,vertical)
      g.band(oil,p,-.051,.028,.079,.056,.009,6,vertical)
      g.box(black,add(p,[0,.017,-.128]),[.132,.118,.21],.014)
      if(fine){
        g.band(brass,p,.018,.043,.079,.066,.004,14,vertical)
        bolt(b,add(p,[0,-.014,.07]),Z,.015)
      }
    }
    const cheek:V=[s*.628,1.804,-.041]
    g.box(black,cheek,[.316,.316,.453],.038)
    trunnion(b,add(cheek,[0,0,.2265]),.136,front,moss)
    if(fine){
      const at=add(cheek,[s*.158,0,0])
      bolts(b,at,.29,.194,.017,s===1?right:left)
      scuff(g,add(at,[0,.056,.102]),add(at,[0,.033,-.124]),[s,0,0],.013,53)
    }
    g.beam(oil,[.574*s,.447,-.321],[0,.234,-.325],.083,.09,.008)
    g.box(black,[x,1.201,-.277],[.158,.821,.14],.008)
  }
  g.box(black,[0,.317,-.036],[1.18,.19,.499],.029)
  g.loft(oil,[
    [.171,.572,.097,.014],[.212,.549,.118,.012],[.36,.516,.111,.009],
  ],[0,.263,0],front)
  for(let j=0;j<3;j++){
    const y=.204+.061*j
    g.box(j===1?steel:brass,[.05,y,.368],[.791,.051,.085],.006)
    if(fine)for(const t of sides)bolt(b,[.05+t*.326,y,.4105],Z,.013)
  }
  const courses=[.226,.273,.166,.214,.194,.22]
  let floor=.405
  for(const [i,h] of courses.entries()){
    const c:V=[(i%3-1)*.007,floor+h*.5,.236-.002*i]
    const m=i%3===1?shale:shade(bank,.95-.142*(i%2))
    cast(g,m,c,front,1.112,h-.011,.524,fine,
      {lot:i*131+7,pitch:.084,batter:[.023+.011*(i%2),-.013+.009*(i%3)],ties:[2,1]})
    // Felt packing is set back so the shadow line remains continuous.
    g.box(felt,[0,floor,-.037],[1.048,.024,.497],.004)
    if(fine){
      const a=add(c,[-.367,.029,0])
      scuff(g,add(a,[0,0,-.00023]),add(a,[.129,-.018,-.00023]),Z,.009,83*i,shale)
      if(i===4)weep(g,add(c,[.276,.012,-.00017]),[.004,-.077,0],Z,.053,29)
    }
    floor+=h
  }
  g.box(oil,[0,1.739,-.041],[1.227,.132,.557],.02)
  g.box(black,[0,1.811,-.033],[1.071,.061,.443],.012)
  // The movable balance keeper reads an engraved scale. Isolation marks
  // and its lock stay visible through the cross-bracing.
  const c:V=[-.281,1.123,.268]
  g.box(black,c,[.14,1.503,.094],.009)
  g.box(brass,add(c,[0,0,.052]),[.091,1.321,.033],.004)
  g.box(moss,add(c,[0,-.024,.077]),[.164,.157,.062],.009)
  trunnion(b,add(c,[0,-.024,.108]),.053,front,brass)
  if(fine){
    for(let j=0;j<41;j++){
      const y=(j-20)*.031
      if(Math.abs(y+.024)<.106)continue
      const l=j%5===0?.071:.036
      g.box(shale,add(c,[-.04+l*.5,y,.069]),[l,.006,.003])
    }
    for(const s of sides)bolt(b,add(c,[0,s*.706,.047]),Z,.019)
  }
  const bridge:V=[0,2.288,-.062]
  g.loft(black,[[-.437,.059,.099,.008],[-.178,.128,.15,.018],[.156,.123,.152,.017],[.41,.055,.092,.007]],bridge)
  g.box(moss,[0,2.347,-.022],[.377,.234,.251],.023)
  trunnion(b,[0,2.348,.1035],.129,front,oil)
  const plate:V=[.207,1.758,.274]
  g.box(black,plate,[.464,.223,.106],.011)
  g.box(red,add(plate,[0,0,.059]),[.427,.194,.026],.008)
  if(fine){
    bolts(b,add(plate,[0,0,.072]),.376,.146,.011)
    label(b,add(plate,[0,.021,.072]),'TRIM',.054)
    label(b,add(plate,[0,-.041,.072]),'30 KG',.032)
    weep(g,add(plate,[-.188,.073,.072]),[.009,-.115,0],Z,.023,49)
    for(const s of sides){
      const p:V=[s*.266,1.778,-.3195]
      weld(g,add(p,[-.037,0,0]),add(p,[.037,0,0]),aft[0],.005,21+s)
    }
  }
}

// Witness wire does not carry load. It breaks if the keeper changes
// position. The grease reservoir is mounted on the outboard cheek.
function alpineCare(b:Bench){
  const {g,fine,n}=b
  const lead:V=[.272,.777,.284]
  const p=point(lead)
  g.box(oil,lead,[.217,.434,.141],.016)
  g.box(moss,p(0,0,.073),[.197,.361,.057],.017)
  g.box(black,p(.011,.034,.101),[.14,.207,.024],.007)
  g.box(ink,p(.007,.021,.113),[.104,.152,.009],.003)
  g.box(opaque,p(.021,.021,.118),[.043,.143,.011],.003)
  g.box(red,p(.021,-.017,.124),[.033,.013,.007])
  g.band(brass,p(0,-.107,.109),-.021,.037,.033,0,.004,n,front)
  g.box(boot,p(0,-.112,.151),[.039,.017,.017],.003)
  strand(g,felt,bezier([-.257,1.094,.396],[-.04,.809,.432],[.132,.924,.438],p(-.04,.148,.087),fine?24:9),.008,fine?9:6)
  if(fine){
    bolts(b,p(0,0,.1015),.148,.294,.009)
    weep(g,p(.074,.147,.1015),[.008,-.162,0],Z,.021,11)
    for(let i=0;i<8;i++)g.box(oil,p(-.023,.084-.017*i,.118),[i===3?.033:.021,.004,.004])
    g.box(red,p(-.072,.137,.102),[.041,.024,.024],.004)
  }
  for(const s of sides){
    const axis=s<0?left:right
    const c=point([.668*s,1.081,-.088])
    g.box(black,c(),[.067,1.052,.213],.008)
    g.box(s===1?oil:moss,c(.039*s,-.038,0),[.053,.789,.189],.013)
    g.box(oil,c(.068*s,.28,.008),[.036,.076,.217],.007)
    const t=c(.068*s,.013,-.002)
    trunnion(b,t,.073,axis,brass)
    if(fine){
      for(const i of [-.346,.403]){
        g.box(steel,c(.052*s,i,0),[.037,.071,.236],.009)
        bolts(b,c(.0705*s,i,0),.166,.035,.01,axis)
      }
      const j=c(.068*s,-.109,-.005)
      g.box(black,j,[.029,.076,.094],.008)
      g.box(s<0?brass:nickel,add(j,[.016*s,.009,.003]),[.026,.037,.058],.003)
      for(const y of [.121,.168,.215]){
        g.box(boot,c(.066*s,y,.006),[.012,.023,.117],.003)
        g.box(steel,c(.073*s,y+.012,.006),[.023,.013,.111],.002)
      }
      scuff(g,c(.0655*s,-.236,.063),c(.0655*s,-.276,-.044),axis[0],.009,32+s,nickel)
    }
    // Long rear stays, spaced in depth at the crossing. Counterbores lie
    // outside the narrow contact band worn by the rear guide.
    const a:V=[-.467,1.028+s*.518,-.323-s*.028]
    const q:V=[.467,1.028-s*.518,-.323-s*.028]
    g.beam(s<0?oil:steel,a,q,.067,.03,.006)
    for(const pos of [a,q]){
      const shoe=add(pos,[0,0,.041])
      g.box(black,shoe,[.128,.106,.153],.009)
      if(fine)bolt(b,add(shoe,[0,0,-.0765]),aft[0],.022)
    }
  }
}

// Ice. Cold oil trims the ballast between the outer reservoir and the
// small accumulator. A narrow jacket warms the seals during turnover.
function frost(b:Bench){
  const {g,n,fine}=b
  runners(b,ice)
  const count=fine?42:15
  const c:V=[-.132,0,.011]
  const p=point(c)
  g.turn(ice,c,[[.096,0],[.096,.209],[.131,.238],[.15,.261],[.217,.308],[.295,.338],
    [.376,.352],[1.949,.352],[2.052,.334],[2.139,.288],[2.206,.236],
    [2.263,.124],[2.326,.117],[2.326,0]],count,vertical)
  // Outer ceramic segments lap over flexible mats. Four spare bands
  // can be taken off independently of the frost-heater wire.
  for(const [i,[y,z]] of [[.397,.779],[.943,1.231],[1.255,1.562],[1.585,1.923]].entries()){
    const m=i===1?ice:shade(salt,1+.067*Math.cos(i))
    g.band(m,c,y,z,.369,.341,.007,count,vertical)
    if(fine){
      g.band(boot,c,y+.013,y+.024,.371,.363,.002,count,vertical)
      g.band(steel,c,z-.019,z-.011,.373,.367,.002,count,vertical)
    }
  }
  for(const y of [.353,.874,1.956]){
    g.band(black,c,y-.044,y+.042,.393,.31,.011,count,vertical)
    g.band(nickel,c,y-.031,y+.031,.398,.373,.004,count,vertical)
    const band=p(-.129,y,.363)
    g.box(ice,band,[.152,.093,.075],.008)
    if(fine){
      for(const t of sides)bolt(b,add(band,[.044*t,0,.0375]),Z,.016)
      g.band(brass,c,y+.008,y+.015,.402,.395,.001,count,vertical)
    }
  }
  g.band(boot,c,0,.121,.254,0,.012,n,vertical)
  g.band(oil,c,.034,.143,.294,.173,.015,n,vertical)
  g.band(nickel,c,.104,.169,.264,.218,.006,n,vertical)
  g.box(black,p(.095,2.32,-.005),[.551,.181,.272],.027)
  g.box(steel,p(.043,2.403,.002),[.344,.106,.224],.023)
  trunnion(b,p(.031,2.32,.131),.079,front,ice)
  // The two sliders travel on a deep crossbar, with the vessel keyed
  // through a horizontal shoulder to keep the lower end clear of the rail.
  g.loft(ice,[[-.65,.134,.082,.011],[-.287,.167,.116,.013],
    [.359,.134,.104,.013],[.67,.106,.082,.011]],[0,1.219,-.255])
  for(const s of sides){
    const z=-.203
    g.beam(black,[.56*s,1.29,z],[-.163+.154*s,2.316,-.072],.077,.081,.009)
    g.beam(steel,[.527*s,1.181,z],[-.132+.122*s,.184,-.081],.074,.061,.008)
    g.box(black,[s*.532,1.316,z+.022],[.133,.073,.16],.013)
  }
  const heater:V[]=[]
  const steps=fine?121:49
  const radius=.379
  for(let j=0;j<=steps;j++){
    const t=j/steps,a=-.049+tau*(3.102*t-.448)
    const turn=radius-.051*(1-Math.min(1,t*13,(1-t)*13))
    heater.push(p(turn*Math.cos(a),.399+.394*t,turn*Math.sin(a)))
  }
  // Formed around the lower shell at its local diameter, visibly proud
  // only between the retention clips. The cold leg returns to the exchanger.
  strand(g,brass,heater,.017,fine?9:6)
  frostBlanket(b,c)
  const q=point([.482,0,-.008])
  const pod=q()
  g.turn(black,pod,[[.589,0],[.589,.089],[.622,.142],[.696,.164],
    [1.746,.164],[1.794,.141],[1.87,.052],[1.912,.052],[1.912,0]],n,vertical)
  g.band(ice,pod,.713,1.736,.173,.16,.005,n,vertical)
  for(let j=0;j<(fine?17:7);j++){
    const y=.758+j*.939/(fine?16:6)
    g.band(j===4?steel:oil,pod,y-.013,y+.013,.209,.168,.004,n,vertical)
  }
  g.box(ice,q(-.003,1.136,-.189),[.446,.154,.156],.019)
  g.box(black,q(.131,1.193,-.18),[.154,.449,.128],.011)
  const shroud=q(.087,1.239,.165)
  g.box(steel,shroud,[.204,.659,.106],.014)
  g.box(black,add(shroud,[0,-.006,.061]),[.158,.571,.062],.011)
  for(const s of sides){
    const y=1.207+s*.344
    const v=q(.134,y,.131)
    g.box(ice,v,[.101,.098,.124],.013)
    if(fine)bolt(b,add(v,[0,0,.062]),Z,.016)
  }
  g.box(opaque,q(.076,1.308,.261),[.064,.284,.014],.004)
  g.box(cold,q(.076,1.223,.269),[.039,.057,.009],.002)
  g.band(red,q(.091,1.079,.253),-.019,.027,.043,0,.005,n,front)
  g.box(boot,q(.091,1.079,.281),[.013,.051,.011],.002)
  if(fine){
    for(let j=0;j<9;j++)g.box(ink,q(.091,1.196+.029*j,.268),[j%4?.023:.046,.004,.003])
    bolts(b,add(shroud,[0,-.006,.092]),.119,.487,.009)
    weep(g,q(.027,1.476,.257),[.006,-.121,0],Z,.044,83,ash)
  }
  const bends=fine?17:8
  formedTube(g,steel,[q(0,1.861),q(0,2.093),[.432,2.18,-.023],[.176,2.317,-.023]],.038,.094,bends)
  formedTube(g,nickel,[q(0,.664),q(0,.428),q(-.162,.269),p(.188,.269,.014)],.043,.121,bends)
  g.band(steel,pod,1.781,1.929,.076,.047,.007,n,vertical)
  if(fine){
    gland(g,q(0,1.993),Y,.038,n)
    gland(g,q(0,.528),Y,.043,n)
  }
  // Expansion with temperature is read through a real glass-centred
  // differential head. The return on the left is carried in staggered clips.
  const tap=p(.061,1.241,.362)
  g.band(black,tap,-.081,.029,.125,0,.011,fine?29:10,front)
  g.band(nickel,tap,.017,.061,.113,.088,.004,fine?28:10,front)
  g.band(opaque,tap,.024,.042,.093,0,.007,n,front)
  g.band(brass,tap,.037,.061,.024,0,.003,n,front)
  const at=(a:number,r:number):V=>add(tap,[r*Math.cos(a),r*Math.sin(a),.0425])
  g.beam(salt,at(2.243,.005),at(2.243,.067),.009,.006)
  if(fine){
    for(let i=0;i<22;i++){
      const theta=-.701+.212*i
      g.beam(i<3?red:ink,at(theta,.078),at(theta,i%4?.069:.055),.003,.003)
    }
  }
  const hose:V[]=[p(-.144,2.263,-.017),p(-.346,2.263,-.017),p(-.53,1.942,.066),
    p(-.53,.644,.066),p(-.364,.253,.055),p(-.192,.221,.019)]
  formedTube(g,ice,hose,.046,.117,bends)
  for(const y of [.792,1.823]){
    const h=p(-.53,y,.066)
    g.band(oil,h,-.048,.048,.064,.044,.007,n,vertical)
    g.box(steel,add(h,[.128,.003,0]),[.224,.064,.076],.007)
    if(fine){
      gland(g,add(h,[0,.136,0]),Y,.046,n)
      bolt(b,add(h,[.074,.003,.038]),Z,.012)
    }
  }
}

// Three battens keep the coil off ice accretions. Slots and tie-down
// bolts leave the heat exchange face exposed, even at street detail.
function frostBlanket(b:Bench,c:V){
  const {g,fine}=b
  for(const [i,a] of [.281,1.732,3.577,4.852].entries()){
    const dir:V=[Math.cos(a),0,Math.sin(a)]
    const p=(r:number,y:number):V=>add(c,[dir[0]*r,y,dir[2]*r])
    g.beam(ice,p(.395,.337),p(.395,.891),.059,.036,.007)
    for(const y of [.348,.868]){
      g.pipe(steel,p(.347,y),p(.419,y),.041,b.n)
      if(fine)bolt(b,p(.419,y),dir,.014)
    }
    const y=i===2?1.49:i===1?1.515:1.718
    const t=.073*(i%2)
    if(i!==1)g.beam(steel,p(.366,1.001+t),p(.366,1.859-t),.036,.049,.006)
    const v=p(.326,y)
    g.pipe(oil,v,p(.397,y),.089,b.n)
    g.pipe(ice,p(.392,y),p(.417,y),.071,8)
    if(fine)bolt(b,p(.417,y),dir,.024)
  }
  const face=point(add(c,[.037,1.726,.367]))
  g.box(oil,face(),[.206,.122,.052],.014)
  g.box(boot,face(0,0,.024),[.181,.093,.027],.006)
  if(fine){
    label(b,face(0,.013,.0375),'COLD',.035)
    bolts(b,face(0,0,.0375),.151,.059,.007)
    for(let i=0;i<4;i++)g.box(i===2?red:nickel,face(-.045+.03*i,-.019,.038),[.022,.004,.002])
  }
}

// Badlands. Two split buckets recovered from a sinter line are slung
// below a rocking beam. One side receives lightweight coke and slag, the
// other demolition spoil. The handwheel changes the front cross-stop.
function slag(b:Bench){
  const {g,fine,n}=b
  runners(b,clay)
  hopperLatch(b)
  const p=point([0,2.209,0])
  g.loft(oil,[[-.763,.096,.103,.021,0,.008],[-.649,.133,.138,.013],
    [-.528,.11,.119,.017],[.256,.091,.124,.012],[.669,.119,.131,.019],[.755,.083,.111,.009]],p())
  g.box(black,p(-.058,.137,0),[.43,.234,.238],.032)
  trunnion(b,p(-.067,.14,.119),.105,front,earth)
  g.box(oil,p(0,.158,.001),[.212,.166,.201],.018)
  const keel=point([.036,.231,-.06])
  // Slung from the rear. The throat is open so a locking fork can be
  // extracted from below, leaving the two clamshells in their frame.
  g.loft(black,[
    [.074,.412,.223,.024],[.302,.448,.211,.019],
    [.515,.201,.172,.023,0,.029],[1.714,.099,.127,.017,-.101,.011],
    [2.268,.071,.099,.011,-.117],
  ],[0,0,-.102],vertical)
  g.box(steel,[0,1.221,-.258],[1.227,.231,.191],.026)
  for(const s of sides){
    g.beam(oil,[.498*s,1.187,-.273],[.393*s,.234,-.182],.088,.129,.009)
    g.beam(steel,[.492*s,1.246,-.254],[.061*s,2.208,-.074],.087,.126,.013)
    g.box(boot,keel(s*.231,-.17,.041),[.219,.122,.294],.016)
    g.box(earth,keel(s*.224,-.076,.011),[.295,.167,.416],.022)
    const x=s<0?-.378:.351
    const c:V=[x,0,.043],at=point(c)
    const h=s<0?1.401:1.695
    const side=s<0?left:right
    const width=s<0?.313:.253
    g.loft(s<0?clay:oil,[
      [.312,.083,.088,.011,-.143*s], [.463,.207,.156,.013,-.136*s],
      [.881,width-.031,.238,.023],[h,width,.284,.018],[h+.049,width-.013,.269,.016],
    ],c,vertical)
    g.box(black,at(0,h+.008,0),[width*2+.066,.094,.653],.009)
    g.box(ironGate,at(0,h+.055,0),[width*2-.042,.066,.523],.018)
    // Obliquely ribbed jaws leave a real gap through the suspension.
    const top=at(.091*s,2.163,.01)
    const lower=at(.156*s,h-.072,.019)
    g.beam(black,top,lower,.148,.119,.009)
    for(const t of sides){
      const a=at(.107*s,2.193,t*.092)
      const q=at(t*.166,h+.053,t*.217)
      g.beam(t<0?black:steel,a,q,.062,.055,.006)
      if(fine){
        g.band(brass,q,-.041,.041,.046,0,.005,n,vertical)
        bolt(b,add(q,[0,.041,0]),Y,.016)
      }
    }
    const frontPin=at(.102*s,2.201,.125)
    trunnion(b,frontPin,.083,front,clay)
    // A splayed precast heat shield over the inner plate.
    const face:V=at(.019*s,(h+.61)/2,.304)
    cast(g,s<0?dust:ash,face,front,width*1.512,h-.634,.167,fine,
      {ties:[2,3],lot:s+12,pitch:.107,batter:s<0?[-.061,-.03]:[.051,-.087]})
    for(const t of sides){
      const a=at(t*(width-.013),h-.014,.288)
      const q=at(-s*.109+t*.134,.493,.19)
      g.beam(s<0?oil:brass,a,q,.055,.057,.007)
      if(fine){
        bolt(b,add(a,[0,.007,.0385]),Z,.014)
        bolt(b,add(q,[0,.036,.032]),Z,.009)
      }
    }
    const flank=at(s*(width-.013),h-.213,.027)
    g.box(black,flank,[.081,.296,.341],.019)
    trunnion(b,add(flank,[.0405*s,0,0]),.112,side,clay)
    if(fine){
      // Untagged retaining plate and its inspection seal.
      const plaque=add(face,[-.037,h*.172,.009])
      g.box(black,plaque,[.224,.093,.037],.007)
      g.box(s<0?earth:steel,add(plaque,[0,0,.019]),[.211,.078,.016],.005)
      bolts(b,add(plaque,[0,0,.027]),.179,.048,.006)
      label(b,add(plaque,[0,0,.027]),s<0?'12B':'06A',.034)
    }
  }
  // Front stop and the worm drive. Index dogs are visible
  // through the rim. A short slotted carry linkage takes the thrust.
  const motor:V=[-.137,.459,.19]
  g.box(steel,motor,[.343,.358,.273],.029)
  g.band(black,motor,.101,.148,.174,0,.009,n,front)
  g.band(oil,motor,.137,.188,.131,0,.009,n,front)
  g.band(brass,motor,.178,.22,.079,0,.013,8,front)
  g.band(clay,motor,.184,.238,.248,.222,.012,fine?34:12,front)
  const radial=(r:number,a:number,d:number)=>add(motor,[r*Math.cos(a),r*Math.sin(a),d])
  for(let i=0;i<5;i++){
    const a=tau*i/5+.115
    g.beam(nickel,radial(.041,a,.204),radial(.237,a+.191,.213),.026,.027,.004)
    if(fine)bolt(b,radial(.237,a+.191,.238),Z,.009)
  }
  if(fine){
    circle(b,add(motor,[0,0,.188]),front,.112,8,.009)
    for(let i=0;i<23;i++){
      const at=radial(.155,tau*i/23,.154)
      g.band(steel,at,-.014,.024,.014,0,.003,7,front)
    }
  }
}
const ironGate=metal.satin(0x5b554c)

// Return spring and the rear travel flag move with the transfer fork.
// The greenish running edge polished by the fork is visible below it.
function hopperLatch(b:Bench){
  const {g,fine,n}=b
  const p=point([.346,.616,.298])
  g.box(oil,p(),[.209,.184,.118],.016)
  g.box(black,p(.001,.073,.031),[.153,.282,.094],.016)
  g.box(brass,p(.014,.106,.076),[.048,.183,.027],.005)
  const c:V=[.262,.423,.335]
  g.band(steel,c,-.354,.14,.036,0,.005,n,[ [1,0,0],Y,Z ])
  g.box(black,p(-.067,-.153,.026),[.119,.176,.132],.01)
  g.box(oil,p(-.067,-.118,.084),[.087,.127,.049],.007)
  bolt(b,p(-.067,-.118,.1085),Z,.022)
  const path:V[]=[]
  const len=fine?91:33
  for(let j=0;j<=len;j++){
    const t=j/len,a=tau*t*5
    path.push(add(c,[-.169+t*.163,.052*Math.sin(a),.052*Math.cos(a)]))
  }
  strand(g,nickel,path,.008,fine?9:6)
  for(const x of [-.178,.001])g.band(steel,add(c,[x,0,0]),-.021,.022,.068,.024,.006,n,[[1,0,0],Y,Z])
  if(fine){
    scuff(g,p(.014,.124,.0895),p(.017,.173,.0895),Z,.013,33,oil)
    g.box(red,p(.009,.131,.093),[.121,.047,.027],.004)
    for(const t of sides)bolt(b,p(.009+.036*t,.131,.1065),Z,.008)
  }
  // An outside shoulder and removable dust baffle on the longer side.
  const at=point([.616,.861,.037])
  g.box(black,at(),[.178,.29,.313],.019)
  g.box(earth,at(.081,.013,0),[.044,.345,.37],.012)
  for(let j=0;j<(fine?7:4);j++){
    const u=at(.106,-.101+j*.234/(fine?6:3),.001)
    g.beam(steel,add(u,[0,-.016,-.128]),add(u,[.026,.008,.128]),.021,.023,.003)
  }
  if(fine){
    bolts(b,at(.103,.013,0),.299,.292,.011,right)
    const r=point([.442,.832,-.214])
    g.box(black,r(),[.183,.538,.119],.013)
    g.box(oil,r(0,.102,-.051),[.149,.204,.041],.011)
    bolts(b,r(0,.102,-.0715),.109,.157,.01,aft)
  }
  const q=point([-.19,2.2,.096])
  g.box(oil,q(),[.201,.121,.097],.009)
  g.box(red,q(.003,0,.049),[.162,.066,.029],.006)
  if(fine)for(const t of sides)bolt(b,q(.003+.053*t,0,.0635),Z,.013)
}
