// Node 24. Only the quarry shell below the gates, its docks and the
// natural ground roots. Supply one or more saved terrain directories.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {buttresses}=await library('harbours/escarpmentPlan.ts')
const {escarpment}=await library('harbours/escarpment.ts')
const {quarry}=await library('harbours/quarry.ts')
const {lanes,slab}=await library('summits/glacierPlan.ts')
const plans=process.argv.slice(2).map(directory=>[directory,JSON.parse(readFileSync(directory+'/snowport.json'))])
assert.ok(plans.length,'Pass legacy or surveys regional')
const w=new Works(), d=commandYard(w,'ice',0),g=w.g, parts=[]
function record(name,start,end){
  const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v)
  for(let i=3*start;i<3*end;i++){
    low[i%3]=Math.min(low[i%3],g.pos[i])
    high[i%3]=Math.max(high[i%3],g.pos[i])
  }
  parts.push({name,start,end,low,high})
}
quarry((name,solid,draw)=>{
  if(name!=='cut face'&&!/^slip [123]$/.test(name))return
  const start=g.pos.length/3
  draw(d)
  record(name,start,g.pos.length/3)
})
assert.equal(parts.length,4)
const anchors=new Set(parts)
const footings=[]
let strikes=0,solids=0,buried=0
escarpment((name,volumes,draw)=>{
  const {beds}=buttresses.find(row=>row.name===name)
  const lo=g.pos.length/3
  draw(d)
  const hi=g.pos.length/3
  const starts=beds.map(({rows:[[h,l,r,b,f]]})=>{
    for(let i=lo;i<hi;i++){
      if(g.pos[3*i]===(l+r)/2&&g.pos[3*i+1]===h&&g.pos[3*i+2]===(b+f)/2)return i
    }
    throw Error('Missing heel '+name)
  })
  starts.forEach((a,i)=>record(name+' '+beds[i].seed,a,starts[i+1]??hi))
  for(const [x,z,u,v,y,top] of volumes){
    solids++
    if(y< -810){
      buried++
      footings.push({name,x,z,y,top})
    }
    for(const lane of lanes)if(y<lane.head&&top>slab&&Math.abs(lane.x-x)<lane.u+u&&
      z+v>lane.stop&&z-v< -832)strikes++
  }
})
islands(g,parts)
function root(p){while(parts[p.root]!==p)p=parts[p.root];return p}
const terminals=new Set([...anchors].map(root))
const bodies=parts.filter(p=>!anchors.has(p))
const loose=bodies.filter(p=>!terminals.has(root(p))).map(p=>p.name)
console.log({bodies:bodies.length,solids,buried,strikes,loose})
let errors=loose.length+strikes
for(const [key,{profile}] of plans){
  const floor=(x,z)=>profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
  let embed=Infinity, level=Infinity, crown=Infinity, samples=0,headroom=Infinity
  for(const {name,x,z,y,top} of footings){
    const grade=floor(x,z)
    headroom=Math.min(headroom,top-grade)
    if(!(grade>=y&&grade<=top)){
      console.log(key,'unseated',name,{x,z,y,top,grade})
      errors++
    }
  }
  for(const body of bodies){
    let bite=Infinity,high=-Infinity
    for(let i=body.start;i<body.end;i++){
      const x=g.pos[3*i],y=g.pos[3*i+1],z=g.pos[3*i+2],grade=floor(x,z)
      high=Math.max(high,y-grade)
      // Include each inclined toe and the common centre at the datum.
      if(y>body.low[1]+13.01)continue
      level=Math.min(level,grade)
      bite=Math.min(bite,grade-y)
      samples++
    }
    embed=Math.min(embed,bite)
    crown=Math.min(crown,high)
    if(!(bite>3&&high>20)){
      console.log(key,body.name,{bite,high})
      errors++
    }
  }
  console.log(key,{samples,minimumTerrain:level,minimumEmbedment:embed,minimumOutcrop:crown,headroom})
}
assert.equal(errors,0)
