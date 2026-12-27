// Node 24. Read the compact city, with no game engine or terrain query.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Compare the four separating axes of real terraces, including any
// public land retained inside the new street grid. The core can have
// its own stacked footprints, so inspect only pairs involving a lease.
function verifyBlocks(wards,outer) {
  const grid=new Map()
  let matches=0,minimum=Infinity
  for(const [i,w] of wards.entries()){
    const [x,z,u,v,,,c,s]=w
    const hx=Math.abs(u*c)+Math.abs(v*s)+4,hz=Math.abs(u*s)+Math.abs(v*c)+4
    const seen=new Set()
    for(let a=Math.floor((x-hx)/512);a<=Math.floor((x+hx)/512);a++)
    for(let b=Math.floor((z-hz)/512);b<=Math.floor((z+hz)/512);b++){
      const id=a*4096+b
      if(!grid.has(id))grid.set(id,[])
      const list=grid.get(id)
      for(const j of list){
        if(seen.has(j)||!outer(w)&&!outer(wards[j]))continue
        seen.add(j)
        const [e,f,m,n,,,p,q]=wards[j]
        const dx=x-e,dz=z-f,dot=Math.abs(c*p+s*q),cross=Math.abs(c*q-s*p)
        const gap=Math.max(
          Math.abs(dx*c-dz*s)-u-m*dot-n*cross,Math.abs(dx*s+dz*c)-v-m*cross-n*dot,
          Math.abs(dx*p-dz*q)-m-u*dot-v*cross,Math.abs(dx*q+dz*p)-n-u*cross-v*dot)
        assert(gap>=-.001,'overlap '+i+' '+j+' by '+(-gap).toFixed(3)+' m')
        minimum=Math.min(minimum,gap)
        matches++
      }
      list.push(i)
    }
  }
  return {matches,minSeparatingAxisM:+minimum.toFixed(3)}
}
function survey(path){
  const payload=JSON.parse(readFileSync(path,'utf8'))
  const c=payload.site?.capital??payload.capital
  const {wards,walks,motorways=[],houses,frontage=[]}=c
  const key=(x,z)=>Math.round(x*20)+','+Math.round(z*20)
  const ends=new Map(),occupied=new Set(),patches=new Set()
  const bins=Array.from({length:14},()=>[0,0]),radii=[]
  const area=w=>4*w[2]*w[3]/1e6
  const outer=w=>w[8]>=houses.length
  const graph=wards.map((_,i)=>i),sizes=wards.map(()=>1)
  function root(i){
    while(graph[i]!==i){graph[i]=graph[graph[i]];i=graph[i]}
    return i
  }
  function link(a,b){
    let x=root(a),z=root(b)
    if(x===z)return
    if(sizes[x]<sizes[z])[x,z]=[z,x]
    sizes[x]+=sizes[z]
    graph[z]=x
  }
  let streets=0,inner=0,total=0,duplicates=0,ground=Infinity,lease=0,high=0
  for(const [i,w] of wards.entries()){
    const [x,z,u,v,y,d,c,s,start,n]=w
    const r=Math.hypot(x,z)*.001
    assert(w.every(Number.isFinite)&&u>0&&v>0&&n>=0&&d>0)
    const a=area(w)
    total+=a
    radii.push([r,a])
    const bin=bins[Math.min(bins.length-1,Math.floor(r/5))]
    bin[0]++;bin[1]+=a
    patches.add(Math.floor(x/1000)+','+Math.floor(z/1000))
    for(const k of [-1,1]){
      ends.set(key(x+k*u*c,z-k*u*s),i)
      ends.set(key(x+k*v*s,z+k*v*c),i)
    }
    if(!outer(w)){inner+=a;continue}
    const place=key(x,z)
    if(occupied.has(place))duplicates++
    occupied.add(place)
    streets++
    ground=Math.min(d,ground)
    if(y>900)high++
    assert.equal(start,houses.length+lease,'unleased frontage')
    lease+=n
  }
  assert.equal(lease,frontage.length)
  assert.equal(duplicates,0)
  const modes=Array(5).fill(0)
  let unknown=0,km=0,step=0
  for(const [x,y,z,u,h,v,,kind] of walks){
    const a=ends.get(key(x,z)),b=ends.get(key(u,v))
    if(a!==undefined&&b!==undefined){
      if(outer(wards[a])||outer(wards[b]))step=Math.max(step,Math.abs(y-wards[a][4]),Math.abs(h-wards[b][4]))
      link(a,b)
    }
    else unknown++
    modes[kind]++
  }
  const innerRoots=new Set()
  for(const [i,w] of wards.entries())if(!outer(w))innerRoots.add(root(i))
  for (const [line,first,count,station,purpose,mode] of c.districts??[]){
    const r=root(station)
    assert(station>=first&&station<first+count)
    let km2=0,inhabited=0
    for(let i=first;i<first+count;i++){assert.equal(r,root(i));km2+=area(wards[i]);inhabited+=wards[i][9]}
    innerRoots.add(r)
    console.log('district',line, 'purpose',purpose,'mode',mode,'km2',+km2.toFixed(2),'streets',count,'buildings',inhabited,'stop',station,wards[station].slice(0,5).map(Math.round).join())
  }
  let alone=0,tiny=0,connected=0,isolatedHigh=0,largest=0
  for(const [i,w] of wards.entries())if(outer(w)){
    const r=root(i),n=sizes[r]
    if(n===1){alone++;if(w[4]>900)isolatedHigh++}
    if(n<6)tiny++
    if(innerRoots.has(r))connected++
    largest=Math.max(largest,n)
  }
  radii.sort((a,b)=>a[0]-b[0])
  const fixed=x=>Math.round(x*100)/100
  function percentile(p){let acc=0;for(const [r,a] of radii){acc+=a;if(acc>=p*total)return fixed(r)}}
  const bands=[0,0,0,0,0]
  for(const road of motorways){
    const [x,,z]=road[0]
    for(let i=1;i<road.length;i++)km+=Math.hypot(road[i][0]-road[i-1][0],road[i][2]-road[i-1][2])/1e3
    const r=Math.hypot(x,z)
    bands[r<10000?0:r<14000?1:r<18000?2:r<22000?3:4]++
  }
  console.log(JSON.stringify({path,wards:wards.length,streets,frontage:lease,areaKm2:fixed(total),
    innerKm2:fixed(inner),outerKm2:fixed(total-inner),occupiedKmCells:patches.size,
    radialKm:[percentile(.5),percentile(.9),percentile(.99),fixed(radii.at(-1)[0])],
    roadCount:motorways.length,roadKm:fixed(km),bands,walks:modes,unknown,
    connected,servedPercent:fixed(100*connected/streets),largest,alone,tiny,isolatedHigh,high,ground,
    radialArea5km:bins.map(b=>Math.round(b[1]))}))
  // Baseline and old worker charts lack the new terrain contour field.
  if(c.contours){
    assert.equal(c.contours.length,83*83)
    assert(c.contours.every(Number.isInteger))
    assert.equal(unknown,0)
    assert.equal(connected,streets)
    assert.equal(alone,0)
    assert(step<.001,'walk endpoint height error '+step)
    console.log('street fit',JSON.stringify({step, ...verifyBlocks(wards,outer)}))
  }
}
for(const path of process.argv.length>2?process.argv.slice(2):['atlas.json'])survey(path)
