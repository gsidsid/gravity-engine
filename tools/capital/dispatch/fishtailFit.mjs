// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/fishtailFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=724,H=424,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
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
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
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

function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Measure only visible surfaces of the production car. Test the
// opening between each pair of blades, the window above, registration
// die, the actual emitting ribbons, lower ducts and glazed rail return.

const mm=x=>+(x*1000).toFixed(2),range=a=>[mm(min(...a)),mm(max(...a))]

// Reproject the tail exactly on #345 Copper. Then inspect the rake
// at the same handedness from a grazing road-level camera.
const center=[8635.26330866152,359.9885,6454.1953414577565]
const scalar=[.8756046910723188,-.4830283894059947]
function local(p){
  const [x,y,z]=sub(p,center),[dx,dz]=scalar
  return [x*dz-z*dx,y,x*dx+z*dz]
}
const poses=[
  [local([8629.862935866724,361.90953071999996,6452.970347304946]),
   local([8635.193260286234,360.622712,6454.233983728909]),.28125/Math.tan(.8352581521299529/2)],
  [[.147,.329,-4.009],[.016,.419,-2.112],.923],
  [[2.257,.508,-2.91],[.74,.328,-2.094],1.401],
]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const {g}=work,idx=[]
    const count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'budget',count)
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),v=ids.map(n=>point(g.pos,n))
      if(v.some(p=>p[2]<-1.956)&&v.some(p=>p[1]<.363)){
        idx.push(...ids)
        check(v.every(p=>p[2]>-2.2051&&p[1]>=.1349),key,'diffuser envelope',v.flat())
      }
    }
    const face=planes({pos:g.pos,idx,uv:g.uv,finish:g.finish},2)
    const height=(x,y)=>-(face(x,y)[0]?.d??Infinity)
    let rays=0
    const drafts=[],tunnels=[],edges=[],tucks=[],relief=[]
    const sideFace=planes({pos:g.pos,idx,uv:g.uv,finish:g.finish},0)
    for(const side of [-1,1]){
      for(let i=0;i<=60;i++){
        const x=side*(.004+i*.011)
        for(let j=0;j<=40;j++){
          const y=.154+j*.0039,h=height(x,y)
          rays++
          check(h>2.113&&h<=2.2051,key,'leak',mm(x),mm(y),mm(h))
        }
      }
      for(const x of [.317,.358,.469,.529]){
        const depth=Array.from({length:144},(_,j)=>height(side*x,.154+j*.001))
        const drop=max(...depth.slice(0,19))-min(...depth.slice(40,119))
        check(drop>(d?.05:.044)&&drop<.074,key,'pressure return',x,mm(drop))
        const body=depth.filter(h=>h<2.142).length
        check(body>(d?83:26),key,'throat',x,body)
        tunnels.push(body)
        drafts.push(drop)
      }
      for(const rail of d?[.224,.413,.623]:[.224,.623]){
        const heights=[]
        for(let j=0;j<=8;j++){
          const y=.177+.004*j
          const fence=Array.from({length:48},(_,i)=>height(side*(rail+(i-24)*.001),y))
          heights.push(max(...fence))
        }
        edges.push(min(...heights))
        check(min(...heights)>2.17,key,'short fence',rail,range(heights))
      }
      // Check the real outermost surface on the side and at the end,
      // including the shell underlying the dark pressure return.
      for(let j=0;j<21;j++){
        const z=-2.049+.002*j
        for(const y of [.281,.295,.307,.322]){
          const skin=sideFace(y,z).at(side>0?-1:0)
          const x=side*skin?.d
          check(skin?.mat===69&&x>.839&&x<.874,key,'quarter tuck',z,y,x,skin?.mat)
          tucks.push(x)
        }
      }
      for(const u of [.076,.185,.291,.399,.517,.574,.654]){
        const x=side*u
        const peak=face(x,.311)[0],floor=face(x,.263)[0]
        const rise=floor?.d-peak?.d
        check(peak?.mat===69&&floor?.mat!==69&&rise>.019&&rise<.077,key,'shadow break',x,peak?.mat,floor?.mat,mm(rise))
        relief.push(rise)
      }
      if(d===2){
        const fit=height(side*.111,.227)-height(side*.077,.227)
        check(fit>.004&&fit<.01,key,'lost clamp',mm(fit))
      }
    }
    console.log(key,JSON.stringify({count,rays,throatDepthMM:range(drafts),throatHeightMM:[min(...tunnels),max(...tunnels)],fenceMM:range(edges),quarterWidthMM:range(tucks),breakMM:range(relief)}))
    if(!sharp)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+2*gapPixels,height:H*3+2*gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('fishtail-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
