// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/capstan.mjs
// Check the rotating table and its separate ingress, both as fabricated
// and after the real model and weather writers. Images illustrate joints
// and colours. They do not simulate the game's illumination or reflection.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { Works,library,root } from '../terrace/load.mjs'
const { indexingFloor }=await library('garages/capstan.ts')
const { yard }=await library('garages/yard.ts')
const { garageEV,step,rampX,rampHalf }=await library('garages/plan.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { drawStreet }=await library('../view/streetModels.ts')
const { fastCharge }=await library('mobility/marques/registry.ts')
const { rolling,axles }=await library('../urban/fleet/schedule.ts')
const { chassis }=await library('mobility/workshop/identity.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const { min,max,abs,hypot,sin,cos,PI,floor }=Math
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const at=(a,i)=>a.slice(3*i,3*i+3),round=n=>+n.toFixed(6)
const proof=[],flags=[],observed=new Set()
let samples=0,tyres=0,pads=0,installed=0
function issue(id,k,data){
  if(observed.has(id+k))return
  observed.add(id+k)
  flags.push([id,k,data])
}
function prepared(w){
  const gen=prepareWorks(w,false,true)
  for(;;){const {done,value}=gen.next();if(done)return value}
}
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,abs(f[1])>.995?[0,0,-1]:[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    // Construction plate only. The material and installation proofs read
    // the prepared stock channels and the physical mesh directly.
    if(min(a[2],b[2],c[2])<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=-dot(n,f)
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





// Broad phase over the actual upward triangles, with independent
// calculation of total plan area and unambiguous interior contacts.
function survey(w,b,id){
  const {v,ev}=b,[cx,h,cz]=ev.bay,l=rampX+rampHalf,r=-3.38,a=v-11
  const {panel,data:{position:p,indices:ix,normal:n,color:paint}}=prepared(w)
  const bin=(x,z)=>floor(x*4)+512*floor(z*4)
  const grid=new Map(),mix={}
  let area=0,inner=0,hard=0,bright=0,minY=10,maxY=-10
  for(let j=0;j<ix.length;j+=3){
    const i=ix[j],m=ix[j+1],o=ix[j+2]
    const [x,y,z]=at(p,i),[x1,y1,z1]=at(p,m),[x2,y2,z2]=at(p,o)
    const u=x1-x,t=z1-z,q=x2-x,s=z2-z,D=u*s-q*t
    if(!(D>1e-9&&n[3*i+1]>.7))issue(id,'winding or slope',[j,D,n[3*i+1]])
    if(!(x>=l-.0001&&x<=r+.0001&&z>=a-.0001&&z<=v+.0001))issue(id,'bounds',[x,y,z])
    const mx=(x+x1+x2)/3,mz=(z+z1+z2)/3
    const tag=mz-cz<3.115?-2:-1
    for(const k of [i,m,o])if(panel[k*4]!==tag)issue(id,'weather',[j,k,panel[k*4],tag,mx,mz])
    const type=panel[i*4+2],rough=panel[i*4+3],plan=abs(D)*.5
    area+=plan
    if(hypot(mx-cx,mz-cz)<ev.turnRadius-.02){
      mix[type]=(mix[type]??0)+plan
      inner+=plan
      if(rough<.5)hard+=plan
      if(type===65||type===66||type===70||type===71||type===75)issue(id,'mirror or lens',type)
      if(!Number.isFinite(rough))issue(id,'roughness',rough)
      const lum=paint[4*i]*.3+paint[4*i+1]*.6+paint[4*i+2]*.1
      if(lum>.72)bright+=plan
    }
    const tri={x,y,z,u,t,q,s,D,g:y1-y,k:y2-y,tag,type,tint:Array.from(paint.slice(4*i,4*i+3))}
    for(let X=floor(4*min(x,x1,x2));X<=floor(4*max(x,x1,x2));X++)
      for(let Z=floor(4*min(z,z1,z2));Z<=floor(4*max(z,z1,z2));Z++){
        const idx=X+512*Z
        if(!grid.has(idx))grid.set(idx,[])
        grid.get(idx).push(tri)
      }
  }
  if(abs(area-11*(r-l))>.00018)issue(id,'area mismatch',[area,11*(r-l)])
  if(!(hard<.174*inner&&bright<.108*inner&&inner>24))issue(id,'gloss area',[hard,bright,inner])
  const sample=(X,Z,why)=>{
    let face,hits=0,best=-Infinity
    for(const f of grid.get(bin(X,Z))||[]){
      const x=X-f.x,z=Z-f.z,i=(x*f.s-z*f.q)/f.D,j=(z*f.u-x*f.t)/f.D
      if(i<-.000002||j<-.000002||i+j>1.000002)continue
      if(min(i,j,1-i-j)>.000002)hits++
      const Y=f.y+f.g*i+f.k*j
      if(Y>best){best=Y;face=f}
    }
    const dy=best-step(v-Z)
    if(!face||hits>1||dy<-.0111||dy>.0001)issue(id,why,[X,Z,hits,best])
    if(face&&Z<cz+3){
      minY=min(minY,best)
      maxY=max(maxY,best)
    }
    samples++
    return face
  }
  const field=[]
  for(let i=0;i<104;i++)for(let j=0;j<161;j++){
    const x=l+(r-l)*(i+.417)/104,z=a+11*(j+.511)/161
    const f=sample(x,z,'walking path')
    if(hypot(x-cx,z-cz)<2.49&&f)field.push(f)
  }
  for(const slot of [0,4,6,9]){
    const c=chassis(slot)
    for(let i=0;i<=72;i++)for(const dx of [-rolling[c][1],rolling[c][1]])for(const dz of axles[c]){
      const theta=PI*i/72
      sample(cx+cos(theta)*dx+sin(theta)*dz,cz-sin(theta)*dx+cos(theta)*dz,'wheel sweep')
      tyres++
    }
  }
  if(sample(cx+.221,cz-.37,'centre')?.tag!==-2||sample(ev.interaction[0],ev.interaction[2],'plug')?.tag!==-1)
    issue(id,'centre or plug weather',ev.interaction)
  const result={id,triangles:ix.length/3,area:round(area),inner:round(inner),
    polishedFraction:round(hard/inner),whiteFraction:round(bright/inner),relief:round(maxY-minY),
    mix:Object.fromEntries(Object.entries(mix).map(([k,v])=>[k,round(v)]))}
  console.log(JSON.stringify(result))
  proof.push(result);pads++
  return field
}

// Also check a normal garage, a dealership and its alternate lease.
// These use the standard street worker, floor heat and room shelter.
function real(theme,family,variant,level,layers,top){
  const id=[theme,family,variant,level].join('/'),w=new Works()
  const {bay:[x,h,z]}=garageEV(family)
  drawStreet(w,{theme,family,variant,level})
  if(sharp&&variant===1&&level===2){
    top(layers,w.g,[x-.61,1.688,z+5.968],[x,.181,z+.786],.542,778,408,408,(family-99)*408)
  }
  const {panel,data:{position:p,normal:n}}=prepared(w)
  let sheltered=0,driveway=0
  for(let i=0;i<p.length/3;i++){
    const u=p[3*i]-x,y=p[3*i+1]-h,v=p[3*i+2]-z
    if(y<-.012||y>.0002||n[3*i+1]<.73)continue
    if(hypot(u,v)<2.91){
      sheltered++
      if(panel[4*i]!==-2)issue(id,'street drum exposure',[u,v,panel[4*i]])
    }
    if(v>6.419&&v<6.421&&abs(u)<3.85){
      driveway++
      if(panel[4*i]!==-1)issue(id,'street apron exposure',[u,v,panel[4*i]])
    }
  }
  if(sheltered<24||driveway<2)issue(id,'missing installation',[sheltered,driveway])
  installed++
}

function top(layers,g,eye,aim,lens,width,height,left,top){
  const {data}=image(g,eye,aim,lens,width*2,height*2)
  const input=sharp(data,{raw:{width:width*2,height:height*2,channels:3}})
    .resize(width,height).jpeg({quality:94}).toBuffer()
  layers.push(input.then(input=>({input,left,top})))
}

for(const theme of themes){
  const layers=[],compare=new Map()
  for(const family of [99,100,101]){
    for(const level of [0,1,2]){
      const w=new Works(),b=yard(w,theme,family,level),id=theme+'/'+fastCharge(theme,family)+'/'+level
      w.heatedFloor(()=>indexingFloor(b))
      const [x,h,z]=b.ev.bay
      if(sharp&&level===2)top(layers,w.g,[x,8.15,z],[x,h,z],1.206,408,408,0,(family-99)*408)
      const field=survey(w,b,id)
      if(!compare.has(level))compare.set(level,[])
      const earlier=compare.get(level)
      for(const prev of earlier){
        let different=0
        for(let i=0;i<min(prev.length,field.length);i++){
          if(prev[i].type!==field[i].type||max(...sub(prev[i].tint,field[i].tint).map(abs))>.043)different++
        }
        if(different<.466*prev.length)issue(id,'duplicate deck treatment',[different,prev.length])
      }
      earlier.push(field)
      for(const variant of level===2?[1,2,3]:[1])real(theme,family,variant,level,layers,top)
    }
  }
  if(sharp)await sharp({create:{width:1186,height:1224,channels:3,background:'#353d40'}})
    .composite(await Promise.all(layers)).jpeg({quality:95}).toFile('capstan-'+theme+'.jpg')
}
const report={samples,tyres,pads,installed,flags}
writeFileSync('capstan.json',JSON.stringify({proof,...report},null,2))
console.log(report)
if(flags.length)process.exitCode=1
