// Count actual scheduled installations, including stock on a host piece,
// without treating any candidate list or manifest example as a placement.
// Run on the CI city worker: node tools/capital/tenants/coverage.mjs "$MISSION"
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library,root} from '../terrace/load.mjs'

export async function readCity(mission){
  const {initSync,site_plan}=await import(new URL('../pkg/gravity.js',root))
  const {worldFor,siteFor}=await library('../simulation/worlds.ts')
  const {streetPlan}=await library('projectors/plan.ts')
  initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
  const theme=({snowport:'ice',spaceport:'alpine',dustport:'badlands'})[mission]
  if(!theme)throw Error('Expected spaceport, snowport or dustport')
  const site=JSON.parse(site_plan(JSON.stringify(worldFor({mission,...siteFor(mission)}))))
  return {city:streetPlan(site.capital),original:site.capital,site,theme}
}

const {cityKit}=await library()
const {inventory,furnish}=await library('../urban/fittings.ts')
const {city,theme}=await readCity(process.argv[2])
const kit=inventory(theme),out=new Map()
const ids=new Map(cityKit.map(a=>[a.id,a]))
assert.equal(ids.size,cityKit.length)
const pieces=new Map()
const [east,south,height]=city.gate??[0,0,0]
const records=cityKit.filter(a=>a.themes.includes(theme)).map(a=>{
  const p={id:a.id,category:a.category,direct:0,member:0,roof:0,close:0,zones:0,d:Infinity,slot:0}
  out.set(a.id,p)
  return p
})
function contents(piece) {
  if(pieces.has(piece))return pieces.get(piece)
  const stock=piece.stock??[piece.id.replace(/^(counter|cafe) /,'')]
  const hits=stock.flatMap(id=>out.has(id)?[out.get(id)]:[])
  pieces.set(piece,hits)
  return hits
}
const programs=new Map()
const heights=[0,0,0],basis=[0,0,0]
let direct=0,members=0,assigned=0,wards=0,roof=0,blank=0
const centers=new Map()
for(const [i,w] of city.wards.entries()){
  const [x,z,u,v,y,depth,c,s,start,count,use]=w
  if(use<4||!count)continue
  wards++
  const chart=programs.get(use)??{wards:0,roots:0,stock:0,roof:0,empty:0,ids:new Set(),near:0}
  programs.set(use,chart)
  const seats=furnish(w,city,kit)
  const h=y<height-130?0:y<height+150?1:2
  heights[h]++
  chart.wards++;chart.roots+=seats.length
  const dist=Math.hypot(x-east,z-south)
  if(dist<4600)chart.near++
  const before=assigned
  for(const seat of seats){
    const p=seat.piece,items=contents(p)
    if(!items.length)continue
    for(const r of items){
      const own=r.id===p.id
      const top=seat.y>0&&ids.get(r.id).placement.mount==='roof'
      if(own){direct++;r.direct++}
      else {members++;r.member++}
      if(top){chart.roof++;roof++;r.roof++}
      chart.ids.add(r.id)
      r.zones|=1<<use
      assigned++;basis[h]++;chart.stock++
      if(dist<4600)r.close++
      if(r.d>dist){
        r.d=dist;r.slot=i
        centers.set(r.id,[i,Math.round(x+c*seat.x+s*seat.z),Math.round(y+seat.y),Math.round(z+c*seat.z-s*seat.x)])
      }
    }
  }
  if(assigned===before){blank++;chart.empty++}
}
const absent=records.filter(r=>r.direct+r.member===0)
const nearAbsent=records.filter(r=>!r.close)
console.log(theme,'scheduled catalogue coverage at full detail',{registered:records.length,seated:records.length-absent.length,
  near4600:records.length-nearAbsent.length,direct,members,roof,wards,blank})
console.log('relative to gate [-130,150] m, low/middle/high ward and stock counts',heights,basis)
for(const [i,r] of programs)console.log('zone',i,JSON.stringify({...r,ids:r.ids.size}))
for(const name of new Set(records.map(r=>r.category))){
  const rows=records.filter(r=>r.category===name)
  const seats=rows.reduce((n,a)=>n+a.direct+a.member,0)
  console.log('category',name,'scheduled',rows.filter(r=>r.direct+r.member).length,'of',rows.length,'near',rows.filter(r=>r.close).length,'placements',seats)
  console.log('totals',rows.map(a=>a.id+'='+(a.direct+a.member)).join(' '))
}
for(const r of absent){
  const {width,depth,height,placement:p}=ids.get(r.id)
  console.log('missing',r.id,p.mount,[width,depth,height],p.clearance)
}
console.log('no site within 4600m of gate',nearAbsent.map(r=>r.id).join(' '))
const few=records.filter(r=>r.direct+r.member>0).sort((a,b)=>a.direct+a.member-b.direct-b.member)
for(const r of few.slice(0,8))console.log('sparse',r.id,r.direct+r.member,centers.get(r.id))
console.log('This counts full-detail furniture placements, not visibility at a distance. The separate two close-range apron service bays use the same tug, rectifier and rescue kit at the Admiralty.')
