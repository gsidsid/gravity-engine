import { armour, carriage, graphite, rescueKit, skid } from './marqueTrail'
import { type V, X, Z } from '../../../vessel/geometry'
import { type Car, sides, iron, steel, alloy, seal } from '../../../urban/fleet/schedule'
import { type Body, cast, ochre, flint, rail, repeater } from './marqueShell'
import { d7Doors } from './d7Doors'
import { end, flank, top, insert, pin, vent } from '../heavy/form'
import { mix, sheet } from '../motor/die'
import { rib } from '../motor/monocoque'
import { roll } from '../motor/pressingDie'
import { coal, edge, garnet, scrub, stove } from './shop'

export const d7:Body={
  ink:graphite,accent:cast,paintwork,
  frame:{
    rear:-2.017,front:1.307,arch:.399,welt:.046,
    ribs:[
      [-2.223,.301,.857,.889,.966,.832,1.014,0],
      [-2.017,.298,.866,.923,.986,.849,1.032,.005],
      [-1.955,.275,.859,.941,.962,.85,1.026,0],
      [-1.509,.275,.86,.942,.936,.847,1.013,0],
      [-1.065,.271,.866,.929,.915,.848,.985,0],
      [-.906,.264,.895,.93,.886,.841,.958,.008],
      [-.111,.263,.903,.926,.838,.839,.939,.019],
      [.907,.269,.891,.927,.852,.838,.953,.014],
      [1.045,.275,.871,.936,.864,.841,.965,0],
      [1.307,.284,.873,.941,.881,.839,.979,0],
      [1.49,.284,.873,.946,.892,.842,.984,0],
      [1.935,.283,.871,.944,.871,.827,.946,0],
      [2.081,.293,.862,.924,.835,.796,.923,.021],
      [2.217,.302,.819,.846,.811,.754,.904,0],
    ],
  },
  posts:[
    [-2.017,-1.896,.736,1.618],
    [-1.277,-1.293,.764,1.651],
    [-.111,-.173,.762,1.653],
    [.998,.721,.746,1.641],
    [1.307,.903,.702,1.606],
  ],
}

// A shallow ladder rack fastens to the four roof shoes. The recovery
// boards lie between the rails, below the 1.89 m tunnel gauge.
function luggage(b:Car){
  const {t,mid,fine}=b
  for(const s of sides){
    const x=s*.643
    roll(b,cast,[[-1.844,.033,.025,.014,x,1.714],[-1.643,.041,.039,.018,x,1.764],
      [-1.49,.033,.031,.015,x,1.787],[.382,.033,.031,.015,x,1.787],
      [.524,.038,.04,.019,x,1.769],[.696,.04,.026,.015,x,1.717]],true)
    for(const z of [-1.534,.452]){
      t.box(coal,[x,1.75,z],[.123,.089,.198],mid?.019:0)
      if(mid)edge(b,[s*.711,1.77,z],flank(s),flint,.144,.061,.053,.013)
      if(fine)for(const q of sides)pin(b,[s*.713,1.768,z+.042*q],flank(s),.012)
    }
  }
  for(const z of [-1.36,-.472,.281]){
    t.loft(flint,[[-.689,.028,.026,.011],[-.622,.04,.032,.013],[-.547,.048,.019,.011],
      [.547,.048,.019,.011],[.622,.04,.032,.013],[.689,.028,.026,.011]],[0,1.792,z],[X,Z,[0,-1,0]])
    if(mid)for(const s of sides)edge(b,[s*.641,1.828,z],top,seal,.099,.107,.052,.018)
  }
  rescueKit(b)
}

// Replaceable rock sliders bolt to the two crossmembers, clear of the
// forward and rear steering arcs. The outside runner has a worn face.
function step(b:Car,s:number){
  const {t,mid,fine}=b
  const x=s*.926
  for(const z of [-.804,.77]){
    t.beam(iron,[s*.695,.361,z],[x,.342,z],.062,.089,mid?.009:0)
    if(fine){
      edge(b,[s*.961,.348,z],flank(s),cast,.12,.078,.059,.011)
      pin(b,[s*.962,.348,z],flank(s),.011)
    }
  }
  t.pipe(cast,[x,.343,-.959],[x,.343,.958],.036,mid?12:7)
  t.box(coal,[s*.886,.381,.011],[.139,.069,1.818],mid?.012:0)
  if(!mid)return
  for(let i=0;i<(fine?13:6);i++){
    const z=-.797+i*(fine?1.58/12:1.58/5)
    t.box(flint,[s*.909,.411,z],[.083,.015,.032])
  }
  for(const z of [-.508,.397]){
    edge(b,[s*.948,.402,z],flank(s),cast,z<0?.669:.837,.059,.116,.012)
    edge(b,[s*.955,.404,z],flank(s),stove,z<0?.627:.795,.021,.028,.007)
    scrub(b,[s*.955,.404,z],flank(s),z<0?.55:.65,.018,43+s+(z<0?134:20))
  }
  // Bolt-on mudflap anchored on the return past the rear tread.
  const a:V=[s*.641,.397,-1.985],d:V=[s*.887,.397,-1.985]
  const l:V=[s*.654,.146,-2.017],r:V=[s*.858,.146,-2.017]
  sheet(b,seal,a,d,r,l,[0,0,-1])
  const inside=([x,y,z]:V):V=>[x,y,z+.007]
  sheet(b,seal,inside(a),inside(d),inside(r),inside(l),[0,0,1])
  sheet(b,seal,d,inside(d),inside(r),r,[s,0,0])
  sheet(b,seal,a,inside(a),inside(l),l,[-s,0,0])
  t.beam(coal,a,d,.029,.044)
  t.beam(cast,l,r,.025,.033)
}

// Heavy stamped protection at both ends. A central removable plate
// shields the steering rack. The rear has a tow receiver instead.
function bumper(b:Car,s:number){
  const {t,mid,fine}=b
  const f=end(s)
  roll(b,cast,[[s*2.065,.811,.087,.037,0,.374],[s*2.243,.904,.085,.039,0,.381],
    [s*2.332,.866,.078,.035,0,.384],[s*2.395,.662,.068,.034,0,.389]],true)
  skid(b,s)
  for(const q of sides){
    roll(b,coal,[[s*2.115,.089,.24,.052,q*.831,.604],[s*2.214,.071,.241,.046,q*.849,.61],
      [s*2.339,.044,.206,.031,q*.829,.618]])
    if(!mid)continue
    const x=q*.456
    insert(b,iron,[x,.397,s*2.411],f,.163,.109,.022,.076,.008)
    // A real opening between the two forged recovery eyes.
    for(const k of sides)t.pipe(ochre,[x+.043*k,.366,s*2.393],[x+.043*k,.287,s*2.426],.017,8)
    t.pipe(ochre,[x-.046,.291,s*2.424],[x+.046,.291,s*2.424],.018,fine?12:8)
    if(fine)for(const k of sides)pin(b,[x+k*.056,.408,s*2.413],f,.011)
    edge(b,[q*.721,.397,s*2.371],f,flint,.161,.076,.105,.014)
  }
  if(s<0){
    insert(b,iron,[0,.354,-2.43],f,.188,.119,.012,.116,.006)
    insert(b,coal,[0,.355,-2.434],f,.083,.084,.007,.021)
  }
}

// The folded front wing carries a fixed saddle above the lamp. The
// release lever locks over a transverse pin on the rolled bonnet edge.
function catchPlate(b:Car,s:number){
  const {t,fine}=b,f=end(1),p=(x:number,y:number,z:number):V=>[s*x,y,z]
  roll(b,coal,[[2.169,.236,.069,.022,s*.589,.792],[2.298,.241,.069,.018,s*.591,.796],
    [2.371,.228,.057,.015,s*.591,.795],[2.388,.197,.043,.011,s*.589,.797]],true)
  roll(b,cast,[[2.111,.097,.046,.024,s*.783,.85],[2.223,.104,.057,.028,s*.784,.859],
    [2.314,.088,.062,.021,s*.781,.851],[2.356,.074,.061,.018,s*.767,.848]],true)
  edge(b,p(.768,.849,2.367),f,seal,.11,.09,.037,.016)
  edge(b,p(.768,.852,2.373),f,iron,.082,.073,.017,.009)
  t.pipe(flint,p(.738,.875,2.381),p(.798,.875,2.381),.011,fine?12:7)
  t.beam(ochre,p(.768,.872,2.381),p(.768,.824,2.39),.038,.015,fine?.004:0)
  if(fine){
    t.pipe(iron,p(.746,.827,2.386),p(.79,.827,2.386),.007,10)
    for(const q of sides)pin(b,p(.768+q*.032,.857,2.374),f,.0055)
  }
}

function front(b:Car){
  const {t,mid,fine}=b,f=end(1)
  roll(b,graphite,[[1.233,.757,.052,.03,0,.953],[1.444,.818,.079,.042,0,.973],
    [1.936,.817,.069,.033,0,.946],[2.238,.802,.064,.031,0,.919],[2.362,.726,.048,.027,0,.897]],true)
  roll(b,cast,[[2.12,.472,.219,.067,0,.653],[2.271,.441,.216,.061,0,.656],
    [2.359,.361,.197,.035,0,.649]],true)
  edge(b,[0,.63,2.39],f,seal,.644,.346,.168,.036)
  if(mid){
    for(const y of [.526,.716])edge(b,[0,y,2.399],f,coal,.629,.023,.028,.004)
    if(fine){
      // The louvres behind the uprights meet the opening at each end.
      for(let i=0;i<13;i++){
        const y=.496+i*.0217
        t.beam(iron,[-.296,y,2.39],[.296,y,2.39],.006,.013)
      }
    }
  }
  for(let j=-2;j<=2;j++){
    const x=j*.112
    t.box(cast,[x,.625,2.394],[.047,.316,.064],mid?.008:0)
    if(fine)edge(b,[x,.624,2.429],f,flint,.009,.282,.014,.003)
  }
  for(const s of sides){
    const x=.571*s
    // The raised bonnet ribs take the fleet finish. Reserve the safety
    // enamel for the two recovery points and the release catches.
    roll(b,graphite,[[1.348,.096,.021,.016,x,1.024],[1.519,.112,.028,.016,x,1.036],
      [1.814,.113,.026,.015,x,1.021],[2.189,.093,.021,.014,x,.97]],true)
    if(!mid)continue
    catchPlate(b,s)
    if(fine)for(const z of [1.567,1.602,1.637,1.672]){
      const y=1.061-.055*(z-1.567)
      t.beam(coal,[x-.066,y,z],[x+.066,y,z],.01,.015,.002)
    }
  }
  // Raised prefilter on the passenger side A-pillar.
  const a:V=[.866,.961,1.572],d:V=[.866,1.141,1.45]
  const h:V=[.772,1.577,1.024]
  t.pipe(coal,a,d,.063,mid?12:6,.057)
  t.pipe(cast,d,h,.056,mid?14:6)
  if(mid){
    // A flexible gaiter bridges the snorkel into the arch top. The
    // two upper clamps meet the intake head and the screen upright.
    t.box(coal,[.854,.942,1.559],[.161,.079,.207],.024)
    t.pipe(seal,[.866,.936,1.589],[.866,1.008,1.54],.076,14,.069)
    t.pipe(flint,[.866,1.003,1.544],[.866,1.015,1.536],.071,14)
    t.pipe(coal,mix(d,h,.8),mix(d,h,.858),.061,14)
    t.pipe(seal,[.866,1.128,1.46],[.862,1.159,1.432],.061,12)
  }
  t.beam(flint,[.723,1.492,1.002],[.815,1.488,1.136],.032,.041)
  edge(b,[.764,1.585,1.121],f,coal,.147,.126,.209,.027)
  if(mid)vent(b,[.764,1.591,1.13],f,.124,.091,5,steel)
  if(fine)t.pipe(flint,mix(d,h,.126),mix(d,h,.16),.059,14)
}

function utilityGate(b:Car){
  const {t,mid,fine}=b,f=end(-1)
  roll(b,graphite,[[-2.024,.807,.252,.065,0,.766],[-2.234,.798,.25,.062,0,.713],
    [-2.314,.691,.223,.057,0,.708],[-2.376,.577,.202,.029,0,.707]],true)
  roll(b,cast,[[-2.006,.748,.074,.021,0,1.019],[-2.118,.713,.093,.024,0,1.003],
    [-2.238,.641,.049,.016,0,.925]])
  roll(b,cast,[[-1.817,.688,.049,.033,0,1.679],[-1.971,.713,.042,.026,0,1.679],
    [-2.074,.652,.027,.017,0,1.654]])
  edge(b,[0,1.656,-2.092],f,garnet,.467,.037,.063,.013)
  for(const s of sides){
    const x=s*.369
    edge(b,[x,.699,-2.379],f,cast,.138,.423,.132,.022)
    if(!mid)continue
    for(const q of sides){
      t.box(coal,[x,.722+q*.143,-2.389],[.102,.067,.068],.008)
      t.pipe(alloy,[x-.04,.718+q*.143,-2.42],[x+.04,.718+q*.143,-2.42],.014,10)
    }
    edge(b,[x,.719,-2.429],f,steel,.047,.274,.041,.011)
    if(fine){
      for(const q of sides)pin(b,[x,.716+q*.109,-2.432],f,.011)
      scrub(b,[x,.718,-2.428],f,.036,.157,s+84)
    }
  }
}

function paintwork(b:Car){
  luggage(b)
  for(const s of sides){
    // Complete the matching pair on each end of the cabin. The glass
    // unit supplies one outer stay at the front and the opposite rear.
    if(b.mid){
      const [z,w,x,y]=d7.posts[s<0?d7.posts.length-1:0],[,,,,,r,h]=rib(d7.frame,z)
      b.t.beam(b.accent,[s*(x-.015),y,w],[s*(r-.015),h-.011,z],.047,.064,.011)
    }
    d7Doors(b,d7.frame,s)
    rail(b,s,d7.posts,cast)
    repeater(b,s,d7.frame,.242)
    armour(b,s)
    step(b,s)
    bumper(b,s)
  }
  front(b)
  utilityGate(b)
  carriage(b)
}
