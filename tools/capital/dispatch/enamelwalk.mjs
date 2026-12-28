// Hosted Node 24. THEMES=ice node tools/capital/dispatch/enamelwalk.mjs [full-site.json]
// PLAN=enamelwalk.json, full mesh observer. An optional capital-only seatplan
// checks the chosen site, but cannot replace the native district chart.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {root,library} from '../terrace/load.mjs'
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
const {orders,place}=await library('../districts/survey.ts')
const {shape}=await library('../districts/works.ts')
const {units}=await library('../districts/hardware.ts')
const {venues,mount}=await library('../streetscape/placement.ts')
const {add,mul,sub,dot,cross,unit}=await library('../vessel/geometry.ts')

const raw=process.argv[2]&&JSON.parse(readFileSync(process.argv[2],'utf8'))
const plan=raw?.site??raw
const theme=process.env.THEMES??['alpine','badlands','ice'][plan?.capital?.gate[6]]
const [mission,town]={alpine:['spaceport','range'],ice:['snowport','frost'],badlands:['dustport','copper']}[theme]
const world=worldFor({mission,...siteFor(mission)})
assert.equal(world.theme,theme)
let site=plan
if(!site?.districts){
 const {initSync,site_plan}=await import(new URL('../pkg/gravity.js',root))
 initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
 site=JSON.parse(site_plan(JSON.stringify(world)))
}
if(plan?.capital?.gate)assert.deepEqual(site.capital.gate,plan.capital.gate)
assert.equal(['alpine','badlands','ice'][site.capital.gate[6]],theme)
const {districts}=site
assert(districts?.length&&districts[0].blocks,'need SitePlan.districts, not capital.districts')
const batches=Array.from(orders(world,districts))
const byKey=(b)=>b.family==='equipment'?units[b.alt]:b.family
function group(name){return batches.filter(b=>byKey(b)===name).flatMap(b=>b.lots)}
const fronts={lobby:group('lobby'),platform:group('platform'),service:group('service')}
const signed=venues(districts,fronts)
const occupied=[...signed.campaign,...signed.waiting,...signed.seated,...signed.lobby]
const clear=lot=>occupied.every(({position:[x,,z]})=>Math.hypot(lot.block[0]-x,lot.block[1]-z)>9)
const doors=['lobby','platform'].flatMap(type=>fronts[type].filter(clear).map(lot=>({type,lot})))
console.log(mission,'seed',world.seed,'districts',districts.length,'available',doors.length,
  'of',fronts.platform.length,'platforms &',fronts.lobby.length,'lobbies')

const stock=new Map(),courts=new Map(),flags=[],frames=[],used=new Set(),fail={}
const {abs,min,max,tan,round,sin,cos,hypot}=Math
const clip=(a,n=5)=>a.map(v=>+v.toFixed(n))
const reject=k=>{fail[k]=(fail[k]||0)+1}
const axis=[0,1,2]
const lower=points=>axis.map(i=>min(...points.map(p=>p[i])))
const upper=points=>axis.map(i=>max(...points.map(p=>p[i])))
function overlaps(lo,hi,a,b){
 return lo[0]<=b[0]&&hi[0]>=a[0]&&lo[1]<=b[1]&&hi[1]>=a[1]&&lo[2]<=b[2]&&hi[2]>=a[2]
}
function triangle(a,b,c,part){
 return {a,e:sub(b,a),f:sub(c,a),lo:lower([a,b,c]),hi:upper([a,b,c]),part}
}
// Doubles on the camera side. Subject vertices use production Float32
// transforms, then return to local metres for close tolerance at the gasket.
function court(door){
 if(courts.has(door))return courts.get(door)
 const {lot}=door,[x,z]=lot.block,c=cos(lot.turn),s=sin(lot.turn)
 const triangles=[],cards=[]
 const matrix=new Float32Array(16)
 const limits=[[-6.7,-.1,-4.14],[6.7,4.04,1.27]]
 function point(pos,i){
   const u=pos[3*i],v=pos[3*i+1],w=pos[3*i+2]
   const dx=matrix[12]+matrix[0]*u+matrix[8]*w-x
   const dz=matrix[14]+matrix[2]*u+matrix[10]*w-z
   return [c*dx-s*dz,matrix[13]+matrix[5]*v-lot.base,s*dx+c*dz]
 }
 const sources=new Set()
 for(const batch of batches){
   const {family,alt,stage,lots}=batch,part=byKey(batch)
   for(const other of lots){
     const [u,v,w,d,h]=other.block
     if(abs(x-u)>w+8||abs(z-v)>d+8||other.base-3.42>lot.base+4.1||other.base+h<lot.base-.12)continue
     let shell=stock.get(batch)
     if(!shell){shell=shape(family,alt,stage,world);stock.set(batch,shell)}
     place(matrix,0,other,stage==='motion'?family:undefined,0)
     const {pos,idx,flats}=shell,p=Array.from({length:pos.length/3},(_,i)=>point(pos,i))
     for(let k=0;k<idx.length;k+=3){
       const a=p[idx[k]],b=p[idx[k+1]],c=p[idx[k+2]]
       if(min(a[2],b[2],c[2])>limits[1][2]||max(a[2],b[2],c[2])<limits[0][2]||
          min(a[1],b[1],c[1])>limits[1][1]||max(a[1],b[1],c[1])<limits[0][1])continue
       const t=triangle(a,b,c,part)
       if(overlaps(t.lo,t.hi,...limits)){triangles.push(t);sources.add(part)}
     }
     if(!['lobby','platform','concierge','dispatch'].includes(part)||hypot(x-u,z-v)>.005)continue
     const {finish,uv}=shell.content()
     for(const [i,n] of flats){
       if(n!==4||finish[2*i+1]!==23||uv[i*2]<0)continue
       const corners=p.slice(i,i+4),row=Math.floor(uv[2*i+1]*8)
       const mid=mul(add(corners[0],corners[2]),.5)
       const word=row===0?(part==='lobby'?'residences':'transfer'):row===1?'tickets':'pass'
       // Top left is (+X,+Y) on this -Z door. The material's ink()
       // reads (.5-q.x, .5-q.y) in the appropriate atlas cell.
       assert(corners[2][0]>corners[0][0]&&corners[2][1]>corners[0][1])
       assert(uv[(i+2)*2]>uv[i*2]&&uv[(i+2)*2+1]>uv[i*2+1])
       cards.push({word,mid,corners,part})
     }
   }
 }
 const survey={triangles,cards,sources:Array.from(sources)}
 courts.set(door,survey)
 return survey
}
function cast(origin,delta,{a,e,f}){
 const h=cross(delta,f),det=dot(e,h)
 if(abs(det)<1e-11)return Infinity
 const r=sub(origin,a),v=dot(r,h)/det
 if(v< -1e-7||v>1.0000001)return Infinity
 const q=cross(r,e),u=dot(delta,q)/det
 if(u< -1e-7||v+u>1.0000001)return Infinity
 const t=dot(f,q)/det
 return t>0?t:Infinity
}
// Require a standing space wholly on the actual platform. Measure top
// contact under both shoes, including the low brass tactile strip.
function stand(tris,x,z){
 const down=[0,-1,0],floor=[]
 for(const [u,v] of [[0,0],[-.16,0],[.16,0],[0,-.14],[0,.14]]){
   const o=[x+u,.38,z+v]
   let near=Infinity
   for(const t of tris)if(overlaps(t.lo,t.hi,[o[0],0,o[2]],o))near=min(near,cast(o,down,t))
   floor.push(.38-near)
 }
 if(min(...floor)<.165||max(...floor)>.228||max(...floor)-min(...floor)>.048)return
 const top=max(...floor)
 const lo=[x-.245,top+.052,z-.245],hi=[x+.245,top+1.965,z+.245]
 if(tris.some(t=>overlaps(t.lo,t.hi,lo,hi)))return
 return [x,floor[0]+1.65,z]
}
const points=new Map()
function samples({corners,word}){
 if(points.has(corners))return points.get(corners)
 const [a,b,,d]=corners,e=sub(b,a),f=sub(d,a),list=[]
 const w=word==='residences'||word==='transfer'?46:27,h=11
 for(let y=0;y<=h;y++)for(let x=0;x<=w;x++)
   list.push(add(a,add(mul(e,(x+.085)/(w+.17)),mul(f,(y+.085)/(h+.17)))))
 points.set(corners,list)
 return list
}
// Framing and sampled obstruction operate on the actual ticket card,
// not a nominal hinge centre or a point somewhere above its body.
function lens(door,word,view){
 const {lot}=door,{triangles,cards,sources}=court(door)
 const [x,z,lookDX,lookDY,fov]=view
 const subset=cards.filter(c=>c.word===word).sort((a,b)=>abs(a.mid[0]-x)-abs(b.mid[0]-x))
 if(!subset.length)return reject('absent '+word)
 const eye=stand(triangles,x,z)
 if(!eye)return reject('floor/body '+word)
 const card=subset[0],{mid,corners}=card
 const aim=add(mid,[lookDX,lookDY,0]),fwd=unit(sub(aim,eye))
 const right=unit(cross(fwd,[0,1,0])),up=cross(right,fwd)
 const plane=tan(.5*fov)
 const project=p=>{
   const d=sub(p,eye),depth=dot(fwd,d)
   assert(depth>.071)
   return [dot(d,right)/(plane*depth),dot(d,up)/(plane*depth)]
 }
 const projected=corners.map(project)
 const edgeX=max(...projected.map(p=>abs(p[0]))),edgeY=max(...projected.map(p=>abs(p[1])))
 const h=360*min(projected[2][1]-projected[1][1],projected[3][1]-projected[0][1])
 if(edgeX>1.44||edgeY>.86||h<48)return reject('framing '+word)
 const span=[eye,...corners],lo=lower(span),hi=upper(span)
 const active=triangles.filter(t=>overlaps(t.lo,t.hi,lo,hi))
 // Include the sign itself. The first visible surface must be the
 // glass/ink ticket quad, to a quarter of a millimetre, for each ray.
 const sample=samples(card)
 for(const p of sample){
   const ray=sub(p,eye),end=Math.hypot(...ray)
   const a=lower([p,eye]),b=upper([p,eye])
   let first=Infinity,part
   for(const t of active){
     if(!overlaps(t.lo,t.hi,a,b))continue
     const d=cast(eye,ray,t)
     if(d<first){first=d;part=t.part}
   }
   if(abs(1-first)*end>.00025||part!==card.part)return reject('intercept '+word+' by '+part)
 }
 const world=p=>clip(mount(lot,...p).position)
 const frame={name:town+'-enamel-'+word,metric:true,from:world(eye),at:world(aim),fov,wait:165}
 return {frame,report:{source:card.part,word,face:world(mid),floor:clip([frame.from[1]-1.65])[0],
   tile:lot.tile,heightAt720:round(h),rays:sample.length,triangles:triangles.length,sources}}
}
// Stay inside the unit apron, clear of any shared curb, court traffic or
// doorway projection. Give the two upper signs distinct approach angles.
const itinerary=[
 ['lobby','residences',[[1.284,-3.55,-.12,-.344,.878],[-.66,-3.62,.082,-.297,.824],[0,-3.07,0,-.238,.921]]],
 ['platform','transfer',[[-.827,-3.244,.061,-.177,.843],[1.043,-3.591,-.164,-.257,.812],[0,-3.56,0,-.23,.792]]],
 ['platform','tickets',[[3.761,-2.098,.038,-.052,.592],[5.199,-2.145,-.027,-.041,.601],[3.963,-2.21,0,-.052,.63]]],
 ['lobby','pass',[[-1.638,-.562,-.029,-.031,.479],[1.747,-.514,.014,-.032,.505],[-1.878,-.659,.012,-.064,.556]]],
]
for(const [kind,word,views] of itinerary){
 const priority=({lot})=>Number(used.has(lot.tile))*1e6+hypot(lot.block[0],lot.block[1])
 const choices=doors.filter(d=>d.type===kind).sort((a,b)=>priority(a)-priority(b))
 let selected
 for(const d of choices.slice(0,8)){
   for(const view of views){
     selected=lens(d,word,view)
     if(selected)break
   }
   if(selected)break
 }
 if(!selected){console.log('No unobstructed unoccupied '+word+' available');continue}
 console.log(JSON.stringify({...selected.frame,...selected.report}))
 used.add(selected.report.tile)
 frames.push(selected.frame)
}
if(frames.length<2)flags.push('fewer than two safely visible addresses')
console.log('rejected candidates',JSON.stringify(fail),'walking frames',frames.length,'flags',flags.length)
writeFileSync('enamelwalk.json',JSON.stringify(frames,null,2)+'\n')
if(flags.length){console.error(flags);process.exitCode=1}
