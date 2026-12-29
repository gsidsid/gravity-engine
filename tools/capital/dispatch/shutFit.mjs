// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/shutFit.mjs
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

// Measure the actual closed Nami from outside after assembly. In
// particular the exposed black end-cap was visible at z=-2.097 in
// oblique views although individual panel bounds had overlapped.
const poses=[
  [[-2.773,1.632,-4.634],[-.168,.864,-1.428],1.148],
  [[-1.953,1.458,-3.634],[-.571,.905,-2.269],1.571],
  [[.892,.888,4.821],[.028,.633,2.111],1.182],
  [[.008,.844,-4.539],[.014,.703,-2.231],1.141],
  [[1.349,1.503,-2.503],[.744,.918,-2.209],1.221],
  [[-1.119,.775,3.258],[-.529,.585,2.329],1.083],
]
const mm=x=>+(x*1000).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,11,d)
    const {g}=work,idx=[],aft=[]
    const count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'triangle budget',count)
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),v=ids.map(n=>point(g.pos,n))
      if(v.some(p=>abs(p[2])>1.983))idx.push(...ids)
      if(v.some(p=>p[2]<-2.031)&&v.some(p=>p[1]>.571))aft.push(...ids)
    }
    const face=planes({pos:g.pos,idx,uv:g.uv,finish:g.finish},2)
    const flank=planes({pos:g.pos,idx:aft,uv:g.uv,finish:g.finish},0)
    const deck=planes({pos:g.pos,idx:aft,uv:g.uv,finish:g.finish},1)
    const end=(s,x,y)=>face(x,y).at(s>0?-1:0)
    let lamps=0,exposed=0,stamp=0,sight=0,latch=0,plate=0,fillet=0,quarter=0
    const cover=[],steps=[]
    for(const q of [-1,1]){
      for(const s of [-1,1]){
        // Production toroids, directionals and the secondary light guide.
        for(const [x,y,band] of [[.552,.594,s>0?5:6],[.736,.592,9],[.38,s>0?.659:.681,s>0?5:6],[.662,.596,s>0?5:6]]){
          const t=end(s,x*q,y)
          check(t?.band===band&&abs(s*t.d-2.445)<1e-5,key,'lamp',s,x*q,y,t?.band,t?.d)
          lamps++
        }
        for(let i=0;i<=10;i++)for(let j=-8;j<=8;j++){
          const x=q*(.113+.005*i),y=(s>0?.694:.768)+.0054*j
          const t=end(s,x,y)
          check(t?.mat===69&&abs(s*t.d-2.412)<1e-5,key,'embossing',s,x,y,t?.d,t?.mat)
          stamp++
        }
      }
      // Observe the old exposed cap from behind and across the car.
      for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
        const x=q*(.795+.0027*i),y=.837+.0045*j
        const t=end(-1,x,y)
        check(t?.mat===69&&t.d< -2.098,key,'cap',x,y,t?.d,t?.mat)
        if(t)cover.push(-t.d-2.097)
        exposed++
      }
      // Follow the 18 mm corner fold of the original end cap. A nick
      // at the sharpest part of this turn was above the broad survey.
      for(let j=0;j<=50;j++)for(let m=0;m<=3;m++){
        const k=j/50,x=q*(.874-.018*k-.0006-.001*m)
        const y=.951+.023*k-.0006
        const t=end(-1,x,y)
        check(t?.mat===69&&t.d< -2.098,key,'bearing',x,y,t?.d,t?.mat)
        fillet++
      }
      // Survey out to the sides where fog glass meets the seal.
      // Stay either side of the two small heater filaments.
      for(const v of [.187,.393,.458,.717,.809]){
        for(let i=0;i<42;i++){
          const u=q*(.725+i*.0055),x=(.585+.086*v)*u
          const y=.902+.125*v-.009*u*u,z=-2.399+.024*u*u+.284*v
          const t=end(-1,x,y)
          check(t?.mat===71&&abs(t.d-z)<.006,key,'glass corner',x,y,t?.d,t?.mat)
          quarter++
        }
      }
      for(let j=0;j<24;j++){
        let x0
        const y=.719+.0098*j
        for(let i=0;i<56;i++){
          const z=-2.061-.002*i
          const t=flank(y,z).at(q>0?-1:0)
          check(t?.mat===69&&q*t.d>.836,key,'haunch',z,y,t?.d,t?.mat)
          if(x0&&t)steps.push(abs(x0-t.d))
          x0=t?.d
          exposed++
        }
      }
      for(let i=0;i<18;i++){
        const x=(.795+i*.002)*q
        for(let j=0;j<55;j++){
          const z=-2.099-.0047*j
          const t=deck(z,x).at(-1)
          check(t?.mat===69&&t.d>.763,key,'deck',x,z,t?.d,t?.mat)
          exposed++
        }
      }
    }
    check(max(...steps)<.004,key,'haunch step',mm(max(...steps)))
    for(let i=-24;i<=24;i++)for(let j=0;j<=12;j++){
      const x=.023*i,y=.911+.008*j
      const t=end(-1,x,y)
      let v=(y-.902)/.125,u=x/.585
      for(let k=0;k<6;k++){u=x/(.585+.086*v);v=(y-.902+.009*u*u)/.125}
      const pane=2.399-.024*u*u-.284*v
      check(t&&abs(-t.d-pane)<.012,key,'demister',x,y,t?.d,pane)
      sight++
    }
    for(let j=-21;j<=21;j++){
      const x=.008*j
      const t=end(-1,x,.865)
      check(t&&-t.d>2.419&&-t.d<2.438,key,'finger pull',x,t?.d)
      latch++
      for(let i=-7;i<=7;i++){
        const y=.558+i*.009
        const p=end(-1,x,y)
        check(p?.mat===72&&abs(-p.d-2.413)<1e-5,key,'registration',x,y,p?.d,p?.mat)
        plate++
      }
    }
    console.log(key,JSON.stringify({triangles:count,lamps,stamp,exposed,fillet,sight,quarter,latch,plate,
      coveringMM:mm(min(...cover)),maxStepMM:mm(max(...steps))}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('shut-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
