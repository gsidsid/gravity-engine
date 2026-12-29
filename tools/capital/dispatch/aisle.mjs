// Hosted Node 24. Run alongside stockfit.mjs with CARS=1. Isolate the
// real reflector survey from road and payment-terminal lamps, then use
// full occupied dealership models and their contact boxes for reach.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {salesLayout,salesGrade}=await library('garages/salesPlan.ts')
const {gallery}=await library('garages/salesKit.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {presentation}=await library('garages/salesDais.ts')
const {salesReader}=await library('garages/salesReader.ts')
const {garageBoxes}=await library('garages/contacts.ts')
const materials=await library('garages/yard.ts')
const {metal}=await library('../port/metalwork.ts')
const geom=await library('../vessel/geometry.ts')
const {dot,cross,sub}=geom
const {spec}=await library('../urban/fleet/schedule.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {appendSignLights}=await library('companies/spectrum.ts')
const {Kindling,candelaOf,EMBER}=await library('../light/embers.ts')
const read=p=>readFileSync(p,'utf8')
const ts=s=>stripTypeScriptTypes(s.replaceAll('export ',''))
const old=read(new URL('aislePrevious.ts',import.meta.url))
const before=Function('metal','X','Y','Z','iron','nickel','steel','sides',
  ts(old.slice(old.indexOf('const vertical:')))+';return presentation')(
  metal,geom.X,geom.Y,geom.Z,materials.iron,materials.nickel,materials.steel,materials.sides)
const illum=read(new URL('urban/illuminance.ts',root))
const sources=Function('Kindling','EMBER','candelaOf','appendSignLights',
  ts(illum.slice(illum.indexOf('export function sources'),illum.indexOf('type Point=')))+';return sources')(
  Kindling,EMBER,candelaOf,appendSignLights)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const errors=[]
let tag='',stands=0,turns=0,readings=0,rays=0,maxAdd=0,samples=0,minClear=1e9,oldLights=0,newLights=0
const check=(p,msg)=>{if(!p)errors.push(tag+' '+msg)}
const gather=(theme,f,e,d,draw,reader=false)=>{
  const w=new Works(),a=gallery(materials.yard(w,theme,f,d),e)
  draw(a)
  if(reader)for(const [i] of a.cars.entries())salesReader(a,i)
  const {g}=w,face=new Float32Array(g.pos.length/3*4)
  for(let i=0;i<g.pos.length/3;i++){
    face[4*i+2]=g.finish[2*i+1]
    face[4*i+3]=g.finish[2*i]
  }
  const table={position:g.pos,normal:g.norm,portFace:face,color:g.tint,uv:g.uv}
  const values=sources({name:'Urban • motor gallery',getVerticesData:n=>table[n],getIndices:()=>g.idx},w.lamps)??[]
  const lights=[]
  for(let j=0;j<values.length;j+=EMBER)lights.push(Array.from(values.slice(j,j+EMBER)))
  const power=lights.reduce((sum,L)=>sum+Math.max(0,-L[9])*L[3],0)
  return {lights,power,tri:g.idx.length/3,fit:w.lamps}
}
// Unoccluded energy at the two actual axles and waist of the parked
// vehicle. Same radius, falloff, direction and receiver as the pool. Use
// equal material and exposure for the paired survey instead of tonemaps.
function lightAt(lamps,P,N){
  let total=0,way=[0,0,0]
  for(const L of lamps){
    const r=sub(L,P),d=Math.hypot(...r),reach=Math.min(90,Math.sqrt(L[3]/.12))
    if(d>reach)continue
    const u=r.map(x=>x/d),axis=L.slice(8,11)
    const beam=Math.max(0,-dot(axis,u))+.25*(1-Math.hypot(...axis))
    const cd=L[3]*beam*(1-(d/reach)**4)**2/(d*d+L[7]**2+.3)
    const value=cd*(.2126*L[4]+.7152*L[5]+.0722*L[6])
    way=way.map((x,i)=>x+u[i]*value)
    total+=value
  }
  way=way.map(k=>k/Math.max(total,1e-6))
  return total*(Math.max(0,(dot(N,way)+.1)/1.1)+.12*Math.max(0,1-Math.hypot(...way)))
}
function energy(lamps,q){
  const {c,s,x,z,y}=q,[len,wid]=spec[chassis(q.id)]
  return [-1,1].map(end=>{
    let power=0
    for(const side of [-1,1])for(const height of [.47,.887]){
      const u=side*wid*.5,v=end*len*.326
      power+=.25*lightAt(lamps,[x+u*c+v*s,y+height,z-u*s+v*c],[side*c,0,-side*s])
      samples++
    }
    return +power.toFixed(2)
  })
}
function ray([a,b,c],p,d){
  const u=sub(b,a),v=sub(c,a),t=sub(p,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-11)return Infinity
  const X=dot(t,k)/det
  if(X< -1e-9||X>1+1e-9)return Infinity
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-9||X+Y>1+1e-9)return Infinity
  const r=dot(v,q)/det
  return r>=0?r:Infinity
}
const plus=(p,v,r)=>p.map((a,i)=>a+r*v[i])
for(const theme of themes)for(const f of [99,100,101])for(const e of [2,3])for(const d of [0,1,2]){
  tag=[theme,f,e,d].join('/')
  const p=salesLayout(f,e),{u,v}=p
  const old=gather(theme,f,e,d,before),now=gather(theme,f,e,d,presentation,true)
  const gain=now.tri-old.tri
  maxAdd=Math.max(maxAdd,gain)
  check(gain<([85,380,795][d]*p.cars.length),'reader triangle budget '+gain)
  check(now.lights.length<=old.lights.length+p.cars.length,'source count '+now.lights.length+'/'+old.lights.length)
  check(now.lights.flat().every(Number.isFinite),'non-finite fixture')
  oldLights+=old.lights.length;newLights+=now.lights.length
  if(d>0){
    check(now.power<=old.power*1.08&&now.power>old.power*.44,'flux '+now.power+'/'+old.power)
    check(now.fit.length===(d===2?2*p.cars.length:0),'key count')
    if(d===2)for(const q of p.cars){
      const then=energy(old.lights,q),after=energy(now.lights,q)
      const high=Math.max(...after),low=Math.min(...after)
      check(low>0&&low/high>.2,'opposite face underlit '+q.id+' '+after)
      if(e===3)console.log(tag,q.model,'axle irradiance',then,after,'geometry',gain,
        'sources',old.lights.length,now.lights.length,'flux',Math.round(old.power),Math.round(now.power))
    }
  }
  const house=new Works()
  salesGarage(house,theme,f,d,e)
  const {idx,pos}=house.g
  const {h}=materials.yard(new Works(),theme,f,d)
  const boxes=Array.from(garageBoxes([0,0,u,v,0,h,1,0,f],true,e),a=>a.box)
  for(const [id,target] of p.inspection.entries()){
    const q=p.cars[id],{normal,point,path}=target
    const [x,y,z]=path.at(-1),turn=q.z+q.v+.764
    const fail=(ok,text)=>check(ok,q.model+' '+text)
    stands++
    fail(Math.abs(y-salesGrade)<1e-6&&Math.hypot(...sub(point,[x,y+1.1,z]))<.665,'reach')
    const stand=new Works()
    salesReader(gallery(materials.yard(stand,theme,f,d),e),id)
    const vtx=stand.g.pos
    let margin=Infinity
    for(let i=0;i<vtx.length;i+=3)margin=Math.min(margin,q.u-Math.abs(vtx[i]-q.x),q.v-Math.abs(vtx[i+2]-q.z))
    fail(margin>.02,'outside signed support '+margin)
    for(const [X,Z,U,V,Y,H]of boxes){
      if(Y+H<=salesGrade+.02||Y>2.155)continue
      const available=Math.hypot(Math.max(0,Math.abs(X-x)-U),Math.max(0,Math.abs(Z-turn)-V))
      minClear=Math.min(minClear,available)
      fail(available>=.7499,'turning radius '+available)
    }
    const near=[]
    for(let i=0;i<idx.length;i+=3){
      const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
      if(Math.min(pos[a],pos[b],pos[c])>x+1||Math.max(pos[a],pos[b],pos[c])<x-1||
        Math.min(pos[a+1],pos[b+1],pos[c+1])>2.2||
        Math.min(pos[a+2],pos[b+2],pos[c+2])>turn+1||Math.max(pos[a+2],pos[b+2],pos[c+2])<turn-1)continue
      near.push([a,b,c].map(i=>pos.slice(i,i+3)))
    }
    const hit=(p,d)=>near.reduce((r,tri)=>Math.min(r,ray(tri,p,d)),Infinity)
    for(let j=0;j<24;j++){
      const r=j*Math.PI/12,U=x+.749*Math.cos(r),Z=turn+.749*Math.sin(r)
      const low=hit([U,salesGrade+.036,Z],[0,-1,0]),head=hit([U,salesGrade+.036,Z],[0,1,0])
      fail(Math.abs(low-.036)<.002&&head>2.014,'turn edge '+j+' '+low+' '+head)
      turns++
    }
    if(!d)continue
    for(const height of [1.14,1.42,1.775])for(const u of [-.162,0,.162]){
      const eye=[x+u,y+height,z],dest=plus(point,normal,.015),delta=sub(dest,eye)
      fail(hit(eye,delta)>.9999,'blocked from eye '+height+' '+u)
      fail(dot(normal,delta)<-.57*Math.hypot(...delta),'oblique print')
      rays++
    }
    for(const t of [-.1,0,.1]){
      const a=plus(point,normal,.041);a[0]+=t
      fail(Math.abs(hit(a,normal.map(v=>-v))-.041)<.001,'missing panel')
      readings++
    }
  }
}
console.log({stands,turns,rays,readings,samples,minClear,oldLights,newLights,maxAdd,errors:errors.length})
if(errors.length){console.log(errors.slice(0,24));throw Error('Aisle failed')}
