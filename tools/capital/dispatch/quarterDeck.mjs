// Hosted geometry survey. Measure each tenant separately in its own
// ridge axes, including the full air-overhang of fabric and pipework.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Works,library} from '../terrace/load.mjs'
let starts=[],depth=0,observed=0
// The actual install still performs every normal, lamp and vertex move.
// Observe outer room transforms only (counters can contain nested ones).
globalThis.roomSurvey=(d,apply)=>{
  const first=d.t.pos.length
  depth++
  apply()
  if(!--depth&&first<d.t.pos.length)starts.push([first,d.t.pos.length])
}
registerHooks({load(url,ctx,next){
  const r=next(url,ctx)
  if(!url.endsWith('/urban/commons/district.ts'))return r
  let s=Buffer.from(r.source).toString('utf8')
  const call='export function install('
  assert(s.includes(call))
  observed++
  return {...r,source:s.replace(call,
    'export function install(d,...a){globalThis.roomSurvey(d,()=>apply(d,...a))}\nfunction apply(')}
}})
const {district,house}=await library('../urban/commons/district.ts')
const {lot}=await library('../urban/commons/roof.ts')
const {section}=await library('../urban/roofline/sections.ts')
const {skyline}=await library('../urban/roofline/program.ts')
const {ridge}=await library('courtyards/ridge.ts')
const {homeowners}=await library('../urban/roofline/commons.ts')
const {domestic}=await library('../urban/roofline/domestic.ts')
const {factory}=await library('../urban/roofline/factory.ts')
const {grand}=await library('../urban/roofline/grand.ts')
const {civic}=await library('../urban/roofline/civic-roofs.ts')
const flags=new Set()
let tag, roofs=0,rooms=0,points=0
const minimum={eave:Infinity,neighbor:Infinity,aisle:Infinity,bearing:-Infinity}
const snap=x=>Math.round(x*1e3)/1e3
const fault=(name,q)=>flags.add(tag+' '+name+' '+q.map(snap).join(','))
const verts=([x,X,z,Z])=>[[x,z],[x,Z],[X,z],[X,Z]]
function measure(polygon,point) {
  let min=Infinity
  for(let j=0;j<polygon.length;j++) {
    const [x,z]=polygon[j], [a,b]=polygon[(j+1)%polygon.length]
    min=Math.min(min,((point[0]-x)*(b-z)-(point[1]-z)*(a-x))/Math.hypot(a-x,b-z))
  }
  return min
}
function gap(a,b) {
  return Math.max(a[0]-b[1],b[0]-a[1],a[2]-b[3],b[2]-a[3])
}
function bounds(points) {
  const x=points.map(a=>a[0]), z=points.map(a=>a[1])
  return [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)]
}
for(let edition=0;edition<4;edition++)for(let role=0;role<8;role++)
for(const theme of ['alpine','ice','badlands'])for(const level of [0,1,2]){
  const d=district(new Works(),theme,role,level,edition)
  for(const [i,row] of d.plan.houses.entries()){
    const b=house(d,row,i)
    if(!b.open)continue
    const q=lot(b)
    if(q.w<3.01||q.r<1.381)continue
    const {w,r,c,s,x,z}=q,ref=edition*100+role*10+i
    tag=theme+'/'+d.plan.name+'/'+ref+'/'+level
    const local=ring=>ring.map(([u,v])=>[c*(u-x)-s*(v-z),s*(u-x)+c*(v-z)])
    const host=local(b.outline)
    const blockers=d.plan.houses.filter(([,a,e],j)=>i!==j&&a<b.hi&&e>b.top)
      .map(row=>bounds(local(row[3])))
    const boxes=[[-w,w,-r,r]]
    const check=(box,foot)=>{
      for(const nb of blockers){
        const g=gap(box,nb)
        minimum.neighbor=Math.min(minimum.neighbor,g)
        if(g<.343)fault('adjacent wing '+snap(g),box)
      }
      let worst=Infinity,edge
      for(const p of foot) {
        const inset=measure(host,p)
        minimum.eave=Math.min(inset,minimum.eave)
        if(inset<worst){worst=inset;edge=p}
      }
      if(worst<.78)fault('gutter '+snap(worst),edge)
    }
    check(boxes[0],verts(boxes[0]))
    const pos=d.t.pos, first=pos.length
    starts=[]
    if(!edition)homeowners(b,w,r)
    else if(role>5)grand(section(b,w,r))
    else if(edition===1)domestic(b,w,r)
    else if(edition===2)factory(b,w,r)
    else civic(b,w,r)
    roofs++
    const last=pos.length
    if(first===last)continue
    if(!ridge(b))fault('unscheduled',[first,last])
    if(edition===3&&role<6)starts=[[first,last]]
    assert.equal(starts.reduce((n,[a,h])=>n+h-a,0),last-first,tag+' capture')
    for(const [a,h] of starts){
      const run=[]
      let lo=Infinity
      for(let j=a;j<h;j+=3){
        run.push([pos[j],pos[j+2]])
        lo=Math.min(lo,pos[j+1]-b.top)
        points++
      }
      const box=bounds(run)
      check(box,run)
      minimum.bearing=Math.max(lo,minimum.bearing)
      if(lo>.002)fault('air '+snap(lo),box)
      for(const near of boxes){
        const g=gap(box,near)
        // Copper Baths and the adjacent bench are separate attachments.
        if(edition===3&&ref===301) {
          const p=run.find(([u,v])=>Math.max(Math.abs(u)-w,Math.abs(v)-r)<.32)
          if(p)fault('split aisle',p)
          continue
        }
        minimum.aisle=Math.min(minimum.aisle,g)
        if(g<.33)fault('aisle '+snap(g),[...box,...near])
      }
      boxes.push(box)
      rooms++
    }
    // Assert that the actual dispatcher also includes these seats.
    skyline(b,w,r)
    assert(pos.length-last>=last-first,tag+' live room count')
  }
}
delete globalThis.roomSurvey
console.log({observed,roofs,rooms,points,minimum,issues:flags.size})
for(const msg of [...flags].slice(0,80))console.log(msg)
assert(observed>0&&roofs>870&&rooms>850)
assert.equal(flags.size,0)
