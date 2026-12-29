import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { type Post } from './glasshouse'
import { press,roll } from './pressingDie'
import { black, edge, obsidian, lens, orange, panel, white } from './die'

const bronze=metal.turned(0x968368),roof=metal.ceramic(0x353635)

// Fold the rail and headlining out of the same stations as the sash.
// The dark, flush roof bridges the quarters in one unbroken draw. Its
// crease starts in a genuine water return instead of a bright roof rim.
export function cantRail(b:Car,s:number,posts:Post[]){
  const {fine,mid,t}=b
  const top=posts.map(([,z,x,y])=>{
    const p=(w:number,h:number):V=>[s*w,y+h,z]
    return [p(x,0),p(x+.002,.013),p(x-.008,.027),
      p(x-.033,.042),p(x-.049,.044),p(x-.069,.042),
      p(x-.087,.056),p(.66*x,.067),p(.33*x,.073),p(0,.076)]
  })
  // Direction of the row is rear to front and the width reads in
  // towards the centre from each rain rail.
  press(b,seal,top,-s,0,2)
  press(b,mid?edge:iron,top,-s,2,4)
  press(b,black,top,-s,4,5)
  press(b,b.ink,top,-s,5,9)
  const underside=top.map(row=>[row[0],[0,row[0][1],row[0][2]] as V])
  press(b,black,underside,s)
  for(const k of [0,posts.length-1]){
    const cap=top[k]
    const [x,y,z]=cap[0]
    // Root each end fan immediately below the recessed gutter. From
    // the roof centre this notch folds back on itself in projection.
    const foot:V=[x-s*.055,y,z]
    const out:V=[0,0,k?1:-1]
    for(let j=1;j<cap.length;j++)t.face([foot,cap[j-1],cap[j]],iron,out)
    t.face([foot,cap.at(-1)!,underside[k][1]],iron,out)
    t.beam(black,[0,y+.009,z],[x*.997,y+.009,z],.029,.044)
  }
  if(!fine)return
  const lip=top.map(v=>v[4])
  for(let i=1;i<lip.length;i++)t.beam(panel,lip[i-1],lip[i],.006,.013)
}

// Laminated forward pickup light above the load-bearing centre posts.
// The two rangescopes sit under its outer overhang, looking sideways;
// each has its own crush socket and a replaceable contact seal.
export function hail(b:Car){
  const {t,mid,fine}=b
  const station=[
    [-.842,.345,1.368,1.377],[-.66,.512,1.366,1.407],
    [-.499,.576,1.376,1.444],[-.284,.579,1.39,1.489],
    [-.215,.515,1.391,1.506],[-.172,.471,1.398,1.51],
    [-.104,.419,1.397,1.509],[-.077,.402,1.401,1.501],
  ]
  const beam=station.map(([z,w,l,h])=>{
    const p=(a:number,y:number):V=>[a*w,y,z]
    const rise=h-l
    const wing=[p(-1,l+.26*rise),p(-.993,l+.49*rise),
      p(-.901,l+.786*rise),p(-.713,h-.067*rise),p(0,h)]
    return [...wing,...wing.slice(0,-1).reverse().map(([x,y,z]):V=>[-x,y,z])]
  })
  // From left to right, the sensor blister meets a short metal peak
  // whose lower lip shades the booking lamp at midday.
  press(b,roof,beam,1)
  for(const k of [0,1]){
    const r=beam[k?beam.length-1:0]
    t.face(r,black,[0,0,k?1:-1])
  }
  t.box(black,[0,1.454,-.109],[.74,.089,.06],mid?.012:0)
  t.box(obsidian,[0,1.46,-.077],[.484,.083,.025],mid?.008:0)
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    const side=station.map(([z,w,l,h])=>{
      const outer=p(w,l+.26*(h-l),z)
      return [p(w*.859,l-.028,z),p(w*.991,l-.003,z),outer]
    })
    press(b,black,side,-s)
    t.beam(orange,p(.264,1.464,-.08),p(.349,1.464,-.08),.025,.015)
    if(!mid)continue
    t.pipe(iron,p(.46,1.421,-.3),p(.558,1.421,-.3),.034,fine?14:8)
    t.pipe(seal,p(.548,1.421,-.3),p(.581,1.421,-.3),.03,fine?14:8)
    t.pipe(lens,p(.575,1.421,-.3),p(.587,1.421,-.3),.022,fine?14:8,.018)
    if(!fine)continue
    t.pipe(steel,p(.581,1.421,-.3),p(.589,1.421,-.3),.006,8)
    for(const j of [-.022,.022])
      t.box(black,p(.303+j,1.464,-.073),[.005,.024,.006])
    t.beam(bronze,p(.287,1.489,-.091),p(.352,1.487,-.092),.005,.023)
  }
  if(mid)castText(t,b.theme,'HIRE',.353,.061,white,Z,(x,v,d)=>[x,1.46+v,-.06+d],.009,seal,true)
}

// A genuine quarter light lies between the load arch and passenger door.
// The sail returns to the top of the luggage opening and shields a
// filtered pressure outlet underneath the lip on each side.
export function haunch(b:Car,s:number){
  const {t,mid,fine}=b
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const bow=[
    [.79,.917,-2.044,.068],[.765,.963,-1.953,.087],
    [.713,1.115,-1.601,.092],[.659,1.244,-1.289,.077],
    [.637,1.291,-1.116,.064],[.661,1.337,-.886,.025],
  ].map(([x,y,z,d])=>{
    const u=(w:number,h:number,k:number):V=>at(x+w,y+h,z+k*d)
    return [u(-.029,-.033,-.76),u(.008,-.016,-.648),
      u(.017,.009,-.424),u(.017,.011,.538),u(.006,.005,1.22),u(-.029,-.019,1.57)]
  })
  press(b,b.ink,bow,s)
  roll(b,b.ink,[
    [-2.287,.065,.035,.014,s*.716,.883],
    [-2.111,.108,.046,.028,s*.764,.905],
    [-1.892,.099,.052,.031,s*.819,.929],
    [-1.611,.089,.041,.018,s*.842,.923],
    [-1.349,.071,.036,.016,s*.843,.891],
    [-1.138,.042,.029,.019,s*.843,.855],
  ])
  if(!mid)return
  const gasket=bow.map(row=>row[4])
  for(let i=1;i<gasket.length;i++)t.beam(black,gasket[i-1],gasket[i],.017,.029)
  const vent=(z:number)=>.961-(z+1.891)*(z+1.891)*.513
  roll(b,black,[
    [-2.071,.033,.018,.008,s*.812,.933],[-1.929,.055,.014,.009,s*.837,.963],
    [-1.826,.064,.014,.007,s*.839,.966],[-1.662,.039,.011,.006,s*.853,.95],
  ])
  const n=fine?5:3
  for(let i=0;i<n;i++){
    const z=-1.993+.245*i/(n-1),y=vent(z)
    t.beam(panel,at(.819,y+.006,z-.018),at(.887,y+.013,z+.009),.019,.024,.004)
    if(fine)t.beam(steel,at(.817,y+.016,z-.014),at(.868,y+.02,z+.005),.005,.009)
  }
}
