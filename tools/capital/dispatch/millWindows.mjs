// Hosted only. Node 24, no renderer. Use the actual issued mill drawings,
// the manufacturer's attachment and face tests, and the ordinary upload.
import assert from 'node:assert/strict'
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { address }=await library('../urban/fronts/site.ts')
const { wing }=await library('../urban/fronts/wings.ts')
const { millWindow }=await library('fitout/rigWorks.ts')
const { facesOf,roomLights }=await library('../light/rooms.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { addressModel }=await library('../urban/models.ts')
const { cross,dot,sub }=await library('../vessel/geometry.ts')
const fmt=x=>x.map(v=>+v.toFixed(4))
const point=(p,i)=>p.slice(i*3,i*3+3)
const label=p=>p.method+' '+fmt(p.low.map((x,j)=>(x+p.high[j])*.5))
const finish=g=>{let r;do{r=g.next()}while(!r.done);return r.value}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let flags=0,total=0,sheets=0,lights=0
for(const theme of themes)for(const id of [9,10,11]){
  const key=id-8,poses=[]
  for(const lod of [0,1,2]){
    const source=new Works(),b=address(source,theme,id,lod)
    const captureAll=capture(source)
    const mills=b.plan.courses.filter(c=>c[0]==='mill')
    for(const m of mills)wing(b,m)
    const all=captureAll()
    const first=source.faces.find(f=>f.id===19).at
    for(const p of all)if(p.start>=first)p.method='mill '+p.method
    const overlaps=skins(source.g,all).filter(s=>s.includes('mill '))
    const bad=new Set(overlaps)
    const ordinary=new Works(),data=source.g.content()
    const baseline=new Works()
    let tris=0,mats=0,loose=0
    for(const e of source.faces.filter(e=>e.id===19)){
      const {at,p,normal:n}=e
      const index=Math.abs(n[2])>.5?n[2]>0?0:2:n[0]>0?1:3
      const reveal=lod===0?0:index===0?(theme==='badlands'?1.433:1.112):.633
      ordinary.sheet(19,0xbab6aa,p,n)
      const s=new Works(),site=address(s,theme,id,lod),record=capture(s)
      millWindow(site,p,n,reveal,index)
      const g=s.g,parts=record()
      const base=baseline.g.pos.length/3
      baseline.sheet(19,0xbab6aa,p,n)
      for(let j=0;j<4;j++){
        const a=2*(at+j),z=2*(base+j)
        const u=data.uv[a],v=data.uv[a+1]
        if(Math.abs(u-key-baseline.g.uv[z])>1e-7||Math.abs(v+key/8-baseline.g.uv[z+1])>1e-7)
          bad.add('unexpected UV '+u+'/'+v)
      }
      const islandsHere=islands(g,parts)
      loose+=islandsHere.length
      for(const group of islandsHere)bad.add('unseated '+group.length+' '+group.slice(0,3).map(label).join(' / '))
      for(const part of parts){
        const {low:a,high:d}=part
        if(a[0]<-b.u||d[0]>b.u||a[1]<b.base-.06||d[1]>b.h||a[2]<-b.v||d[2]>b.v)
          bad.add('outside '+label(part))
        if(id===10&&a[2]>-4&&a[0]<3.2&&d[0]>-3.2)bad.add('centre aisle '+label(part))
      }
      for(let j=0;j<g.idx.length;j+=3){
        const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>point(g.pos,i))
        const normal=cross(sub(b,a),sub(c,a))
        if(Math.hypot(...normal)<1e-10||ids.some(i=>!(dot(normal,point(g.norm,i))<0)))
          bad.add('winding '+fmt(a))
      }
      tris+=g.idx.length/3
      mats+=parts.length
      sheets++
    }
    const installed=new Works()
    addressModel(installed,theme,90+id,0,lod)
    const n=installed.g.pos.slice()
    const {data:{uv}}=finish(prepareWorks(installed))
    const rig=facesOf(n,uv).faces.filter(f=>f.id===19)
    const expected=facesOf(ordinary.g.pos,ordinary.g.uv).faces
    const tags=[]
    for(let i=0;i<uv.length;i+=2)if(uv[i]>1.5&&uv[i]<4&&Math.floor(4*uv[i])+4*Math.floor(8*uv[i+1])===19)
      tags.push(uv[i])
    assert.equal(tags.length,expected.length*4)
    const lightsHere=[]
    for(const f of expected){
      const a=rig.find(q=>q.seed===f.seed&&Math.hypot(...sub(q.corner,f.corner))<.001)
      assert(a,'missing survey face '+JSON.stringify(f))
      for(const seed of [13,77,288]){
        const expected=roomLights(f,seed),actual=roomLights(a,seed)
        assert.deepEqual(actual,expected)
        lightsHere.push(...actual)
      }
    }
    if(lod===1)poses.push(...lightsHere)
    if(lod===2)assert.deepEqual(lightsHere,poses)
    total++
    lights+=lightsHere.length
    flags+=bad.size
    console.log(theme,id+90,lod,tris+' tris',mats+' parts',expected.length+' sheets',loose+' loose',overlaps.length+' planes',bad.size+' flags')
    for(const msg of [...bad].slice(0,26))console.log(msg)
  }
}
console.log({total,sheets,lights,flags})
process.exitCode=flags?1:0
