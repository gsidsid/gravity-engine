// THEMES=ice SHEET=1 node tools/capital/dispatch/depotCab.mjs
// Hosted on the production Riva chassis. Local views of flight 230's
// broadside and three-quarter angles plus the actual load paths.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=804,H=451,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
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




const {vehicle}=await library('../urban/fleet/schedule.ts')
const {hail,cantRail}=await library('mobility/motor/pressworkHire.ts')
const {salon}=await library('mobility/motor/salon.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
const mm=x=>+(x*1000).toFixed(2)
const {rivaPosts:posts,chariotFrame}=await library('mobility/motor/chariot.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
function sight(center,heading,eye,target,fov){
  const loc=p=>{
    const [x,y,z]=sub(p,center),[dx,dz]=heading
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [loc(eye),loc(target),H*.5/(W*Math.tan(fov*.5))]
}
const poses=[
 [[4.34621689,1.38759609,4.41715118],[.0,.721,.08],.853],
 [[2.056,.65,-.792],[.921,.525,-.531],1.729],
 [[-1.566,.599,-.291],[-.922,.538,-.532],1.244],
 [[-.057,.771,4.08],[0,.582,2.417],.841],
 [[.023,1.223,.478],[.071,1.058,-1.128],.559],
 [[.111,1.206,-.482],[-.054,1.052,.084],.487],
]
function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,facing:det>0})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

const low=posts.map(([z])=>rib(chariotFrame,z)[6]-.011)
for(const i of [1,2,3]){
  check(abs(low[i]-.842)<1e-6,'low rail',low[i])
  check(abs(posts[i][3]-1.35)<1e-6,'high rail',posts[i])
}
check(posts[2][0]===posts[2][1],'tilt',posts[2])
for(const key of ['vec4(.842,1.35,.809,.127)','vec4(-1.992,1.213,-1.373,.502)',
    'vec4(.888,.842,1.337,1.35)','abs(hit.z+.169)','mix(-1.312,-1.054,t)'])
  check(roadGlass.includes(key),'physical and optical cabin mismatch',key)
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

function shoulders(g,key,d){
  const faces=planes(g,0)
  let n=0
  const inspect=(s,z,y,x,kind=-1)=>{
    const a=hit(g,0,s,z,y)
    check(a.mat!==90&&abs(a.d-x)<.00016&&(kind<0||a.mat===kind),key,'fitting',s,z,y,kind,x,JSON.stringify(a))
    n++
  }
  for(const s of [-1,1]){
    for(const y of [.512,.525]){
      inspect(s,-.581,y,.9434,71)
      inspect(s,-.606,y,.9445,70)
      inspect(s,-.504,y,d===2?.949:.948)
    }
    // The brass arcs integrate into the glass, and the old 414 mm
    // destination board is gone. Both ends are flush bodywork.
    if(d===2)for(const r of [.008,.014,.02]){
      inspect(s,-.569+r*Math.cos(.142),.518+r*Math.sin(.142),.94425)
    }
    for(const z of [-.747,-.354])for(const y of [.51,.529]){
      const a=faces(y,z).at(s<0?0:-1)
      check(a&&s*a.d>.898&&s*a.d<.933,key,'oversize reader',s,y,z,JSON.stringify(a))
    }
    for(const hand of [-1,1]){
      const a=hit(g,2,hand,s*.022,hand>0?.499:.8)
      check(a.d>=(hand>0?2.437:2.377),key,'marque buried',hand,s,JSON.stringify(a))
    }
  }
  for(let i=0;i<g.pos.length;i+=3){
    const [x,y,z]=g.pos.slice(i,i+3)
    if(abs(x)>.88&&y>.441&&y<.592&&z>-.82&&z<-.221)
      check(g.finish[2*i/3+1]!==90,key,'transit graphic remains',x,y,z)
  }
  return n
}
function windowTest(g,key){
  const panel=planes(g,0),clear=[]
  for(const s of [-1,1])for(let i=0;i<3;i++){
    let lights=0,samples=0
    const a=posts[i],b=posts[i+1]
    for(const u of [.275,.381,.517,.644,.719])for(const v of [.279,.386,.511,.621,.723]){
      const lo=low[i]*(1-u)+low[i+1]*u,hi=a[3]*(1-u)+b[3]*u
      const y=lo*(1-v)+hi*v,z=(1-v)*(a[0]*(1-u)+b[0]*u)+v*(a[1]*(1-u)+b[1]*u)
      const list=panel(y,z).filter(p=>p.facing===(s<0))
      const hit=list.at(s<0?0:-1)
      if(hit?.band===3&&hit.d*s>.54)lights++
      samples++
    }
    check(lights>=samples*.84,key,'quarter or door aperture',s,i,lights,samples)
    clear.push(lights)
  }
  return clear
}
function overSeat(theme,d,key){
  const trim=new Works(),cab=new Works(),meter=new Works()
  const car=vehicle(trim,theme,0,d)
  for(const s of [-1,1])cantRail(car,s,posts)
  hail(vehicle(meter,theme,0,d))
  salon(vehicle(cab,theme,0,2))
  const seat=planes(cab.g,1),roof=planes(trim.g,1),crown=planes(meter.g,1)
  let minRest=99,keying=99
  for(const s of [-1,1]){
    const top=s<0?1.237:1.1205,front=s<0?-.024-.472*.086/.385:.089-.360*.074/.317
    // Exact vertical registration across the crown of all four rests,
    // and across the continuous bench. Preserve >99 mm roof clearance.
    for(const [X,Z,H] of [[s<0?.337:.372,front,top],[.358,-.974,1.091]]){
      for(const dx of [-.064,0,.064])for(const dz of [-.012,0,.012]){
        const x=(X+dx)*s,z=Z+dz
        const rest=seat(z,x).at(-1)?.d,lid=roof(z,x)[0]?.d
        minRest=min(minRest,lid-rest)
        check(abs(rest-H)<.0002&&lid-rest>.099,key,'seat',x,z,H,rest,lid)
      }
    }
    for(let j=0;j<32;j++){
      const x=s*(j+.12)*.573/32
      const pad=seat(-.677,x).at(-1)?.d
      check(abs(pad-.7575)<.0001,key,'open bench',s,x,pad)
    }
    // Meter feet centred at ±368 mm have 47 mm half-width and
    // 106 mm half-depth. Sample the whole flat bearing, including
    // the original 401/280 witness just inside the heel bevel.
    for(const x of [.3305,.34,.355,.368,.38,.392,.401,.4055]){
      for(const z of [-.2765,-.251,-.225,-.201,-.176,-.143,-.109,-.0835,...(x===.401?[-.28]:[])]){
        const lid=roof(z,x*s).at(-1)?.d,p=crown(z,x*s)[0]?.d
        keying=min(keying,lid-p)
        check(lid-p>.005&&p>1.407&&p<=1.412,key,'meter housing mounting',s,x,z,lid,p)
      }
    }
    // Check both outside shoulders for continuity into the roof.
    // A point at 429 mm is outside even the projecting camera nose
    // and must remain entirely empty on each side in every detail.
    for(const z of [-.28,-.225,-.176]){
      const x=.429
      check(!crown(z,x*s).length,key,'outboard of meter',s,x,z)
      for(const u of [.3215,.4145])if(z>-.28){
        const lid=roof(z,u*s).at(-1)?.d,p=crown(z,u*s)[0]?.d
        check(lid-p>.001,key,'seal edge daylight',s,u,z,lid,p)
      }
    }
    // The long reveal at the gutter is wholly straight between the
    // rear door and the windscreen. Use the actual roof in all LODs.
    for(let j=0;j<57;j++){
      const z=-1.045+j*1.539/56
      const y=roof(z,s*.55)[0]?.d
      check(abs(y-1.35)<1e-6,key,'window head',s,z,y)
    }
  }
  return [mm(minRest),mm(keying)]
}
function signal(g,key){
  const keys=[]
  for(const hand of [-1,1]){
    const front=hand>0,idx=[]
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3)
      if(ids.some(i=>hand*g.pos[3*i+2]>2.162&&g.pos[3*i+1]>.469&&g.pos[3*i+1]<.826))idx.push(...ids)
    }
    const head=planes({pos:g.pos,uv:g.uv,idx},2)
    let lit=0,mask=0
    const width=(x,y,s,dx,dy,w,expected)=>{
      // Check edges inside the luminous material, then the dark seal.
      for(const k of [-1.24,-.84,0,.84,1.24]){
        const a=s*(x+dx*w*k),b=y+dy*w*k
        const hit=head(a,b).filter(p=>p.facing===!front).at(front?-1:0)
        if(abs(k)<1){
          check(hit?.band===expected&&abs(hit.d*hand-2.445)<1e-5,key,'emitter',hand,s,mm(a),mm(b),expected,JSON.stringify(hit))
          lit++
        }else{
          check(hit&&hit.d*hand>2.348&&![5,6,9].includes(hit.band),key,'unsealed',hand,s,mm(a),mm(b),JSON.stringify(hit))
          mask++
        }
      }
    }
    for(const s of [-1,1]){
      // The actual live halo source and the two nearest neighbours are
      // compulsory stations. Clearance through the whole bank is sampled.
      for(const x of [.551,.552,.553]){
        if(front)width(x,.6328,s,0,1,.0095,5)
        else width(x,.618,s,0,1,.01,6)
      }
      for(let j=0;j<=81;j++){
        const k=j/81
        if(front)width(.336+.326*k,.6328,s,0,1,.0095,5)
        else{
          width(.179+.451*k,.677,s,0,1,.01,6)
          width(.411+.219*k,.618,s,0,1,.01,6)
        }
        width(front?.735:.733,(front?.58:.59)+.071*k,s,1,0,.017,9)
      }
    }
    keys.push({lit,mask})
  }
  return keys
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const full=new Works(),key=theme+'/'+d
    fleet(full,theme,0,d)
    let x=0,y=0,z=0
    const {pos,norm}=full.g
    for(let i=0;i<pos.length;i+=3){
      x=max(x,abs(pos[i]));y=max(y,pos[i+1]);z=max(z,abs(pos[i+2]))
      const n=Math.hypot(norm[i],norm[i+1],norm[i+2])
      check(n>.97&&n<1.03,key,'bad normal',i/3,n)
    }
    check(x<=.9701&&y<=1.5101&&z<=2.4501,key,'envelope',x,y,z)
    const [clearance,keying]=overSeat(theme,d,key)
    console.log(key,JSON.stringify({triangles:full.g.idx.length/3,width:mm(2*x),height:mm(y),length:mm(2*z),clearance,keying,
      fittings:d?shoulders(full.g,key,d):0,panes:windowTest(full.g,key),lighting:signal(full.g,key)}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('depotCab-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
