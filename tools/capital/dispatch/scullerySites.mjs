// Hosted issuance budget for scullery optics. Supply the same city
// JSON as rinseClear. No world launch, no rendering.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const slices=[]
const hook=registerHooks({load(url,c,next){
 const file=next(url,c)
 if(url!==new URL('citykit/fitout/passReturn.ts',root).href)return file
 const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
 let edited=src.replace('export function washShadow(', 'function shadow(')
 assert.notEqual(src,edited)
 edited+='\nexport function washShadow(...args){return globalThis.bypass?1:shadow(...args)}\n'
 for(const name of ['crockery','drums','curtain','steriliser','separator','bath']){
   const replacement=edited.replace('function '+name+'(', 'function build_'+name+'(')
   assert.notEqual(edited,replacement)
   edited=replacement+'\nfunction '+name+'(r,...a){return globalThis.observe("'+name+'",build_'+name+',r,...a)}\n'
 }
 return {...file,source:edited}
}})
globalThis.observe=(name,task,r,...args)=>{
 const lo=r.t.pos.length/3,f=r.t.idx.length/3
 task(r,...args)
 if(!globalThis.bypass)slices.push([lo,r.t.pos.length/3,name,r.t.idx.length/3-f])
}
const {addressModel}=await library('../urban/models.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {courtPlan}=await library('fitout/courtWalk.ts')
const {courtLamps}=await library('fitout/courtBay.ts')
const {returnPlan}=await library('fitout/passReturn.ts')
hook.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
function bake(w){
 const prep=prepareWorks(w,false,true)
 let next
 do {next=prep.next()}while(!next.done)
 return next.value
}

// A complete F92 is instanced only when distance to the OBB is less
// than max(96,h*.47). Overcount any cells a viewer could stand in,
// including every floor and all four sides of all overlapping courts.
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(source.capital??source.site?.capital??source)
const theme=['alpine','badlands','ice'][city.gate[6]]
const sites=[]
const step=12,margin=step/Math.SQRT2,cells=new Map()
for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
  const a=address(city,i)
  if(a[5]!==92||!a[4])continue
  const [x,z,u,v,y,h,c,s]=building(w,a)
  const dist=(p,q)=>Math.hypot(Math.max(0,Math.abs((p-x)*c-(q-z)*s)-u),Math.max(0,Math.abs((p-x)*s+(q-z)*c)-v))
  const r=Math.max(96,.47*h),m=Math.hypot(u,v)+r+margin
  for(let p=Math.floor((x-m)/step);p<=(x+m)/step;p++)
  for(let q=Math.floor((z-m)/step);q<=(z+m)/step;q++){
    if(dist(p*step,q*step)>r+margin)continue
    const key=p+','+q
    cells.set(key,(cells.get(key)??0)+1)
  }
  sites.push({i,dist,r,x,z,h,y})
}
let max=0,hotspot
for(const [key,n] of cells)if(n>max){max=n;hotspot=key}
const eye=sites.map(a=>sites.filter(b=>b.dist(a.x,a.z)<b.r).length).sort((a,b)=>a-b)
console.log('sites',theme,JSON.stringify({total:sites.length,cellUpper:max,hotspot,atMedian:eye[eye.length>>1],atPeak:eye.at(-1)}))
assert(max>0&&max>=eye.at(-1))
for(const d of [0,1,2]){
  slices.length=0
  const w=new Works()
  addressModel(w,theme,92,0,d)
  assert.equal(slices.length,d===2?4:0)
  const triangles=w.g.idx.length/3,verts=w.g.pos.length/3
  const items=slices.map(([a,b,name,n])=>({vertices:b-a,name,triangles:n}))
  const data=bake(w).data
  console.log('draw',theme,d,JSON.stringify({triangles,verts,index:data.indices.BYTES_PER_ELEMENT,items}))
}
