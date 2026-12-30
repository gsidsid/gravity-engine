import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { black, casting, cheek, edge, orange, panel, rubber } from './die'
import { type Frame, rib } from './monocoque'
import { noseRoll } from './pressingDie'

// The metal seam returns over the rolled shoulder and terminates at
// the same hard point as the glass. Lower door edges clear both wells.
export function doorPress(b:Car,f:Frame,s:number) {
  const {t,fine,mid}=b
  if(!mid)return
  const wagon=b.model===4
  const at=(x:number,y:number,z:number):V=>[x*s,y,z]
  const endpoints=[-1.312,-.169,1.213]
  const feet=wagon?[-.918,-.149,.866]:[-.957,-.174,.881]
  const y=wagon?.434:.391
  // The estate now turns both actual door skins onto a single seal.
  if(!wagon)for(let i=0;i<3;i++) {
    const z=feet[i],p=endpoints[i]
    const dz=i===0?-.086:i===2?.07:0
    const [,,,w,h]=rib(f,z+dz)
    const [,,,x,v,u,k]=rib(f,p)
    const lip=[at(.919,y,z),at(w+.002,h-.026,z+dz),
      at(x+.003,v,p),at(x-.019,v+.024,p),at(u,k+.002,p)]
    for(let j=1;j<lip.length;j++)t.beam(seal,lip[j-1],lip[j],.01,.012,.0016)
  }
  for(let j=0;j<2;j++){
    const l=feet[j],r=feet[j+1]
    t.beam(black,at(wagon?.932:.924,y,l+.017),at(wagon?.932:.924,y,r-.023),.016,.019)
    if(!fine&&!wagon)continue
    const z=wagon?(j?.062:-.711):(j?.079:-.528)
    const h=rib(f,z)[4]-.031
    const x=wagon?.942:.932
    // The end of the spring lever plunges into the latch recess while
    // the centre is raised with enough daylight under it to take a grip.
    cheek(b,s,x,black,[[z-.132,h-.013],[z-.108,h-.037],[z+.084,h-.037],
      [z+.116,h-.005],[z+.116,h+.012],[z+.092,h+.036],[z-.103,h+.036],[z-.132,h+.007]],.118,.009)
    // The recessed actuator remains visible across a dealership. At
    // street range one flush pull substitutes for the sprung hinge.
    if(!fine){
      t.beam(edge,at(x+.004,h+.003,z-.093),at(x+.006,h+.006,z+.09),.023,.026,.004)
      continue
    }
    const p=at(x,h+.008,z)
    t.loft(wagon?edge:b.ink,[
      [-.109,.009,.011,.005,0,0],[-.092,.015,.019,.008,.004*s,0],
      [-.064,.009,.013,.006,.015*s,0],[.064,.009,.013,.006,.015*s,0],
      [.091,.013,.018,.007,.004*s,0],[.099,.008,.012,.005,0,0],
    ],p,[Z,X,Y])
    t.pipe(steel,at(x+.012,h+.009,z-.091),at(x+.022,h+.009,z-.091),.008,8)
    t.beam(iron,at(x+.021,h+.017,z-.059),at(x+.021,h+.017,z+.06),.007,.008)
  }
  if(!fine)return
  // Replaceable door shoe with rubbed bare edges at the jacking ends.
  const finish=wagon?.948:.943
  for(const u of [-.713,.537]){
    cheek(b,s,finish,panel,[[u-.131,y-.068],[u-.082,y-.117],[u+.126,y-.117],
      [u+.126,y-.094],[u+.1,y-.068]],.035,.004)
    const z=u+(u<0?-.014:.036)
    t.beam(steel,at(finish,y-.095,z-.052),at(finish+.001,y-.094,z+.027),.004,.007)
    t.beam(edge,at(finish,y-.105,z-.018),at(finish,y-.104,z+.047),.003,.005)
  }
}

// Wrap the lamp bucket into the wing. Three differently pressed corners
// keep the long survey hatch, the hire bonnet and the bus sill distinct.
// The outer cheek retreats along the actual 45-degree plan cut as it
// nears the optical plane. No proud vertical crash blocks at the ends.
export function returnWing(b:Car,s:number,q:number) {
  const {t,mid,fine,nose,model}=b
  const aft=s<0,wagon=model===4,bus=model===3
  const foot=bus?.311:wagon?.303:aft?.281:.252
  const head=bus?(aft?.956:.922):wagon?(aft?.946:.829):aft?.841:.737
  const root=bus?1.062:wagon?.939:.934
  const outer=bus?.977:wagon?.873:.858
  const jaw=bus?.731:wagon?.646:.59
  const p=(x:number,y:number,d:number):V=>[q*x,y,s*(nose-d)]
  // Horizontal stations are specified from the inner lamp return to
  // the outer fender, so widths need not track the lamp sidewall.
  const section=(d:number,x:number,u:number,l:number,h:number,k:number):
    [number,number,number,number,number,number]=>[d,x-u,(l+h)/2,h-l,k,(x+u)*q*.5]
  const corner=bus?b.accent:wagon?panel:b.ink
  noseRoll(b,s,corner,[
    section(.383,root-.048,jaw+.084,foot+.022,head-.019,.037),
    section(.271,root,jaw+.063,foot-.018,head,.051),
    section(.204,root-.003,jaw+.05,foot-.021,head-.009,.044),
    section(.174,root-.013,jaw+.039,foot-.016,head-.021,.035),
    section(.103,root-.084,jaw+.017,foot+.008,head-.049,.026),
    section(.087,outer-.025,jaw,foot+.027,head-.086,.019),
  ])
  const lower=foot+(wagon?.119:bus?.126:.122)
  casting(b,s,rubber,[
    section(.338,root-.03,jaw,foot-.022,lower,.027),
    section(.234,root+.009,jaw-.024,foot-.031,lower+.006,.032),
    section(.166,root-.004,jaw-.048,foot-.029,lower-.006,.021),
    section(.073,root-.097,jaw-.061,foot-.003,lower-.027,.016),
    section(.052,outer-.071,jaw-.088,foot+.011,lower-.043,.012),
  ])
  if(!mid)return
  // A side marker, a soft rubbing rail and its thin, worn stainless lip
  // all share the return angle. Optical cassettes remain independently
  // replaceable from the front.
  const h=head-(bus?.191:wagon?.164:.104)
  const start=p(root-.001,h,.283),end=p(root-.004,h,.194)
  t.beam(black,start,end,.046,.028,.007)
  t.beam(orange,p(root+.008,h,.272),p(root+.007,h,.204),.025,.022,.004)
  const r=foot+.043
  t.beam(wagon?steel:iron,p(root-.001,r,.174),p(root-.094,r,.081),.032,.031,.005)
  if(!fine)return
  const joint=p(root-.003,lower,.193)
  t.beam(iron,p(root-.001,lower,.287),joint,.016,.014)
  t.beam(iron,joint,p(root-.089,lower-.027,.101),.013,.015)
  for(const d of [.213,.253])
    t.pipe(steel,p(root-.011,r+.002,d),p(root+.014,r+.002,d),.012,6)
  // Exposed lamination just below the line of frequent kerb strikes.
  t.beam(edge,p(root-.004,r-.026,.192),p(root+.009,r-.021,.238),.007,.008)
}
