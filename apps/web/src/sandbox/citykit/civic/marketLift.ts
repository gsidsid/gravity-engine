// East end of the market. The raised platform is structurally independent
// of the viaduct. Only the west sill meets the next span.
import { type CityAsset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { cast, dark, gun, nickel, rivet, side, sole, steel, top } from '../mobility/machining.ts'
import { type Job, forward, signs, slab, socket, space, vertical } from './fabrication.ts'
import { chalk, tint } from './joinery.ts'
import { noise, seep, stepWear } from './wear.ts'
import { type Lift, bumper, foundry, gallery, ground, label, lamp, ochre, soot, spoil, spruce } from './marketLiftStock.ts'
import { car, portal } from './marketLiftCar.ts'
import { headgear } from './marketLiftMotor.ts'
import { enclosure } from './marketLiftWeather.ts'

function pavement(a:Lift) {
  const {g,walk,fine}=a
  g.box(walk,[0,.024,-.27],[5.304,ground,7.74])
  // A 1:12.5 apron carries the loaded hand trucks over the street lip.
  g.loft(walk,[[3.6,.024,2.652,0,.024],[4.2,.0007,2.652,0,.0007]],[0,0,0],forwardRamp)
  for(const s of signs){
    const x=1.24*s
    g.box(dark,[x,.045,2.536],[.173,.012,2.087])
    g.box(ochre,[x-s*.118,.046,2.54],[.043,.009,2.081])
    g.box(gun,[x,.046,3.544],[.191,.011,.047])
    for(let i=0;i<(fine?38:14);i++){
      const z=1.524+2.004*(i+.5)/(fine?38:14)
      g.box(steel,[x,.05,z],[.149,.006,fine?.024:.062])
    }
    if(fine)for(let i=0;i<4;i++)stepWear(a,[s*(.51+.08*noise(i)),ground,1.57+i*.506],.447,.372,i+19*s)
  }
}

function stanchions(a:Lift) {
  const {g,fine,frame,edge,dry,ice}=a
  for(const s of signs){
    const x=s*2.287
    for(const z of [-3.707,1.236]){
      slab(g,dry?spoil:walkStone,[x,.192,z],.711,.328,.741,.102)
      slab(g,cast,[x,.382,z],.642,.083,.673,.048)
      g.box(frame,[x,4.716,z],[.331,8.64,.325],fine?.019:0)
      for(const d of signs)g.box(edge,[x,4.704,z+.161*d],[.399,8.597,.053],fine?.008:0)
      for(const y of [.519,3.253,4.896,8.828]){
        slab(g,gun,[x,y,z],.454,.194,.447,.039)
        if(fine)for(const d of signs) {
          rivet(a,[x+.158*d,y,z+.2235],forward,.029,nickel)
          rivet(a,[x+.227*s,y,z+.142*d],side(s),.027,nickel)
        }
      }
      if(fine)for(const d of signs)for(const t of signs)
        g.band(nickel,[x+.227*d,.42,z+.235*t],-.014,.051,.037,0,.004,6,vertical)
    }
    const p=s*2.387
    slab(g,dry?spoil:walkStone,[p,.163,3.876],.52,.261,.532,.052)
    g.box(cast,[p,.353,3.876],[.448,.139,.459],.012)
    g.box(ice?a.skin:frame,[p,2.608,3.876],[.249,4.465,.272],.018)
    for(const y of [.576,3.454,4.559])g.box(edge,[p,y,3.876],[.31,.169,.346],fine?.012:0)
    g.beam(dry?frame:ice?edge:spruce,[p,3.408,3.935],[s*1.244,4.813,3.935],.191,.163,fine?.008:0)
    g.beam(frame,[p,3.442,3.823],[p,4.87,2.507],.177,.166,fine?.009:0)
    g.box(gun,[p,.822,4.013],[.322,.841,.114],.013)
    for(let i=0;i<3;i++)g.box(i===1?cast:ochre,[p,.576+.218*i,4.072],[.302,.083,.018])
    if(fine){
      for(const y of [.459,1.169,3.456,4.558])for(const t of signs)
        rivet(a,[p+t*.103,y,y>2?4.049:4.07],forward,.022,nickel)
      seep(a,[p,1.143,4.07],.184,.216,18+s)
    }
  }
}
const walkStone=metal.grit(0x625e55)
const forwardRamp: typeof forward=[[0,0,1],[0,1,0],[-1,0,0]]

// Guard returns flank the west approach. Galvanized verticals keep the
// openings below 100 mm while preserving a view into the open car.
function railing(a:Lift,x:number,z:number,dx:number,dz:number) {
  const {g,frame,fine,edge,ice,dry}=a
  const at=(t:number,h:number):V=>[x+t*dx,gallery+h,z+t*dz]
  const length=Math.hypot(dx,dz)
  g.beam(frame,at(0,.083),at(1,.083),.189,.078)
  g.beam(steel,at(0,.997),at(1,.997),.064,.061)
  g.pipe(ice?nickel:dry?edge:spruce,at(0,1.097),at(1,1.097),.046,fine?12:6)
  const n=Math.ceil(length/1.319)
  for(let j=0;j<=n;j++){
    const t=j/n
    g.box(gun,at(t,.535),[.083,1.153,.084],fine?.007:0)
    g.box(edge,at(t,.126),[.112,.263,.117])
    if(fine)g.box(cast,at(t,1.067),[.11,.119,.109],.009)
  }
  if(ice){
    for(let i=0;i<n;i++)g.beam(a.m.glass,at(i/n+.017/length,.567),at((i+1)/n-.017/length,.567),.82,.024)
  } else {
    const steps=Math.ceil(length/n/.115)
    for(let i=1;i<n*steps;i++)if(i%steps)g.box(i%4===0?edge:cast,at(i/(n*steps),.568),[.023,.846,.027])
  }
}

function balcony(a:Lift) {
  const {g,frame,edge,ice,dry,fine,skin,walk}=a
  g.box(frame,[-2.575,5.097,2.564],[.25,.302,3.092])
  g.box(cast,[.09,5.057,2.558],[5.08,.238,3.08])
  for(let i=0;i<7;i++){
    const x=.09+(i-3)*.723
    g.box(frame,[x,4.834,2.634],[.113,.238,2.921])
    g.box(gun,[x,4.737,2.626],[.174,.058,2.929])
  }
  for(const z of [1.422,3.898])g.box(edge,[.025,4.756,z],[5.236,.353,.336],.011)
  const n=ice?5:dry?8:16
  for(let i=0;i<n;i++){
    const z=1.018+3.08*(i+.5)/n
    g.box(tint(ice||dry?walk:spruce,.84+.24*noise(i+72)),[.09,5.212,z],[5.08,.072,3.08/n-.004],fine?.002:0)
    if(fine){
      for(const s of signs)rivet(a,[s*2.267,gallery,z],top,.012)
      if(i%2===0)stepWear(a,[.311-i*.087,gallery,z-1.1/n],.822,1.782/n,14.331+i)
    }
  }
  for(const s of signs){
    lamp(a,[s*.833,4.69,2.693],sole,1.121)
    g.box(skin,[s*2.04,4.838,4.071],[1.114,.536,.096],fine?.014:0)
    bumper(a,[s*2.04,4.843,4.15],forward,1.054,.179)
  }
  g.box(gun,[0,4.828,4.083],[2.947,.599,.124],.019)
  g.box(soot,[0,4.828,4.146],[2.827,.492,.038])
  label(a,[0,4.828,4.165],'MARKET',.334,chalk)
  for(const s of signs)g.box(a.light,[s*1.197,4.828,4.168],[.107,.312,.021])
  railing(a,-2.519,4.015,5.032,0)
  railing(a,2.496,1.52,0,2.377)
  railing(a,-2.538,1.507,0,.369)
  railing(a,-2.539,3.766,0,.118)
}

function build(job:Job) {
  const a=foundry(job)
  pavement(a)
  stanchions(a)
  balcony(a)
  portal(a,ground)
  portal(a,gallery)
  car(a)
  headgear(a)
  enclosure(a)
}

export const marketLift:CityAsset=space('market-lift',[5.4,8.4,13.1],
  'East market lift. Enter at street level from the front. The car is parked upstairs. Join the west gallery before opening the route.',
  [0,.42,1.37,.6],build,socket('west-landing',[-2.7,gallery,2.82],[-1,0,0]),socket('footing',[0,0,0]))
