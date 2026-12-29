// Node 24 only. Optional last argument is the real seatplan/live.json.
// Measure the fitted shopfronts in the submitted street meshes, with
// the posts, flue and lobby geometry still present. The same views
// double as PLAN camera positions for the live client.
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot}=await library('../vessel/geometry.ts')
let bank
const runs=[]
globalThis.kilnWitness=(name,fn,a)=>{
  const g=a[0].g.g,first=g.idx.length
  if(name==='slipBank'){
    bank={name:a[3],first,marks:[]}
    fn(...a)
    runs.push({...bank,last:g.idx.length})
    bank=undefined
  }else{
    fn(...a)
    if(bank)bank.marks.push({first,last:g.idx.length,plane:a[3]+.003-.85})
  }
}
const hook=registerHooks({load(url,c,next){
  const file=next(url,c)
  for(const [module,name] of [['slipBanks','slipBank'],['kilnSlip','tradeStamp']]){
    if(url!==new URL('citykit/fitout/'+module+'.ts',root).href)continue
    const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
    const edited=src.replace('export function '+name+'(', 'function castReal(')
    assert.notEqual(edited,src)
    return {...file,source:edited+'\nexport function '+name+'(...a){return globalThis.kilnWitness("'+name+'",castReal,a)}\n'}
  }
  return file
}})
const {addressModel}=await library('../urban/models.ts')
const {merchant}=await library('merchants/shops.ts')
hook.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const {galleryWalls}=await library('glazing/passageCase.ts')
const {side}=galleryWalls(9)
const views=[
  ['arches',[-1.71,1.661,11.67],[1.924,2.822,-7.16],1.04],
  ['charging',[-.846,1.63,6.066],[-4.591,1.718,3.648],.729],
  ['receiving',[1.108,1.637,5.709],[4.575,1.745,3.816],.713],
  ['thermal',[-2.416,1.635,3.536],[-4.688,1.66,2.294],.788],
  ['lock',[2.301,1.627,3.367],[4.677,1.657,2.289],.791],
  ['screen',[-2.405,1.605,3.673],[-3.543,.11,2.347],.742]
]
function cameraPlan(){
  if(!process.argv[2])return
  const contents=JSON.parse(readFileSync(process.argv[2],'utf8'))
  const raw=contents.capital??contents.site?.capital??contents,city=streetPlan(raw)
  const town=city.gate[6],prefix=['range','copper','frost'][town]
  const candidates=[]
  for(const w of city.wards){
    for(let i=w[8];i<w[8]+w[9];i++){
      const a=address(city,i)
      if(a[5]!==99||a[6]!==0||!a[4]||garagePlot(raw,w)?.i===i)continue
      const [x,z,,length,y,,c,s]=building(w,a)
      const place=([u,h,d])=>[x+c*u+s*d,y+h,z+c*d-s*u]
      const score=town===1&&i===15444?-1:Math.hypot(x-city.gate[0],z-city.gate[1])
      candidates.push({score,place,i,length})
    }
  }
  if(!candidates.length){console.log(prefix,'no matching passage');return}
  const {place,i,length}=candidates.sort((a,b)=>a.score-b.score)[0]
  const poses=views.map(([name,eye,target,fov])=>{
    assert(Math.abs(eye[0])<3.2&&Math.abs(eye[2])<length-2.9&&eye[1]>1.59)
    return {name:prefix+'-kiln-'+name,from:place(eye),at:place(target),fov,metric:true,wait:166}
  })
  if(town===1){
    assert.equal(i,15444)
    const from=[7507.1206589,361.661,-4138.3591473]
    const at=[7489.956833720001,362.822,-4129.804945039999]
    assert(Math.hypot(...sub(poses[0].from,from))<.0002&&Math.hypot(...sub(poses[0].at,at))<.0002)
    Object.assign(poses[0],{from,at})
  }
  writeFileSync('kiln-'+prefix+'.json',JSON.stringify(poses.slice(0,3),null,2))
  writeFileSync('kiln-'+prefix+'-all.json',JSON.stringify(poses,null,2))
  console.log(prefix,'site',i,poses.map(v=>v.name))
}
const flags=[]
const vertex=(g,i)=>g.pos.slice(i*3,i*3+3)
const triangle=(g,i)=>g.idx.slice(i,i+3).map(j=>vertex(g,j))
function cut(g){
  const primitives=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=triangle(g,i)
    const low=a.map((x,i)=>Math.min(x,b[i],c[i])),high=a.map((x,i)=>Math.max(x,b[i],c[i]))
    if(low[1]>2.924||high[1]<1.582||high[2]<-5||low[2]>14.3)continue
    primitives.push({i,a,low,high,u:sub(b,a),v:sub(c,a)})
  }
  return primitives
}
function obstruct(eye,destination,parts){
  const d=sub(destination,eye)
  const low=eye.map((x,i)=>Math.min(x,destination[i])),high=eye.map((x,i)=>Math.max(x,destination[i]))
  for(const p of parts){
    if(low.some((x,j)=>x>p.high[j]||high[j]<p.low[j]))continue
    const t=sub(eye,p.a),n=cross(d,p.v),det=dot(p.u,n)
    if(Math.abs(det)<1e-10)continue
    const a=dot(t,n)/det
    if(a<0||a>1)continue
    const q=cross(t,p.u),b=dot(d,q)/det
    if(b<0||a+b>1)continue
    const f=dot(p.v,q)/det
    if(f>.000001&&f<.999993)return p
  }
}
function inspect(theme){
  const w=new Works()
  runs.length=0
  addressModel(w,theme,99,0,2)
  const g=w.g,parts=cut(g)
  const fingerprint={}
  assert.equal(runs.length,2)
  let cost=0
  for(const run of runs){
    const hand=run.name==='CLAY'?-1:1
    const maker=merchant(theme,run.name).name
    const label=theme+'/'+maker
    const features=new Set()
    cost+=(run.last-run.first)/3
    for(let i=run.first;i<run.last;i+=3){
      const [a,b,c]=triangle(g,i)
      const middle=a.map((x,j)=>(x+b[j]+c[j])/3)
      if(middle[1]<.97||middle[1]>2.78||Math.abs(middle[0])>5.008)continue
      features.add(middle.map(x=>Math.round(x*500)).join(','))
    }
    fingerprint[run.name]=features
    if(features.size<700)flags.push([label,'sparse',features.size])
    const expect=theme==='alpine'&&hand>0?0:1
    if(run.marks.length!==expect)flags.push([label,'wrong identity count',run.marks.length])
    for(const mark of run.marks){
      const caps=[]
      for(let i=mark.first;i<mark.last;i+=3){
        const [a,b,c]=triangle(g,i)
        if([a,b,c].some(p=>Math.abs(p[0]-hand*(side-mark.plane))>.00002))continue
        const area=Math.hypot(...cross(sub(b,a),sub(c,a)))*.5
        const at=a.map((x,j)=>(x+b[j]+c[j])/3)
        caps.push({at,area})
      }
      assert(caps.length>8,label+' missing cast name')
      const z=caps.reduce((q,p)=>q+p.at[2],0)/caps.length
      const near=hand<0?views[1]:views[2]
      for(const [id,eye,limit] of [
        ['front',[.67*hand,1.65,z],.999],['side',[.67*hand,1.65,z-1.38],.97],
        [near[0],near[1],.985],['arches',views[0][1],.18],
      ]){
        let block=0,area=0,example
        for(const cap of caps){
          area+=cap.area
          const hit=obstruct(eye,cap.at,parts)
          if(hit){
            block+=cap.area
            example??=hit.a.map(x=>+x.toFixed(4))
          }
        }
        const visible=1-block/area
        console.log(label,id,'ink area',+area.toFixed(4),'rays',caps.length,'visible',+visible.toFixed(5),example)
        if(visible<limit)flags.push([label,id,visible,example])
      }
    }
  }
  if(cost>8300)flags.push([theme,'joint triangle budget',cost])
  console.log(theme,'total',cost)
  return fingerprint
}
cameraPlan()
// Draw both f99 editions even on a themed runner: colour-only and
// type-only remixes retain almost all physical face centers.
const ice=inspect('ice'),dry=inspect('badlands')
if(process.env.THEMES!=='ice'&&process.env.THEMES!=='badlands')inspect('alpine')
for(const name of ['CLAY','ORDERS']){
  const same=[...ice[name]].filter(k=>dry[name].has(k))
  const fraction=same.length/Math.min(ice[name].size,dry[name].size)
  console.log(name,'installed face centres',ice[name].size,dry[name].size,'shared',same.length,'share',fraction)
  if(fraction>.25)flags.push([name,'repeats',fraction])
}
console.log('issues',flags.length,flags)
if(flags.length)process.exitCode=1
