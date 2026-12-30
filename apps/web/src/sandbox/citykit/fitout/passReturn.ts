import { metal } from '../../port/metalwork'
import { Y, Z, type Coating, type V } from '../../vessel/geometry'
import { hands, gun, nickel, iron, steel, oxide } from './supportsKit'
import type { Bay } from './courtBay'
import { strips } from './filmCurtain'
import { servingTray } from './trolley'
import { service } from './dinnerware'
import { collector } from './returnBank'
import { steamDoor } from './returnFrost'
import { potWash } from './returnRange'
import { scrapeBank } from './returnCopper'

const chrome=metal.turned(0xd2cdbc),tarnish=metal.satin(0x796654)
const black=metal.carbon(0x202528),rib=metal.satin(0x656e6c)
const lake=metal.enamel(0x396462)
const pewter=metal.satin(0x909a96)

// Most small returns are bent sheet, not separate solid extrusions.
// Keep the line which catches the strip light and let the hem turn
// down into shadow. Both leaves bear on the folded joint at the nose.
function foldOver(r:Bay,m:Coating,x:number,y:number,z:number,w:number,d:number,h:number){
  const {t,at}=r
  const a=x-w*.5,b=x+w*.5
  const p=at(a,y,z),q=at(b,y,z)
  t.face([at(a,y+.018,z-d),at(b,y+.018,z-d),q,p],m,Y)
  t.face([p,q,at(b,y-h,z-.008),at(a,y-h,z-.008)],rib,Z)
}

export function extractor(r:Bay,x:number){
  const {b}=r
  const n=b.dry?6:b.ice?4:5
  for(let j=0;j<n;j++){
    const m=b.ice?steel:b.dry?tarnish:rib
    foldOver(r,j===0?nickel:m,x,2.376+j*.452/(n-1),.211,3.188,.089,.041)
  }
}

// Only the exposed half of each drum is drawn. The rest of its
// circumference and the bearings are inside the rubber lined bed.
function drums(r:Bay,x:number,axis:number,load:number){
  const {at,box,t}=r
  const n=10
  for(let j=0;j<7;j++){
    const z=.179-j*.147
    for(let i=0;i<n;i++){
      const a=Math.PI*(i/n-.5),c=Math.PI*((i+1)/n-.5)
      const p:V=[0,Math.cos(a),Math.sin(a)],q:V=[0,Math.cos(c),Math.sin(c)]
      const end=(u:number,k:V)=>at(u,1.091+.062*k[1],z+.062*k[2])
      const turn=(l:number,h:number)=>t.face([end(l,p),end(h,p),end(h,q),end(l,q)],
        j%3?steel:nickel,[0,p[1]+q[1],p[2]+q[2]],[p,p,q,q])
      // A shared sample in the umbra of the tray darkens only
      // the rollers the tray bears on. No overlaid shadow decal.
      if(Math.abs(z-load)<.266){
        turn(x-.948,axis)
        turn(axis,x+.948)
      }else turn(x-.948,x+.948)
    }
  }
  for(const s of hands){
    const u=x+.963*s
    box(iron,u,1.131,-.338,.105,.152,1.225)
    foldOver(r,chrome,u,1.211,.277,.079,.118,.039)
  }
}

// The joint is deliberately staggered. Steam escaping the shorter
// centre strips is caught by the outer strips just inside the hood.
function curtain(r:Bay,x:number){
  const {box,b}=r
  box(black,x,1.566,-1.074,1.967,.991,.113)
  box(b.ice?lake:b.dry?oxide:gun,x,1.91,-.763,1.981,.288,.558)
  box(steel,x+.003,1.793,-.463,1.949,.102,.107)
  foldOver(r,chrome,x,1.78,-.367,1.81,.092,.029)
  strips(r,x)
}

// The deposited tray bears on three rollers. All articles stand on
// its flat inner floor. The common fixture pass lights the whole load.
function crockery(r:Bay,a:number,z:number){
  servingTray(r,a,z)
  service(r,a,z)
}

// The housing includes the steam return above the curtain and the
// folded cover of the shared header. Keep these with its machine so
// the bearing and task-light clearances are checked as one assembly.
function steriliser(r:Bay,x:number){
  collector(r,rinseCenter,returnPlan(r.b).drive)
  steamDoor(r,x)
}

function separator(r:Bay,x:number){
  collector(r,rinseCenter,returnPlan(r.b).drive)
  scrapeBank(r,x)
}

function bath(r:Bay,x:number){
  collector(r,rinseCenter,returnPlan(r.b).drive)
  potWash(r,x)
}

export const rinseCenter=-3.63
export function returnPlan(b:Bay['b']){
  const side=b.ice?1:-1
  const drive=rinseCenter-side*.412,washer=rinseCenter+side*1.023
  const a=drive+(b.ice?.217:b.dry?.313:-.269),z=b.ice?-.079:b.dry?-.318:-.208
  return {drive,washer,a,z,hood:b.ice?1.665:b.dry?1.775:1.511,depth:b.ice?.216:b.dry?.145:-.153}
}

export function washReturn(r:Bay){
  const {b}=r
  const {drive,washer,a,z}=returnPlan(b)
  drums(r,drive,a,z)
  curtain(r,drive)
  crockery(r,a,z)
  // The sprung gutter laps the black apron and falls into the sump.
  foldOver(r,pewter,drive,1.061,.314,1.853,.062,.038)
  for(let i=0;i<9;i++){
    const u=drive-.848+i*.192
    r.t.face([r.at(u,1.088,.265),r.at(u+.123,1.088,.265),
      r.at(u+.111,1.072,.298),r.at(u-.012,1.072,.298)],black,Y)
  }
  if(b.ice)steriliser(r,washer)
  else if(b.dry)separator(r,washer)
  else bath(r,washer)
}


// Project the receiving point up to each horizontal obstruction toward
// the closest part of the strip light. The penumbra broadens with the
// distance between blocker and receiver. Applied to the direct term only.
const clip=(n:number)=>Math.max(0,Math.min(1,n))
export function washShadow(plan:ReturnType<typeof returnPlan>,
  x:number,y:number,z:number,dx:number,dy:number,dz:number){
  if(x<rinseCenter-1.49||x>rinseCenter+1.49||y<1||y>1.783||dy<=0)return 1
  const {drive,washer,hood,depth}=plan
  let lost=0
  if(y<1.153){
    const t=(1.153-y)/dy,r=.014+t*.37
    const ox=Math.abs(x+t*dx-plan.a)-.412,oz=Math.abs(z+t*dz-plan.z)-.268
    lost=.93*clip(.5-Math.max(ox,oz)/r)
  }
  if(y<hood){
    const t=(hood-y)/dy,r=.043+t*.42
    const gap=Math.abs(x+t*dx-washer)-.367
    lost=Math.max(lost,.82*clip(.5-gap/r)*clip(.5+(depth-z-t*dz)/(.058+t*.15)))
  }
  if(z<-.315&&y<1.766){
    const t=(1.766-y)/dy
    const side=clip(.5+(.966-Math.abs(x+t*dx-drive))/(.036+t*.33))
    const rear=clip(.5+(-.431-z-t*dz)/(.049+t*.158))
    lost=Math.max(lost,.86*side*rear)
  }
  return 1-lost
}
