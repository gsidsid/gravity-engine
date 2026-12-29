// Hosted Node 24. Resolve actual nearby furnishings under the pixels of
// the #255 Copper client photograph. Work in the same 16:9 frustum.
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture, examine } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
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
  const projected=[],pixel=new Int32Array(depth.length).fill(-1)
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
      depth[j]=z;pixel[j]=ids[0]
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
  return {data,depth,pixel}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')




const W=473,H=412,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const {streetPlan}=await library('projectors/plan.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw.site?.capital??raw)
const assertCopper=city.gate[6]===1
const names=['shopfront-stencil-trade','kiosk-flask-credit']
const camera={from:[1072.8922,361.65,5514.84349],at:[1091.427048645826,364.16999999999996,5506.166221669683],fov:1.018}
const lens=.5*(765/1360)/Math.tan(camera.fov/2)
const origin=camera.from,aim=camera.at
const {abs,hypot,max,min}=Math
const digits=(a,n=4)=>a.map(x=>+x.toFixed(n))
const cos=[1,0,-1,0],sin=[0,1,0,-1]
const live=[]
function position(w,a){
  const [wx,wz,,,floor,,c,s]=w
  const x=wx+c*a.x+s*a.z,z=wz-s*a.x+c*a.z,y=floor+a.y
  const C=c*cos[a.turn]-s*sin[a.turn],S=c*sin[a.turn]+s*cos[a.turn]
  const place=([u,v,d])=>[x+u*C+d*S,y+v,z-u*S+d*C]
  const local=([u,v,d])=>[(u-x)*C-(d-z)*S,v-y,(u-x)*S+(d-z)*C]
  return {id:a.piece.id,p:a.piece,place,local,from:local(origin),at:local(aim)}
}
const colors=(g,t)=>{
  const i=t*4
  return [g.tint[i],g.tint[i+1],g.tint[i+2]].map(q=>Math.round(q*255))
}
function sample(caption,scene,px,py){
  let best=Infinity,match
  for(const {id,frame,w,at,from,parts} of scene){
    const k=Math.floor(px)+Math.floor(py)*1360
    if(frame.depth[k]>=best)continue
    best=frame.depth[k]
    const f=unit(sub(at,from)),r=unit(cross(f,[0,1,0])),up=unit(cross(r,f))
    const coord=digits(from.map((x,j)=>x+best*(f[j]+r[j]*(px+.5-680)/(lens*1360)+up[j]*(382.5-py-.5)/(lens*1360))))
    const i=frame.pixel[k],part=parts.find(p=>p.start<=i&&i<p.end)
    match={id,coord,part:part&&who(part),rgb:colors(w.g,i),stock:w.g.finish[i*2+1],z:+best.toFixed(4)}
  }
  console.log(caption,px,py,match?JSON.stringify(match):'-')
  return match
}
async function liveFrame(){
  const kit=inventory('badlands')
  const [ward,i]=city.wards.map((w,i)=>{
    const [x,z,u,v,y,,c,s]=w
    const a=(origin[0]-x)*c-(origin[2]-z)*s,b=(origin[0]-x)*s+(origin[2]-z)*c
    return [w,i,hypot(max(0,abs(a)-u),max(0,abs(b)-v),y+1.65-origin[1])]
  }).sort((l,r)=>l[2]-r[2])[0]
  console.log('ward',i)
  const scene=[]
  const merged={pos:[],idx:[],norm:[],tint:[],finish:[]}
  for(const seat of furnish(ward,city,kit)){
    const p=seat.piece
    const item=position(ward,seat)
    if(hypot(...item.from)>8+p.width*.5||seat.y>2)continue
    const w=new Works(),all=capture(w),g=w.g
    const fine=names.includes(item.id)
    p.build(w,fine)
    forecourt(w,'badlands',p,fine)
    const frame=image(g,item.from,item.at,lens,1360,765)
    const cost=g.idx.length/3
    console.log('near',item.id,digits(item.from),digits(item.at),cost)
    if(names.includes(item.id))live.push(item)
    const p0=item.place([0,0,0]),base=merged.pos.length/3
    for(let i=0;i<g.pos.length/3;i++){
      merged.pos.push(...sub(item.place(point(g.pos,i)),origin))
      merged.norm.push(...sub(item.place(point(g.norm,i)),p0))
    }
    for(const q of g.idx)merged.idx.push(base+q)
    for(const q of g.tint)merged.tint.push(q)
    for(const q of g.finish)merged.finish.push(q)
    scene.push({...item,w,frame,parts:all()})
  }
  for(const [px,py] of [[750,594],[784,675],[748,556],[736,477],[713,495],[1130,547],[1160,598],[1270,455],[1230,533]])
    sample('pixel',scene,px,py)
  const photo=image(merged,[0,0,0],sub(aim,origin),lens,1360,765)
  await sharp(photo.data,{raw:{width:1360,height:765,channels:3}}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('press.jpg')
  const metrics=[]
  for(const [l,t,r,b] of [[698,559,873,741],[681,444,824,557],[1086,437,1322,718]]){
    const avg=[],lit=[],ids=new Set(),stocks=new Set()
    for(let j=t;j<b;j++)for(let i=l;i<r;i++){
      const k=i+j*1360
      let best=Infinity,g,n,id
      for(const a of scene)if(a.frame.depth[k]<best){
        best=a.frame.depth[k];g=a.w.g;n=a.frame.pixel[k];id=a.id
      }
      if(!g||n<0||n>=g.pos.length/3)continue
      const [x,y,z]=colors(g,n)
      avg.push((x*.2126+y*.7152+z*.0722)/255)
      ids.add(id)
      const m=g.finish[n*2+1]
      if(m===70)lit.push(m)
      stocks.add(m)
    }
    metrics.push({l,t,r,b,coverage:avg.length,avg:+(avg.reduce((v,a)=>v+a,0)/max(1,avg.length)).toFixed(4),
      emissions:lit.length,ids:[...ids],stocks:[...stocks]})
  }
  console.log('meter',JSON.stringify(metrics))
  return metrics
}
const metrics=assertCopper?await liveFrame():[]

const {market}=await library('market/index.ts')
const problems=[],pictures=[],poses=[]
// The reel spins on X. Compare each static part with the full swept
// volume, not just the visible five-spoke pose in the photogram.
const {bench}=await library('market/craft.ts')
const {inkLine,endWheel,dustHood}=await library('market/printRoom.ts')
const bounds=m=>{
  const w=new Works(),p=capture(w)
  m(bench(w,'badlands',true))
  const parts=p()
  return {lo:[0,1,2].map(i=>min(...parts.map(q=>q.low[i]))),
    hi:[0,1,2].map(i=>max(...parts.map(q=>q.high[i])))}
}
const c=[-.921,1.239,.052],wheel=bounds(b=>endWheel(b,c,1))
const lead=bounds(inkLine)
// Use the rim itself for x clearance. Axle nut extends beyond it
// but is enclosed by the fixed cheek, away from the pressure lead.
const flange=(()=>{
  const w=new Works(),p=capture(w)
  endWheel(bench(w,'badlands',true),c,1)
  return p().sort((a,b)=>(b.high[1]-b.low[1])-(a.high[1]-a.low[1]))[0]
})()
const radii=wheel.hi[1]-c[1],leadGap=lead.lo[0]-flange.high[0]
if(leadGap<.035||radii<.502||radii>.504)problems.push('flange conflict '+leadGap+' '+radii)
const hoodClearance=()=>{
  const w=new Works(),parts=capture(w)
  dustHood(bench(w,'badlands',true))
  const g=w.g
  // Reserve 12 mm running clearance to outboard hinge pins on each side.
  let best=Infinity
  for(const p of parts()){
    if(p.low[0]>flange.high[0]+.012||p.high[0]<2*c[0]-flange.high[0]-.012)continue
    for(let i=0;i<g.idx.length;i+=3){
      if(g.idx[i]<p.start||g.idx[i]>=p.end)continue
      for(let j=0;j<3;j++){
        const a=sub(point(g.pos,g.idx[i+j]),c),b=sub(point(g.pos,g.idx[i+(j+1)%3]),c)
        const dy=b[1]-a[1],dz=b[2]-a[2]
        const t=max(0,min(1,-(a[1]*dy+a[2]*dz)/max(1e-15,dy*dy+dz*dz)))
        best=min(best,hypot(a[1]+dy*t,a[2]+dz*t)-radii)
      }
    }
  }
  return best
}
const headroom=hoodClearance()
if(headroom<.018)problems.push('hood collision '+headroom)
let runs=0
for(const [j,id] of names.entries()){
  const p=market.find(a=>a.id===id)
  assert(p,id)
  for(const fine of [false,true]){
    const {issues,triangles,lamps,low,high}=examine(p,'badlands',fine)
    const w=new Works(),all=capture(w),g=w.g
    p.draw(w,'badlands',fine)
    const parts=all()
    if(j===0){
      const tray=parts.find(q=>q.method==='box'&&abs((q.low[0]+q.high[0])/2+.937)<.001&&q.high[0]-q.low[0]>1)
      const trayGap=c[1]-radii-(tray?.high[1]??Infinity)
      if(trayGap<.0149)issues.push('trough collision '+trayGap)
      console.log('sweep clearance (mm) flange to hose / hood / trough',digits([leadGap*1000,headroom*1000,trayGap*1000],2))
    }
    issues.push(...skins(g,parts))
    for(const group of islands(g,parts))issues.push('detached '+group.length+' '+group.slice(0,6).map(who).join(' '))
    if(triangles>[[8300,21900],[6700,14200]][j][+fine])issues.push('cost '+triangles)
    console.log('test',id,+fine,triangles,lamps,digits(low),digits(high),issues.length)
    for(const q of issues)problems.push(id+'/'+(+fine)+' '+q)
    runs++
    if(!fine)continue
    const set=j===0?[
      [[3.17,1.334,.294],[1.017,.91,.05],.71],
      [[.427,1.765,.839],[-.866,1.331,.091],.798],
      [[2.186,2.282,3.618],[0,.869,.086],1.013]
    ]:[
      [[1.309,1.982,1.729],[.029,1.419,.066],1.471],
      [[-.932,1.238,1.634],[.011,1.122,.123],1.274],
      [[1.576,1.619,2.267],[.027,.89,.015],1.142]
    ]
    for(const [col,[eye,at,focal]] of set.entries())await shot(pictures,j,col,g,eye,at,focal)
    if(!assertCopper)continue
    const item=live.find(i=>i.id===id)
    assert(item)
    const [name,eye,at,fov]=j===0?['copper-stencil-drive',[3.296,1.481,1.371],[.324,1.026,.067],.944]:
      ['copper-recycler',[1.256,1.486,1.677],[.04,1.19,.084],.908]
    poses.push({name,from:digits(item.place(eye)),at:digits(item.place(at)),fov,metric:true,wait:132})
  }
}
await plate(pictures,2,3,'rigging.jpg')
if(assertCopper){
  poses.push({name:'copper-avenue-cinema',...camera,metric:true,wait:132})
  writeFileSync('rigViews.json',JSON.stringify(poses,null,2))
  const ref=[[30991,.255],[10809,.2464],[59178,.2569]]
  for(const [i,m] of metrics.entries()){
    const [area,base]=ref[i]
    if(m.ids.length!==1||m.ids[0]!==names[i===2?1:0]||m.emissions||m.coverage<.969*area||m.avg<base+.03)
      problems.push('frame zone '+i+' '+JSON.stringify(m))
  }
}
for(const s of problems.slice(0,40))console.log(s)
console.log({runs,issues:problems.length})
assert.equal(problems.length,0)
