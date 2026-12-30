// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/brakeWheel2.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {namiWheels}=await library('mobility/workshop/namiWheels.ts')
// The constant-angle part of each web brackets the .164 m course.
// Compare 421 rays to its analytical coverage and compare the actual
// rolling mesh to the independent wheel assembly on all four hubs.
const spokeGauge={
  alpine:{ports:5,half:.162},
  ice:{ports:7,half:.174},
  badlands:{ports:6,half:.171},
}
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=712,H=424,gap=5,step=Math.PI*2
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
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




// Measure the first exposed triangle through a nominated exterior point.
// Report actual coat and optical channel, not just the emitter count.
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c<0||e<0||c+e>1)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}
const {vehicle,sides}=await library('../urban/fleet/schedule.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {coachPanels}=await library('mobility/workshop/marqueModels.ts')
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
    let gap=Infinity,examined=0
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
      const lim=radius+.12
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
          gap=Math.min(gap,d)
        }
      }
    }
    check(gap>=margin,name,'entered wheel sweep',mm(gap))
    return {gap:Number.isFinite(gap)?mm(gap):'>120',examined}
  }

  const skin=new Works()
  const b=vehicle(skin,theme,4,d)
  coachPanels(b,11)
  return steer(car,skin.g,b,name)
}

const poses=[
  [[3.93,1.389,5.143],[0,.754,.28],.931],
  [[-4.549,1.372,-4.36],[0,.755,-.236],.952],
  [[-6.472,.952,.012],[0,.751,.025],1.084],
  [[1.938,.425,1.546],[.726,.346,1.49],1.164],
  [[1.14,1.059,3.951],[.287,.563,2.229],.863],
  [[-1.115,1.263,-4.131],[-.186,.804,-2.237],.833],
]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const kit=new Works(),bare=new Works()
    namiWheels(vehicle(bare,theme,4,d))
    fleet(kit,theme,11,d)
    const g=kit.g,{pos,idx}=g,key=theme+'/'+d
    const result={geometry:[idx.length/3,pos.length/3],sweep:clearance(kit,theme,d,key)}
    for(const s of [-1,1]){
      for(const q of [-1,1]){
        for(const [x,y,band] of [[.552,.594,s>0?5:6],[.546,.594,s>0?5:6],[.558,.594,s>0?5:6],[.552,.591,s>0?5:6],[.552,.597,s>0?5:6]]){
          const a=hit(g,2,s,q*x,y)
          check(a.band===band&&abs(a.d-2.445)<1e-5,key,'lamp',s,q,x,y,band,JSON.stringify(a))
        }
        for(const [z,y] of [[-1.414,1.123],[-.632,1.201],[.353,1.012]]){
          const a=hit(g,0,q,z,y)
          check(a.band===3,key,'door or quarter light',q,z,y,JSON.stringify(a))
        }
        if(d>0){
          const crest=hit(g,2,s,q*.022,s>0?.694:.768)
          check(crest.d>=2.418,key,'marque buried',s,JSON.stringify(crest))
        }
      }
      for(const z of [-1.51,1.49]){
        const groups=kit.uniforms.filter(([first,,a,m])=>abs(a+32+z)<1e-7&&abs(m-.343*.25)<1e-7&&s*pos[3*first]>0)
        check(groups.length===1,key,'group',s,z)
        if(!groups.length)continue
        const [first,end]=groups[0],wheel=[],rubber=[]
        const base=bare.uniforms.filter(([i,,a,m])=>abs(a+32+z)<1e-7&&abs(m-.343*.25)<1e-7&&s*bare.g.pos[3*i]>0)
        check(base.length===1,key,'wheel baseline group',s,z)
        if(!base.length)continue
        const [i0,i1]=base[0]
        check(i1-i0===end-first,key,'wheel size',s,z,first,end,i0,i1)
        const pts=bare.g.pos.slice(3*i0,3*i1)
        check(pts.every((v,k)=>abs(v-pos[3*first+k])<1e-8),key,'wheel diverged from chassis',s,z)
        const baseIdx=bare.g.idx.filter(j=>j>=i0&&j<i1)
        const fullIdx=idx.filter(j=>j>=first&&j<end)
        check(baseIdx.length===fullIdx.length&&baseIdx.every((v,k)=>v-i0===fullIdx[k]-first),key,'wheel topology',s,z)
        result.controlVertices=(result.controlVertices||0)+(i1-i0)
        for(let j=0;j<idx.length;j+=3)if(idx[j]>=first&&idx[j]<end){
          const face=idx.slice(j,j+3).map(i=>[s*pos[i*3]-.714,pos[i*3+1]-.343,pos[i*3+2]-z])
          wheel.push(face)
          if(g.finish[idx[j]*2+1]===67)rubber.push(face)
        }
        const cut=sample(wheel,.164,421)
        const [slots,solid]=readings(cut,.049)
        const rotor=min(...cut)
        const gauge=spokeGauge[theme]
        const cover=d?gauge.ports*gauge.half/Math.PI:1
        check(slots===(d?gauge.ports:0)&&abs(solid-cover)<.009,key,'ports',s,z,slots,solid)
        if(d>0){
          check(rotor>=.0021&&rotor<=.0042,key,'disc',s,z,rotor)
          const bead=sample(wheel,.233,312)
          check(min(...bead)>.084,key,'bead air',s,z,min(...bead))
          // Compare depth through the sidewall to actual rubber alone,
          // then sample the complete assembly including the static jaws.
          const curb=sample(wheel,.24,312),gum=sample(rubber,.24,312)
          check(curb.every((v,i)=>v>.106&&abs(v-gum[i])<1e-7),key,'curb guard',s,z)
          const full=[],b=bare.g
          for(let k=0;k<b.idx.length;k+=3){
            const i=b.idx[k]
            if(s*b.pos[3*i]<=0||z*b.pos[3*i+2]<=0)continue
            full.push(b.idx.slice(k,k+3).map(j=>[s*b.pos[j*3]-.714,b.pos[j*3+1]-.343,b.pos[j*3+2]-z]))
          }
          const exposed=sample(full,.164,421)
          const disc=exposed.filter(v=>v>=.0021&&v<=.0042).length/421
          const jaw=exposed.filter(v=>v>=.031&&v<=.063).length/421
          check(jaw>.055&&jaw<.085&&disc>.53&&abs(disc+jaw+solid-1)<.003,key,'exposed brakes',s,z,disc,jaw,solid)
          check(min(...cut.filter(x=>x>.049))>.081,key,'shallow wheel',s,z)
          result.brakeVisible={disc:+disc.toFixed(3),jaw:+jaw.toFixed(3)}
        }
        result.wheel={slots,solid,rotor}
      }
    }
    // The low tail uses a single swept backlight above the waist.
    // Check rear vision through the central glass away from the
    // washer sweep, frit and bonded upper stop lamp.
    let sight=0
    for(const x of [-.552,-.416,-.302,-.113,0,.166,.32,.473,.538]){
      for(const y of [1.095,1.12,1.145,1.17,1.195]){
        const exposed=hit(g,2,-1,x,y)
        const plane=2.036-.557*(y-.969)/.349
        if(exposed.band===3&&abs(exposed.d-plane)<.062)sight++
        else check(false,key,'rear glass',x,y,JSON.stringify(exposed),plane)
      }
    }
    result.observationRays=sight
    const number=[]
    for(const x of [-.168,-.035,.127])for(const y of [.497,.558,.616]){
      const a=hit(g,2,-1,x,y)
      if(a.mat===72)number.push(a.d)
      else check(false,key,'obstructed number',x,y,JSON.stringify(a))
    }
    result.numberFlatMM=1000*(max(...number)-min(...number))
    check(result.numberFlatMM<.5,key,'registration distortion',result.numberFlatMM)
    console.log(key,JSON.stringify(result))
    if(!sharp)continue
    for(const [j,pose] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gap),top:(d===2?Math.floor(j/3):3-d)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*3-gap,height:(H+gap)*4-gap,channels:3,background:'#171f24'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('brakeWheel-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
