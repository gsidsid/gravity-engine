import assert from 'node:assert/strict'
import {library,Works} from '../terrace/load.mjs'
import {examine,select} from '../terrace/check.mjs'
const {setLine}=await library('letterpress/measure.ts')
const {impressions,creases}=await library('letterpress/folds.ts')
const {stationNumber}=await library('harbours/rangespan/joinery.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {castText}=await library('letterpress/cast.ts')
const theme=process.env.THEMES??'alpine'
const area=poly=>poly.reduce((s,{x,y},j)=>{const b=poly[(j+1)%poly.length];return s+(x*b.y-y*b.x)*.5},0)
const edge=poly=>poly.reduce((s,a,i)=>{const b=poly[(i+1)%poly.length];return s+(a.edge?Math.hypot(b.x-a.x,b.y-a.y):0)},0)
let polygons=0,inverted=0,issues=0
for(const t of [theme,'flight'])for(const heavy of [false,true]){
  const words='ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'
  let sum=0,clipped=0,rim=0,perimeter=0
  const {sorts,scale}=setLine(t,words,5,.051,heavy)
  for(const {form:[,xy,ends]} of sorts){
    let start=0
    for(const end of ends){
      const path=[]
      for(let i=start;i<end;i++)path.push({x:xy[2*i]*scale,y:xy[2*i+1]*scale,edge:true})
      sum+=area(path);rim+=edge(path);start=end
    }
  }
  impressions(t,words,5,.051,triangle=>creases(triangle,'x',.009,col=>creases(col,'y',.009,poly=>{
    const a=area(poly)
    if(a< -1e-10)inverted++
    clipped+=a
    perimeter+=edge(poly)
    polygons++
  })),heavy)
  console.log(t,heavy,polygons,inverted,{sum,clipped,rim,perimeter})
  assert.ok(Math.abs(sum-clipped)<1e-8&&Math.abs(rim-perimeter)<1e-7&&!inverted)
}
for(const i of [0,1,3,5,9,13]){
  const d=yard(new Works(),theme,2),flat=yard(new Works(),theme,2)
  stationNumber(d,i,0,0,0,3)
  stationNumber(flat,i,0,0,0,3,true)
  const p=d.t.pos,q=flat.t.pos
  assert.ok(p.length>q.length&&q.length>100)
  for(let j=0;j<q.length;j+=3)assert.ok(q[j+1]===0&&Math.abs(q[j])<=2.07&&Math.abs(q[j+2])<=1.587)
}
for(const [group,patterns] of [['market',['mill-cart','field-folio','chart-quiver','maintenance-binders']],['civic',['shift-clock','notice-drum']],['foundry',['cable','alcove','arc-','trestle']]]){
  const list=(await select(group)).filter(x=>x.themes.includes(theme)&&patterns.some(id=>x.id.includes(id)))
  console.log(group,list.map(x=>x.id))
  for(const a of list)for(const fine of [false,true]){
    const q=examine(a,theme,fine)
    console.log(a.id,theme,fine,q.triangles,q.issues,q.notes.slice(0,4))
    issues+=q.issues.length
  }
}
assert.equal(issues,0)
