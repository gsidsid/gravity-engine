import {gateBoxes,type Gate} from './admiralty/survey.ts'
import {motorwayBoxes,type Station} from './motorways/section.ts'
import { highwayBoxes } from '../citykit/mobility/highwaySurvey.ts'
import { regionalBoxes } from '../citykit/mobility/survey.ts'
import { orbitBoxes } from '../citykit/orbits/survey.ts'
import { section } from './galleries/section.ts'
import { connectorBoxes } from '../citykit/connectors/survey.ts'
import { plazaPlan } from '../citykit/projectors/survey.ts'
import { plazaBoxes, retired } from '../citykit/projectors/plan.ts'
import { garagePlot } from '../citykit/garages/plan.ts'
import { garageBoxes } from '../citykit/garages/contacts.ts'
import { postalPlan, postalBoxes } from '../citykit/courtyards/postSurvey.ts'
import basins from './basins.json' with {type:'json'}
import commissions from './commissions.json' with {type:'json'}
import {clients, estateIndex, familyLimit, firstAddition} from './estates/ledger.ts'
import citadels from './citadels.json' with {type:'json'}
import strata from './strata.json' with {type:'json'}
import stacks from './stacks.json' with {type:'json'}
import valley from './valley.json' with {type:'json'}
import precincts from './precincts/sizes.json' with {type:'json'}
import furnaces from './furnaces/sizes.json' with {type:'json'}
import fronts from './fronts/sizes.json' with {type:'json'}
import commons from './commons.json' with {type:'json'}
import stock from './stock.json' with {type:'json'}
import type { SitePlan, StationBox, UrbanLot } from '../simulation/sites'
import { cableBoxes, line } from './viaducts/cableway.ts'

/** All heights are metres above sea level except address[4], which is
 * measured from the shared street. The +Z face is always the entrance. */
export type Ward = [east:number,south:number,u:number,v:number,level:number,embed:number,c:number,s:number,first:number,count:number,use:number,seed:number]
export type Address = [east:number,south:number,u:number,v:number,h:number,family:number,variant:number,turn:number]
export type Hall=[x:number,z:number,y:number,embed:number,c:number,s:number,role:number,street:number,grade:number,curb:number,next:number]
export type Basin=[x:number,z:number,y:number,embed:number,c:number,s:number,id:number,a:number,b:number,depth:number]
export type Capital = {
  basins:Basin[]
  gate?: Gate
  vaults?:[bearing:number,tiers:number,family:number,turn:number][]
  plinths?:[bearing:number,style:number,turn:number,centimetres:number][]
  bearings?:[ward:number,dx:number,dz:number][]
  wards: Ward[]
  /** Each contiguous group has one surveyed interchange. */
  districts?: [line:number,first:number,count:number,station:number,purpose:number,mode:number][]
  /** Sample i is 32*(i+1) metres beyond the outer P1 station wall. */
  arterial?: [obstruction:number,ground:number,free:number][]
  /** Outward and inward blocks, line mode, outward purpose, survey in ASL metres. */
  trunks?: [from:number,to:number,mode:number,purpose:number,profile:[rail:number,ground:number,free:number][]][]
  houses: Address[]
  frontage?:number[]
  galleries?:[lower:number,higher:number][]
  motorways?: Station[][]
  /** ASL survey heights at 512 m spacing over the orbital corridors. */
  contours?: number[]
  walks: [number,number,number,number,number,number,number,number][]
  quays: [x:number,z:number,y:number,depth:number,c:number,s:number,role:number,group:number,index:number][]
}

export function dimensions(f:number,k:number) {
  if(f>=firstAddition)return k===0?clients[estateIndex(f)]?.size:undefined
  if(f>=114)return k===0?furnaces[f-114]:undefined
  if(f>=102)return k===0?precincts[f-102]:undefined
  if(f>=90)return k===0?fronts[f-90]:undefined
  if(f>=82)return k===0?commons[f-82]:undefined
  if(f>=76)return k===0?valley[f-76]:undefined
  if(f>=68)return k===0?strata[f-68]:undefined
  if(f>=52)return k===0?stacks[f-52]:undefined
  if(f>=46)return k===0?citadels[f-46]:undefined
  if(f>=16)return k===0?clients[estateIndex(f)]?.size:undefined
  if(f>=9)return k===0?commissions[f-9]:undefined
  const model=stock[f],height=model?.heights[k]
  if(height!==undefined)return [...model.half,Math.ceil(height)]
}
// Continuation of the address book. The survey uses a 9-bit local south
// coordinate and 10-bit east, two quarter-turn bits, then the catalogue
// index. The relief workers never receive individual frontages.
// IDs 172..180 are transport codes, never additional model slots. Decode
// them back to the same small dwellings as the original hand-sited leases.
// Keep these fixed if the ordinary commission catalogue grows.
const firstHome=172
const shortHomes=stock.slice(0,3).flatMap(({half,heights},f)=>
  heights.map((h,k)=>[half[0],half[1],Math.ceil(h),f,k] as const))
const frontX=(word:number)=>((word>>>9)&1023)-512
const frontZ=(word:number)=>(word&511)-256
const frontTurn=(word:number)=>(word>>>19)&3
/** Validate a continuation without unpacking a disposable address or
 * looking up the same catalogue entry again for its dimensions. */
export function fitsFrontage(word:number,u:number,v:number){
  if(!Number.isInteger(word)||word<16*2**21||word>=(firstHome+shortHomes.length)*2**21)return false
  const code=word>>>21
  const size=code>=firstHome?shortHomes[code-firstHome]:code<familyLimit?dimensions(code,0):undefined
  if(!size)return false
  const side=frontTurn(word)&1
  return Math.abs(frontX(word))+size[side]<=u&&Math.abs(frontZ(word))+size[1-side]<=v
}
/** Houses are already decoded. A survey that consumes frontage immediately
 * can supply a reusable row for the unpacked fields. */
export function address(city:Capital,j:number,into?:Address):Address {
  if(j<city.houses.length)return city.houses[j]
  const word=city.frontage![j-city.houses.length]
  const code=word>>>21
  const home=code>=firstHome?shortHomes[code-firstHome]:undefined
  const family=home?home[3]:code,variant=home?home[4]:0
  const [u,v,h]=home??dimensions(family,0)!
  if(!into)return [frontX(word),frontZ(word),u,v,h,family,variant,frontTurn(word)]
  into[0]=frontX(word);into[1]=frontZ(word);into[2]=u;into[3]=v
  into[4]=h;into[5]=family;into[6]=variant;into[7]=frontTurn(word)
  return into
}
export function validBasin([,,,d,,,id,a,b,depth]:Basin){
  const layout=basins[id]?.site
  return !!layout&&layout[2]===a&&layout[3]===b&&layout[4]===depth&&d>depth
}

export function building(ward:Ward, address:Address, into?:UrbanLot):UrbanLot {
  const [x,z,,,y,,c,s]=ward,[a,b,u,v,h,family,variant,turn]=address
  const floor=family>=9&&family<16?y+22:y
  const cos=turn===0?c:turn===1?-s:turn===2?-c:s
  const sin=turn===0?s:turn===1?c:turn===2?-s:-c
  const lot:UrbanLot=into??[0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  lot[0]=x+a*c+b*s;lot[1]=z-a*s+b*c;lot[2]=u;lot[3]=v
  lot[4]=floor;lot[5]=h;lot[6]=cos;lot[7]=sin
  lot[8]=family;lot[9]=variant;lot[10]=0;lot[11]=0;lot[12]=y;lot[13]=0
  return lot
}

export type Range={x:number,z:number,radius:number,exact?:boolean}
const beyond=(p:Range,x:number,z:number,r:number)=>Math.abs(p.x-x)>p.radius+r||Math.abs(p.z-z)>p.radius+r

// Keep the original rows and their draw order. The navigator can turn or
// change range inside this larger square without walking the whole capital.
// Each row still passes its original range and 5 km skyline tests below.
type RadarWindow = Pick<Capital,'wards'|'galleries'|'walks'> & {
  area:Range
  motorway?:boolean
  orbit?:boolean
}
const windows=new WeakMap<Capital,RadarWindow>()
type Survey=(area:Range)=>{wards:Uint32Array,galleries:Uint32Array,walks:Uint32Array}
const surveys=new WeakMap<Capital,Survey>()
/** The city can share its completed spatial index with the instrument.
 * A schematic chart before construction still has the full survey. */
export function radarSectors(city:Capital,survey:Survey){
  surveys.set(city,survey)
  return ()=>{if(surveys.get(city)===survey)surveys.delete(city)}
}
function outsideWalk(range:Range,row:Capital['walks'][number]){
  return row[7]===4?beyond(range,(row[0]+row[3])*.5,(row[2]+row[5])*.5,812):beyond(range,row[0],row[2],340)
}
function nearby(city:Capital,range:Range){
  const known=windows.get(city)
  if(known){
    const {x,z,radius}=known.area
    if(Math.max(Math.abs(x-range.x),Math.abs(z-range.z))+range.radius<radius-1)return known
  }
  // Three 512 m terrain tiles of headroom. Only the current window
  // is retained and a metre of slack guards the floating point bounds.
  const area={x:range.x,z:range.z,radius:range.radius+1536}
  const sector=surveys.get(city)?.(area)
  function within<T>(rows:T[],query:Uint32Array|undefined,keep:(row:T)=>boolean){
    if(!query)return rows.filter(keep)
    const result:T[]=[]
    for(const i of query)if(keep(rows[i]))result.push(rows[i])
    return result
  }
  const rows:RadarWindow={
    area,
    wards:within(city.wards,sector?.wards,w=>!beyond(area,w[0],w[1],w[2]+w[3])),
    galleries:city.galleries&&within(city.galleries,sector?.galleries,pair=>{
      const w=city.wards[pair[0]]
      return !beyond(area,w[0],w[1],450)
    }),
    walks:within(city.walks,sector?.walks,row=>!outsideWalk(area,row)),
  }
  windows.set(city,rows)
  return rows
}

/** The aircraft survey consumes full obstruction boxes. Plants only need
 * the perimeter. The radar can request a smaller chart around the pilot. */
export function* capitalBoxes(city:Capital,perimeter=false,range?:Range,grouped:boolean|'radar'=false):Generator<{box:StationBox|UrbanLot,ward?:Ward,polygon?:number[][]}>{
  for(const [x,z,y,embed,c,s,id,a,b,d] of city.basins){
    const {site:[u,v],wings}=basins[id]
    if(range&&beyond(range,x,z,u+v))continue
    const point=(i:number,j:number,w:number,l:number,base:number,h:number):StationBox=>[x+i*c+j*s,z-i*s+j*c,w,l,base,h,c,s]
    if(perimeter){
      yield {box:point(0,0,u,v,y-embed,embed)}
      continue
    }
    yield{box:point(0,0,a,b,y-embed,embed-d)}
    const half=a-32,end=b-32
    for(const sign of [-1,1]){
      yield {box:point(sign*(u+half)*.5,0,(u-half)*.5,v,y-embed,embed)}
      yield {box:point(0,sign*(v+end)*.5,half,(v-end)*.5,y-embed,embed)}
    }
    for(const [i,j,w,l,h] of wings)yield {box:point(i,j,w,l,y,h)}
  }
  const plazas=perimeter?undefined:plazaPlan(city)
  // Large overview charts, full obstruction tests and grouped surveys
  // already visit most rows. Do not retain a copy of their address list.
  const window=range&&!perimeter&&grouped!==true&&!range.exact&&range.radius<=16000?nearby(city,range):undefined
  const rows=window??city
  const offices=window&&grouped==='radar'?new Set(Array.from(postalPlan(city).values(),site=>city.wards[site.ward])):undefined
  for(const w of rows.wards){
    const [x,z,u,v,y,embed,c,s,first,count]=w
    if(range&&beyond(range,x,z,u+v))continue
    // The grouped sampler expands the original addresses itself. Expand
    // these three streets here so a superseded corner cannot reappear.
    const plaza=plazas?.at.get(w)
    const far=!plaza&&range&&!range.exact&&Math.max(Math.abs(range.x-x),Math.abs(range.z-z))>5000
    // Only ordinary nearby wards have an immutable set of radar returns.
    // Keep overview and distant skyline silhouettes on their original path.
    const garage=!far&&!perimeter&&!plaza&&grouped!==true?garagePlot(city,w):undefined
    const block=!plaza&&(grouped===true||offices&&!far&&!garage&&!offices.has(w))
    yield {box:[x,z,u,v,y-embed,embed,c,s],ward:block?w:undefined}
    if(perimeter||block)continue
    if(plaza)yield* plazaBoxes(plaza)
    let peak=0
    for(let i=first;i<first+count;i++){
      if(plaza&&retired(plaza,i))continue
      const h=address(city,i)
      const branch=!far&&h[5]===86?postalPlan(city).get(i):undefined
      if(far&&h[4]<135)peak=Math.max(peak,h[4])
      else if(branch){
        for(const box of postalBoxes(branch))yield {box}
      }
      else if(i===garage?.i){
        const lot=building(w,h)
        yield* garageBoxes(lot,!!range&&Math.hypot(range.x-lot[0],range.z-lot[1])<290,garage.variant)
      }
      else yield {box:building(w,h)}
    }
    if(peak)yield {box:[x,z,u,v,y,peak,c,s]}
  }
  for(const [x,z,y,depth,c,s,role,group,index] of city.quays){
    if(range&&beyond(range,x,z,620))continue
    yield {box:[x+102*s,z+102*c,253,205,y-depth,depth,c,s]}
    if(perimeter) continue
    yield {box:[x,z,240,103,y,[360,148,226][role],c,s]}
    const side=(group+index)%2===0?1:-1
    const point=(a:number,b:number,u:number,v:number,h:number):StationBox=>[x+c*a+s*b,z-s*a+c*b,u,v,y,h,c,s]
    for (const sign of [-1,1]){
      yield{box:point(sign*125,121,18,18,40)}
      yield{box:point(sign*239,253,8,8,16)}
      yield{box:point(sign*99,sign===side?184:244,1.5,10,2.74)}
      if(role===2||sign===side) yield{box:point(sign*233,192,17,32,17)}
    }
    if(index){
      const previous=city.quays.find(q=>q[7]===group&&q[8]===index-1)
      if(previous)yield {box:[x-268.5*c,z+268.5*s,28.5,15.9,Math.min(y,previous[2])+34,Math.abs(y-previous[2])+24.28,c,s]}
    }
  }
  if(city.gate)yield* gateBoxes(city.gate,range)
  if(!perimeter){
    // Each range filter here only removes boxes. An empty result in the
    // larger window proves every contained query empty, too.
    if(city.trunks?.length)yield* regionalBoxes(city,range)
    if(city.arterial?.length)yield* highwayBoxes(city,range)
    if(window)window.motorway??=!motorwayBoxes(city,window.area).next().done
    if(window?.motorway!==false)yield* motorwayBoxes(city,range)
    if(window)window.orbit??=!orbitBoxes(city,window.area).next().done
    if(window?.orbit!==false)yield* orbitBoxes(city,range)
  }
  for(const [i,j] of rows.galleries??[]){
    const a=city.wards[i]
    if(range&&beyond(range,a[0],a[1],450))continue
    const {x,z,u,v,bottom,level,c,s}=section(a,city.wards[j])!
    yield {box:[x,z,u,v,bottom,level-bottom,c,s]}
  }
  if(!perimeter)yield* connectorBoxes(city,range)
  for(const row of rows.walks){
    if(range&&outsideWalk(range,row))continue
    const [x,y,z,bx,by,bz,u,kind]=row
    if(kind===4){
      for(const box of cableBoxes(line(row)))yield {box}
      continue
    }
    const d=Math.hypot(bx-x,bz-z)
    yield {box:[(x+bx)/2,(z+bz)/2,u,d/2,Math.min(y,by)-4,Math.abs(y-by)+(kind===0?5.4:10.4),(bz-z)/d,(bx-x)/d]}
  }
}

/** The bus & railway master plan precedes construction of the upper city.
 * Never reserve its later output against itself when reproducing the survey. */
export function beforeCapital(site:SitePlan):SitePlan{
  const {capital,...base}=site
  if(!capital)return site
  const count=capital.quays.length*3+capital.basins.length+(capital.gate?2:0)
  if(count&&base.pads)base.pads=base.pads.slice(0,Math.max(0,base.pads.length-count))
  return base
}


export const hallRise=[42,67,89,51]

export function* hallBoxes(halls:readonly Hall[]){
  for(const [x,z,y,d,c,s,role,street,grade,curb,next] of halls){
    const platform:StationBox=[x,z,58,37,y-d,d,c,s]
    const room:StationBox=[x,z,52,32,y,hallRise[role],c,s]
    yield {box:platform}
    yield {box:room}
    const crown = Math.max(y,street+Math.abs(grade)*10+.8)+1.15
    const stop = curb-3.8
    const bottom=Math.min(y-d,street-Math.abs(grade)*10-1)
    for (const [dx,near,far,u,top] of [
      [0,37,stop,56.5,crown],[0,stop,curb+2.3,10.6,crown],
      [-25,42,45.4,12,y+3.8],[25,42,45.4,12,y+3.8]
    ]){
      const dz=(near+far)*.5
      const extent:StationBox=[x+c*dx+s*dz,z-s*dx+c*dz,u,(far-near)*.5,bottom,top-bottom,c,s]
      yield {box:extent}
    }
    if(next<0)continue
    const [e,n,h,,a,b]=halls[next]
    const dx=e-52*a-(x+52*c),dz=n+52*b-(z-52*s)
    const length=Math.hypot(dx,dz)
    const bridge:StationBox=[x+52*c+dx/2,z-52*s+dz/2,4.5,length/2,Math.min(y,h)+12,6+Math.abs(y-h),dz/length,dx/length]
    yield{box:bridge}
  }
}
