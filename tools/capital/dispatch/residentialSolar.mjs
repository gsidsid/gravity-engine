// Hosted original-bank check. Compare the cell face dimensions at D0
// to both street models and the specified solar rake on all 9 homes.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {drawStreet}=await library('../view/streetModels.ts')
const {dimensions}=await library('../urban/chart.ts')
const {roofStudy}=await library('../urban/daylight/relief.ts')
const {cottage,atrium,arcadeFloor}=await library('../urban/roofline/patterns.ts')
const {default:stock}=await library('../urban/stock.json')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
function surface(theme,family,variant,level){
  const roof=roofStudy(family,variant,...dimensions(family,variant))
  const w=new Works()
  drawStreet(w,{theme,family,variant,level,roof,alternate:false})
  const {pos,idx,norm}=w.g,mesh=[]
  const p=i=>pos.slice(i*3,i*3+3)
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    if(norm[3*a+1]<.3||Math.max(pos[3*a+1],pos[3*b+1],pos[3*c+1])<roof.height-6.4)continue
    const [x,y,z]=p(a),[r,h,e]=p(b),[s,k,l]=p(c)
    const d=(r-x)*(l-z)-(e-z)*(s-x)
    if(Math.abs(d)<1e-6)continue
    mesh.push({x,y,z,rx:r-x,sx:s-x,ez:e-z,lz:l-z,dy:h-y,hy:k-y,d})
  }
  return function top(u,v){
    let high=-Infinity
    for(const {x,y,z,rx,sx,ez,lz,dy,hy,d} of mesh){
      const a=((u-x)*lz-(v-z)*sx)/d,b=((v-z)*rx-(u-x)*ez)/d
      if(a>=-1e-6&&b>=-1e-6&&a+b<1.000001)high=Math.max(high,y+dy*a+hy*b)
    }
    return high
  }
}
function bed(theme,f,k){
  const {half:[u,v],heights}=stock[f],h=heights[k],ice=theme==='ice',dry=theme==='badlands'
  if(!f){
    const q=cottage(u,v,h,k,k===1?1:-1,ice,dry)
    assert.ok(!q.high)
    return [q.x,q.strip,q.first,q.last]
  }
  if(f===1){
    const q=atrium(u,v,h,k,k===0?1:-1,ice,dry)
    assert.ok(!q.full)
    return [q.x,q.w*.639,-7.282,3.971]
  }
  const q=arcadeFloor(u,v,h,k,k+1,ice,dry)
  return [q.x-q.s*q.w*.237,q.w*.327,q.a+4.552,q.b-.944]
}
function base(theme,f,k){
  const {half:[u,v],heights}=stock[f],h=heights[k],ice=theme==='ice',dry=theme==='badlands'
  if(f===0) {
    const q=cottage(u,v,h,k,k===1?1:-1,ice,dry)
    return z=>q.tail+(z-q.back)*(q.upper-q.tail)/(q.lip-q.back)
  }
  if(f===1) {
    const q=atrium(u,v,h,k,k===0?1:-1,ice,dry)
    return z=>q.top-(ice?.454:0)*(z-q.a+.976)/(q.edge-q.a+.976)
  }
  const floor=arcadeFloor(u,v,h,k,k+1,ice,dry)
  return z=>floor.next+.937*(z-floor.a-4.552)/(floor.b-.944-floor.a-4.552)
}
for(const theme of themes){
  let count=0
  for(const f of [0,1,2])for(const k of [0,1,2]){
    const planes=[0,1,2].map(d=>surface(theme,f,k,d)),tag=[theme,f,k].join('/')
    const [x,w,a,b]=bed(theme,f,k),support=base(theme,f,k)
    const n=Math.max(1,Math.round(w/2.41))
    const rows=Math.max(2,Math.round((b-a)/1.939))
    let peak=0,rays=0
    // Sample the active areas of all cells. Stand clear of the weather bars.
    for(let bank=0;bank<n;bank++)for(let j=0;j<rows;j++){
      for(const side of [.13,.421,.781])for(const t of [.114,.37,.726,.885]){
        const u=x-.5*w+.131+(bank+side)*(w-.262)/n
        const z=a+.137+(j+t)*(b-a-.274)/rows
        const expected=support(z)+.249
        const readings=planes.map(top=>top(u,z))
        for(const v of readings){
          assert.ok(Math.abs(v-expected)<.0001,tag+' at '+[u,z,expected]+' got '+readings)
          peak=Math.max(peak,Math.abs(v-expected))
          rays++
        }
      }
    }
    console.log(tag,'rays',rays,'rise',support(b)-support(a),'peak error m',peak)
    count+=rays
  }
  console.log(theme,{count})
}
