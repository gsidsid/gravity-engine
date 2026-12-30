// Hosted Node 24. THEMES=alpine SHEET=1 node tools/capital/dispatch/reedlineFit.mjs
// Mechanical complement to coachbodies 11, namiGauge & reedlinePane.
// Section the actual stamped shell, door and rear seats independently;
// a complete-vehicle width alone cannot establish contact at a shoe.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {monocoque}=await library('mobility/motor/monocoque.ts')
const {nami}=await library('mobility/workshop/marqueNami.ts')
const {canopy,lining}=await library('mobility/workshop/marqueCab.ts')
const {namiDoors}=await library('mobility/workshop/namiDoors.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const W=772,H=453,gap=4
const point=(v,n)=>v.slice(3*n,3*n+3)
const mm=x=>+(1000*x).toFixed(2)
const {abs,min,max}=Math
const flags=new Set()
let rays=0
const check=(ok,...message)=>{if(!ok&&flags.size<28)flags.add(message.join(' '))}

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





function along({pos:P,idx:I,uv,finish},axis) {
  const u=axis===0?2:0,v=axis===1?2:1
  const tri=[]
  for(let i=0;i<I.length;i+=3){
    const j=I[i],a=3*j,b=3*I[i+1],c=3*I[i+2]
    const x=P[a+u],y=P[a+v],l=P[b+u]-x,r=P[c+u]-x,m=P[b+v]-y,n=P[c+v]-y
    const det=l*n-m*r
    if(abs(det)<1e-11)continue
    const z=P[a+axis]
    tri.push({x,y,z,ax:x+min(0,l,r),bx:x+max(0,l,r),ay:y+min(0,m,n),by:y+max(0,m,n),
      m:m/det,n:n/det,l:l/det,r:r/det,h:P[b+axis]-z,k:P[c+axis]-z,
      stock:finish[j*2+1],pane:abs(uv[j*2])>.25&&abs(uv[j*2])<.5&&uv[j*2+1]<-9.95&&uv[j*2+1]>-11.95})
  }
  return (x,y,s=1)=>{
    rays++
    const hits=[]
    for(const t of tri){
      if(x<t.ax||x>t.bx||y<t.ay||y>t.by)continue
      const a=(x-t.x)*t.n-(y-t.y)*t.r,b=(y-t.y)*t.l-(x-t.x)*t.m
      if(a>=-1e-8&&b>=-1e-8&&a+b<=1.00000001)hits.push({d:s*(t.z+t.h*a+t.k*b),pane:t.pane,stock:t.stock})
    }
    return hits.sort((a,b)=>b.d-a.d)
  }
}

function measure(theme,lod){
  const make=emit=>{
    const w=new Works(),b={...vehicle(w,theme,4,lod),ink:nami.ink,accent:nami.accent}
    emit(b)
    return w.g
  }
  const sides=[-1,1]
  const skin=make(b=>monocoque(b,nami.frame))
  const outer=make(b=>{for(const s of sides)namiDoors(b,s,nami.frame)})
  const cap=make(b=>canopy(b,11,nami))
  const inside=make(b=>lining(b,11))
  const kit=new Works()
  fleet(kit,theme,11,lod)
  const key=theme+'/'+lod,arch=along(skin,0),panels=along(outer,0),side=along(kit.g,0)
  const glass=along(cap,0),top=along(cap,1),cushion=along(inside,1),seat=along(inside,2)
  const triangles=kit.g.idx.length/3,metric={triangles,step:[],pads:[],handles:[],doors:[]}
  check(triangles<=[6000,26000,62000][lod],key,'cost',triangles)
  for(const s of sides){
    // Verify all three closure folds independently of the backing tub.
    for(const z of [-.94,-.184,.944]){
      for(const y of [.3932,.543,.7331,.774]){
        const relief=[-.0077,-.0011,.0011,.0077].map(q=>panels(z+q,y,s)[0])
        check(relief.every(t=>t?.d>.87&&t.d<.962),key,'shut',s,z,y)
        check(relief[0]?.stock===69&&relief[3]?.stock===69&&relief[1]?.stock!==69&&relief[2]?.stock!==69,key,'missing key',s,z,y)
      }
    }
    if(lod)for(const z of [-.704,.044]){
      const face=side(z,.683,s)[0],returnFace=side(z-.128,.683,s)[0]
      check(face?.d>.946&&face.d<.955&&returnFace?.d<face.d-.007,key,'release',s,z,face?.d,returnFace?.d)
      metric.handles.push(mm(face?.d-returnFace?.d))
    }
    // The moving sash is solely on the near Alpine door. High rays
    // must enter the opening. The lower tenon is still laminated.
    for(const [z,y] of [[-.627,1.211],[-.725,1.09],[.21,1.396],[.28,1.057],[-1.487,1.139],[1.06,1.061]]){
      const ray=glass(z,y,s)[0],open=theme==='alpine'&&s<0&&z===.21
      check(open?!(ray?.d>.58):ray?.pane&&ray.d>.57,key,'light',s,z,y,JSON.stringify(ray))
    }
    for(const [lo,hi] of [[-.905,-.222],[-.145,.867]]){
      const d=Array.from({length:29},(_,i)=>panels(lo+(hi-lo)*i/28,.783,s)[0]?.d)
      check(min(...d)>.919&&max(...d)<.956,key,'door crest',s,lo,min(...d),max(...d))
      metric.doors.push([mm(min(...d)),mm(max(...d))])
    }
    for(const q of sides){
      const station=q>0?1.07:-1.09
      let gap=0
      // Read the section on the actual outer arch. The wrap returns
      // past that section; its outer face should cover the seam.
      for(const y of [.258,.288,.313,.327]){
        const z=station+q*.00042
        const a=arch(z,y,s)[0],d=panels(z,y,s)[0]
        check(a&&d,key,'arch reach',s,q,y,a?.d,d?.d)
        if(!a||!d)continue
        gap=max(gap,a.d-d.d)
        check(d.d>=a.d-.0001&&d.d<a.d+.038,key,'arch seat',s,q,y,mm(a.d),mm(d.d))
      }
      metric.step.push(mm(gap))
    }
    if(!lod)continue
    for(const rear of [false,true]){
      const x=s*.337,base=rear?1.166:1.244,peak=rear?1.273:s<0?1.411:1.37
      const z=rear?-1.035:-.08
      const chair=cushion(x,z)[0].d
      const crown=top(x,z).at(-1).d
      metric.pads.push([mm(chair),mm(crown-chair)])
      check(abs(chair-peak)<.009&&crown-chair>.132,key,'headroom',s,rear,chair,crown)
      for(const off of sides)for(const h of [-.006,.02,.036]){
        const p=seat(x+.062*off,base+h).filter(t=>abs(t.d-z)<.04)
        check(p.length,key,'neck rail',s,rear,off,h)
      }
    }
  }
  if(lod){
    // Through the centre seam there must be no third backrest.
    for(const y of [.881,.984,1.067]){
      for(const x of [.084,.121,.16]){
        const hits=seat(x,y).filter(p=>abs(p.d+1.0)<.141)
        check(x===.121?!hits.length:hits.length>=2,key,'fold',x,y,hits.length)
      }
    }
  }
  console.log(key,JSON.stringify(metric))
  return kit.g
}

const shots=[
  [[-2.54,1.42,2.405],[-.598,1.225,.898],1.42],
  [[-2.432,1.435,-2.66],[-.593,1.269,-1.183],1.304],
  [[2.716,.393,1.916],[.882,.341,1.066],1.823],
  [[-2.368,.582,-1.934],[-.818,.339,-.996],1.776],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const plates=[]
  for(const lod of [0,1,2]){
    const g=measure(theme,lod)
    if(!sharp||lod!==2)continue
    for(const [i,pose] of shots.entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      plates.push({input,left:(i%2)*(W+gap),top:Math.floor(i/2)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:2*W+gap,height:2*H+gap,channels:3,background:'#131B21'}})
    .composite(plates).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('reedlineFit-'+theme+'.jpg')
}
console.log([...flags],{rays,flags:flags.size})
if(flags.size)process.exitCode=1
