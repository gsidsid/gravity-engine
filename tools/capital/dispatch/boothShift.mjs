// Hosted Node 24. Use the production shop depth, sill and worktop.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { buildingWorks }=await library('fabric/surfaces.ts')
const { address }=await library('../urban/fronts/site.ts')
const { display }=await library('../urban/fronts/fittings.ts')
const { shop }=await library('../urban/fronts/shop.ts')
const { shopWindow }=await library('glazing/passageCase.ts')
const { cross,sub,dot }=await library('../vessel/geometry.ts')
const { label }=await library('../port/legends.ts')
const sill=.973
const at=(p,j)=>p.slice(j*3,j*3+3)
const issues=[]
for(const theme of ['alpine','badlands','ice']){
  const displays=[]
  for(const id of [4,5,8]){
    const scene=(w,lod)=>address(buildingWorks(w,theme),theme,id,lod)
    const w=new Works(),done=capture(w),b=scene(w,2),g=w.g
    const unit=b.plan.street[0],[name,trade]=unit
    const span=b.edge-b.side,{store:x,wide}=shopWindow(span,-1)
    const key=theme+' '+name
    assert.equal(trade,'ticket')
    display(b,trade,x,wide,sill,name)
    const parts=done()
    const {pos,idx,norm}=g,{finish,uv}=g.content()
    const flags=[]
    const check=(condition,msg)=>{if(!condition)flags.push(msg)}
    const triangles=idx.length/3,vertices=pos.length/3
    check(w.lamps.length===0,'manual lamp')
    check(triangles>0&&triangles<=(id===4?4800:1150),'triangles '+triangles)
    check(vertices<=(id===4?9850:2650),'vertices '+vertices)
    check([pos,norm,finish,uv].every(row=>row.every(Number.isFinite)),'buffer')
    check(!finish.some((v,i)=>i%2&&v===80+label.identity),'identity atlas')
    for(const p of parts){
      const [a,y,z]=p.low,[c,u,d]=p.high
      check(Math.max(x-a,c-x)<wide/2&&y>=sill-.175&&u<=3.14&&z>=-1.672&&d<=.078,
        'outside '+p.method+' '+p.low+' '+p.high)
    }
    let glow=0
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),[a,c,d]=ids.map(j=>at(pos,j))
      const v=cross(sub(c,a),sub(d,a)),area=Math.hypot(...v)
      check(area>1e-10&&ids.every(j=>dot(v,at(norm,j))<-.63*area),'winding '+i/3)
      if(finish[2*idx[i]+1]!==70)continue
      if(id===4)check(norm[3*idx[i]+2]>.999,'glowing side '+i/3)
      glow+=area*.5
    }
    check(glow>.01&&glow<(id===4?.46:.72),'emitting area '+glow)
    for(const hit of skins(g,parts))flags.push('overlap '+hit)
    for(const set of islands(g,parts))flags.push('loose '+set.length+' '+set[0].method+' '+set[0].low)
    for(const lod of [0,1,2]){
      const host=scene(new Works(),lod)
      shop(host,span,-1,unit)
      const row=host.t.pos
      const installed=row.some((v,i)=>i%3===0&&v===pos[0]&&pos.every((p,j)=>row[i+j]===p))
      check(installed===(lod===2),'wrong detail '+lod)
    }
    displays.push(triangles)
    console.log({key,triangles,vertices,glow,flags:flags.slice(0,100)})
    if(flags.length)issues.push(key+' '+flags.length)
  }
  assert.equal(new Set(displays).size,3)
}
assert.deepEqual(issues,[])
