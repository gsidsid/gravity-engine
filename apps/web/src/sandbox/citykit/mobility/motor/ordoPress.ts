import type { V } from '../../../vessel/geometry'
import { type Car, iron, seal, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { type Frame, rib } from './monocoque'
import { press } from './pressingDie'
import { black, rubber, panel } from './die'
import { condenser } from './ordoIntake'

const alloy=metal.satin(0x746e64)
const clamp=(v:number)=>Math.max(0,Math.min(1,v))

// One transverse index for the whole lid and the upper bumper edge.
// Keep the actual cut and both folded shoulders even at middle range.
// The last four stations turn back under the standing wheelhouse.
const near=[0,.09,.148,.184,.247,.371,.459,.544,.581,.611,.667,.696,.733,.775,
  .792,.811,.815,.82,.825,.833,.861,.887,.913,.932,.945,.956,.968,.979,.988,.995,1]
const mid=[0,.148,.184,.371,.544,.581,.611,.667,.696,.775,.811,.82,.825,.861,.887,.913,.945,.968,.979,.988,.995,1]
const far=[0,.148,.184,.371,.544,.611,.696,.811,.861,.913,.956,.979,.988,1]
const stations=(b:Car)=>b.fine?near:b.mid?mid:far
const join=(w:number,h:number,u:number)=>h+w*(1-u*u)*(.97+.08*u*u)
const lip=(u:number,formed:boolean):V=>[
  .864*u+(formed?.055:.052)*clamp((u-.825)/.175)**1.55,
  .81-(formed?.028:.03)*u*u,2.412-.234*u**12,
]
// The lid, wing and bumper all meet on the same 2178 mm tooling
// station. Carry the last shoulder radius through the bonnet blank.
// The leading hem stays straight above the projector cassette.
const edgeSteps=(b:Car)=>b.fine?[.235,.473,.675,.821,.929,1]:b.mid?[.427,.781,1]:[.63,1]
function leadingEdge(b:Car,p:V,u:number,v:number):V{
  const [x,y,z]=p,a=lip(u,b.mid)
  const bow=.72*clamp((u-.825)/.175)**2*v*(1-v)
  return [x+(a[0]-x)*(v+bow),y+(a[1]-y)*(v-bow)+v*(1-v)*(.017-.017*u**5),z+(a[2]-z)*v]
}

// Side coordinates of the turned bumper, climbing from the wheel
// centreline to the base of the bonnet radius. The shallow hollow
// behind the repeater holds the gasket without covering the lens.
const seat=[
  [.843,.343],[.852,.379],[.861,.414],[.869,.449],
  [.877,.483],[.884,.515],[.89,.535],[.895,.574],
  [.898,.602],[.9,.628],[.903,.65],[.906,.668],
  [.909,.682],[.911,.693],[.913,.702],[.914,.709],
  [.915,.715],[.9158,.723],[.9166,.733],[.9174,.745],
  [.918,.758],[.9186,.771],
]

function heelJoint(b:Car) {
  const keep=b.fine?null:b.mid?[0,2,4,6,8,10,12,14,16,17,18,19,20,21]:
    [0,3,6,9,12,16,18,21]
  const wall:V[]=seat.filter((_,i)=>!keep||keep.includes(i)).map(([x,y])=>[x,y,2.178])
  wall.push(lip(1,b.mid))
  return wall
}

export function wingJoint(b:Car) {
  const cut=heelJoint(b),edge:V=[.816,.832,2.178]
  for(const v of edgeSteps(b).slice(0,-1).reverse())cut.push(leadingEdge(b,edge,1,v))
  cut.push(edge)
  return cut
}

// The transverse flutes and the longitudinal arch have different
// subdivisions. Connect them at their original vertices, always
// taking the smaller vertical run. This closes the entire reveal,
// including the foot under the stone guard, at every detail level.
function cornerSeat(b:Car,s:number,bar:V[][]) {
  const band=bar[s<0?0:bar.length-1]
  const edge=heelJoint(b)
  const x=edge[0][0]-.006
  edge.unshift([x,.294,2.178],[x+.006*.027/(b.r-.294),.321,2.178])
  if(s<0)for(const v of edge)v[0]*=-1
  const first=b.mid?2:1
  for(let k=0;k<first;k++)
    b.t.face([edge[0],band[k],band[k+1]],rubber,[0,-1,0])
  // The height changes on the wing and the lamp hood differ. Mate
  // those actual folds first, then stitch the intermediate stations.
  // No free triangular paint chips in the rubber surround.
  let j=first,i=0
  const sew=(end:number,stop:number,coating:typeof panel)=>{
    while(j<end||i<stop){
      const a=band[j],c=edge[i]
      const next=i===stop||j<end&&Math.abs(band[j+1][1]-c[1])<Math.abs(edge[i+1][1]-a[1])
        ?band[++j]:edge[++i]
      b.t.face([a,c,next],coating,[s,0,0])
    }
  }
  sew(b.mid?4:2,1,rubber)
  sew(b.mid?16:8,edge.findIndex(p=>p[1]===.535),b.ink)
  sew(b.mid?20:12,edge.findIndex(p=>p[1]===.715),black)
  sew(band.length-1,edge.length-1,b.ink)
}

// Keep the two longitudinal shut lines straight in plan even where
// the rail narrows over the leading edge of the arch. The outboard
// steel takes the change in width. Both dies share a 4.3 mm gap.
const gap=.864*.005
function shutIndex(u:number,z:number,w:number) {
  const k=clamp((z-1.385)/1)
  const seam=.665+(.864*.82-.665)*k
  if(u<=.82)return u/.82*seam
  if(u<=.825)return seam+gap*(u-.82)/.005
  return seam+gap+(w-seam-gap)*(u-.825)/.175
}

function mirror(row:V[]) {
  return [...row.slice(1).reverse().map(([x,y,z]):V=>[-x,y,z]),...row]
}

// This rail is common to the two dies. The arch is sampled by angle
// while the shoulder above it is rolled longitudinally.
export function bonnetRail(b:Car,f:Frame,hinge:number){
  const n=b.fine?32:b.mid?16:10
  const ribs=[hinge]
  for(let i=0;i<=n;i++){
    const z=b.axles[1]-(f.arch+f.welt)*Math.cos(Math.PI*i/n)
    if(z>hinge)ribs.push(z)
  }
  for(const [z] of f.ribs)if(z>ribs.at(-1)!+.0001)ribs.push(z)
  return ribs
}

// A single gently crowned press closes the whole foredeck. Its outside
// rail shares the sampled points of the wheel arch, not a straight chord
// across them. A 4 mm shut and its captive gasket divide bonnet and wing.
export function frontLid(b:Car,f:Frame){
  const {mid}=b
  const cuts=stations(b),ribs=bonnetRail(b,f,f.front)
  const slot=(u:number)=>!mid?0:u===.82?.0031:u===.815?.0019:0
  const rows=ribs.map(z=>{
    const [,,,,,w,y]=rib(f,z)
    const fwd=clamp((z-f.front)/.143)
    const peak=.017+.009*fwd+.004*clamp((z-1.98)/.195)
    return cuts.map((u):V=>{
      const x=shutIndex(u,z,w)
      return [x,join(peak,y,x/w)-slot(u),z]
    })
  })
  const start=rows.at(-1)!
  // Turn the leading edge around the wheel in plan. The shut closes
  // ahead of the bonnet stop. No separate stacked shoulder flares.
  for(const v of edgeSteps(b))rows.push(start.map((p,i)=>leadingEdge(b,p,cuts[i],v)))
  // The return sits behind the washer blade, under the glass bond.
  rows.unshift(rows[0].map(([x,y,z]):V=>[x,y-.042,z-.012]))
  const body=rows.map(mirror),half=cuts.length-1,j=cuts.indexOf(.82)
  if(!mid){press(b,b.ink,body,1);return}
  press(b,b.ink,body,1,0,half-j-1)
  press(b,seal,body,1,half-j-1,half-j)
  press(b,b.ink,body,1,half-j,half+j)
  press(b,seal,body,1,half+j,half+j+1)
  press(b,b.ink,body,1,half+j+1,2*half)
  rainTray(b)
}

// The rain tray is drawn into the base of the screen. The ends hem
// under the painted sheet. A pair of squat washer jets and exchange
// ribs sit on the tray, within 11 mm of the surrounding steel.
function rainTray(b:Car){
  const {t,fine}=b
  const ink=metal.carbon(0x292f31)
  const n=fine?17:7
  for(const q of sides){
    const carline=(x:number,z:number,h:number):V=>[
      x*q,join(.017+.009*(z-1.385)/.143,.944+.003*(z-1.385)/.105,x/.837)+h,z,
    ]
    const limit=.537
    const jaw=(x:number,k:number)=>{
      const p=(z:number,h:number)=>carline(x,1.386+k*z,h)
      return [p(.004,-.005),p(.012,.003),p(.045,.003),p(.055,.001),p(.061,-.006)]
    }
    const ribs=[jaw(.033,.3),jaw(.064,.9)]
    for(let i=0;i<n;i++)ribs.push(jaw(.077+.406*i/(n-1),1))
    ribs.push(jaw(.512,.91),jaw(limit,.35))
    press(b,ink,ribs,-q,0,1)
    press(b,seal,ribs,-q,1,3)
    press(b,black,ribs,-q,3,4)
    for(const row of [ribs[0],ribs.at(-1)!])t.face(row,ink,[q*(row[0][0]*q<.04?-1:1),0,0])
    if(!fine)continue
    for(let j=0;j<n;j++){
      const x=.083+.37*j/(n-1)
      t.beam(ink,carline(x,1.397,.003),carline(x+.008,1.433,.004),.006,.009)
    }
    t.box(iron,carline(.481,1.41,.005),[.044,.011,.03],.0027)
    t.pipe(alloy,carline(.481,1.402,.006),carline(.481,1.393,.008),.0043,10)
  }
}


// Each transverse sweep goes from the skid shoe up to the bonnet.
// The condenser and wheel air passages are formed INTO the pressing.
// The lamp rail stays on one datum through the entire front elevation.
export function impactBar(b:Car){
  const cuts=stations(b)
  const half=cuts.slice(0,-1).map((u)=>{
    const turn=clamp((u-.949)/.051),out=clamp((u-.775)/.225)
    const set=.012*u*u+.196*u**17+.071*turn*turn
    const x=.966*u
    const feather=turn*turn*(3-2*turn)
    const shoe=.066*clamp((u-.861)/.134)**1.54
    const p=(h:number,d:number,k=0):V=>{
      // Run the shoe progressively up to the height of the wheel
      // guard. The hidden traction tray returns behind that edge.
      const y=h+shoe*clamp((.526-h)/.298)**2
      const z=b.nose-set-d*(1-.906*turn)
      // The sump underlap has to clear the wheel-guard tread BEFORE
      // it reaches its seam. Draw it up to the axle plane over the last
      // span, keeping the entire rolled outer shoe on the lower datum.
      if(k>.1)return [x-k*u,y+(b.r-y)*clamp((u-.802)/.084),z]
      if(!turn)return [x-k*u,y,z]
      const a=clamp((y-.327)/.421)
      const land=.839+.079*a*(1.39-.39*a)
      return [x-k*u+(land-x+k*u)*feather,y,z]
    }
    const rise=.018*u*u
    const core=1-clamp((u-.544)/.067)
    const air=clamp((u-.667)/.029)*clamp((.861-u)/.05)
    const well=.118*core+.077*air
    const lamp=clamp((u-.148)/.036)
    const top=lip(u,b.mid)
    const bend=(k:number,y:number):V=>[top[0]+k*(x+(.919-x)*feather-top[0]),y,top[2]+k*(b.nose-set-.015-top[2])]
    return [
      p(.277+rise,.345,.153),
      p(.216+rise,.116,.062),
      p(.21+rise,.047,.041),
      p(.224+rise,.026,.034),
      p(.252+rise,.023,.031),
      p(.267+rise,.028,.028),
      p(.276+rise,.049,.026),
      p(.291+rise,.045,.022),
      p(.314+rise,.033,.018),
      p(.326+rise,.047+.529*well,.017),
      p(.341+rise,.048+well,.016),
      p(.436+rise,.045+well,.013),
      p(.457+rise,.042+.616*well,.011),
      p(.471+rise,.028,.008),
      p(.493+rise,.022,.007),
      p(.505+.009*out,.026,.006),
      p(.531+.01*out,.017,.006),
      p(.55+.009*out,.026+.058*lamp,.005),
      p(.685,.025+.059*lamp,.001),
      p(.699,.019),
      p(.717,.021),
      p(.735,.016),
      bend(.968,.753),
      bend(.796,.771),
      bend(.481,.788-.013*u*u),
      top,
    ]
  })
  const whole=[...half.slice(1).reverse().map(row=>row.map(([x,y,z]):V=>[-x,y,z])),...half]
  const order=b.mid?null:[0,2,4,7,8,10,11,13,16,17,18,19,20,24,25]
  const shell=order?whole.map(q=>order.map(i=>q[i])):whole
  const bar=(m:typeof panel,a:number,c:number)=>press(b,m,shell,1,a,c)
  const openings=(start:number,end:number)=>{
    const d=half.length-1
    const c=cuts.indexOf(b.mid?.581:.544),l=cuts.indexOf(b.mid?.667:.611),r=cuts.indexOf(.861)
    press(b,seal,shell.slice(d-c,d+c+1),1,start,end)
    for(const s of sides){
      const skin=(m:typeof panel,x:number,z:number)=>press(b,m,shell.slice(d+(s<0?-z:x),d+(s<0?-x:z)+1),1,start,end)
      skin(b.ink,c,l)
      skin(black,l,r)
      skin(b.ink,r,d)
    }
  }
  if(!b.mid){
    bar(rubber,0,2)
    bar(b.ink,2,4)
    openings(4,7)
    bar(b.ink,7,8)
    bar(black,8,12)
    bar(b.ink,12,14)
  }else{
    bar(rubber,0,3)
    bar(alloy,3,4)
    bar(black,4,6)
    bar(b.ink,6,8)
    openings(8,13)
    bar(b.ink,13,16)
    bar(black,16,19)
    bar(seal,19,20)
    bar(b.ink,20,25)
  }
  for(const s of sides)cornerSeat(b,s,shell)
  condenser(b,half)
}
