// Hosted, independent tyre and vehicle body checks against the rendered
// gate, cut roadway and bay triangles. Every sample is in the gate frame.
import { readFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
const {orbits}=await library('orbits/survey.ts')
const {sections}=await library('orbits/traffic.ts')
const {route,registration}=await library('../urban/motorways/timetable.ts')
const {interchange}=await library('orbits/interchange.ts')
const {program}=await library('../urban/fleet/ramp.ts')
const {spec,axles,rolling,lamps}=await library('../urban/fleet/schedule.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const {apron}=await library('mobility/interlockArt.ts')
const {wearing}=await library('orbits/steel.ts')
const {bay}=await library('interline/bay.ts')
const {dot,sub,cross,X,Y,Z}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const fmt=a=>a.map(v=>+v.toFixed(5)).join(',')
function road(theme,gate,loop,lod){
  const w=new Works(),{pos,idx}=w.g,bins=new Map()
  const cell=(x,z)=>Math.floor(x/6)*211+Math.floor(z/6)
  const triangles=[]
  function add(kind,draw,c,s,x,y){
    const from=pos.length,first=idx.length
    draw()
    for(let i=from;i<pos.length;i+=3){
      const a=pos[i],b=pos[i+2]
      pos[i]=x+c*a+s*b
      pos[i+1]+=y
      pos[i+2]=c*b-s*a
    }
    for(let i=first;i<idx.length;i+=3){
      const vertices=idx.slice(i,i+3).map(j=>pos.slice(j*3,j*3+3))
      const lo=[0,1,2].map(j=>Math.min(...vertices.map(v=>v[j])))
      const hi=[0,1,2].map(j=>Math.max(...vertices.map(v=>v[j])))
      if(lo[1]>18||hi[1]<-12||lo[0]>108||hi[0]<-108||lo[2]>58||hi[2]<-58)continue
      const [a,b,d]=vertices
      const edge=[sub(b,a),sub(d,b),sub(a,d)],normal=cross(edge[0],edge[2])
      const floor=normal[1]>.85*Math.hypot(...normal)
      const t={lo,hi,vertices,edge,normal,floor,kind}
      triangles.push(t)
      for(let j=Math.floor((lo[0]-4)/6);j<=Math.floor((hi[0]+4)/6);j++)
        for(let k=Math.floor((lo[2]-4)/6);k<=Math.floor((hi[2]+4)/6);k++){
          const code=j*211+k,group=bins.get(code)
          if(group)group.push(t)
          else bins.set(code,[t])
        }
    }
  }
  const belt=loop.spans.filter(({a})=>{
    const d=Math.abs(a.station-gate.station)
    return Math.min(d,loop.length-d)<a.length+63
  })
  add('apron',()=>apron(w,theme,lod,gate),1,0,0,0)
  add('ring',()=>wearing(w,theme,belt,[gate.x,gate.y,gate.z],lod),gate.dx,gate.dz,0,0)
  for(const {s} of gate.arms)add('bay',()=>bay(w,theme,lod,1,90,true),s,0,128*s,90)
  return {triangles,at:(x,z)=>bins.get(cell(x,z))??[]}
}

function wheel(triangles,[x,y,z]){
  let nearest=Infinity
  for(const t of triangles){
    if(!t.floor||x<t.lo[0]-eps||z<t.lo[2]-eps||x>t.hi[0]+eps||z>t.hi[2]+eps)continue
    const [a,b,c]=t.vertices
    const u=(x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0])
    const v=(z-a[2])*(b[0]-a[0])-(x-a[0])*(b[2]-a[2])
    const det=t.normal[1]
    if(u< -eps||v< -eps||u+v>det+eps)continue
    const h=a[1]+(u*(b[1]-a[1])+v*(c[1]-a[1]))/det
    nearest=Math.min(nearest,Math.abs(h-y))
  }
  return nearest
}

function checkBody(t,center,axes,half){
  const v=t.vertices.map(p=>axes.map(a=>dot(a,sub(p,center))))
  for(let j=0;j<3;j++){
    if(v.every(p=>p[j]>half[j])||v.every(p=>p[j]<-half[j]))return false
  }
  const apart=n=>{
    const r=Math.abs(n[0])*half[0]+Math.abs(n[1])*half[1]+Math.abs(n[2])*half[2]
    return v.every(q=>dot(q,n)>r)||v.every(q=>dot(q,n)<-r)
  }
  if(apart(axes.map(a=>dot(a,t.normal))))return false
  for(const e of t.edge){
    const h=axes.map(a=>dot(a,e))
    for(const a of [X,Y,Z])if(apart(cross(a,h)))return false
  }
  return true
}
let draws=0,failures=0
for(const file of process.argv.slice(2).filter(s=>s.endsWith('.json'))){
  const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  const {loops}=orbits(city),chunks=sections(loops)
  const links=interchange(city.motorways.map(r=>route(city,r)),chunks,registration)
  const plan=program(city,chunks,links)
  if(!plan)throw Error('absent gate '+file)
  for(const {belt} of plan.belts)for(const digit of detail){
    const tag=[theme,file,belt.gate.loop,digit].join('/'),issues=new Map()
    const deck=road(theme,belt.gate,loops[belt.gate.loop],+digit)
    let worst=0,where='',bodies=0,tyres=0,spots=0,optic=0
    const pair=new Float64Array(6)
    for(const t of plan.tours)for(const [i,r] of t.rides.entries())if(r.ring===belt){
      for(const a of [r.enter,r.exit])for(const n of a.nodes){
        const name=[a.width,i,a.sign].join('/')
        const {x,y,z,bank,grade}=n,inv=1/Math.hypot(1,grade),g=1/Math.hypot(1,bank)
        const dx=n.dx,dz=n.dz,up=[-dx*grade*inv,inv,-dz*grade*inv],right=[dz,0,-dx]
        const along=[dx*inv,grade*inv,dz*inv]
        const h=up.map((q,k)=>(q-right[k]*bank)*g)
        const v=right.map((q,k)=>(q+up[k]*bank)*g)
        const at=(l,q,u)=>[x,y,z].map((p,k)=>p+along[k]*l+v[k]*q+h[k]*u)
        const facing={x,y,z,dx:dx*a.sign,dz:dz*a.sign,grade:grade*a.sign,bank:bank*a.sign}
        const triangles=deck.at(x,z)
        for(const model of a.width>6?[0,2,3]:[0,3]){
          const [gap,height,front,back]=lamps[model]
          for(const offset of [front+.085,back-.085]){
            lampPair(pair,facing,gap,height,offset,inv)
            for(const side of [-1,1]){
              const light=at(a.sign*offset,a.sign*side*gap,height)
              const d=Math.hypot(...light.map((q,k)=>q-pair[k]-side*pair[k+3]))
              if(!(d<1e-7))issues.set('lamp '+name,fmt(light)+' d='+d)
              optic=Math.max(optic,d)
              spots++
            }
          }
          for(const p of axles[model])for(const sign of [-1,1]){
            const point=at(p*a.sign,sign*rolling[model][1],0)
            const d=wheel(triangles,point)
            if(d>worst){worst=d;where=name+'/'+model+' '+fmt(point)}
            if(!(d<.094))issues.set('tyre '+name,fmt(point)+' d='+d)
            tyres++
          }
        }
        const [length,width,height]=spec[a.width>6?5:3]
        const axes=[along,v,h],half=[length/2+.06,width/2+.06,(height-.09)/2]
        const center=at(0,0,.16+half[2])
        for(const triangle of triangles){
          if(triangle.lo[1]>y+4||triangle.hi[1]<y-1||triangle.lo[0]>x+4||triangle.hi[0]<x-4||
            triangle.lo[2]>z+4||triangle.hi[2]<z-4)continue
          if(checkBody(triangle,center,axes,half))issues.set('body '+name+' '+triangle.kind,fmt([x,y,z])+' hits '+fmt(triangle.lo))
        }
        bodies++
      }
    }
    console.log(tag,'triangles',deck.triangles.length,'bodies',bodies,'tyres',tyres,'max',worst,where,
      'emitters',spots,'error',optic,'issues',issues.size)
    for(const [name,text] of issues)console.log(tag,name,text)
    draws++
    if(issues.size)failures++
  }
}
console.log({draws,failures})
if(!draws||failures&&process.env.STRICT!=='0')process.exitCode=1
