import type { Mode, Stop } from './metro'
import { Queue } from './interchanges.ts'

type Join=(i:number,j:number,line:string,mode:Mode)=>void

/** Route the reserved, below-grade network. Every stop is an actual
 * entrance. Only the commissioned regional routes cross a green belt.
 * Cost is in equivalent tunnel metres, with a dwell and turn allowance. */
export function* feeders(stops:Stop[],districts:number[][],spine:Set<number>,
  home:Map<number,number>,join:Join) {
  const span=(i:number,j:number)=>{
    const a=stops[i].at,b=stops[j].at
    return Math.hypot(a[0]-b[0],a[2]-b[2])
  }
  const turn=(a:number,b:number,c:number)=>{
    const p=stops[a].at,q=stops[b].at,r=stops[c].at
    const ax=q[0]-p[0],az=q[2]-p[2],dx=r[0]-q[0],dz=r[2]-q[2]
    return 1-(ax*dx+az*dz)/Math.max(1,Math.hypot(ax,az)*Math.hypot(dx,dz))
  }
  // An inbound intercity service needs a direct interchange. At most
  // one new semi-fast alignment per junction, shared with later routes.
  // Pick the real intermediate halls close to its chord. This prevents
  // a connection arriving in the suburbs from becoming a local crawl.
  const roots=new Set(spine)
  const price=new Float64Array(stops.length).fill(Infinity)
  const parent=new Int32Array(stops.length).fill(-1)
  const children:number[][]=stops.map(()=>[])
  const linked=new Uint8Array(stops.length)
  const weight=new Float64Array(stops.length)
  const branch=new Array<string>(stops.length)
  let spur=0
  for(const [region,indices] of districts.entries()){
    if(!indices?.length)continue
    const start=home.get(region)
    if(region&&start===undefined)continue
    const starts=region?new Set([start!]):roots
    if(!starts.size)continue
    const nearest=(i:number)=>{
      let best=Infinity,id=-1
      for(const j of starts){
        const d=span(i,j)+Math.max(0,stops[j].services.length-3)*395
        if(d<best){best=d;id=j}
      }
      return id
    }
    const incoming=indices.filter(i=>!starts.has(i)&&stops[i].services.some(s=>s.line[0]==='R'))
      .map(i=>({i,d:span(i,nearest(i))})).sort((a,b)=>b.d-a.d)
    for(const {i} of incoming){
      if(starts.has(i))continue
      const j=nearest(i),d=span(i,j),name='S'+(++spur)
      const a=stops[i].at,b=stops[j].at,n=Math.max(1,Math.round(d/1740))
      let last=i
      stops[i].main=true
      starts.add(i)
      for(let k=1;k<n;k++){
        const x=a[0]+(b[0]-a[0])*k/n,z=a[2]+(b[2]-a[2])*k/n
        let pick=-1,best=610
        for(const l of indices){
          if(starts.has(l))continue
          const p=stops[l].at,v=Math.hypot(x-p[0],z-p[2])
          if(v<best){best=v;pick=l}
        }
        if(pick===-1)continue
        join(last,pick,name,'metro')
        starts.add(pick)
        stops[pick].main=true
        last=pick
      }
      join(last,j,name,'metro')
      yield
    }
    // Minimise the whole trip to rapid service. A cheapest-next-edge
    // tree instead of a shortest path tree can wind around a district
    // and consume dozens of stops before a single interchange.
    const pitch=1180, bins=new Map<string,number[]>()
    const cell=(i:number)=>[Math.floor(stops[i].at[0]/pitch),Math.floor(stops[i].at[2]/pitch)]
    for(const i of indices){
      const key=cell(i).join()
      const row=bins.get(key)
      if(row)row.push(i)
      else bins.set(key,[i])
    }
    const heap=new Queue(),order:number[]=[]
    const full=(i:number)=>children[i].length>=(starts.has(i)?3:2)
    function relax(i:number,j:number,isolated=false){
      if(i===j||linked[j]||!linked[i]||full(i))return
      const d=span(i,j)
      if(!isolated&&d>pitch)return
      const kink=parent[i]<0?0:turn(parent[i],i,j)
      const cost=price[i]+d+230+285*kink+Math.max(0,d-805)*.95
      if(cost>=price[j])return
      price[j]=cost
      parent[j]=i
      heap.add(cost,j)
    }
    function neighbours(i:number,back=false){
      const [u,v]=cell(i)
      for(let x=u-1;x<=u+1;x++)for(let z=v-1;z<=v+1;z++)
        for(const j of bins.get(x+','+z)??[])
          if(back)relax(j,i)
          else relax(i,j)
    }
    for(const i of starts){linked[i]=1;price[i]=0}
    for(const i of starts)neighbours(i)
    while(order.length+starts.size<indices.length){
      if(!heap.list.length){
        // Bridge an isolated shelf once. The next flood can then
        // spread at the ordinary local spacing on that shelf.
        let cost=Infinity,a=-1,b=-1
        for(const j of indices)if(!linked[j])for(const i of indices)if(linked[i]&&!full(i)){
          const d=span(i,j)+price[i]*.1
          if(d<cost){cost=d;a=i;b=j}
        }
        if(b===-1)throw Error('Unattached metro district '+region)
        relax(a,b,true)
      }
      const [d,j]=heap.pop()
      if(linked[j]||price[j]!==d)continue
      const i=parent[j]
      if(full(i)){
        price[j]=Infinity
        neighbours(j,true)
        continue
      }
      children[i].push(j)
      linked[j]=1
      order.push(j)
      neighbours(j)
      if(order.length%128===0)yield
    }
    // Continue the straight, busy leg as the same train. Protect a
    // two-ended line at a fork. No single vehicle serves both branches.
    let serial=0
    for(let k=order.length-1;k>=0;k--){
      const j=order[k]
      weight[j]+=1
      weight[parent[j]]+=weight[j]
    }
    for(const j of order){
      const i=parent[j],name=branch[j]??'L'+region+'-'+(++serial)
      join(i,j,name,'branch')
      let thru=-1,best=0
      for(const u of children[j]){
        const bend=turn(i,j,u),d=weight[u]/(1+bend*2)
        if(d>best&&bend<1.36){best=d;thru=u}
      }
      if(thru!==-1)branch[thru]=name
    }
    yield
  }
}
