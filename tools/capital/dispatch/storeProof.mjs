// Hosted survey: THEMES=alpine PLATES=1 node tools/capital/dispatch/storeProof.mjs
// The contact sheet is an unlit construction proof, not a game frame.
// tradeform.mjs also runs against the installed estates and signed glazing.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {rig}=await library('merchants/trades/kit.ts')
const {frame}=await library('merchants/trades/frame.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {dot,sub,cross,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const {abs,max,min}=Math
const W=80,H=48,roles=['audio','instrument','press','cloth','florist','grocer','repair','dispatch']
const flags=[],report=[]
const failure=(p,lod,note)=>flags.push([p.theme,p.use,p.index,p.side,lod,note].join(' '))
const round=a=>Number(a.toFixed(5))
const raw=(g,p)=>{
  const v=[],z0=p.front
  for(let i=0;i<g.pos.length;i+=3)
    v.push([g.pos[i]*p.side-p.start,g.pos[i+1],g.pos[i+2]-z0])
  return v
}
// Make normalized depth profiles at the actual display, independent of
// fascia, paint, number of lites or the width of the lease.
function survey(p,lod){
  const w=new Works(),g=w.g,d=p.depth
  frame(rig(w,p,lod))
  const panel=new Float32Array(g.pos.length/3*4)
  w.chartStock?.(g.pos,panel)
  const points=raw(g,p),base=p.bays[0],span=base.r-base.l
  const mask=new Float32Array(W*H).fill(-1)
  let light=0,back=0,dry=0,wet=0,faces=0,entry=Infinity
  for(let j=0;j<points.length;j++){
    const [x,y,z]=points[j]
    if(abs(p.door-x)<.74&&z>.128&&z<.548&&y>2.426&&y<2.61&&g.finish[2*j+1]===70)light++
    if(abs(p.door-x)<.57&&z>.159&&z<.43&&y>.13&&y<2.01){
      if(panel[j*4]===-2)dry++
      else wet++
    }
    if(z>.102&&z<.446&&abs(p.door-x)<.488&&g.norm[j*3+2]>.41)back++
  }
  if(!light||!back)failure(p,lod,'unlit or missing rear service opening '+light+'/'+back)
  if(wet||dry<8)failure(p,lod,'rear unsheltered '+dry+'/'+wet)
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>points[j])
    const x0=min(a[0],b[0],c[0]),x1=max(a[0],b[0],c[0])
    const y0=min(a[1],b[1],c[1]),y1=max(a[1],b[1],c[1])
    const z1=max(a[2],b[2],c[2])
    if(z1>.439&&y0<2.16&&y1>.063)entry=min(entry,max(0,x0-p.door,p.door-x1))
    if(z1<d-.22||x0>base.r||x1<base.l||y0>3.169)continue
    const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0]
    if(abs(det)<1e-12)continue
    faces++
    const l=max(0,Math.floor((x0-base.l)*W/span)),r=min(W,Math.ceil((x1-base.l)*W/span))
    const t=max(0,Math.floor(y0*H/3.17)),m=min(H,Math.ceil(y1*H/3.17))
    for(let row=t;row<m;row++)for(let col=l;col<r;col++){
      const i=row*W+col
      const x=base.l+span*(col+.5)/W-a[0],y=3.17*(row+.5)/H-a[1]
      const q=(x*v[1]-y*v[0])/det,s=(y*u[0]-x*u[1])/det
      if(q>=0&&s>=0&&q+s<=1)mask[i]=max(mask[i],a[2]+u[2]*q+v[2]*s-d)
    }
  }
  let rays=0,cuts=0
  for(let row=0;row<H;row++)for(let col=0;col<W;col++){
    const margin=span*min(col+.5,W-col-.5)/W,y=3.17*(row+.5)/H
    if(margin<.179||y<.933||y>2.155)continue
    rays++
    if(mask[row*W+col]>-.21)cuts++
  }
  if(cuts||!faces||!rays)failure(p,lod,'display blocked '+cuts+'/'+rays)
  if(entry<.55)failure(p,lod,'frame clearance '+round(2*entry))
  const tri=g.idx.length/3
  return {mask,rays,entry:round(2*entry),tri,back,dry,light}
}
// Full width route on the furnished, signed assembly. The .439 m line is
// immediately ahead of the largest return shelf at .431. Nothing beyond
// the closed rear leaf is assumed accessible.
function door(p,lod){
  const w=new Works()
  retail(w,p.theme,p.index,p.side,lod)
  const g=w.g,points=raw(g,p)
  let gap=Infinity,closest=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>points[j])
    if(max(a[2],b[2],c[2])<=.439||max(a[1],b[1],c[1])<=.063||min(a[1],b[1],c[1])>=2.16)continue
    const low=min(a[0],b[0],c[0]),high=max(a[0],b[0],c[0])
    const q=max(0,low-p.door,p.door-high)
    if(q<gap){gap=q;closest=a.map(round)}
  }
  if(gap<.55)failure(p,lod,'furnished route '+round(2*gap)+' near '+closest)
  return {g,width:round(2*gap)}
}
function diff(a,b,tolerance){
  let changed=0
  for(let i=0;i<a.length;i++)if(abs(a[i]-b[i])>tolerance)changed++
  return changed/a.length
}
const at=(a,b)=>a.slice(b*3,b*3+3)
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=-dot(n,f)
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
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}



async function plates(theme,catalog){
  const layout=[],width=702,height=326,entries=335
  for(const [i,use] of roles.entries()){
    const item=catalog.get(use)
    if(!item)continue
    const {p,g}=item,x=p.side*(p.start+p.w*.5),z=p.depth+p.front
    const views=[
      [[x+p.side*p.hand*p.w*.127,1.65,z+max(7.45,p.w*.777)],[x,2.21,z-.32],.718,width,0],
      [[p.side*(p.start+p.door)+p.side*p.hand*.328,1.65,z+2.547],[p.side*(p.start+p.door),1.55,z-.45],.688,entries,width],
    ]
    for(const [from,to,focal,w,left] of views){
      const {data}=image(g,from,to,focal,w*2,height*2)
      const input=await sharp(data,{raw:{width:w*2,height:height*2,channels:3}}).resize(w,height).jpeg({quality:92}).toBuffer()
      layout.push({input,left,top:i*height})
    }
  }
  if(layout.length)await sharp({create:{width:width+entries,height:height*roles.length,channels:3,background:'#23262a'}})
    .composite(layout).jpeg({quality:93}).toFile('store-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const catalog=new Map()
  let jobs=0,rays=0,lo=Infinity,hi=0,narrow=Infinity,delta=0
  for(let i=0;i<businesses.length;i++)for(const sign of [-1,1]){
    const p=tenancy(theme,i,sign)
    if(!p)continue
    let previous
    for(const lod of [1,2]){
      const {mask,...q}=survey(p,lod)
      const {g,width}=door(p,lod)
      const mismatch=previous?diff(mask,previous,.09):0
      if(mismatch>.125)failure(p,lod,'LOD opening drift '+round(mismatch))
      previous=mask
      jobs++;rays+=q.rays;narrow=min(narrow,width);lo=min(lo,q.tri);hi=max(hi,q.tri);delta=max(delta,mismatch)
      report.push({theme,trade:p.use,i,sign,lod,width,...q,mismatch:round(mismatch)})
      if(lod===2&&(!catalog.has(p.use)||abs(p.w-10)<abs(catalog.get(p.use).p.w-10)))catalog.set(p.use,{p,g,mask})
    }
  }
  let closest=1,pair=''
  for(const [a,first] of catalog)for(const [b,next] of catalog){
    if(b<=a)continue
    const d=diff(first.mask,next.mask,.021)
    if(d<closest){closest=d;pair=a+'/'+b}
    if(d<.015)failure(first.p,2,'same frontage relief as '+b+' '+round(d))
  }
  console.log(theme,{jobs,rays,frameTriangles:[lo,hi],narrow,largestLodShift:round(delta),closestProfiles:pair,changedSurface:round(closest)})
  console.log(roles.map(r=>r+' '+(catalog.has(r)?catalog.get(r).p.word:'absent')).join(' / '))
  if(!catalog.size)flags.push(theme+' no shops')
  if(sharp)await plates(theme,catalog)
}
writeFileSync('storeProof.json',JSON.stringify({report,flags}))
console.log(report.length+' surveyed, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,40).join('\n'));process.exitCode=1}
