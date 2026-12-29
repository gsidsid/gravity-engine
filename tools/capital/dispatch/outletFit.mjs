// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/outletFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=804,H=451,gapPixels=5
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
    triangles.push({red:Math.round(g.tint[4*idx[n]]*255),mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat,red} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat,red})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

const poses=[
  [[-2.311,.348,1.549],[-.811,.401,1.394],1.083],
  [[1.692,.641,1.376],[.824,.473,1.004],1.369],
  [[-1.823,.725,.373],[-.843,.436,1.08],1.102],
  [[2.76,.891,1.89],[.788,.507,1.072],1.094],
]
const mm=x=>Math.round(1000*x*100)/100
const pointKey=v=>v.map(x=>Math.round(1e6*x)).join('/')
const rayClear=(a,w,tri)=>{
  const d=sub(w,a)
  for(const [o,u,v] of tri){
    const p=cross(d,v),det=dot(p,u)
    if(abs(det)<1e-11)continue
    const h=sub(a,o),s=dot(p,h)/det
    if(s< -1e-7||s>1.0000001)continue
    const b=cross(h,u),t=dot(d,b)/det
    if(t< -1e-7||s+t>1.0000001)continue
    const k=dot(v,b)/det
    if(k>.00001&&k<.99999)return false
  }
  return true
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const g=work.g,depths=[],stand=[],heights=[],recess=[]
    let visible=0,samples=0,join=0,rays=0
    const tire=(v,q)=>q*v[0]>.68&&v[1]>=.342999
    const material=i=>g.finish[2*i+1]
    const paint=i=>g.tint.slice(4*i,4*i+3).map(x=>Math.round(255*x)).join('/')
    for(const q of [-1,1]){
      for(const z0 of [-1.51,1.49]){
        const lip=new Set(),back=new Set(),turned=new Map(),inner=new Map()
        for(let i=0;i<g.pos.length/3;i++){
          const v=point(g.pos,i)
          if(abs(v[2]-z0)>.42||!tire(v,q))continue
          const id=material(i),code=id===67?paint(i):''
          if(id===69)lip.add(pointKey(v))
          if(code==='8/11/13')back.add(pointKey(v))
          if(code!=='23/28/29')continue
          const y=v[1]-.343,z=v[2]-z0
          const radius=Math.hypot(z,y)
          const a=Math.round(1e6*Math.atan2(z,y))
          if(abs(radius-.381)<1e-6)turned.set(a,v)
          else if(abs(radius-.393)<1e-6)inner.set(a,v)
        }
        check(turned.size>18&&inner.size===turned.size,key,'rolled flange',z0,q,turned.size,inner.size)
        for(const [a,p] of turned){
          const v=inner.get(a)
          check(lip.has(pointKey(p)),key,'lip not keyed',p)
          check(v&&back.has(pointKey(v)),key,'lining not keyed',v)
          check(v&&abs(q*(p[0]-v[0])-.027)<1e-6,key,'step',a)
          join++
        }
      }
      const idx=[],tri=[]
      for(let i=0;i<g.idx.length;i+=3){
        const row=g.idx.slice(i,i+3),v=row.map(n=>point(g.pos,n))
        if(v.every(p=>q*p[0]<.73)||v.every(p=>p[1]>.73)||v.every(p=>p[1]<.265)||v.every(p=>p[2]>1.29)||v.every(p=>p[2]<.705))continue
        idx.push(...row)
        const [a,c,h]=v
        tri.push([a,sub(c,a),sub(h,a)])
      }
      const scan=planes({pos:g.pos,uv:g.uv,tint:g.tint,finish:g.finish,idx},0)
      const hit=(y,z)=>{
        rays++
        const list=scan(y,z)
        return q<0?list:list.reverse()
      }
      let metal=0,bed=0
      // Inspect the toe below the first vane as well as the crown.
      // A painted triangle here is the body breaking through the liner.
      for(let j=0;j<=129;j++){
        const y=.358+.0018*j
        const a=min(1,(y-.353)/.042,(.599-y)/.074)
        const low=.992-a*.022,high=1.013+a*.016
        for(let z=low;z<high;z+=.001){
          const p=hit(y,z)[0]
          check(p&&p.mat!==69,key,'unlined outlet',q,mm(y),mm(z))
        }
      }
      for(let i=0;i<=42;i++){
        const y=.398+i*.00387
        let doorEnd=0,darkStart=0
        for(let j=0;j<=185;j++){
          const z=.899+j*.001,p=hit(y,z)[0]
          check(p&&p.d*q>.766,key,'side open',q,mm(y),mm(z))
          if(p?.mat===67&&p.red===17)doorEnd=z
          if(p?.mat!==69&&z>.943&&!darkStart)darkStart=z
        }
        check(doorEnd>.9&&darkStart-doorEnd>.014,key,'jamb gap',q,mm(y),mm(doorEnd),mm(darkStart))
        stand.push(mm(darkStart-doorEnd))
        const a=hit(y,.953).find(t=>t.mat===69),c=hit(y,1.086).find(t=>t.mat===69)
        const taps=hit(y,1.004),floor=taps.find(t=>t.mat===69)
        if(!a||!c||!floor){check(false,key,'missing material under vent',y);continue}
        const x=q*(a.d+.051/.133*(c.d-a.d)),sink=mm(x-q*floor.d)
        check(sink>5&&sink<38,key,'die depth',q,y,sink)
        depths.push(sink)
        if(taps[0]?.mat===67&&taps[0]?.red===9){
          bed++
          recess.push(mm(x-q*taps[0].d))
        }
      }
      for(const [h,left] of (d===2?[[.401,.958],[.459,.956],[.524,.965]]:[[.422,.957],[.504,.963]])){
        for(const z of [.984,.996,1.004,1.016,1.027]){
          const y=h+.196*(z-left)+.00175
          const taps=hit(y,z),tip=taps[0],under=taps.find(t=>t.mat===67&&t.red===9)
          check(tip?.mat===65,key,'foil hidden',q,mm(y),mm(z),tip?.mat)
          if(!tip||!under){check(false,key,'missing pressure wall',q,mm(y),mm(z));continue}
          metal++
          const relief=mm(q*(tip.d-under.d))
          check(relief>2&&relief<26,key,'vane height',q,mm(y),mm(z),relief)
          heights.push(relief)
          for(const eye of [[2.7*q,.44,1.715],[q*2.81,.918,1.921],[q*2.86,1.116,.197]]){
            if(rayClear([tip.d,y,z],eye,tri))visible++
            samples++
          }
        }
      }
      check(metal>8&&bed>18,key,'vent samples',q,metal,bed)
    }
    check(samples>55&&visible/samples>.85,key,'approach visibility',visible,samples)
    console.log(key,JSON.stringify({triangles:g.idx.length/3,rays,join,visible,samples,
      jambMM:[min(...stand),max(...stand)],dieMM:[min(...depths),max(...depths)],
      shadowMM:[min(...recess),max(...recess)],foilMM:[min(...heights),max(...heights)]}))
    if(!sharp)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%2*(W+gapPixels),top:(2*(2-d)+Math.floor(i/2))*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*2-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('outlet-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
