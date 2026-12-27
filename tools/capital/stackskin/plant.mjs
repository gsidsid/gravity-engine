// Remote Node 24. Only the named roof and street parts, no world or scene.
// From repository root: node .local/citykit/stackskin/plant.mjs [--street] [52 58 ...]
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { deepStrictEqual } from 'node:assert'
const { address, block, face } = await library('../urban/stacks/frame.ts')
const { roof } = await library('../urban/stacks/roof.ts')
const { reservation } = await library('../urban/stacks/rooftop.ts')
const { roofPlan } = await library('../urban/roofs.ts')
const { socket } = await library('products/survey.ts')
const { cityRelay } = await library('stackskin/relay.ts')
const { aprons, auxiliary } = await library('stackskin/works.ts')
const { buildingWorks } = await library('fabric/surfaces.ts')
const { Y } = await library('../vessel/geometry.ts')
const { tile } = await library('../port/kit.ts')
const streets = process.argv.includes('--street')
const street = streets ? await library('stackskin/arcade.ts') : null
const elevation = streets ? (await library('../urban/stacks/elevation.ts')).elevation : null
const gridFor = streets ? (await library('../urban/promenade/openings.ts')).stackBays : null
const args = process.argv.slice(2).filter(a=>a!=='--street').map(Number)
const families = args.length ? args : Array.from({length:16},(_,i)=>52+i)
const climates = ['alpine','ice','badlands']
const names = ['distant','street','close']
const record = Array.from({length:3},()=>({crown:[],terrace:[],arcade:[]}))
const anchors = [58,61,63,65,66,67]
const mark = x=>+x.toFixed(5)
const label = p=>p.method+' '+p.low.map((v,i)=>mark((v+p.high[i])/2)).join(',')
let signs=0, plots=0, openings=0, bad=0, padClear=Infinity, walk=Infinity
function report(tag,...issues){
  if(++bad<=150)console.log(tag,...issues)
  process.exitCode=1
}
function clip(poly,axis,h,sign){
  const result=[]
  if(poly.length){
    let a=poly.at(-1),u=(a[axis]-h)*sign
    for(const p of poly) {
      const v=(p[axis]-h)*sign
      if((v>=0)!==(u>=0))result.push(a.map((x,k)=>x+(p[k]-x)*(u/(u-v))))
      if(v>=0)result.push(p)
      a=p;u=v
    }
  }
  return result
}
function area(q,x,z,r){
  for(const [k,m] of [[0,x],[2,z]]) q=clip(clip(q,k,m-r,1),k,m+r,-1)
  if(q.length<3)return 0
  let a=0
  for(let i=1;i+1<q.length;i++)
    a+=Math.abs((q[i][0]-q[0][0])*(q[i+1][2]-q[0][2])-(q[i][2]-q[0][2])*(q[i+1][0]-q[0][0]))/2
  return a
}
function measure(s,b,tag,parts,mode){
  const t=s.g.g,{pos:p,norm:n,idx}=t
  const f=52+s.index
  const hits=skins(t,parts), joints=islands(t,parts)
  if(hits.length || joints.length)report(tag,'overlap',hits.length,...hits.slice(0,2),'loose',joints.length,...joints.slice(0,3).map(group=>label(group[0])))
  let outside=0,top=-Infinity,winding=0,wrong=0
  const pads=roofPlan(f)
  const piers=mode==='terrace'?aprons[s.plan.name]:undefined
  const edge=b.at(b.head,.63)
  const [l,r,j,k]=[b.m[3],b.m[4],b.m[5],b.m[6]]
  const safe=mode==='terrace' ? 1 : parts.findLastIndex(o=>o.method==='face'&&o.high[1]===b.head&&o.low[1]===b.head)+1
  const identity=mode==='crown'&&anchors.includes(f)?socket([0,0,s.u,s.v,0,s.height,1,0,f],s.theme):null
  const areaUnder=[0,0]
  const points=i=>[p[i*3],p[i*3+1],p[i*3+2]]
  for (const [ip,a] of parts.entries()) {
    top=Math.max(top,a.high[1])
    outside=Math.max(outside,l-a.low[0],a.high[0]-r,j-a.low[2],a.high[2]-k,a.high[1]-s.height)
    if(ip < safe) continue
    for (const [x,z,y,u,v,turn] of pads) {
      if(y>=a.high[1]-.00001)continue
      const dist=Math.max(a.low[0]-x,x-a.high[0])-(turn%2?v:u)
      const near=Math.max(a.low[2]-z,z-a.high[2])-(turn%2?u:v)
      const clear=Math.max(dist,near)
      padClear=Math.min(clear,padClear)
      if(clear < .099)report(tag,'pad',clear,label(a))
    }
    if (piers) {
      const [y,,x,z,w,d,h]=piers
      const margin=Math.min(a.low[0]-(x-w/2),x+w/2-a.high[0],a.low[2]-(z-d/2),z+d/2-a.high[2])
      walk=Math.min(walk,margin)
      if (a.high[1]>y+h+.0001||margin<-.0001||a.low[1]<y-.09)report(tag,'apron',label(a),margin,a.low,a.high)
      for(let vi=a.start;vi<a.end;vi++){
        for(let i=0;i<edge.length;i++){
          const [A,,B]=edge[i],[C,,D]=edge[(i+1)%edge.length]
          if((C-A)*(p[vi*3+2]-B)-(D-B)*(p[vi*3]-A)>.0001)outside++
        }
      }
    }
  }
  for(let i=0;i<idx.length;i+=3){
    const a=points(idx[i]),b=points(idx[i+1]),c=points(idx[i+2]),first=idx[i]*3
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    const length=Math.hypot(nx,ny,nz)
    if(!(length>1e-10 && (nx*n[first]+ny*n[first+1]+nz*n[first+2])/length<-.00001))winding++
    if(piers){
      const dy=Math.abs(ny)/length
      if(Math.min(Math.abs(dy),Math.abs(dy-Math.SQRT1_2),Math.abs(dy-1))>1e-5)wrong++
      if(Math.min(Math.abs(nx),Math.abs(nz),Math.abs(Math.abs(nx)-Math.abs(nz)))>length*1e-5)wrong++
    }
    if(identity&&ny<0&&[a,b,c].every(v=>Math.abs(v[1]-s.height)<1e-6))
      for(const j of [0,1])areaUnder[j]+=area([a,b,c],identity[j],identity[2],.43)
  }
  const expected=piers ? piers[0]+piers[6] : s.height
  if (winding || wrong || outside>.0002 || Math.abs(top-expected)>.0002)report(tag,{winding,wrong,outside,top,expected})
  if(identity){
    signs+=2
    if(areaUnder.some(v=>Math.abs(v-.86*.86)>1e-5))report(tag,'solid contact, m2',areaUnder)
  }
  for(const f of s.g.faces)if([tile.glazing,tile.windows,tile.offices].includes(f.id)){
    openings++
    if(Math.abs(f.p[0][0]-f.p[3][0])+Math.abs(f.p[0][2]-f.p[3][2])>.0001)report(tag,'slanted pane',f.p)
  }
  record[s.lod][mode].push(idx.length/3-(piers?edge.length-2:0))
}
function intersects(A,B){
  return ![0,1,2].some(i=>A.high[i]<=B.low[i]||A.low[i]>=B.high[i])
}
let gate=Infinity,streetGlass=0,streetLength=0
const measured={homes:[0,0,0,0],mill:[0,0,0,0]}
// Draw a single real front on the tallest residential and mill run of
// each site. Count balcony ribbons separately from the wall openings.
function sampleFront({s,w},kind,tag) {
  const m=s.masses.filter(q=>q[0]===kind).sort((a,b)=>b[2]-b[1]-a[2]+a[1])[0]
  if(!m)return
  const b=block(s,m), foot=b.ring(b.lo), high=b.ring(b.head)
  for (let i=0;i<foot.length;i++){
    const j=(i+1)%foot.length
    const f=face(b,foot[i],foot[j],high[i],high[j])
    if(!f.front||f.shoulder||f.span<4.38)continue
    elevation(f)
    const total=measured[kind]
    total[0]++
    total[1]+=f.span*(f.head-f.lo)
    for(const t of w.faces)if([tile.glazing,tile.windows,tile.offices,tile.ribbon].includes(t.id)){
      const [a,r,c,d]=t.p
      if(Math.abs(a[1]-r[1])+Math.abs(c[1]-d[1])+Math.abs(a[0]-d[0])+Math.abs(a[2]-d[2])>1e-5)report(tag,kind,'lean',t.p)
      const area=Math.hypot(a[0]-r[0],a[2]-r[2])*(a[1]-d[1])
      if(a[2]<=m[6]+.0001)total[2]+=area
      else total[3]++
    }
    const {pos:p,norm:n,idx}=w.g
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      const u=p[c]-p[a],v=p[c+1]-p[a+1],d=p[c+2]-p[a+2]
      if(!((y*d-z*v)*n[a]+(z*u-x*d)*n[a+1]+(x*v-y*u)*n[a+2] < -1e-10)){
        report(tag,kind,'winding',k/3,p.slice(a,a+3))
        break
      }
    }
    return
  }
}
function measureStreet({w,s,done},tag){
  const x=s.u-.398,z=s.v-.193
  const t=s.g.g, grid=gridFor(s.index,x,s.theme)
  const {span,bays,width,shutter}=grid
  const soffit=5.383, hood=soffit+(s.ice?1.771:1.384), curb=s.base-(s.copper?1.73:1.245)
  const window=s.v-(s.copper?2.97:1.885)
  const routes=[]
  if(!s.lod)street.arcadeFront(s,grid,z,soffit,hood,curb)
  else {
    // The three existing faces at the soffit and beam tie wall and pier.
    const q=(y,back)=>[[-x,y,back],[x,y,back],[x,y,z],[-x,y,z]]
    t.face(q(soffit,s.v-4.337),s.eaves,[0,-1,0])
    t.face([[-x,hood,z],[x,hood,z],[x,soffit,z],[-x,soffit,z]],s.p.frame,[0,0,1])
    t.face(q(hood,window),s.deck,Y)
    street.mezzanine(s,grid,window,hood,curb)
    for(const sign of [-1,1]){
      street.arcade(s,sign*span,true,soffit)
      for(let i=0;i<bays;i++){
        street.arcade(s,sign*(i===bays-1?x-1.467:span+width*(i+1)),false,soffit)
        if(shutter(sign,i))routes.push([sign*(span+(i+.5)*width),Math.min(3.38,width*.5-1.048)])
      }
    }
  }
  const parts=done(), hits=skins(t,parts), loose=islands(t,parts)
  if(hits.length||loose.length)report(tag,'street',hits.slice(0,2),loose.slice(0,3).map(a=>label(a[0])))
  for(const a of parts){
    if(a.low[0]<-s.u||a.high[0]>s.u||a.high[2]>s.v||a.low[1]<-.00001||a.high[1]>s.base+.00001)
      report(tag,'street bounds',label(a))
    if(a.low[1]>4.102)continue
    for(const [center,u] of routes){
      const margin=Math.max(a.low[0]-center,center-a.high[0])-u
      gate=Math.min(gate,margin)
      if(margin<0)report(tag,'shutter',label(a),margin)
    }
  }
  const {idx,pos,norm}=t
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
    const X=pos[c]-pos[a],Y=pos[c+1]-pos[a+1],Z=pos[c+2]-pos[a+2]
    const n=(y*Z-z*Y)*norm[a]+(z*X-x*Z)*norm[a+1]+(x*Y-y*X)*norm[a+2]
    const ay=Math.abs(norm[a+1])
    if(!(n< -1e-10)||Math.min(ay,Math.abs(1-ay),Math.abs(Math.SQRT1_2-ay))>1e-5)
      report(tag,'street face',i/3,n,ay)
  }
  for(const f of w.faces){
    const [a,b,c,d]=f.p
    if(Math.abs(a[0]-d[0])+Math.abs(a[2]-d[2])+Math.abs(a[1]-b[1])+Math.abs(c[1]-d[1])>1e-6)
      report(tag,'street tilt',f.p)
    if(d[1]>hood&&[tile.glazing,tile.ribbon].includes(f.id))streetGlass+=Math.abs((b[0]-a[0])*(a[1]-d[1]))
    openings++
  }
  streetLength+=2*x*(curb-hood)
  record[s.lod].arcade.push(idx.length/3-(s.lod?6:0))
}
for(const family of families)for(const theme of climates)for(const lod of [0,1,2]){
  const tag=family+' '+theme+' '+lod
  const batch=()=>{
    const w=new Works(), done=capture(w)
    const s=address(buildingWorks(w,theme),theme,family-52,lod)
    return {w,s,done}
  }
  const {s,done}=batch()
  if(streets){
    measureStreet(batch(),tag)
    for(const kind of Object.keys(measured))sampleFront(batch(),kind,tag)
  }
  const crown=s.masses.map(m=>block(s,m)).find(b=>b.crown)
  roof(crown)
  measure(s,crown,tag+' crown',done(),'crown')
  const area=aprons[s.plan.name]
  if(area){
    const {s:site,done}=batch()
    const [y,,x,z,u,v,h]=area
    const apron={low:[x-u/2,y,z-v/2],high:[x+u/2,y+h,z+v/2]}
    const b=site.masses.map(m=>block(site,m)).find(b=>b.head===y&&x>b.m[3]&&x<b.m[4])
    const terrace=reservation(b)
    if (!terrace)throw Error('No host '+tag)
    if(intersects(apron,{low:[terrace[1],y,terrace[3]],high:[terrace[2],y+h,terrace[4]]}))report(tag,'deckhouse')
    for(const m of site.masses)if(m!==b.m&&intersects(apron,{low:[m[3],m[1],m[5]],high:[m[4],m[2],m[6]]}))report(tag,'adjacent mass',m)
    const receiver=new Works(), close=capture(receiver)
    cityRelay(receiver,theme,family,0,lod)
    if(close().some(p=>intersects(apron,p)))report(tag,'receiver')
    site.g.g.face(b.at(y,.63),site.deck,Y)
    auxiliary(b)
    measure(site,b,tag+' '+area[1],done(),'terrace')
    plots++
  }
}
const range=a=>!a.length?'-':Math.min(...a)+'-'+Math.max(...a)+' avg '+Math.round(a.reduce((a,b)=>a+b,0)/a.length)
for(const [i,r] of record.entries())console.log(names[i],'crown',range(r.crown),'secondary',range(r.terrace),'street',range(r.arcade))
if(streets)console.log({minimumGateMargin:mark(gate),mezzanineGlass:mark(streetGlass/streetLength)})
if(streets)for(const [name,[draws,total,glass,outer]] of Object.entries(measured))
  if(draws)console.log(name,{draws,glassRatio:mark(glass/total),externalPanes:outer})
console.log({crowns:families.length*9,plots,signs,openings,minimumPadClearance:mark(padClear),minimumApronInset:mark(walk),bad})
if(!args.length)deepStrictEqual([plots,signs],[81,108])
