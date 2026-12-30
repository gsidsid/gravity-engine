// Hosted daylight check. Compare the altered roof's approach drawing to
// the same weather surfaces at both street distances. Select a real pair
// of adjacent homes of the same signed plan for a camera comparison.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {drawStreet,secondHouse}=await library('../view/streetModels.ts')
const {address,building,dimensions}=await library('../urban/chart.ts')
const {roofStudy}=await library('../urban/daylight/relief.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {cottage,atrium,arcadeFloor}=await library('../urban/roofline/patterns.ts')
const {default:stock}=await library('../urban/stock.json')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
function surface(theme,family,variant,level){
  const roof=roofStudy(family,variant,...dimensions(family,variant))
  const w=new Works()
  drawStreet(w,{theme,family,variant,level,roof,alternate:true})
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
for(const theme of themes){
  let samples=0,peak=0
  for(const f of [0,1,2])for(const k of [0,1,2]){
    const planes=[0,1,2].map(d=>surface(theme,f,k,d)),tag=[theme,f,k].join('/')
    const [x,w,a,b]=bed(theme,f,k)
    const heights=[]
    for(let i=0;i<49;i++)for(let j=0;j<61;j++){
      const u=x+w*((i+.43)/49-.5),v=a+(b-a)*(j+.59)/61
      const [plan,mid,near]=planes.map(plane=>plane(u,v))
      assert.ok([plan,mid,near].every(Number.isFinite),tag+' missing lid '+[u,v])
      assert.ok(Math.max(plan,mid,near)<=stock[f].heights[k]+1e-6,tag+' above survey')
      // The closer mesh includes actual flashings and barge returns above
      // the common skin. A thin folded lip can straddle a vertical edge.
      assert.ok(plan<=mid+1e-4&&mid<=near+1e-4,tag+' lost cover '+[u,v,plan,mid,near])
      heights.push(near-plan)
      samples++
    }
    heights.sort((a,b)=>a-b)
    const med=heights[1494],p90=heights[2690]
    assert.ok(med<.0001&&p90<.115,tag+' surveyed ridge mismatch '+[med,p90])
    peak=Math.max(peak,p90)
    console.log(tag,'median and p90 mm', Math.round(1000*med), Math.round(1000*p90))
  }
  console.log(theme,{samples,peak})
}
for(const file of process.argv.slice(2).filter(f=>f.endsWith('.json'))){
  const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
  const theme=['alpine','badlands','ice'][city.gate[6]],name=['range','copper','frost'][city.gate[6]]
  if(!themes.includes(theme))continue
  const at=plazaPlan(city).at,best=new Map()
  let pairs=0,unchanged=0
  for(let j=0;j<city.wards.length;j++){
    const w=city.wards[j],[x,z]=w,plaza=at.get(w)
    const homes=[]
    for(let i=w[8];i<w[8]+w[9];i++){
       if(retired(plaza,i))continue
       const a=address(city,i),[p,q,u,v,h,f,k,t]=a
       homes.push({a,i,p,q,u:t&1?v:u,v:t&1?u:v,h,f,k,t,b:secondHouse(w,i)})
    }
    for(const a of homes){
      if(a.f>2)continue
      let match,nearest=Infinity
      for(const b of homes){
         if(a===b)continue
         const d=Math.hypot(a.p-b.p,a.q-b.q)
         if(d<nearest){match=b;nearest=d}
      }
      if(!match||match.f!==a.f||match.k!==a.k)continue
      pairs++
      if(match.b===a.b){unchanged++;continue}
      const b=match,r=nearest*.5+Math.hypot(a.u,a.v)
      const mx=(a.p+b.p)*.5,mz=(a.q+b.q)*.5
      const [cx,cz]=building(w,[mx,mz,0,0,0,0,0,0])
      const c=w[6],s=w[7],H=a.h
      const obstructions=homes.filter(h=>h!==a&&h!==b&&h.h>H*.89&&Math.hypot(h.p-mx,h.q-mz)<r+Math.hypot(h.u,h.v))
      const score=nearest+obstructions.length*199+(a.t===b.t?0:34)+(a.k===2?0:31)+Math.hypot(cx-x,cz-z)*.01
      if(score>=(best.get(a.f)?.score??Infinity))continue
      const up=(b.p-a.p)/nearest,across=(b.q-a.q)/nearest
      const dx=up*c+across*s,dz=across*c-up*s
      const from=[cx+dx*.3*r+dz*1.215*r,w[4]+H+r*1.39,cz+dz*.3*r-dx*1.215*r]
      best.set(a.f,{score,j,i:a.i,k:a.k,other:b.i,view:{metric:true,name:name+'-attached-'+a.f,from,
        at:[cx,w[4]+H*.748,cz],fov:.914,wait:262}})
    }
  }
  const list=[...best.entries()].sort(([a],[b])=>a-b)
  console.log(theme,'same nearest signed plan before and after',pairs,unchanged,'shots',JSON.stringify(list))
  writeFileSync('roof-pairs-'+theme+'.json',JSON.stringify(list.map(([,v])=>v.view),null,2))
}
