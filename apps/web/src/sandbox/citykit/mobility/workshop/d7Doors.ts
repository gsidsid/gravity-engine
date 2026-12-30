import { type V } from '../../../vessel/geometry'
import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type Frame, rib } from '../motor/monocoque'
import { sheet } from '../motor/die'
import { flank, insert, pin } from '../heavy/form'
import { cast, flint, orbit } from './marqueShell'
import { coal, edge, nickel } from './shop'

// A short rear access door opens against its forward companion.
// The leaves share a latch post. The visible hinges are at the two
// outside jambs, below the turn around each stone guard.
type Run=[z:number,y:number][]
const end=[-.906,.907],head=[-1.277,.998],centre=-.111

function gap(b:Car,f:Frame,s:number,z:number,post:number,path:Run){
  const [,,,width,shoulder,rail,sill]=rib(f,post)
  // Follow both bends of the side pressing. On the portion over the
  // wheel, the panel flattens into the same swage as the stone guard.
  const wall=(u:number,y:number)=>{
    const [,,foot,top,h,,,dip]=rib(f,u)
    const radius=f.arch+f.welt,forward=u>0
    const delta=u-b.axles[forward?1:0]
    const crown=Math.max(0,1-delta*delta/(radius*radius))
    const edge=b.r+Math.sqrt(crown)*radius,rise=(y-edge)/(h-edge)
    // The fine draw has an extra swell at 86.9% of the panel height.
    // Measure it from the rim over a wheel and the sill elsewhere.
    const cut=crown>0?0:dip,lip=cut*.121-Math.min(.0026,(h-edge)*.018)
    const recess=rise<.524?cut*rise/.524:!b.fine?cut*(1-rise)/.476:
      rise<.869?cut+(lip-cut)*(rise-.524)/.345:lip*(1-rise)/.131
    return foot+(top-foot)*(y-b.r)/(h-b.r)+.014*.69*crown*(1-rise)-recess
  }
  const knots:Run=[[z,.373],[z,.432],[z,.52],[z,.604],[z,.695],...path,[post,shoulder]]
  // Use local normals for the run around the wheel and follow the
  // shoulder onto the sloping ledge below the glass seal.
  const row=knots.map(([u,y],i)=>{
    const [a,p]=knots[Math.max(0,i-1)],[c,q]=knots[Math.min(knots.length-1,i+1)]
    const scale=1/Math.hypot(c-a,q-p)
    return (k:number,d:number):V=>{
      const v=u+(q-p)*scale*k,h=y-(c-a)*scale*k
      return [s*(wall(v,h)+d),h,v]
    }
  })
  if(b.fine)row.push((k,d)=>[s*(width-.0042+.89*d),shoulder+.013+.53*d,post+k])
  row.push((k,d)=>[s*(width-.018+.63*d),shoulder+.023+.8*d,post+k],
    (k,d)=>[s*(rail+.006+.41*d),sill-.005+d,post+k])
  const strips=row.map(p=>[p(-.0059,-.008),p(-.003,.0038),p(.003,.0038),p(.0059,-.008)])
  for(let j=1;j<strips.length;j++){
    const a=strips[j-1],c=strips[j]
    for(let i=0;i<3;i++){
      const hint:V=i===1?[s,1,0]:[s*.31,.24,i===0?-1:1]
      sheet(b,i===1?seal:coal,a[i],c[i],c[i+1],a[i+1],hint)
    }
  }
}

function hinge(b:Car,s:number,z:number,h:number){
  const {t,fine}=b
  const out=flank(s)
  const p=(x:number,v:number,u=0):V=>[x*s,h+v,z+u]
  // Two straps fold around the same removable pin. There is real
  // clearance between the cylindrical knuckles at both parting lines.
  for(const k of [-1,1]){
    insert(b,cast,p(.936,0,k*.034),out,.057,.061,.012,.073,.006)
    if(fine)for(const j of [-1,1])pin(b,p(.936,j*.014,k*.045),out,.0058)
  }
  const rod=(v:number)=>p(.943,v)
  const n=fine?12:7
  t.pipe(iron,rod(-.04),rod(.04),.009,n)
  t.pipe(flint,rod(-.036),rod(-.017),.016,n)
  t.pipe(cast,rod(-.015),rod(.015),.017,n)
  t.pipe(flint,rod(.017),rod(.036),.016,n)
  if(fine)t.pipe(steel,rod(.039),rod(.043),.012,8)
}

function pull(b:Car,s:number,z:number,hand:number){
  const out=flank(s),h=.773
  const p=(x:number,y:number,u=0):V=>[s*x,h+y,z+hand*u]
  // The throat is low enough to keep clear of the horizontal swage.
  // The lever has two real feet with room for fingers behind its grip.
  insert(b,seal,p(.924,-.004),out,.228,.094,.028,.058,.005)
  insert(b,orbit,p(.927,-.009),out,.189,.069,.022,.022,.003)
  const n=b.fine?.005:0
  for(const k of [-1,1]){
    const u=k*.079
    b.t.beam(cast,p(.913,.008,u),p(.957,.011,u),.025,.027,n)
    if(b.fine)pin(b,p(.925,-.026,k*.093),out,.0048,flint)
  }
  // Leave the 2.2 mm brushed rail proud of the grip at both distances.
  b.t.beam(coal,p(.9518,.011,-.088),p(.9518,.011,.087),.027,.026,n)
  edge(b,p(.967,.014,-.006),out,flint,.146,.017,.009,.004)
  if(b.fine){
    b.t.beam(nickel,p(.9665,.020,-.072),p(.9665,.020,.057),.003,.004)
    edge(b,p(.969,.011,.077),out,iron,.015,.022,.009,.003)
  }
}

export function d7Doors(b:Car,f:Frame,s:number){
  if(!b.mid)return
  gap(b,f,s,end[0],head[0],[[-.917,.719],[-.95,.736],[-1.02,.751],[-1.131,.773],
    [-1.206,.802],[-1.248,.83],[-1.27,.858],[-1.277,.889]])
  const swell=b.r+(rib(f,centre)[4]-b.r)*.869
  gap(b,f,s,centre,centre,b.fine?[[centre,swell]]:[])
  gap(b,f,s,end[1],head[1],[[.916,.728],[.952,.763],[.985,.787],[.998,.819]])
  for(const z of end)for(const h of [.457,.65])hinge(b,s,z,h)
  pull(b,s,centre-.18,-1)
  pull(b,s,centre+.18,1)
}
