import { address, building, type Capital, type Ward } from '../../urban/chart.ts'
import { reservePiers } from '../../urban/motorways/section.ts'
import type { V } from '../../vessel/geometry'
import type { CourtEntry, Parked } from '../courtyards/parcels'
import { modelName, type Marque } from '../mobility/marques/registry.ts'
import { reserves } from '../mobility/survey.ts'
import { property } from './parcel.ts'
import type { GaragePlot } from './plan'

export const salesFloor = (family:number, edition:number) => family>=99 && family<=101 && (edition===2 || edition===3)
export const salesGrade=.039
export const mainDoor=9.346
export const sideDoor=6.447
export type Display = Parked & { u:number, v:number, model:string, head:number }
const inventory=new Map<number,ReturnType<typeof design>>()

// All display axes are rigid, including at the lowest drawing distance.
// Width and depth below are half-extents of the actual loaded platforms.
// The numbers on the upper parking deck keep their former slots.
// Edition 3 rotates a demonstrator on the same surveyed axes. The
// programme is fixed for an address, so reloading a cell cannot separate
// the display vehicle from its model lettering or showroom contact box.
function design(family:number,programme:boolean){
  const {u,v,cells}=property(family)
  const owner:Marque=family===99?'ROTHE':family===100?'SEN':'HARROW'
  const cars:Display[]=[]
  const set=(id:number,x:number,d:number,y:number,degrees:number,
    u:number,vv:number,head:number)=>{
    const a=degrees*Math.PI/180
    cars.push({id,model:modelName(id),x,z:v-d,y,c:Math.cos(a),s:Math.sin(a),u,v:vv,head})
  }
  if(family===99){
    set(10,15.513,5.631,.219,-44,3.128,3.128,1.69)
    set(programme?13:4,22.287,5.774,.133,23,2.752,3.207,programme?2.6:2.03)
  }else if(family===100){
    set(programme?17:11,15.089,5.447,.152,-31,2.783,3.077,2.03)
    set(programme?14:6,21.467,5.521,.091,0,2.164,2.756,2.48)
    set(8,28.517,6.338,.102,11,2.657,3.725,2.71)
  }else{
    set(12,16.441,5.42,.29,-63,3.172,2.718,2.05)
    set(1,25.147,5.996,.166,-9,2.532,3.023,2.47)
    set(programme?15:9,34.418,5.859,.147,34,3.026,3.273,programme?2.6:2.04)
  }
  const gate:CourtEntry={x:mainDoor,z:v,c:1,s:0,half:1.22,kind:'door'}
  const foot=(x:number,d:number):V=>[x,salesGrade,v-d]
  const entry:V=[mainDoor,0,v], turn=foot(mainDoor,1.536), lobby=foot(mainDoor,sideDoor)
  const desk=foot(8.241,11.636), reader:V=[8.241,1.117,v-12.402]
  const pay=foot(5.553,2.079), ticket:V=[5.432,1.405,v-3.059]
  const threshold=[entry,foot(mainDoor,.674),turn]
  const customer=[...threshold,lobby,foot(mainDoor,11.636),desk]
  const through=[foot(0,sideDoor),lobby]
  const payment=[foot(0,1.536),foot(5.553,1.536),pay]
  const viewing=cars.map(car=>[...threshold,foot(car.x,1.536)])
  // A visitor does not have to climb onto a tyre rack, or thread the
  // narrow joint between two podiums. Front-corner sample books and
  // nameplates stay within the same signed volume as their vehicles.
  const inspection=cars.map(q=>{
    const hand=q.id===10?-1:1
    const lead=family===100&&q===cars[0]
    const x=q.x+hand*(q.u-(lead?.804:.546)),nose=q.z+q.v
    const rise=.4,run=Math.sqrt(1-rise*rise)
    const point:V=[x,1.083,nose-.139],normal:V=[0,rise,run]
    const anchor:V=[x,(family===101||q.id===10)?salesGrade:q.y,nose-.313]
    const stop:V=[x,salesGrade,nose+.498]
    return {point,normal,anchor,path:[...threshold,foot(x,1.536),stop]}
  })
  const positions:Parked[]=[cars[0],...cells.slice(1),...cars.slice(1)]
  const mullions=[11.577,...cars.slice(1).map((next,i)=>
    (cars[i].x+cars[i].u+next.x-next.u)*.5),u-1.418]
  return {u,v,owner,programme,cars,positions,gate,desk,reader,pay,ticket,customer,through,payment,viewing,mullions,inspection}
}
export function salesLayout(family:number,edition=2){
  const k=family*4+edition
  let p=inventory.get(k)
  if(!p)inventory.set(k,p=design(family,edition===3))
  return p
}
export type SalesLayout=ReturnType<typeof salesLayout>

export type SalesSite=GaragePlot&{
  ward:number, owner:Marque, front:V, threshold:V, walk:V[], reader:V, displays:V[],
  inspection:{point:V,path:V[]}[],
}
type GarageSurvey=(city:Capital,w:Ward)=>GaragePlot|undefined
const records=new WeakMap<Capital['wards'],ReadonlyMap<number,SalesSite>>()

// Work from the set of approved workshops. The original vehicle turn,
// charger and pedestrian underpass stay open. A sales address also
// needs a second direct gap to the pavement in front of its public door.
export function salesSites(city:Capital,garage:GarageSurvey):ReadonlyMap<number,SalesSite>{
  const cached=records.get(city.wards)
  if(cached)return cached
  const sites=new Map<number,SalesSite>(),offers:SalesSite[]=[]
  const [gx,gz]=city.gate??[0,0]
  for(let j=0;j<city.wards.length;j++){
    const w=city.wards[j],g=garage(city,w)
    if(!g)continue
    const {family,i,side,edge}=g
    const p=salesLayout(family),a=address(city,i), axis=a[0]-side*mainDoor
    if(Math.abs(axis)<18||Math.abs(axis)>w[2]-12)continue
    const obstacles:{x:number,z:number,u:number,v:number}[]=[]
    reservePiers(city,w,obstacles)
    const line=reserves(city,w)
    if(line)obstacles.push(...line)
    for(let k=w[8];k<w[8]+w[9];k++)if(k!==i){
      const [x,z,u,v,,,,r]=address(city,k)
      obstacles.push({x,z,u:r%2?v:u,v:r%2?u:v})
    }
    if(obstacles.some(q=>Math.abs(axis-q.x)<q.u+2.066&&
      Math.abs((edge+6.07)*side*.5-q.z)<q.v+(edge-6.07)*.5+.01))continue
    const [x,z,,,y,,c,s]=building(w,a)
    const at=([u,h,v]:V):V=>[x+u*c+v*s,y+h,z-u*s+v*c]
    offers.push({...g,variant:2,ward:j,owner:p.owner,front:[s,0,c],threshold:at(p.customer[0]),
      walk:[at([mainDoor,0,p.v+edge-7.63]),...p.customer.map(at)],reader:at(p.reader),
      displays:p.cars.map(q=>at([q.x,q.y,q.z])),
      inspection:p.inspection.map(q=>({point:at(q.point),path:q.path.map(at)}))})
  }
  const span=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[2]-b[2])
  for(let n=0;n<5;n++)for(const family of [99,100,101]){
    let best:SalesSite|undefined,score=-Infinity
    for(const s of offers){
      if(s.family!==family||sites.has(s.i))continue
      const fromPort=span(s.threshold,[gx,0,gz])
      let same=Infinity,near=Infinity
      for(const q of sites.values()){
        const d=span(s.threshold,q.threshold)
        if(q.family===family)same=Math.min(d,same)
        near=Math.min(d,near)
      }
      if(n>0&&(same<2180||near<960))continue
      const value=(n?.76*Math.min(same,13000)+.24*near:-fromPort)+
        Math.min(0,near-1260)*2+(s.edge-11)*42
      if(value>score){score=value;best=s}
    }
    if(best){
      // Launch stock by the port and at a second outlying dealer.
      // The remaining branches retain the ordinary Ordo, Ito and D4.
      if(n===0||n===3)best.variant=3
      sites.set(best.i,best)
    }
  }
  records.set(city.wards,sites)
  return sites
}
