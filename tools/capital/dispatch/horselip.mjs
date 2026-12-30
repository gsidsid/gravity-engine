// Hosted tyre and wheelhouse check. Uses the actual #317 hand, offset,
// height and FOV. Analytical lock includes every steered angle and spin.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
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
  const b=vehicle(skin,theme,4,d)
  estate(b)
  return steer(car,skin.g,b,name)
}


// Reproject the lip stations and wheel silhouettes on the same 1264 px
// film. A negative signed gap denotes foreshortening past an edge.
const sideLength=4.9/5.38
const shot=[[-1.058*4.92*sideLength,1.309095,-.158*5.26*sideLength],[0,1.89*.474,-.08]]
const fov=.8664014715,aspect=16/9
function projection(eye,target){
  const f=unit(sub(target,eye)),right=unit(cross(f,[0,1,0]))
  return p=>{
    const v=sub(p,eye)
    return 632+632/(aspect*Math.tan(fov/2))*dot(right,v)/dot(f,v)
  }
}
const pixels=projection(...shot),round=n=>+n.toFixed(3)
function apertures(work,d,z){
  const {pos}=work.g,points=[]
  const [[i0,i1]]=work.uniforms.filter(([i,,v,u])=>pos[i*3]<0&&abs(v+32+z)<1e-6&&abs(u-.343*.25)<1e-7)
  const wheel=[]
  for(let i=0;i<pos.length/3;i++){
    const p=point(pos,i)
    if(i>=i0&&i<i1)wheel.push(pixels(p))
    else if(p[0]<0&&abs(p[1]-.343)<1e-6)points.push(p)
  }
  const result={}
  for(const dir of [-1,1]){
    function seat(radius){
      const line=points.filter(p=>abs(p[2]-z-dir*radius)<1e-6)
      return line.reduce((p,q)=>q[0]<p[0]?q:p)
    }
    const mouth=seat(.391),cap=seat(.430),front=z>0
    const felt=front?seat(.375):mouth
    const shift=(d===2?.002:-.013)
    const old=[cap[0]-shift,mouth[1],mouth[2]]
    const tread=dir===1?max(...wheel):min(...wheel)
    const gap=p=>round(dir*(pixels(p)-tread))
    const key=dir===1?'leading':'trailing'
    check(mouth[0]<-.826,'short rolled edge',z,key)
    if(front){
      check(abs(felt[0]+(d===2?.764:.738))<1e-5,'missed liner',z,key)
      check(abs(cap[0]-mouth[0]+.032)<1e-5,'fold setback',key)
      check(dir===1?gap(mouth)<gap(old):gap(mouth)>gap(old),'projection direction',z,key)
    }else check(abs(mouth[0]-old[0]-(d===2?.010:0))<1e-6,'rear rolled edge drift',key)
    check(-mouth[0]-.816<=.045,'outboard lip',z,key)
    result[key]={widthMM:mm(-mouth[0]),lipGapMM:mm(abs(mouth[2]-z)-.343),feltGapMM:mm(abs(felt[2]-z)-.343),
      beforePx:gap(old),afterPx:gap(mouth),linerPx:gap(felt)}
  }
  return result
}
const views=[
  [...shot,.5/(aspect*Math.tan(fov/2))],
  [shot[0],[-.766,.425,1.46],3.52],
  [[-4.09,.652,1.49],[-.766,.419,1.49],2.31],
  [[-3.75,.711,3.83],[-.757,.406,1.498],2.96],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const lod of [0,1,2]){
    const work=new Works(),key=theme+'/'+lod
    fleet(work,theme,4,lod)
    const bound=clearance(work,theme,lod,key)
    const front=apertures(work,lod,1.49),rear=apertures(work,lod,-1.51)
    console.log(key,JSON.stringify({triangles:work.g.idx.length/3,bound,front,rear}))
    if(!sharp||lod!==2)continue
    for(const [j,pose] of views.entries()){
      const {data}=image(work.g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%2*(W+gap),top:Math.floor(j/2)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:H*2+gap,channels:3,background:'#181b1f'}})
    .composite(tiles).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toFile('horselip-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
