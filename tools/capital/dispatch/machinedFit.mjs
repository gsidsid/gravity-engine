// Hosted Vesper turbine proof. No lighting or vehicle runtime changes.
// Compare the actual #357b frame to the assembled vanes, then phase only
// the articulated group. Uprights and calipers stay on the same spindle.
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

const {vehicle}=await library('../urban/fleet/schedule.ts')
const {jig}=await library('mobility/workshop/rimTool.ts')
const {upright}=await library('mobility/workshop/rimBrake.ts')
const poses=[
  street([865.4812603199953,431.9885,-6015.008574421347],[.6075719279401185,.7942646614190558],
    [869.390743530379,432.6784586,-6017.715643184189],[865.5298660742304,432.70423999999997,-6014.945033248433],.8853715777941633),
  [[2.761,.408,1.518],[.812,.343,1.49],1.378],
  [[-2.117,.575,-2.231],[-.8,.342,-1.503],1.036],
  [[2.142,.634,1.619],[.835,.385,1.482],1.315],
  [[2.761,.408,1.518],[.812,.343,1.49],1.378],
  [[-2.183,.334,-2.664],[-.782,.352,-1.528],1.178]
]
const deg=t=>+(t*360/step).toFixed(2)
const radius=p=>hypot(p[1],p[2])
function shift(g,start,end,z,a){
  const turn=(v,i,y,z)=>{
    const j=3*i,b=v[j+1]-y,c=v[j+2]-z
    v[j+1]=b*cos(a)-c*sin(a)+y
    v[j+2]=c*cos(a)+b*sin(a)+z
  }
  for(let i=start;i<end;i++){turn(g.pos,i,.343,z);turn(g.norm,i,0,0)}
}
function measure(work,theme,d,s,z,key){
  const {idx,pos,norm}=work.g
  const groups=work.uniforms.filter(([i,,a,t])=>s*pos[i*3]>0&&abs(a+32+z)<.00001&&abs(t-.343*.25)<.00001)
  check(groups.length===1,key,'wheel group',s,z)
  const [[start,end]]=groups
  const local=(g,i)=>[s*g.pos[i*3]-.714,g.pos[i*3+1]-.343,g.pos[i*3+2]-z]
  const blades=[],rings=new Map(),wheel=[]
  for(let i=0;i<idx.length;i+=3){
    if(idx[i]<start||idx[i]>=end)continue
    const ids=idx.slice(i,i+3),tri=ids.map(j=>local(work.g,j))
    wheel.push(tri)
    const r=tri.map(radius),lo=min(...r),hi=max(...r)
    if(lo<.058||hi>.239||hi<.0699||hi-lo<.0083||tri.some(p=>p[0]<.042))continue
    blades.push({lo:minRadius(tri),hi,x:min(...tri.map(p=>p[0]))})
    for(let j=0;j<3;j++){
      const [x,y,v]=tri[j],n=point(norm,ids[j])
      const a=Math.atan2(v,y),pitch=step/6,index=Math.round(a/pitch)
      const t=a-index*pitch,k=Math.round(r[j]*1000)
      if(!rings.has(k))rings.set(k,Array(6).fill(null))
      const slot=(index+6)%6,arr=rings.get(k),old=arr[slot]
      if(!old||x>old.x+1e-7||abs(x-old.x)<1e-7&&n[0]*s>old.n[0]*s)arr[slot]={x,t,n}
    }
  }
  const markers=[...rings.keys()].sort((a,b)=>a-b)
  check(markers.length===(d===2?10:6),key,'rolled steps',markers)
  const outline=[],bow=[],tilt=[]
  for(let i=0;i<6;i++){
    const line=markers.map(k=>rings.get(k)[i])
    if(line.some(p=>!p)){check(false,key,'vane fracture',i);continue}
    outline.push(deg(line.at(-1).t-line[0].t))
    for(let j=1;j<line.length;j++){
      const u=line[j-1],v=line[j]
      tilt.push(deg(Math.acos(min(1,dot(v.n,u.n)))))
      check(v.t>u.t,key,'undercut in highlight',i,j)
    }
    const crest=max(...line.map(p=>p.x))
    bow.push(mm(crest-.5*(line[0].x+line.at(-1).x)))
  }
  check(min(...outline)>41&&max(...outline)<46,key,'vane sweep',outline)
  check(min(...bow)>15,key,'flat casting',bow)
  check(max(...tilt)<(d===2?24:35),key,'highlight break',max(...tilt))
  // Conservative axial clearance over the entire radial interval of
  // every fixed brake and blade triangle covers every rotation angle.
  const fixed=new Works()
  upright(jig(vehicle(fixed,theme,0,d),s,z))
  let recess=Infinity
  const f=fixed.g
  for(let i=0;i<f.idx.length;i+=3){
    const tri=f.idx.slice(i,i+3).map(j=>local(f,j))
    const lo=minRadius(tri),hi=max(...tri.map(radius)),x=max(...tri.map(p=>p[0]))
    for(const a of blades)if(hi>=a.lo&&lo<=a.hi)recess=min(recess,a.x-x)
  }
  check(recess>.011&&recess<.05,key,'brake envelope',mm(recess))
  // Six real openings, with the rotor behind them. Both rolled ends
  // are embedded in the two continuous faces, not touching their rims.
  const coverage=[]
  for(const r of [.107,.134,.158,.181,.203]){
    const row=sample(wheel,r,432),[slots,solid]=readings(row,.046)
    check(slots===6&&solid>.32&&solid<.74,key,'blade passages',r,slots,solid)
    coverage.push(solid)
  }
  const wheelLip=min(...sample(wheel,.232,576))
  const root=min(...sample(wheel,.061,294))
  check(wheelLip>.104&&root>.085,key,'open ring',mm(wheelLip),mm(root))
  return {start,end,z,tri:blades.length,turn:min(...outline),bend:min(...bow),
    maxTilt:max(...tilt),recess:mm(recess),open:coverage.map(s=>+(1-s).toFixed(3))}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,10,d)
    const g=work.g,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'budget',count)
    const wheels=[]
    if(d)for(const s of [-1,1])for(const z of [-1.51,1.49])
      wheels.push(measure(work,theme,d,s,z,key+'/'+s+'/'+z))
    console.log(key,count,JSON.stringify(wheels))
    if(!sharp)continue
    const unloaded=d===2?g.pos.slice():null
    compress(work)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      if(i===4){
        for(let j=0;j<g.pos.length;j++)g.pos[j]=unloaded[j]
        for(const {start,end,z} of wheels)shift(g,start,end,z,.236)
        compress(work)
      }
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('machinedFit-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
