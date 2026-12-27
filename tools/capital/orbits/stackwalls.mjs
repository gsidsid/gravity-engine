// Hosted Node 24, no scene. Compare only the eight issued street and rear
// elevations of the four new bearing courses across the three climates.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { meet, skins } from '../terrace/skins.mjs'
import { islands, tri } from '../infrastructure/contact.mjs'
const { address, block, face } = await library('../urban/stacks/frame.ts')
const { elevation } = await library('../urban/stacks/elevation.ts')
const { roofPlan } = await library('../urban/roofs.ts')
const { buildingWorks } = await library('fabric/surfaces.ts')
const { glassWall } = await library('../port/fenestration.ts')
const eps = 1e-5
const dot = (a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
const p2 = p => {
  const x=p.map(a=>a[0]), y=p.map(a=>a[1])
  return {x,y,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)}
}
const stock = new Map()
let failures=0, count=0, panes=0
function error(tag,...note) {
  if(++failures<55) console.log(tag,...note)
  process.exitCode=1
}
function draw(f,tag) {
  const w=new Works(), done=capture(w)
  const {site}=f, {lod,index,theme}=site
  site.g=buildingWorks(w,theme)
  elevation(f)
  const parts=done()
  const {pos,idx,norm}=w.g
  const at=k=>pos.slice(3*k,3*k+3)
  const matches=skins(w.g,parts)
  const loose=islands(w.g,parts)
  if(matches.length)error(tag,'duplicate skins',...matches.slice(0,4))
  if(loose.length)error(tag,'detached',loose.map(([a])=>[a.low,a.high]))
  const [x,,z]=f.point(0,0)
  const station=p=>(p[0]-x)*f.right[0]
  const depth=p=>(z-p[2])*f.normal[2]
  const seats=f.skin.map(pt=>pt.slice())
  let furthest=0
  for(let i=0;i<pos.length/3;i++){
    const p=at(i), d=depth(p), u=station(p)
    furthest=Math.max(furthest,d)
    if(!(d>=-eps&&d<9.19&&u>=-eps&&u<=f.span+eps&&p[1]>=f.lo-eps&&p[1]<=f.head+eps))
      error(tag,'out of bay',p)
    for(let k=seats.length-1;k>=0;k--)
      if(Math.hypot(...p.map((a,j)=>a-seats[k][j]))<eps)seats.splice(k,1)
  }
  if(seats.length||furthest<4)error(tag,'missing seat or recess',seats,furthest)
  for(const [x,z,y,u,v,q] of roofPlan(index+52)){
    const dx=q%2?v:u,dz=q%2?u:v
    for(const p of parts)
      if(p.high[1]>y+eps&&p.high[0]>x-dx&&p.low[0]<x+dx&&p.high[2]>z-dz&&p.low[2]<z+dz)
        error(tag,'roof clash',p.low,[x,z,y])
  }
  const glass=w.faces.filter(o=>glassWall(o.id))
  if(!glass.length)error(tag,'missing windows')
  const sheetKey=tag.split('/').slice(1).join('/')
  const arrangement=glass.map(o=>[o.id,...o.p.flat()].map(n=>+n.toFixed(5)))
  if(lod) assert.deepEqual(arrangement,stock.get(sheetKey),tag+' pane drift')
  else stock.set(sheetKey,arrangement)
  let area=0
  const windows=glass.map(o=>{
    const [a,b,c,d]=o.p, width=Math.abs(b[0]-a[0]),h=a[1]-d[1]
    if(Math.abs(a[1]-b[1])+Math.abs(c[1]-d[1])+Math.abs(a[0]-d[0])>eps ||
        dot(o.normal,f.normal)<.99999 || width<2 || h<2)error(tag,'crooked glass',o.p)
    o.p.forEach((p,j)=>assert.deepEqual(at(o.at+j),p))
    area+=width*h
    return {cuts:[p2([a,b,c]),p2([a,c,d])],z:depth(a),at:o.at}
  })
  panes+=windows.length
  for(let i=0;i<idx.length;i+=3) {
    const indices=idx.slice(i,i+3), p=indices.map(at)
    const t=tri(...p), l=Math.hypot(...t.n)
    if(!(l>1e-8) || !indices.every(k=>dot(t.n,norm.slice(3*k,3*k+3))/l<-.99999))
      error(tag,'winding',i/3,p)
    const [u,v,w]=t.n.map(x=>Math.abs(x/l))
    if(Math.min(Math.abs(w),Math.abs(w-1),Math.abs(w-Math.SQRT1_2))>eps ||
        Math.min(u,v,Math.abs(u-v))>eps || (v>eps&&t.high[1]-t.low[1]>4.5))
      error(tag,'irregular bevel',i/3,p)
    if(!w)continue
    const a=p2(p), near=Math.min(...p.map(depth))
    for(const o of windows)if(near<o.z-eps&&o.cuts.some(b=>meet(a,b)))
      error(tag,'obstructed pane',o.at,i/3,p)
  }
  // Restore the generic fabrication() fallback using an unassigned index
  // with the same modulo-four finish. Wall data, plan and site stay fixed.
  const ref=new Works()
  elevation({...f,site:{...site,g:buildingWorks(ref,theme),index:index+16}})
  count++
  return [ref.g.idx.length/3,idx.length/3,windows.length,+(area/(f.span*(f.head-f.lo))).toFixed(3)]
}
for(const theme of ['alpine','ice','badlands'])for(const [id,lo] of [[55,53],[60,57],[67,177],[67,205]]){
  const tallies=[]
  for(const lod of [0,1,2]){
    const s=address(new Works(),theme,id-52,lod)
    const m=s.masses.find(a=>a[1]===lo&&a[0]===({53:'mill',57:'civic',177:'garden',205:'civic'})[lo])
    assert(m)
    assert(s.masses.findLastIndex(a=>a[0]==='homes')<s.masses.indexOf(m),'housing order')
    const b=block(s,m),low=b.ring(lo),high=b.ring(b.head)
    const sums=[0,0,0,0]
    let walls=0
    for(const [i,a] of low.entries()){
      const j=(i+1)%low.length
      const f=face(b,a,low[j],high[i],high[j])
      if(!(f.front||f.back)||f.shoulder)continue
      const tag=[lod,theme,id,lo,f.normal[2]].join('/')
      const row=draw(f,tag)
      row.forEach((n,i)=>sums[i]+=n)
      walls++
    }
    assert.equal(walls,2)
    sums[3]=+(sums[3]/2).toFixed(3)
    tallies.push(sums)
  }
  console.log(theme,id,lo,'[stock tris,new tris,panes,clear fraction]',tallies)
}
assert.equal(count,72)
console.log({count,panes,failures})
