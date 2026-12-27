// Node 24. Only the quarry shell below the gates, its docks and the
// natural ground roots. Supply one or more saved terrain directories.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
import {contact,islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {buttresses}=await library('harbours/escarpmentPlan.ts')
const {escarpment}=await library('harbours/escarpment.ts')
const {quarry}=await library('harbours/quarry.ts')
const {lanes,slab}=await library('summits/glacierPlan.ts')
const {frost,arcticBounds}=await library('../port/arcticPlan.ts')
const {additionalBounds}=await library('../port/arcticLinks.ts')
const plans=process.argv.slice(2).map(directory=>[directory,JSON.parse(readFileSync(directory+'/snowport.json'))])
assert.ok(plans.length,'Pass legacy or surveys regional')
const w=new Works(), d=commandYard(w,'ice',0),g=w.g, parts=[]
const shoes=new Works(),concrete=commandYard(shoes,'ice',0),supports=[]
function record(name,start,end){
  const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v)
  for(let i=3*start;i<3*end;i++){
    low[i%3]=Math.min(low[i%3],g.pos[i])
    high[i%3]=Math.max(high[i%3],g.pos[i])
  }
  parts.push({name,start,end,low,high})
}
quarry((name,solid,draw)=>{
  if(/^quarry abutment [12456]$/.test(name)){
    const p=shoes.g.pos,start=p.length
    draw(concrete)
    const points=[]
    for(let i=start;i<p.length;i+=3)points.push(p.slice(i,i+3))
    const [x,z,r,,low]=solid[0],high=Math.max(...points.map(a=>a[1]))
    supports.push({name,x,z,r,cap:points.filter(a=>a[1]===high),
      foot:points.filter(a=>a[1]===low).concat([[x,low,z]])})
    return
  }
  if(name!=='cut face'&&!/^slip [123]$/.test(name))return
  const start=g.pos.length/3
  draw(d)
  record(name,start,g.pos.length/3)
})
assert.equal(parts.length,4)
const anchors=new Set(parts)
const footings=[]
let strikes=0,solids=0,buried=0
escarpment((name,volumes,draw)=>{
  const {beds}=buttresses.find(row=>row.name===name)
  const lo=g.pos.length/3
  draw(d)
  const hi=g.pos.length/3
  const starts=beds.map(({rows:[[h,l,r,b,f]]})=>{
    for(let i=lo;i<hi;i++){
      if(g.pos[3*i]===(l+r)/2&&g.pos[3*i+1]===h&&g.pos[3*i+2]===(b+f)/2)return i
    }
    throw Error('Missing heel '+name)
  })
  // Split the book at each heel. A folded face at grade can pass from
  // its lower reservation into the next course of the same outcrop.
  const previous=parts.length
  let current
  for(const [x,z,u,v,y,top] of volumes){
    solids++
    if(y< -810){
      if(!current||current.at(-1)[4]>= -810){
        const i=parts.length-previous
        record(name+' '+beds[i].seed,starts[i],starts[i+1]??hi)
        parts.at(-1).courses=current=[]
      }
      buried++
      footings.push({name:parts.at(-1).name,x,z,y,top,current})
    }
    current.push([x,z,u,v,y,top])
    for(const lane of lanes)if(y<lane.head&&top>slab&&Math.abs(lane.x-x)<lane.u+u&&
      z+v>lane.stop&&z-v< -832)strikes++
  }
  assert.equal(parts.length-previous,beds.length)
})
islands(g,parts)
// The low bed of the quarry stops at a transverse step. Test every
// upper shoe corner against the actual bevelled underside triangles.
const underside=parts.find(p=>p.name==='cut face').tris.filter(t=>t.n[1]>0&&
  t.high[1]-t.low[1]<1e-5)
function meets([x,y,z],tri){
  const depth=y-tri.a[1]
  if(depth<.1||depth>4)return false
  return [[tri.a,tri.b],[tri.b,tri.c],[tri.c,tri.a]].every(([a,b])=>
    (b[2]-a[2])*(x-a[0])-(b[0]-a[0])*(z-a[2])>=-1e-5)
}
let clearance=Infinity,caps=0
assert.equal(supports.length,5)
for(const [i,a] of supports.entries()){
  for(const b of supports.slice(i+1))
    clearance=Math.min(clearance,Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))-a.r-b.r)
  assert.ok(a.cap.length>=4&&a.foot.length>=5,a.name+' missing cap')
  for(const p of a.cap){
    assert.ok(underside.some(t=>meets(p,t)),a.name+' exposed cap at '+p)
    caps++
  }
}
console.log({piers:supports.length,caps,clearance})
assert.ok(clearance>0)
function root(p){while(parts[p.root]!==p)p=parts[p.root];return p}
const terminals=new Set([...anchors].map(root))
const bodies=parts.filter(p=>!anchors.has(p))
const loose=bodies.filter(p=>!terminals.has(root(p))).map(p=>p.name)
console.log({bodies:bodies.length,solids,buried,strikes,loose})
let errors=loose.length+strikes
// The street cuts may expose short mineral shelves. The bulk profile
// must still sit directly over the real toe. Measure the convex envelope
// in 32 directions at the physical terrain intersection, independently
// from the rectangular collision volumes supplied to the worker.
const directions=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)])
function expand(bounds,x,z){
  for(let i=0;i<bounds.length;i++){
    const [u,v]=directions[i]
    bounds[i]=Math.max(bounds[i],x*u+z*v)
  }
}
const west=name=>name.startsWith('west spur ')||/^subglacial teeth 9[56]$/.test(name)
const ridge=name=>/^lee moraine |^eastern fault /.test(name)
for(const {name,beds} of buttresses)for(const bed of beds){
  if(!west(name+' '+bed.seed)&&!ridge(name+' '+bed.seed))continue
  for(let i=1;i<bed.rows.length;i++){
    const [y,l,r,b,f]=bed.rows[i],[h,L,R,B,F]=bed.rows[i-1]
    assert.ok(y>h&&l>=L&&r<=R&&b>=B&&f<=F,'unsupported rock course '+bed.seed+' '+i)
  }
}
// The express is part of Frost, independent of the local street plan.
// Test the real straight lines, eight curved envelopes and station court
// in the same coordinates as the active worker and signed collision book.
const rail=frost.railway
const track=arcticBounds.filter(([x,z,u,v,h])=>h===80&&x<=0&&z>=0)
const court=additionalBounds.filter(([x,z,u,v])=>x+u< -900&&z+v>=rail.z)
assert.equal(track.length,10)
assert.equal(court.length,1)
const banks=bodies.filter(p=>west(p.name))
const slip=parts.find(p=>p.name==='slip 1')
for(const id of [95,96]){
  const bank=banks.find(p=>p.name==='subglacial teeth '+id)
  assert.ok(bank.tris.some(t=>t.high[1]>=slip.low[1]&&slip.tris.some(v=>contact(t,v))),
    'No direct contact between slip 1 and bank '+id)
}
function express(key,[a,b,,depth,c,s],mass){
  const local=(x,z)=>[(x-a)*c-(z-b)*s,(x-a)*s+(z-b)*c]
  function gap(x,z,u,v){
    let clear=Infinity
    for(const p of banks)for(const [i,j,w,h] of p.courses){
      clear=Math.min(clear,Math.max(Math.abs(i-x)-u-w,Math.abs(j-z)-v-h))
    }
    return clear
  }
  function sweep([x,z,u,v,h]){
    const row=[...local(x,z),Math.abs(c)*u+Math.abs(s)*v,Math.abs(c)*v+Math.abs(s)*u,-depth,h-depth]
    assert.ok(mass.some(m=>m.every((value,i)=>Math.abs(value-row[i])<.007)),key+' missing express '+row)
    return gap(...row)
  }
  const clearance=Math.min(...track.map(sweep)),platform=sweep(court[0])
  let bend=Infinity
  for(let i=0;i<=256;i++){
    const theta=i*Math.PI/512
    const [x,z]=local(-rail.x+rail.r*(1-Math.cos(theta)),rail.z-rail.r*(1-Math.sin(theta)))
    bend=Math.min(bend,gap(x,z,12,12))
  }
  console.log(key,'Frost rail',{clearance,platform,bend})
  assert.ok(clearance>=10&&platform>=20&&bend>=10,key+' rail clearances')
}
// Extend only through consecutive courses under this exact x/z. An
// adjacent outcrop, a break in the stack or an overhang cannot qualify.
function through(courses,x,z,heel){
  let ceiling=heel
  for(const [a,b,u,v,lo,hi] of courses)
    if(Math.abs(a-x)<=u+1e-5&&Math.abs(b-z)<=v+1e-5&&lo<=ceiling+1e-5)
      ceiling=Math.max(ceiling,hi)
  return ceiling
}
for(const [key,{profile,gate,mass}] of plans){
  express(key,gate,mass)
  const floor=(x,z)=>profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
  // Continuous terrain between the supplied 24 m survey samples.
  function terrain(x,z){
    const u=(x+3960)/24,v=(z+4200)/24,i=Math.floor(u),j=Math.floor(v)
    const row=k=>profile[k][i]*(1-u+i)+profile[k][i+1]*(u-i)
    return row(j)*(1-v+j)+row(j+1)*(v-j)
  }
  const distance=([x,y,z])=>y-terrain(x,z)
  const footingDepth=Math.min(...supports.flatMap(s=>s.foot.map(p=>-distance(p))))
  assert.ok(footingDepth>0,key+' exposed pier toe '+footingDepth)
  let embed=Infinity, level=Infinity, crown=Infinity, samples=0,headroom=Infinity
  let joins=0,crossings=0,minWidth=Infinity
  let shelves=0,tagged=0,reach=0,largest=0,ridgeReach=0
  for(const {name,x,z,y,top,current} of footings){
    const grade=floor(x,z),ceiling=through(current,x,z,y)
    headroom=Math.min(headroom,ceiling-grade)
    if(top<grade)joins++
    if(!(grade>=y&&grade<=ceiling)){
      console.log(key,'unseated',name,{x,z,y,top,grade,ceiling})
      errors++
    }
  }
  for(const body of bodies){
    let bite=Infinity,high=-Infinity
    const toe=directions.map(()=>-Infinity),outline=toe.slice()
    for(let i=body.start;i<body.end;i++){
      const x=g.pos[3*i],y=g.pos[3*i+1],z=g.pos[3*i+2],grade=floor(x,z)
      high=Math.max(high,y-grade)
      if(y>terrain(x,z)){
        expand(outline,x,z)
        if(west(body.name)&&Math.abs(g.uv[2*i+1]+72.125)<.01) {
          assert.equal(g.finish[2*i+1],74)
          assert.equal(g.uv[2*i],-1.125)
          tagged++
          if(g.norm[3*i+1]>.58)shelves++
        }
      }
      // Include each inclined toe and the common centre at the datum.
      if(y>body.low[1]+13.01)continue
      level=Math.min(level,grade)
      bite=Math.min(bite,grade-y)
      samples++
    }
    // AABB contact alone cannot prove a footing. Bisect each crossing
    // triangle edge on the actual shell, including sharp changes in
    // terrain. Require a measurable section in both horizontal axes.
    let l=Infinity,r=-Infinity,b=Infinity,f=-Infinity
    for(const tri of body.tris){
      for(const [a,c] of [[tri.a,tri.b],[tri.b,tri.c],[tri.c,tri.a]]){
        if(distance(a)>0||distance(c)<=0)continue
        let lo=a,hi=c
        for(let k=0;k<22;k++){
          const mid=lo.map((q,j)=>(q+hi[j])/2)
          if(distance(mid)<=0)lo=mid
          else hi=mid
        }
        const [x,y,z]=lo
        expand(toe,x,z)
        assert.ok(Math.abs(distance(lo))<.002,body.name+' crossing')
        assert.ok(body.courses.some(([a,b,u,v,h,t])=>Math.abs(x-a)<=u+1e-5&&
          Math.abs(z-b)<=v+1e-5&&y>=h-1e-5&&y<=t+1e-5),body.name+' outside book')
        l=Math.min(x,l);r=Math.max(x,r);b=Math.min(z,b);f=Math.max(z,f)
        crossings++
      }
    }
    const width=Math.min(r-l,f-b)
    const extension=Math.max(0,...outline.map((v,i)=>v-toe[i]))
    if(west(body.name)||ridge(body.name)) {
      if(ridge(body.name))ridgeReach=Math.max(ridgeReach,extension)
      else{
        reach=Math.max(reach,extension)
        largest=Math.max(largest,width)
      }
      console.log(key,body.name,'grade width',+(r-l).toFixed(2),+(f-b).toFixed(2),'ledge',+extension.toFixed(2))
      if(extension>18)errors++
    } else if(extension>18)console.log(key,body.name,'under slip',+extension.toFixed(2))
    minWidth=Math.min(width,minWidth)
    embed=Math.min(embed,bite)
    crown=Math.min(crown,high)
    if(!(bite>3&&high>20&&width>3)){
      console.log(key,body.name,{bite,high,width})
      errors++
    }
  }
  if(!shelves||!tagged||largest<300)errors++
  console.log(key,{tagged,shelves,reach,ridgeReach,largest,samples,minimumTerrain:level,minimumEmbedment:embed,minimumOutcrop:crown,
    headroom,joins,crossings,minWidth,footingDepth})
}
assert.equal(errors,0)
