import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { type Post } from './glasshouse'
import { press } from './pressingDie'
import { black, edge, obsidian, lens, orange, panel, white } from './die'

const bronze=metal.turned(0x968368),roof=metal.ceramic(0x353635)

// Rolled roof edge of the Riva. Rain sheds into a real gutter under
// the raised drip rail. Both long reveals use the same head line as
// the door frame, while the roof steps down to the rear screen only.
export function cantRail(b:Car,s:number,posts:Post[]){
  const {fine,mid,t}=b
  const top=posts.map(([,z,x,y])=>{
    const p=(w:number,h:number):V=>[s*w,y+h,z]
    return [p(x,0),p(x+.004,.009),p(x+.008,.018),p(x+.005,.029),
      p(x-.004,.034),p(x-.015,.0345),p(x-.019,.026),
      p(x-.033,.024),p(x-.042,.032),p(x-.051,.048),
      p(x-.068,.057),p(x-.122,.062),p(.66*x,.068),p(.33*x,.071),p(0,.072)]
  })
  if(mid){
    press(b,seal,top,-s,0,2)
    press(b,edge,top,-s,2,5)
    press(b,black,top,-s,5,8)
    press(b,b.ink,top,-s,8,14)
  }else {
    const short=top.map(r=>[r[0],r[3],r[9],r[11],r[14]])
    press(b,iron,short,-s,0,1)
    press(b,b.ink,short,-s,1,4)
  }
  const underside=top.map(row=>[row[0],[0,row[0][1],row[0][2]] as V])
  press(b,black,underside,s)
  for(const k of [0,posts.length-1]){
    const cap=top[k]
    const [x,y,z]=cap[0],hand=k?1:-1
    // Keep the fan inside the folded gutter. A centre too far inboard
    // runs a pair of triangles back across the little re-entrant bead.
    const foot:V=[x-s*.022,y,z],out:V=[0,0,hand]
    const end=mid?cap:[cap[0],cap[3],cap[9],cap[11],cap[14]]
    for(let j=1;j<end.length;j++)t.face([foot,end[j-1],end[j]],iron,out)
    t.face([foot,end.at(-1)!,underside[k][1]],iron,out)
    if(!mid)continue
    // Fold the brow over the screen seal. Its end follows the rake
    // so the water return stays behind the lip at the A and D post.
    const hem=cap.slice(9).map(([w,h],i)=>{
      const d=.016+.012*i/5
      return [[w,h,z],[w,y+.025,z+hand*d],[w,y+.012,z+hand*(d+.003)],
        [w,y-.007,z+hand*.009],[w,y-.011,z-hand*.007]] as V[]
    })
    press(b,b.ink,hem,s*hand,0,2)
    press(b,black,hem,s*hand,2,4)
    const r=hem[0]
    t.face(r,iron,[s,0,0])
  }
  if(!fine)return
  // Two replaceable clips secure the outer water channel. They sit
  // clear of the forward ends, leaving the windscreen seal continuous.
  for(const i of [1,2]){
    const [x,y,z]=top[i][6]
    t.beam(panel,[x,y+.003,z-.039],[x,y+.003,z+.042],.007,.025)
    t.pipe(steel,[x,y+.002,z],[x,y+.008,z],.006,8)
  }
}

// A replaceable tariff indicator spans the load-bearing B posts.
// The long flat upper blade protects the face. Two sealed side pilots
// and the pickup cameras share one carrier, visible from pavement level.
export function hail(b:Car){
  const {t,mid,fine}=b
  const stations=[
    [-.57,.35,1.393,1.429],[-.526,.425,1.398,1.453],
    [-.333,.474,1.393,1.492],[-.244,.477,1.393,1.506],
    [-.147,.474,1.391,1.507],[-.104,.461,1.391,1.507],
  ]
  const section=([z,w,l,h]:number[])=>{
    const p=(x:number,y:number):V=>[x,y,z]
    const lip=[p(-w+.041,l),p(-w+.007,l+.004),p(-w,l+.014),
      p(-w,h-.016),p(-w+.009,h-.006),p(-w+.032,h-.001),p(0,h)]
    return [...lip,...lip.slice(0,-1).reverse().map(([x,y,z]):V=>[-x,y,z])]
  }
  const body=stations.map(section)
  press(b,black,body,1,0,3)
  press(b,roof,body,1,3,9)
  press(b,black,body,1,9,12)
  for(const r of [body[0],body.at(-1)!])t.face(r,black,[0,0,r===body[0]?-1:1])
  t.box(black,[0,1.458,-.101],[.858,.087,.038],mid?.009:0)
  t.box(obsidian,[0,1.46,-.081],[.448,.081,.026],mid?.007:0)
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    // The indicator is clamped over two compressible rubber rails on
    // the cab roof. Do not bridge the cable channel down the centre.
    t.box(black,p(.412,1.419,-.245),[.105,.046,.242],mid?.008:0)
    const visor=[0,.207,.35,.449].map(x=>{
      const h=1.505-.006*x
      return [p(x,h-.011,-.151),p(x,h,-.139),p(x,h,-.062),
        p(x,h-.004,-.052),p(x,h-.01,-.053),p(x,h-.012,-.102)]
    })
    press(b,mid?bronze:roof,visor,-s,0,4)
    press(b,black,visor,-s,4,5)
    t.face(visor.at(-1)!,iron,[s,0,0])
    t.beam(orange,p(.258,1.463,-.081),p(.395,1.463,-.081),.029,.015)
    if(!mid)continue
    t.beam(iron,p(.47,1.454,-.208),p(.471,1.454,-.29),.071,.063,.009)
    t.pipe(iron,p(.461,1.454,-.247),p(.514,1.454,-.247),.034,fine?14:8)
    t.pipe(seal,p(.509,1.454,-.247),p(.521,1.454,-.247),.03,fine?14:8)
    t.pipe(lens,p(.515,1.454,-.247),p(.527,1.454,-.247),.022,fine?14:8,.018)
    t.beam(black,p(.467,1.455,-.294),p(.454,1.439,-.411),.047,.029,.004)
    t.beam(orange,p(.477,1.459,-.302),p(.467,1.448,-.399),.018,.014,.003)
    t.beam(bronze,p(.264,1.433,-.085),p(.41,1.433,-.085),.004,.012)
    if(!fine)continue
    t.pipe(steel,p(.522,1.454,-.247),p(.529,1.454,-.247),.006,8)
    for(let j=1;j<5;j++)t.box(black,p(.258+j*.0274,1.463,-.074),[.004,.024,.007])
    for(const x of [.238,.415])t.pipe(steel,p(x,1.462,-.089),p(x,1.462,-.079),.005,8)
  }
  if(mid)castText(t,b.theme,'HIRE',.353,.061,white,Z,(x,v,d)=>[x,1.46+v,-.06+d],.009,seal,true)
}

// The edge of the backlight runs from the luggage sill to the last
// roof station. It is a single narrow pillar, with a visible third
// window ahead of it. A short pressure vent sits outboard of the foot.
export function haunch(b:Car,s:number){
  const {t,mid,fine}=b
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const samples=fine?[-.062,0,.081,.259,.721,.916,1,1.037]:
    mid?[-.062,0,.141,.846,1,1.037]:[-.062,.1,.871,1.037]
  const post=samples.map(k=>{
    const x=.795-.149*k,y=.888+.449*k,z=-1.992+.619*k
    const w=k<0||k>1?.66:.997-.119*k
    const p=(a:number,h:number,d:number)=>at(x+w*a,y+w*h,z+w*d)
    return [p(-.033,-.026,-.031),p(-.027,.011,-.038),
      p(-.017,.027,-.029),p(.002,.031,-.022),p(.019,.016,.013),
      p(.018,.001,.03),p(.006,-.017,.047),p(-.022,-.029,.053)]
  })
  press(b,seal,post,s,0,2)
  press(b,b.ink,post,s,2,5)
  press(b,mid?bronze:panel,post,s,5,6)
  press(b,black,post,s,6,7)
  // A shoulder ridge runs level to the boot lid. The ventilation
  // cassettes sit below the ridge in a rolled seat over the wheel.
  const flanges=[
    [-2.351,.694,.052,.872],[-2.244,.763,.098,.899],
    [-2.105,.788,.112,.904],[-1.982,.804,.109,.904],
    [-1.844,.822,.093,.891],[-1.617,.839,.077,.871],
    [-1.411,.841,.056,.852],[-1.291,.834,.037,.831],
  ].map(([z,x,w,y])=>{
    const p=(a:number,h:number)=>at(x+a*w,y+h,z)
    return [p(-1,-.041),p(-.881,-.006),p(-.736,.007),p(-.394,.013),
      p(.275,.012),p(.691,.006),p(.952,-.016),p(1,-.082)]
  })
  press(b,b.ink,flanges,s)
  if(!mid)return
  const plenum=[[-2.198,.813,.906,.024],[-2.17,.817,.909,.039],[-2.027,.837,.908,.039],
    [-1.98,.843,.904,.024]].map(([z,x,h,w])=>[
    at(x-w,h-.027,z),at(x-w,h+.004,z),at(x-w+.007,h+.007,z),
    at(x+w,h+.006,z),at(x+w+.002,h-.003,z),at(x+w,h-.04,z),
  ])
  press(b,black,plenum,s)
  const n=fine?6:3
  for(let i=0;i<n;i++){
    const z=-2.154+.126*i/(n-1),x=.82+.136*(z+2.154)
    t.beam(panel,at(x-.034,.918,z),at(x+.039,.916,z-.002),.008,.014,.002)
    if(fine)t.beam(steel,at(x-.026,.922,z-.004),at(x+.034,.92,z-.006),.002,.004)
  }
}
