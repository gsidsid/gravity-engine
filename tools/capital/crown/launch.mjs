// No scene, worker, GPU, physics or broad world bake. Measure upright
// vehicles, the Copper stand, two quench stacks and the moving Frost sled.
import {library,Works} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
const load=createRequire(import.meta.url)
const base='../../../apps/web/src/sandbox/'
const foundations=load(base+'urban/admiralty/foundations.json')
const fields=load(base+'berths/airfields.json')
const layout=load(base+'port/layout.json')
const {pitch}=await library('../port/fabrication.ts')
const {gateBoxes}=await library('../urban/admiralty/survey.ts')
const {heavyLaunch}=await library('../launchworks/index.ts')
const {liftComplex}=await library('../port/lifters.ts')
const {lifts}=await library('../copper/rig.ts')
const {thermocline}=await library('../copper/collectors.ts')
const {plates}=await library('../copper/plan.ts')
const {scaled}=await library('../copper/metal.ts')
const {launchMesa}=await library('../port/arcticDriver.ts')
const {boarding}=await library('../urban/admiralty/apron/boarding.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const round=x=>Math.round(1e3*x)/1e3
function clip(points,key,k,sign) {
  const out=[]
  for(let j=0;j<points.length;j++){
    const p=points[j],q=points[(j+1)%points.length]
    const a=sign*(p[key]-k),b=sign*(q[key]-k)
    if(a>=0)out.push(p)
    if((a>=0)!==(b>=0))out.push(p.map((v,i)=>v+(q[i]-v)*a/(a-b)))
  }
  return out
}
const bounds=()=>[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
function grow(B,x,y,z){
  B[0]=Math.min(B[0],x);B[1]=Math.max(B[1],x)
  B[2]=Math.min(B[2],z);B[3]=Math.max(B[3],z)
  B[4]=Math.min(B[4],y);B[5]=Math.max(B[5],y)
  return B
}
function measure(B,w,pose){
  const mat=new Float64Array(16)
  pitch(pose,mat,0)
  const p=w.g.pos
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    grow(B,mat[0]*x+mat[4]*y+mat[8]*z+mat[12],mat[1]*x+mat[5]*y+mat[9]*z+mat[13],
      mat[2]*x+mat[6]*y+mat[10]*z+mat[14])
  }
}
for(const [id,theme] of ['alpine','badlands','ice'].entries()) {
  const {axis:[x,z,rise,c,s],wings}=foundations[theme]
  const survey=[...gateBoxes([x,z,rise,rise,c,s,id])].map(({box:[X,Z,u,v,y,h]})=>{
    const a=X*c-Z*s-x*c+z*s,b=X*s+Z*c-x*s-z*c
    return [a-u,a+u,b-v,b+v,y,y+h]
  })
  const region=([L,R,B,F,b,h])=>{
    const result=bounds()
    for(const X of [L-x,R-x])for(const Z of [B-z,F-z])for(const Y of [b,h]) grow(result,c*X-s*Z,Y,s*X+c*Z)
    return result
  }
  const gap=(A,D)=>Math.hypot(Math.max(A[0]-D[1],D[0]-A[1],0),Math.max(A[2]-D[3],D[2]-A[3],0))
  const log=(name,B)=>{
    const A=region(B)
    const pads=survey.slice(0,wings.length+1)
    const sep=Math.min(...pads.map(D=>gap(A,D)))
    const free=Math.min(...survey.map(D=>gap(A,D)))
    const overhead=survey.filter(D=>gap(A,D)===0&&D[5]>=A[4])
    const head=Math.min(...overhead.map(D=>D[4]-A[5]))
    console.log(name,B.map(round).join(' '),'deck projection gap',round(sep),
      'all gate boxes gap',round(free),'AABB only, lowest overhead - top',round(head))
  }
  console.log('\n'+theme,'world minX maxX minZ maxZ minY maxY, all heights relative to runway')
  const reserved=theme==='alpine'?layout.slice(62,64):[fields[theme].carrier]
  for(const mount of reserved){
    const [x,z,u,v,h]=mount
    const r=theme==='alpine'?v:u
    log('Launch reservation',[x-u,x+u,z-r,z+r,0,h??v])
  }
  // Clip each actual triangle against horizontal bounds of the collision
  // survey. The Frost sled prism sweeps the full stroke continuously.
  function swept(name,w,poses) {
    const movements=poses.map(pose=>{const m=new Float64Array(16);pitch(pose,m,0);return m})
    const {idx,pos:p}=w.g
    const point=(j,m)=>{
      const a=p[3*j],b=p[3*j+1],d=p[3*j+2]
      const X=m[0]*a+m[4]*b+m[8]*d+m[12]-x,Z=m[2]*a+m[6]*b+m[10]*d+m[14]-z
      return [c*X-s*Z,s*X+c*Z,m[1]*a+m[5]*b+m[9]*d+m[13]]
    }
    let contacts=0,headroom=Infinity,where
    const collisions=new Set()
    for(let i=0;i<idx.length;i+=3){
      const triangles=movements.map(m=>[point(idx[i],m),point(idx[i+1],m),point(idx[i+2],m)])
      if(triangles.length===2)for(let j=0;j<3;j++){
        const [a,b]=triangles,k=(j+1)%3
        triangles.push([a[j],a[k],b[k],b[j]])
      }
      for(const p of triangles){
        let l=Infinity,r=-Infinity,b=Infinity,f=-Infinity,base=Infinity,top=-Infinity
        for(const [u,v,h] of p){
          l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);f=Math.max(f,v)
          base=Math.min(base,h);top=Math.max(top,h)
        }
        for(const q of survey){
          const [L,R,B,F,lo,hi]=q
          if(r<L||l>R||f<B||b>F||base>hi||top<lo-headroom)continue
          const poly=clip(clip(clip(clip(p,0,L,1),0,R,-1),1,B,1),1,F,-1)
          if(!poly.length)continue
          const min=Math.min(...poly.map(p=>p[2])),max=Math.max(...poly.map(p=>p[2]))
          if(min>hi)continue
          if(max>lo){
            contacts++
            collisions.add(q.map(round).join(','))
          }else if(headroom>lo-max){
            headroom=lo-max
            where=q.map(round)
          }
        }
      }
    }
    console.log('  Exact surface check',name,{contacts,headroom:round(headroom),where,collisions:[...collisions].slice(0,3)})
  }
  const collection=new Map()
  function emit(name,create,poses){
    const b=collection.get(name)??bounds()
    const w=new Works()
    create(w)
    if(/insertion stage|Thermocline/.test(name))swept(name,w,poses)
    for(const pose of poses)measure(b,w,pose)
    collection.set(name,b)
  }
  const sweep={}
  const y={imprints:[],
    order(name,make,...poses) {
      if(!/cargo lifter|winged crew|freighter spine|petal latches|recovery cores|brake gear|thrust bells|Petrel|propellant stand/.test(name))return
      const key=/Petrel|freighter spine|petal latches|recovery cores|brake gear|thrust bells/.test(name)?'Heavy launch vehicle':name
      sweep[name]=[key,poses]
      emit(key,make,poses)
    },
    detail(name,make) {
      if(sweep[name])emit(sweep[name][0],make,sweep[name][1])
    },
    motion(name,make,...tracks) {
      // Sine motion under a fixed bearing. Full sweep is the union
      // between the two extremes, with no angular interpolation.
      if(name.includes('insertion stage'))
        emit(name,make,tracks.flatMap(fn=>[fn(Math.PI/.032),fn(3*Math.PI/.032)]))
    },
  }
  if(theme==='alpine')liftComplex(y)
  else {
    heavyLaunch(y,theme,39)
    if(theme==='badlands'){
      lifts(y)
      emit('Thermocline exhaust',thermocline,[scaled(plates.receiver[2],130,130,640)])
      log('Upright Copper stage (conservative radius 56)',[1391-56,1391+56,522-56,522+56,40,339])
    }else launchMesa(y)
  }
  for(const [name,B] of collection)log(name,B)
  const w=new Works()
  boarding(yard(w,theme,1))
  const B=bounds()
  measure(B,w,[x,rise,z,Math.atan2(s,c)*2/Math.PI])
  console.log('Covered walk between U1/U2, local X/Z/Y',region(B).map((v,i)=>round(i<4?v:v-rise)))
}
