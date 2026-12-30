// Hosted only. Read the real two production tire casings. Match the
// street cameras, then rotate the complete wheel groups independently
// of the fixed linings, preserving the prescribed 11.9 mm road datum.
// The neutral stock images inspect geometry. footprintOptic verifies
// the paint path in shader, separately from this geometry experiment.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=720,H=405,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,cos,sin,hypot}=Math,step=2*Math.PI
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


function minRadius(P){
  let r=Infinity,positive=0,negative=0
  for(let i=0;i<3;i++){
    const [,x,y]=P[i],[,a,b]=P[(i+1)%3]
    const dx=a-x,dy=b-y,l=dx**2+dy**2
    const k=l===0?0:min(1,max(0,-(x*dx+y*dy)/l))
    r=min(r,hypot(x+dx*k,y+dy*k))
    const cross=x*b-y*a
    if(cross>1e-12)positive++
    if(cross< -1e-12)negative++
  }
  return (negative===3||positive===3)?0:r
}
// Cast from outside each hub using actual production triangles. Spokes
// taper into the bearing and must remain visible as separate gaps.
function sample(T,r,count=288){
  const hits=new Float64Array(count).fill(-Infinity)
  for(const tri of T){
    if(max(...tri.map(p=>hypot(p[1],p[2])))<r||minRadius(tri)>r)continue
    const [p,q,h]=tri,u=sub(q,p),v=sub(h,p)
    const d=u[1]*v[2]-v[1]*u[2]
    if(abs(d)<1e-13)continue
    for(let k=0;k<count;k++){
      const a=step*(k+.377)/count
      const y=r*cos(a)-p[1],z=r*sin(a)-p[2]
      const i=(y*v[2]-z*v[1])/d,j=(z*u[1]-y*u[2])/d
      if(i>=0&&j>=0&&i+j<=1)hits[k]=max(hits[k],p[0]+u[0]*i+v[0]*j)
    }
  }
  return Array.from(hits)
}
function readings(v,threshold){
  return [v.filter((x,j)=>x>threshold&&v[(j+v.length-1)%v.length]<=threshold).length,
    +(v.filter(x=>x>threshold).length/v.length).toFixed(4)]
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
function street(center,[dx,dz],from,at,fov){
  const local=world=>{
    const [x,y,z]=sub(world,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}


function shift(g,start,end,z,a){
  const turn=(v,i,y,z)=>{
    const j=3*i,b=v[j+1]-y,c=v[j+2]-z
    v[j+1]=b*cos(a)-c*sin(a)+y
    v[j+2]=c*cos(a)+b*sin(a)+z
  }
  for(let i=start;i<end;i++){turn(g.pos,i,.343,z);turn(g.norm,i,0,0)}
}

const rear=street([9842.667437864913,552.9885,7697.196982840501],[-.8026674304591764,.5964268572759474],
  [9843.792447410335,554.90953072,7691.774899244694],[9842.73165125935,553.6227120000001,7697.149268691919],.8352581521299931)
const side=street([865.4812603199953,431.9885,-6015.008574421347],[.6075719279401185,.7942646614190558],
  [869.390743530379,432.6784586,-6017.715643184189],[865.5298660742304,432.70423999999997,-6014.945033248433],.8853715777941633)
const travel=.0119
const radius=p=>hypot(p[1],p[2])
function inspect(work,key,s,z,id,d){
  const {pos,idx}=work.g
  const groups=work.uniforms.filter(([i,,a,t])=>s*pos[i*3]>0&&abs(a+32+z)<1e-6&&abs(t-.343*.25)<1e-7)
  check(groups.length===1,key,'missing steering',s,z,groups.length)
  const [[start,end]]=groups
  const local=i=>[s*pos[3*i]-.714,pos[3*i+1]-.343,pos[3*i+2]-z]
  const belt=[],disc=[],lands=new Map(),vents=[]
  let hi=-Infinity
  for(let i=start;i<end;i++){
    const p=local(i),r=radius(p)
    check(r<=.343001&&p[0]<=.12201,key,'overhang',s,z,r,p[0])
    hi=max(hi,r)
    if(abs(r-.343)<1e-6)lands.set(p.map(mm).join(),p)
  }
  for(let j=0;j<idx.length;j+=3)if(idx[j]>=start&&idx[j]<end){
    const a=idx.slice(j,j+3).map(local)
    if(a.every(p=>p[0]>.073&&radius(p)>.245))belt.push(a)
    if(a.every(p=>p[0]<.025&&radius(p)<.182))disc.push(a)
  }
  let patch=Infinity,span=Infinity,sag=0,count=0
  for(let turn=0;turn<72;turn++){
    const a=step*turn/72+.00374*turn,ca=cos(a),sa=sin(a)
    const floor=[]
    for(const [x,y,w] of lands.values()){
      const h=.343+y*ca-w*sa
      if(h<=travel)floor.push([x,y*sa+w*ca,h])
    }
    const ext=i=>max(...floor.map(p=>p[i]))-min(...floor.map(p=>p[i]))
    check(floor.length>=2,key,'unsupported',s,z,turn)
    patch=min(patch,ext(1));span=min(span,ext(0))
    sag=max(sag,min(...floor.map(p=>p[2])))
    count+=floor.length
  }
  check(abs(hi-.343)<1e-6&&span>.123&&sag<travel,key,'support',hi,mm(span),mm(sag))
  if(!d)return {start,end,z,patch:mm(patch),span:mm(span),count}
  const row=sample(disc,.14,1080)
  check(min(...row)>.002&&max(...row)<.00431,key,'rotor',min(...row),max(...row))
  if(d<2)return {start,end,z,patch:mm(patch),span:mm(span),count}
  check(patch>.117,key,'lost footprint',mm(patch))
  const throat=sample(belt,.319,1440)
  const [slots,fill]=readings(throat,.104)
  const [marks]=readings(sample(belt,.289,1440),.1161)
  check(min(...throat)>.094&&slots>=45&&slots<=51&&fill>.51&&fill<.972,key,'heel exits',s,z,slots,fill,mm(min(...throat)))
  check(marks>=8,key,'wear witness',s,z,marks)
  // The rotor slots are visible in the unoccluded part of the swept
  // bright track. The GT has twelve slots, the tourer nine.
  const [reliefs]=readings(row,.00358)
  check(reliefs===(id===10?9:12),key,'milled tracks',s,z,reliefs)
  for(const r of [.308,.313,.319,.323,.327]){
    const cut=sample(belt,r,768)
    const depth=mm(max(...cut)-min(...cut))
    check(Number.isFinite(depth)&&depth>.86,key,'unrelieved shoulder',r,depth)
    vents.push(depth)
  }
  return {start,end,z,patch:mm(patch),span:mm(span),sag:mm(sag),count,vents,slots,marks,reliefs}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const id of [10,17])for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+id+'/'+d
    fleet(work,theme,id,d)
    const g=work.g,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'budget',count)
    const wheels=[]
    for(const s of [-1,1])for(const z of [-1.51,1.49])wheels.push(inspect(work,key,s,z,id,d))
    console.log(key,count,JSON.stringify(wheels))
    if(!sharp||d<2)continue
    const view=[
      id===10?side:rear,
      [[2.473,.396,1.637],[.764,.353,1.49],1.284],
      [[-1.716,.417,-2.155],[-.749,.385,-1.515],.84],
      [[1.571,.204,2.114],[.752,.158,1.634],1.179],
      [[2.473,.396,1.637],[.764,.353,1.49],1.284],
      [[1.052,.467,-2.345],[.726,.383,-1.633],1.112],
    ]
    const before=g.pos.slice()
    compress(work)
    for(const [i,p] of view.entries()){
      if(i===3){
        for(let j=0;j<before.length;j++)g.pos[j]=before[j]
        for(const a of wheels)shift(g,a.start,a.end,a.z,.241)
        compress(work)
      }
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:((id===10?0:2)+Math.floor(i/3))*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('footprintFit-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
