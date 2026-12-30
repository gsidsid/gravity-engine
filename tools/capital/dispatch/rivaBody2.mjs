// THEMES=ice SHEET=1 node tools/capital/dispatch/rivaBody2.mjs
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
 sight([9071.547552543458,510.014,7994.138031196445],[-.6324250432509012,.7746215622283541],
    [9067.47998370079,511.09040600000003,7991.652059798295],[9071.496958539998,510.72974,7994.200000921423],.8630886644565922),
 sight([9164.361548076766,553.014,8105.686663171962],[.9234766547721096,-.38365462083873564],
    [9161.738890286451,554.5386144,8110.94926501718],[9164.287669944384,553.72974,8105.717355541629],.777195232703569),
 sight([8708.12901391966,510.014,8470.486663755084],[.6460474542200001,-.7632972467498209],
    [8708.292792267666,511.3268624,8464.217150026312],[8708.180697715998,510.72974,8470.425599975344],.6592443046179034),
 [[-1.137,.878,-3.65],[-.266,.718,-2.317],.814],
 [[2.633,1.801,-1.696],[.017,1.031,-.667],.865],
 [[.889,.818,3.651],[.257,.563,2.41],.741],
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
    // The front passenger chair is stowed forward. The two rear pads
    // nest in the shoulder roll. Probe the flat top of every physical
    // head pad at its own nominal location, including both ends.
    const front=s<0?[.337,-.1294,1.237,.085]:[.372,.005,1.1205,.073]
    for(const [a,c,h,w] of [front,[.358,-.974,1.091,.106]]){
      for(const x of [a-w,a,a+w])for(const z of [c-.018,c,c+.018]){
        const rest=seat(z,x*s).at(-1)?.d,lid=roof(z,x*s)[0]?.d
        minRest=min(minRest,lid-rest)
        check(abs(rest-h)<.0002&&lid-rest>.099,key,'seat',s,x,z,rest,lid,h)
      }
    }
    // The isolator is 94 x 212 mm, centred at (+/-368,-180) mm,
    // with a 9 mm bevel. Check the clamp between and near both ends.
    for(const x of [.335,.368,.401])for(const z of [-.266,-.225,-.176,-.111]){
      const lid=roof(z,x*s).at(-1)?.d,p=crown(z,x*s)[0]?.d
      keying=min(keying,lid-p)
      check(abs(p-1.408)<.0002&&lid-p>.005,key,'meter housing mounting',s,x,z,lid,p)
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
      panes:windowTest(full.g,key),lighting:signal(full.g,key)}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('rivaBody-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
