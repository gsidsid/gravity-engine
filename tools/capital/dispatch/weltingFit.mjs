// Hosted tyre and wheelhouse check. Uses the actual #334 / #345 hand, offset,
// height and FOV. Analytical lock includes every steered angle and spin.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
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
function clearance(car,theme,d,name){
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
  const b=vehicle(skin,theme,0,d)
  coachPanels(b,17)
  return steer(car,skin.g,b,name)
}

// Use actual intersections between the pressure shell and a radial
// gauge plane. Sampling a second plane through the felt catches a hem
// folded the wrong way, even if the iron flange is seated.
function fit(theme,mode){
  const w=new Works()
  coachPanels(vehicle(w,theme,0,mode),17)
  const {idx,pos}=w.g
  const range={metal:[],fibre:[]}
  for(const s of [-1,1])for(const hub of [-1.51,1.49]){
    for(const [gauge,results] of [[.799,range.metal],[.778,range.fibre]]){
      const faces=[]
      for(let i=0;i<idx.length;i+=3){
        const a=point(pos,idx[i]),b=point(pos,idx[i+1]),c=point(pos,idx[i+2])
        if(s*gauge<min(a[0],b[0],c[0])||s*gauge>max(a[0],b[0],c[0]))continue
        if(max(a[1],b[1],c[1])<.343||min(a[1],b[1],c[1])>.78)continue
        if(min(a[2],b[2],c[2])>hub+.412||max(a[2],b[2],c[2])<hub-.412)continue
        const v=sub(b,a),w=sub(c,a),p=sub([s*gauge,.343,hub],a)
        faces.push({v,w,p,j:cross(p,v)})
      }
      for(let i=0;i<97;i++){
        const angle=(i+.231)*Math.PI/97,dir=[0,sin(angle),cos(angle)]
        let r=Infinity
        for(const {v,w,p,j} of faces){
          const g=cross(dir,w),det=dot(g,v)
          if(abs(det)<1e-12)continue
          const a=dot(p,g)/det,b=dot(dir,j)/det,next=dot(w,j)/det
          if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001&&next>.313)r=min(r,next)
        }
        results.push(r)
        check(r>.362&&r<.394,theme,mode,'open or closed return',gauge,s,hub,i,r)
        if(gauge===.778)check(r<.377,theme,mode,'no fibre edge',s,hub,i,r)
      }
    }
  }
  return {rays:range.metal.length*2,
    fold:[mm(min(...range.metal)),mm(max(...range.metal))],
    seal:[mm(min(...range.fibre)),mm(max(...range.fibre))]}
}

const shots=[
  {w:1264,center:[9842.667437864913,552.9885,7697.196982840501],fov:.8413201072730148,
    tangent:[-.8026674304591764,.5964268572759474],
    from:[9839.197244021054,554.2776127200001,7694.245501440274],
    at:[9842.603224470477,553.6227120000001,7697.2446969890825]},
  {w:1264,center:[8635.26330866152,360.014,6454.1953414577565],fov:.640116268709156,
    tangent:[.8756046910723188,-.4830283894059947],
    from:[8637.452246294166,361.47824428,6448.490384563237],
    at:[8635.333357036807,360.648212,6454.156699186604]},
  {w:1264,center:[9842.667437864913,552.9885,7697.196982840501],fov:.8352581521299931,
    tangent:[-.8026674304591764,.5964268572759474],
    from:[9843.792447410335,554.90953072,7691.774899244694],
    at:[9842.73165125935,553.6227120000001,7697.149268691919]}
]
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
  const axle=[s*.714,.343,z]
  const result=[]
  for(const d of [-1,1]){
    // Keep wheel diameter and camera fixed. The original 619348b4a
    // hem at the same spring station projected at radius 381 mm and
    // 9/17 mm inboard of the 404 mm outside pressing.
    const seat=h=>{
      let best=0
      for(let i=0;i<pos.length;i+=3){
        if(abs(pos[i+1]-.343)<1e-6&&abs(pos[i+2]-z-d*h)<1e-6)best=max(best,s*pos[i])
      }
      return best?[s*best,.343,z+d*h]:undefined
    }
    const paint=seat(.404),lip=seat(.381),felt=seat(.369),bed=seat(.393)
    check(!!paint&&!!felt&&(!lod||!!(bed&&lip)),id,lod,z,d,'missing seat')
    if(!paint||!felt||lod&&(!bed||!lip))continue
    const dir=Math.sign(project(paint)-project(axle)),tyreEdge=dir>0?max(...tyre):min(...tyre)
    const gap=p=>dir*(project(p)-tyreEdge)
    const old=gap([paint[0]-s*(lod?.009:.017),.343,z+d*.381])
    const face=gap(lod?lip:felt),end=gap(felt)
    if(lod){
      check(abs(s*(lip[0]-bed[0])-.027)<1e-6,id,lod,z,d,'rolled key')
      check(s*bed[0]>s*felt[0]+.008,id,lod,z,d,'inverted hem')
    }
    // Negative widths are behind the projected wheel. Compare only
    // the part actually exposed between the tyre and the first edge.
    const visible=max(0,min(face,end))
    check(visible<max(0,old)+.62,id,lod,z,d,'increased visible gap',visible,old)
    if(old>7)check(end<old-1.5,id,lod,z,d,'no improvement',old,end)
    result.push({side:d,original:round(old),roll:round(face),felt:round(end),visible:round(visible)})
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
  for(const lod of [0,1,2]){
    const work=new Works(),key=[theme,17,lod].join('/')
    fleet(work,theme,17,lod)
    const bound=clearance(work,theme,lod,key),hem=fit(theme,lod),triangles=work.g.idx.length/3
    check(triangles<=[6000,26000,62000][lod],key,'budget',triangles)
    console.log(key,JSON.stringify({triangles,bound,hem}))
    for(const row of [0,1,2]){
      const front=compare(work,row,lod,1.49),rear=compare(work,row,lod,-1.51)
      console.log(key,row,JSON.stringify({front,rear}))
    }
    if(!sharp||lod!==2)continue
    compress(work)
    for(const row of [0,1,2]){
      const [eye,target,fov]=camera(row),s=Math.sign(eye[0])
      const poses=[[eye,target,.28125/Math.tan(fov/2)],
        [eye,[s*.798,.396,1.49],2.46],[eye,[s*.798,.396,-1.51],2.46]]
      for(const [tile,pose] of poses.entries()){
        const {data}=image(work.g,...pose,W*2,H*2)
        const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
        tiles.push({input,left:tile*(W+gap),top:row*(H+gap)})
      }
    }
  }
  if(sharp)await sharp({create:{width:W*3+gap*2,height:H*3+gap*2,channels:3,background:'#182028'}})
    .composite(tiles).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toFile('welting-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
