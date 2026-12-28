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


const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')
const W=660,H=358,composite=[],depthmaps=[]
for (const [col,theme] of ['alpine','ice','badlands'].entries()){
 const kit=inventory(theme)

 for(const [row,[name,w,d,y,h]] of cases.slice(0,4).entries()){
   const host=kit.entries.get('pavilion '+name)
   const z0=[-1.09,.17,-1.185,-1.24][row],n=Math.floor((w-1)/.1),ny=Math.floor(y/.1)
   const dataMap=Array.from({length:ny},()=>Array(n).fill(512))
   for(const level of [1,2]){
     const m=new Works(),finish=capture(m)
     if(level===0)host.far(m);else host.build(m,level===2)
     const parts=finish()
     for (const p of parts){
       p.low.fill(Infinity); p.high.fill(-Infinity)
       for(let j=p.start;j<p.end;j++)for(let k=0;k<3;k++){
         const v=m.g.pos[j*3+k];p.low[k]=Math.min(p.low[k],v);p.high[k]=Math.max(p.high[k],v)
       }
     }
     for(const {low:[x1,y1,z1],high:[x2,y2,z2]}of parts){
       if(z2<z0+.0001||z1>z0+.51)continue
       for(let q=Math.max(0,Math.floor(y1*10));q<Math.min(ny,Math.ceil(y2*10));q++)
        for(let x=Math.max(0,Math.floor(n/2+x1*10));x<Math.min(n,Math.ceil(n/2+x2*10));x++)
         dataMap[q][x]=Math.min(dataMap[q][x],Math.max(0,Math.floor(1000*(z1-z0))))
     }
     if(level!==2)continue
     const eye=[w*.074,1.67,d*.5+w*.773],aim=[0,y*.47,-.01]
     const {data}=image(m.g,eye,aim,.741,2*W,2*H)
     const input=await sharp(data,{raw:{width:2*W,height:H*2,channels:3}}).resize(W,H).jpeg({quality:95}).toBuffer()
     composite.push({input,top:row*H,left:col*W})
   }
   depthmaps.push({theme,name,n,ny,mm:dataMap})
   console.log(theme,name,n,ny)
   console.log(dataMap.map((r,i)=>(i/10).toFixed(1)+' '+r.map(v=>v===512?'.':v===0?'X':Math.floor(v/100)).join('')).reverse().join('\n'))
 }
}
const c={width:3*W,height:4*H,channels:3,background:'#dedede'}
const full=await sharp({create:c}).composite(composite).jpeg({quality:92}).toBuffer()
await sharp(full).toFile('trade.jpg')
await sharp(full).resize(1296).toFile('trade-small.jpg')
const {writeFileSync}=await import('node:fs')
writeFileSync('spaces.json',JSON.stringify(depthmaps))
