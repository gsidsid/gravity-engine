// Hosted body quality proof. A ray line from each sidewalk spans the
// assembled doors, lower pressing, both spring tangents and jacking shoes.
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

function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-Math.hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}

const mm=n=>+(1000*n).toFixed(3)
// Exact #337 Copper, in vehicle coordinates, camera aligned with the
// player's horizon. The corresponding obliques reverse the exposed wing.
const center=[628.0014703886359,359.9885,5727.611746768254]
const [dx,dz]=[.9120666630508836,-.41004195169668434]
function local(world){
 const [x,y,z]=sub(world,center)
 return [x*dz-z*dx,y,x*dx+z*dz]
}
const eye=local([627.6573965246713,361.384868,5722.558586934958])
const target=local([628.07443572168,360.88436,5727.578943412119])
const poses=[[eye,target,.28125/Math.tan(.821912561660654/2)],
 [[3.215,.687,2.325],[.871,.47,.899],1.677],
 [[-3.201,.892,-2.314],[-.851,.482,-1.048],1.563],
 [[1.932,.219,-.882],[.871,.245,-.638],1.348],
 [[1.901,.874,.486],[.843,.595,.344],1.168],
 [[-3.85,1.255,-.42],[-.672,.54,0],1.103]]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 const tiles=[]
 for(const d of [0,1,2]){
  const work=new Works(),key=theme+'/'+d
  fleet(work,theme,11,d)
  const {g}=work,idx=[]
  for(let n=0;n<g.idx.length;n+=3){
    const tri=g.idx.slice(n,n+3)
    if(tri.every(i=>abs(g.pos[3*i])<.81||g.pos[3*i+1]<.182||g.pos[3*i+1]>.881))continue
    if(tri.every(i=>abs(g.pos[3*i+2])>1.14))continue
    idx.push(...tri)
  }
  const through=planes({pos:g.pos,idx,uv:g.uv,finish:g.finish},0)
  let rays=0
  const cast=(s,h,z)=>{
    const pt=through(h,z).at(s>0?-1:0)
    rays++
    return {x:pt?s*pt.d:0,mat:pt?.mat}
  }
  const count=g.idx.length/3
  check(count<=[6000,26000,62000][d],key,'triangle budget',count)
  let step=0,shadow=1,minShoe=1,maxGap=0,recess=1
  for(const s of [-1,1]){
    const springs=[-1.09,1.07]
    for(const end of springs){
      const hand=Math.sign(end)
      for(const y of [.367,.396,.454,.535,.603,.721,.763,.795,.811]){
        let prev
        // One mm pitch. Sample the whole return including the fold,
        // omitting the 8 mm engineered seam at each door opening.
        for(let k=0;k<=210;k++){
          const z=end-hand*k*.001
          if(Math.abs(z+.94)<.007||Math.abs(z-.944)<.007){prev=undefined;continue}
          const {x,mat}=cast(s,y,z)
          check(x>.874&&x<.962,key,'jamb opening',y,z,x)
          if(mat!==69)check(false,key,'exposed backing',z,y,x,mat)
          if(prev!=null)step=max(step,abs(x-prev))
          prev=x
        }
      }
      for(let i=0;i<32;i++){
        const y=.349+i*.0142
        const over=cast(s,y,end+hand*.0005),under=cast(s,y,end-hand*.0005)
        maxGap=max(maxGap,abs(over.x-under.x))
      }
    }
    for(const z of [-.662,.662]){
      const shoe=cast(s,.214,z)
      minShoe=min(minShoe,shoe.x)
      check(shoe.x>.895,key,'lift shoe protruding through corner',s,z,shoe.x)
    }
    for(const z of [-.754,-.49,.284,.664]){
      const edge=cast(s,.393,z),flute=cast(s,.436,z),line=cast(s,.773,z)
      shadow=min(shadow,min(edge.x,line.x)-flute.x)
    }
    if(d)for(const z of [-.704,.044]){
      const handle=cast(s,.683,z),bottom=cast(s,.654,z)
      check(handle.x>.931&&handle.x<.96,key,'unseated pull',s,z,handle.x)
      recess=min(recess,handle.x-bottom.x)
    }
  }
  check(step<.003,key,'step across quarter',mm(step))
  check(maxGap<.003,key,'join at arch',mm(maxGap))
  check(shadow>.012,key,'lower strike line',mm(shadow))
  if(d)check(recess>.011,key,'pull recess',mm(recess))
  console.log(key,JSON.stringify({count,rays,step:mm(step),join:mm(maxGap),flute:mm(shadow),jack:mm(minShoe),grip:d?mm(recess):0}))
  if(!sharp)continue
  compress(work)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('sillbox-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
