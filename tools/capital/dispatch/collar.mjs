// Hosted Node 24. Same city plan and installed Piece at all three
// resident levels. The hosted-only switch compares the exact predecessor.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const hook=registerHooks({load(url,ctx,next){
  const f=next(url,ctx)
  if(url!==new URL('citykit/roadlights/bootWeather.ts',root).href)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const tag='if(!lod)return'
  assert.ok(src.includes(tag))
  return {...f,source:src.replace(tag,'if(!lod||!globalThis.__collar)return')}
}})
const {inventory,furnish}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
const {hypot}=Math
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw.site?.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]],range=theme==='alpine'
const [ward,i]=[city.wards[range?202:0],range?202:0]
const kit=inventory(theme)
const seats=furnish(ward,city,kit).filter(a=>a.piece===kit.lighting)
const camera={from:[-3472.12342,361.65,2582.94615],at:[-3466.350703503078,364.17,2602.580592804576],fov:1.018}
const origin=camera.from,aim=camera.at
const cos=[1,0,-1,0],sin=[0,1,0,-1]
const digits=a=>a.map(x=>+x.toFixed(5))
function position(w,a){
  const [wx,wz,,,floor,,c,s]=w
  const x=wx+c*a.x+s*a.z,z=wz-s*a.x+c*a.z,y=floor+a.y
  const C=c*cos[a.turn]-s*sin[a.turn],S=c*sin[a.turn]+s*cos[a.turn]
  const place=([u,v,d])=>[x+u*C+d*S,y+v,z-u*S+d*C]
  const local=([u,v,d])=>[(u-x)*C-(d-z)*S,v-y,(u-x)*S+(d-z)*C]
  return {id:a.piece.id,p:a.piece,place,local,from:local(origin),at:local(aim)}
}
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



// Segment tests include the underlying pole and retaining hardware, not
// just the drain. Probe both side returns and both edges of the open slot.
function obstruction(g,from,to){
  const d=sub(to,from)
  for(let i=0;i<g.idx.length;i+=3) {
    const a=point(g.pos,g.idx[i])
    if(a[1]>1.4)continue
    const b=point(g.pos,g.idx[i+1]),c=point(g.pos,g.idx[i+2])
    const u=sub(b,a),v=sub(c,a),k=cross(d,v),det=dot(u,k)
    if(Math.abs(det)<1e-13)continue
    const q=sub(from,a),s=dot(q,k)/det
    if(s<0||s>1)continue
    const f=cross(q,u),t=dot(d,f)/det,r=dot(v,f)/det
    if(t>=0&&t+s<=1&&r>=0&&r<=1)return {i,a,b,c,from,to}
  }
}

const kitDraw=(lod,enable)=>{
  globalThis.__collar=enable
  const w=new Works()
  if(lod===0)kit.lighting.far(w)
  else kit.lighting.build(w,lod===2)
  return w.g
}
const rows=[],views=[],sheets=[]
let flow=0
for(const lod of [0,1,2]){
  const before=kitDraw(lod,false),after=kitDraw(lod,true)
  const gain=(after.idx.length-before.idx.length)/3
  console.log(theme,lod,{baseline:before.idx.length/3,gain})
  if(!range||!lod){
    for(const key of ['pos','idx','norm','tint','uv','finish'])assert.deepEqual(after[key],before[key],key)
    continue
  }
  assert.ok(gain>150&&gain<=[0,420,1320][lod])
  for(const s of [-1,1])for(const x of [-.004,0,.004])for(const z of [.062,.075,.088]){
    const path=[[.30,.517],[.30,.464],[.30,.335],[.412,.188],[.414,.073],[.414,.004]]
    for(let i=1;i<path.length;i++){
      const [a,b]=[path[i-1],path[i]].map(([u,v])=>[s*(u+x),v,z])
      const hit=obstruction(after,a,b)
      assert.ok(!hit,JSON.stringify(hit))
      flow++
    }
  }
  for(const hand of [-1,1]){
    const hit=obstruction(after,[.48*hand,.142,.016],[.4*hand,.142,.016])
    assert.ok(hit,'missing retainer')
  }
  rows.push({before,after,lod})
}
console.log({theme,ward:i,n:seats.length,flow})
if(range) {
  assert.ok(seats.length>0)
  const scene=seats.map(seat=>{
    const inst=position(ward,seat)
    const f=unit(sub(inst.at,inst.from)),r=unit(cross(f,[0,1,0])),up=unit(cross(r,f))
    const q=sub([0,.29,0],inst.from),z=dot(q,f)
    const lens=.5*765/Math.tan(camera.fov/2)
    const x=680+dot(q,r)*lens/z,y=382.5-dot(q,up)*lens/z
    const inFrame=z>0&&x>=0&&y>=0&&x<1360&&y<765
    return {seat,inst,d:hypot(...inst.from),inFrame,pixel:digits([x,y])}
  }).sort((l,r)=>l.d-r.d)
  const picked=scene.find(a=>a.inFrame&&a.seat.z>0&&a.seat.turn===2)??scene.find(a=>a.seat.turn===2)??scene[0]
  for(const a of scene.filter(a=>a.d<90))console.log({x:a.seat.x,z:a.seat.z,turn:a.seat.turn,d:+a.d.toFixed(2),pixel:a.pixel,inFrame:a.inFrame,picked:a===picked})
  const {after,before}=rows.at(-1)
  const cameras=[
    ['range-lantern-pedestal',[-1.68,1.41,-1.277],[0,.592,0],1.005],
    ['range-lantern-return',[-1.218,.729,-.236],[-.309,.37,.041],.991],
    ['range-lantern-foot',[.866,.482,1.093],[0,.23,.18],1.101]
  ]
  for(const [col,[name,from,at,focal]] of cameras.entries()){
    const pixels=[]
    for(const [row,m] of [before,rows[0].after,after].entries()){
      const {depth}=image(m,from,at,focal,W,H)
      pixels.push(depth)
      await shot(sheets,row,col,m,from,at,focal)
    }
    const changes=pixels.slice(1).map(d=>d.reduce((n,z,i)=>n+Number(z+.0012<pixels[0][i]),0))
    console.log(name,changes)
    assert.ok(changes.every(n=>n>250))
    views.push({name,metric:true,wait:165,from:digits(picked.inst.place(from)),at:digits(picked.inst.place(at)),fov:2*Math.atan(.5*765/(1360*focal))})
  }
  await plate(sheets,3,3,'collar.jpg')
  writeFileSync('collar.json',JSON.stringify(views,null,2))
}
