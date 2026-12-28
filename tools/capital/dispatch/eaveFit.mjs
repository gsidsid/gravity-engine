// Hosted structural and contact survey. Compare constant-angle silhouettes
// and the low approach from the FIRST AID cameras, on the final drawings.
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {inventory}=await library('../urban/fittings.ts')
const {dot,sub,cross,unit,add,mul}=await library('../vessel/geometry.ts')

import assert from 'node:assert/strict'
const {workRoof}=await library('fitout/workRoof.ts')
const {metal}=await library('../port/metalwork.ts')
const {pavilions}=await library('../urban/promenade/pavilions.ts')
const cases=[
 ['BROTH',5.16,3.06,4.94,6.23,0xffbc64],['BATHS',4.86,4.33,4.94,5.67,0x77ddcf],
 ['STEAM PRESS',10.41,3.48,4.3,5.04,0xff9c80],['TOOL HIRE',9.24,3.53,4.6,5.34,0xffd882],
 ['CHARGE',5.37,3.74,5.88,6.61,0x97e5ad],['FLEET WASH',8.56,10.04,4.6,5.35,0x9edcf8]
]
const fmt=v=>v.map(q=>+q.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((q,i)=>(q+p.high[i])/2))+')'
const flags=new Set(),models=[]
const at=(a,b)=>a.slice(b*3,b*3+3)
let tris=0,tests=0,lights=0,max=0
for (const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 const kit=inventory(theme)
 pavilions(theme,kit.entries)
 for (const [name,width,depth,soffit,height,letter] of cases){
  const host=kit.entries.get('pavilion '+name)
  assert(host)
  assert.deepEqual([host.width,host.depth,host.height],[width,depth,height])
  const desc={name,width,depth,soffit,letter}
  for (const lod of [0,1,2]){
    const id=theme+'/'+name.replaceAll(' ','-')+'/'+lod
    const fail=s=>flags.add(id+' '+s)
    const w=new Works(),g=w.g,done=capture(w)
    workRoof(w,theme,desc,lod,metal.enamel(0x3a544f))
    const parts=done()
    const count=g.idx.length/3
    max=Math.max(max,count)
    tris+=count
    tests++
    if (![g.pos,g.norm,g.tint,g.uv,g.finish].every(a=>a.every(Number.isFinite)))fail('NaN')
    for(const p of parts)if(Math.max(-p.low[0],p.high[0])>width*.5+.00001||
      Math.max(-p.low[2],p.high[2])>depth*.5+.00001||p.low[1]<-.00001||p.high[1]>height+.00001)
        fail('envelope '+ref(p)+' '+fmt(p.low)+' '+fmt(p.high))
    for(const r of skins(g,parts))fail('skin '+r)
    for(const group of islands(g,parts))fail('loose '+group.length+' '+group.slice(0,5).map(ref).join(' '))
    let op=0
    for(let i=0;i<g.idx.length;i+=3){
      const [a,b,c]=g.idx.slice(i,i+3),A=at(g.pos,a),B=at(g.pos,b),C=at(g.pos,c)
      const n=cross(sub(B,A),sub(C,A)),m=Math.hypot(...n)
      while(op+1<parts.length&&parts[op].end<=a)op++
      if(m<1e-12||[a,b,c].some(j=>dot(n,at(g.norm,j))>-.46*m))fail('winding '+ref(parts[op]))
    }
    if(w.lamps.length!==(lod>0?1:0))fail('lamp count')
    for(const {mode,at:[x,y,z]} of w.lamps){
      lights++
      if(mode!==-1)fail('bare point')
      let witness=false
      for (const p of parts)if(p.low[0]<=x&&p.high[0]>=x&&p.low[2]<=z&&p.high[2]>=z&&g.finish[p.start*2+1]===70){
        if(p.low[1]-y>=.005&&p.low[1]-y<.028)witness=true
      }
      if(!witness)fail('aperture')
    }
    if(lod===2)models.push({host,soffit,depth,width,name,theme})
    console.log(id,count,parts.length)
  }
 }
}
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

if(process.env.SHEET==='1'){
 const {createRequire}=await import('node:module')
 const sharp=createRequire(new URL('station.ts',root))('sharp')
 const W=610,H=300
 for (let i=0;i<2;i++) {
   const composite=[]
   for(let j=0;j<models.length;j++){
     const {host,soffit:y,width:w,depth:d,name,theme}=models[j]
     const m=new Works()
     host.build(m,true)
     const [eye,aim,f]=i===0?[[w*.088,1.65,d*.5+w*.619],[0,y-.317,d*.5-.175],.684]:
       [[-w*.6,y+Math.max(w,d)*.546,d*.5+w*.61],[0,y-.629,-d*.019],.73]
     const {data}=image(m.g,eye,aim,f,2*W,2*H)
     const input=await sharp(data,{raw:{width:2*W,height:H*2,channels:3}}).resize(W,H).jpeg({quality:94}).toBuffer()
     composite.push({input,top:j%6*H,left:Math.floor(j/6)*W})
   }
   await sharp({create:{width:3*W,height:6*H,channels:3,background:'#dedede'}}).composite(composite).jpeg({quality:91}).toFile('pavilions-'+i+'.jpg')
 }
}
console.log({tests,tris,max,lights,flags:flags.size})
for (const v of flags) console.log('issue',v)
assert.equal(flags.size,0)
