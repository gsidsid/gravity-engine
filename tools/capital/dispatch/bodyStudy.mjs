// Off-line geometry proofs using the production indexed triangles.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,spec}=await library('../urban/fleet.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {sub,cross,dot,unit}=await library('../vessel/geometry.ts')
const point=(p,i)=>p.slice(i*3,i*3+3)
const sharp=createRequire(new URL('station.ts',root))('sharp')
const W=676,H=423,gap=3
const ids=process.argv.slice(2).map(Number)
const themes=(process.env.THEMES??'ice').split(',')
for(const theme of themes)for(const id of ids) {
 const [l,,h]=spec[chassis(id)],tiles=[]
 for(const lod of [1,2]) {
  const b=new Works()
  fleet(b,theme,id,lod)
  const g=b.g
  console.log(theme,id,lod,'tris',g.idx.length/3)
  const facing=[
   [[l*1.05,h*.881,l*1.14],[0,h*.446,0],.968],
   [[l*1.154,h*.593,-.416],[-.485,h*.432,0],.88],
   [[-l*.928,h*1.156,-l*1.141],[0,h*.457,0],.934],
   [[-.856,h*.56,l*.922],[-.04,h*.334,l*.445],.937]
  ]
  let col=0
  for(const [from,at,z] of facing) {
    const {data}=image(g,from,at,z,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(col%2)*(W+gap),top:(Math.floor(col/2)+(lod-1)*2)*(H+gap)})
    col++
  }
 }
 await sharp({create:{width:2*W+gap,height:4*H+gap*3,channels:3,background:'#373839'}}).composite(tiles).jpeg({quality:93}).toFile('body-'+theme+'-'+id+'.jpg')
}
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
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
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}
