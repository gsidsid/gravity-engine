// Hosted only. The nearest surfaces of the actual chassis are resolved
// from its triangle stream, including the public badge and moving lights.
// Depth is measured from the gauge centre toward the foremost surface.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {cross,dot,sub,unit}=await library('../vessel/geometry.ts')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const front=coupeLamps[2],mm=v=>Math.round(10000*v)*.1
const errors=[]
const verify=(ok,...m)=>{if(!ok)errors.push(m)}
const coord=(p,i)=>p.slice(3*i,3*i+3)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const col=x=>clamp(Math.floor(50+50*x),0,99)
const row=y=>clamp(Math.floor(50*y),0,49)
function frame(g){
  const {idx,pos,uv,finish,norm,tint}=g
  const bins=Array.from({length:5000},()=>[]),skin=[]
  for(let k=0;k<idx.length;k+=3){
    const i=idx[k],j=idx[k+1],l=idx[k+2]
    if(Math.max(pos[3*i+2],pos[3*j+2],pos[3*l+2])<1.977)continue
    const a=coord(pos,i),b=coord(pos,j),c=coord(pos,l)
    const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0]
    const tri={a,u,v,ia:coord(norm,i),ib:coord(norm,j),ic:coord(norm,l),det,
      rgb:tint.slice(4*i,4*i+3),coat:finish[i*2+1],band:Math.floor((-4-uv[2*i+1])*.5)}
    skin.push(tri)
    if(Math.abs(det)<1e-11)continue
    const x0=col(Math.min(a[0],b[0],c[0])),x1=col(Math.max(a[0],b[0],c[0]))
    const y0=row(Math.min(a[1],b[1],c[1])),y1=row(Math.max(a[1],b[1],c[1]))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)bins[100*y+x].push(tri)
  }
  const sample=(x,y)=>{
    let z=1.938,best,bu,bv
    for(const t of bins[100*row(y)+col(x)]){
      const {a,u,v,det}=t
      const i=((x-a[0])*v[1]-(y-a[1])*v[0])/det,j=(u[0]*(y-a[1])-u[1]*(x-a[0]))/det
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      const depth=a[2]+i*u[2]+j*v[2]
      if(depth>z){best=t;z=depth;bu=i;bv=j}
    }
    return {z,t:best,u:bu,v:bv}
  }
  // Actual #222 Frost stand eye. Extracted pupil and guide points should
  // remain clear of the turned brow in both left and right traffic.
  const visible=(p,eye)=>{
    const r=sub(eye,p)
    for(const {a,u,v} of skin){
      const j=cross(r,v),d=dot(j,u)
      if(Math.abs(d)<1e-11)continue
      const s=sub(p,a),h=dot(j,s)/d
      if(h< -1e-6||h>1.000001)continue
      const t=cross(s,u),e=dot(r,t)/d
      if(e< -1e-6||e+h>1.000001)continue
      const k=dot(v,t)/d
      if(k>.000017&&k<.99999)return false
    }
    return true
  }
  return {sample,visible,facets:skin.length}
}

function read(theme,lod,g){
  const {sample,visible,facets}=frame(g)
  const gauge=[],guide=[],markers=[],cells=[],brakes=[]
  let points=0,clear=0,holes=0,worst=1
  const check=(ok,...m)=>verify(ok,theme,lod,...m)
  for(const q of [-1,1]){
    const hit=(x,y)=>sample(q*x,y)
    const beam=(x,band)=>{
      const points=[]
      for(let i=-92;i<=92;i++){
        const h=coupeLamps[1]+i*.00025
        if(hit(x,h).t?.band===band)points.push(h)
      }
      const y=points.length?(points[0]+points.at(-1))*.5:coupeLamps[1]
      const v=hit(x,y)
      check(v.t?.band===band&&Math.abs(v.z-front)<1e-5,'lens',q,x,v.t?.band,v.z)
      if(x===coupeLamps[0])check(Math.abs(y-coupeLamps[1])<.00026,'beam centre',x,y)
      const height=points.length*.25
      check(height>4&&height<(band===9?9.5:12),'guide thickness',x,height)
      if(band===9)markers.push(height)
      else guide.push(height)
      return [q*x,y,v.z]
    }
    const targets=[.317,.379,.452,.552,.608,.664].map(x=>beam(x,5))
    targets.push(beam(.69,9),beam(.703,9),beam(.715,9))
    for(let i=0;i<35;i++){
      const x=.103+i*.013,y=.539+i*.00011
      const s=hit(x,y)
      if(x<.135)gauge.push(s.z)
      check(s.z>2.14&&s.z<2.204,'bridge seating',x,s.z)
    }
    if(lod){
      for(const [x,y] of [[.462,.557],[.587,.561]]){
        const lens=hit(x,y+.00151),base=hit(.522,y+.0015)
        const left=hit(x-.024,y+.0015),right=hit(x+.024,y+.0015)
        const depth=mm(lens.z-base.z)
        check(depth>17&&depth<32&&lens.z<front-.013,'projection depth',x,lens.z,base.z)
        check(Math.abs(left.z-right.z)<.0017,'projector shift',x,left.z,right.z)
        check(lens.t?.rgb[0]<.1&&lens.t?.rgb[2]<.19,'exposed reflector',x,lens.t?.rgb)
        cells.push(depth)
        targets.push([q*x,y+.00151,lens.z])
      }
    }
    for(const p of targets)for(const x of [-2.346,2.346]){
      const ok=visible(p,[x,1.277,4.049])
      points++
      if(ok)clear++
      check(ok,'sightline',x,p)
    }
    for(let i=0;i<11;i++){
      const u=.16+.0645*i,y=.212+.264*u,x=.686+.072*u+.005*Math.sin(u*Math.PI)
      const crown=hit(x,y).z,returnD=hit(x+.022,y).z
      const reveal=mm(crown-returnD)
      brakes.push(reveal)
      check(reveal>22&&reveal<107,'brake duct',q,x,y,reveal)
    }
    // No holes in the formed pressure beam or light bed. Compare the
    // continuous portion of the cover with its nearest neighbour.
    for(let i=0;i<138;i++)for(let j=0;j<63;j++){
      const x=.006*i,y=.185+.0074*j
      if(x<(y<.282?.771:y<.388?.792:.812)&&!hit(x,y).t)holes++
    }
    let n
    for(let i=0;i<174;i++){
      const s=hit(.001+.00141*i,.555)
      if(s.t&&i>75){
        const {ia,ib,ic}=s.t
        const v=unit(ia.map((a,k)=>a+s.u*(ib[k]-a)+s.v*(ic[k]-a)))
        if(n)worst=Math.min(worst,dot(n,v))
        n=v
      }
    }
  }
  check(gauge.every(z=>Math.abs(z-2.182)<.0001),'badge land',gauge)
  check(!holes,'unsealed corner',holes)
  check(worst>.995,'cover tangent',worst)
  const range=a=>a.length?[Math.min(...a),Math.max(...a)].map(v=>+v.toFixed(3)):[]
  console.log({theme,lod,facets,points,clear,holes,guideMM:range(guide),repeaterMM:range(markers),
    cellsMM:range(cells),pressureMM:range(brakes),worst:+worst.toFixed(5)})
  return sample
}

async function proof(theme,sample){
  const width=1840,height=598,pad=3
  const raw=Buffer.alloc(3*width*(height*2+pad),43)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const {z,t,u,v}=sample((x+.5-width/2)*.001,.6925-.001*y)
    if(!t)continue
    const n=unit(t.ia.map((a,k)=>a+u*(t.ib[k]-a)+v*(t.ic[k]-a)))
    const light=.64+.38*Math.max(0,.48*n[0]+.68*n[1]+.54*n[2])+.19*n[2]
    const h=clamp((z-2.081)/.125,0,1)
    const rgb=t.rgb.map(a=>clamp(Math.pow(a,.825)*light,0,1))
    const heat=[h**2,.88*Math.sin(h*Math.PI),.84-h*.792]
    for(let i=0;i<3;i++){
      raw[3*(y*width+x)+i]=Math.round(rgb[i]*255)
      raw[3*((y+height+pad)*width+x)+i]=Math.round(255*heat[i])
    }
  }
  await sharp(raw,{raw:{width,height:height*2+pad,channels:3}})
    .jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('inletgt-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine').split(',')){
  for(const lod of [0,1,2]){
    const w=new Works()
    fleet(w,theme,17,lod)
    const sample=read(theme,lod,w.g)
    if(sheet&&lod===2)await proof(theme,sample)
  }
}
console.log('flags',errors.length,errors.slice(0,18))
assert.equal(errors.length,0)

