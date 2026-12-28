// Hosted Node 24. THEMES=ice node tools/capital/dispatch/aircounter.mjs seatplan/live.json
// Run on a production Web worker checkout. No simulation or scene required.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {root,library,Works} from '../terrace/load.mjs'
const {Yard,stand}=await library('../port/fabrication.ts')
const {dot,cross,add,sub,mul}=await library('../vessel/geometry.ts')
const {setLine}=await library('letterpress/measure.ts')
const raw=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8')),site=raw.site??raw
const [,,hy,drop,,,region]=site.capital.gate,base=site.base??hy-drop
const [theme,town]=[['alpine','range'],['badlands','copper'],['ice','frost']][region]
if(process.env.THEMES)assert.equal(process.env.THEMES,theme)
const flags=[],panels=[],views=[],atlas=new Map()
const check=(v,k)=>{if(!v){flags.push(k);if(flags.length<16)console.error(k)}}
const {min,max,abs,round,hypot}=Math
const point=(p,i)=>[p[3*i],p[3*i+1],p[3*i+2]]
const clip=(p,n=5)=>p.map(x=>+x.toFixed(n))
const observed=new URL('citykit/letterpress/airport.ts',root).href
// Capture the genuine flat face and glyph intervals of each installed
// order, including near-only variants. No sign is redrawn by this proof.
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url!==observed)return f
 let s=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 s=s.replace('export function airport(','function install(')
    .replace('const t=g.g','const t=g.g;globalThis.airPanel({g,job,pose,w,h,root,u,n,rear,thickness,serial})')
    .replace('    castText(t,standard,text','    const begin=t.idx.length;castText(t,standard,text')
    .replace('ret+.019,iron,true)','ret+.019,iron,true);globalThis.airLine({text,standard,span,rise,begin,end:t.idx.length})')
 return {...f,source:s+'\nexport function airport(...args){install(...args);globalThis.airEnd()}\n'}
}})
globalThis.airPanel=p=>panels.push({...p,start:p.g.g.idx.length,words:[]})
globalThis.airLine=p=>panels.at(-1).words.push(p)
globalThis.airEnd=()=>{const p=panels.at(-1);p.end=p.g.g.idx.length}
const world=new Works(),yard=new Yard(world)
const list=[
 [['port/gate','freighterGate'],['port/exchange','exchange'],['port/city','city'],['port/lifters','liftComplex'],['port/logistics','logistics']],
 [['copper/docks','docks'],['copper/annex','annex'],['copper/exchange','exchange']],
 [['port/arcticTerminal','terminal'],['port/arcticTransit','buildRail'],['port/arcticWorks','buildWorks'],['port/arcticDriver','launchMesa'],['port/arcticSpurs','buildSpurs']]
][region]
const quays=site.capital.quays??[]
if(quays.length)list.push(['urban/quays','quays',quays,theme])
if(theme!=='alpine')list.push(['berths/elevator','elevators',theme],['launchworks/index','heavyLaunch',theme,site.seed??0])
for(const [module,method,...args] of list)(await library('../'+module+'.ts'))[method](yard,...args)
const bodies=[]
for(const [name,{create,poses}] of yard.orders){
 if(!/trolley$|passenger terraces$|riser 2$|arrival signage$|watch 4$|express stops$|ignition centre|tower [01]$|arrivals$|freight throat|outer annex 0$|insertion gantry [01]$|overhaul 1$|^Arrival • (ice|badlands)$|^Quays • \w+ terminal [02]$|Launch • (utilities|cargo lifter)$|Quay • transfer sheds$|Copper • high bay$|Frost • de-icing and boarding$|Launch • (winged crew stack|crew arms)$|Frost • gallery rails and heat lines$|Petrel • lifting body$|Copper • (transfer lines|freighter spine)$/.test(name))continue
 for(const [detail,make] of [['base',create],['close',yard.levels.get(name)?.create]]){
   if(!make)continue
   const mesh=new Works()
   make(mesh)
   for(const pose of poses)bodies.push({name,pose,detail,mesh})
 }
}
hook.deregister()
const expected=[
 ['trolley','terrace','wing','riser','tower','booster','manifest'],
 ['arrivals','terminal','relay','exchange','throat','sunforge','mill','bay','derrick'],
 ['pressure','watch','ignition','transfer','driver','spur','bay','boarding','induction']
][region]
for(const [role,key] of [[0,'concourse'],[2,'cargo']])if(quays.some(r=>r[6]===role))expected.push(key)
console.log(theme,'quay roles',quays.map(q=>q[6]).join(','),'expected',expected.join(','))
for(const kind of expected)check(panels.some(p=>p.job===kind),'Missing '+kind)
const axis=[0,1,2]
const low=(a,b,c)=>axis.map(i=>min(a[i],b[i],c[i]))
const high=(a,b,c)=>axis.map(i=>max(a[i],b[i],c[i]))
function triangle(a,b,c,k){
 const e=sub(b,a),f=sub(c,a)
 return {a,b,c,e,f,n:cross(e,f),k,lo:low(a,b,c),hi:high(a,b,c)}
}
function cast(origin,ray,tri){
 const {a,e,f}=tri,h=cross(ray,f),det=dot(e,h)
 if(abs(det)<1e-12)return Infinity
 const r=sub(origin,a),u=dot(r,h)/det
 if(u< -1e-6||u>1.000001)return Infinity
 const q=cross(r,e),v=dot(ray,q)/det
 if(v< -1e-6||v+u>1.000001)return Infinity
 const t=dot(f,q)/det
 return t>1e-6?t:Infinity
}
function inside(t,p,q){
 return t.hi[2]>=min(p[2],q[2])&&t.lo[2]<=max(p[2],q[2])&&
   t.hi[0]>=min(p[0],q[0])&&t.lo[0]<=max(p[0],q[0])&&
   t.hi[1]>=min(p[1],q[1])&&t.lo[1]<=max(p[1],q[1])
}
function sameFace(a,b,d){
 for(const t of [a,b]){
   for(const edge of [t.e,t.f,sub(t.c,t.b)]){
     const u=(d+1)%3,v=(d+2)%3,n=[0,0,0]
     n[u]=edge[v];n[v]=-edge[u]
     const p=[a.a,a.b,a.c].map(t=>dot(t,n)),q=[b.a,b.b,b.c].map(t=>dot(t,n))
     if(min(max(...p),max(...q))-max(min(...p),min(...q))<.000002*hypot(...n))return false
   }
 }
 return true
}
const matrixCache=new WeakMap()
function matrix(pose){
 let m=matrixCache.get(pose)
 if(!m){m=stand([pose]);matrixCache.set(pose,m)}
 return m
}
function end(pose,v,direction=false){
 const m=matrix(pose)
 return axis.map(i=>(direction?0:m[12+i])+v[0]*m[i]+v[1]*m[4+i]+v[2]*m[8+i])
}
// Close window framing and closure ribs are installed after fabrication
// by Fronts. Use the actual one-metre fitting meshes, measured and set
// out at full detail near the cabinet, even if the renderer might give a
// distant fixture lower priority in the 3900-instance budget.
// Include separately batched neighbours in the launch survey. Render
// orders are weak evidence of sight lines when a high-pressure umbilical
// is a different prototype on another runway-centred transform.
const launchNeighbours={
 booster:/Launch • (utilities|crew arms)$/,
 tower:/Launch • (crew arms|winged crew stack|cargo lifter)$/,
 boarding:/Frost • gallery rails and heat lines$|Petrel • lifting body$/,
 induction:/Frost • gallery rails and heat lines$|Petrel • lifting body$/,
 derrick:/Copper • (transfer lines|freighter spine)$/,
}
let neighbours=0
function launch(job,seat,relative,w,h,body){
 const accept=launchNeighbours[job]
 if(!accept)return
 const m=matrix(seat)
 const cols=axis.map(i=>[m[4*i],m[4*i+1],m[4*i+2]])
 for(const b of bodies){
   if(!accept.test(b.name)||hypot(...sub(b.pose,seat))>440)continue
   const {pos,idx}=b.mesh.g,coords=[]
   for(let i=0;i<pos.length;i+=3){
     const off=sub(end(b.pose,[pos[i],pos[i+1],pos[i+2]]),seat)
     coords.push(relative(cols.map(c=>dot(off,c)/dot(c,c))))
   }
   for(let j=0;j<idx.length;j+=3){
     const a=coords[idx[j]],c=coords[idx[j+1]],d=coords[idx[j+2]]
     if(max(a[2],c[2],d[2])<0||min(a[2],c[2],d[2])>w*1.6||
        max(a[0],c[0],d[0])< -w*.77||min(a[0],c[0],d[0])>w*.77||
        max(a[1],c[1],d[1])< -h*.83||min(a[1],c[1],d[1])>h*.83)continue
     body.push(triangle(a,c,d,b.name+' '+j))
     neighbours++
   }
 }
}
const {fittings,measuredFace,parts}=await library('../port/fenestration.ts')
const templates=new Map()
let mounted=0,materialTriangles=0
function attachments(mesh,seat,pose,relative,w,h,body){
 const basis=stand([seat])
 const cols=axis.map(i=>[basis[4*i],basis[4*i+1],basis[4*i+2]])
 const worldToPanel=pos=>{
   if(pose)return relative(pos)
   const off=sub(pos,seat)
   return relative(cols.map(c=>dot(off,c)/dot(c,c)))
 }
 const tight=pose?1:1/min(...cols.map(c=>hypot(...c)))
 const away=([x,y,z],r)=>abs(x)>w*.76+r||abs(y)>h*.84+r||z< -r||z>w*1.61+r
 for(const wall of mesh.faces){
   const face=measuredFace(wall,basis)
   const {center,side,up,normal,width,height}=face
   if(away(worldToPanel(center),tight*(.5*hypot(width,height)+2.2)))continue
   const at=(x,y,z)=>axis.map(i=>center[i]+side[i]*x+up[i]*y+normal[i]*z)
   fittings(face,0,(kind,x,y,z,a,b,d)=>{
     if(away(worldToPanel(at(x,y,z)),tight*(.67*hypot(a,b)+1.43*d)))return
     let piece=templates.get(kind)
     if(!piece){
       const unit=new Works()
       parts[kind](unit)
       piece=unit.g
       templates.set(kind,piece)
     }
     const v=[]
     for(let j=0;j<piece.pos.length;j+=3){
       const p=piece.pos
       v.push(worldToPanel(at(x+p[j]*a,y+p[j+1]*b,z+p[j+2]*d)))
     }
     const ix=piece.idx
     for(let i=0;i<ix.length;i+=3){
       const a=v[ix[i]],b=v[ix[i+1]],c=v[ix[i+2]]
       if(max(a[2],b[2],c[2])<.0001)continue
       body.push(triangle(a,b,c,'fitting-'+kind))
       materialTriangles++
     }
     mounted++
   })
 }
}
// A blank line of sight through the signed host may still face a
// neighbour. Rank the three rays to each seat by conservative safety
// envelopes before choosing the live captures. This is an advisory
// camera filter, separate from the strict physical occlusion test.
const survey=region===0?(await library('../port/layout.ts')).footprints:
 region===1?(await library('../copper/plan.ts')).planCopper():
 (await library('../port/arcticPlan.ts')).arcticBounds
function outside(eye,at){
 let score=0
 for(const [x,z,u,v,h] of survey){
   if(min(eye[1],at[1])>base+h+1.7||abs(at[0]-x)<=u+.8&&abs(at[2]-z)<=v+.8)continue
   if(abs(eye[0]-x)<u&&abs(eye[2]-z)<v&&eye[1]<base+h+.2)score+=10
   let lo=0,hi=1
   for(const [i,a,b] of [[0,x-u,x+u],[1,base-3,base+h],[2,z-v,z+v]]){
     const d=at[i]-eye[i]
     if(abs(d)<1e-6){
       if(eye[i]<a||eye[i]>b)hi=-1
     }else{
       const p=(a-eye[i])/d,q=(b-eye[i])/d
       lo=max(lo,min(p,q));hi=min(hi,max(p,q))
     }
   }
   if(hi>lo)score++
 }
 return score
}
const bright=v=>'#'+v.map(a=>round(a*255).toString(16).padStart(2,'0')).join('')
let tested=0,rays=0,overlap=0,drawn=0
for(const p of panels){
 const {job,g,pose,words,u,n,w,h,rear,thickness,start,end:limit}=p
 const {pos,idx,norm}=g.g
 const priorW=job==='spur'?w*15.619/13.94:job==='bay'?13.2:w
 const priorH=job==='wing'?h*9.288/8.32:job==='boarding'?10:job==='induction'?9:h
 const fitted=b=>b.pose===pose||job==='mill'&&b.name==='Copper • overhaul 1'&&b.pose.every((v,i)=>v===pose[i])
 const prim=pose?bodies.filter(b=>b.detail==='base'&&fitted(b)):bodies.filter(b=>b.mesh===g)
 check(prim.length,'Missing host for '+job)
 const relative=v=>{const q=sub(v,p.root);return [dot(q,u),q[1],dot(q,n)]}
 const polies=[],caps=[],sample=[],copies=new Set(),planes=new Map()
 const tint=g.g.content().tint
 const collect=!atlas.has(job)&&job!=='throat'
 const token=key=>job+' '+key
 for(let j=start;j<limit;j+=3){
   const v=idx.slice(j,j+3).map(i=>relative(point(pos,i))),t=triangle(...v,j)
   polies.push(t)
   const row=words.find(w=>w.begin<=j&&j<w.end)
   const front=dot(point(norm,idx[j]),n)>.99999
   const sig=v.map(a=>clip(a,6).join(',')).sort().join('|')
   check(!copies.has(sig),token('duplicate face '+j));copies.add(sig)
   if(front&&collect)sample.push([bright(tint.slice(4*idx[j],4*idx[j]+3)),clip(v[0],4),clip(v[1],4),clip(v[2],4)])
   if(row&&front){
     const q=mul(add(add(t.a,t.b),t.c),1/3)
     caps.push(q)
     ;(row.ink??=[]).push(...v)
     continue
   }
   if(row)continue
   for(let d=0;d<3;d++)if(t.hi[d]-t.lo[d]<1e-7){
     const key=d+' '+round(t.lo[d]*1e5)+' '+Math.sign(t.n[d])
     let list=planes.get(key);if(!list)planes.set(key,list=[])
     for(const old of list)if(sameFace(t,old,d)){overlap++;check(false,token('overlap '+key+' '+t.k+' '+old.k))}
     list.push(t)
   }
 }
 if(collect)atlas.set(job,{job,w,h,priorW,priorH,faces:sample.sort((a,b)=>a[1][2]-b[1][2])})
 drawn+=polies.length
 const names=[]
 for(const {text,standard,span,rise,ink} of words){
   const line=setLine(standard,text,span,rise,true)
   check(standard===(job==='transfer'?'ice':['cargo','concourse'].includes(job)?theme:'flight'),token('authority '+text))
   assert(ink?.length,token('no caps '+text))
   const l=min(...ink.map(v=>v[0])),r=max(...ink.map(v=>v[0])),b=min(...ink.map(v=>v[1])),t=max(...ink.map(v=>v[1]))
   check(abs(r-l-line.width)<1e-5&&max(abs(r),abs(l))<w*.5&&max(abs(b),abs(t))<h*.5,token('squeezed '+text))
   names.push([text,+((r-l)/(t-b)).toFixed(3),+((t-b)).toFixed(3)])
 }
 const ranges=[]
 for(const {name,pose:seat,mesh,detail} of prim){
   const local=v=>pose?relative(end(seat,v)):relative(v)
   const out=q=>{
     const r=add(p.root,add(mul(u,q[0]),add([0,q[1],0],mul(n,q[2]))))
     const v=pose?r:end(seat,r)
     if(!name.startsWith('Quays • '))v[1]+=base
     return clip(v)
   }
   const body=[],shell=mesh.g,index=shell.idx
   const pts=Array.from({length:shell.pos.length/3},(_,i)=>local(point(shell.pos,i)))
   for(let j=0;j<index.length;j+=3){
     if(g===mesh&&j>=start&&j<limit)continue
     const a=pts[index[j]],b=pts[index[j+1]],c=pts[index[j+2]]
     if(max(a[2],b[2],c[2])< -rear-.03||min(a[2],b[2],c[2])>w*1.6||
        max(a[0],b[0],c[0])< -w*.77||min(a[0],b[0],c[0])>w*.77||
        max(a[1],b[1],c[1])< -h*.83||min(a[1],b[1],c[1])>h*.83)continue
     body.push(triangle(a,b,c,j))
   }
   // Cast back to the actual hall shell through the shoe webs.
   const anchors=job==='throat'||job==='booster'?1:max(3,Math.ceil(w/13.7))
   let fastened=0
   for(let j=0;j<anchors;j++){
     const x=anchors===1?0:w*.903*(j/(anchors-1)-.5)
     const o=[x,0,.005],d=[0,0,-max(thickness,rear)-.015]
     if(body.some(t=>cast(o,d,t)<1))fastened++
   }
   check(fastened>=min(2,anchors),token('unseated '+name+' '+fastened+'/'+anchors))
   attachments(mesh,seat,pose,relative,w,h,body)
   launch(job,seat,relative,w,h,body)
   const guards=body.concat(polies).filter(t=>t.hi[2]>.0001)
   const options=[]
   for(const [dx,dy,zoom] of [[0,0,1.01],[-.32,-.272,1.127],[.34,.301,1.13]]){
     const eye=[w*dx,h*dy,max(w,h*1.931)*zoom],target=[0,0,.044]
     let blocked=0
     let first
     for(const q of caps){
       const ray=sub(q,eye),end=1-.0003/hypot(...ray)
       const hit=guards.find(t=>inside(t,eye,q)&&cast(eye,ray,t)<end)
       if(hit){blocked++;first??=[hit.k,clip(q,3),clip(hit.a,3)]}
     }
     if(first&&!dx)console.log('shade',job,JSON.stringify(first))
     rays+=caps.length
     options.push({blocked,from:out(eye),at:out(target)})
   }
   check(!options[0].blocked,token('axis blocked '+detail+' '+options.map(q=>q.blocked)+'/'+caps.length))
   check(options.some(q=>!q.blocked),token('no lens'))
   ranges.push(options.map(q=>q.blocked))
   for(const q of options)q.near=outside(q.from,q.at)
   const best=[options[1],options[2],options[0]].filter(q=>!q.blocked).sort((a,b)=>a.near-b.near)[0]
   if(best&&detail===(job==='bay'?'close':'base')&&job!=='throat'){
     const {from,at}=best
     const fov=job==='exchange'?.928:.758
     views.push({name:town+'-plate-'+job,from,at,fov,metric:true,wait:168,near:best.near})
   }
   tested++
 }
 console.log(job,JSON.stringify({words:names,span:clip([w,h],3),priorStretch:+(priorW*.95/(priorH*.96)).toFixed(3),
   geometry:polies.length,angles:ranges}))
}
const selected=new Map()
for(const v of views)if((selected.get(v.name)?.near??Infinity)>v.near)selected.set(v.name,v)
const unique=Array.from(selected.values(),({near,...shot})=>{
 if(near)console.log('envelope warning',shot.name,near)
 return shot
})
writeFileSync('aircounter.json',JSON.stringify(unique,null,2)+'\n')
writeFileSync('airmodels.json',JSON.stringify(Array.from(atlas.values())))
console.log('close fittings',mounted,'forward faces',materialTriangles,'external launch faces',neighbours)
console.log(theme,'faces',tested,'drawing triangles',drawn,'rays',rays,'overlap',overlap,'views',unique.length,'flags',flags.length)
if(flags.length)process.exitCode=1
