// Hosted Node 24 geometry probe. Run after installing the two tower
// overlays. No scene, texture generation or WASM is required.
import { registerHooks } from 'node:module'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { executive }=await library('transfers/executive.ts')
const { executivePads, executiveDeck }=await library('transfers/executiveSurvey.ts')
const { addressModel }=await library('../urban/models.ts')
const { roofPlan }=await library('../urban/roofs.ts')
const { sub,cross,dot }=await library('../vessel/geometry.ts')
const { finish }=await library('../view/slices.ts')

// LiftCraft only uses the paint table re-exported from finish.ts. Resolve
// that table directly for the probe, avoiding imports of scene shaders.
const hook=registerHooks({
  resolve(id,context,next){
    if(id==='../vessel/finish'&&context.parentURL?.endsWith('/view/liftCraft.ts'))
      return {url:new URL('../vessel/paint.ts',context.parentURL).href,shortCircuit:true}
    return next(id,context)
  },
})
const { liftCraft }=await library('../view/liftCraft.ts')
hook.deregister()

const at=(p,i)=>p.slice(i*3,i*3+3)
const xyz=p=>p.map(x=>+x.toFixed(5)).join(',')
const label=a=>a.method+'('+xyz(a.low.map((v,i)=>(v+a.high[i])*.5))+')'
let issues=0,draws=0
function report(...args){ issues++;console.log(...args) }
const {clearX,clearZ,inlay,headroom}=executiveDeck
for(const fine of [false,true])for(const k of [0,1,2]){
  const plane=finish(liftCraft('tender',k,fine))
  const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity]
  for(const [i,v] of plane.pos.entries()){
    a[i%3]=Math.min(a[i%3],v);b[i%3]=Math.max(b[i%3],v)
  }
  const gap=Math.min(clearX+a[0],clearX-b[0],clearZ+a[2],clearZ-b[2])
  console.log('Tender',k,fine,xyz(a),xyz(b),'clearance',gap.toFixed(4))
  if(!Number.isFinite(gap)||gap<.12)report('aircraft clearance',gap)
}

// Clip the actual triangle, including the interior of a large facet.
function cuts(p,box){
  for(const [i,range] of box.entries())for(const s of [-1,1]){
    const edge=range[s<0?1:0],out=[]
    for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length],u=s*(a[i]-edge),v=s*(b[i]-edge)
      if(u>=0)out.push(a)
      if((u>=0)!==(v>=0))out.push(a.map((r,k)=>r+(b[k]-r)*u/(u-v)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}

for(const theme of ['alpine','ice','badlands'])for(const seat of executivePads)for(const lod of [0,1,2]){
  const {family,footprint:[l,r,b,f],centre:[x,h,z],roof}=seat
  const k=[theme,family,lod].join('/'),start=issues
  const w=new Works(),end=capture(w)
  if(!executive(w,theme,lod,family,roof))throw Error('Missing executive prototype '+k)
  const {pos,idx,norm}=w.g,parts=end()
  const hits=skins(w.g,parts)
  if(hits.length)report(k,'overlaps',hits.length,hits.slice(0,16))
  const lower=(v,i)=>i%3===1?v-roof:v
  const loose=islands({idx,pos:pos.map(lower)},parts.map(a=>({...a,low:a.low.map(lower),high:a.high.map(lower)})))
  if(loose.length)report(k,'detached',loose.length,loose.slice(0,24).map(a=>[a.length,label(a[0])]))
  const extent=[[l,r],[roof,roof+headroom],[b,f]]
  const approach=[[x-clearX,x+clearX],[h+inlay+.0001,roof+100],[z-clearZ,z+clearZ]]
  const sockets=roofPlan(family).filter(q=>Math.abs(q[2]-roof)<.001).map(([u,v,,rx,rz,turn])=>{
    const a=(turn%2?rz:rx)+.1,c=(turn%2?rx:rz)+.1
    return [[u-a,u+a],[roof-.1,roof+100],[v-c,v+c]]
  })
  const bad=new Set()
  let part=0
  for(const a of parts)for(let i=0;i<3;i++){
    if(a.low[i]<extent[i][0]-.0001||a.high[i]>extent[i][1]+.0001)bad.add('outside '+label(a))
  }
  for(let i=0;i<idx.length;i+=3){
    while(idx[i]>=parts[part].end)part++
    const a=parts[part],ids=idx.slice(i,i+3),t=ids.map(j=>at(pos,j))
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...n)
    if(!(area>1e-10)||ids.some(j=>dot(n,at(norm,j))>-.80*area))bad.add('winding '+label(a))
    if(cuts(t,approach))bad.add('blocked '+label(a))
    if(sockets.some(rect=>cuts(t,rect)))bad.add('service access '+label(a))
  }
  if(!pos.every(Number.isFinite)||!norm.every(Number.isFinite)||!idx.length)bad.add('invalid geometry')
  if(bad.size)report(k,[...bad].slice(0,20))

  // Compare the isolated geometry to the actual address. Exclude only
  // that exact vertex run when testing for roof plant and parapets.
  const full=new Works()
  addressModel(full,theme,family,0,lod)
  const g=full.g
  let offset=-1
  for(let i=0;i<=g.pos.length-pos.length;i+=3)if(g.pos[i]===pos[0]&&g.pos[i+1]===pos[1]&&g.pos[i+2]===pos[2]){
    if(pos.every((v,j)=>Math.abs(g.pos[i+j]-v)<1e-7)){offset=i/3;break}
  }
  if(offset<0)report(k,'address missing or displaced')
  else{
    let intrusion=0
    const supports=[[-9,-7],[-9,7],[9,-7],[9,7],[15,-5],[15,5],[0,0]].map(([u,v])=>({
      box:[[x+u-.097,x+u+.097],[roof-.112,roof+.0001],[z+v-.097,z+v+.097]],hit:false,
    }))
    for(let i=0;i<g.idx.length;i+=3){
      const j=g.idx[i]
      if(j>=offset&&j<offset+pos.length/3)continue
      if([0,1,2].every(s=>g.pos[g.idx[i+s]*3+1]<roof-.112))continue
      const p=g.idx.slice(i,i+3).map(s=>at(g.pos,s))
      if(cuts(p,[[l+.003,r-.003],[roof+.001,roof+100],[b+.003,f-.003]]))intrusion++
      for(const support of supports)if(!support.hit&&cuts(p,support.box))support.hit=true
    }
    if(intrusion)report(k,'host obstruction',intrusion)
    const missing=supports.filter(a=>!a.hit)
    if(missing.length)report(k,'unseated feet',missing.map(a=>a.box))
  }
  console.log(k,'triangles',idx.length/3,'service sockets',sockets.length,'issues',issues-start)
  draws++
}
console.log({draws,issues})
if(issues&&process.env.STRICT!=='0')process.exitCode=1
