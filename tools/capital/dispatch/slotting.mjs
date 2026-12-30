// Hosted only. node tools/capital/dispatch/slotting.mjs seatplan/live.json
// Use the live garage street and its surveyed approach; bypass only the
// new edge subdivision on the control pour. All rays use uploaded floats.
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url!==new URL('urban/pavement/seams.ts',root).href)return f
 const source=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 const edit=source.replace('export function stitchTracks(', 'function sew(')
 assert.notEqual(edit,source)
 return {...f,source:edit+'\nexport function stitchTracks(t,start){globalThis.roadPour(t,start,sew)}\n'}
}})
const {address,building}=await library('../urban/chart.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {pocket}=await library('../urban/pavement/sections.ts')
const {accessLots}=await library('access/routes.ts')
const {garagePlot}=await library('garages/plan.ts')
const {millCourse}=await library('mobility/ordinary/millCourse.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {unit,cross,sub,Y}=await library('../vessel/geometry.ts')
const {globe}=await library('../simulation/body.ts')
const {fall}=await library('../land/curve.ts')
hook.deregister()
// Reject actual steps, other stock, preassigned charts and uncovered
// asphalt. The first three elevations are a single restored road plane.
{
 const w=new Works(),ys=[0,1e-17,-1e-17,.00000001,-.00000001,0,0,0]
 const points=new Float32Array(ys.flatMap(y=>[0,y,3.484]))
 const tags=new Float32Array(ys.flatMap((_,i)=>[i===7?0:-1,i===6?83:0,i===5?77:76,.593]))
 const expected=tags.slice()
 for(let i=0;i<3;i++)expected[4*i+1]=-272-points[3*i+2]
 w.g.pos.push(...points)
 millCourse(w,0)
 w.chartStock(points,tags)
 assert.deepEqual(tags,expected,'course mask')
}
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=raw.capital??raw.site?.capital??raw
const theme=['alpine','badlands','ice'][city.gate[6]]
const ranges={alpine:[194,2244,100],ice:[201,1981,99],badlands:[1798,22763,101]}
const cameras={
 ice:[[-3955.7316,337.716,1278.9108],[-3974.7208593876835,338.776,1286.1473757031401]],
 alpine:[[-4631.356,361.716,-382.1578],[-4642.976580094275,362.776,-365.4868036808672]],
 badlands:[[7039.5293,409.716,650.1208],[7026.749557267337,410.776,665.920742268469]]
}
const [j,i,f]=ranges[theme],w=city.wards[j],q=garagePlot(city,w)
assert(q&&q.i===i&&q.family===f&&q.variant===3,'selected sale room changed')
const [X,Z,u,v,H,,c,s,,,code,seed]=w,mask=sills(city)[j]
const local=([x,y,z])=>[(x-X)*c-(z-Z)*s,y-H,(x-X)*s+(z-Z)*c]
const [origin,at]=cameras[theme].map(local)
const buildingSeat=building(w,address(city,i))
const side=Math.sign((buildingSeat[1]-Z)*c+(buildingSeat[0]-X)*s)
assert.equal(q.side,side)
assert(Math.abs(origin[2]+side*.837)<.0006&&Math.abs(origin[1]-1.716)<.0003)
console.log({theme,j,i,mask,u,v,origin,at,side,radius:globe.radius_m})
let lots=accessLots(city,w)
if(theme==='ice'){
 const {inventory,furnish}=await library('../urban/fittings.ts')
 const {streetPlan}=await library('projectors/plan.ts')
 const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
 const fixtures={},service=streetPlan(city),kit=inventory(theme)
 registerWinterSeats(fixtures,k=>furnish(city.wards[k],service,kit))
 lots=winterLots(fixtures,city,j,lots)
}
const args=structuredClone([theme,u,v,mask,false,code-4,lots,seed])
const margins=[-3.484,-2.914,-1.786,-1.216,1.216,1.786,2.914,3.484].map(Math.fround)
function draw(patch){
 const work=new Works(),runs=[]
 let cutCount=0,residual=0,missedBefore=0,restored=0
 globalThis.roadPour=(t,start,sew)=>{
   const first=t.idx[start],prev=t.pos.length/3,prior=t.idx.length
   if(patch){
     const cuts=[],edge=t.edgePoint
     t.edgePoint=function(a,b,q){
       const cut=edge.call(this,a,b,q)
       assert(cut>=prev&&q>0&&q<1,'interior station')
       cuts.push([a,b,cut,t.pos[3*cut],t.pos[3*cut+2]])
       return cut
     }
     try{sew(t,start)}finally{delete t.edgePoint}
     const {pos,norm,tint,finish,uv}=t.content()
     const stations=new Set()
     const station=i=>Math.fround(pos[3*i])+','+Math.fround(pos[3*i+2])
     for(let i=first;i<prev;i++)stations.add(station(i))
     for(const [a,b,v,x,z] of cuts){
       assert(stations.has(station(v)),'no opposite station')
       assert(Math.abs(pos[3*v]-x)<1e-8&&Math.abs(pos[3*v+2]-z)<1e-8,'edge drift')
       assert.equal(pos[3*v+1],0)
       for(const [data,n] of [[norm,3],[uv,2],[finish,2],[tint,4]])for(let r=0;r<n;r++){
         assert.equal(data[a*n+r],data[b*n+r],'mixed input')
         assert.equal(data[v*n+r],data[a*n+r],'edge attribute')
       }
     }
     cutCount+=cuts.length
   }
   assert.equal(t.pos.length/3-prev,(t.idx.length-prior)/3)
   runs.push({start,end:t.idx.length,first,last:t.pos.length/3,added:t.pos.length/3-prev})
 }
 paving(work,...structuredClone(args))
 assert.equal(runs.length,2)
 const bake=prepareWorks(work,true,true)
 let step=bake.next()
 while(!step.done)step=bake.next()
 const {data:{position:p,indices:id,normal:n,uv,uv2},panel}=step.value
 const lines=new Map(),areas=new Map(),faces=[]
 let added=0,area=0,triangles=0
 for(const r of runs){
   added+=r.added
   for(let k=r.first;k<r.last;k++){
     assert(Math.abs(p[k*3+1])<1e-8,'raised surface')
     assert.equal(n[k*3+1],1,'normal')
     assert.equal(panel[k*4],-1,'heat bit')
     if(panel[k*4+2]===76){
       const y=p[k*3+1],charted=panel[k*4+1],wanted=Math.fround(-272-p[k*3+2])
       if(y!==0){missedBefore++;residual=Math.max(residual,Math.abs(y))}
       if(charted===wanted)restored++
       assert.equal(charted,wanted,'wheelpath chart '+[patch,k,y,p[k*3+2],charted])
     }
     assert(Math.abs(uv2[k*2]-p[k*3]/17.3)<.00001&&Math.abs(uv2[k*2+1]-p[k*3+2]/18.41)<.00001,'metric UV')
   }
   for(let k=r.start;k<r.end;k+=3){
     const a=id[k],b=id[k+1],d=id[k+2]
     const points=[a,b,d].map(n=>[p[n*3],p[n*3+2]])
     const [[x,z],[xx,zz],[xxx,zzz]]=points
     const size=.5*((xx-x)*(zzz-z)-(xxx-x)*(zz-z))
     assert(size>=-1e-7,'back-facing '+[k,points,size])
     triangles++
     if(size<=1e-12)continue
     const material=n=>[uv[2*n],uv[2*n+1],panel[4*n+2],panel[4*n+3]].join('/')
     const key=material(a)
     assert.equal(key,material(b));assert.equal(key,material(d))
     areas.set(key,(areas.get(key)||0)+size);area+=size
     faces.push(points)
     for(let m=0;m<3;m++){
       const [p,z]=points[m],[q,t]=points[(m+1)%3]
       if(z!==t||!margins.includes(z)||p===q)continue
       const l=Math.min(p,q),r=Math.max(p,q),key=[l,r,z].join('/')
       let part=lines.get(key)
       if(!part){part={l,r,z,count:0,dir:0};lines.set(key,part)}
       part.count++;part.dir+=Math.sign(q-p)
     }
   }
 }
 const broken=[...lines.values()].filter(h=>h.count!==2||h.dir!==0)
 let sag=0
 for(const {l,r,z} of broken)for(const b of broken)if(b.z===z&&b.l>l&&b.l<r)
   sag=Math.max(sag,(r-b.l)*(b.l-l)/(2*globe.radius_m))
 assert.equal(added,cutCount)
 const stats={triangles,total:id.length/3,area,added,restored,missedBefore,residual,segments:lines.size,broken:broken.length,widestMM:sag*1000}
 console.log(patch?'stitched':'original',stats)
 if(broken.length)console.log('edges',broken.slice(0,patch?18:4))
 return {stats,areas,faces}
}
const before=draw(false),after=draw(true)
assert.equal(before.areas.size,after.areas.size)
for(const [k,x] of before.areas)assert(Math.abs(x-after.areas.get(k))<.0001,'material area '+k)
assert.equal(after.stats.total-before.stats.total,after.stats.added)

// Use the same bend as CUSTOM_VERTEX_UPDATE_WORLDPOS. The quadratic
// chord error is translation invariant. Centre the chart on the eye to
// keep its sub-millimetre residual distinct from scene-origin rounding.
function triangles(faces,bent){
 const items=[]
 for(const points of faces){
   const [[x,z],[u,v],[a,b]]=points
   const lo=Math.min(x,u,a),hi=Math.max(x,u,a),low=Math.min(z,v,b),high=Math.max(z,v,b)
   if(hi<origin[0]-70||lo>origin[0]+70||high*side<0&&low*side<0)continue
   const [h,U,A]=points.map(([x,z])=>bent?-fall(Math.hypot(x-origin[0],z-origin[2]),globe.radius_m):0)
   const m=u-x,n=v-z,p=a-x,q=b-z,d=m*q-n*p
   const dx=((U-h)*q-(A-h)*n)/d,dz=(m*(A-h)-p*(U-h))/d
   const dh=h-origin[1]+(origin[0]-x)*dx+(origin[2]-z)*dz
   items.push({lo,hi,low,high,x,z,m,n,p,q,d,dx,dz,dh})
 }
 return items
}
const flat=triangles(before.faces,false),old=triangles(before.faces,true),fixed=triangles(after.faces,true)
function hits(sheet,ray,x,z){
 let count=0
 for(const q of sheet) {
   if(x<q.lo-.25||x>q.hi+.25||z<q.low-.25||z>q.high+.25)continue
   const r=q.dh/(ray[1]-ray[0]*q.dx-ray[2]*q.dz)
   if(r<=0)continue
   const i=origin[0]+r*ray[0]-q.x,j=origin[2]+r*ray[2]-q.z
   const a=i*q.q-j*q.p,b=q.m*j-q.n*i
   if(a>=0&&b>=0&&a+b<=q.d)count++
 }
 return count
}
const forward=unit(sub(at,origin)),left=unit(cross(Y,forward)),up=cross(forward,left)
let failed=0,samples=0,recovered=0
for(const [w,h] of [[1280,720],[1360,765]]) {
 const k=h*.5/Math.tan(1.018*.5)
 for(const margin of [1.216,1.786,2.914,3.484]){
   const z=side*margin
   let lost=0,double=0,healed=0,bad=0,total=0,px=0,xLast
   const examples=[]
   for(let j=Math.floor(h*.6);j<h;j++){
     const dy=(h*.5-j-.5)/k
     const dir=forward.map((f,i)=>f+up[i]*dy)
     const t=-origin[1]/dir[1]
     if(!(t>0&&t<60))continue
     const middle=w*.5-k*((z-origin[2])/t-dir[2])/left[2]
     if(j===h-1)xLast=+middle.toFixed(2)
     // Trace actual pixel centres and 1/8-pixel offsets across each margin.
     for(let a=-16;a<=16;a++){
       const col=Math.floor(middle)+.5+a/8
       if(col<0||col>=w)continue
       const ray=dir.map((d,i)=>d+left[i]*(w*.5-col)/k)
       const x=origin[0]+ray[0]*t,v=origin[2]+ray[2]*t
       const end=u-pocket((mask>>(x<0?2:0))&3)
       if(Math.abs(x)<25.01||Math.abs(x)>end-1.4)continue
       const base=hits(flat,ray,x,v),first=hits(old,ray,x,v),now=hits(fixed,ray,x,v)
       total++
       if(!first){lost++;if(a%8===0)px++}
       if(first>1)double++
       if(first!==1&&now===1)healed++
       if(base!==1||now!==1){
         if(examples.length<3)examples.push([col,j,x,v,base,first,now])
         bad++
       }
     }
   }
   console.log({w,z,xLast,total,lost,emptyPixels:px,double,healed,bad,...(bad?{examples}:{})})
   if(theme==='alpine'&&w===1280&&margin===1.786)assert(Math.abs(xLast-620)<9,'line A')
   if(theme==='alpine'&&w===1280&&margin===3.484)assert(Math.abs(xLast-1120)<14,'line B')
   failed+=bad;samples+=total;recovered+=healed
 }
}
console.log({samples,recovered,failed})
assert(samples>5000&&before.stats.broken>0&&before.stats.widestMM>0)
assert.equal(after.stats.broken,0,'unpaired edges')
assert.equal(failed,0,'leaking or overlapping rays')
if(theme==='alpine')assert(recovered>0,'control did not reproduce the photographed seam')
