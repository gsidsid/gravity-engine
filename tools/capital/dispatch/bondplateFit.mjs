// Hosted Node 24. Project all triangles at each of the actual #410
// eyes onto the physical face of the registration and warning plates.
// The optical check clips the full area of each glyph, not a few rays
// through the middle, including the space reserved for live artwork.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=834,H=483,gap=6
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,cos,sin}=Math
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
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]-.32*n[2])+.28*Math.max(0,view)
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





const {setLine}=await library('letterpress/measure.ts')
const {trafficPaint}=await library('mobility/trafficPaint.ts')
for(const word of ['registrationInk(q,px,yard,job,unit,bright)','outer?150.:92.', '207.-edge.x,67.-edge.y','p.y-(field?.621:estate?.558:cab?.452:.498)'])
  check(trafficPaint.includes(word),'Plate artwork changed, update geometry check:',word)
const eyes=[
  ['signals',[1.414,.797,-4.483]],
  ['buffers',[-2.049,.829,-5.221]],
  ['dock',[.236,.966,-5.579]],
  ['road',[4.53,1.486,-6.625]],
  ['walk',[-1.095,1.636,-5.421]],
  ['rear',[0,1.18,-9.41]]
]
const flatten=(a,k)=>a.map(p=>+p.toFixed(k))
const close=(p,q)=>Math.abs(p-q)<.000001
const shift=(x,y,h)=>x.map((a,i)=>a+(y[i]-a)*h)
function clip(polygon,k,side,at){
  const out=[]
  let a=polygon[polygon.length-1]
  let h=(a[k]-at)*side
  for(const b of polygon){
    const v=(b[k]-at)*side
    if((v>=0)!==(h>=0))out.push(shift(a,b,h/(h-v)))
    if(v>=0)out.push(b)
    a=b;h=v
  }
  return out
}
function area(P){
  if(P.length<3)return 0
  let area=0,a=P.at(-1)
  for(const b of P){
    area+=a[0]*b[1]-a[1]*b[0]
    a=b
  }
  return Math.abs(area)*.5
}
function inBox(P,x,y,w,h){
  for(const [i,q] of [[0,x],[1,y]]){
    const r=.5*(i?h:w)
    if(P.every(p=>p[i]<=q-r)||P.every(p=>p[i]>=q+r))return 0
    P=clip(P,i,1,q-r)
    if(!P.length)return 0
    P=clip(P,i,-1,q+r)
    if(!P.length)return 0
  }
  return area(P)
}
function surfaces(g){
  const tri=[]
  for(let i=0;i<g.idx.length;i+=3){
    const a=g.idx[i],b=g.idx[i+1],c=g.idx[i+2]
    if(min(g.pos[a*3+2],g.pos[b*3+2],g.pos[c*3+2])> -2.87)continue
    const p=[a,b,c].map(j=>point(g.pos,j))
    tri.push({p,z:min(...p.map(v=>v[2])),n:g.norm[a*3+2]})
  }
  return tri
}
let fields=0,triangles=0,checks=0
function full(T,key,name,x,y,z,w,h,level=1){
  const cap=T.filter(t=>t.n<-.95&&t.p.every(v=>close(v[2],z))&&inBox(t.p,x,y,w,h)>1.e-13)
  const face=cap.reduce((a,t)=>a+inBox(t.p,x,y,w,h),0)
  // For glyphs, insist on true cast faces spanning the caption and
  // reject any cap stretching beyond the clearance area.
  if(level===1)check(abs(face-w*h)<1.e-7,key,name,'missing backing',face,w*h)
  else {
    check(face>w*h*.045&&face<w*h*.87,key,name,'missing glyphs',face,w*h)
    const q=cap.flatMap(t=>t.p)
    check(q.every(([u,v])=>abs(u-x)<=w*.5+.000001&&abs(v-y)<=h*.5+.000001),
      key,name,'outsize lettering')
    const {sorts,scale}=setLine(level,name,w,h,true)
    let ink=0,count=0
    for(const {form:[,xy,,lid]} of sorts)for(let i=0;i<lid.length;i+=3){
      const pts=[lid[i],lid[i+1],lid[i+2]].map(k=>[xy[2*k]*scale,xy[2*k+1]*scale])
      ink+=area(pts);count++
    }
    check(Math.abs(ink-face)<1.e-8&&cap.length===count,key,name,'incomplete type',ink,face,count,cap.length)
  }
  triangles+=cap.length
  for(const [label,eye] of eyes){
    let blocked=0,first
    fields++
    for(const t of T){
      if(t.z>=z-.000001)continue
      const front=clip(t.p,2,-1,z-.000001)
      const v=front.map(p=>shift(eye,p,(z-eye[2])/(p[2]-eye[2])))
      const overlap=inBox(v,x,y,w,h)
      checks++
      if(overlap<.00000000001)continue
      if(!first)first=flatten(t.p[0],5)
      blocked+=overlap
    }
    check(blocked===0,key,name,label,'obstruction mm2',+(blocked*1.e6).toFixed(3),first)
  }
}

const poses=[
 [[.236,.966,-5.579],[0,.726,-3.13],1.003],
 [[1.414,.797,-4.483],[.219,.631,-3.174],1.148],
 [[-2.049,.829,-5.221],[-.279,.875,-3.051],1.17],
 [[-.931,.844,-3.942],[-.231,1.164,-2.95],1.415],
 [[-.932,.726,-4.616],[-.021,.608,-3.165],1.38],
 [[.007,.735,-4.337],[.008,.609,-3.21],1.159],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const [row,id] of [2,7,5].entries())for(const lod of [0,1,2]){
    const w=new Works(),g=w.g
    fleet(w,theme,id,lod)
    const key=theme+'/'+id+'/'+lod
    const T=surfaces(g)
    // Includes all six dies at ±30, 92 and 150 mm as well as side
    // validation ink and all four bushes. The physical retention
    // bolts sit outboard of this field on the silver outer border.
    full(T,key,'live registration',0,.498,-3.21,.4,.126)
    if(lod===2){
      full(T,key,'HV',-.186,.701,-3.1965,.084,.033,'flight')
      full(T,key,theme==='ice'?'FST':theme==='badlands'?'COP':'RNG',.186,.701,-3.1965,.084,.033,'flight')
      if(id===7)full(T,key,'KEEP CLEAR',-.227,1.169,-2.947,.386,.051,theme)
    }
    console.log(key,g.idx.length/3,'tris',fields,'fields',flags.size,'issues')
    if(!sharp||lod!==2)continue
    for(const col of [0,1]){
      const {data}=image(g,...poses[2*row+col],W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:col*(W+gap),top:row*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*2-gap,height:(H+gap)*3-gap,channels:3,background:'#1c232a'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('bondplate-'+theme+'.jpg')
}
console.log({fields,checks,triangles,issues:flags.size})
for(const issue of flags)console.log('FAIL',issue)
if(flags.size)process.exitCode=1
