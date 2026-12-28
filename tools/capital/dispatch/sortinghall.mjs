// Hosted geometry and line-of-sight proof, no application or scene bootstrap.
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}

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



const themes=['alpine','ice','badlands']

const {postOffice}=await library('courtyards/postOffice.ts')
const {mailDraw}=await library('courtyards/postDraw.ts')
const {commons}=await library('../urban/commons.ts')
const {postWalk,postTransfer,postService,postSockets,beltWalk}=await library('courtyards/postSurvey.ts')
const W=532,H=303,gap=5,tiles=[]
const flags=new Set(),costs=[[],[],[]]
let tag,draws=0,contacts=0,sweeps=0
const fault=s=>flags.add(tag+' '+s)
const fmt=p=>p.map(x=>+x.toFixed(3)).join(',')
async function shot(tiles,row,col,t,eye,aim,focal){
  const {data}=image(t,eye,aim,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function tile(tiles,count,name){
  const create={width:6*W+5*gap,height:count*H+(count-1)*gap,channels:3,background:'#20272d'}
  await sharp({create}).composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(name)
}


function shape(w,record){
  const g=w.g,parts=record()
  for(const p of parts){
    p.low.fill(Infinity);p.high.fill(-Infinity)
    for(let n=3*p.start;n<3*p.end;n++){
      p.low[n%3]=Math.min(p.low[n%3],g.pos[n])
      p.high[n%3]=Math.max(p.high[n%3],g.pos[n])
    }
  }
  for(const hit of skins(g,parts))fault('overlap '+hit)
  for(const group of islands(g,parts))fault('joint '+group.length+' '+group.slice(0,2).map(who).join(' '))
  for(let k=0;k<g.idx.length;k+=3) {
    const ids=g.idx.slice(k,k+3),[a,b,c]=ids.map(i=>point(g.pos,i))
    const n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n)
    if(size<1e-10||ids.some(i=>dot(n,point(g.norm,i))>-.41*size))fault('winding '+fmt(a))
    if(a[0]<6.02||a[0]>33.26||a[1]<0||a[1]>5.519||a[2]<36.72||a[2]>46.0001)fault('envelope '+fmt(a))
  }
}
function paths(g){
  const solids=[],pos=g.pos
  for(let i=0;i<g.idx.length;i+=3){
    const tri=g.idx.slice(i,i+3).map(i=>point(pos,i))
    const x=tri.map(q=>q[0]),y=tri.map(q=>q[1]),z=tri.map(q=>q[2])
    const l=Math.min(...x),r=Math.max(...x),b=Math.min(...z),f=Math.max(...z)
    if(r<5||l>39||f<35.8||Math.min(...y)>3.33)continue
    solids.push({tri,l,r,b,f,lo:Math.min(...y),hi:Math.max(...y)})
  }
  function probe(p,r,h){
    const [x,y,z]=p
    let top=-Infinity
    for(const q of solids){
      if(q.r<x-r||q.l>x+r||q.f<z-r||q.b>z+r)continue
      if(q.lo<y+h&&q.hi>y+.132&&clip(q.tri,[x-r,x+r,y+.132,y+h,z-r,z+r]))
        fault('obstructed '+fmt(q.tri[0])+' at '+fmt(p))
      if(x<q.l-1e-6||x>q.r+1e-6||z<q.b-1e-6||q.lo>y+.11)continue
      const [a,b,c]=q.tri,u=sub(b,a),v=sub(c,a)
      const det=u[0]*v[2]-u[2]*v[0]
      if(Math.abs(det)<1e-9)continue
      const k=((x-a[0])*v[2]-(z-a[2])*v[0])/det
      const j=((z-a[2])*u[0]-(x-a[0])*u[2])/det
      if(k>=-1e-6&&j>=-1e-6&&k+j<=1.000001)top=Math.max(top,a[1]+u[1]*k+v[1]*j)
    }
    if(Math.abs(top-y)>.024)fault('bearing '+fmt([x,y,z,top]))
    contacts++
  }
  const p=postSockets
  for(const path of [[...postWalk,p.balance],postTransfer,beltWalk,[...postService,p.service]])for(let k=1;k<path.length;k++){
    const a=path[k-1],v=sub(path[k],a),n=Math.ceil(Math.hypot(...v)/.222)
    for(let i=0;i<=n;i++)probe(a.map((x,j)=>x+i/n*v[j]),.391,2.153)
  }
  for(const x of [34.216,35.784])for(const v of [39.541,41.941])probe([x,.044,v],.05,.198)
  for(let i=0;i<20;i++){
    const z=38.36+i*.39
    probe([35,Math.min(.044,(46-z)*.044/1.716),z],1.252,2.762)
    sweeps++
  }
}

// Sample the visible surface of the dispatch wing in each drawing.
// Climates must actually change its profile rather than just its paint.
const frontage=[[],[],[]],changes=[]
function sample(g){
  const nx=47,ny=37,x0=25.517,y0=.589,step=.074
  const field=new Float64Array(nx*ny)
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(k=>point(g.pos,k))
    if(Math.max(a[2],b[2],c[2])<44)continue
    const u=sub(b,a),v=sub(c,a)
    const d=u[0]*v[1]-u[1]*v[0]
    if(Math.abs(d)<1e-10)continue
    const x1=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-x0)/step))
    const x2=Math.min(nx-1,Math.floor((Math.max(a[0],b[0],c[0])-x0)/step))
    const y1=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-y0)/step))
    const y2=Math.min(ny-1,Math.floor((Math.max(a[1],b[1],c[1])-y0)/step))
    for(let j=y1;j<=y2;j++)for(let k=x1;k<=x2;k++){
      const x=x0+k*step-a[0],y=y0+j*step-a[1]
      const r=(x*v[1]-y*v[0])/d,t=(y*u[0]-x*u[1])/d
      if(r>=0&&t>=0&&r+t<=1)field[nx*j+k]=Math.max(field[nx*j+k],a[2]+r*u[2]+t*v[2])
    }
  }
  if(Math.min(...field)<44)fault('missing dispatch wall')
  return field
}
for(const [row,theme] of themes.entries())for(const level of [0,1,2]){
  const w=new Works(),log=capture(w)
  tag=theme+'/'+level
  postOffice(w,theme,level)
  draws++
  shape(w,log)
  frontage[level].push(sample(w.g))
  costs[level].push(w.g.idx.length/3)
  if(!level)continue
  const x=new Works()
  commons(x,theme,4,level,3)
  postOffice(x,theme,level)
  paths(x.g)
  if(level===2){
    const a=x.g
    await shot(tiles,row,0,a,[22.97,2.665,59.81],[17,2.72,43.211],.484)
    await shot(tiles,row,1,a,[12.72,1.9,52.31],[11.85,2.818,44.53],.643)
    await shot(tiles,row,2,a,[10.29,1.844,43.33],[15.84,1.446,39.711],.462)
    await shot(tiles,row,5,a,[25.311,1.88,50.023],[27.152,2.212,44.413],.542)
    await shot(tiles,row,4,a,[11.16,1.77,45.412],[10.861,1.54,40.218],.467)
    await shot(tiles,row,3,a,[33.48,1.81,39.366],[27.32,1.461,41.514],.536)
  }
}
for(const [level,profiles] of frontage.entries())for(let k=0;k<3;k++){
  const a=profiles[k],b=profiles[(k+1)%3]
  let n=0
  for(let j=0;j<a.length;j++)if(Math.abs(a[j]-b[j])>.112)n++
  if(n<a.length*.22)fault('repeated dispatch depth '+level+'/'+k+' '+n)
  changes.push(Math.round(100*n/a.length))
}
assert.equal(typeof mailDraw,'function')
await tile(tiles,3,process.argv[2]??'sorting.jpg')
console.log({draws,contacts,sweeps,changes,costs,flags:flags.size})
for(const msg of [...flags].slice(0,125))console.log(msg)
assert.equal(flags.size,0)
