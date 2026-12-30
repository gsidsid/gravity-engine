// THEMES=ice SHEET=1 node tools/capital/dispatch/ordoDraw.mjs
// Full production car, both poses from flight 307 and two reflection sweeps.
// Synthetic soft boxes deliberately pick up interrupted tangent fields.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=928,H=522,gap=4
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
    const stock=g.finish[2*ids[0]+1],rgb=g.tint.slice(4*ids[0],4*ids[0]+3)
    const ns=ids.map(i=>point(g.norm,i))
    const centre=ids.map(i=>point(g.pos,i))
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      const p=(1-i-k)*z*a[2],q=i*z*b[2],r=k*z*c[2]
      const n=unit([0,1,2].map(h=>p*ns[0][h]+q*ns[1][h]+r*ns[2][h]))
      const eye=unit([0,1,2].map(h=>from[h]-p*centre[0][h]-q*centre[1][h]-r*centre[2][h]))
      const reflectY=2*dot(n,eye)*n[1]-eye[1]
      const pool=(h,d)=>Math.exp(-((reflectY-h)**2)/(2*d*d))
      // A dark stage with two soft fluorescent inspection tubes. Surface
      // curvature and interpolated normals alone have to carry both lines.
      const coat=stock===72?1:stock===71?.73:stock===66?.47:.05
      const lamp=coat*(.42*pool(.225,.049)+.19*pool(-.363,.026)+.21*pool(.72,.185))
      const key=.59+.392*max(0,n[0]*.51+n[1]*.73+n[2]*.37)+.46*max(0,n[1])+.18*max(0,dot(n,eye))
      for(let h=0;h<3;h++)data[3*j+h]=min(255,Math.round(255*(lamp+rgb[h]*(stock===70?1.68:key))))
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
  estate(b)
  return steer(car,skin.g,b,name)
}


const {estateFrame}=await library('mobility/motor/estate.ts')
const {ordoSide}=await library('mobility/motor/ordoSide.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
const parked=(from,target,fov)=>{
  const local=([x,y,z])=>{
    const east=x+10464.878707209802,south=z+1421.2929436024965,c=-.993624596412,s=.112739351624
    return [east*c-south*s,y-828.014,east*s+south*c]
  }
  return [local(from),local(target),H/(2*W*Math.tan(fov*.5))]
}
const poses=[
 parked([-10468.505698411856,829.4821258000001,-1426.7284175642894],[-10464.869688061672,828.90986,-1421.3724335702095],.7041707823142827),
 parked([-10460.253327337445,829.323095,-1420.006347104228],[-10464.887726357932,828.90986,-1421.2134536347835],.8664014715104863),
 [[2.144,.897,1.604],[.912,.671,.536],.765],
 [[-2.037,.671,-1.913],[-.923,.679,-.265],.712],
]
function section(g,s){
  const layers=new Map()
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3)
    if(ids.every(i=>s*g.pos[3*i]<.73))continue
    const [a,b,c]=ids.map(i=>point(g.pos,i)),u=sub(b,a),v=sub(c,a)
    const d=u[1]*v[2]-u[2]*v[1]
    if(d*s>=-1e-12)continue
    const tri={a,u,v,d,l:min(a[2],b[2],c[2]),r:max(a[2],b[2],c[2]),stock:g.finish[ids[0]*2+1]}
    for(let y=Math.floor(min(a[1],b[1],c[1])*120);y<=Math.floor(max(a[1],b[1],c[1])*120);y++){
      if(!layers.has(y))layers.set(y,[])
      layers.get(y).push(tri)
    }
  }
  return (z,y)=>{
    let x=-Infinity,stock,depth=-Infinity
    for(const t of layers.get(Math.floor(y*120))??[]){
      const {a,u,v,d}=t
      if(z<t.l-1e-8||z>t.r+1e-8)continue
      const b=((y-a[1])*v[2]-(z-a[2])*v[1])/d
      const c=((z-a[2])*u[1]-(y-a[1])*u[2])/d
      if(min(b,c,1-b-c)<-1e-8)continue
      const value=(a[0]+u[0]*b+v[0]*c)*s
      if(value>x){depth=x;x=value;stock=t.stock}
      else depth=max(value,depth)
    }
    return {x,stock,depth}
  }
}
function sideGauge(car,theme,d,key){
  let rays=0,shuts=0,gap=0,kick=1,shoulder=1,multi=0,fail=0,grip=1,cap=1
  for(const s of sides){
    const blank=new Works()
    ordoSide(vehicle(blank,theme,4,d),estateFrame,s,rib)
    const look=section(blank.g,s),complete=section(car.g,s)
    // Recover both latch centres in the finished assembly without
    // importing the die constants. Check the glove pad, the thumb
    // ledge and both anchored ends against the actual bare pressing.
    for(const [post,centre] of [[-1.258,-1.035],[-.149,.073]]){
      if(d===2){
        // The centre of the rolled edge has to be graspable over
        // the actual boot and the steel below, across a hand span.
        for(let i=0;i<=21;i++){
          const z=centre-.049+.0039*i
          const edge=complete(z,.8092).x
          for(const y of [.7925,.7965,.8005]){
            const depth=edge-complete(z,y).x
            check(depth>.020&&depth<.035,key,'finger return',s,z,y,mm(depth))
            grip=min(grip,depth)
            rays++
          }
        }
        // The latch end is separate from the moving grip. All three
        // sample heights must uncover the real recess at the pivot.
        for(const y of [.81,.817,.823]){
          const at=k=>complete(centre+k,y)
          const l=at(.034),r=at(.048),m=at(.0412)
          const depth=min(l.x,r.x)-m.x
          check(depth>.0015&&depth<.005&&m.stock!==l.stock&&m.stock!==r.stock,
            key,'cap seam',s,centre,y,mm(depth),l.stock,m.stock,r.stock)
          cap=min(cap,depth)
          rays+=3
        }
      }
      for(const y of [.808,.81,.817]){
        const relief=z=>complete(z,y).x-look(z,y).x
        const shut=complete(post,y)
        if(d)check(shut.stock===67,key,'lost latch seam',s,y,post,shut.stock)
        let start=Infinity,end=-Infinity,peak=0
        for(let k=-69;k<=69;k++){
          const z=centre+k*.002,h=relief(z)
          if(h>.003){start=min(z,start);end=max(z,end)}
          peak=max(h,peak)
          check(complete(z,y).x<.97,key,'handle beyond swept envelope',s,z,y)
          if(abs(k)<17)check(h>.009,key,'buried lever',s,z,y,h)
          rays++
        }
        check(end-start>.103&&end-start<.212&&peak>.012&&peak<.044,key,'paddle',s,centre,y,start,end,peak)
        check(start-post>.097&&start-post<.181,key,'purchase at latch',s,centre,y,start,post)
        check(abs(relief(centre-.127))<1e-7&&abs(relief(centre+.127))<1e-7,key,'open latch end',s,y)
      }
    }
    for(let k=0;k<71;k++){
      const z=-1.204+.00401*k
      for(const y of [.783,.799,.821,.843]){
        const {x,depth}=look(z,y)
        check(x>.899&&x<.957&&!(depth>.82&&abs(depth-x)>.0001),key,'rear door draw',s,z,y,x,depth)
        rays++
      }
    }
    // Every lateral sight line across the cabin has to land on the
    // pressing. The low rocker and arch clearances have separate gauges.
    for(let j=0;j<79;j++){
      const y=.35421+j*.00641
      let prior
      for(let i=0;i<247;i++){
        const z=-.9164+i*.007948
        const {x,depth}=look(z,y)
        rays++
        if(depth>.82&&Math.abs(depth-x)>.0001)multi++
        if(prior)gap=max(gap,abs(x-prior))
        if(x<.846||x>.963){fail++;check(false,key,'unformed skin',s,mm(y),mm(z),mm(x))}
        prior=x
      }
      if(!d)continue
      for(const post of [-.149,.949]){
        for(const offset of [-.0041,-.00191,0,.00191,.0041]){
          const z=post+offset,a=complete(z,y),stock=abs(offset)<.00257?67:72
          check(a.x>.844&&a.stock===stock,key,'broken stile',s,z,mm(y),a.stock,mm(a.x))
          shuts++
        }
      }
    }
    for(const z of [-.578,-.303,-.011,.384,.572]){
      const tuck=look(z,.6021).x
      kick=min(kick,look(z,.467).x-tuck)
      shoulder=min(shoulder,look(z,.738).x-tuck)
    }
  }
  check(multi===0&&fail===0,key,'duplicate surfaces / openings',multi,fail)
  check(gap<.008,key,'eight millimetre section jump',mm(gap))
  check(kick>.015&&shoulder>.014,key,'flat door',mm(kick),mm(shoulder))
  return {rays,shuts,multi,kick:mm(kick),shoulder:mm(shoulder),step:mm(gap),
    ...(d===2?{gripMM:mm(grip),pivotMM:mm(cap)}:{})}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const body=new Works(),key=theme+'/'+d
    fleet(body,theme,4,d)
    const g=body.g
    const result={tri:g.idx.length/3,verts:g.pos.length/3,...clearance(body,theme,d,key),...sideGauge(body,theme,d,key)}
    console.log(key,result)
    if(!sharp)continue
    for(const [i,pose] of poses.entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%2*(W+gap),top:((2-d)*2+Math.floor(i/2))*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:H*6+gap*5,channels:3,background:'#181b1f'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('ordoDraw-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
