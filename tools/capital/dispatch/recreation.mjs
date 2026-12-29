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

const {recreation}=await library('courtyards/recreation.ts')
const {district}=await library('../urban/commons/district.ts')
const {commons}=await library('../urban/commons.ts')
const W=418,H=261,gap=5,tiles=[]
const flags=new Set(),costs=[[],[],[]]
let tag,draws=0
const fault=s=>flags.add(tag+' '+s)
const fmt=p=>p.map(x=>+x.toFixed(3)).join(',')
async function shot(tiles,row,col,t,eye,aim,focal){
  const {data}=image(t,eye,aim,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function tile(tiles,count,name){
  const create={width:4*W+3*gap,height:count*H+(count-1)*gap,channels:3,background:'#20272d'}
  await sharp({create}).composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(name)
}


for(const [row,theme] of themes.entries())for(const level of [0,1,2]){
  const w=new Works(),log=capture(w),t=w.g,d=district(w,theme,7,level,3)
  tag=theme+'/'+level
  recreation(d)
  const parts=log()
  for(const p of parts) {
    p.low.fill(Infinity);p.high.fill(-Infinity)
    for(let n=3*p.start;n<3*p.end;n++){
      p.low[n%3]=Math.min(p.low[n%3],t.pos[n])
      p.high[n%3]=Math.max(p.high[n%3],t.pos[n])
    }
  }
  for(const hit of skins(t,parts))fault('overlap '+hit)
  const base=islands(t,parts).filter(G=>!G.some(p=>p.low[1]<=.044))
  if(level)for(const g of base)fault('joint '+g.length+' '+g.slice(0,2).map(who).join(' '))
  let area=0
  const ring=[[],[]]
  for(let k=0;k<t.idx.length;k+=3) {
    const ids=t.idx.slice(k,k+3),[a,b,c]=ids.map(i=>point(t.pos,i))
    const n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n)
    if(size<1e-10||ids.some(i=>dot(n,point(t.norm,i))>-.48*size))fault('winding '+fmt(a))
    if(a[0]<-27||a[0]>-6.75||a[1]<0||a[1]>4.22||a[2]<17||a[2]>51.33)fault('envelope '+fmt(a))
    if([a,b,c].every(p=>Math.abs(p[1]-.117)<1e-5))area+=size*.5
    if(a[1]>3.163&&a[1]<3.168&&Math.abs(a[0]+16.48)<.263&&Math.abs(Math.abs(a[2]-34.27)-12.425)<.26)
      ring[+(a[2]>34.27)].push(Math.hypot(a[0]+16.48,Math.abs(a[2]-34.27)-12.425))
  }
  if(Math.abs(area-4*9.164*16.772)>.001)fault('deck area '+area)
  if(level)for(const r of ring)if(r.length<16||Math.abs(Math.min(...r)-.227)>.004)fault('basket radius '+Math.min(...r))
  draws++
  costs[level].push(t.idx.length/3)
  if(theme==='ice'&&!w.heated?.length)fault('unheated')
  if(level===2){
    const full=new Works()
    commons(full,theme,7,level,3)
    const p=full.g
    await shot(tiles,row,0,p,[-13,3.122,58.15],[-16,1.7,33],.57)
    await shot(tiles,row,1,p,[-7.57,18.281,49.81],[-16.2,.46,34],.441)
    await shot(tiles,row,2,p,[-13.681,2.462,43.878],[-16.52,3.365,47.11],.584)
    await shot(tiles,row,3,p,[-23.128,1.674,39.493],[-26.62,.782,36.93],.52)
  }
}
console.log({draws,costs,flags:flags.size})
for(const msg of [...flags].slice(0,68))console.log(msg)
await tile(tiles,3,process.argv[2]??'match.jpg')
assert.equal(flags.size,0)
