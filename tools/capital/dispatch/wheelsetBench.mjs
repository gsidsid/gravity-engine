// Hosted tyre and wheelhouse check. Uses the actual #330/337 hand, offset,
// height and FOV. Analytical lock includes every steered angle and spin.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {vesper}=await library('mobility/workshop/marqueVesper.ts')
const {monocoque,rib}=await library('mobility/motor/monocoque.ts')
const {coachPanels}=await library('mobility/workshop/marqueModels.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=728,H=408,gap=4
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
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




const mm=x=>+(1e3*x).toFixed(3)

const {vehicle,sides}=await library('../urban/fleet/schedule.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {estate}=await library('mobility/motor/estate.ts')
function clearance(car,theme,d,name,id){
  const mm = x => +(1000*x).toFixed(2)
  const plus = (a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
  const diff = (a,b)=>plus(a,b,-1)
  const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const vec = (g,i)=>g.pos.slice(3*i,3*i+3)
  const cos=Math.cos(steerLock),sin=Math.sin(steerLock)

  // Squared distance from the wheel pivot to a clipped convex polygon.
  // Test the interior as well as every edge to catch large floor sheets.
  function nearest(poly){
    const a=poly[0]
    let min=Infinity
    for(let i=0;i<poly.length;i++){
      const b=poly[i],c=poly[(i+1)%poly.length]
      const v=diff(c,b),t=Math.max(0,Math.min(1,-dot(v,b)/Math.max(1e-14,dot(v,v))))
      const p=plus(b,v,t)
      min=Math.min(min,dot(p,p))
      if(i<1||i+1===poly.length)continue
      const u=diff(b,a),w=diff(c,a)
      const aa=dot(u,u),ab=dot(u,w),bb=dot(w,w),d=aa*bb-ab*ab
      if(d<1e-16)continue
      const x=(-dot(a,u)*bb+dot(a,w)*ab)/d,y=(-dot(a,w)*aa+dot(a,u)*ab)/d
      if(x>=0&&y>=0&&x+y<=1){
        const hit=plus(plus(a,u,x),w,y)
        min=Math.min(min,dot(hit,hit))
      }
    }
    return Math.sqrt(min)
  }
  function clip(poly,n,h){
    const out=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length]
      const u=dot(a,n)-h,v=dot(b,n)-h
      if(u<=0)out.push(a)
      if((u<=0)!==(v<=0))out.push(plus(a,diff(b,a),u/(u-v)))
    }
    return out
  }

  // A point inside the rotating rigid tyre obeys BOTH the swept sphere
  // bound and |x| cos(lock) - |z| sin(lock) <= max axial displacement.
  // Split the two half-spaces at z=0 and clip each *whole* triangle.
  // Expand by 7 mm to cover all steering directions, not sampled poses.
  function steer(car,g,b,name){
    let gap=Infinity,examined=0; const sweeps=[]
    const margin=.007
    for(const z of b.axles)for(const s of sides){
      const p=[s*b.track,b.r,z]
      const [[from,end]]=car.uniforms.filter(([i,,v,u])=>s*car.g.pos[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-b.r*.25)<1e-6)
      let half=0,radius=0
      for(let i=from;i<end;i++){
        const v=diff(vec(car.g,i),p)
        half=Math.max(half,Math.abs(v[0]))
        radius=Math.max(radius,Math.hypot(...v))
      }
      let closest=Infinity;const lim=radius+.12
      for(let i=0;i<g.idx.length;i+=3){
        const tri=[0,1,2].map(k=>diff(vec(g,g.idx[i+k]),p))
        if([0,1,2].some(k=>tri.every(v=>v[k]>lim)||tri.every(v=>v[k]<-lim)))continue
        for(const q of sides){
          let poly=clip(tri,[0,0,-q],0)
          for(const j of sides)poly=clip(poly,[j*cos,0,-q*sin],half+margin)
          if(!poly.length)continue
          const d=nearest(poly)-radius
          examined++
          if(d<margin&&d<gap)console.log(name,'tire clearance',s,z,i/3,mm(d),tri.map(v=>v.map(mm)))
          gap=Math.min(gap,d);closest=Math.min(closest,d)
        }
      }
      sweeps.push({side:s,z,ballMM:mm(radius),gap:mm(closest)})
    }
    check(gap>=margin,name,'entered wheel sweep',mm(gap))
    return {sweeps,examined}
  }

  const skin=new Works()
  const b=vehicle(skin,theme,id===10?0:4,d)
  if(id===4)estate(b)
  else {
    monocoque({...b,ink:vesper.ink,accent:vesper.accent},vesper.frame)
    coachPanels(b,10)
  }
  return steer(car,skin.g,b,name)
}


// Measured using the metadata of #337b fleet-vesper-road and #330i
// fleet-ordo-profile. Rebuild the exact same eye in car coordinates.
const shots={
  10:{w:1456,center:[865.4812603199953,431.9885,-6015.008574421347],fov:.8853715777941633,
    tangent:[.6075719279401185,.7942646614190558],
    from:[869.390743530379,432.6784586,-6017.715643184189],
    at:[865.5298660742304,432.70423999999997,-6014.945033248433]},
  4:{w:1264,center:[-10464.878707209802,827.9885,-1421.2929436024965],fov:.8664014715104863,
    tangent:[.11273935162400785,-.9936245964122459],
    from:[-10460.253327337445,829.297595,-1420.006347104228],
    at:[-10464.887726357932,828.88436,-1421.2134536347835]}
}
function camera(id){
  const {w,center,tangent:[dx,dz],from,at,fov}=shots[id]
  const local=v=>{
    const [x,y,z]=v.map((p,i)=>p-center[i])
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),fov,w]
}

const round=x=>+x.toFixed(3)
function compare(work,id,lod,z){
  const {pos}=work.g
  const [eye,target,fov,width]=camera(id),s=Math.sign(eye[0])
  const f=unit(sub(target,eye)),right=unit(cross(f,[0,1,0]))
  const scale=.5*width*9/16/Math.tan(fov/2)
  const project=p=>scale*dot(right,sub(p,eye))/dot(f,sub(p,eye))
  const [[start,end]]=work.uniforms.filter(([i,,v,u])=>s*pos[i*3]>0&&abs(v+32+z)<1e-6&&abs(u-.343*.25)<1e-7)
  const tyre=[]
  for(let i=start;i<end;i++)tyre.push(project(point(pos,i)))
  const radius=id===10?.379:.391, land=id===10?.368:z>0?.375:.37
  const outer=id===10?.408:.43
  const axle=[s*.714,.343,z]
  const result=[]
  for(const d of [-1,1]){
    const seat=h=>{
      let best=0
      for(let i=0;i<pos.length;i+=3){
        if(abs(pos[i+1]-.343)<1e-6&&abs(pos[i+2]-z-d*h)<1e-6)best=max(best,s*pos[i])
      }
      return best?[s*best,.343,z+d*h]:null
    }
    const mouth=seat(radius),cap=seat(outer),felt=seat(land)
    check(!!mouth&&!!cap,'no mouth or crown',id,lod,z,d)
    const dir=Math.sign(project(cap)-project(axle)),tyreEdge=dir>0?max(...tyre):min(...tyre)
    const gap=p=>dir*(project(p)-tyreEdge)
    let old=mouth
    if(id===10){
      const line=rib(vesper.frame,z+d*outer)
      old=[s*(line[2]+(lod===2?.002:lod===1?-.011:-.012)),.343,z+d*radius]
    }
    if(id===4&&z>0)old=[cap[0]+s*(lod===2?.002:-.013),.343,z+d*radius]
    if(id===4||lod>0)check(!!felt,'felt return missing',id,lod,z,d)
    const projected=gap(felt??mouth)
    if(gap(old)>9&&felt)check(projected<gap(old)-1.5,'void not reduced',id,lod,z,d,projected)
    if(id===10)check(s*mouth[0]>=.819&&s*mouth[0]<=.842,'Vesper mouth outside',lod,z,d,mouth[0])
    result.push({side:d,width:mm(s*mouth[0]),bore:mm(land-.343),old:round(gap(old)),metal:round(gap(mouth)),return:round(projected)})
  }
  return result
}
function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const [row,id] of [10,4].entries()){
    for(const lod of [0,1,2]){
      const work=new Works(),key=[theme,id,lod].join('/')
      fleet(work,theme,id,lod)
      const bound=clearance(work,theme,lod,key,id)
      const front=compare(work,id,lod,1.49),rear=compare(work,id,lod,-1.51)
      console.log(key,JSON.stringify({triangles:work.g.idx.length/3,bound,front,rear}))
      if(!sharp||lod!==2)continue
      const [eye,target,fov]=camera(id),s=Math.sign(eye[0])
      compress(work)
      const photos=[[eye,target,.28125/Math.tan(fov/2)],
        [eye,[s*.782,.411,id===10?1.49:-1.51],2.02],
        [[s*3.44,.55,id===10?-3.22:3.19],[s*.776,.408,id===10?-1.51:1.49],1.506]]
      for(const [tile,pose] of photos.entries()){
        const {data}=image(work.g,...pose,W*2,H*2)
        const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
        tiles.push({input,left:tile*(W+gap),top:row*(H+gap)})
      }
    }
  }
  if(sharp)await sharp({create:{width:W*3+gap*2,height:H*2+gap,channels:3,background:'#182028'}})
    .composite(tiles).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toFile('wheelset-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
