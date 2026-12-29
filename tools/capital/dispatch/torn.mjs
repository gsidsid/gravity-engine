// Host-only. Reuse scene calls and lens poses for the two live cinema
// wards. Compare the same projection with and without edge hardware.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {skins} from '../terrace/skins.mjs'
import {capture} from '../terrace/check.mjs'
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const spans=[]
globalThis.__settling=(name,draw,args)=>{
  const t=args[0],lo=t.idx.length,a=t.pos.length/3
  draw(...args)
  if(t.idx.length>lo)spans.push({name,lo,hi:t.idx.length,a,b:t.pos.length/3})
}
const hook=registerHooks({load(url,context,next){
  const a=next(url,context)
  if(!url.endsWith('/kerbs/settling.ts'))return a
  let s=Buffer.from(a.source).toString()
  for(const name of ['toe','windrow','spent']){
    const decl='export function '+name+'('
    assert.ok(s.includes(decl))
    s=s.replace(decl,'function draw_'+name+'(')+'\nexport function '+name+'(...args){return globalThis.__settling("'+name+'",draw_'+name+',args)}\n'
  }
  return {...a,source:s}
}})
const {forecourt}=await library('layers/forecourt.ts')
const {address}=await library('../urban/chart.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {arcade}=await library('fitout/supports.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {accessLots,plotPoint,circulation}=await library('access/routes.ts')
const {setback}=await library('../urban/pavement/survey.ts')
hook.deregister()
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw),mask=sills(city)
const theme=['alpine','badlands','ice'][city.gate[6]]
const cameras={
  alpine:[202,[-3472.12342,361.65,2582.94615],[-3466.350703503078,364.17,2602.580592804576]],
  badlands:[425,[1072.8922,361.65,5514.84349],[1091.427048645826,364.17,5506.166221669683]],
  ice:[298]
}
const [index,eye,aim]=cameras[theme],w=city.wards[index]
const [wx,wz,u,v,y,,c,s,from,count,use,seed]=w
const local=([a,b,d])=>[(a-wx)*c-(d-wz)*s,b-y,(a-wx)*s+(d-wz)*c]
const kit=inventory(theme),lots=accessLots(raw,w)
const world=([x,h,z])=>[wx+x*c+z*s,y+h,wz-x*s+z*c]
const origin=theme==='ice'?[0,1.65,0]:local(eye)
const {min,max,hypot,abs}=Math
const digits=a=>a.map(q=>+q.toFixed(4))
const cos=[1,0,-1,0],sin=[0,1,0,-1]
const point=(arr,k)=>[arr[3*k],arr[3*k+1],arr[3*k+2]]
// Clip triangles which cross the near plane. The survey cameras are
// often indoors. Dropping a whole triangle when one corner is behind
// the camera can delete a ceiling, wall or entire pavement cell.
function cropped(mesh,eye,forward){
  const n=mesh.pos.length/3,depth=new Float64Array(n)
  for(let i=0;i<n;i++)depth[i]=dot(sub(point(mesh.pos,i),eye),forward)-.047
  const t={pos:Array.from(mesh.pos),norm:Array.from(mesh.norm),tint:Array.from(mesh.tint),
    finish:Array.from(mesh.finish),idx:[]}
  const add=(i,j)=>{
    const d=depth[i]/(depth[i]-depth[j])
    const key=t.pos.length/3
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2]]){
      const data=t[name]
      for(let k=0;k<size;k++)data.push(data[i*size+k]*(1-d)+data[j*size+k]*d)
    }
    return key
  }
  for(let k=0;k<mesh.idx.length;k+=3){
    const a=mesh.idx[k],b=mesh.idx[k+1],c=mesh.idx[k+2]
    if(depth[a]>=0&&depth[b]>=0&&depth[c]>=0){t.idx.push(a,b,c);continue}
    if(depth[a]<0&&depth[b]<0&&depth[c]<0)continue
    const p=[a,b,c],ring=[]
    for(let j=0;j<3;j++){
      const l=p[j],r=p[(j+1)%3]
      if(depth[l]>=0)ring.push(l)
      if((depth[l]<0)!==(depth[r]<0))ring.push(add(l,r))
    }
    for(let j=2;j<ring.length;j++)t.idx.push(ring[0],ring[j-1],ring[j])
  }
  return t
}
function image(source,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const g=cropped(source,from,f)
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')




const W=687,H=387,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}



const scene={pos:[],norm:[],idx:[],tint:[],finish:[]},prior=[]
const groups=[],problems=[]
const fail=(...a)=>{problems.push(a);if(problems.length<12)console.log('ISSUE',...a)}
const live=theme!=='ice'
const first=theme==='alpine'?'range':'copper'
function place(x,z,k=0){
  return ([u,h,v])=>[x+u*cos[k]+v*sin[k],h,z-u*sin[k]+v*cos[k]]
}
function add(id,pose,fn,active=true){
  spans.length=0
  const w=new Works(),done=capture(w),g=w.g
  fn(w)
  const parts=done()
  if(spans.length){
    for(const part of parts)if(spans.some(q=>part.start>=q.a&&part.end<=q.b))part.method='NEW '+part.method
    for(const hit of skins(g,parts))if(hit.includes('NEW '))fail(id,'skin',hit)
    if(!live||!active)fail(id,'unexpected change')
  }
  if(!active||!live)return
  const p0=pose([0,0,0])
  const base=scene.pos.length/3
  const append=(i)=>{
    scene.pos.push(...pose(point(g.pos,i)))
    scene.norm.push(...sub(pose(point(g.norm,i)),p0))
    scene.finish.push(g.finish[2*i],g.finish[2*i+1])
    scene.tint.push(...g.tint.slice(4*i,4*i+4))
  }
  for(let i=0;i<g.pos.length/3;i++)append(i)
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3),patch=spans.find(s=>s.lo<=j&&j<s.hi)
    scene.idx.push(base+a,base+b,base+c)
    if(!patch){prior.push(base+a,base+b,base+c);continue}
    const [p,q,r]=[a,b,c].map(i=>point(g.pos,i))
    const normal=cross(sub(r,p),sub(q,p))
    if(hypot(...normal)<1e-9||dot(normal,point(g.norm,a))<=0)fail(id,'winding',p,q,r)
    if([a,b,c].some(i=>[70,71].includes(g.finish[2*i+1])))fail(id,'stock')
    if(patch.name==='toe'&&[p,q,r].some(([x])=>abs(x)<3.2))fail(id,'door')
    if(patch.name==='windrow'&&[p,q,r].some(([x,y,z])=>abs(z)<way+.13||abs(z)>way+.284||y>.037))fail(id,'kerb',p)
    if(patch.name==='spent'&&id==='kiosk-flask-credit'&&[p,q,r].some(([x])=>x>-.622))fail(id,'lever')
  }
  for(const p of spans){
    const center=[0,0,0],a=p.a+base,b=p.b+base
    let low=Infinity,high=-Infinity
    const cost=(p.hi-p.lo)/3
    for(let i=a;i<b;i++){
      const v=point(scene.pos,i)
      low=min(low,v[1]);high=max(high,v[1])
      for(let j=0;j<3;j++)center[j]+=v[j]/(b-a)
    }
    const floor=id==='shopfront-stencil-trade'?.011:0
    const seal=p.name==='toe'&&id==='f94'
    if(abs(low-floor)>1e-6||high>(seal?.282:.07)||cost>110)fail(id,'cost or height',cost,low,high)
    // Only wall-applied remnants and contact rubs may rise over the
    // floor band. The rear edge of each is let into the ticket pier.
    for(let j=p.a;j<p.b;j++){
      const [x,y,z]=point(g.pos,j)
      if(y<=.07)continue
      const distance=z-19.94308-(theme==='badlands'?.6545:.6115)
      if(!seal||Math.abs(x+5.081)>.398||distance<-.004||distance>(theme==='badlands'?.072:.043))
        fail(id,'seal away from post',x,y,z)
    }
    groups.push({id,kind:p.name,center,a,b,floor,cost,d:hypot(...sub(center,origin))})
  }
}
add('road',place(0,0),g=>paving(g,theme,u,v,mask[index],false,use-4,lots,seed))
const plots=[]
for(let j=from;j<from+count;j++) {
  const a=address(city,j),[x,z,,,h,f,k,t]=a
  if(f!==94||k!==0)continue
  plots.push(j)
  for(const lod of [1,2])add('f94',place(x,z,t),w=>{
    const b=site(buildingWorks(w,theme),theme,4,lod)
    passage(b)
  },lod===2)
}
const active=['kiosk-flask-credit','shopfront-stencil-trade']
for(const seat of furnish(w,city,kit)){
  const {piece:p,x,z,turn}=seat
  if(seat.y||hypot(x-origin[0],z-origin[2])>15)continue
  const near=active.includes(p.id)
  add(p.id,place(x,z,turn),g=>{p.build(g,near);forecourt(g,theme,p,near)})
  if(near)add(p.id,place(x,z,turn),g=>forecourt(g,theme,p,false),false)
}
console.log({theme,index,plots,hero:groups.map(g=>[g.id,g.kind,digits(g.center),g.cost]),triangles:scene.idx.length/3})
if(!live){
  assert.equal(problems.length,0)
  console.log('ice pavement and street untouched')
  process.exit(0)
}

// Only horizontal surfaces at the true support datum can seat a grain,
// card or retaining strip. Check all low vertices, in actual ward space.
let checked=0
for(const g of groups){
  const rows=[]
  for(let i=0;i<prior.length;i+=3){
    const a=point(scene.pos,prior[i]),b=point(scene.pos,prior[i+1]),c=point(scene.pos,prior[i+2])
    if(abs(a[1]-g.floor)+abs(b[1]-g.floor)+abs(c[1]-g.floor)>1e-6)continue
    if([0,2].some(k=>min(a[k],b[k],c[k])>g.center[k]+1.12||max(a[k],b[k],c[k])<g.center[k]-1.12))continue
    const u=b[0]-a[0],v=b[2]-a[2],p=c[0]-a[0],r=c[2]-a[2],D=u*r-v*p
    if(abs(D)>1e-10)rows.push([a,u,v,p,r,D])
  }
  for(let i=g.a;i<g.b;i++){
    const [x,y,z]=point(scene.pos,i)
    if(abs(y-g.floor)>1e-6)continue
    const hit=rows.some(([a,u,v,p,r,D])=>{
      const dx=x-a[0],dz=z-a[2]
      const s=(dx*r-dz*p)/D,t=(dz*u-dx*v)/D
      return s>=-1e-5&&t>=-1e-5&&s+t<=1.00001
    })
    checked++
    if(!hit)fail(g.id,'unseated',digits([x,y,z]))
  }
}

const old={...scene,idx:prior},sheets=[],views=[]
const pick=groups.filter(g=>g.kind==='windrow'||g.kind==='toe'||g.id==='shopfront-stencil-trade').sort((l,r)=>l.d-r.d)
const targets=[pick.find(g=>g.kind==='toe'),pick.find(g=>g.kind==='windrow')]
if(theme==='badlands')targets.push(pick.find(g=>g.kind==='spent'))
const sign=theme==='alpine'?1:-1
const checkShots=[['street',origin,local(aim),.5*765/(1360*Math.tan(1.018/2))]]
for(const g of targets){
  assert.ok(g,'no camera candidate')
  const [x,y,z]=g.center
  const delta=g.kind==='toe'?[1.27,.719,-1.486]:g.kind==='spent'?[1.056,.855,.94]:[-.871,.443,.917]
  const eye=[x+sign*delta[0],y+delta[1],z+sign*delta[2]]
  checkShots.push([g.kind,eye,g.center,g.kind==='toe'?1.25:1.32])
}
for(const [col,[key,from,target,focal]] of checkShots.entries()){
  const data=[]
  for(const [row,g] of [old,scene].entries()){
    const {data:rgb,depth}=image(g,from,target,focal,1360,765)
    const input=await sharp(rgb,{raw:{width:1360,height:765,channels:3}}).resize(W,H).png().toBuffer()
    sheets.push({input,left:(W+gap)*col,top:(H+gap)*row})
    data.push(depth)
  }
  const hits=data[1].reduce((n,z,i)=>n+Number(z+.0008<data[0][i]),0)
  console.log(key,{changedPixels:hits})
  if(hits<(col===0?8:110))fail(key,'low visibility',hits)
  if(col)views.push({name:first+'-settling-'+key,from:digits(world(from)),at:digits(world(target)),fov:2*Math.atan(.5*765/(1360*focal)),metric:true,wait:144})
}
await plate(sheets,2,checkShots.length,'settling.jpg')
writeFileSync('settling.json',JSON.stringify(views,null,2))
console.log({theme,checked,issues:problems.length})
assert.equal(problems.length,0)
