// Hosted Node 24. THEMES=ice node tools/capital/dispatch/masticFit.mjs
// Exercise built faces, the prepared stocks and transverse continuity.
// No screenshot, gameplay, terrain or task runner dependency.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { prepareWorks }=await library('../port/prepared.ts')
const { roads }=await library('../urban/pavement/road.ts')
const { carriage,intersection,skyline }=await library('../urban/pavement/sections.ts')
const { palette,strip }=await library('../urban/pavement/surface.ts')
const { deck }=await library('../urban/motorways/deck.ts')
const { bend }=await library('mobility/ordinary/curvature.ts')
const { metal }=await library('../port/metalwork.ts')
const { rolling }=await library('../urban/fleet/schedule.ts')
const { streetWear }=await library('../urban/pavement/wear.ts')
const { aggregate,lapSeal }=await library('mobility/ordinary/aggregate.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const totals={streets:0,drawings:0,lamp:0,grate:0,tread:0,stripe:0,protected:0,survey:0,joints:0}
const failures=new Set()
const fail=(tag,why,...data)=>{
  const key=tag+' '+why
  if(!failures.has(key)&&failures.size<20)console.warn('FAIL',key,...data)
  failures.add(key)
}
assert.deepEqual(rolling.map(q=>q[1]),[.714,.783,.857,.819,.714,.857])
assert(streetWear.includes(aggregate)&&streetWear.includes(lapSeal)&&streetWear.includes('abs(track-.714)'))
assert.doesNotMatch(aggregate+lapSeal,/while\s*\(|for\s*\(|discard|texture\w*\s*\(|sampler|dFd[xy]/)
assert.equal((aggregate.match(/siteHash\(/g)??[]).length,2)
function prepare(g){
  let prior
  const chart=g.chartStock
  g.chartStock=(p,f)=>{
    prior=f.slice()
    const points=p.slice()
    chart?.(p,f)
    assert.deepEqual(p,points)
  }
  const draw=prepareWorks(g,false,true)
  let value
  do{value=draw.next()}while(!value.done)
  const {data:{position:p,indices:ix},panel:f}=value.value
  assert(f&&prior)
  totals.drawings++
  return {p,f,ix,prior}
}
for(const theme of themes){
  const dye=palette(theme)
  for(const [label,make] of [
    ...[0,85,170].map(mask=>['streets-'+mask,g=>roads(g,dye,132,79,mask,true,52)]),
    ['crossing',g=>intersection(g,dye)],
    ['crossing-short',g=>intersection(g,dye,false)],
    ['carriage',g=>carriage(g,dye)],
    ['skyline',g=>skyline(g,dye,1,false)]
  ]){
    const tag=theme+'/'+label,g=new Works(),bad=(...a)=>fail(tag,...a)
    // Bracket the actual course with two already heated faces outside
    // its lease. One chart is already assigned before we lay the road.
    const sentinel=x=>g.heatedFloor(()=>strip(g,x,x+2,-2,2,0x303f42,metal.asphalt))
    sentinel(-173)
    const lo=g.g.pos.length/3
    let n=0
    g.chartStock=(_,f)=>{n++;for(let k=0;k<lo;k++)f[4*k+1]=-37.125}
    make(g)
    const hi=g.g.pos.length/3
    sentinel(172)
    const {p,f,ix,prior}=prepare(g)
    if(n!==1)bad('chart chain',n)
    let touched=0,wide=0
    const tagged=v=>f[4*v+1]<-265&&f[4*v+1]>-279
    for(let j=0;j<f.length;j+=4){
      const v=j/4,k=prior[j+2],z=p[3*v+2]
      if(prior[j]!==f[j]||prior[j+2]!==f[j+2]||prior[j+3]!==f[j+3])bad('deicing or coating',v)
      if(v<lo||v>=hi){
        if(f[j+1]!== (v<lo?-37.125:prior[j+1]))bad('sentinel',v,f[j+1])
        continue
      }
      if(k===76&&p[3*v+1]===0&&prior[j]===-1&&prior[j+1]===0){
        if(!tagged(v)||Math.abs(f[j+1]+272+z)>.000019)bad('survey',v,f[j+1],z)
        touched++
        if(f[j+3]<.71)wide++
      }else{
        if(f[j+1]!==prior[j+1])bad('shelter',v,k)
        totals.protected++
        if(k===77)totals.stripe++
        if(k===79)totals.grate++
        if(k===70)totals.lamp++
      }
    }
    for(let j=0;j<ix.length;j+=3){
      const a=tagged(ix[j]),b=tagged(ix[j+1]),c=tagged(ix[j+2])
      if(a!==b||b!==c)bad('mixed triangle',j/3)
    }
    if(!touched||label.startsWith('streets-')&&!wide)bad('missing',touched,wide)
    totals.streets++
    totals.survey+=touched
    totals.tread+=wide
  }
  for(const curve of [0,-7,7])for(const mode of ['plain','worked','merge']){
    const g=new Works(),tag=[theme,curve,mode].join('/'),bad=(...a)=>fail(tag,...a)
    const event=mode==='worked'?{seed:39131,freight:true,scar:'patch',damage:'dent',hand:1}:undefined
    deck(g,theme,2,mode==='merge'?-1:0,0,curve,event)
    const {p,ix,f}=prepare(g)
    const rows=bend(curve)?.rows
    function shift(x){
      if(!rows)return 0
      let j=1
      while(j+1<rows.length&&x>rows[j].x)j++
      const a=rows[j-1],b=rows[j]
      return a.offset+(b.offset-a.offset)*(x-a.x)/(b.x-a.x)
    }
    // Collect each face once in undeformed station space.
    const faces=[]
    for(let j=0;j<ix.length;j+=3){
      const q=[ix[j],ix[j+1],ix[j+2]]
      if(q.some(v=>Math.abs(p[3*v+1])>1e-5)||q.every(v=>p[3*v]>-17.74))continue
      faces.push([q.map(v=>[p[3*v],p[3*v+2]-shift(p[3*v])]),f[4*q[0]+2]])
    }
    function stock(x,z){
      const out=[]
      for(const [q,m] of faces){
        const d=q.map(([u,v],i)=>{
          const [a,b]=q[(i+1)%3]
          return (a-u)*(z-v)-(b-v)*(x-u)
        })
        if(d.every(t=>t>=-1e-10)||d.every(t=>t<=1e-10))out.push(m)
      }
      return out
    }
    // Both unpainted dashed slots plus their immediate surroundings.
    // The uninterrupted material sequence is asphalt, steel, elastomer,
    // galvanised steel, asphalt. Never bridge a gap with a coplanar cap.
    for(const z0 of [-8.06,-4.3,4.3,8.06])for(let k=-7;k<=7;k++){
      const z=z0+k*.01421+.001401
      for(const [x,expected] of [[-17.9623,76],[-17.9027,68],[-17.8523,67],[-17.7956,65],[-17.7627,76]]){
        const hit=stock(x,z)
        if(hit.length!==1||hit[0]!==expected)bad('discontinuous joint',x,z,hit,expected)
        totals.joints++
      }
    }
  }
}
assert(totals.tread&&totals.survey&&totals.protected&&totals.stripe&&totals.grate&&totals.lamp)
console.log(totals,'issues',failures.size)
if(failures.size)process.exitCode=1
