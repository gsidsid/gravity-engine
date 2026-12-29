// Hosted Node 24. Use the actual deposited triangles, thermal door
// modules, material collector and both active drawing resolutions.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {hall}=await library('courtyards/postCase.ts')
const {postOffice}=await library('courtyards/postOffice.ts')
const {leaf}=await library('courtyards/postEntry.ts')
const {doorLeaves,doorWidth,jamb,passage,sealLines,grade,thermalPanes,postGlazing}=await library('courtyards/postGlass.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const {paneBottom}=await library('tenants/returnsPlan.ts')
const flags=new Set()
const miss=s=>flags.add(s)
const coords=(p,i)=>Array.from(p.slice(i*3,i*3+3))
const fmt=m=>m.map(q=>Number(q.toFixed(5))).join(',')
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}


const profiles=[]
let sweeps=0,open=0,motions=0,closed=0,contacts=0
for(const lod of [1,2]){
  const w=new Works(),part=new Works()
  postOffice(w,'ice',lod)
  const h=hall(part,'ice',lod)
  for(const b of doorLeaves(1))leaf(h,b.x,b.y,b.z,b.k,b.sign)
  const g=w.g,v=g.pos,b=part.g.pos
  const spans=[]
  outer:for(let start=0;start<v.length-b.length;start+=3){
    if(v[start]!==b[0]||v[start+1]!==b[1])continue
    for(let k=0;k<b.length;k++)if(v[start+k]!==b[k])continue outer
    spans.push([start/3,(start+b.length)/3])
  }
  assert.equal(spans.length,1,'exact moving groups in deposited assembly')
  const [first,end]=spans[0]
  const frame=[]
  for(let j=0;j<g.idx.length;j+=3){
    const q=g.idx.slice(j,j+3)
    if(q[0]>=first&&q[0]<end)continue
    const tri=q.map(i=>coords(v,i))
    if(!tri.some(p=>p[0]>7&&p[0]<15&&p[1]<3.28&&p[2]>40)){
      // Retain any large triangle which crosses the vestibule.
      if([0,1,2].some(k=>tri.every(p=>p[k]<[8.9,-1,42][k])||
        tri.every(p=>p[k]>[13.1,3.31,46.04][k])))continue
    }
    const l=[0,1,2].map(k=>Math.min(...tri.map(p=>p[k])))
    const r=[0,1,2].map(k=>Math.max(...tri.map(p=>p[k])))
    frame.push({l,r,tri})
  }
  function probe(lo,hi,part){
    for(const t of frame){
      if(lo.some((v,k)=>v>=t.r[k]||hi[k]<=t.l[k]))continue
      if(clip(t.tri,[lo[0],hi[0],lo[1],hi[1],lo[2],hi[2]]))
        miss('lod'+lod+' '+part+' blocked by '+fmt(t.l)+'..'+fmt(t.r))
    }
  }
  for(let j=0;j<=32;j++){
    const f=j/32,leaves=doorLeaves(f)
    assert.equal(leaves.length,8)
    const volumes=[]
    for(const d of leaves){
      const {sign,k,x,y,z}=d
      const start=x-doorWidth*.5,stop=x+doorWidth*.5
      // The compressible lower sweep rides on the heated sill. The
      // upper slide shoe is retained in the rail, above the free volume.
      probe([start,y+.014,z-.041],[stop,y+2.437,z+.041],d.seal+' '+sign+'/'+k)
      sweeps++
      for(const q of volumes){
        if(Math.abs(q.z-z)<.083&&Math.abs(q.x-x)<doorWidth-1e-6)
          miss('leaf collision '+[q.x,x,z])
      }
      volumes.push(d)
      for(const side of [-1,1]){
        assert(Math.abs(grade(z+.033*side)-y)<.0031)
        contacts++
      }
    }
    for(const seal of sealLines){
      const panels=leaves.filter(d=>d.seal===seal)
      const aperture=Math.min(...panels.map(d=>Math.abs(d.x-11)-doorWidth*.5))
      assert(Math.abs(aperture-f*passage)<1e-8)
      if(f===0){
        for(const sign of [-1,1]){
          const [a,b]=panels.filter(d=>d.sign===sign)
          assert(Math.abs(Math.abs(a.x-11)-doorWidth*.5)<1e-8)
          assert(Math.abs(b.x-a.x)<doorWidth-.043)
          assert(Math.abs(b.x-11)+doorWidth*.5>=jamb+.034)
          closed++
        }
      }else if(f===1){
        assert(aperture>.999)
        open++
      }
      motions++
    }
  }
  for(let z=42.32;z<=45.95;z+=.071)
    probe([10.036,grade(z)+.123,z-.063],[11.964,grade(z)+2.313,z+.063],'through passage')
  profiles.push({lod,pieces:8,vertices:b.length/3,triangles:part.g.idx.length/3})
}
let windows=0,worst=0
assert.equal(thermalPanes.length,16)
for(const angle of [0,Math.PI/2,1.111,Math.PI,-.376]){
  const c=Math.cos(angle),s=Math.sin(angle)
  const stakes=new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,-15287.29,258.263,14522.351,1])
  const seats=[]
  postGlazing({set(panel,x,y,z,c,s){seats.push({panel,x,y,z,c,s})}},stakes,0)
  const out=packLights(seats,seats.length,'ice')
  assert.equal(seats.length,32);assert.equal(out.index.length,192)
  for(const [j,q] of thermalPanes.entries()){
    assert.equal(seats[2*j].panel,q.panel)
    for(const side of [0,1]){
      const start=4*(2*j+side),points=[]
      const axis=coords(out.axis,start)
      for(let i=start;i<start+4;i++){
        const [a,y,b]=coords(out.p,i)
        const x=a-stakes[12],z=b-stakes[14]
        const u=x*c-z*s,v=x*s+z*c
        points.push([u,y-stakes[13],v])
        const sign=side===0?-1:1
        const flat=q.side?u-q.x:v-q.z
        const dist=q.side?Math.abs(v-q.z):Math.abs(u-q.x)
        const err=Math.max(Math.abs(flat-.008*sign),Math.abs(dist-(q.panel.span-.038)*.5))
        worst=Math.max(worst,err)
        if(err>.0021)miss('pane offset '+j+' '+fmt([u,v,err]))
        assert(Math.abs((q.side?axis[0]*c-axis[2]*s:axis[0]*s+axis[2]*c)-sign)<1e-5)
        assert.equal(out.spec[4*i+2],1)
      }
      assert(Math.abs(points[0][1]-paneBottom(q.panel,0))<.00005)
      assert(Math.abs(points[2][1]-q.panel.head+.024)<.00005)
      windows++
    }
  }
}
console.log({profiles,sweeps,motions,closed,open,contacts,windows,worst,flags:flags.size})
for(const s of [...flags].slice(0,66))console.log(s)
assert.equal(flags.size,0)
