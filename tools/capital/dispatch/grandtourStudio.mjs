// Hosted die inspection, deliberately not a game render. A continuous
// control grid in reflection space makes a kink or a discontinuity in
// the submitted normals obvious without scene-dependent light or bloom.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const sharp=createRequire(new URL('station.ts',root))('sharp')
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const W=875,H=365,gap=4
const at=(v,n)=>v.slice(3*n,3*n+3)
const views=[
  [[5.8,1.44,-1.729],[0,.693,0],1.035],
  [[-3.05,1.87,3.819],[0,.717,.476],.865],
  [[2.944,1.597,-4.881],[0,.695,-.743],1.061],
]
function reflect(g,eye,aim,lens,width,height,grid){
  const f=unit(sub(aim,eye)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const p=[],N=width*height
  const rgb=Buffer.alloc(3*N,32),z=new Float32Array(N)
  z.fill(-Infinity)
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),eye),inv=1/dot(q,f)
    const n=at(g.norm,i)
    p.push({x:width*(.5+dot(q,r)*lens*inv),y:height*.5-width*dot(q,u)*lens*inv,
      v:unit(q),inv,n,paint:g.finish[2*i+1]===69,tint:g.tint.slice(i*4,i*4+3)})
  }
  const strip=(a,b)=>Math.exp(-Math.pow((a-b)*52,2))
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3).map(i=>p[i])
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,det=dx*ey-dy*ex
    if(det<1.e-8)continue
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)))
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(height,Math.ceil(Math.max(a.y,b.y,c.y)))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=((x+.5-a.x)*ey-(y+.5-a.y)*ex)/det,k=((y+.5-a.y)*dx-(x+.5-a.x)*dy)/det
      if(i<0||k<0||i+k>1)continue
      const l=1-i-k,q=x+y*width,h=l*a.inv+i*b.inv+k*c.inv
      if(h<=z[q])continue
      z[q]=h
      const vec=name=>unit([0,1,2].map(d=>a[name][d]*l*a.inv+b[name][d]*i*b.inv+c[name][d]*k*c.inv))
      const n=vec('n'),v=vec('v'),angle=-dot(n,v),ry=v[1]+2*angle*n[1],rz=v[2]+2*angle*n[2]
      const yBand=Math.asin(Math.max(-1,Math.min(1,ry)))+.114*rz
      const test=grid?.185+.79/(1+Math.exp(-20*Math.sin(32*yBand))):
        .18+.46*(n[1]*.5+.5)+.36*angle+.92*strip(yBand,.622)+.36*strip(yBand,-.077)
      const material=a.paint?[.74,.86,1]:a.tint.map(t=>Math.pow(t,.61)*.78+.043)
      for(let c=0;c<3;c++)rgb[q*3+c]=Math.round(255*Math.min(1,material[c]*(a.paint?test:.389+.5*angle+.311*n[1])))
    }
  }
  return rgb
}
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const detail of [1,2]){
    const w=new Works()
    fleet(w,theme,17,detail)
    for(const [col,view] of views.entries())for(const grid of [0,1]){
      const pixels=reflect(w.g,...view,W*2,H*2,grid)
      const input=await sharp(pixels,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:col*(W+gap),top:(2*(2-detail)+grid)*(H+gap)})
    }
  }
  const create={width:(W+gap)*3-gap,height:(H+gap)*4-gap,channels:3,background:'#111920'}
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('grandtour-stripes-'+theme+'.jpg')
  console.log('Reflection grid only',theme,tiles.length,'tiles')
}
