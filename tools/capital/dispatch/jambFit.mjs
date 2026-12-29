// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/jambFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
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
// Cast from outside each hub using actual production triangles. Slots
// penetrate the whole shroud and must remain visible as separate gaps.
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
const {chariot}=await library('mobility/motor/chariot.ts')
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
  const b=vehicle(skin,theme,0,d)
  chariot(b)
  return steer(car,skin.g,b,name)
}

// Rasterise narrow cross-sections of both doors at a range of view
// angles. Each bin captures the outermost actual triangle, measured
// in the plane of the body. Depth is preserved for the display undercut.
function scan(g,s,h,slope){
  const {pos,idx,finish}=g, hz=.0004,base=-1.46
  const size=7500
  const depth=new Float64Array(size).fill(-Infinity)
  const material=new Int32Array(size).fill(-1)
  const backing=new Float64Array(size).fill(-Infinity)
  for(let k=0;k<idx.length;k+=3){
    const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
    if(h<min(pos[a+1],pos[b+1],pos[c+1])||h>=max(pos[a+1],pos[b+1],pos[c+1]))continue
    const m=finish[2*idx[k]+1]
    let u,v
    for(const [l,r] of [[a,b],[b,c],[c,a]]){
      if((pos[l+1]<=h)===(pos[r+1]<=h))continue
      const j=(h-pos[l+1])/(pos[r+1]-pos[l+1])
      const x=s*(pos[l]+(pos[r]-pos[l])*j)
      const z=pos[l+2]+(pos[r+2]-pos[l+2])*j-(x-.924)*slope
      if(!u)u=[x,z]
      else v=[x,z]
    }
    if(!v||max(u[0],v[0])<.796||abs(v[1]-u[1])<1.e-11)continue
    const start=max(0,Math.ceil((min(u[1],v[1])-base)/hz))
    const end=min(size-1,Math.floor((max(u[1],v[1])-base)/hz))
    for(let j=start;j<=end;j++){
      const x=u[0]+(u[0]-v[0])*(base+j*hz-u[1])/(u[1]-v[1])
      if(m!==90&&x>backing[j])backing[j]=x
      if(x<=depth[j])continue
      depth[j]=x
      material[j]=m
    }
  }
  const sample=(z)=>Math.round((z-base)/hz)
  let area=0,run=0
  const seam=(z,range)=>{
    area=0
    let total=0
    run=0
    for(let j=sample(z-range);j<=sample(z+range);j++){
      if(material[j]===67){area++;run++}
      else run=0
      total=max(total,run)
    }
    return {dark:+(1000*area*hz).toFixed(2),largest:+(1000*total*hz).toFixed(2)}
  }
  const read=(z)=>{
    const i=sample(z-(.9455-.924)*slope)
    return [material[i],(depth[i]-backing[i])*1e3]
  }
  return {seam,read}
}

function belt(g,key){
  let maxSeal=0,strip=0,views=0,slits=0,foil=Infinity
  const visible=[0,0,0]
  for(const s of [-1,1])for(const k of [-1.3,-.7,0,.7,1.3])for(const h of [.492,.518,.544,.589,.611,.655]){
    const {seam,read}=scan(g,s,h,k)
    const w=h<.567?.039*(h-.467)/.1:h<.59?.039+.054*(h-.567)/.023:.093+.241*(h-.59)/.089
    const cuts=[-1.013-.299*w-.00465,-.169,1.004+.209*w+.00465]
    for(const [j,z] of cuts.entries()){
      const {dark,largest}=seam(z,.067)
      maxSeal=max(maxSeal,largest)
      strip=max(strip,dark)
      check(dark<=11&&largest<=10,key,'jamb',s,k,h,j,dark,largest)
      if(k===0&&largest>=2&&largest<=9)visible[j]++
      slits++
    }
    if(abs(h-.518)>.03)continue
    for(let i=0;i<=16;i++){
      const z=-.55+.0225*(i-8)
      const [mat,gap]=read(z)
      views++
      check(mat===90,key,'label masked',s,h,k,z,mat)
      if(k===0)foil=min(foil,gap)
    }
  }
  check(visible.every(n=>n>=10),key,'seal erased',visible)
  check(foil>=10&&foil<28,key,'under glass',foil)
  return {angle:52,slits,clear:views,visible,maxSeal,strip,foil:+foil.toFixed(2)}
}

const poses=[
  [[3.747,1.655,5.016],[0,.7,.29],.985],
  [[-4.549,1.448,-4.36],[0,.668,-.236],.952],
  [[-6.132,1.063,.843],[0,.69,.025],1.084],
  [[1.667,.928,2.04],[.916,.559,.897],1.168],
  [[2.383,.894,-.16],[.921,.512,-.153],.944],
  [[-1.701,.875,-1.837],[-.926,.543,-.864],.965],
]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const kit=new Works()
    fleet(kit,theme,0,d)
    const g=kit.g,{pos,idx}=g,key=theme+'/'+d
    const result={geometry:[idx.length/3,pos.length/3],sweep:clearance(kit,theme,d,key),belt:d>0?belt(g,key):null}
    for(const s of [-1,1]){
      for(const q of [-1,1]){
        for(const [x,y,band] of s>0?[[.552,.631,5],[.735,.631,9]]:[[.552,.677,6],[.733,.625,9]]){
          const a=hit(g,2,s,q*x,y)
          check(a.band===band&&abs(a.d-2.445)<1e-5,key,'lamp',s,q,x,y,band,JSON.stringify(a))
        }
        if(d>0){
          const a=hit(g,0,q,-.519,.518)
          check(a.mat===90,key,'reader',q,JSON.stringify(a))
          const crest=hit(g,2,s,q*.022,s>0?.499:.8)
          check(crest.d>=(s>0?2.437:2.377),key,'marque buried',s,JSON.stringify(crest))
        }
      }
      for(const z of [-1.51,1.49]){
        const groups=kit.uniforms.filter(([first,,a,m])=>abs(a+32+z)<1e-7&&abs(m-.343*.25)<1e-7&&s*pos[3*first]>0)
        check(groups.length===1,key,'group',s,z)
        if(!groups.length)continue
        const [first,end]=groups[0],wheel=[]
        for(let j=0;j<idx.length;j+=3)if(idx[j]>=first&&idx[j]<end){
          wheel.push(idx.slice(j,j+3).map(i=>[s*pos[i*3]-.714,pos[i*3+1]-.343,pos[i*3+2]-z]))
        }
        const cut=sample(wheel,.153,421)
        const [slots,solid]=readings(cut,.049)
        const rotor=min(...cut)
        if(d>0){
          check(slots===5&&solid>.37&&solid<.63,key,'ports',s,z,slots,solid)
          check(abs(rotor-.02142)<1e-4,key,'disc',s,z,rotor)
          const bead=sample(wheel,.208,312)
          check(min(...bead)>.084,key,'bead air',s,z,min(...bead))
        }
        result.wheel={slots,solid,rotor}
      }
    }
    const number=[]
    for(const x of [-.166,-.039,.121])for(const y of [.394,.478,.519]){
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
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('jambFit-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
