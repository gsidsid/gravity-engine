import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { black, edge, panel, obsidian } from './die'
import { press } from './pressingDie'
import { reversing } from './screenKit'
import { lampBank } from './fareOptics'
import { rivaQuarter } from './rivaDeck'

const vane=metal.satin(0x514e47),rock=metal.elastic(0x191d1d)
const step=metal.turned(0xb8ad9b)

// Cross-car tool. Follow the continuous outside wall round both corners,
// all the way back to the arch returns. Distances along Z are measured
// inboard from the regulatory datum. The radiator, lamps and kerb strip
// have *different* recesses in a single panel, even on the smallest car.
// Station fields are half span, plan setback, chin lift and crown fall.
type Sta=[number,number,number,number]
const stations:Sta[]=[
  [0,0,0,0],[.226,0,.001,.001],[.262,.001,.002,.002],
  [.434,.004,.004,.005],[.486,.008,.004,.006],[.522,.011,.005,.007],
  [.551,.014,.006,.008],[.644,.021,.009,.009],[.721,.031,.011,.012],
  [.769,.045,.014,.014],[.809,.069,.017,.015],[.86,.111,.019,.017],
  [.898,.153,.021,.019],[.921,.196,.022,.019],[.931,.234,.024,.017],
  [.932,.269,.026,.01],[.929,.318,.025,.003],[.919,.357,.022,.001],
  [.893,.399,.021,.002],[.859,.444,.019,.006],[.835,.482,.017,.011],
]
const coarse=[0,1,4,6,8,9,10,11,13,15,20]
const smooth=(x:number,a:number,c:number)=>Math.max(0,Math.min(1,(x-a)/(c-a)))

function pressing(b:Car,s:number) {
  const front=s>0
  const {mid,ink}=b
  const refs=mid?stations:coarse.map(i=>stations[i])
  // The brake light and bumper return deeper on the boot. In the
  // centre of that panel a 452 mm flat carries the production number die.
  const row=([u,get,lift,fall]:Sta,q:number)=>{
    const bend=smooth(get,.18,.43)
    const x=u*q
    const apron=front?1-smooth(u,.485,.553):1-smooth(u,.226,.273)
    const grille=front?apron:0
    const inset=front?get:get+(1-bend)*.004
    const h=(front?.213:.251)+lift
    // Finish the rear blade in the wing before it reaches the third
    // light. The boot closes on a separate, full-width stamped seat.
    const high=front?.741-fall:.899-.035*smooth(u,.637,.912)-.024*bend
    const p=(z:number,y:number,trim=0):V=>[x-q*trim,y,s*(b.nose-(inset+z*(1-.74*bend)))]
    // Close the underside into the sill. Narrow the core as the drawing
    // returns to the wheelhouse, leaving the swept volume unobstructed.
    const c=front?.274:.293
    const t=front?.452:.541
    const strip=front?.544:.558
    const deck=front?.695:.711
    const a=front?.029:.016+.034*apron
    const rise=lift*.48
    const turn=Math.min(1,u/.8)
    // Recess the lamp between two straight metal lands. The drawn
    // section steps outboard around the end gasket, then rolls back
    // into a painted wheel wing. Keep both lands away from the side
    // repeater, which is retained from the inside of the outer panel.
    const rim=Math.max(.009,inset-.021)+.022*bend
    const corner=smooth(u,.764,.809)
    const wrap=smooth(get,.159,.309)
    const radius=(1-corner)*.095+corner*.014
    const at=(d:number,y:number):V=>[x,y,s*(b.nose-d)]
    const step=front?.012:.019+.05*apron
    const top=front?high-.009:.831-.029*smooth(get,.079,.249)
    // Recess the trailing panel behind the rolled quarter as the lid
    // turns into the wing. Keep the straight central finger recess.
    const cornerSeat=.031*smooth(u,.56,.68)*(1-smooth(get,.1,.184))
    return [
      p(.204+.174*(1-smooth(get,0,.22)),h+.055,.115*turn),p(.093,h+.001,.021*turn),
      p(.047,h,.007*turn),p(.031,h+.014,.003*turn),
      p(.033,c-.009+rise),p(.046,c+.002+rise),
      p(.058+grille*.077,c+.024+rise),
      p(front?.041+.094*grille:a+.011,t-(front?.022:.197)+rise*.5),
      p(front?.025+.048*grille:a,t-(front?.005:.183)),
      p(front?.026:a,t+(front?.009:-.012)),
      at(rim+.015+(front?0:.029*apron),strip-.014),
      at(rim+.003,strip-.006),
      at(rim+.001,strip+.001),
      at(rim+radius,strip+.008),
      at(rim+radius,deck-.006),
      at(rim,deck+.001),
      at(rim+.006,deck+.009),
      at(rim+step-.006*wrap,deck+.014),
      p(front?.054:.080,top),
      p(front?.093:.058+cornerSeat,high-.004,.006*turn),
      p(front?.166:.127,high,.018*turn),
      p(front?.397:.368,high-(front?.005:.032)-.077*smooth(get,0,.23),.119*turn),
    ]
  }
  const skin=[...refs.slice(1).reverse().map(r=>row(r,-1)),...refs.map(r=>row(r,1))]
  if(!mid){
    // Large numbers of these bodies are drawn past 196 m. Keep the
    // kerb recess, air opening, light shelf and crown. Under a pixel
    // the rose line and die radius combine into one bevel.
    const skin0=skin.map(v=>[v[0],v[2],v[4],v[6],front?v[7]:v[8],v[9],
      v[12],v[13],v[14],v[15],v[18],v[19],v[21]])
    press(b,iron,skin0,s,0,2)
    if(front){
      const k=refs.length-1
      const j=refs.findIndex(v=>v[0]===.486)
      press(b,seal,skin0.slice(k-j,k+j+1),s,2,5)
      press(b,ink,skin0.slice(0,k-j+1),s,2,5)
      press(b,ink,skin0.slice(k+j),s,2,5)
    }else{
      press(b,iron,skin0,s,2,4)
      press(b,ink,skin0,s,4,5)
    }
    press(b,ink,skin0,s,5,6)
    press(b,ink,skin0,s,6,12)
    return
  }
  const draw=(m:typeof ink,a:number,c:number)=>press(b,m,skin,s,a,c)
  draw(rock,0,2)
  draw(mid?edge:iron,2,3)
  draw(rock,3,4)
  if(front){
    // The aperture rolls over into solid lower corners. The outer
    // area stays painted so the air guide cannot read as a crash bar.
    const centre=refs.length-1,span=refs.findIndex(v=>v[0]===.486)
    draw(ink,4,5)
    draw(ink,8,11)
    press(b,seal,skin.slice(centre-span,centre+span+1),s,5,8)
    for(const side of [skin.slice(0,centre-span+1),skin.slice(centre+span)]){
      press(b,ink,side,s,5,8)
    }
  }else{
    draw(black,4,7)
    draw(ink,7,11)
  }
  draw(ink,11,13)
  const end=refs.findIndex(p=>p[0]===.769)
  const m=refs.length-1
  press(b,obsidian,skin.slice(m-end,m+end+1),s,13,14)
  for(const wing of [skin.slice(0,m-end+1),skin.slice(m+end)])press(b,ink,wing,s,13,14)
  draw(ink,14,17)
  draw(ink,17,19)
  draw(ink,19,21)
}

// Only the outlet and cooling lips protrude from the pressing. The
// narrow radiator sits in the 87 mm space behind the rolled edge.
function condenser(b:Car){
  const {t,mid,fine,theme}=b
  const cold=theme==='ice',sand=theme==='badlands'
  const count=!mid?2:cold?3:sand?5:4
  for(let j=0;j<count;j++){
    const y=.307+.119*(j+.5)/count
    const tip=cold?.0138:sand?.005:.0074
    const lo:V[]=[],hi:V[]=[]
    const half=mid?.483:.462
    for(const q of [-1,0,1]){
      const x=q*half
      lo.push([x,y-tip,2.345-.011*q*q])
      hi.push([x,y+tip,2.366-.011*q*q])
    }
    const stock=cold?iron:sand?panel:vane
    const rows=lo.map((a,i)=>{
      const [x,,z]=a
      const c=hi[i]
      return [[x,y+tip+.009,z-.058],c,[x,c[1]-.004,c[2]+.001],a,[x,y-tip-.007,z-.059]] as V[]
    })
    press(b,stock,rows,-1)
  }
  if(!mid)return
  for(const q of sides){
    for(const w of [.172,.412])t.box(black,[q*w,.361,2.322],[.015,.159,.058])
    if(!fine)continue
    // Stone screen at the back of the fins and two insulated catches.
    for(let i=0;i<10;i++){
      const x=(.021+i*.046)*q
      t.box(iron,[x,.362,2.319-x*x*.022],[.006,.141,.027])
    }
    const stud=(z:number):V=>[q*.307,.493,z]
    t.pipe(iron,stud(2.401),stud(2.425),.012,10)
    t.pipe(steel,stud(2.424),stud(2.427),.007,8)
  }
}

// The separate lid sits on a recessed gutter. Its pressed edge
// folds over the rear panel to form a hand pocket below the lip.
// Its outer edge is the pattern for the two adjacent quarter panels.
function luggage(b:Car){
  const {t,mid,fine}=b
  const course=[
    [0,0,0],[.285,.001,.001],[.502,.005,.003],[.604,.01,.005],
    [.655,.016,.006],[.677,.021,.007],[.684,.025,.009],
  ]
  const stations=mid?course:course.filter((_,i)=>i!==1&&i!==3&&i!==5)
  const deck=([x,d,k]:number[],s:number)=>{
    const p=(h:number,z:number,r=0):V=>[s*(x+r),h-k,z+d*smooth(-z,2.02,2.35)]
    return [p(.836,-2.314),p(.861,-2.373),p(.867,-2.414),p(.874,-2.423),
      p(.883,-2.425),p(.888,-2.421),p(.903,-2.412),p(.915,-2.39),
      p(.921,-2.305,x*.012),p(.922,-2.125,x*.038),p(.916,-2.072,x*.044),
      p(.906,-2.054,x*.046),p(.899,-2.012,x*.049),p(.871,-1.985,x*.051)]
  }
  const rows=[...stations.slice(1).reverse().map(r=>deck(r,-1)),...stations.map(r=>deck(r,1))]
  if(!mid){
    const shape=rows.map(r=>[r[0],r[2],r[5],r[7],r[8],r[9],r[10],r[13]])
    press(b,iron,shape,-1,0,1)
    press(b,b.ink,shape,-1,1)
    for(const s of sides)rivaQuarter(b,s,rows[s<0?0:rows.length-1])
    return
  }
  press(b,seal,rows,-1,0,2)
  press(b,iron,rows,-1,2,4)
  press(b,step,rows,-1,4,5)
  press(b,b.ink,rows,-1,5,10)
  press(b,rock,rows,-1,10,12)
  press(b,b.ink,rows,-1,12,13)
  for(const s of sides){
    const a=rows[s<0?0:rows.length-1]
    rivaQuarter(b,s,a)
    if(!fine)continue
    const lip=[0,.121,.177,.203].map((x,j)=>{
      const p=(h:number,z:number):V=>[s*x,h+(j===3?.008:0),z]
      return [p(.838,-2.357),p(.837,-2.391),p(.848,-2.396),p(.86,-2.395),
        p(.868,-2.388),p(.869,-2.346)]
    })
    press(b,rock,lip,-s,0,3)
    press(b,edge,lip,-s,3,5)
    t.face(lip[3],vane,[s,0,0])
  }
}

// The fleet number is struck in the flat 438 by 168 mm pad. The
// gasket keys into the same panel, around the inked margin only.
function registration(b:Car){
  for(const q of sides){
    const loop=(o:number,d:number)=>{
      const x=.219+o,y=.084+o
      const p=(u:number,v:number):V=>[q*u,v+.452,d-b.nose]
      return [p(0,-y),p(x-.011,-y),p(x-.004,-y+.003),p(x,-y+.011),
        p(x,y-.011),p(x-.004,y-.003),p(x-.011,y),p(0,y)]
    }
    const ribs=[loop(.008,.069),loop(.007,.046),loop(.001,.04),
      loop(-.002,.04),loop(-.004,.043),loop(-.004,.063)]
    press(b,seal,ribs.slice(0,3),q)
    press(b,step,ribs.slice(2,4),q)
    press(b,iron,ribs.slice(3),q)
    if(!b.fine)continue
    for(const y of [.411,.493]){
      const bolt=(d:number):V=>[q*.221,y,d-b.nose]
      b.t.pipe(iron,bolt(.047),bolt(.036),.007,10)
      b.t.pipe(steel,bolt(.038),bolt(.035),.004,6)
    }
  }
}

function valance(b:Car){
  const {t,mid,fine}=b
  luggage(b)
  if(!mid)return
  registration(b)
  // Reinforced ribs below the removable load bumper. Tie the inboard
  // ends to the battery shield and expose progressively less at the sides.
  for(const q of sides){
    const r=(u:number,v:number,z:number):V=>[q*u,v,-z]
    for(const x of [.171,.378,.559]){
      const y=.246+.019*x
      t.beam(iron,r(x,y+.044,2.072),r(x,y,2.365-x*.059),.063,.042,.008)
    }
    t.beam(black,r(.318,.355,2.406),r(.708,.355,2.376),.061,.062,.011)
    t.beam(vane,r(.335,.353,2.434),r(.69,.353,2.405),.013,.016,.003)
    if(!fine)continue
    for(const x of [.3,.611,.753]){
      const z=x<.4?2.431:x<.7?2.414:2.385
      t.pipe(seal,r(x,.437,z-.05),r(x,.437,z),.017,12)
      t.pipe(edge,r(x,.437,z-.003),r(x,.437,z+.002),.012,12)
    }
    t.beam(step,r(.039,.548,2.39),r(.111,.548,2.398),.006,.031)
  }
  reversing(b,0,.647,-2.366)
}

// Kerbside contact strip and side-firing proximity heads. The elastomer
// tongue enters the lower pressing on its own transverse sweep and ends
// just in front of the lower wheel return. Keep the plate recess clear.
function buffers(b:Car,s:number){
  const {t,mid,fine}=b
  if(!mid)return
  const front=s>0
  const tooling=front?
    [[.569,.058,.017],[.599,.048,.038],[.649,.048,.041],[.736,.065,.041],
     [.802,.092,.038],[.866,.145,.036],[.916,.209,.033],[.939,.274,.029],
     [.936,.32,.026],[.909,.383,.016]]:
    [[.28,.042,.012],[.301,.021,.028],[.361,.018,.032],[.695,.032,.035],
     [.801,.074,.034],[.872,.13,.033],[.92,.197,.031],[.943,.281,.029],
     [.936,.337,.024],[.916,.377,.014]]
  for(const q of sides){
    const at=(x:number,y:number,d:number):V=>[q*x,y,s*(b.nose-d)]
    const base=front?.355:.464
    const rails=tooling.map(([x,d,h])=>{
      const nx=Math.max(0,Math.min(1,(x-.659)*3.53))
      const nz=Math.sqrt(1-nx*nx)
      const p=(a:number,k:number)=>at(x+nx*a,base+k*h,d-a*nz)
      return [p(-.048,-.987),p(-.009,-1),p(-.001,-.75),p(.001,.246),
              p(0,.548),p(-.003,.784),p(-.011,.968),p(-.039,1)]
    })
    press(b,rock,rails,s*q,0,3)
    press(b,front?vane:edge,rails,s*q,3,4)
    press(b,black,rails,s*q,4,7)
    const x=front?.637:.414,y=base-.009,d=front?.046:.018
    const lens=(z:number)=>at(x,y,d+z)
    t.pipe(iron,lens(.019),lens(-.005),.014,fine?14:8)
    t.pipe(obsidian,lens(-.003),lens(-.008),.01,fine?12:7)
    if(!fine)continue
    const p=(v:number):V=>at(.901+.788*v,base+.01,.178-.616*v)
    t.pipe(seal,p(-.031),p(.011),.017,14)
    t.pipe(steel,p(.009),p(.013),.012,12)
    t.pipe(black,p(.012),p(.014),.009,12)
  }
}

export function apron(b:Car,s:number){
  pressing(b,s)
  lampBank(b,s)
  buffers(b,s)
  if(s>0)condenser(b)
  else valance(b)
}
