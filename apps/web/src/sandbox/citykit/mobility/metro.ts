import type { Capital } from '../../urban/chart'
import { portRail } from './portway.ts'
import { lines } from './lines.ts'
import { interchanges, Queue, type Network, type Position } from './interchanges.ts'

export function portStation(city:Capital):Position {
  const p=portRail(city)
  if(!p)throw new Error('No port in this settlement')
  return [p.x-112*p.dx,p.y+1.35,p.z-112*p.dz]
}

export type Mode='express'|'metro'|'branch'|'regional'|'coach'|'workbus'
export type Service={to:number,mode:Mode,line:string,seconds:number,metres:number}
export type Stop={at:Position,ward:number,region:number,services:Service[],main:boolean}
export type Railway={stops:Stop[],board:Int32Array,walks:Network,minutes:Float64Array,change:Int32Array}
const grid=new WeakMap<Capital['wards'],Railway>()
const speeds:Record<Mode,number>={express:47,metro:27,branch:19,regional:51,coach:30,workbus:17}

export function* railwaySteps(city:Capital):Generator<void,Railway> {
  const saved=grid.get(city.wards)
  if(saved)return saved
  const walks=interchanges(city)
  const port=portStation(city)
  const stops:Stop[]=[{at:port,ward:-1,region:0,services:[],main:true}]
  const board=new Int32Array(city.wards.length).fill(-1)
  const districts: number[][]=[]
  for(const {ward,at} of walks.entrances.values()){
    const region=walks.region[ward]
    const k=stops.length
    stops.push({ward,at,region,services:[],main:false})
    board[ward]=k
    ;(districts[region]??=[]).push(k)
  }
  function span(i:number,j:number){
    const a=stops[i].at,b=stops[j].at
    return Math.hypot(a[0]-b[0],a[2]-b[2])
  }
  function join(i:number,j:number,line:string,mode:Mode,metres=span(i,j),extra=0){
    if(i===j||stops[i].services.some(s=>s.to===j))return
    const seconds=metres/speeds[mode]+(mode==='branch'?15:24)+extra
    stops[i].services.push({to:j,line,mode,seconds,metres})
    stops[j].services.push({to:i,line,mode,seconds,metres})
  }
  // Only a commissioned, staffed interchange can cross a green belt.
  // Link exactly the headhouses at the ends of each viaduct.
  const home=new Map<number,number>()
  for(const route of lines(city)){
    const {from,to,mode,length,profile,level}=route
    const elevator=profile[0]+profile[profile.length-1]-level[0]-level[1]
    const i=board[from],j=board[to]
    if(i<0||j<0)continue
    home.set(walks.region[from],i)
    join(i,j,'R'+walks.region[from],mode===2?'regional':mode===1?'coach':'workbus',
      length,Math.max(0,elevator)/8+38)
  }
  const role=city.gate?.[6]??0
  const main: number[]=[]
  const core=districts[0]??[]
  const spine=new Set<number>()
  // Run one high-capacity line from the gantry to the nearest stations
  // on its outward bearing. All city services change at real headhouses.
  const c=city.gate?.[4]??1,s=city.gate?.[5]??0
  // The photographed P1 shuttle runs between the port island and a
  // second island directly below A1. Pass through that transfer before
  // the protected onward reservation bends towards the first city stop.
  const head=portRail(city)!
  const portal=stops.length
  const at:Position=[head.x+(head.length-64)*head.dx,head.y+1.35,head.z+(head.length-64)*head.dz]
  stops.push({at,ward:-2,region:0,services:[],main:true})
  join(0,portal,'P1','express')
  let last=portal
  for(const reach of [1550,3650,5900,8200]){
    let best=Infinity,choice=-1
    for(const i of core){
      if(spine.has(i))continue
      const [x,,z]=stops[i].at
      const dx=x-port[0],dz=z-port[2]
      const along=dx*c-dz*s,side=dx*s+dz*c
      if(along<reach-1160||along>reach+1160||Math.abs(side)>2970)continue
      const price=Math.hypot(along-reach,side*1.54)
      if(price<best){best=price;choice=i}
    }
    if(choice<0)continue
    join(last,choice,'P1','express')
    main.push(choice);spine.add(choice)
    last=choice
  }
  if(!main.length&&core.length){
    const closest=core.reduce((i,j)=>span(0,i)<=span(0,j)?i:j)
    join(portal,closest,'P1','express')
    main.push(closest);spine.add(closest)
  }
  yield
  if(main.length){
    main.unshift(portal)
    const centre=stops[main[0]].at
    const bearing=role===2?-.149:role===1?.653:.327
    const count=role===2?7:role===1?8:9
    const arms:number[][]=[]
    for(let k=0;k<count;k++){
      const angle=bearing+2*Math.PI*k/count
      const cos=Math.cos(angle),sin=Math.sin(angle)
      const ray:number[]=[]
      for(const i of core){
        if(spine.has(i))continue
        const [x,,z]=stops[i].at
        const dx=x-centre[0],dz=z-centre[2],a=dx*cos+dz*sin,b=Math.abs(dx*sin-dz*cos)
        if(a<630||b>Math.min(a*Math.tan(Math.PI/count),1730))continue
        const j=Math.max(1,Math.round(a/1650))
        const prior=ray[j]
        const score=(u:Position)=>Math.hypot(u[0]-centre[0]-j*1650*cos,u[2]-centre[2]-j*1650*sin)
        if(!prior||score(stops[i].at)<score(stops[prior].at))ray[j]=i
      }
      const branch=ray.filter(Boolean)
      if(!branch.length)continue
      let previous=main.reduce((i,j)=>span(i,branch[0])<span(j,branch[0])?i:j)
      for(const i of branch){
        join(previous,i,'M'+(k+1),'metro')
        previous=i;spine.add(i)
      }
      arms.push(branch)
      yield
    }
    // Crosstown service avoids sending two neighbours back to arrivals.
    for(const [j,radius] of [5300,10900].entries()){
      const loop=arms.map(ray=>ray.reduce((i,k)=>Math.abs(span(main[0],i)-radius)<
        Math.abs(span(main[0],k)-radius)?i:k)).filter(i=>Math.abs(span(main[0],i)-radius)<2200)
      for(let k=0;k<loop.length;k++)join(loop[k],loop[(k+1)%loop.length],'C'+(j+1),'metro')
    }
    for(const i of spine)stops[i].main=true
  }
  // Smaller subway branches are planned under their own settlement.
  // Grow back towards a connected line. Nearest-first keeps a branch
  // from passing over a real local stop to reach a more distant one.
  for(const [region,indices] of districts.entries()){
    if(!indices?.length)continue
    const starts=region?[home.get(region)!]:Array.from(spine)
    if(!starts.length||!starts[0])continue
    const heap=new Queue()
    const price=new Map<number,number>(),owner=new Map<number,number>()
    const linked=new Set(starts)
    const size=1400,bins=new Map<string,number[]>()
    const bin=(i:number)=>[Math.floor(stops[i].at[0]/size),Math.floor(stops[i].at[2]/size)]
    for(const i of indices){
      const tag=bin(i).join()
      if(!bins.has(tag))bins.set(tag,[])
      bins.get(tag)!.push(i)
    }
    const relax=(i:number,j:number)=>{
      if(linked.has(j))return
      const d=span(i,j)
      if(d>=(price.get(j)??Infinity))return
      price.set(j,d);owner.set(j,i);heap.add(d,j)
    }
    function grow(i:number){
      const [u,v]=bin(i)
      for(let x=u-1;x<=u+1;x++)for(let z=v-1;z<=v+1;z++)
        for(const j of bins.get(x+','+z)??[])relax(i,j)
    }
    for(const i of starts)grow(i)
    let serial=0
    const route=new Map<number,string>()
    while(linked.size<indices.length){
      if(!heap.list.length){
        // An isolated shelf can still require a bored connection under
        // a fault where no street could be seated.
        for(const i of indices)if(!linked.has(i))for(const j of linked)relax(j,i)
      }
      const [d,j]=heap.pop()
      if(linked.has(j)||d!==price.get(j))continue
      const i=owner.get(j)!
      const name=route.get(i)??'L'+region+'-'+(++serial)
      join(i,j,name,'branch')
      route.set(j,name)
      route.delete(i)
      linked.add(j)
      grow(j)
      if(linked.size%128===0)yield
    }
  }
  const minutes=new Float64Array(stops.length).fill(Infinity)
  const change=new Int32Array(stops.length).fill(-1)
  const heap=new Queue()
  heap.add(0,0);minutes[0]=0
  while(heap.list.length){
    const [time,i]=heap.pop()
    if(minutes[i]!==time)continue
    const next=stops[i].services.find(s=>s.to===change[i])
    for(const r of stops[i].services){
      const wait=next&&next.line!==r.line?65:0
      const arrival=time+(r.seconds+wait)/60
      if(arrival>=minutes[r.to])continue
      minutes[r.to]=arrival;change[r.to]=i
      heap.add(arrival,r.to)
    }
  }
  const plan={stops,board,walks,minutes,change}
  grid.set(city.wards,plan)
  return plan
}

export function railway(city:Capital) {
  const saved=grid.get(city.wards)
  if(saved)return saved
  const study=railwaySteps(city)
  for(;;){const entry=study.next();if(entry.done)return entry.value}
}
