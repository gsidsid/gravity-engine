// Hosted check of the actual outward-facing surfaces. Compare all three
// roof cassettes and the lamp and trunk returns on the registered car.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {consulSeat}=await library('mobility/workshop/consulPlan.ts')
const {sub,cross,dot,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const point=(p,i)=>p.slice(3*i,3*i+3)
const W=741,H=461,G=5
const poses=[
  [[2.714,4.936,-.338],[0,1.506,-.393],1.347],
  [[2.12,1.02,3.64],[.706,.667,2.81],1.22],
  [[-.922,1.5,-4.748],[0,.767,-2.763],.901],
]
const tiles=[],errors=[],forTheme=new Map()
let count=0

// Cache only faces in each local half-space, then cast parallel rays
// from infinity in instrument coordinates. A reversed patch cannot pass.
function survey(g,d,s,u,v,limit){
  const {pos,idx,norm,finish}=g,tri=[]
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const z=s*pos[a+d],du=s*pos[b+d]-z,dv=s*pos[c+d]-z
    if(Math.max(z,z+du,z+dv)<limit)continue
    const x=pos[a+u],y=pos[a+v],h=pos[b+u]-x,k=pos[c+u]-x
    const m=pos[b+v]-y,n=pos[c+v]-y
    const D=h*n-k*m
    if(Math.abs(D)<1e-11||s*(norm[a+d]+norm[b+d]+norm[c+d])<=0)continue
    tri.push({x,y,z,du,dv,i:n/D,j:-k/D,l:-m/D,p:h/D,stock:finish[2*idx[i]+1]})
  }
  return (x,y)=>{
    count++
    let height=-Infinity,stock=-1
    for(const a of tri){
      const r=x-a.x,t=y-a.y,b=r*a.i+t*a.j,c=r*a.l+t*a.p
      if(b< -1e-6||c< -1e-6||b+c>1.000001)continue
      const h=a.z+a.du*b+a.dv*c
      if(h>height){height=h;stock=a.stock}
    }
    return [height,stock]
  }
}

for(const [row,theme] of themes.entries())for(const detail of [0,1,2]){
  const w=new Works(),g=w.g,key=theme+'/'+detail
  fleet(w,theme,13,detail)
  if(sharp&&detail===2)for(const [col,[from,target,f]] of poses.entries()){
    const {data}=image(g,from,target,f,2*W,2*H)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,top:row*(H+G),left:col*(W+G)})
  }
  const roof=survey(g,1,1,0,2,1.48),stats={},level=[]
  const range=(h,lo,hi,label,...point)=>{
    if(!(h>=lo&&h<=hi))errors.push([key,label,h,...point])
  }
  for(let i=0;i<38;i++)for(let j=0;j<17;j++)for(const q of [-1,1]){
    const x=q*(.071+.026*j),z=-1.034+i*.0342
    const [h,a]=roof(x,z)
    stats[a]=(stats[a]??0)+1
    range(h,1.558,1.639,'recess',x,z)
    level.push(h)
  }
  const prev=forTheme.get(theme)
  if(prev){
    const error=level.map((h,i)=>Math.abs(h-prev[i]))
    range(Math.max(...error),0,.038,'adjacent LOD roof relief')
  }
  forTheme.set(theme,level)
  const expected=theme==='alpine'?71:69
  range((stats[expected]??0)/level.length,theme==='badlands'?.48:.6,1,'exposed roof finish',stats)
  if(theme!=='alpine'&&detail>0)range(stats[65]??0,96,level.length,'radiant or sun screen',stats)
  const line=[]
  for(const s of [-1,1]){
    const front=survey(g,2,s,0,1,2.655)
    for(const x of [-.08,-.04,.04,.08])for(const dy of [-.021,.021]){
      // urban/fleet.ts fits the metal device only for b.mid. The
      // unadorned distant socket must be uncovered to its exact datum.
      const [reach,stock]=front(x,consulSeat(s)+dy)
      if(detail)range(reach,2.858,2.885,'crest',s,x,dy)
      else {
        range(Math.abs(reach-2.85),0,.0001,'socket',s,x,dy)
        if(stock!==71)errors.push([key,'socket finish',s,x,dy,stock])
      }
    }
    if(s<0){
      // Keep all anti-aliased strokes of both live roadDie digits
      // exposed on the painted die, even on the distant model.
      for(const x of [-.067,-.041,-.023,0,.023,.041,.067])
        for(const y of [-.049,-.027,0,.027,.049]){
          const [z,stock]=front(x,.498+y)
          range(Math.abs(z-2.848),0,.0001,'licence number',x,y)
          if(stock!==72)errors.push([key,'lost stock 72',x,y,stock])
        }
      if(detail===2)for(const q of [-1,1]){
        let marks=0
        for(let i=0;i<23;i++)for(let j=0;j<13;j++){
          const [z,stock]=front(.152*q+.0038*(i-11),.504+.003*(j-6))
          if(stock===73&&Math.abs(z-2.86)<.0001)marks++
        }
        range(marks,10,272,'raised registration class',q)
      }
    }
    if(s<0)for(let j=-8;j<=8;j++){
      const x=j*.101
      const [h,a]=front(x,.926-.022*x*x)
      range(h,2.851,2.89,'trunk shut',x)
      if(a!==65&&a!==66)errors.push([key,'concealed lip',x,h,a])
    }
    const y=s>0?.646:.704
    for(const q of [-1,1]){
      const side=survey(g,0,q,2,1,.951)
      for(const z of [2.685,2.727,2.762]){
        const [h]=side(s*z,y)
        range(h,1.014,1.054,'corner return',q,s,z)
      }
      for(const x of [.501,.63,.81])for(const k of [-1,1]){
        const [h]=front(q*x,y+.124*k)
        range(h,2.852,2.891,'rolled lip',q,s,x,k)
        line.push(h)
      }
    }
  }
  console.log(key,'contacts',level.length,'finishes',stats,'lamp set back mm',
    ...[Math.min(...line),Math.max(...line)].map(z=>Math.round(1000*(2.895-z))))
}
if(tiles.length){
  const create={width:3*(W+G)-G,height:themes.length*(H+G)-G,channels:3,background:'#212d31'}
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('consul-top.jpg')
}
console.log({rays:count,issues:errors.length})
if(errors.length){
  console.log(errors.slice(0,60))
  process.exitCode=1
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
