// Hosted Node 24. P1 tracks and station, A1 landing and full highway tower.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
const {atrium}=await library('interline/atrium.ts')
const {interline}=await library('interline/index.ts')
const {landingBoxes}=await library('interline/landingSurvey.ts')
const {landing}=await library('interline/landing.ts')
const {portal}=await library('interline/portal.ts')
const {stationFrame}=await library('harbours/expressway.ts')
const {flights}=await library('interline/landingFlights.ts')
const {X,Y,Z,dot,sub,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))
function sweep(name,min,max){
  const c=min.map((v,i)=>(v+max[i])/2)
  return {name,min,max,c,r:max.map((v,i)=>v-c[i]-eps)}
}
function near(p,b){
  return !p.low.some((v,i)=>v>=b.max[i]-eps||p.high[i]<=b.min[i]+eps)
}
function enters(vertices,n,region){
  const {c,r}=region
  const separates=axis=>{
    const d=dot(c,axis)
    const h=r[0]*Math.abs(axis[0])+r[1]*Math.abs(axis[1])+r[2]*Math.abs(axis[2])
    if(h<1e-12)return false
    const q=vertices.map(v=>dot(v,axis))
    return Math.min(...q)>d+h||Math.max(...q)<d-h
  }
  if([X,Y,Z,n].some(separates))return false
  for(let i=0;i<3;i++){
    const edge=sub(vertices[i],vertices[(i+1)%3])
    if([X,Y,Z].some(axis=>separates(cross(axis,edge))))return false
  }
  return true
}
function floorOf(faces,x,y,z){
  for(const [a,b,c] of faces){
    if(Math.abs(a[1]-y)>eps)continue
    const f=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0])
    const s=[f(a,b),f(b,c),f(c,a)]
    if(Math.max(...s)<eps||Math.min(...s)>-eps)return true
  }
  return false
}
let draws=0,errors=0
for(const theme of themes)for(const digit of detail){
  const lod=+digit
  const samples=process.env.DEPTHS?.split(',').map(Number)??[theme==='badlands'?329:298]
  for(const depth of samples){
    const id=[theme,lod,depth].join('/'), issues=new Set(), seen=new Set()
    const w=new Works(), g=w.g, done=capture(w)
    function append(name,f){
      const start=done().length
      f()
      for(const part of done().slice(start))part.method=name+' '+part.method
      return done().length
    }
    const end=append('landing',()=>landing(w,theme,lod,depth))
    const terminal=g.idx.length/3
    const station=append('P1',()=>portal(stationFrame(w,-64,0,0),theme,lod,depth))
    for(const x of [-32,32])append('rail',()=>interline(stationFrame(w,x,0,0),theme,lod,4))
    const tower=done().length
    const rise=+(process.env.RISE??357.38)
    append('A1',()=>atrium(stationFrame(w,0,rise+74,0),theme,lod,rise))
    const parts=done(),low=[-64,-depth,-56],high=[64,82.31,56]
    const floor=[Infinity,Infinity,Infinity],top=floor.map(v=>-v)
    const sweeps=[
      sweep('P1 lobby',[-4.02,-depth+.054,-48.43],[4.02,-depth+3.18,48.43]),
      sweep('P1 entry',[-20.993,-depth+.054,-1.211],[20.993,-depth+2.49,1.211]),
      sweep('landing to stairs',[-47.998,74.069,45.134],[-32.475,76.87,46.89]),
      sweep('gallery',[-19.86,68.942,45.154],[53.37,71.53,46.871]),
      sweep('west gate',[22.061,74.06,-2.31],[62.598,77.79,2.31]),
      sweep('tank access',[22.142,74.06,0],[25.174,77.635,41.461]),
      sweep('outer walk',[-38.32,74.06,40.17],[25.1,77.635,41.71]),
      sweep('lift to outer walk',[-39.663,74.06,40.181],[-35.582,77.635,46.811]),
      sweep('mid landing',[-27.036,71.502,45.15],[-25.273,74.15,46.87])
    ]
    for(const flight of flights){
      const {top,left,right,bottom}=flight
      for(let i=0;i<16;i++){
        const x=left+(right-left)*i/16,y=top+(bottom-top)*i/16
        sweeps.push(sweep('stair '+i,[x+.027,y+.065,45.15],[x+.289,y+2.435,46.87]))
      }
    }
    for(const s of [-1,1]){
      const side=(name,x,y,a,u,h,b)=>sweeps.push(sweep(name,[x,y,s>0?a:-b],[u,h,s>0?b:-a]))
      side('street',-50.31,-depth+.055,43.4,2.31,-depth+3.15,47.033)
      side('highway lifts',-50.31,74.054,12.72,-45.69,77.563,47.181)
      side('rail',-64,.0001,5.25,60,6.1,10.75)
      for(const lane of [4.5,9.9]){
        side('platen',-18.666,73.72,lane-2.492,-9.134,rise+79.059,lane+2.492)
        side('shaft',-33.6,74.075,lane-1.74,-9.9,77.85,lane+1.74)
      }
    }
    const reservations=Array.from(landingBoxes(137,-412,820,.6,.8,depth),({box})=>{
      const [x,z,u,v,h,t,c,s]=box,a=.6*(x-137)+.8*(z-820),b=.6*(z-820)-.8*(x-137)
      if(c!==.6||s!==-.8||u<=0||v<=0||t<=0)issues.add('survey basis')
      const p={low:[a-u,h+412,b-v],high:[a+u,h+412+t,b+v]}
      for(const clearance of sweeps)if(near(p,clearance))issues.add('survey blocks '+clearance.name+' '+key(p.low)+' / '+key(p.high))
      return p
    })
    for(const [i,part] of parts.entries()){
      if(i<end){
        for(let k=0;k<3;k++){
          if(part.low[k]<low[k]-eps||part.high[k]>high[k]+eps)issues.add('outside '+label(part))
          floor[k]=Math.min(floor[k],part.low[k])
          top[k]=Math.max(top[k],part.high[k])
        }
        const room=reservations.filter(p=>p.low.every((v,k)=>v<=part.high[k]+eps&&p.high[k]>=part.low[k]-eps))
        for(let j=part.start;j<part.end;j++){
          const pos=at(g.pos,j)
          if(!room.some(p=>p.low.every((v,k)=>v<=pos[k]+eps&&p.high[k]>=pos[k]-eps))){
            issues.add('no survey '+label(part)+' at '+key(pos))
            break
          }
        }
      }
      part.zones=sweeps.filter(b=>near(part,b))
    }
    if(Math.abs(floor[1]+depth)>eps)issues.add('floating lobby')
    if(!terminal||![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))issues.add('stream')
    const floors=[]
    for(let i=0,k=0;i<g.idx.length;i+=3){
      while(k<parts.length-1&&g.idx[i]>=parts[k].end)k++
      const p=parts[k],ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j))
      const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
      if(Math.hypot(...n)<=1e-10||ids.some(j=>dot(n,at(g.norm,j))>=0))issues.add('winding '+label(p))
      if(n[1]<-1e-5&&v.every(p=>Math.abs(p[1]-74)<eps||Math.abs(p[1]+depth)<eps))floors.push(v)
      const signature=v.map(key).sort().join('/')
      if(seen.has(signature))issues.add('repeat '+label(p))
      seen.add(signature)
      for(const b of p.zones)if(enters(v,n,b))issues.add(b.name+' strike '+label(p))
    }
    let samples=0
    for(const s of [-1,1]){
      for(const [a,b,c,d,y] of [[-48,12.82,-48,47.12,74],[-48,45.3,0,45.3,-depth],[0,45.3,0,0,-depth],[0,0,20.97*s,0,-depth]]){
        for(let i=0;i<=100;i++){
          const x=a+(c-a)*i/100,z=s*(b+(d-b)*i/100)
          if(!floorOf(floors,x,y,z))issues.add('floor gap '+key([x,y,z]))
          samples++
        }
      }
    }
    for(const [a,b,c,d] of [[-47,46,-37,46],[-37,46,-37,40.91],[-37,40.91,23.59,40.91],[23.59,40.91,23.59,0],[23.59,0,62.44,0]]){
      for(let i=0;i<=100;i++){
        const x=a+(c-a)*i/100,z=b+(d-b)*i/100
        if(!floorOf(floors,x,74,z))issues.add('switchyard gap '+key([x,74,z]))
        samples++
      }
    }
    const overlap=skins(g,parts)
    const lift=(v,i)=>i%3===1?v+depth+3:v
    const contacts=parts.map((p,i)=>({...p,i,low:p.low.map(lift),high:p.high.map(lift)}))
    const groups=islands({idx:g.idx,pos:g.pos.map(lift)},contacts)
    const loose=groups.map(a=>a.length+' '+a.slice(0,3).map(p=>label(parts[p.i])).join(' / '))
    const bearing=(a,b,cut)=>contacts.slice(0,end).filter(p=>cut(parts[p.i])&&
      contacts.slice(a,b).some(q=>p.low.every((v,j)=>v<q.high[j]+eps&&p.high[j]>q.low[j]-eps)&&
        p.tris.some(m=>q.tris.some(n=>contact(m,n))))).length
    const shoes=bearing(end,station,p=>p.low[1]>20&&p.low[1]<67)
    const seats=bearing(tower,parts.length,p=>p.low[1]>73&&Math.abs(p.high[1]-74)<eps)
    const feeders=bearing(tower,parts.length,p=>p.low[1]>79.91&&p.high[1]<80.34&&
      p.high[2]-p.low[2]>9&&p.low[0]>40.7&&p.high[0]<45.8)
    if(feeders!==6)issues.add('unseated feed '+feeders)
    if(shoes<4||seats<4)issues.add('load path '+shoes+'/'+seats)
    console.log(id,'landing',terminal,'tri',g.idx.length/3,'bounds',key(floor),key(top),
      'shoes',shoes,'seats',seats,'feeds',feeders,'path',samples,'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
    for(const [kind,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
      for(const item of list.slice(0,+(process.env.LIMIT??70)))console.log(id,kind,item)
    if(issues.size+overlap.length+loose.length)errors++
    draws++
  }
}
console.log({draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
