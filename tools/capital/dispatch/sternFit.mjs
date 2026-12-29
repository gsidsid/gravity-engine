// Hosted only. The nearest surfaces of the actual chassis are resolved
// from its triangle stream, including the public badge and moving lights.
// Rear-facing frame: the lamp axis and z depth point toward the viewer.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {cross,dot,sub,unit}=await library('../vessel/geometry.ts')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const {setLine}=await library('letterpress/measure.ts')
const rear=-coupeLamps[3]
const errors=[]
const verify=(ok,...m)=>{if(!ok)errors.push(m)}
const coord=(p,i)=>[p[3*i],p[3*i+1],-p[3*i+2]]
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const col=x=>clamp(Math.floor(50+50*x),0,99)
const row=y=>clamp(Math.floor(50*y),0,49)
function frame(g){
  const {idx,pos,uv,finish,norm,tint}=g
  const bins=Array.from({length:5000},()=>[]),skin=[]
  for(let k=0;k<idx.length;k+=3){
    const i=idx[k],j=idx[k+1],l=idx[k+2]
    if(Math.min(pos[3*i+2],pos[3*j+2],pos[3*l+2])> -1.932)continue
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
  // The lifted-tail camera and the mirrored side of the same aisle.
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
  return {sample,visible,skin}
}

function read(theme,lod,g){
  const {sample,visible,skin}=frame(g)
  const check=(ok,...m)=>verify(ok,theme,lod,...m)
  const output={theme,lod,rearFacets:skin.length,strakes:[],vents:[],lights:[]}
  let rays=0,labels=0,digits=0,holes=0
  const inspect=(x,y,z,label)=>{
    for(const q of [-1,1]){
      const eye=[q*2.792,1.834,4.26]
      rays++
      check(visible([x,y,z],eye),'occluded',label,x,y,q)
    }
  }
  for(const q of [-1,1]){
    const hit=(x,y)=>sample(q*x,y)
    // Integrate the entire active surface of each curved optical strip.
    // The previous 22.96 mm-tall mould carried 75.5 cm² of orange per
    // side. It is the same curved chart here with a smaller aperture.
    const area={6:0,9:0}
    for(const {a,u,v,band} of skin){
      if(a[0]*q<.207||a[1]<.56||a[2]<1.946||!(band in area))continue
      area[band]+=.5*Math.hypot(...cross(u,v))
    }
    const orange=area[9]*1e4,red=area[6]*1e4
    check(orange>20&&orange<31&&red>117&&red<178,'signal and stop area',q,orange,red)
    output.lights.push([+orange.toFixed(2),+red.toFixed(2)])
    for(const [x,y,band] of [[.731,.675,9],[.529,.622,6],[.676,.675,6]]){
      const v=hit(x,y)
      check(Math.abs(v.z-rear)<.00001&&v.t?.band===band,'diode',q,x,y,v.z)
      inspect(q*x,y,v.z,'diode')
    }
    const fins=[]
    let high=false
    for(let k=0;k<678;k++){
      const x=.005+k*.001,v=hit(x,.25)
      check(v.z>2.103,'uncovered underside',q,x,v.z)
      if(v.z>2.182){
        if(!high)fins.push({x:+x.toFixed(3),mm:0})
        fins.at(-1).mm++
        high=true
      }else high=false
    }
    check(fins.length===2&&fins.every(f=>f.mm>=4&&f.mm<=22),'exit strakes',q,fins)
    output.strakes.push(fins.map(s=>s.mm))
    for(let i=0;i<138;i++)for(let j=0;j<73;j++){
      const x=.006*i,y=.192+.00756*j
      if(!hit(x,y).t)holes++
    }
    if(!lod)continue
    for(const u of [.24,.421,.624,.758]){
      const base=2.164-.015*u*u-.027*u**4
      let blades=0,open=false
      for(let j=0;j<80;j++){
        const v=.145+.0095*j
        const x=.234+.569*u+.018*v-.014*u**4,y=.33+.014*u+.023*u*u+(.176-.058*u*u)*v
        const {z}=hit(x,y)
        check(z>base-.003,'unseated core',u,x,y,z,base)
        if(z>base+.013){
          if(!open)blades++
          open=true
        }else open=false
      }
      check(blades===2,'pressure foils',q,u,blades)
      output.vents.push(blades)
    }
    // Query the actual civic punches, from the reader's side. The raw
    // mesh must both contact each tab and be visible from the aisle.
    const code=q<0?'GT':theme==='alpine'?'RNG':theme==='ice'?'FST':'COP'
    const {sorts,scale,baseline}=setLine(theme,code,.106,.06,true)
    for(const {x:offset,form:[,xy,,lid]} of sorts){
      for(let k=0;k<lid.length;k+=3){
        const tri=lid.slice(k,k+3)
        const u=scale*(offset+tri.reduce((s,i)=>s+xy[2*i],0)/3)
        const x=q*.133-u,y=.452+baseline+scale*tri.reduce((s,i)=>s+xy[2*i+1],0)/3
        const h=sample(x,y)
        check(h.t?.coat===65&&Math.abs(h.z-2.1819)<.00001,'incorrect stamp',q,x,y,h.z,h.t?.coat)
        if(k%39===0)inspect(x,y,h.z,code)
        labels++
      }
    }
  }
  for(let i=0;i<=28;i++)for(let j=0;j<=20;j++){
    const x=-.056+.004*i,y=.412+.004*j,{z,t}=sample(x,y)
    digits++
    check(Math.abs(z-2.176)<.00001&&t?.coat===72,'obscured number',x,y,z,t?.coat)
    if(i%7===0&&j%5===0)inspect(x,y,z,'counter')
  }
  check(!holes,'unbacked skin',holes)
  console.log({...output,holes,rays,digits,labels})
  return sample
}

async function proof(theme,sample){
  const width=1860,height=795,pad=3
  const raw=Buffer.alloc(3*width*(height*2+pad),43)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const {z,t,u,v}=sample((width/2-x-.5)*.001,.8985-.001*y)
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
    .jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('stern-'+theme+'.jpg')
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

